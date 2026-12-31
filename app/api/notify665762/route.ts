import { after, NextResponse } from 'next/server';
import redis from '../../lib/redis';
import { sendEmail } from '../../lib/email';
import { normalizeLocation } from '../../../utils/normalizeLocation';
import { categoryLabels, wasteCategories } from '../../../utils/wasteCategories';
import { escapeHtml } from '../../../utils/escapeHtml';
import { isValidIsoDate, todayInWarsaw } from '../../../utils/dates';
import { isBearerAuthorized } from '../../lib/auth';
import { cleanupExpiredSchedule } from '../../lib/scheduleCleanup';
import { toStoredLocation } from '../../../utils/locationAliases';
import { parsePushSubscription, pushSubscriptionKey, sendPushNotification } from '../../lib/push';

export const runtime = 'nodejs';
export const maxDuration = 60;

const unauthorized = () => NextResponse.json({ error: 'Brak autoryzacji' }, { status: 401 });

function unsubscribeFooter() {
  const base = process.env.NEXT_PUBLIC_BASE_URL || 'https://zbiorka.vercel.app';
  return `<p style="font-size:12px;color:#555;">Nie chcesz już otrzymywać powiadomień? <a href="${base}/unsubscribe">Wypisz się</a>.</p>`;
}

function notificationUrl(location: string, postalCode: string, date: string, categories: string[]) {
  const params = new URLSearchParams({
    location,
    postalCode,
    date,
    categories: categories.join('|'),
  });
  return `/notification?${params.toString()}`;
}

async function sendPushForLocation(location: string, postalCode: string, title: string, body: string, url: string) {
  const key = pushSubscriptionKey(location, postalCode);
  const subscriptions = await redis.smembers(key);
  const result = { key, found: subscriptions.length, sent: 0, failed: 0, removed: 0 };

  console.log(`[PUSH] Szukanie subskrypcji pod kluczem ${key}; znaleziono ${subscriptions.length}`);

  await Promise.all(subscriptions.map(async (rawSubscription) => {
    try {
      const subscription = parsePushSubscription(rawSubscription);
      if (!subscription) throw new Error('Nieprawidłowy zapis subskrypcji push w Redis.');
      await sendPushNotification(subscription, { title, body, url });
      result.sent += 1;
    } catch (error: unknown) {
      result.failed += 1;
      const statusCode = typeof error === 'object' && error !== null && 'statusCode' in error
        ? (error as { statusCode?: number }).statusCode
        : undefined;
      if (statusCode === 404 || statusCode === 410) {
        await redis.srem(key, rawSubscription);
        result.removed += 1;
      }
      console.error(`[PUSH] Błąd wysyłania do ${location} (${postalCode}), status=${statusCode ?? 'brak'}:`, error);
    }
  }));

  console.log(`[PUSH] Wynik dla ${location} (${postalCode}):`, result);
  return result;
}

export async function POST(request: Request) {
  if (!isBearerAuthorized(request, process.env.CRON_SECRET)) return unauthorized();
  return handleNotify(request); // Przekazujemy obsługę do wspólnej funkcji
}

export async function GET(request: Request) {
  if (!isBearerAuthorized(request, process.env.CRON_SECRET)) return unauthorized();

  // Cron musi otrzymać szybką odpowiedź, dlatego dłuższą wysyłkę wykonujemy
  // po odpowiedzi. `after()` pozwala Vercelowi utrzymać funkcję przy życiu
  // do zakończenia zadania bez przekraczania timeoutu schedulera.
  after(async () => {
    console.log('[CRON] Zadanie uruchomione po odpowiedzi');
    try {
      await handleNotify(null);
      console.log('[CRON] Zadanie zakończone');
    } catch (error) {
      console.error('Błąd zadania cron uruchomionego po odpowiedzi:', error);
    }
  });

  return NextResponse.json({ message: 'Powiadomienia cron zostały uruchomione' }, { status: 202 });
}

