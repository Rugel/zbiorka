import { NextResponse } from 'next/server';
import redis from '../../lib/redis';

export async function GET() {
  try {
    const keys = await redis.keys('schedule:*:*:*');
    const postalCodes = new Set<string>();

    keys.forEach((key) => {
      const parts = key.split(':');
      const postalCode = parts[2];

      if (/^\d{2}-\d{3}$/.test(postalCode)) {
        postalCodes.add(postalCode);
      }
    });

    return NextResponse.json({ postalCodes: Array.from(postalCodes).sort() });
  } catch (error) {
    console.error('Błąd podczas pobierania kodów pocztowych z Redis:', error);
    return NextResponse.json({ error: 'Wystąpił błąd serwera' }, { status: 500 });
  }
}