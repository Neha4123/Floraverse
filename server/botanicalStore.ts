import fs from 'node:fs';
import path from 'node:path';
import {
  CONTINENTS,
  type BotanicalModel3D,
  type BotanicalSpecies,
  type BotanicalStats,
  type FacetBucket,
  type ImportRunRecord,
  type SpeciesFacets,
  type SpeciesMapPoint,
  type SpeciesPageResponse,
  type SpeciesQueryParams,
} from '../src/types/botanical.ts';
import {
  buildDedupIndex,
  clampPagination,
  isAllowedExternalUrl,
  isSafeCoordinate,
  normalizeScientificName,
} from './botanicalUtils.ts';

interface SyncStateFile {
  lastSyncAt: string | null;
  recentRuns: ImportRunRecord[];
}

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const DEFAULT_DB_PATH = process.env.BOTANICAL_DB_PATH || './data/species.json';
const SYNC_STATE_PATH = './data/sync-state.json';
const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 200;

export class BotanicalStore {
  private readonly dbPath: string;
  private readonly syncPath: string;

  private records: BotanicalSpecies[] = [];
  private byId = new Map<string, number>();
  private byWfoId = new Map<string, number>();
  private byGbifKey = new Map<number, number>();
  private bySciName = new Map<string, number>();

  // Inverted indexes for fast faceted filtering at thousands of species
  private continentIdx = new Map<string, Set<number>>();
  private countryIdx = new Map<string, Set<number>>();
  private familyIdx = new Map<string, Set<number>>();
  private genusIdx = new Map<string, Set<number>>();

  private queryCache = new Map<string, CacheEntry<SpeciesPageResponse>>();
  private mapCache = new Map<string, CacheEntry<SpeciesMapPoint[]>>();
  private facetsCache: CacheEntry<SpeciesFacets> | null = null;
  private statsCache: CacheEntry<BotanicalStats> | null = null;

  private syncState: SyncStateFile = { lastSyncAt: null, recentRuns: [] };

  constructor(dbPath = DEFAULT_DB_PATH, syncPath = SYNC_STATE_PATH) {
    this.dbPath = path.resolve(dbPath);
    this.syncPath = path.resolve(syncPath);
    this.load();
  }

  private ensureParentDir(filePath: string): void {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  public load(): void {
    if (fs.existsSync(this.dbPath)) {
      try {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw);
        this.records = Array.isArray(parsed) ? parsed : [];
      } catch (err) {
        console.error('[BotanicalStore] Failed to parse database file:', err);
        this.records = [];
      }
    } else {
      this.records = [];
    }

    if (fs.existsSync(this.syncPath)) {
      try {
        const raw = fs.readFileSync(this.syncPath, 'utf8');
        const parsed = JSON.parse(raw);
        this.syncState = {
          lastSyncAt: typeof parsed?.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
          recentRuns: Array.isArray(parsed?.recentRuns) ? parsed.recentRuns.slice(0, 25) : [],
        };
      } catch {
        this.syncState = { lastSyncAt: null, recentRuns: [] };
      }
    }

    this.rebuildIndexes();
  }

  private rebuildIndexes(): void {
    this.byId.clear();
    this.byWfoId.clear();
    this.byGbifKey.clear();
    this.bySciName.clear();
    this.continentIdx.clear();
    this.countryIdx.clear();
    this.familyIdx.clear();
    this.genusIdx.clear();

    const addIdx = (map: Map<string, Set<number>>, rawKey: string, pos: number) => {
      const k = rawKey.trim().toLowerCase();
      if (!k) return;
      let set = map.get(k);
      if (!set) {
        set = new Set<number>();
        map.set(k, set);
      }
      set.add(pos);
    };

    for (let i = 0; i < this.records.length; i += 1) {
      const r = this.records[i];
      this.byId.set(r.id.toLowerCase(), i);
      if (r.wfoId) this.byWfoId.set(r.wfoId.toLowerCase(), i);
      if (typeof r.gbifTaxonKey === 'number') this.byGbifKey.set(r.gbifTaxonKey, i);
      this.bySciName.set(normalizeScientificName(r.scientificName).toLowerCase(), i);

      addIdx(this.familyIdx, r.family, i);
      addIdx(this.genusIdx, r.genus, i);
      addIdx(this.continentIdx, r.continent, i);
      for (const c of r.continents || []) {
        addIdx(this.continentIdx, c, i);
      }
      addIdx(this.countryIdx, r.country, i);
      for (const dist of r.nativeDistribution || []) {
        addIdx(this.countryIdx, dist, i);
      }
    }

    this.clearCache();
  }

