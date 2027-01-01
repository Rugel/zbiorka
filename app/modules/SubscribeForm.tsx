'use client';

import React, { useState, useEffect } from 'react';
import Swal from 'sweetalert2';
import { formatPostalCode } from '../../utils/postalCode';

type PostalCodeOption = {
    postalCode: string;
    locations: string[];
};

export default function SubscribeForm() {
    const [email, setEmail] = useState<string>('');
    const [testEmailAddress, setTestEmailAddress] = useState<string>('');
    const [location, setLocation] = useState<string>('');
    const [postalCode, setPostalCode] = useState<string>('');
    const [postalCodes, setPostalCodes] = useState<PostalCodeOption[]>([]);
    const [status, setStatus] = useState<string | null>(null);
    const [suggestions, setSuggestions] = useState<string[]>([]); // Lista sugestii miejscowości/ulic
    const [municipality, setMunicipality] = useState<string>('');
    const [pushAvailable, setPushAvailable] = useState(false);
    const [pushEnabled, setPushEnabled] = useState(false);
    const [pushBusy, setPushBusy] = useState(false);
    const [testPushBusy, setTestPushBusy] = useState(false);
    const [pushPostalCode, setPushPostalCode] = useState<string>('');
    const [pushLocation, setPushLocation] = useState<string>('');
    const [pushPostalCodes, setPushPostalCodes] = useState<PostalCodeOption[]>([]);
    const [pushSuggestions, setPushSuggestions] = useState<string[]>([]);
    const [pushStatus, setPushStatus] = useState<string>('Wybierz kod pocztowy i lokalizację.');

    const municipalityLabel = municipality === 'gorno' ? 'gminy Górno' : municipality === 'lagow' ? 'gminy Łagów' : '';

    const base64ToUint8Array = (base64: string) => {
        const padding = '='.repeat((4 - base64.length % 4) % 4);
        const base64Data = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64Data);
        return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
    };

    const enablePush = async () => {
        if (!pushPostalCode && !pushLocation) {
            setPushStatus('⚠️ Wpisz kod pocztowy i wybierz miejscowość lub ulicę.');
            Swal.fire({ icon: 'warning', title: 'Uzupełnij dane', text: 'Wpisz kod pocztowy i wybierz miejscowość lub ulicę.' });
            return;
        }

        if (!pushPostalCode) {
            setPushStatus('⚠️ Wpisz kod pocztowy.');
            Swal.fire({ icon: 'warning', title: 'Brak kodu pocztowego', text: 'Wpisz kod pocztowy dla powiadomień przeglądarkowych.' });
            return;
        }

        if (!validatePostalCode(pushPostalCode)) {
            setPushStatus('⚠️ Kod pocztowy musi mieć format XX-XXX.');
            Swal.fire({ icon: 'warning', title: 'Nieprawidłowy kod pocztowy', text: 'Kod pocztowy musi mieć format XX-XXX, np. 26-038.' });
            return;
        }

        if (!pushLocation) {
            setPushStatus('⚠️ Wybierz miejscowość lub ulicę.');
            Swal.fire({ icon: 'warning', title: 'Brak lokalizacji', text: 'Wybierz miejscowość lub ulicę z listy.' });
            return;
        }

        if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
            setPushStatus('⚠️ Ta przeglądarka nie obsługuje powiadomień przeglądarkowych.');
            Swal.fire({ icon: 'warning', title: 'Brak obsługi', text: 'Ta przeglądarka nie obsługuje powiadomień przeglądarkowych.' });
            return;
        }
        setPushBusy(true);
        try {
            const configResponse = await fetch('/api/push-subscribe');
            const config = await configResponse.json();
            if (!config.enabled || !config.publicKey) throw new Error('Powiadomienia przeglądarkowe nie są jeszcze skonfigurowane.');
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') throw new Error('Zgoda na powiadomienia nie została udzielona.');
            const registration = await navigator.serviceWorker.register('/sw.js');
            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: base64ToUint8Array(config.publicKey),
            });
            const response = await fetch('/api/push-subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ location: pushLocation, postalCode: pushPostalCode, subscription: subscription.toJSON() }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || 'Nie udało się włączyć powiadomień.');
            setPushEnabled(true);
            setPushStatus(`✅ Powiadomienia są włączone dla: ${pushLocation}, ${pushPostalCode}.`);
            Swal.fire({ icon: 'success', title: 'Gotowe!', text: data.message });
        } catch (error) {
            Swal.fire({ icon: 'error', title: 'Nie udało się włączyć powiadomień', text: error instanceof Error ? error.message : 'Spróbuj ponownie.' });
        } finally {
            setPushBusy(false);
        }
    };

    const disablePush = async () => {
        setPushBusy(true);
        try {
            const registration = await navigator.serviceWorker.ready;
            const subscription = await registration.pushManager.getSubscription();
            if (subscription) {
                const response = await fetch('/api/push-subscribe', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ location: pushLocation, postalCode: pushPostalCode, endpoint: subscription.endpoint }),
                });
                const data = await response.json();
                if (response.ok && data.remainingLocations === 0) {
                    await subscription.unsubscribe();
                }
            }
            setPushEnabled(false);
            setPushStatus(`⛔ Powiadomienia są wyłączone dla: ${pushLocation}, ${pushPostalCode}.`);
        } finally {
            setPushBusy(false);
        }
    };

    const testPushNotification = async () => {
        if (!('serviceWorker' in navigator) || !('Notification' in window)) {
            Swal.fire({ icon: 'warning', title: 'Brak obsługi', text: 'Ta przeglądarka nie obsługuje powiadomień przeglądarkowych.' });
            return;
        }

        setTestPushBusy(true);
        try {
            let permission = Notification.permission;
            if (permission === 'default') {
                permission = await Notification.requestPermission();
            }
            if (permission !== 'granted') {
                throw new Error(permission === 'denied'
                    ? 'Zgoda na powiadomienia jest zablokowana w ustawieniach przeglądarki.'
                    : 'Zgoda na powiadomienia nie została udzielona.');
            }

            await navigator.serviceWorker.register('/sw.js');
            const registration = await navigator.serviceWorker.ready;
            await registration.showNotification('TrashAlert — test powiadomień', {
                body: 'Powiadomienia przeglądarkowe działają poprawnie na tym urządzeniu.',
                icon: '/web-app-manifest-192x192.png',
                badge: '/web-app-manifest-192x192.png',
                lang: 'pl-PL',
                dir: 'auto',
            });
        } catch (error) {
            Swal.fire({
                icon: 'error',
                title: 'Nie udało się wysłać powiadomienia testowego',
                text: error instanceof Error ? error.message : 'Spróbuj ponownie.',
            });
        } finally {
            setTestPushBusy(false);
        }
    };

    const validatePostalCode = (code: string) => {
        const postalCodeRegex = /^\d{2}-\d{3}$/;
        return postalCodeRegex.test(code);
    };

    const handleSubscribe = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (!email || !location || !postalCode) {
            setStatus('❌ Proszę wypełnić wszystkie pola.');
            Swal.fire({
                icon: 'error',
                title: 'Błąd!',
                text: 'Proszę podać email, miejscowość i kod pocztowy.',
                confirmButtonText: 'OK',
            });
            return;
        }

        if (!validatePostalCode(postalCode)) {
            setStatus('❌ Nieprawidłowy format kodu pocztowego.');
            Swal.fire({
                icon: 'error',
                title: 'Błąd!',
                text: 'Kod pocztowy musi być w formacie XX-XXX (np. 26-025).',
                confirmButtonText: 'OK',
            });
            return;
        }

        try {
            const res = await fetch('/api/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, location, postalCode }),
            });

            const data = await res.json();

            if (!res.ok) {
                setStatus('❌ Coś poszło nie tak...');
                Swal.fire({
                    icon: 'error',
                    title: 'Błąd!',
                    text: data.error || 'Wystąpił błąd podczas dodawania subskrypcji.',
                    confirmButtonText: 'OK',
                });
                return;
            }

            setStatus('✅ Subskrypcja dodana!');
            Swal.fire({
                icon: 'success',
                title: 'Sukces!',
                text: data.message || 'Subskrypcja dodana pomyślnie. Sprawdź e-mail, aby potwierdzić.',
                confirmButtonText: 'OK',
            });
        } catch (error) {
            setStatus('❌ Coś poszło nie tak...');
            Swal.fire({
                icon: 'error',
                title: 'Błąd!',
                text: error instanceof Error ? error.message : 'Wystąpił błąd sieciowy.',
                confirmButtonText: 'OK',
            });
        }
    };

    const handleTestEmail = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (!testEmailAddress) {
            setStatus('❌ Proszę podać adres e-mail do testu.');
            Swal.fire({
                icon: 'error',
                title: 'Błąd!',
                text: 'Proszę podać adres e-mail.',
                confirmButtonText: 'OK',
            });
            return;
        }

        try {
            const res = await fetch('/api/email-test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ to: testEmailAddress }),
            });

            const data = await res.json();

            if (!res.ok) {
                setStatus('❌ Coś poszło nie tak...');
                Swal.fire({
                    icon: 'error',
                    title: 'Błąd!',
                    text: data.error || 'Wystąpił błąd podczas wysyłania e-maila.',
                    confirmButtonText: 'OK',
                });
                return;
            }

            setStatus('✅ E-mail testowy wysłany!');
            Swal.fire({
                icon: 'success',
                title: 'Sukces!',
                text: data.message || 'E-mail testowy został wysłany.',
                confirmButtonText: 'OK',
            });
        } catch (error) {
            setStatus('❌ Coś poszło nie tak...');
            Swal.fire({
                icon: 'error',
                title: 'Błąd!',
                text: error instanceof Error ? error.message : 'Wystąpił błąd sieciowy.',
                confirmButtonText: 'OK',
            });
        }
    };

    // Efekt do pobierania sugestii przy zmianie kodu pocztowego
    useEffect(() => {
        const municipalityFromUrl = new URLSearchParams(window.location.search).get('municipality') || '';
        setMunicipality(municipalityFromUrl);
        const municipalityQuery = municipalityFromUrl ? `?municipality=${encodeURIComponent(municipalityFromUrl)}` : '';
        fetch(`/api/postal-codes${municipalityQuery}`)
            .then((response) => response.ok ? response.json() : { postalCodes: [] })
            .then((data) => setPostalCodes(data.postalCodes || []))
            .catch(() => setPostalCodes([]));

        fetch('/api/push-subscribe')
            .then((response) => response.json())
            .then((data) => setPushAvailable(Boolean(data.enabled && data.publicKey)))
            .catch(() => setPushAvailable(false));

        fetch(`/api/postal-codes${municipalityQuery}`)
            .then((response) => response.ok ? response.json() : { postalCodes: [] })
            .then((data) => setPushPostalCodes(data.postalCodes || []))
            .catch(() => setPushPostalCodes([]));
    }, [municipality]);

    useEffect(() => {
        if (postalCode) {
            const fetchSuggestions = async () => {
                if (!validatePostalCode(postalCode)) {
                    setSuggestions([]);
                    return;
                }

                try {
                    const municipalityQuery = municipality ? `&municipality=${encodeURIComponent(municipality)}` : '';
                    const res = await fetch(`/api/locations?postalCode=${encodeURIComponent(postalCode)}${municipalityQuery}`);
                    const data = await res.json();
                    setSuggestions(res.ok ? data.locations || [] : []);
                } catch (error) {
                    setSuggestions([]);
                    console.error('Błąd podczas pobierania sugestii:', error);
                }
            };

            fetchSuggestions();
        } else {
            setSuggestions([]);
        }
    }, [postalCode, municipality]);

    useEffect(() => {
        if (pushPostalCode) {
            const fetchSuggestions = async () => {
                if (!validatePostalCode(pushPostalCode)) {
                    setPushSuggestions([]);
                    return;
                }

                try {
                    const municipalityQuery = municipality ? `&municipality=${encodeURIComponent(municipality)}` : '';
                    const res = await fetch(`/api/locations?postalCode=${encodeURIComponent(pushPostalCode)}${municipalityQuery}`);
                    const data = await res.json();

                    if (!res.ok) {
                        setPushSuggestions([]);
                        return;
                    }

                    setPushSuggestions(data.locations || []);
                } catch (error) {
                    setPushSuggestions([]);
                    console.error('Błąd podczas pobierania sugestii:', error);
                }
            };

            fetchSuggestions();
        } else {
            setPushSuggestions([]);
            setPushLocation('');
        }
    }, [pushPostalCode, municipality]);

    useEffect(() => {
        let cancelled = false;

        const checkPushStatus = async () => {
            if (!pushPostalCode || !pushLocation || !validatePostalCode(pushPostalCode)) {
                if (!cancelled) {
                    setPushEnabled(false);
                    setPushStatus('Wybierz kod pocztowy i lokalizację.');
                }
                return;
            }

            if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
                if (!cancelled) {
                    setPushEnabled(false);
                    setPushStatus('Ta przeglądarka nie obsługuje powiadomień przeglądarkowych.');
                }
                return;
            }

            try {
                const registration = await navigator.serviceWorker.register('/sw.js');
                const readyRegistration = await navigator.serviceWorker.ready;
                const subscription = await (readyRegistration || registration).pushManager.getSubscription();
                const query = new URLSearchParams({
                    location: pushLocation,
                    postalCode: pushPostalCode,
                    ...(subscription ? { endpoint: subscription.endpoint } : {}),
                });
                const response = await fetch(`/api/push-subscribe?${query.toString()}`, { cache: 'no-store' });
                const data = await response.json();
                const enabled = Boolean(data.enabled && data.subscribed);
                if (!cancelled) {
                    setPushEnabled(enabled);
                    setPushStatus(enabled
                        ? `✅ Powiadomienia są włączone dla: ${pushLocation}, ${pushPostalCode}.`
                        : `⛔ Powiadomienia nie są włączone dla: ${pushLocation}, ${pushPostalCode}.`);
                }
            } catch {
                if (!cancelled) {
                    setPushEnabled(false);
                    setPushStatus('Nie udało się sprawdzić statusu powiadomień.');
                }
            }
        };

        checkPushStatus();
        return () => {
            cancelled = true;
        };
    }, [pushPostalCode, pushLocation]);

    return (
        <main>
            <h3 className="title">Zasubskrybuj i zapomnij</h3>
            <p className="description">
                Wypełnij poniższe pola, aby aktywować powiadomienia{municipalityLabel ? ` dla ${municipalityLabel}` : ''}. Po wysłaniu formularza otrzymasz wiadomość z linkiem do potwierdzenia subskrypcji.
            </p>

            <form onSubmit={handleSubscribe} className="form">
                <div className="form-group">
                    <label htmlFor="email" className="label">
                        Adres e-mail
                    </label>
                    <input
                        type="email"
                        id="email"
                        name="email"
                        placeholder="Twój e-mail"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="input"
                        required
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="postalCode" className="label">
                        Kod pocztowy
                    </label>
                    <input
                        type="text"
                        id="postalCode"
                        name="postalCode"
                        placeholder='np. 26-038'
                        value={postalCode}
                        onChange={(e) => setPostalCode(formatPostalCode(e.target.value))}
                        className="input"
                        list="subscribe-postal-codes"
                        inputMode="numeric"
                        maxLength={6}
                        required
                    />
                    <datalist id="subscribe-postal-codes">
                        {postalCodes.map((option) => (
                            <option key={option.postalCode} value={option.postalCode} label={option.locations.join(', ')}>
                                {option.locations.join(', ')}
                            </option>
                        ))}
                    </datalist>
                </div>

                <div className="form-group">
                    <label htmlFor="location" className="label">
                        Miejscowość i ulica
                    </label>
                    <select
                        id="location"
                        name="location"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        className="input"
                        required
                    >
                        <option value="" disabled>
                            Wybierz swoją lokalizację
                        </option>
                        {suggestions.map((suggestion, index) => (
                            <option key={index} value={suggestion}>
                                {suggestion}
                            </option>
                        ))}
                    </select>
                </div>

                <button type="submit" className="button">
                    Aktywuj subskrypcję
                </button>
            </form>

            {pushAvailable && (
                <section className="push-section" aria-live="polite">
                    <h4>🔔 Powiadomienia w przeglądarce</h4>
                    <p className="description">Wybierz niezależnie lokalizację, dla której chcesz otrzymywać przypomnienia na tym urządzeniu.</p>
                    <div className="form-group">
                        <label htmlFor="pushPostalCode" className="label">Kod pocztowy</label>
                        <input
                            type="text"
                            id="pushPostalCode"
                            name="pushPostalCode"
                            placeholder="np. 26-038"
                            value={pushPostalCode}
                            onChange={(e) => setPushPostalCode(formatPostalCode(e.target.value))}
                            className="input"
                            list="push-postal-codes"
                            inputMode="numeric"
                            maxLength={6}
                        />
                        <datalist id="push-postal-codes">
                            {pushPostalCodes.map((option) => (
                                <option key={option.postalCode} value={option.postalCode} label={option.locations.join(', ')}>
                                    {option.locations.join(', ')}
                                </option>
                            ))}
                        </datalist>
                    </div>
                    <div className="form-group">
                        <label htmlFor="pushLocation" className="label">Miejscowość i ulica</label>
                        <select
                            id="pushLocation"
                            name="pushLocation"
                            value={pushLocation}
                            onChange={(e) => setPushLocation(e.target.value)}
                            className="input"
                            disabled={!validatePostalCode(pushPostalCode)}
                        >
                            <option value="" disabled>Wybierz swoją lokalizację</option>
                            {pushSuggestions.map((suggestion, index) => (
                                <option key={index} value={suggestion}>{suggestion}</option>
                            ))}
                        </select>
                    </div>
                    <p className={`push-status ${pushEnabled ? 'is-enabled' : 'is-disabled'}`}>
                        {pushStatus}
                    </p>
                    <div className="push-actions">
                        <button type="button" className="button" onClick={pushEnabled ? disablePush : enablePush} disabled={pushBusy}>
                            {pushBusy ? 'Przetwarzanie…' : pushEnabled ? 'Wyłącz powiadomienia przeglądarkowe' : 'Włącz powiadomienia przeglądarkowe'}
                        </button>
                        <button type="button" className="button secondary" onClick={testPushNotification} disabled={testPushBusy}>
                            {testPushBusy ? 'Wysyłanie…' : 'Wyślij powiadomienie testowe'}
                        </button>
                    </div>
                </section>
            )}

            {status && <p className="status">{status}</p>}

            <hr className="divider" />

            <div className="test-section">
                <h4>🧪 Testowanie powiadomień</h4>
                <p className="description">
                    Chcesz mieć pewność, że wszystko działa? Wpisz e-mail poniżej i wyślij wiadomość testową.
                </p>
                <form onSubmit={handleTestEmail} className="form-test">
                    <div className="form-group">
                        <input
                            type="email"
                            placeholder="Adres e-mail do testu"
                            value={testEmailAddress}
                            onChange={(e) => setTestEmailAddress(e.target.value)}
                            className="input"
                            required
                        />
                    </div>
                    <button type="submit" className="button secondary">
                        Wyślij e-mail testowy
                    </button>
                </form>
                <p className="spam-notice">
                    <strong>WAŻNE:</strong> Jeśli e-mail nie dotrze w ciągu kilku minut, sprawdź folder <b>SPAM</b>. Pamiętaj, aby oznaczyć wiadomość jako „To nie jest spam”, aby kolejne powiadomienia trafiały bezpośrednio do Twojej skrzynki odbiorczej.
                </p>
            </div>

            <style jsx>{`
                .test-section {
                    background: var(--bg-card);
                    padding: 1.5rem;
                    border-radius: 8px;
                    border: 1px solid var(--border);
                    margin-top: 2rem;
                }
                .push-section {
                    margin-top: 1.5rem;
                    padding: 1.5rem;
                    border-radius: 8px;
                    border: 1px solid var(--border);
                    background: rgba(37, 99, 235, 0.06);
                }
                .push-actions {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 0.75rem;
                }
                .push-status {
                    padding: 0.75rem 1rem;
                    border-radius: 8px;
                    font-weight: 600;
                    background: white;
                    border: 1px solid var(--border);
                }
                .push-status.is-enabled {
                    color: var(--primary-dark);
                    border-color: rgba(60, 133, 0, 0.35);
                    background: rgba(60, 133, 0, 0.08);
                }
                .push-status.is-disabled {
                    color: var(--text-muted);
                }
                .test-section h4 {
                    margin-top: 0;
                    margin-bottom: 0.5rem;
                }
                .form-test {
                    display: flex;
                    gap: 1rem;
                    margin-top: 1rem;
                }
                .form-test .form-group {
                    flex: 1;
                    margin-bottom: 0;
                }
                .spam-notice {
                    font-size: 0.85rem;
                    color: var(--text-muted);
                    margin-top: 1rem;
                    padding: 0.75rem;
                    background: rgba(0, 0, 0, 0.05);
                    border-radius: 4px;
                    border-left: 4px solid #ff9800;
                }
                .divider {
                    border: 0;
                    border-top: 1px solid var(--border);
                    margin: 2rem 0;
                }
                .button.secondary {
                    background: var(--bg-main);
                    color: var(--text-main);
                    border: 1px solid var(--border);
                    width: auto;
                    white-space: nowrap;
                }
                .button.secondary:hover {
                    background: #eee;
                }
                @media (max-width: 600px) {
                    .test-section {
                        padding: 1rem;
                    }
                    .form-test {
                        flex-direction: column;
                    }
                    .push-actions {
                        flex-direction: column;
                    }
                    .push-actions .button {
                        width: 100%;
                    }
                    .button.secondary {
                        width: 100%;
                    }
                }
            `}</style>
        </main>
    );
}
