import { NextResponse } from 'next/server';
import redis from '../../lib/redis';
import { normalizeLocation } from '../../../utils/normalizeLocation';
import { isPushConfigured, type PushSubscriptionRecord } from '../../lib/push';
import crypto from 'crypto';
import { toStoredLocation } from '../../../utils/locationAliases';

export const runtime = 'nodejs';

function subscriptionKey(location: string, postalCode: string) {
  return `push-subscriptions:${normalizeLocation(toStoredLocation(location))}:${postalCode}`;
}

function endpointIndexKey(endpoint: string) {
  const hash = crypto.createHash('sha256').update(endpoint).digest('hex');
  return `push-endpoint:${hash}`;
}

function locationValue(location: string, postalCode: string) {
  return `${normalizeLocation(toStoredLocation(location))}:${postalCode}`;
}

function validSubscription(value: unknown): value is PushSubscriptionRecord {
  if (!value || typeof value !== 'object') return false;
  const subscription = value as Partial<PushSubscriptionRecord>;
  return Boolean(
    typeof subscription.endpoint === 'string' &&
    subscription.endpoint.length <= 2048 &&
    subscription.keys &&
    typeof subscription.keys.p256dh === 'string' &&
    typeof subscription.keys.auth === 'string'
  );
}

function validLocation(location: unknown, postalCode: unknown) {
  return Boolean(
    typeof location === 'string' && location.length > 0 && location.length <= 100 &&
    typeof postalCode === 'string' && /^\d{2}-\d{3}$/.test(postalCode)
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const location = searchParams.get('location');
  const postalCode = searchParams.get('postalCode');
  const endpoint = searchParams.get('endpoint');
  let subscribed = false;

  if (location && postalCode && endpoint && validLocation(location, postalCode)) {
    const expectedLocation = locationValue(location, postalCode);
    const indexedLocations = await redis.smembers(endpointIndexKey(endpoint));
    subscribed = indexedLocations.includes(expectedLocation);

    // Fallback dla subskrypcji zapisanych przed dodaniem indeksu endpointów.
    if (!subscribed) {
      const keys = await redis.keys('push-subscriptions:*');
      for (const key of keys) {
        const keyParts = key.match(/^push-subscriptions:(.*):(\d{2}-\d{3})$/);
        if (!keyParts) continue;

        const storedLocation = `${keyParts[1]}:${keyParts[2]}`;
        const subscriptions = await redis.smembers(key);
        const endpointFound = subscriptions.some((item) => {
          try {
            return (JSON.parse(item) as PushSubscriptionRecord).endpoint === endpoint;
          } catch {
            return false;
          }
        });

        if (endpointFound) {
          await redis.sadd(endpointIndexKey(endpoint), storedLocation);
          if (storedLocation === expectedLocation) subscribed = true;
        }
      }
    }
  }

  return NextResponse.json({
    enabled: isPushConfigured(),
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null,
    subscribed,
  });
}

export async function POST(request: Request) {
  try {
    if (!isPushConfigured()) {
      return NextResponse.json({ error: 'Powiadomienia przeglądarkowe nie są jeszcze skonfigurowane.' }, { status: 503 });
    }

    const body = await request.json();
    if (!validLocation(body.location, body.postalCode) || !validSubscription(body.subscription)) {
      return NextResponse.json({ error: 'Nieprawidłowe dane subskrypcji.' }, { status: 400 });
    }

    const key = subscriptionKey(body.location, body.postalCode);
    const existing = await redis.smembers(key);
    for (const item of existing) {
      try {
        if ((JSON.parse(item) as PushSubscriptionRecord).endpoint === body.subscription.endpoint) {
          await redis.srem(key, item);
        }
      } catch {
        await redis.srem(key, item);
      }
    }
    await redis.sadd(key, JSON.stringify(body.subscription));
    await redis.sadd(endpointIndexKey(body.subscription.endpoint), locationValue(body.location, body.postalCode));

    return NextResponse.json({ message: 'Powiadomienia przeglądarkowe zostały włączone.' });
  } catch (error) {
    console.error('Błąd w /api/push-subscribe POST:', error);
    return NextResponse.json({ error: 'Wystąpił błąd serwera.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    if (!validLocation(body.location, body.postalCode) || typeof body.endpoint !== 'string') {
      return NextResponse.json({ error: 'Nieprawidłowe dane subskrypcji.' }, { status: 400 });
    }

    const key = subscriptionKey(body.location, body.postalCode);
    const subscriptions = await redis.smembers(key);
    for (const item of subscriptions) {
      try {
        if ((JSON.parse(item) as PushSubscriptionRecord).endpoint === body.endpoint) {
          await redis.srem(key, item);
        }
      } catch {
        await redis.srem(key, item);
      }
    }

    await redis.srem(endpointIndexKey(body.endpoint), locationValue(body.location, body.postalCode));

    let remainingLocations = 0;
    const keys = await redis.keys('push-subscriptions:*');
    for (const pushKey of keys) {
      const locationSubscriptions = await redis.smembers(pushKey);
      if (locationSubscriptions.some((item) => {
        try {
          return (JSON.parse(item) as PushSubscriptionRecord).endpoint === body.endpoint;
        } catch {
          return false;
        }
      })) {
        remainingLocations += 1;
      }
    }

    return NextResponse.json({
      message: 'Powiadomienia przeglądarkowe zostały wyłączone.',
      remainingLocations,
    });
  } catch (error) {
    console.error('Błąd w /api/push-subscribe DELETE:', error);
    return NextResponse.json({ error: 'Wystąpił błąd serwera.' }, { status: 500 });
  }
}