  public clearCache(): void {
    this.queryCache.clear();
    this.mapCache.clear();
    this.facetsCache = null;
    this.statsCache = null;
  }

  private writeAtomic(filePath: string, data: unknown): void {
    this.ensureParentDir(filePath);
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
    fs.renameSync(tmp, filePath);
  }

  public persist(): void {
    this.writeAtomic(this.dbPath, this.records);
    this.writeAtomic(this.syncPath, this.syncState);
  }

  public getAll(): BotanicalSpecies[] {
    return this.records;
  }

  public getDedupIndex() {
    return buildDedupIndex(this.records);
  }

  public upsertBatch(incoming: BotanicalSpecies[]): { imported: number; updated: number } {
    let imported = 0;
    let updated = 0;
    const now = new Date().toISOString();

    for (const item of incoming) {
      const normName = normalizeScientificName(item.scientificName).toLowerCase();
      const existingPos: number | undefined =
        (item.wfoId ? this.byWfoId.get(item.wfoId.toLowerCase()) : undefined) ??
        (typeof item.gbifTaxonKey === 'number' ? this.byGbifKey.get(item.gbifTaxonKey) : undefined) ??
        this.bySciName.get(normName) ??
        this.byId.get(item.id.toLowerCase());

      if (existingPos !== undefined) {
        const prev = this.records[existingPos];
        // Preserve independently curated 3D model assignment and richer photo/description when merging
        const mergedContinents = Array.from(new Set([...(prev.continents || []), ...(item.continents || [])]));
        const mergedDistribution = Array.from(
          new Set([...(prev.nativeDistribution || []), ...(item.nativeDistribution || [])])
        ).slice(0, 20);
        const mergedSources = Array.from(new Set([...(prev.sources || []), ...(item.sources || [])]));

        this.records[existingPos] = {
          ...prev,
          ...item,
          id: prev.id,
          commonName: item.commonName || prev.commonName,
          description: item.description || prev.description,
          descriptionSourceUrl: item.descriptionSourceUrl || prev.descriptionSourceUrl,
          photo: item.photo && isAllowedExternalUrl(item.photo.url) ? item.photo : prev.photo,
          model3D: prev.model3D.available ? prev.model3D : item.model3D,
          continents: mergedContinents,
          nativeDistribution: mergedDistribution,
          occurrenceCount: Math.max(prev.occurrenceCount || 0, item.occurrenceCount || 0),
          sources: mergedSources,
          importedAt: prev.importedAt,
          updatedAt: now,
        };
        updated += 1;
      } else {
        this.records.push({
          ...item,
          importedAt: item.importedAt || now,
          updatedAt: now,
        });
        imported += 1;
      }
    }

    this.rebuildIndexes();
    this.syncState.lastSyncAt = now;
    this.persist();
    return { imported, updated };
  }

  public recordImportRun(run: ImportRunRecord): void {
    this.syncState.recentRuns = [
      run,
      ...this.syncState.recentRuns.filter((r) => r.id !== run.id),
    ].slice(0, 25);
    if (run.status === 'completed' && run.finishedAt) {
      this.syncState.lastSyncAt = run.finishedAt;
    }
    this.writeAtomic(this.syncPath, this.syncState);
  }

  public getSyncHistory(): { lastSyncAt: string | null; recentRuns: ImportRunRecord[] } {
    return {
      lastSyncAt: this.syncState.lastSyncAt,
      recentRuns: this.syncState.recentRuns,
    };
  }

  public getById(idOrWfo: string): BotanicalSpecies | null {
    const k = idOrWfo.trim().toLowerCase();
    const pos = this.byId.get(k) ?? this.byWfoId.get(k);
    return pos !== undefined ? this.records[pos] : null;
  }

  public getRelated(target: BotanicalSpecies, limitCount = 3): BotanicalSpecies[] {
    const famSet = this.familyIdx.get(target.family.toLowerCase()) || new Set<number>();
    const results: BotanicalSpecies[] = [];
    for (const pos of famSet) {
      const r = this.records[pos];
      if (r.id !== target.id && results.length < limitCount) {
        results.push(r);
      }
    }
    if (results.length < limitCount) {
      const contSet = this.continentIdx.get(target.continent.toLowerCase()) || new Set<number>();
      for (const pos of contSet) {
        const r = this.records[pos];
        if (r.id !== target.id && !results.some((x) => x.id === r.id) && results.length < limitCount) {
          results.push(r);
        }
      }
    }
    return results;
  }

