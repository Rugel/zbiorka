import dotenv from 'dotenv';
import { Redis } from '@upstash/redis';

dotenv.config({ path: '.env.local' });

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

async function forEachBatch(items, worker, batchSize = 20) {
  for (let index = 0; index < items.length; index += batchSize) {
    await Promise.all(items.slice(index, index + batchSize).map(worker));
  }
}

function normalizeLocation(location) {
  return location
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => word
      .split('-')
      .map((part) => {
        const lowerPart = part.toLocaleLowerCase('pl-PL');
        if (/^[ivxlcdm]+$/.test(lowerPart)) return lowerPart.toLocaleUpperCase('pl-PL');
        return lowerPart.charAt(0).toLocaleUpperCase('pl-PL') + lowerPart.slice(1);
      })
      .join('-'))
    .join(' ');
}

function scheduleParts(key) {
  const parts = key.split(':');
  if (parts.length < 4 || parts[0] !== 'schedule') return null;
  return {
    location: parts.slice(1, -2).join(':'),
    postalCode: parts.at(-2),
    category: parts.at(-1),
  };
}

async function migrateScheduleKeys() {
  const keys = await redis.keys('schedule:*');
  const grouped = new Map();

  await forEachBatch(keys, async (key) => {
    const parts = scheduleParts(key);
    if (!parts || !/^\d{2}-\d{3}$/.test(parts.postalCode)) return;
    const normalizedLocation = normalizeLocation(parts.location);
    const canonicalKey = `schedule:${normalizedLocation}:${parts.postalCode}:${parts.category}`;
    const dates = await redis.smembers(key);
    const current = grouped.get(canonicalKey) ?? new Set();
    dates.forEach((date) => current.add(date));
    grouped.set(canonicalKey, current);
  });

  await forEachBatch([...grouped], async ([canonicalKey, dates]) => {
    await redis.del(canonicalKey);
    if (dates.size > 0) await redis.sadd(canonicalKey, ...dates);
  });

  await forEachBatch(keys, async (key) => {
    const parts = scheduleParts(key);
    if (!parts || !/^\d{2}-\d{3}$/.test(parts.postalCode)) return;
    const canonicalKey = `schedule:${normalizeLocation(parts.location)}:${parts.postalCode}:${parts.category}`;
    if (key !== canonicalKey) await redis.del(key);
  });

  return { scanned: keys.length, canonical: grouped.size };
}

async function migrateMunicipalityIndexes() {
  const keys = await redis.keys('municipality-index:*');
  await forEachBatch(keys, async (key) => {
    const locations = await redis.smembers(key);
    const normalized = [...new Set(locations.map(normalizeLocation))];
    await redis.del(key);
    if (normalized.length > 0) await redis.sadd(key, ...normalized);
  });
  return keys.length;
}

async function migrateLocationSetKeys(pattern, prefix) {
  const keys = await redis.keys(pattern);
  const grouped = new Map();

  await forEachBatch(keys, async (key) => {
    const match = key.match(new RegExp(`^${prefix}:(.*):(\\d{2}-\\d{3})$`));
    if (!match) return;
    const canonicalKey = `${prefix}:${normalizeLocation(match[1])}:${match[2]}`;
    const values = await redis.smembers(key);
    const current = grouped.get(canonicalKey) ?? new Set();
    values.forEach((value) => current.add(value));
    grouped.set(canonicalKey, current);
  });

  await forEachBatch([...grouped], async ([canonicalKey, values]) => {
    await redis.del(canonicalKey);
    if (values.size > 0) await redis.sadd(canonicalKey, ...values);
  });
  await forEachBatch(keys, async (key) => {
    const match = key.match(new RegExp(`^${prefix}:(.*):(\\d{2}-\\d{3})$`));
    if (!match) return;
    const canonicalKey = `${prefix}:${normalizeLocation(match[1])}:${match[2]}`;
    if (key !== canonicalKey) await redis.del(key);
  });
  return keys.length;
}

async function migratePushKeys() {
  const keys = await redis.keys('push-subscriptions:*');
  const grouped = new Map();

  await forEachBatch(keys, async (key) => {
    const match = key.match(/^push-subscriptions:(.*):(\d{2}-\d{3})$/);
    if (!match) return;
    const canonicalKey = `push-subscriptions:${normalizeLocation(match[1])}:${match[2]}`;
    const values = await redis.smembers(key);
    const current = grouped.get(canonicalKey) ?? new Set();
    values.forEach((value) => current.add(value));
    grouped.set(canonicalKey, current);
  });

  await forEachBatch([...grouped], async ([canonicalKey, values]) => {
    await redis.del(canonicalKey);
    if (values.size > 0) await redis.sadd(canonicalKey, ...values);
  });
  await forEachBatch(keys, async (key) => {
    const match = key.match(/^push-subscriptions:(.*):(\d{2}-\d{3})$/);
    if (!match) return;
    const canonicalKey = `push-subscriptions:${normalizeLocation(match[1])}:${match[2]}`;
    if (key !== canonicalKey) await redis.del(key);
  });
  return keys.length;
}

async function migratePushEndpointIndexes() {
  const keys = await redis.keys('push-endpoint:*');
  await forEachBatch(keys, async (key) => {
    const values = await redis.smembers(key);
    const normalized = [...new Set(values.map((value) => {
      const match = value.match(/^(.*):(\d{2}-\d{3})$/);
      return match ? `${normalizeLocation(match[1])}:${match[2]}` : value;
    }))];
    await redis.del(key);
    if (normalized.length > 0) await redis.sadd(key, ...normalized);
  });
  return keys.length;
}

const schedule = await migrateScheduleKeys();
const municipalityIndexes = await migrateMunicipalityIndexes();
const emailSubscriptions = await migrateLocationSetKeys('subscriptions:*', 'subscriptions');
const pushSubscriptions = await migratePushKeys();
const pushIndexes = await migratePushEndpointIndexes();

console.log(JSON.stringify({ schedule, municipalityIndexes, emailSubscriptions, pushSubscriptions, pushIndexes }, null, 2));