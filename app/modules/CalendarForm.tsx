'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { wasteCategoryOptions } from '../../utils/wasteCategories';
import { formatPostalCode } from '../../utils/postalCode';

type CalendarEvent = {
    date: string;
    category: string;
    label: string;
};

type GroupedCalendarEvent = {
    date: string;
    labels: string[];
};

type PostalCodeOption = {
    postalCode: string;
    locations: string[];
};

const postalCodePattern = /^\d{2}-\d{3}$/;

function todayInWarsaw() {
    return new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Europe/Warsaw',
    }).format(new Date());
}

function formatDate(date: string) {
    return new Intl.DateTimeFormat('pl-PL', {
        dateStyle: 'full',
        timeZone: 'Europe/Warsaw',
    }).format(new Date(`${date}T12:00:00+01:00`));
}

function eventTitle(event: GroupedCalendarEvent) {
    return `Zbiórka odpadów – ${event.labels.join(', ')}`;
}

function eventDescription(event: GroupedCalendarEvent, location: string, postalCode: string) {
    return [
        'Pamiętaj o wystawieniu odpadów.',
        `Sortymenty: ${event.labels.join(', ')}`,
        `Lokalizacja: ${postalCode} ${location}`,
        '',
        'TrashAlert',
    ].join('\n');
}

function escapeIcs(value: string) {
    return value.replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;');
}

function localDateTime(date: string, time: string) {
    return `${date.replaceAll('-', '')}T${time.replace(':', '')}00`;
}

function addHourToLocalDateTime(date: string, time: string) {
    const [year, month, day] = date.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    const end = new Date(Date.UTC(year, month - 1, day, hours + 1, minutes));
    const endDate = end.toISOString().slice(0, 10);
    const endTime = end.toISOString().slice(11, 16);
    return localDateTime(endDate, endTime);
}

function previousDayIso(date: string) {
    const previousDay = new Date(`${date}T12:00:00Z`);
    previousDay.setUTCDate(previousDay.getUTCDate() - 1);
    return previousDay.toISOString().slice(0, 10);
}

function localWarsawTimeToUtc(date: string, time: string) {
    const [year, month, day] = date.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    const desiredUtc = Date.UTC(year, month - 1, day, hours, minutes);
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Warsaw',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
    }).formatToParts(new Date(desiredUtc));
    const values = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
    const displayedAsUtc = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second));
    const offset = displayedAsUtc - desiredUtc;
    return new Date(desiredUtc - offset);
}

function absoluteIcsDateTime(date: string, time: string) {
    return localWarsawTimeToUtc(date, time).toISOString().replaceAll(/[-:.]/g, '').slice(0, 15) + 'Z';
}

