export type Municipality = {
  slug: string;
  name: string;
  county: string;
  description: string;
  /** Nazwy lokalizacji zwracane przez Redis, które należą do gminy. */
  locationNames: string[];
  /** Lokalizacje bazowe, których kod pocztowy wyznacza grupę lokalizacji gminy. */
  seedLocationNames?: string[];
  /** Opcjonalna lista kodów pocztowych. Pusta lista oznacza filtrowanie po lokalizacji. */
  postalCodes: string[];
  /** Opcjonalne prefiksy lokalizacji dla kodu współdzielonego z innym obszarem. */
  locationPrefixes?: string[];
};

export const municipalities: Municipality[] = [
  {
    slug: 'lagow',
    name: 'Łagów',
    county: 'powiat kielecki',
    description: 'Sprawdź harmonogram odbioru odpadów w gminie Łagów i włącz bezpłatne przypomnienia e-mail.',
    locationNames: ['Łagów'],
    seedLocationNames: ['Łagów'],
    postalCodes: [],
  },
  {
    slug: 'gorno',
    name: 'Górno',
    county: 'powiat kielecki',
    description: 'Sprawdź harmonogram odbioru odpadów w gminie Górno, w tym dla miejscowości Cedzyna.',
    // Wszystkie lokalizacje z kodem 26-008 należą do obszaru obsługiwanego
    // przez pocztę Górno. Cedzyna jest wyjątkiem z kodem 25-351.
    locationNames: ['Górno', 'Cedzyna'],
    seedLocationNames: ['Górno'],
    // 26-008 obejmuje lokalizacje obsługiwane przez pocztę Górno.
    // Cedzyna ma odrębny kod 25-351, dlatego jest dopuszczona osobnym prefiksem.
    postalCodes: ['26-008', '25-351'],
    locationPrefixes: ['Cedzyna'],
  },
  {
    slug: 'bieliny',
    name: 'Bieliny',
    county: 'powiat kielecki',
    description: 'Sprawdź harmonogram odbioru odpadów w gminie Bieliny i włącz bezpłatne przypomnienia e-mail.',
    locationNames: ['Bieliny'],
    seedLocationNames: ['Bieliny'],
    postalCodes: [],
  },
  {
    slug: 'iwaniska',
    name: 'Iwaniska',
    county: 'powiat opatowski',
    description: 'Sprawdź harmonogram odbioru odpadów w gminie Iwaniska i włącz bezpłatne przypomnienia e-mail.',
    locationNames: [
      'Iwaniska', 'Wojnowice', 'Zaldów', 'Podzaldów',
      'Jastrzębska Wola', 'Skolankowska Wola', 'Łagowica Stara', 'Łagowica Nowa',
      'Dziewiątle', 'Łopatno', 'Marianów', 'Stobiec', 'Wzory', 'Zielonka',
      'Boduszów', 'Borków', 'Garbowice', 'Kamieniec', 'Krępa', 'Mydłów',
      'Mydłowiec', 'Planta', 'Przepiórów', 'Sobiekurów',
      'Gryzikamień', 'Haliszka', 'Kamienna Góra', 'Kopiec', 'Kujawy', 'Radwan',
      'Radwanówek', 'Tęcza', 'Toporów', 'Ujazd', 'Wygiełzów',
      'Trudne dojazdy - Gmina Iwaniska',
    ],
    seedLocationNames: ['Iwaniska'],
    postalCodes: ['27-570'],
  },
  {
    slug: 'bodzentyn',
    name: 'Bodzentyn',
    county: 'powiat kielecki',
    description: 'Sprawdź harmonogram odbioru odpadów w Mieście i Gminie Bodzentyn i włącz bezpłatne przypomnienia e-mail.',
    locationNames: [
      'Bodzentyn', 'Bodzentyn - zabudowa wielorodzinna', 'Celiny', 'Wola Szczygiełkowa', 'Dąbrowa Dolna', 'Dąbrowa Górna', 'Podgórze',
      'Kamionka', 'Podkonarze', 'Podmielowiec', 'Leśna', 'Siekierno', 'Parcelanci', 'Kamienna Góra',
      'Skorucin', 'Chrusty', 'Nowa Wieś', 'Orzechówka', 'Stara Wieś', 'Wiacka', 'Wzdół Rządowy',
      'Wzdół Kolonia', 'Wzdół Parcele', 'Kapkazy', 'Ścignia', 'Kamieniec', 'Hucisko', 'Psary-Kąty',
      'Psary-Podłazy', 'Psary-Stara Wieś', 'Podlesie', 'Cerle', 'Śniadka I', 'Śniadka II', 'Śniadka III',
      'Trzcianka', 'Parcele', 'Sieradowice I', 'Sieradowice II', 'Sieradowice-Parcele',
      'Święta Katarzyna', 'Wilków', 'Trudno dostępne - Gmina Bodzentyn',
    ],
    seedLocationNames: ['Bodzentyn'],
    postalCodes: ['26-010'],
  },
];

