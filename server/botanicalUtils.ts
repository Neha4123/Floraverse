import { CONTINENTS, type BotanicalSpecies, type Continent } from '../src/types/botanical.ts';

export function normalizeScientificName(name: string): string {
  const cleaned = name
    .replace(/[×†]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const parts = cleaned.split(' ');
  if (parts.length >= 2) {
    const genus = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).toLowerCase();
    const epithet = parts[1].toLowerCase().replace(/[^a-z-]/g, '');
    if (genus && epithet) return `${genus} ${epithet}`;
  }
  return cleaned;
}

export function slugifySpeciesId(scientificName: string): string {
  return normalizeScientificName(scientificName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

const CONTINENT_MAP: Record<string, Continent> = {
  AFRICA: 'Africa',
  ASIA: 'Asia',
  EUROPE: 'Europe',
  NORTH_AMERICA: 'North America',
  SOUTH_AMERICA: 'South America',
  OCEANIA: 'Oceania',
  AUSTRALIA: 'Oceania',
  'NORTH AMERICA': 'North America',
  'SOUTH AMERICA': 'South America',
};

export function normalizeContinent(raw: string | null | undefined): Continent | null {
  if (!raw) return null;
  const key = raw.trim().toUpperCase().replace(/-/g, '_');
  if (CONTINENT_MAP[key]) return CONTINENT_MAP[key];
  const exact = CONTINENTS.find((c) => c.toLowerCase() === raw.trim().toLowerCase());
  return exact ?? null;
}

export function isValidHttpsUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && parsed.hostname.length > 0;
  } catch {
    return false;
  }
}

export function isAllowedExternalUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  if (raw.startsWith('/src/assets/')) return true;
  return isValidHttpsUrl(raw);
}

export function normalizeLicenseLabel(raw: string | null | undefined): string {
  if (!raw) return 'Source attribution required (verify at origin)';
  const s = raw.trim();
  if (/creativecommons\.org\/publicdomain\/zero/i.test(s) || /^cc0$/i.test(s)) return 'CC0 1.0';
  const byNcSa = s.match(/creativecommons\.org\/licenses\/by-nc-sa\/([\d.]+)/i);
  if (byNcSa) return `CC BY-NC-SA ${byNcSa[1]}`;
  const byNcNd = s.match(/creativecommons\.org\/licenses\/by-nc-nd\/([\d.]+)/i);
  if (byNcNd) return `CC BY-NC-ND ${byNcNd[1]}`;
  const byNc = s.match(/creativecommons\.org\/licenses\/by-nc\/([\d.]+)/i);
  if (byNc) return `CC BY-NC ${byNc[1]}`;
  const bySa = s.match(/creativecommons\.org\/licenses\/by-sa\/([\d.]+)/i);
  if (bySa) return `CC BY-SA ${bySa[1]}`;
  const by = s.match(/creativecommons\.org\/licenses\/by\/([\d.]+)/i);
  if (by) return `CC BY ${by[1]}`;
  if (/public\s*domain/i.test(s)) return 'Public Domain';
  return s.slice(0, 80);
}

export function isSafeCoordinate(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function clampPagination(rawPage: unknown, rawPageSize: unknown): {
  page: number;
  pageSize: number;
  offset: number;
} {
  const parsedPage = Number.parseInt(String(rawPage ?? '1'), 10);
  const parsedSize = Number.parseInt(String(rawPageSize ?? '24'), 10);
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const pageSize = Number.isFinite(parsedSize)
    ? Math.max(1, Math.min(100, parsedSize))
    : 24;
  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

export interface DeduplicationIndex {
  byWfoId: Set<string>;
  byGbifKey: Set<number>;
  bySciName: Set<string>;
}

export function buildDedupIndex(records: BotanicalSpecies[]): DeduplicationIndex {
  const byWfoId = new Set<string>();
  const byGbifKey = new Set<number>();
  const bySciName = new Set<string>();
  for (const r of records) {
    if (r.wfoId) byWfoId.add(r.wfoId.toLowerCase());
    if (typeof r.gbifTaxonKey === 'number' && Number.isFinite(r.gbifTaxonKey)) {
      byGbifKey.add(r.gbifTaxonKey);
    }
    bySciName.add(normalizeScientificName(r.scientificName).toLowerCase());
  }
  return { byWfoId, byGbifKey, bySciName };
}

export function isDuplicateSpecies(
  candidate: { wfoId: string; gbifTaxonKey: number | null; scientificName: string },
  index: DeduplicationIndex
): boolean {
  if (candidate.wfoId && index.byWfoId.has(candidate.wfoId.toLowerCase())) return true;
  if (
    typeof candidate.gbifTaxonKey === 'number' &&
    index.byGbifKey.has(candidate.gbifTaxonKey)
  ) {
    return true;
  }
  const norm = normalizeScientificName(candidate.scientificName).toLowerCase();
  if (norm && index.bySciName.has(norm)) return true;
  return false;
}

export function sanitizeCsvText(val: string | null | undefined, maxLen = 400): string {
  if (!val) return '';
  return val.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}