async function handleNotify(request: Request | null) {
  try {
    const today = todayInWarsaw(); // Dzień wg czasu polskiego, nie UTC
    console.log('Cron: Sprawdzanie harmonogramu na dzień:', today);

    let location: string | undefined, postalCode: string | undefined, category: string | undefined, date: string | undefined;

    // Jeśli jest request (POST), pobierz dane z ciała
    if (request) {
      const body = await request.json();
      location = body.location;
      postalCode = body.postalCode;
      category = body.category;
      date = body.date;

      // Walidacja kategorii w metodzie POST
      if (category && !wasteCategories.includes(category)) {
        return NextResponse.json(
          { error: `Nieprawidłowa kategoria: ${category}. Dostępne kategorie: ${wasteCategories.join(', ')}` },
          { status: 400 }
        );
      }
    }

    if (date !== undefined && !isValidIsoDate(String(date))) {
      return NextResponse.json({ error: 'Data musi być w formacie YYYY-MM-DD' }, { status: 400 });
    }
    const checkDate = date || today;

    // Jeśli dane są podane w POST, obsłuż konkretną lokalizację
    if (location && postalCode && category) {
      const postalCodeRegex = /^\d{2}-\d{3}$/;
      if (!postalCodeRegex.test(postalCode)) {
        return NextResponse.json(
          { error: 'Kod pocztowy musi być w formacie XX-XXX (np. 26-025)' },
          { status: 400 }
        );
      }

      // Normalizacja miejscowości za pomocą normalizeLocation
      const normalizedLocation = normalizeLocation(toStoredLocation(location));

      const scheduleKey = `schedule:${normalizedLocation}:${postalCode}:${category}`;
      const subscriptionKey = `subscriptions:${normalizedLocation}:${postalCode}`;

      const dates = await cleanupExpiredSchedule(scheduleKey, today);
      const subscribers = await redis.smembers(subscriptionKey);

      console.log(`[POST] Klucz harmonogramu: ${scheduleKey}, Daty: ${dates}, Subskrybenci: ${subscribers}`);

      if (dates.length === 0) {
        return NextResponse.json({ message: 'Brak harmonogramu dla tej lokalizacji, kodu pocztowego i kategorii' });
      }
      if (subscribers.length === 0) {
        return NextResponse.json({ message: 'Brak subskrybentów dla tej lokalizacji i kodu pocztowego' });
      }
      if (!dates.includes(checkDate)) {
        return NextResponse.json({
          message: `Brak zbiórki ${category} w ${normalizedLocation} (${postalCode}) na dzień ${checkDate}`,
        });
      }

      // Sprawdzenie, czy categoryLabels zawiera etykietę dla kategorii
      if (!categoryLabels[category]) {
        console.error(`Brak etykiety dla kategorii ${category} w categoryLabels`);
        return NextResponse.json(
          { error: `Brak etykiety dla kategorii ${category}` },
          { status: 500 }
        );
      }

      const subject = `${categoryLabels[category]} w ${normalizedLocation}`;
      const text = `Dzisiaj ${checkDate} odbywa się zbiórka śmieci z kategorii "${categoryLabels[category]}" w ${postalCode} ${normalizedLocation}. Pamiętaj o wystawieniu pojemników!`;
      const html = `
        <h3 style="text-align:center; margin-bottom:20px;">Zbiórka śmieci w ${escapeHtml(postalCode)} ${escapeHtml(normalizedLocation)}</h3>
        <p>Dzisiaj ${escapeHtml(checkDate)} odbywa się zbiórka śmieci z kategorii:</p>
        <ul>
          <li>${escapeHtml(categoryLabels[category])}</li>
        </ul>
        <p>Pamiętaj o wystawieniu pojemników!</p>
        ${unsubscribeFooter()}
      `;

      await Promise.all(
        subscribers.map(async (email) => {
          try {
            await sendEmail(email, subject, text, html);
            console.log(`Wysłano e-mail do ${email}`);
          } catch (error) {
            console.error(`Błąd wysyłania do ${email}:`, error);
          }
        })
      );
      const push = await sendPushForLocation(
        normalizedLocation,
        postalCode,
        subject,
        `Dzisiaj odbiór odpadów: ${categoryLabels[category]} w ${postalCode} ${normalizedLocation}.`,
        notificationUrl(normalizedLocation, postalCode, checkDate, [categoryLabels[category]])
      );

      return NextResponse.json({ message: 'Powiadomienia wysłane', push });
    }

    // Jeśli brak danych (GET od cron), obsłuż wszystkie subskrypcje
    const subscriptionKeys = await redis.keys('subscriptions:*:*');
    if (subscriptionKeys.length === 0) {
      console.log('Brak subskrybentów w bazie');
      return NextResponse.json({ message: 'Brak subskrybentów' });
    }

    // Przetwarzaj każdą subskrypcję
    for (const subKey of subscriptionKeys) {
      const [, loc, pCode] = subKey.split(':');
      const subscribers = await redis.smembers(subKey);

      // Zbieraj wszystkie kategorie dla danego dnia w jednej wiadomości
      const categoriesForToday: string[] = [];

      for (const cat of wasteCategories) {
        const scheduleKey = `schedule:${loc}:${pCode}:${cat}`;
        const dates = await cleanupExpiredSchedule(scheduleKey, today);

        console.log(`[GET] Klucz harmonogramu: ${scheduleKey}, Daty: ${dates}`);

        if (dates.includes(checkDate)) {
          if (!categoryLabels[cat]) {
            console.error(`Brak etykiety dla kategorii ${cat} w categoryLabels`);
            continue; // Pomiń tę kategorię, ale kontynuuj dla innych
          }
          categoriesForToday.push(categoryLabels[cat]);
        }
      }

      // Jeśli są jakieś kategorie do wysłania, utwórz jedną wiadomość
      if (categoriesForToday.length > 0) {
        const subject = `Śmieci! Zbiórka w ${loc} (${checkDate})`;
        const text = ``;
        const push = await sendPushForLocation(
          loc,
          pCode,
          subject,
          `Dzisiaj odbiór odpadów w ${pCode} ${loc}: ${categoriesForToday.join(', ')}.`,
          notificationUrl(loc, pCode, checkDate, categoriesForToday)
        );

        const html = `
        <h4>Przypomnienie!</h4>
            <h3>Zbiórka śmieci w ${escapeHtml(pCode)} ${escapeHtml(loc)}</h3>
            <p>Dzisiaj ${escapeHtml(checkDate)} odbywa się zbiórka śmieci:</p>
            <ul>
              ${categoriesForToday.map(cat => `<li>${escapeHtml(cat)}</li><br/>`).join('')}
            </ul>
            <p>Pamiętaj o wystawieniu pojemników!</p><br/>
            <small>Jeśli nie subskrybowałeś powiadomień, zignoruj tę wiadomość.</small>
            ${unsubscribeFooter()}
          `;

        await Promise.all(
          subscribers.map(async (email) => {
            try {
              await sendEmail(email, subject, text, html);
              console.log(`Wysłano e-mail do ${email} dla ${loc} (${pCode}) z kategoriami: ${categoriesForToday.join(', ')}`);
            } catch (error) {
              console.error(`Błąd wysyłania do ${email}:`, error);
            }
          })
        );
        console.log(`[CRON] Push zakończony dla ${loc} (${pCode}):`, push);
      }
    }

    return NextResponse.json({ message: 'Powiadomienia cron wysłane' });
  } catch (error) {
    console.error('Błąd w /api/notify:', error);
    return NextResponse.json(
      { error: 'Wystąpił błąd serwera' },
      { status: 500 }
    );
  }
}