export function slugifyLocation(value: string) {
  return value
    .toLocaleLowerCase('pl-PL')
    .replaceAll('ą', 'a')
    .replaceAll('ć', 'c')
    .replaceAll('ę', 'e')
    .replaceAll('ł', 'l')
    .replaceAll('ń', 'n')
    .replaceAll('ó', 'o')
    .replaceAll('ś', 's')
    .replaceAll('ź', 'z')
    .replaceAll('ż', 'z')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getMunicipality(slug: string) {
  return municipalities.find((municipality) => municipality.slug === slug);
}

export function municipalityIndexKey(slug: string, postalCode: string) {
  return `municipality-index:${slug}:${postalCode}`;
}

export function isMunicipalitySlug(value: string) {
  return Boolean(getMunicipality(value));
}

export function normalizeLocationKey(value: string) {
  return value
    .trim()
    .toLocaleLowerCase('pl-PL')
    .replaceAll('ą', 'a')
    .replaceAll('ć', 'c')
    .replaceAll('ę', 'e')
    .replaceAll('ł', 'l')
    .replaceAll('ń', 'n')
    .replaceAll('ó', 'o')
    .replaceAll('ś', 's')
    .replaceAll('ź', 'z')
    .replaceAll('ż', 'z')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function locationMatchesSeed(location: string, seed: string) {
  const normalizedLocation = normalizeLocationKey(location);
  const normalizedSeed = normalizeLocationKey(seed);
  return normalizedLocation === normalizedSeed || normalizedLocation.startsWith(`${normalizedSeed} `);
}

export function getMunicipalitySeedLocationNames(slug: string) {
  const municipality = getMunicipality(slug);
  return municipality?.seedLocationNames ?? municipality?.locationNames ?? [];
}

export function getMunicipalityByLocation(location: string) {
  const normalized = location.trim().toLocaleLowerCase('pl-PL');
  return municipalities.find((municipality) =>
    municipality.locationNames.some((name) => name.toLocaleLowerCase('pl-PL') === normalized),
  );
}

export function getMunicipalityLocationNames(slug: string) {
  return getMunicipality(slug)?.locationNames ?? [];
}

export function locationBelongsToMunicipality(slug: string, location: string, postalCode: string) {
  const municipality = getMunicipality(slug);
  if (!municipality) return false;

  const normalizedLocation = location.toLocaleLowerCase('pl-PL');
  const matchesConfiguredLocation = municipality.locationNames.some((name) =>
    normalizedLocation === name.toLocaleLowerCase('pl-PL')
    || normalizedLocation.startsWith(`${name.toLocaleLowerCase('pl-PL')} `),
  );
  const matchesConfiguredPrefix = municipality.locationPrefixes?.some((prefix) =>
    normalizedLocation.startsWith(prefix.toLocaleLowerCase('pl-PL')),
  ) ?? false;

  // Jeżeli gmina ma kody i lokalizacje/prefiksy, wymagamy obu informacji.
  if (municipality.postalCodes.length > 0) {
    if (!municipality.postalCodes.includes(postalCode)) return false;
    return matchesConfiguredLocation || matchesConfiguredPrefix || municipality.locationNames.length === 0;
  }

  // Dla gmin bez ręcznie wpisanych kodów (np. Łagów) kod nie ogranicza wyników;
  // decyduje jawne przypisanie lokalizacji.
  return matchesConfiguredLocation || matchesConfiguredPrefix;

}