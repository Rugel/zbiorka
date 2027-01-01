import { NextResponse } from 'next/server';
import { getMunicipality } from '../../lib/municipalities';
import { getMunicipalityLocations } from '../../lib/municipalityLocations';
import { getLocationSchedules } from '../../lib/locationSchedule';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const municipalitySlug = searchParams.get('municipality');
  const location = searchParams.get('location');

  if (!municipalitySlug || !location) {
    return NextResponse.json({ error: 'Gmina i miejscowość są wymagane.' }, { status: 400 });
  }

  if (!getMunicipality(municipalitySlug)) {
    return NextResponse.json({ error: 'Nieprawidłowa gmina.' }, { status: 404 });
  }

  try {
    const locations = await getMunicipalityLocations(municipalitySlug);
    if (!locations.includes(location)) {
      return NextResponse.json({ error: 'Nie znaleziono miejscowości w tej gminie.' }, { status: 404 });
    }

    const schedules = await getLocationSchedules(location);
    return NextResponse.json(
      { schedules },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('Błąd podczas pobierania harmonogramu gminy:', error);
    return NextResponse.json({ error: 'Nie udało się pobrać harmonogramu.' }, { status: 500 });
  }
}
