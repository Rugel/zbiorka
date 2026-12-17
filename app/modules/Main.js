"use client";

const Main = () =>
    <main>
        <h3 className="title">O aplikacji</h3>
        <p>Czy zdarza Ci się zapomnieć o dniu odbioru śmieci? A może zastanawiasz się, kiedy wystawić żółty worek na plastiki, a kiedy zielony na szkło? Prawidłowa <strong>ekologiczna gospodarka odpadami</strong> zaczyna się od organizacji zadań.</p>
        <p>Dzięki aplikacji <strong>TrashAlert</strong> możesz pożegnać się z uciążliwym sprawdzaniem papierowych haromonogramów. To proste, intuicyjne rozwiązanie, które pomoże Ci zadbać o porządek i ekologię bez instalowania zbędnych aplikacji na telefonie. Otrzymuj darmowe <strong>powiadomienia e-mail o wywozie śmieci</strong> bezpośrednio na swoją skrzynkę.</p>

        <h4>📍 Obsługiwane lokalizacje (gmina Łagów, gmina Górno, Cedzyna)</h4>
        <p>Obecnie wspieramy <strong>harmonogram odbioru odpadów</strong> dla następujących obszarów i gmin:</p>
        <ul className="locations-list">
            <li><a href="https://www.lagowgmina.pl/asp/harmonogram-zbiorki-odpadow-komunalnych,108,,1" target="_blank" rel="noopener noreferrer">gm. Łagów (powiat kielecki)</a> – aktualne terminy odbioru 2026.</li>
            <li><a href="https://www.gorno.pl/asp/pliki/2025/12/haronogram_gorno_2026.pdf" target="_blank" rel="noopener noreferrer">Cedzyna (powiat kielecki)</a> – zbiórka odpadów komunalnych.</li>
            <li><a href="https://www.gorno.pl/asp/pliki/2025/12/haronogram_gorno_2026.pdf" target="_blank" rel="noopener noreferrer">gm. Górno (powiat kielecki)</a> – harmonogram wywozu śmieci 2026.</li>
        </ul>

        <h4>🚀 Dlaczego warto korzystać z TrashAlert?</h4>
        <p>Segregacja odpadów to nasz wspólny obowiązek, ale pamiętanie o różnych terminach dla plastiku, szkła czy bio bywa kłopotliwe. W TrashAlert możesz wybrać najwygodniejszy sposób otrzymywania przypomnień:</p>
        <ul className="benefits-list">
            <li><strong>Powiadomienia e-mail</strong> – otrzymuj informacje o terminach odbioru bezpośrednio na swoją skrzynkę.</li>
            <li><strong>Przypomnienia w kalendarzu</strong> – dodaj terminy do Google Calendar lub Microsoft Outlook i ustaw dogodne godziny przypomnień.</li>
            <li><strong>E-mail i kalendarz jednocześnie</strong> – korzystaj z obu form powiadomień, aby mieć pewność, że nie przegapisz żadnego terminu.</li>
            <li><strong>Wszystkie frakcje odpadów</strong> – Obsługujemy odpady zmieszane, plastik, szkło, papier, odpady bio oraz wielkogabaryty.</li>
            <li><strong>Bezpłatna usługa</strong> – powiadomienia e-mail i możliwość dodania terminów do kalendarza są dostępne bez opłat dla mieszkańców obsługiwanych miejscowości.</li>
        </ul>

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
            <li><strong>Wybierz swoją lokalizację</strong><br />Podaj swój adres e-mail i kod pocztowy, a następnie wybierz miejscowość lub ulicę z bazy <strong>harmonogramów 2026</strong>.</li>
            <li><strong>Odbieraj przypomnienia</strong><br />W dniu zbiórki (lub dzień wcześniej) otrzymasz czytelną informację o tym, jakie odpady są dziś odbierane.</li>
            <li><strong>Dbaj o środowisko</strong><br />Dzięki terminowemu wystawianiu worków wspierasz proces recyklingu w swojej gminie.</li>
        </ol>
        <a className="button email-promotion-button" href="/subscribe">
            Dodaj powiadomienia e-mail
        </a>

        <style jsx>{`
            .locations-list, .benefits-list, .steps-list {
                margin: 1.5rem 0;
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
                .email-promotion-button {
                    width: 100%;
                }
            }
        `}</style>
    </main>;

export default Main;