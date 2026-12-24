export const CONTINENTS = [
  'Africa',
  'Asia',
  'Europe',
  'North America',
  'South America',
  'Oceania',
] as const;

export type Continent = (typeof CONTINENTS)[number];

export interface BotanicalPhoto {
  url: string;
  source: 'gbif' | 'wikipedia' | 'wikimedia' | 'curated' | 'community';
  sourceUrl: string;
  attribution: string;
  license: string;
  licenseUrl?: string;
}

export interface BotanicalModel3D {
  available: boolean;
  assetType: 'procedural' | 'glb' | 'gltf' | null;
  assetId: string | null; // maps to SPECIES_3D_SPECS key or external URL
  modelUrl?: string | null;
  license?: string | null;
  notes?: string | null;
  updatedAt?: string;
}

export interface BotanicalSpecies {
  id: string; // canonical slug derived from accepted scientificName
  wfoId: string; // official World Flora Online ID (e.g. wfo-0000382378)
  gbifTaxonKey: number | null;
  scientificName: string; // canonical binomial, e.g. "Nelumbo nucifera"
  authorship: string | null; // e.g. "Gaertn."
  commonName: string | null; // verified vernacular name when available
  kingdom: string; // Plantae
  phylum: string; // Angiosperms (Magnoliophyta)
  order: string | null;
  family: string;
  genus: string;
  taxonomicStatus: 'accepted';
  nativeDistribution: string[]; // list of documented countries/regions from GBIF
  country: string; // primary documented country
  countryCode: string | null; // ISO-2
  continent: Continent; // primary inhabited continent
  continents: Continent[]; // all documented inhabited continents
  latitude: number | null;
  longitude: number | null;
  occurrenceCount: number;
  description: string | null; // verified summary from Wikipedia / source (null if unavailable)
  descriptionSourceUrl: string | null;
  sourceUrl: string; // canonical WFO Plant List URL
  gbifSourceUrl: string | null;
  license: string; // e.g. "CC0 1.0 (WFO Plant List 2026-12)"
  photo: BotanicalPhoto | null; // null when no verified photograph is available
  model3D: BotanicalModel3D; // strictly optional & independently manageable
  sources: string[]; // e.g. ["WFO Plant List 2026-12", "GBIF", "Wikipedia"]
  importedAt: string;
  updatedAt: string;
}

export interface SpeciesMapPoint {
  id: string;
  wfoId: string;
  scientificName: string;
  commonName: string | null;
  family: string;
  genus: string;
  country: string;
  continent: Continent;
  latitude: number;
  longitude: number;
  occurrenceCount: number;
  hasPhoto: boolean;
  has3DModel: boolean;
}

export interface SpeciesQueryParams {
  q?: string;
  country?: string;
  continent?: string;
  family?: string;
  genus?: string;
  hasPhoto?: 'all' | 'true' | 'false';
  has3D?: 'all' | 'true' | 'false';
  sort?: 'name_asc' | 'name_desc' | 'family_asc' | 'occurrences_desc' | 'recent';
  page?: number;
  pageSize?: number;
}

export interface FacetBucket {
  value: string;
  count: number;
}

export interface SpeciesFacets {
  continents: FacetBucket[];
  countries: FacetBucket[];
  families: FacetBucket[];
}

export interface SpeciesPageResponse {
  items: BotanicalSpecies[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasMore: boolean;
  cached: boolean;
  facets?: SpeciesFacets;
}

export interface BotanicalStats {
  totalSpecies: number;
  totalFamilies: number;
  totalGenera: number;
  countriesCovered: number;
  continentsCovered: number;
  photosAvailable: number;
  models3DAvailable: number;
  photoCoveragePct: number;
  byContinent: FacetBucket[];
  bySource: {
    wfoDataset: string;
    wfoRelease: string;
    wfoLicense: string;
    gbifBackbone: string;
  };
  lastSyncAt: string | null;
  cacheEntries: number;
}

export interface ImportRunRecord {
  id: string;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'completed' | 'failed';
  source: string;
  targetContinent: string;
  requestedCount: number;
  scanned: number;
  imported: number;
  updated: number;
  skippedDuplicate: number;
  rejectedUnaccepted: number;
  errors: string[];
  triggeredBy: string;
}

export interface LiveOccurrenceSummary {
  taxonKey: number;
  totalOccurrences: number;
  countries: FacetBucket[];
  recentSamples: Array<{
    key: number;
    country: string;
    continent: string | null;
    eventDate: string | null;
    latitude: number;
    longitude: number;
    basisOfRecord: string | null;
    license: string;
    sourceUrl: string;
  }>;
  sourceUrl: string;
  cached: boolean;
}

export interface SyncStatusResponse {
  running: boolean;
  currentRun: ImportRunRecord | null;
  recentRuns: ImportRunRecord[];
  lastSyncAt: string | null;
  stats: BotanicalStats;
  sourceConfig: {
    authRequired: boolean;
    wfoChecklistApi: string;
    wfoDatasetKey: string;
    wfoZenodoDoiUrl: string;
    gbifApiBase: string;
    dataLicense: string;
  };
}
