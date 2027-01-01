import redis from './redis';
import { getPrimaryPostalLocation } from '../../utils/primaryPostalLocations';

const CACHE_PREFIX = 'postal-primary-location:';
const CACHE_TTL_SECONDS = 60 * 60 * 24 * 30;
const SOURCE_URL = 'https://danepubliczne.com/kody-pocztowe';

type PostalLocationCandidate = {
  name: string;
  addressPoints: number;
};

export async function getPrimaryPostalLocationFromSource(postalCode: string, fallbackLocations: string[]) {
  const configuredLocation = getPrimaryPostalLocation(postalCode, []);
  if (configuredLocation) return configuredLocation;

  const cacheKey = `${CACHE_PREFIX}${postalCode}`;

  try {
    const cachedLocation = await redis.get<string>(cacheKey);
    if (cachedLocation) return cachedLocation;
  } catch (error) {
    console.error(`Nie udało się odczytać cache dla kodu ${postalCode}:`, error);
  }

  try {
    const location = await fetchPrimaryPostalLocation(postalCode);
    if (location) {
      await redis.set(cacheKey, location, { ex: CACHE_TTL_SECONDS });
      return location;
    }
  } catch (error) {
    console.error(`Nie udało się pobrać miejscowości dla kodu ${postalCode}:`, error);
  }

  // Awaryjnie użyj poprzedniego lokalnego mapowania lub danych harmonogramu.
  return getPrimaryPostalLocation(postalCode, fallbackLocations);
}

async function fetchPrimaryPostalLocation(postalCode: string) {
  const response = await fetch(`${SOURCE_URL}/${postalCode}`, {
    headers: { 'User-Agent': 'TrashAlert/1.0' },
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Źródło zwróciło HTTP ${response.status}`);
  }

  const html = await response.text();
  const candidates = parsePostalLocationCandidates(html);
  return candidates
    .sort((a, b) => b.addressPoints - a.addressPoints)[0]
    ?.name;
}

function parsePostalLocationCandidates(html: string): PostalLocationCandidate[] {
  const sectionMatch = html.match(/<h2[^>]*id=["']miejscowosci["'][^>]*>[\s\S]*?<\/table>/i);
  if (!sectionMatch) return [];

  const rows = sectionMatch[0].match(/<tr>[\s\S]*?<\/tr>/gi) ?? [];
  return rows.flatMap((row) => {
    const nameMatch = row.match(/<th[^>]*scope=["']row["'][^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
    const pointsMatch = row.match(/<td[^>]*class=["'][^"']*\bn\b[^"']*["'][^>]*>\s*([\d\s.,]+)\s*<\/td>/i);
    if (!nameMatch || !pointsMatch) return [];

    const name = decodeHtml(nameMatch[1]).trim();
    const addressPoints = Number(pointsMatch[1].replace(/\s/g, '').replace(',', '.'));
    if (!name || !Number.isFinite(addressPoints)) return [];

    return [{ name, addressPoints }];
  });
}

function decodeHtml(value: string) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replaceAll(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}