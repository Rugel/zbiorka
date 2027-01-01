// Kanoniczna forma nazwy używana we wszystkich kluczach Redis.
export function normalizeLocation(location: string) {
  return location
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => word
      .split('-')
      .map((part) => {
        const lowerPart = part.toLocaleLowerCase('pl-PL');
        if (/^[ivxlcdm]+$/.test(lowerPart)) return lowerPart.toLocaleUpperCase('pl-PL');
        return lowerPart.charAt(0).toLocaleUpperCase('pl-PL') + lowerPart.slice(1);
      })
      .join('-'))
    .join(' ');
}