import { NextResponse } from 'next/server';
import redis from '../../lib/redis';
import { normalizeLocation } from '../../../utils/normalizeLocation'; // Import funkcji normalizeLocation
import { wasteCategories } from '../../../utils/wasteCategories';
import { isValidIsoDate, todayInWarsaw } from '../../../utils/dates';
import { isAdminAuthorized } from '../../lib/auth';
import { getClientIp, rateLimit } from '../../lib/ratelimit';
import { getMunicipality, municipalityIndexKey } from '../../lib/municipalities';
import { cleanupExpiredSchedule } from '../../lib/scheduleCleanup';
import { toStoredLocation } from '../../../utils/locationAliases';

export async function POST(request: Request) {
  // Zapis harmonogramu tylko dla administratora (nagłówek x-admin-token == ADMIN_TOKEN)
  if (!(await rateLimit(`schedule:${getClientIp(request)}`, 20, 60 * 60))) {
    return NextResponse.json({ error: 'Zbyt wiele prób. Spróbuj później.' }, { status: 429 });
  }
  if (!isAdminAuthorized(request, process.env.ADMIN_TOKEN)) {
    return NextResponse.json({ error: 'Brak autoryzacji' }, { status: 401 });
  }

  try {
    const { locations, postalCode, dates, category, municipality } = await request.json() as {
      locations: string[];
      postalCode: string;
      dates: string[];
      category: string;
      municipality?: string;
    };

    // Walidacja danych wejściowych
    if (!locations || !Array.isArray(locations) || locations.length === 0 || !postalCode || !dates || !Array.isArray(dates) || !category) {
      return NextResponse.json(
        { error: 'Lista miejscowości, kod pocztowy, lista dat i kategoria są wymagane' },
        { status: 400 }
      );
    }

    const postalCodeRegex = /^\d{2}-\d{3}$/;
    if (!postalCodeRegex.test(postalCode)) {
      return NextResponse.json(
        { error: 'Kod pocztowy musi być w formacie XX-XXX (np. 26-025)' },
        { status: 400 }
      );
    }

    if (!wasteCategories.includes(category)) {
      return NextResponse.json(
        { error: `Nieprawidłowa kategoria. Dostępne: ${wasteCategories.join(', ')}` },
        { status: 400 }
      );
    }

    if (municipality !== undefined && (!municipality || !getMunicipality(municipality))) {
      return NextResponse.json({ error: 'Nieprawidłowa gmina' }, { status: 400 });
    }

    if (locations.length > 50 || dates.length === 0 || dates.length > 400) {
      return NextResponse.json(
        { error: 'Zbyt wiele miejscowości (max 50) lub nieprawidłowa liczba dat (1-400)' },
        { status: 400 }
      );
    }

    // Walidacja formatu i istnienia dat (YYYY-MM-DD)
    const cleanDates: string[] = dates.map(d => String(d).trim());
    if (!cleanDates.every(isValidIsoDate)) {
      return NextResponse.json(
        { error: 'Daty muszą być poprawne i w formacie YYYY-MM-DD (np. 2025-03-18)' },
        { status: 400 }
      );
    }

    console.log('cleanDates przed zapisem:', cleanDates);
    const today = todayInWarsaw();
    const activeDates = cleanDates.filter((date) => date >= today);
    const currentYear = Number(today.slice(0, 4));
    const futureScheduleYear = activeDates
      .map((date) => Number(date.slice(0, 4)))
      .filter((year) => year > currentYear)
      .sort((a, b) => a - b)[0];
    const includesCurrentYear = activeDates.some((date) => Number(date.slice(0, 4)) === currentYear);

    // Zapis harmonogramu dla każdej miejscowości
    for (const location of locations) {
      if (typeof location !== 'string' || !location.trim() || location.length > 100) {
        return NextResponse.json({ error: 'Nieprawidłowa nazwa miejscowości' }, { status: 400 });
      }
      // Normalizacja miejscowości za pomocą normalizeLocation
      const normalizedLocation = normalizeLocation(toStoredLocation(location));

      const scheduleKey = `schedule:${normalizedLocation}:${postalCode}:${category}`;
      const existingDates = await cleanupExpiredSchedule(scheduleKey, today);
      const datesToPreserve = includesCurrentYear
        ? existingDates.filter((date) => Number(date.slice(0, 4)) > currentYear)
        : futureScheduleYear
          ? existingDates.filter((date) => Number(date.slice(0, 4)) === futureScheduleYear - 1)
          : [];
      const datesToSave = Array.from(new Set([...datesToPreserve, ...activeDates])).sort();

      // Przy zapisie harmonogramu na bieżący rok zachowaj już wprowadzone
      // harmonogramy z późniejszych lat. Przy zapisie wyłącznie przyszłego
      // roku zachowaj tylko terminy z roku bezpośrednio go poprzedzającego.
      await redis.del(scheduleKey);
      if (datesToSave.length > 0) {
        await redis.sadd(scheduleKey, ...datesToSave as [string, ...string[]]);
      }
      if (municipality) {
        await redis.sadd(municipalityIndexKey(municipality, postalCode), normalizedLocation);
      }
      const savedDates = await redis.smembers(scheduleKey);
      console.log(`Zapisano harmonogram dla ${normalizedLocation} (${postalCode}, ${category}):`, savedDates);
    }

    return NextResponse.json({ message: 'Harmonogram zapisany pomyślnie dla wszystkich miejscowości' });
  } catch (error) {
    console.error('Błąd w /api/schedule:', error);
    return NextResponse.json(
      { error: 'Wystąpił błąd serwera' },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const location = searchParams.get('location');
  const postalCode = searchParams.get('postalCode');
  const category = searchParams.get('category');

  if (!location || !postalCode) {
    return NextResponse.json(
      { error: 'Miejscowość i kod pocztowy są wymagane' },
      { status: 400 }
    );
  }

  // Normalizacja miejscowości za pomocą normalizeLocation
  const normalizedLocation = normalizeLocation(toStoredLocation(location));

  const scheduleKey = category
    ? `schedule:${normalizedLocation}:${postalCode}:${category}`
    : `schedule:${normalizedLocation}:${postalCode}`;
  const dates = await cleanupExpiredSchedule(scheduleKey);

  console.log('Odczytane daty z GET:', dates);
  return NextResponse.json({ location: normalizedLocation, postalCode, category, dates });
}