"use client";
import Link from 'next/link';
import { municipalities } from '../lib/municipalities';

const Main = () =>
    <main>
        <h3 className="title">O aplikacji</h3>
        <p>Czy zdarza Ci się zapomnieć o dniu odbioru śmieci? A może zastanawiasz się, kiedy wystawić żółty worek na plastiki, a kiedy zielony na szkło? Prawidłowa <strong>ekologiczna gospodarka odpadami</strong> zaczyna się od organizacji zadań.</p>
        <p>Dzięki aplikacji <strong>TrashAlert</strong> możesz pożegnać się z uciążliwym sprawdzaniem papierowych haromonogramów. To proste, intuicyjne rozwiązanie, które pomoże Ci zadbać o porządek i ekologię bez instalowania zbędnych aplikacji na telefonie. Otrzymuj darmowe <strong>powiadomienia e-mail o wywozie śmieci</strong> bezpośrednio na swoją skrzynkę albo włącz dodatkowe <strong>powiadomienia przeglądarkowe</strong> na wybranym urządzeniu.</p>

        <h4>📍 Obsługiwane gminy i miejscowości</h4>
        <p>Obecnie wspieramy <strong>harmonogramy odbioru odpadów</strong> dla {municipalities.length} gmin. Rozwiń listę, aby przejść do harmonogramu wybranej gminy.</p>
        <details className="municipalities-list">
            <summary>Wyświetl wszystkie obsługiwane gminy ({municipalities.length})</summary>
            <ul className="locations-list">
                {municipalities.map((municipality) => (
                    <li key={municipality.slug}>
                        <Link href={`/gminy/${municipality.slug}`}>
                            Harmonogram śmieci w gminie {municipality.name}
                        </Link>
                        {' '}– {municipality.description}
                    </li>
                ))}
            </ul>
        </details>

        <h4>🚀 Dlaczego warto korzystać z TrashAlert?</h4>
        <p>Segregacja odpadów to nasz wspólny obowiązek, ale pamiętanie o różnych terminach dla plastiku, szkła czy bio bywa kłopotliwe. W TrashAlert możesz wybrać najwygodniejszy sposób otrzymywania przypomnień:</p>
        <ul className="benefits-list">
            <li><strong>Powiadomienia e-mail</strong> – otrzymuj informacje o terminach odbioru bezpośrednio na swoją skrzynkę.</li>
            <li><strong>Powiadomienia przeglądarkowe</strong> – otrzymuj krótkie przypomnienia na tym urządzeniu, nawet gdy nie masz otwartej strony TrashAlert. Możesz wybrać dla nich niezależną lokalizację.</li>
            <li><strong>Przypomnienia w kalendarzu</strong> – dodaj terminy do Google Calendar lub Microsoft Outlook i ustaw dogodne godziny przypomnień.</li>
            <li><strong>E-mail i kalendarz jednocześnie</strong> – korzystaj z obu form powiadomień, aby mieć pewność, że nie przegapisz żadnego terminu.</li>
            <li><strong>Wszystkie frakcje odpadów</strong> – Obsługujemy odpady zmieszane, plastik, szkło, papier, odpady bio oraz wielkogabaryty.</li>
            <li><strong>Bezpłatna usługa</strong> – powiadomienia e-mail, przeglądarkowe i możliwość dodania terminów do kalendarza są dostępne bez opłat dla mieszkańców obsługiwanych miejscowości.</li>
        </ul>

        <section className="push-promotion" aria-labelledby="push-promotion-title">
            <h4 id="push-promotion-title">🔔 Powiadomienia bezpośrednio w przeglądarce</h4>
            <p>
                Nie chcesz otrzymywać e-maili albo chcesz korzystać z dodatkowego przypomnienia? Włącz powiadomienia przeglądarkowe na stronie subskrypcji.
                Wybierz kod pocztowy i lokalizację, a następnie zezwól przeglądarce na wyświetlanie powiadomień.
            </p>
            <ul className="push-promotion-list">
                <li>działają na tym urządzeniu i w tej przeglądarce,</li>
                <li>mogą działać, gdy strona TrashAlert nie jest otwarta,</li>
                <li>mają osobny status dla każdej wybranej lokalizacji,</li>
                <li>można je w każdej chwili wyłączyć na stronie subskrypcji.</li>
            </ul>
            <a className="button push-promotion-button" href="/subscribe">
                Włącz powiadomienia przeglądarkowe
            </a>
        </section>

        <section className="calendar-promotion" aria-labelledby="calendar-promotion-title">
            <h4 id="calendar-promotion-title">📅 Dodaj terminy zbiórek do swojego kalendarza</h4>
            <p>
                Wolisz korzystać z własnego kalendarza? Możesz dodać przyszłe terminy odbioru odpadów do <strong>Google Calendar</strong> lub <strong>Microsoft Outlook</strong>.
                Sortymenty odbierane tego samego dnia zostaną połączone w jedno przypomnienie.
            </p>
            <ul className="calendar-promotion-list">
                <li>ustaw własną godzinę przypomnienia w dniu zbiórki,</li>
                <li>włącz lub wyłącz informację dzień wcześniej,</li>
                <li>dodaj cały przyszły harmonogram jednym kliknięciem.</li>
            </ul>
            <a className="button calendar-promotion-button" href="/calendar">
                Dodaj terminy do kalendarza
            </a>
        </section>

        <h4>🛠️ Jak aktywować powiadomienia o zbiórce?</h4>
        <ol className="steps-list">
            <li><strong>Wybierz formę powiadomień</strong><br />Na stronie subskrypcji możesz zapisać e-mail, włączyć powiadomienia przeglądarkowe albo korzystać z obu metod jednocześnie.</li>
            <li><strong>Wybierz lokalizację</strong><br />Dla każdej formy powiadomień wybierz kod pocztowy oraz miejscowość lub ulicę z bazy <strong>harmonogramów 2026</strong>. Powiadomienia przeglądarkowe mogą mieć inną lokalizację niż e-mail.</li>
            <li><strong>Odbieraj przypomnienia</strong><br />W dniu zbiórki otrzymasz czytelną informację o tym, jakie odpady są odbierane. Powiadomienia przeglądarkowe pojawią się bezpośrednio na Twoim urządzeniu.</li>
            <li><strong>Dbaj o środowisko</strong><br />Dzięki terminowemu wystawianiu worków wspierasz proces recyklingu w swojej gminie.</li>
        </ol>
        <a className="button email-promotion-button" href="/subscribe">
            Dodaj powiadomienia e-mail
        </a>

        <style jsx>{`
            .locations-list, .benefits-list, .steps-list {
                margin: 1.5rem 0;
            }
            .municipalities-list {
                margin: 1.5rem 0 2rem;
                padding: 1rem 1.25rem;
                border: 1px solid var(--border);
                border-radius: 10px;
                background: rgba(255, 255, 255, 0.55);
            }
            .municipalities-list summary {
                color: var(--primary-dark);
                font-weight: 700;
                cursor: pointer;
                list-style-position: inside;
            }
            .municipalities-list summary::marker {
                color: var(--primary);
            }
            .municipalities-list[open] summary {
                margin-bottom: 0.75rem;
            }
            li {
                margin-bottom: 0.75rem;
            }
            li a {
                font-weight: 700;
            }
            .steps-list li {
                margin-bottom: 1.25rem;
            }
            .calendar-promotion {
                margin: 2rem 0 0;
                padding-top: 2rem;
                border-top: 1px dashed var(--border);
            }
            .push-promotion {
                margin: 2rem 0 0;
                padding: 1.5rem;
                border-radius: 12px;
                border: 1px solid rgba(37, 99, 235, 0.2);
                background: rgba(37, 99, 235, 0.06);
            }
            .push-promotion h4 {
                margin-top: 0;
            }
            .push-promotion-list {
                margin-bottom: 1.25rem;
            }
            .push-promotion-button {
                text-decoration: none;
            }
            .calendar-promotion-list {
                margin-bottom: 1.25rem;
            }
            .calendar-promotion-button {
                text-decoration: none;
            }
            .email-promotion-button {
                text-decoration: none;
                margin-top: 0.25rem;
            }
            @media (max-width: 640px) {
                .calendar-promotion-button,
                .push-promotion-button,
                .email-promotion-button {
                    width: 100%;
                }
            }
        `}</style>
    </main>;

export default Main;