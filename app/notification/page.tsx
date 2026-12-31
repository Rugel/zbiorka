import type { Metadata } from 'next';
import Link from 'next/link';

type NotificationPageProps = {
  searchParams: Promise<{
    location?: string;
    postalCode?: string;
    date?: string;
    categories?: string;
  }>;
};

export const metadata: Metadata = {
  title: 'Przypomnienie o odbiorze odpadów',
  description: 'Szczegóły najbliższego odbioru odpadów.',
};

function formatDate(date: string) {
  const parsedDate = new Date(`${date}T12:00:00+01:00`);
  if (Number.isNaN(parsedDate.getTime())) return date;

  return new Intl.DateTimeFormat('pl-PL', {
    dateStyle: 'full',
    timeZone: 'Europe/Warsaw',
  }).format(parsedDate);
}

export default async function NotificationPage({ searchParams }: NotificationPageProps) {
  const params = await searchParams;
  const location = params.location || 'Twoja lokalizacja';
  const postalCode = params.postalCode || '';
  const date = params.date || '';
  const categories = params.categories
    ? params.categories.split('|').filter(Boolean)
    : ['odpady komunalne'];

  return (
    <main className="notification-page">
      <p className="notification-eyebrow">🔔 TrashAlert</p>
      <h1>Przypomnienie o odbiorze odpadów</h1>
      <p className="notification-date">{date ? formatDate(date) : 'Najbliższy termin odbioru'}</p>

      <section className="notification-card" aria-label="Szczegóły odbioru">
        <h2>{postalCode} {location}</h2>
        <p>W tym dniu zostaną odebrane:</p>
        <ul>
          {categories.map((category) => <li key={category}>{category}</li>)}
        </ul>
        <p className="notification-reminder">Pamiętaj o wystawieniu pojemników przed odbiorem.</p>
      </section>

      <Link className="button" href="/subscribe">Zarządzaj powiadomieniami</Link>

      <style>{`
        .notification-page {
          max-width: 720px;
          text-align: center;
        }
        .notification-eyebrow {
          color: var(--primary);
          font-weight: 700;
          margin-bottom: 0.5rem;
        }
        .notification-date {
          color: var(--text-muted);
          font-size: 1.1rem;
          margin-bottom: 1.5rem;
        }
        .notification-card {
          text-align: left;
          margin: 0 0 1.5rem;
          padding: 1.5rem;
          border: 1px solid var(--border);
          border-radius: var(--radius);
          background: rgba(60, 133, 0, 0.06);
        }
        .notification-card h2 {
          color: var(--primary-dark);
          margin-bottom: 0.75rem;
        }
        .notification-card ul {
          margin: 0.75rem 0 1rem 1.25rem;
        }
        .notification-reminder {
          font-weight: 600;
          margin-top: 1rem;
        }
      `}</style>
    </main>
  );
}