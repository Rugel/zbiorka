import type { Metadata } from 'next';
import Breadcrumbs from '../modules/Breadcrumbs';
import CalendarForm from '../modules/CalendarForm';

export const metadata: Metadata = {
  title: 'Kalendarz odbioru odpadów',
  description: 'Dodaj terminy odbioru odpadów do Google Calendar lub pobierz cały harmonogram jako plik ICS.',
  alternates: { canonical: 'https://zbiorka.vercel.app/calendar' },
};

export default function CalendarPage() {
  return (
    <>
      <Breadcrumbs items={[{ name: 'Home', item: '/' }, { name: 'Kalendarz', item: '/calendar' }]} />
      <CalendarForm />
    </>
  );
}