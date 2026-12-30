import { NextResponse } from 'next/server';
import redis from '../../lib/redis';
import { getMunicipality, getMunicipalitySeedLocationNames, isMunicipalitySlug, locationMatchesSeed } from '../../lib/municipalities';
import { getPrimaryPostalLocationFromSource } from '../../lib/postalLocations';
import { toDisplayLocation } from '../../../utils/locationAliases';

export async function GET(request: Request) {
  const municipality = new URL(request.url).searchParams.get('municipality');
  try {
    const keys = await redis.keys('schedule:*:*:*');
    const postalCodes = new Map<string, Set<string>>();
    const rows = keys.map((key) => {
      const parts = key.split(':');
      return { location: parts[1], postalCode: parts[2] };
    }).filter(({ location, postalCode }) => location && /^\d{2}-\d{3}$/.test(postalCode));

    const seedPostalCodes = municipality
      ? new Set(
        rows
          .filter(({ location }) => isMunicipalitySlug(municipality)
            ? getMunicipalitySeedLocationNames(municipality).some((seed) => locationMatchesSeed(location, seed))
            : locationMatchesSeed(location, municipality))
          .map(({ postalCode }) => postalCode),
      )
      : null;
    const configuredPostalCodes = municipality && isMunicipalitySlug(municipality)
      ? new Set(getMunicipality(municipality)?.postalCodes ?? [])
      : new Set<string>();
    const indexedPostalCodes = municipality && isMunicipalitySlug(municipality)
      ? new Set((await redis.keys(`municipality-index:${municipality}:*`)).map((key) => key.split(':').at(-1)).filter((code): code is string => Boolean(code)))
      : new Set<string>();

    rows.forEach(({ postalCode, location }) => {
      const belongsToMunicipality = !municipality
        || (indexedPostalCodes.has(postalCode) || seedPostalCodes?.has(postalCode) || configuredPostalCodes.has(postalCode));

      if (belongsToMunicipality) {
        const locations = postalCodes.get(postalCode) || new Set<string>();
          locations.add(toDisplayLocation(location));
        postalCodes.set(postalCode, locations);
      }
    });

    const postalCodeOptions = await Promise.all(
      Array.from(postalCodes.entries())
        .sort(([postalCodeA], [postalCodeB]) => postalCodeA.localeCompare(postalCodeB))
        .map(async ([postalCode, locations]) => ({
          postalCode,
          // Kod pocztowy może obejmować wiele miejscowości i ulic, ale w
          // podpowiedzi kodu pokazujemy miejscowość główną ustaloną automatycznie
          // na podstawie publicznej bazy przypisań kodów pocztowych.
          locations: [await getPrimaryPostalLocationFromSource(postalCode, Array.from(locations))],
        })),
    );

    return NextResponse.json({ postalCodes: postalCodeOptions });
  } catch (error) {
    console.error('Błąd podczas pobierania kodów pocztowych z Redis:', error);
    return NextResponse.json({ error: 'Wystąpił błąd serwera' }, { status: 500 });
  }
}