import redis from './redis';
import {
  getMunicipality,
  getMunicipalitySeedLocationNames,
  isMunicipalitySlug,
  locationBelongsToMunicipality,
  locationMatchesSeed,
} from './municipalities';
import { toDisplayLocation } from '../../utils/locationAliases';

/** Zwraca wszystkie lokalizacje mające harmonogram w wybranej gminie. */
export async function getMunicipalityLocations(slug: string) {
  const municipality = getMunicipality(slug);
  if (!municipality || !isMunicipalitySlug(slug)) return [];

  const rows = (await redis.keys('schedule:*:*:*'))
    .map((key) => {
      const [, location, postalCode] = key.split(':');
      return { location, postalCode };
    })
    .filter(({ location, postalCode }) => Boolean(location) && /^\d{2}-\d{3}$/.test(postalCode));

  const indexedPostalCodes = new Set(
    (await redis.keys(`municipality-index:${slug}:*`))
      .map((key) => key.split(':').at(-1))
      .filter((code): code is string => Boolean(code)),
  );
  const configuredPostalCodes = new Set(municipality.postalCodes);
  const seedPostalCodes = new Set(
    rows
      .filter(({ location }) => getMunicipalitySeedLocationNames(slug).some((seed) => locationMatchesSeed(location, seed)))
      .map(({ postalCode }) => postalCode),
  );

  const locations = new Set(municipality.locationNames);
  for (const { location, postalCode } of rows) {
    const belongsToMunicipality = indexedPostalCodes.has(postalCode)
      || seedPostalCodes.has(postalCode)
      || configuredPostalCodes.has(postalCode);

    const displayLocation = toDisplayLocation(location);
    if (belongsToMunicipality && (
      municipality.postalCodes.length === 0
      || locationBelongsToMunicipality(slug, displayLocation, postalCode)
    )) {
      locations.add(displayLocation);
    }
  }

  return Array.from(locations)
    .map(toDisplayLocation)
    .filter((location, index, allLocations) => allLocations.indexOf(location) === index)
    .sort((a, b) => a.localeCompare(b, 'pl'));
}
