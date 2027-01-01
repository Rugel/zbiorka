import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const [, , catalogPath, ...args] = process.argv;
const strict = args.includes('--strict');
const inputPath = args.find((argument) => !argument.startsWith('--')) ?? 'data/schedules/bodzentyn-2027.json';

if (!catalogPath) {
  console.error('Użycie: node scripts/validate-location-names.mjs <ścieżka-do-SIMC.csv|SIMC.xml> [plik-harmonogramu.json] [--strict]');
  process.exit(2);
}

function normalize(value) {
  return value
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pl-PL')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function splitCsvLine(line) {
  const cells = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"' && line[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === ';' && !quoted) {
      cells.push(cell);
      cell = '';
    } else {
      cell += character;
    }
  }
  cells.push(cell);
  return cells;
}

function readCsvCatalog(content) {
  const lines = content.split(/\r?\n/).filter(Boolean);
  const header = splitCsvLine(lines.shift()).map((value) => value.trim().toUpperCase());
  const nameIndex = header.findIndex((value) => ['NAZWA', 'NAZWA_MIEJSCOWOSCI', 'NAZWA MIEJSCOWOŚCI'].includes(value));
  if (nameIndex < 0) throw new Error('Nie znaleziono kolumny NAZWA w pliku SIMC CSV.');
  const names = new Set();
  for (const line of lines) {
    const cells = splitCsvLine(line);
    if (cells[nameIndex]) names.add(normalize(cells[nameIndex]));
  }
  return names;
}

function readXmlCatalog(content) {
  const names = new Set();
  const patterns = [/<NAZWA>([^<]+)<\/NAZWA>/gi, /<NAZWA_MIEJSCOWOSCI>([^<]+)<\/NAZWA_MIEJSCOWOSCI>/gi];
  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) names.add(normalize(match[1]));
  }
  if (names.size === 0) throw new Error('Nie znaleziono elementów NAZWA w pliku SIMC XML.');
  return names;
}

function extractLocations(document) {
  return [...new Set(document.groups.flatMap((group) => group.locations))];
}

const catalog = await fs.readFile(path.resolve(process.cwd(), catalogPath), 'utf8');
const names = catalogPath.toLocaleLowerCase('pl-PL').endsWith('.xml')
  ? readXmlCatalog(catalog)
  : readCsvCatalog(catalog);
const document = JSON.parse(await fs.readFile(path.resolve(process.cwd(), inputPath), 'utf8'));
const locations = extractLocations(document);

// Harmonogramy mogą zawierać oznaczenia organizacyjne, których nie ma w SIMC
// (np. „trudno dostępne” albo „zabudowa wielorodzinna”). Takie nazwy są jawnie
// raportowane do przeglądu, ale nie są udawane jako urzędowe miejscowości.
const technicalPattern = /(trudno|dojazd|dostęp|zabudowa|wielorodzinna|posesj|ul\.|ulica)/iu;
const missing = locations.filter((location) => !names.has(normalize(location)) && !technicalPattern.test(location));
const technical = locations.filter((location) => !names.has(normalize(location)) && technicalPattern.test(location));

console.log(JSON.stringify({
  source: path.relative(process.cwd(), path.resolve(process.cwd(), catalogPath)),
  municipality: document.municipality,
  checked: locations.length,
  catalogNames: names.size,
  missing,
  technicalReview: technical,
}, null, 2));

if (strict && missing.length > 0) process.exit(1);