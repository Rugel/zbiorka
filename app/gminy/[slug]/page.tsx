import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Breadcrumbs from '../../modules/Breadcrumbs';
import { getMunicipality, municipalities, slugifyLocation } from '../../lib/municipalities';

type PageProps = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return municipalities.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const municipality = getMunicipality(slug);
  if (!municipality) return {};

  return {
    title: `Harmonogram wywozu śmieci w gminie ${municipality.name} 2026`,
    description: `${municipality.description} Otrzymuj przypomnienia o terminach odbioru odpadów komunalnych.`,
    alternates: { canonical: `/gminy/${municipality.slug}` },
    openGraph: {
      title: `Harmonogram wywozu śmieci w gminie ${municipality.name} 2026`,
      description: municipality.description,
      url: `/gminy/${municipality.slug}`,
    },
  };
}

export default async function MunicipalityPage({ params }: PageProps) {
  const { slug } = await params;
  const municipality = getMunicipality(slug);
  if (!municipality) notFound();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: `Harmonogram wywozu śmieci w gminie ${municipality.name}`,
    description: municipality.description,
    url: `https://zbiorka.vercel.app/gminy/${municipality.slug}`,
    about: { '@type': 'AdministrativeArea', name: `Gmina ${municipality.name}` },
  };

  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', item: '/' }, { name: `Gmina ${municipality.name}`, item: `/gminy/${municipality.slug}` }]} />
      <main className="container">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <h1>Harmonogram wywozu śmieci w gminie {municipality.name}</h1>
        <p>{municipality.description} Obszar należy do {municipality.county}.</p>
        <h2>Obsługiwane miejscowości</h2>
        <ul>
          {municipality.locationNames.map((location) => (
            <li key={location}>
              <Link href={`/gminy/${municipality.slug}/${slugifyLocation(location)}`}>
                Harmonogram odpadów — {location}
              </Link>
            </li>
          ))}
        </ul>
        <h2>Jak sprawdzić termin odbioru odpadów?</h2>
        <p>Wybierz swoją miejscowość lub ulicę oraz kod pocztowy. Kod pocztowy służy do znalezienia właściwego harmonogramu i nie określa gminy.</p>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <Link className="button" href={`/subscribe?municipality=${municipality.slug}`}>Włącz powiadomienia e-mail</Link>
          <Link className="button" href={`/calendar?municipality=${municipality.slug}`}>Dodaj terminy do kalendarza</Link>
        </div>
        <h2>Najczęstsze pytania</h2>
        <h3>Czy Cedzyna należy do gminy Górno?</h3>
        <p>{municipality.slug === 'gorno' ? 'Tak. Cedzyna jest miejscowością w gminie Górno. Może mieć inny kod pocztowy niż pozostałe miejscowości gminy, ale nadal jest przypisana do tej samej gminy.' : `Tak, strona dotyczy gminy ${municipality.name}.`}</p>
        <h3>Czy usługa TrashAlert jest bezpłatna?</h3>
        <p>Tak. Powiadomienia e-mail o terminach odbioru odpadów są bezpłatne.</p>
      </main>
    </>
  );
}