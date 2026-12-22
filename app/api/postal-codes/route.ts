import { NextResponse } from 'next/server';
import redis from '../../lib/redis';

export async function GET() {
  try {
    const keys = await redis.keys('schedule:*:*:*');
    const postalCodes = new Map<string, Set<string>>();

    keys.forEach((key) => {
      const parts = key.split(':');
      const postalCode = parts[2];
      const location = parts[1];

      if (/^\d{2}-\d{3}$/.test(postalCode) && location) {
        const locations = postalCodes.get(postalCode) || new Set<string>();
        locations.add(location);
        postalCodes.set(postalCode, locations);
      }
    });

    const postalCodeOptions = Array.from(postalCodes.entries())
      .sort(([postalCodeA], [postalCodeB]) => postalCodeA.localeCompare(postalCodeB))
      .map(([postalCode, locations]) => ({
        postalCode,
        locations: Array.from(locations).sort(),
      }));

    return NextResponse.json({ postalCodes: postalCodeOptions });
  } catch (error) {
    console.error('Błąd podczas pobierania kodów pocztowych z Redis:', error);
    return NextResponse.json({ error: 'Wystąpił błąd serwera' }, { status: 500 });
  }
}