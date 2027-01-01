const primaryPostalLocations: Record<string, string> = {
  // Najczęstsza miejscowość dla kodu według liczby punktów adresowych
  // w publicznym zestawieniu opartym na danych GUGiK.
  '26-001': 'Masłów',
  '25-351': 'Domaszowice',
  '26-008': 'Górno',
  '26-025': 'Łagów',
  '27-570': 'Iwaniska',
};

export function getPrimaryPostalLocation(postalCode: string, fallbackLocations: string[]) {
  return primaryPostalLocations[postalCode] ?? fallbackLocations.sort((a, b) => a.localeCompare(b, 'pl'))[0] ?? '';
}