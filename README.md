This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Import harmonogramów

Harmonogramy są wersjonowane jako pliki JSON w `data/schedules`. Format opisuje grupy lokalizacji, rok i dni odbioru według kategorii odpadów. Przykład dla Bodzentyna na 2027 rok znajduje się w `data/schedules/bodzentyn-2027.json`.

Najpierw uruchom walidację bez zapisu do Redis:

```bash
npm run schedule:validate -- data/schedules/bodzentyn-2027.json
```

Po sprawdzeniu zaimportuj dane:

```bash
npm run schedule:import -- data/schedules/bodzentyn-2027.json
```

Importer jest idempotentny: przy ponownym uruchomieniu zastępuje tylko terminy z importowanego roku, zachowując ewentualne terminy z innych lat. Wymaga zmiennych `UPSTASH_REDIS_REST_URL` i `UPSTASH_REDIS_REST_TOKEN` z `.env.local`.

Jeżeli starsze dane były zapisane z niejednolitą kapitalizacją, jednorazową migrację wszystkich lokalizacji wykonuje:

```bash
npm run schedule:migrate-locations
```

## Weryfikacja nazw miejscowości

Nazwy miejscowości należy sprawdzać względem oficjalnego katalogu **SIMC rejestru TERYT GUS**. GUS udostępnia pełne pliki SIMC w formacie XML i CSV bez logowania. Katalog SIMC zawiera urzędowe nazwy miejscowości oraz ich identyfikatory.

Po pobraniu aktualnego pliku SIMC z eTERYT uruchom walidację:

```bash
node scripts/validate-location-names.mjs C:\ścieżka\SIMC.csv data/schedules/bodzentyn-2027.json --strict
```

Walidator rozróżnia:

- **brak w katalogu SIMC** — błąd w trybie `--strict`, wymaga poprawienia nazwy albo jawnego wyjaśnienia;
- **lokalizację techniczną** — np. „trudno dostępne” lub „zabudowa wielorodzinna”; jest raportowana do ręcznej kontroli, ale nie jest traktowana jako urzędowa miejscowość.

Źródło oficjalne: `https://eteryt.stat.gov.pl/` → Rejestr TERYT → Baza TERYT → Dla użytkowników indywidualnych → Pobieranie → Pliki pełne → SIMC.

Nie należy automatycznie poprawiać nazwy na podstawie podobieństwa tekstowego. W przypadku kilku miejscowości o tej samej nazwie należy zachować identyfikator SIMC i powiązanie z gminą/TERC; sama nazwa nie jest wystarczająca do jednoznacznej identyfikacji.

Walidację można uruchomić informacyjnie bezpośrednio podczas importu:

```bash
npm run schedule:import -- data/schedules/bodzentyn-2027.json --catalog=C:\ścieżka\SIMC.csv
```

Jeżeli npm w danym środowisku przechwytuje argument `--catalog`, uruchom skrypt bezpośrednio:

```bash
node scripts/import-schedule.mjs data/schedules/bodzentyn-2027.json --catalog=C:\ścieżka\SIMC.csv
```

Jeśli SIMC nie potwierdzi nazwy, importer pokaże raport, ale **nie przerwie zapisu do Redis**. Jest to zamierzone, ponieważ harmonogramy mogą zawierać lokalizacje organizacyjne lub techniczne, których nie ma w SIMC, np. „trudny dojazd”, „trudno dostępne” albo „zabudowa wielorodzinna”. Tryb `--strict` pozostaje dostępny wyłącznie dla osobnej, ręcznej walidacji.

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
