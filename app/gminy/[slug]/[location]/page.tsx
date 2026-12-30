import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Breadcrumbs from '../../../modules/Breadcrumbs';
import { getMunicipality, municipalities, slugifyLocation } from '../../../lib/municipalities';
import { getMunicipalityLocations } from '../../../lib/municipalityLocations';

type PageProps = { params: Promise<{ slug: string; location: string }> };

export async function generateStaticParams() {
  const params = [];
  for (const municipality of municipalities) {
    const locations = await getMunicipalityLocations(municipality.slug);
    params.push(...locations.map((location) => ({ slug: municipality.slug, location: slugifyLocation(location) })));
  }
  return params;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, location: locationSlug } = await params;
  const municipality = getMunicipality(slug);
  const locations = municipality ? await getMunicipalityLocations(slug) : [];
  const location = locations.find((name) => slugifyLocation(name) === locationSlug);
  if (!municipality || !location) return {};
  return {
    title: `Harmonogram wywozu śmieci ${location} 2026 | Gmina ${municipality.name}`,
    description: `Sprawdź harmonogram odbioru odpadów w miejscowości ${location}, gmina ${municipality.name}. Włącz bezpłatne przypomnienia e-mail.`,
    alternates: { canonical: `/gminy/${slug}/${locationSlug}` },
  };
}

export default async function LocationPage({ params }: PageProps) {
  const { slug, location: locationSlug } = await params;
  const municipality = getMunicipality(slug);
  const locations = municipality ? await getMunicipalityLocations(slug) : [];
  const location = locations.find((name) => slugifyLocation(name) === locationSlug);
  if (!municipality || !location) notFound();

  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', item: '/' }, { name: `Gmina ${municipality.name}`, item: `/gminy/${slug}` }, { name: location, item: `/gminy/${slug}/${locationSlug}` }]} />
      <main className="container">
        <h1>Harmonogram wywozu śmieci w {location}</h1>
        <p>{location} znajduje się w gminie {municipality.name} ({municipality.county}). Kod pocztowy może być inny niż w pozostałej części gminy — wybierz właściwy kod, aby otrzymać odpowiedni harmonogram.</p>
        <p>Możesz otrzymywać bezpłatne powiadomienia e-mail o terminach odbioru odpadów lub dodać harmonogram do kalendarza.</p>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Link className="button" href="/subscribe">Włącz powiadomienia</Link>
          <Link className="button" href="/calendar">Dodaj do kalendarza</Link>
        </div>
      </main>
    </>
  );
}