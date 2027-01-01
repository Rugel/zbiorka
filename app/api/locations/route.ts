import { NextResponse } from 'next/server';
import redis from '../../lib/redis';
import {
  getMunicipality,
  getMunicipalitySeedLocationNames,
  isMunicipalitySlug,
  locationBelongsToMunicipality,
  locationMatchesSeed,
} from '../../lib/municipalities';
import { toDisplayLocation } from '../../../utils/locationAliases';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const postalCode = searchParams.get('postalCode');
  const municipality = searchParams.get('municipality');

  if (!postalCode || !validatePostalCode(postalCode)) {
    return NextResponse.json({ error: 'Nieprawidłowy kod pocztowy' }, { status: 400 });
  }

  try {
    // Pobierz wszystkie klucze związane z harmonogramami dla danego kodu pocztowego
    const keys = await redis.keys(`schedule:*:${postalCode}:*`);

    if (!keys.length) {
      return NextResponse.json({ locations: [] });
    }

    // Pobierz unikalne lokalizacje (location) z kluczy
    const locationsSet = new Set<string>();
    keys.forEach((key) => {
      const parts = key.split(':');
      if (parts.length >= 3) {
        locationsSet.add(parts[1]); // parts[1] to location
      }
    });

    let allowedForMunicipality = true;
    if (municipality && isMunicipalitySlug(municipality)) {
      const allKeys = await redis.keys('schedule:*:*:*');
      const seedPostalCodes = new Set(
        allKeys
          .map((key) => {
            const parts = key.split(':');
            return { location: parts[1], postalCode: parts[2] };
          })
          .filter(({ location, postalCode: code }) => code && getMunicipalitySeedLocationNames(municipality).some((seed) => locationMatchesSeed(location, seed)))
          .map(({ postalCode: code }) => code),
      );
      const configuredPostalCodes = new Set(getMunicipality(municipality)?.postalCodes ?? []);
      const indexedPostalCodes = new Set((await redis.keys(`municipality-index:${municipality}:*`)).map((key) => key.split(':').at(-1)).filter((code): code is string => Boolean(code)));
      allowedForMunicipality = indexedPostalCodes.has(postalCode) || seedPostalCodes.has(postalCode) || configuredPostalCodes.has(postalCode);
    }

    const locations = Array.from(locationsSet)
      .map(toDisplayLocation)
      .filter((location) => {
        if (!municipality || !isMunicipalitySlug(municipality)) return true;
        if (!allowedForMunicipality) return false;
        const configuredPostalCodes = getMunicipality(municipality)?.postalCodes ?? [];
        return configuredPostalCodes.length === 0
          || locationBelongsToMunicipality(municipality, location, postalCode);
      })
      .filter((location, index, allLocations) => allLocations.indexOf(location) === index)
      .sort((a, b) => a.localeCompare(b, 'pl'));

    return NextResponse.json({ locations });
  } catch (error) {
    console.error('Błąd podczas pobierania lokalizacji z Redis:', error);
    return NextResponse.json({ error: 'Wystąpił błąd serwera' }, { status: 500 });
  }
}

function validatePostalCode(code: string) {
  const postalCodeRegex = /^\d{2}-\d{3}$/;
  return postalCodeRegex.test(code);
}