  public updateModel3D(
    id: string,
    patch: Partial<BotanicalModel3D>
  ): BotanicalSpecies | null {
    const pos = this.byId.get(id.trim().toLowerCase()) ?? this.byWfoId.get(id.trim().toLowerCase());
    if (pos === undefined) return null;
    const prev = this.records[pos];
    const safeUrl =
      patch.modelUrl === null || patch.modelUrl === undefined
        ? patch.modelUrl
        : isAllowedExternalUrl(patch.modelUrl)
          ? patch.modelUrl
          : prev.model3D.modelUrl ?? null;

    const nextAvailable = Boolean(patch.available);
    const updated: BotanicalSpecies = {
      ...prev,
      model3D: {
        available: nextAvailable,
        assetType: nextAvailable ? patch.assetType || prev.model3D.assetType || 'procedural' : null,
        assetId: nextAvailable ? (patch.assetId !== undefined ? patch.assetId : prev.model3D.assetId) : null,
        modelUrl: nextAvailable ? safeUrl ?? null : null,
        license: nextAvailable ? (patch.license !== undefined ? patch.license : prev.model3D.license) : null,
        notes: patch.notes !== undefined ? patch.notes : prev.model3D.notes,
        updatedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    };
    this.records[pos] = updated;
    this.clearCache();
    this.persist();
    return updated;
  }

  public createSpecies(input: Omit<BotanicalSpecies, 'importedAt' | 'updatedAt'>): {
    item: BotanicalSpecies | null;
    error?: string;
  } {
    const normName = normalizeScientificName(input.scientificName).toLowerCase();
    if (!normName || !input.id) {
      return { item: null, error: 'Scientific name and canonical ID are required.' };
    }
    if (this.byId.has(input.id.toLowerCase()) || this.bySciName.has(normName)) {
      return { item: null, error: 'A species with this ID or scientific name already exists.' };
    }
    const now = new Date().toISOString();
    const record: BotanicalSpecies = {
      ...input,
      scientificName: normalizeScientificName(input.scientificName),
      importedAt: now,
      updatedAt: now,
    };
    this.records.unshift(record);
    this.rebuildIndexes();
    this.persist();
    return { item: record };
  }

  public updateSpecies(
    id: string,
    patch: Partial<BotanicalSpecies>
  ): BotanicalSpecies | null {
    const pos = this.byId.get(id.trim().toLowerCase()) ?? this.byWfoId.get(id.trim().toLowerCase());
    if (pos === undefined) return null;
    const prev = this.records[pos];
    const nextPhoto =
      patch.photo === null
        ? null
        : patch.photo && isAllowedExternalUrl(patch.photo.url)
          ? patch.photo
          : prev.photo;
    const updated: BotanicalSpecies = {
      ...prev,
      ...patch,
      id: prev.id,
      photo: nextPhoto,
      model3D: patch.model3D ? { ...prev.model3D, ...patch.model3D, updatedAt: new Date().toISOString() } : prev.model3D,
      importedAt: prev.importedAt,
      updatedAt: new Date().toISOString(),
    };
    this.records[pos] = updated;
    this.rebuildIndexes();
    this.persist();
    return updated;
  }

  public deleteSpecies(id: string): BotanicalSpecies | null {
    const pos = this.byId.get(id.trim().toLowerCase()) ?? this.byWfoId.get(id.trim().toLowerCase());
    if (pos === undefined) return null;
    const [removed] = this.records.splice(pos, 1);
    this.rebuildIndexes();
    this.persist();
    return removed;
  }

  public findDuplicates(): Array<{ key: string; reason: 'scientificName' | 'wfoId'; ids: string[] }> {
    const sciMap = new Map<string, string[]>();
    const wfoMap = new Map<string, string[]>();
    for (const r of this.records) {
      const sn = normalizeScientificName(r.scientificName).toLowerCase();
      sciMap.set(sn, [...(sciMap.get(sn) || []), r.id]);
      if (r.wfoId) {
        const w = r.wfoId.toLowerCase();
        wfoMap.set(w, [...(wfoMap.get(w) || []), r.id]);
      }
    }
    const dupes: Array<{ key: string; reason: 'scientificName' | 'wfoId'; ids: string[] }> = [];
    for (const [key, ids] of sciMap.entries()) {
      if (ids.length > 1) dupes.push({ key, reason: 'scientificName', ids });
    }
    for (const [key, ids] of wfoMap.entries()) {
      if (ids.length > 1) dupes.push({ key, reason: 'wfoId', ids });
    }
    return dupes;
  }

  public getMissingMediaSummary() {
    const missingPhoto = this.records.filter((r) => !r.photo).map((r) => ({
      id: r.id,
      scientificName: r.scientificName,
      commonName: r.commonName,
      family: r.family,
      country: r.country,
    }));
    const missingDescription = this.records.filter((r) => !r.description).map((r) => ({
      id: r.id,
      scientificName: r.scientificName,
      commonName: r.commonName,
      family: r.family,
      country: r.country,
    }));
    const missing3DCount = this.records.filter((r) => !r.model3D.available).length;
    return {
      missingPhotoCount: missingPhoto.length,
      missingPhoto: missingPhoto.slice(0, 40),
      missingDescriptionCount: missingDescription.length,
      missingDescription: missingDescription.slice(0, 40),
      missing3DCount,
      duplicates: this.findDuplicates(),
    };
  }

  private getCandidateIndices(params: SpeciesQueryParams): number[] {
    let indexSet: Set<number> | null = null;
    const intersect = (next: Set<number> | undefined) => {
      if (!next) {
        indexSet = new Set<number>();
        return;
      }
      if (indexSet === null) {
        indexSet = new Set<number>(next);
      } else {
        for (const v of indexSet) {
          if (!next.has(v)) indexSet.delete(v);
        }
      }
    };

    if (params.continent && params.continent !== 'All') {
      intersect(this.continentIdx.get(params.continent.trim().toLowerCase()));
    }
    if (params.country && params.country !== 'All') {
      intersect(this.countryIdx.get(params.country.trim().toLowerCase()));
    }
    if (params.family && params.family !== 'All') {
      intersect(this.familyIdx.get(params.family.trim().toLowerCase()));
    }
    if (params.genus && params.genus !== 'All') {
      intersect(this.genusIdx.get(params.genus.trim().toLowerCase()));
    }

    const raw: number[] =
      indexSet !== null
        ? Array.from<number>(indexSet)
        : Array.from({ length: this.records.length }, (_, i) => i);

    const q = (params.q || '').trim().toLowerCase();
    const hasPhoto = params.hasPhoto || 'all';
    const has3D = params.has3D || 'all';

    return raw.filter((pos) => {
      const r = this.records[pos];
      if (hasPhoto === 'true' && !r.photo) return false;
      if (hasPhoto === 'false' && r.photo) return false;
      if (has3D === 'true' && !r.model3D.available) return false;
      if (has3D === 'false' && r.model3D.available) return false;
      if (!q) return true;
      return (
        r.scientificName.toLowerCase().includes(q) ||
        (r.commonName || '').toLowerCase().includes(q) ||
        r.family.toLowerCase().includes(q) ||
        r.genus.toLowerCase().includes(q) ||
        r.country.toLowerCase().includes(q) ||
        r.continent.toLowerCase().includes(q) ||
        r.wfoId.toLowerCase().includes(q) ||
        (r.nativeDistribution || []).some((d) => d.toLowerCase().includes(q))
      );
    });
  }

  public querySpecies(
    params: SpeciesQueryParams,
    includeFacets = false
  ): SpeciesPageResponse {
    const { page, pageSize, offset } = clampPagination(params.page, params.pageSize);
    const cacheKey = JSON.stringify({ ...params, page, pageSize, includeFacets });
    const now = Date.now();
    const hit = this.queryCache.get(cacheKey);
    if (hit && hit.expiresAt > now) {
      return { ...hit.data, cached: true };
    }

    const indices = this.getCandidateIndices(params);
    const sort = params.sort || 'occurrences_desc';

    indices.sort((aIdx, bIdx) => {
      const a = this.records[aIdx];
      const b = this.records[bIdx];
      switch (sort) {
        case 'name_asc':
          return a.scientificName.localeCompare(b.scientificName);
        case 'name_desc':
          return b.scientificName.localeCompare(a.scientificName);
        case 'family_asc':
          return a.family.localeCompare(b.family) || a.scientificName.localeCompare(b.scientificName);
        case 'recent':
          return b.updatedAt.localeCompare(a.updatedAt);
        case 'occurrences_desc':
        default: {
          // Prioritize verified photos gently only on equal occurrence tier, keep sort deterministic
          const diff = (b.occurrenceCount || 0) - (a.occurrenceCount || 0);
          return diff !== 0 ? diff : a.scientificName.localeCompare(b.scientificName);
        }
      }
    });

    const total = indices.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const slice = indices.slice(offset, offset + pageSize).map((pos) => this.records[pos]);

    const response: SpeciesPageResponse = {
      items: slice,
      page,
      pageSize,
      total,
      totalPages,
      hasMore: page < totalPages,
      cached: false,
      ...(includeFacets ? { facets: this.getFacets() } : {}),
    };

    if (this.queryCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = this.queryCache.keys().next().value;
      if (oldestKey) this.queryCache.delete(oldestKey);
    }
    this.queryCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, data: response });
    return response;
  }

  public getFacets(): SpeciesFacets {
    const now = Date.now();
    if (this.facetsCache && this.facetsCache.expiresAt > now) {
      return this.facetsCache.data;
    }

    const contCounts = new Map<string, number>();
    const countryCounts = new Map<string, number>();
    const famCounts = new Map<string, number>();

    for (const r of this.records) {
      contCounts.set(r.continent, (contCounts.get(r.continent) || 0) + 1);
      if (r.country) countryCounts.set(r.country, (countryCounts.get(r.country) || 0) + 1);
      if (r.family) famCounts.set(r.family, (famCounts.get(r.family) || 0) + 1);
    }

    const toBuckets = (m: Map<string, number>, sortByCount = true): FacetBucket[] =>
      Array.from(m.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => (sortByCount ? b.count - a.count || a.value.localeCompare(b.value) : a.value.localeCompare(b.value)));

    const data: SpeciesFacets = {
      continents: CONTINENTS.map((c) => ({ value: c, count: contCounts.get(c) || 0 })),
      countries: toBuckets(countryCounts, false),
      families: toBuckets(famCounts, true),
    };
    this.facetsCache = { expiresAt: now + CACHE_TTL_MS, data };
    return data;
  }

  public getMapPoints(params: SpeciesQueryParams, maxPoints = 2000): SpeciesMapPoint[] {
    const limitVal = Math.max(1, Math.min(2000, maxPoints));
    const cacheKey = JSON.stringify({
      q: params.q,
      country: params.country,
      continent: params.continent,
      family: params.family,
      hasPhoto: params.hasPhoto,
      has3D: params.has3D,
      limitVal,
    });
    const now = Date.now();
    const hit = this.mapCache.get(cacheKey);
    if (hit && hit.expiresAt > now) {
      return hit.data;
    }

    const indices = this.getCandidateIndices(params);
    const points: SpeciesMapPoint[] = [];
    for (const pos of indices) {
      const r = this.records[pos];
      const lat = r.latitude;
      const lng = r.longitude;
      if (lat === null || lng === null || !isSafeCoordinate(lat, lng)) continue;
      points.push({
        id: r.id,
        wfoId: r.wfoId,
        scientificName: r.scientificName,
        commonName: r.commonName,
        family: r.family,
        genus: r.genus,
        country: r.country,
        continent: r.continent,
        latitude: lat,
        longitude: lng,
        occurrenceCount: r.occurrenceCount,
        hasPhoto: Boolean(r.photo),
        has3DModel: Boolean(r.model3D.available),
      });
      if (points.length >= limitVal) break;
    }

    this.mapCache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, data: points });
    return points;
  }

  public getStats(): BotanicalStats {
    const now = Date.now();
    if (this.statsCache && this.statsCache.expiresAt > now) {
      return {
        ...this.statsCache.data,
        cacheEntries: this.queryCache.size + this.mapCache.size,
      };
    }

    const families = new Set<string>();
    const genera = new Set<string>();
    const countries = new Set<string>();
    const continents = new Set<string>();
    const byContMap = new Map<string, number>();
    let photosAvailable = 0;
    let models3DAvailable = 0;

    for (const r of this.records) {
      if (r.family) families.add(r.family);
      if (r.genus) genera.add(r.genus);
      if (r.country) countries.add(r.country);
      continents.add(r.continent);
      byContMap.set(r.continent, (byContMap.get(r.continent) || 0) + 1);
      if (r.photo) photosAvailable += 1;
      if (r.model3D.available) models3DAvailable += 1;
    }

    const total = this.records.length;
    const data: BotanicalStats = {
      totalSpecies: total,
      totalFamilies: families.size,
      totalGenera: genera.size,
      countriesCovered: countries.size,
      continentsCovered: continents.size,
      photosAvailable,
      models3DAvailable,
      photoCoveragePct: total > 0 ? Math.round((photosAvailable / total) * 100) : 0,
      byContinent: CONTINENTS.map((c) => ({ value: c, count: byContMap.get(c) || 0 })),
      bySource: {
        wfoDataset: 'ChecklistBank Dataset 2004 (World Flora Online Plant List)',
        wfoRelease: '2026-12',
        wfoLicense: 'CC0 1.0',
        gbifBackbone: 'GBIF Occurrence & Backbone API v1',
      },
      lastSyncAt: this.syncState.lastSyncAt,
      cacheEntries: this.queryCache.size + this.mapCache.size,
    };

    this.statsCache = { expiresAt: now + CACHE_TTL_MS, data };
    return data;
  }
}
