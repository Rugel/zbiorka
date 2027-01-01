import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import dotenv from 'dotenv';
import { Redis } from '@upstash/redis';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const inputPath = args.find((argument) => !argument.startsWith('--')) ?? 'data/schedules/bodzentyn-2027.json';
const catalogPath = args.find((argument) => argument.startsWith('--catalog='))?.slice('--catalog='.length);
const categories = new Set(['mixed', 'plastics', 'glass', 'paper', 'bio', 'bulky', 'electronics', 'ash', 'textiles']);
const monthDays = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail(message);
}

// Musi być zgodne z utils/normalizeLocation.ts, ponieważ ta sama wartość
// jest później używana do odczytu harmonogramu przez /api/schedule.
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

function isoDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  assert(date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day, `Nieprawidłowa data: ${year}-${month}-${day}`);
  return date.toISOString().slice(0, 10);
}

function parseSchedule(document) {
  assert(document && typeof document === 'object', 'Dokument musi być obiektem JSON.');
  assert(typeof document.municipality === 'string' && document.municipality.length > 0, 'Brak pola municipality.');
  assert(Number.isInteger(document.year) && document.year >= 2020 && document.year <= 2100, 'Pole year musi być poprawnym rokiem.');
  assert(/^\d{2}-\d{3}$/.test(document.postalCode), 'Pole postalCode musi mieć format XX-XXX.');
  assert(Array.isArray(document.groups) && document.groups.length > 0, 'Lista groups nie może być pusta.');

  const records = [];
  for (const [groupIndex, group] of document.groups.entries()) {
    assert(Array.isArray(group.locations) && group.locations.length > 0, `Grupa ${groupIndex + 1}: brak locations.`);
    assert(group.schedule && typeof group.schedule === 'object', `Grupa ${groupIndex + 1}: brak schedule.`);
    for (const [category, months] of Object.entries(group.schedule)) {
      assert(categories.has(category), `Grupa ${groupIndex + 1}: nieznana kategoria ${category}.`);
      assert(months && typeof months === 'object', `Grupa ${groupIndex + 1}, ${category}: nieprawidłowe miesiące.`);
      const dates = [];
      for (const [monthText, days] of Object.entries(months)) {
        const month = Number(monthText);
        assert(Number.isInteger(month) && month >= 1 && month <= 12, `Nieprawidłowy miesiąc: ${monthText}.`);
        assert(Array.isArray(days), `Miesiąc ${monthText}, ${category}: dni muszą być tablicą.`);
        for (const day of days) {
          assert(Number.isInteger(day) && day >= 1 && day <= monthDays[month - 1], `Nieprawidłowy dzień ${day} dla miesiąca ${month}.`);
          dates.push(isoDate(document.year, month, day));
        }
      }
      records.push({ locations: group.locations, category, dates: [...new Set(dates)].sort() });
    }
  }
  return { ...document, records };
}

async function importSchedule(document) {
  const redis = new Redis({ url: process.env.UPSTASH_REDIS_REST_URL, token: process.env.UPSTASH_REDIS_REST_TOKEN });
  const uniqueLocations = new Set(document.groups.flatMap((group) => group.locations).map(normalizeLocation));
  const municipalityIndexKey = `municipality-index:${document.municipality}:${document.postalCode}`;
  const operations = [];

  // Usuń stare warianty kluczy tylko dla lokalizacji należących do importu.
  // Dzięki temu ponowny import naprawia również dane zapisane wcześniejszym,
  // niezgodnym sposobem kapitalizacji.
  if (!dryRun) {
    const locationKeys = await redis.keys(`schedule:*:${document.postalCode}:*`);
    for (const key of locationKeys) {
      const [, storedLocation] = key.split(':');
      if (storedLocation && uniqueLocations.has(normalizeLocation(storedLocation))) {
        await redis.del(key);
      }
    }
    await redis.del(municipalityIndexKey);
  }

  for (const record of document.records) {
    for (const location of record.locations) {
      const normalizedLocation = normalizeLocation(location);
      const key = `schedule:${normalizedLocation}:${document.postalCode}:${record.category}`;
      const existing = dryRun ? [] : await redis.smembers(key);
      const preserved = existing.filter((date) => !date.startsWith(`${document.year}-`));
      const dates = [...new Set([...preserved, ...record.dates])].sort();
      operations.push({ key, location: normalizedLocation, category: record.category, dates });
    }
  }

  console.log(`${dryRun ? '[DRY-RUN] ' : ''}Gmina: ${document.municipality}, rok: ${document.year}, lokalizacje: ${uniqueLocations.size}, operacje: ${operations.length}`);
  if (dryRun) return;

  for (const operation of operations) {
    await redis.del(operation.key);
    if (operation.dates.length > 0) await redis.sadd(operation.key, ...operation.dates);
    await redis.sadd(municipalityIndexKey, operation.location);
  }
  console.log(`Zaimportowano ${operations.length} harmonogramów do Redis.`);
}

const document = JSON.parse(await fs.readFile(path.resolve(process.cwd(), inputPath), 'utf8'));
const parsed = parseSchedule(document);
if (catalogPath) {
  const validation = spawnSync(process.execPath, [
    path.resolve(process.cwd(), 'scripts/validate-location-names.mjs'),
    catalogPath,
    inputPath,
  ], { stdio: 'inherit' });
  if (validation.status !== 0) {
    console.warn('Nie udało się wykonać walidacji SIMC. Import będzie kontynuowany.');
  }
}
await importSchedule(parsed);