function downloadIcs(events: GroupedCalendarEvent[], location: string, postalCode: string, morningTime: string, previousDayTime: string, includePreviousDayReminder: boolean) {
    const now = new Date().toISOString().replaceAll(/[-:.]/g, '').slice(0, 15) + 'Z';
    const icsEvents = events.map((event, index) => {
        const previousDay = previousDayIso(event.date);
        const icsEvent = [
            'BEGIN:VEVENT',
            `UID:trashalert-collection-${event.date}-${index}@zbiorka.vercel.app`,
            `DTSTAMP:${now}`,
            `DTSTART;TZID=Europe/Warsaw:${localDateTime(event.date, morningTime)}`,
            `DTEND;TZID=Europe/Warsaw:${addHourToLocalDateTime(event.date, morningTime)}`,
            `SUMMARY:${escapeIcs(eventTitle(event))}`,
            `LOCATION:${escapeIcs(`${postalCode} ${location}`)}`,
            `DESCRIPTION:${escapeIcs(eventDescription(event, location, postalCode))}`,
            'BEGIN:VALARM',
            'ACTION:DISPLAY',
            'DESCRIPTION:Poranne przypomnienie o zbiórce odpadów',
            'TRIGGER:-PT0M',
            'END:VALARM',
        ];

        if (includePreviousDayReminder) {
            icsEvent.push(
                'BEGIN:VALARM',
                'ACTION:DISPLAY',
                'DESCRIPTION:Informacja o jutrzejszej zbiórce odpadów',
                `TRIGGER;VALUE=DATE-TIME:${absoluteIcsDateTime(previousDay, previousDayTime)}`,
                'END:VALARM',
            );
        }

        icsEvent.push('END:VEVENT');
        return icsEvent.join('\r\n');
    });

    const content = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TrashAlert//Harmonogram odpadow//PL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...icsEvents, 'END:VCALENDAR'].join('\r\n');
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `trashalert-${location.replaceAll(' ', '-').toLowerCase()}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

export default function CalendarForm() {
    const [postalCode, setPostalCode] = useState('');
    const [postalCodes, setPostalCodes] = useState<PostalCodeOption[]>([]);
    const [location, setLocation] = useState('');
    const [morningTime, setMorningTime] = useState('06:00');
    const [previousDayTime, setPreviousDayTime] = useState('19:00');
    const [includePreviousDayReminder, setIncludePreviousDayReminder] = useState(true);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [events, setEvents] = useState<CalendarEvent[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [municipality, setMunicipality] = useState<string>('');

    useEffect(() => {
        const municipalityFromUrl = new URLSearchParams(window.location.search).get('municipality') || '';
        setMunicipality(municipalityFromUrl);
        const municipalityQuery = municipalityFromUrl ? `?municipality=${encodeURIComponent(municipalityFromUrl)}` : '';
        fetch(`/api/postal-codes${municipalityQuery}`)
            .then((response) => response.ok ? response.json() : { postalCodes: [] })
            .then((data) => setPostalCodes(data.postalCodes || []))
            .catch(() => setPostalCodes([]));

        if (!postalCodePattern.test(postalCode)) {
            setSuggestions([]);
            return;
        }

        const locationMunicipalityQuery = municipality ? `&municipality=${encodeURIComponent(municipality)}` : '';
        fetch(`/api/locations?postalCode=${encodeURIComponent(postalCode)}${locationMunicipalityQuery}`)
            .then(async (response) => {
                if (!response.ok) return { locations: [] };
                return response.json();
            })
            .then((data) => setSuggestions(data.locations || []))
            .catch(() => setSuggestions([]));
    }, [postalCode, municipality]);

    const futureEvents = useMemo(
        () => events.filter((event) => event.date >= todayInWarsaw()),
        [events],
    );

    const sortedEvents = useMemo(
        () => {
            const groupedEvents = new Map<string, Set<string>>();

            futureEvents.forEach((event) => {
                const labels = groupedEvents.get(event.date) || new Set<string>();
                labels.add(event.label);
                groupedEvents.set(event.date, labels);
            });

            return Array.from(groupedEvents.entries())
                .map(([date, labels]) => ({ date, labels: Array.from(labels) }))
                .sort((a, b) => a.date.localeCompare(b.date));
        },
        [futureEvents],
    );

    const loadSchedule = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        setEvents([]);

        if (!postalCodePattern.test(postalCode) || !location) {
            setError('Podaj poprawny kod pocztowy i wybierz lokalizację.');
            return;
        }

        setLoading(true);
        try {
            const responses = await Promise.all(
                wasteCategoryOptions.map(async (category) => {
                    const response = await fetch(`/api/schedule?location=${encodeURIComponent(location)}&postalCode=${encodeURIComponent(postalCode)}&category=${category.value}`);
                    if (!response.ok) throw new Error('Nie udało się pobrać harmonogramu.');
                    const data = await response.json();
                    return (data.dates || [])
                        .filter((date: string) => date >= todayInWarsaw())
                        .map((date: string) => ({
                            date,
                            category: category.value,
                            label: category.label,
                        }));
                }),
            );
            setEvents(responses.flat());
        } catch (loadError) {
            setError(loadError instanceof Error ? loadError.message : 'Nie udało się pobrać harmonogramu.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="container">
            <h1 className="title">Dodaj odbiór odpadów do kalendarza</h1>
            <p className="description">
                Wybierz lokalizację, a następnie dodaj pojedyncze terminy do Google Calendar albo pobierz cały harmonogram jako plik kalendarza.
            </p>

            <form onSubmit={loadSchedule} className="form">
                <div className="form-group">
                    <label htmlFor="calendar-postal-code" className="label">Kod pocztowy</label>
                    <input id="calendar-postal-code" className="input" list="calendar-postal-codes" value={postalCode} onChange={(event) => setPostalCode(formatPostalCode(event.target.value))} placeholder="np. 26-038" inputMode="numeric" maxLength={6} required />
                    <datalist id="calendar-postal-codes">
                        {postalCodes.map((option) => (
                            <option key={option.postalCode} value={option.postalCode} label={option.locations.join(', ')}>
                                {option.locations.join(', ')}
                            </option>
                        ))}
                    </datalist>
                </div>
                <div className="form-group">
                    <label htmlFor="calendar-location" className="label">Miejscowość lub ulica</label>
                    <select id="calendar-location" className="input" value={location} onChange={(event) => setLocation(event.target.value)} required>
                        <option value="" disabled>Wybierz swoją lokalizację</option>
                        {suggestions.map((suggestion) => <option key={suggestion} value={suggestion}>{suggestion}</option>)}
                    </select>
                </div>
                <div className="form-group">
                    <label htmlFor="calendar-morning-time" className="label">Przypomnienie w dniu zbiórki</label>
                    <input id="calendar-morning-time" className="input" type="time" value={morningTime} onChange={(event) => setMorningTime(event.target.value)} required />
                    <small className="field-help">Domyślnie: 06:00</small>
                </div>
                <div className="form-group">
                    <label htmlFor="calendar-previous-day-time" className="label">Przypomnienie dzień wcześniej</label>
                    <label className="checkbox-label">
                        <input
                            id="calendar-previous-day-reminder"
                            type="checkbox"
                            checked={includePreviousDayReminder}
                            onChange={(event) => setIncludePreviousDayReminder(event.target.checked)}
                        />
                        Włącz przypomnienie dzień wcześniej
                    </label>
                    <input id="calendar-previous-day-time" className="input" type="time" value={previousDayTime} onChange={(event) => setPreviousDayTime(event.target.value)} disabled={!includePreviousDayReminder} required={includePreviousDayReminder} />
                    <small className="field-help">Domyślnie: 19:00</small>
                </div>
                <button type="submit" className="button" disabled={loading}>
                    {loading ? 'Pobieranie harmonogramu…' : 'Pokaż terminy'}
                </button>
            </form>

            {error && <p className="status">❌ {error}</p>}

            {sortedEvents.length > 0 && (
                <section className="calendar-results" aria-live="polite">
                    <div className="calendar-actions">
                        <div>
                            <h2 className="calendar-heading">Dni zbiórki: {sortedEvents.length}</h2>
                            <p className="calendar-help">Sortymenty przypadające na ten sam dzień są połączone w jedno wydarzenie. {includePreviousDayReminder ? `To wydarzenie ma dodatkowe przypomnienie dzień wcześniej o ${previousDayTime}.` : 'Przypomnienie dzień wcześniej jest wyłączone.'} Wydarzenie zbiórki rozpoczyna się o {morningTime}.</p>
                        </div>
                        <button type="button" className="button" onClick={() => downloadIcs(sortedEvents, location, postalCode, morningTime, previousDayTime, includePreviousDayReminder)}>Dodaj wszystkie terminy</button>
                    </div>
                    <ul className="calendar-list">
                        {sortedEvents.map((calendarEvent) => (
                            <li className="calendar-item" key={calendarEvent.date}>
                                <div>
                                    <strong>{formatDate(calendarEvent.date)}</strong>
                                    <span>{calendarEvent.labels.join(', ')}</span>
                                </div>
                                <button type="button" className="button calendar-button" onClick={() => downloadIcs([calendarEvent], location, postalCode, morningTime, previousDayTime, includePreviousDayReminder)}>Dodaj do kalendarza</button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {!loading && !error && location && sortedEvents.length === 0 && (
                <p className="status">Brak przyszłych terminów dla wybranej lokalizacji.</p>
            )}

            <style jsx>{`
                .calendar-results { margin-top: 2rem; }
                .calendar-actions { display: flex; align-items: center; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
                .calendar-heading { margin: 0; font-size: 1.25rem; color: var(--primary-dark); }
                .calendar-help { margin: 0.35rem 0 0; color: var(--text-muted); font-size: 0.9rem; }
                .field-help { color: var(--text-muted); font-size: 0.8rem; }
                .checkbox-label { display: flex; align-items: center; gap: 0.5rem; font-size: 0.9rem; color: var(--text-main); }
                .checkbox-label input { width: auto; }
                .calendar-list { list-style: none; padding: 0; margin: 0; }
                .calendar-item { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1rem; margin-bottom: 0.75rem; background: white; border: 1px solid var(--border); border-radius: 8px; }
                .calendar-item div { display: flex; flex-direction: column; }
                .calendar-item span { color: var(--text-muted); font-size: 0.9rem; }
                .calendar-button { white-space: nowrap; text-decoration: none; font-size: 0.85rem; padding: 0.6rem 0.9rem; }
                button:disabled { opacity: 0.65; cursor: wait; }
                @media (max-width: 640px) {
                    .calendar-actions, .calendar-item { align-items: stretch; flex-direction: column; }
                    .calendar-button { width: 100%; }
                }
            `}</style>
        </main>
    );
}