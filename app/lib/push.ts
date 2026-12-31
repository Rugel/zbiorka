import * as webpush from 'web-push';
import { normalizeLocation } from '../../utils/normalizeLocation';
import { toStoredLocation } from '../../utils/locationAliases';

export type PushSubscriptionRecord = {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
};

export function pushSubscriptionKey(location: string, postalCode: string) {
  return `push-subscriptions:${normalizeLocation(toStoredLocation(location))}:${postalCode}`;
}

/** Upstash może zwrócić wartość SET jako string albo jako już zdeserializowany obiekt. */
export function parsePushSubscription(value: unknown): PushSubscriptionRecord | null {
  let parsed: unknown = value;

  if (typeof value === 'string') {
    try {
      parsed = JSON.parse(value);
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== 'object') return null;

  const subscription = parsed as Partial<PushSubscriptionRecord>;
  if (
    typeof subscription.endpoint !== 'string' ||
    !subscription.keys ||
    typeof subscription.keys.p256dh !== 'string' ||
    typeof subscription.keys.auth !== 'string'
  ) {
    return null;
  }

  return parsed as PushSubscriptionRecord;
}

export function isPushConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
    process.env.VAPID_PRIVATE_KEY &&
    process.env.VAPID_SUBJECT
  );
}

function configurePush() {
  if (!isPushConfigured()) return false;

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT as string,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string,
    process.env.VAPID_PRIVATE_KEY as string
  );
  return true;
}

export async function sendPushNotification(
  subscription: PushSubscriptionRecord,
  payload: { title: string; body: string; url?: string }
) {
  if (!configurePush()) {
    throw new Error('Powiadomienia push nie są skonfigurowane: brakuje kluczy VAPID.');
  }

  await webpush.sendNotification(subscription, JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/',
    icon: '/web-app-manifest-192x192.png',
    badge: '/web-app-manifest-192x192.png',
  }));
}
