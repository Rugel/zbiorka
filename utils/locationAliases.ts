/**
 * Nazwy wyświetlane użytkownikom różnią się od historycznych nazw zapisanych
 * w kluczach Redis. Alias pozwala poprawić pisownię bez migrowania istniejących
 * harmonogramów i subskrypcji.
 */
const displayToStoredLocation: Record<string, string> = {
  Zaldów: 'Załdów',
  Podzaldów: 'Podzałdów',
  Haliszka: 'Kaliszka',
};

const storedToDisplayLocation: Record<string, string> = Object.fromEntries(
  Object.entries(displayToStoredLocation).map(([display, stored]) => [stored, display]),
);

export function toStoredLocation(location: string) {
  return displayToStoredLocation[location.trim()] ?? location.trim();
}

export function toDisplayLocation(location: string) {
  return storedToDisplayLocation[location.trim()] ?? location.trim();
}
