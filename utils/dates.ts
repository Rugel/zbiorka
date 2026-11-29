/** Dzisiejsza data (YYYY-MM-DD) w strefie Europe/Warsaw, niezależnie od strefy serwera. */
export function todayInWarsaw(now: Date = new Date()): string {
  // Format szwedzki (sv-SE) daje dokładnie YYYY-MM-DD.
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw' }).format(now);
}

/** Sprawdza format YYYY-MM-DD oraz to, że data faktycznie istnieje (np. odrzuca 2025-02-31). */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}
