import { NextResponse } from 'next/server';
import redis from '../../lib/redis';
import { normalizeLocation } from '../../../utils/normalizeLocation';
import { isPushConfigured, type PushSubscriptionRecord } from '../../lib/push';

export const runtime = 'nodejs';

function subscriptionKey(location: string, postalCode: string) {
  return `push-subscriptions:${normalizeLocation(location)}:${postalCode}`;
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

export async function GET() {
  return NextResponse.json({
    enabled: isPushConfigured(),
    publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null,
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

    return NextResponse.json({ message: 'Powiadomienia przeglądarkowe zostały wyłączone.' });
  } catch (error) {
    console.error('Błąd w /api/push-subscribe DELETE:', error);
    return NextResponse.json({ error: 'Wystąpił błąd serwera.' }, { status: 500 });
  }
}
