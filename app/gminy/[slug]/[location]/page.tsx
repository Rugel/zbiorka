import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Breadcrumbs from '../../../modules/Breadcrumbs';
import { getMunicipality, municipalities, slugifyLocation } from '../../../lib/municipalities';
import { getMunicipalityLocations } from '../../../lib/municipalityLocations';
import { getLocationSchedules } from '../../../lib/locationSchedule';
import styles from './page.module.css';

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
    title: `Harmonogram wywozu śmieci ${location} | Gmina ${municipality.name}`,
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
  const schedules = await getLocationSchedules(location);
  const scheduleYears = Array.from(new Set(
    schedules.flatMap((schedule) => schedule.categories.flatMap((category) => category.dates.map((date) => date.slice(0, 4)))),
  )).sort();
  const scheduleYearDescription = scheduleYears.length === 1
    ? `Harmonogram na ${scheduleYears[0]} r.`
    : `Lata harmonogramu: ${scheduleYears.join(', ')}.`;

  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', item: '/' }, { name: `Gmina ${municipality.name}`, item: `/gminy/${slug}` }, { name: location, item: `/gminy/${slug}/${locationSlug}` }]} />
      <main className={`container ${styles.page}`}>
        <header className={styles.pageHeader}>
          <p className={styles.eyebrow}>Harmonogram odbioru odpadów</p>
          <h1>{location}</h1>
          <p className={styles.intro}>
            {location} znajduje się w gminie {municipality.name} ({municipality.county}). Kod pocztowy może być inny niż w pozostałej części gminy — wybierz właściwy kod, aby otrzymać odpowiedni harmonogram.
          </p>
        </header>
        {schedules.length > 0 ? (
          <div className={styles.scheduleList}>
            {schedules.map((schedule) => (
              <section className={styles.scheduleCard} key={schedule.postalCode}>
                <header className={styles.scheduleHeader}>
                  <div>
                    <p className={styles.cardEyebrow}>Kod pocztowy</p>
                    <h2>{schedule.postalCode}</h2>
                  </div>
                  <p className={styles.year}>{scheduleYearDescription}</p>
                </header>
                <ul className={styles.categoryList}>
                  {schedule.categories.map((category) => (
                    <li className={styles.category} key={category.category}>
                      <h3>{category.label}</h3>
                      {category.dates.length > 0 ? (
                        <ul className={styles.dateList} aria-label={`Terminy odbioru: ${category.label}`}>
                          {category.dates.map((date) => (
                            <li key={date}>{`${date.slice(8, 10)}.${date.slice(5, 7)}`}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className={styles.noDates}>Brak zaplanowanych terminów.</p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <p className={styles.emptyState}>Brak opublikowanych terminów dla tej lokalizacji.</p>
        )}
        <p className={styles.actionIntro}>Możesz otrzymywać bezpłatne powiadomienia e-mail o terminach odbioru odpadów lub dodać harmonogram do kalendarza.</p>
        <div className={styles.actions}>
          <Link className="button" href="/subscribe">Włącz powiadomienia</Link>
          <Link className="button" href="/calendar">Dodaj do kalendarza</Link>
        </div>
      </main>
    </>
  );
}