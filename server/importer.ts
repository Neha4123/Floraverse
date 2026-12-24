import type {
  BotanicalPhoto,
  BotanicalSpecies,
  Continent,
  ImportRunRecord,
} from '../src/types/botanical.ts';
import {
  isDuplicateSpecies,
  isSafeCoordinate,
  isValidHttpsUrl,
  normalizeContinent,
  normalizeLicenseLabel,
  normalizeScientificName,
  sanitizeCsvText,
  slugifySpeciesId,
} from './botanicalUtils.ts';
import type { BotanicalStore } from './botanicalStore.ts';

const WFO_CHECKLIST_API_BASE = (
  process.env.WFO_CHECKLIST_API_BASE || 'https://api.checklistbank.org/dataset/2004'
).replace(/\/+$/, '');
const GBIF_API_BASE = (process.env.GBIF_API_BASE || 'https://api.gbif.org/v1').replace(/\/+$/, '');
const USER_AGENT = 'FloraverseBotanicalAtlas/1.0 (https://floraverse.app; botanical-catalog)';

// Existing optional procedural 3D asset IDs — ONLY attached to verified matching WFO species
const AVAILABLE_3D_MODEL_IDS = new Set<string>([
  'nelumbo-nucifera',
  'meconopsis-betonicifolia',
  'protea-cynaroides',
  'prunus-serrulata',
  'eschscholzia-californica',
  'crocus-sativus',
  'leontopodium-nivale',
  'dendrophylax-lindenii',
  'strelitzia-reginae',
  'telopea-speciosissima',
  'puya-raimondii',
  'nymphaea-caerulea',
]);

// Known Angiosperm class keys in GBIF Backbone Taxonomy:
// 220 = Magnoliopsida (dicots/eudicots), 196 = Liliopsida (monocots)
const GBIF_ANGIOSPERM_CLASSES = [220, 196];
const GBIF_CONTINENTS: Array<{ gbif: string; label: Continent }> = [
  { gbif: 'AFRICA', label: 'Africa' },
  { gbif: 'ASIA', label: 'Asia' },
  { gbif: 'EUROPE', label: 'Europe' },
  { gbif: 'NORTH_AMERICA', label: 'North America' },
  { gbif: 'SOUTH_AMERICA', label: 'South America' },
  { gbif: 'OCEANIA', label: 'Oceania' },
];

async function fetchJson<T>(url: string, timeoutMs = 10_000): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

interface WfoMatchResult {
  wfoId: string;
  scientificName: string;
  authorship: string | null;
  order: string | null;
  family: string;
  genus: string;
  sourceUrl: string;
}

interface ClbSearchResponse {
  result?: Array<{
    id?: string;
    classification?: Array<{ rank?: string; name?: string; id?: string }>;
    usage?: {
      status?: string;
      name?: {
        scientificName?: string;
        authorship?: string;
        rank?: string;
      };
    };
  }>;
}

export async function verifyWithWfo(scientificName: string): Promise<WfoMatchResult | null> {
  const canonical = normalizeScientificName(scientificName);
  if (!canonical || !canonical.includes(' ')) return null;

  const url = `${WFO_CHECKLIST_API_BASE}/nameusage/search?q=${encodeURIComponent(canonical)}&status=accepted&rank=species&limit=5`;
  const data = await fetchJson<ClbSearchResponse>(url, 8_000);
  const hits = data?.result || [];

  for (const hit of hits) {
    const status = (hit.usage?.status || '').toLowerCase();
    const rank = (hit.usage?.name?.rank || '').toLowerCase();
    const cls = hit.classification || [];
    const isAngiosperm = cls.some(
      (c) => c.id === 'wfo-9949999999' || (c.name || '').toLowerCase() === 'angiosperms'
    );
    const hitSci = normalizeScientificName(hit.usage?.name?.scientificName || '');
    if (status !== 'accepted' || rank !== 'species' || !isAngiosperm) continue;
    if (hitSci.toLowerCase() !== canonical.toLowerCase()) continue;

    const wfoId = hit.id || '';
    if (!wfoId.startsWith('wfo-')) continue;
    const family = cls.find((c) => c.rank === 'family')?.name || '';
    const genus = cls.find((c) => c.rank === 'genus')?.name || canonical.split(' ')[0];
    const order = cls.find((c) => c.rank === 'order')?.name || null;
    if (!family) continue;

    return {
      wfoId,
      scientificName: hitSci,
      authorship: hit.usage?.name?.authorship || null,
      order,
      family,
      genus,
      sourceUrl: `https://wfoplantlist.org/taxon/${encodeURIComponent(wfoId)}`,
    };
  }
  return null;
}

interface WikiSummaryResponse {
  title?: string;
  extract?: string;
  description?: string;
  content_urls?: { desktop?: { page?: string } };
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
  type?: string;
}

async function fetchWikipediaEnrichment(scientificName: string): Promise<{
  commonName: string | null;
  description: string | null;
  descriptionSourceUrl: string | null;
  photo: BotanicalPhoto | null;
}> {
  const slug = encodeURIComponent(scientificName.replace(/\s+/g, '_'));
  const data = await fetchJson<WikiSummaryResponse>(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`,
    6_000
  );
  if (!data || data.type === 'disambiguation') {
    return { commonName: null, description: null, descriptionSourceUrl: null, photo: null };
  }

  // Only treat title as common name if it differs meaningfully from the Latin binomial
  const rawTitle = sanitizeCsvText(data.title || '', 90);
  const commonName =
    rawTitle && rawTitle.toLowerCase() !== scientificName.toLowerCase() ? rawTitle : null;

  const extract = sanitizeCsvText(data.extract || '', 720);
  const pageUrl = data.content_urls?.desktop?.page || null;
  const thumbUrl = data.thumbnail?.source || data.originalimage?.source || null;
  const photo: BotanicalPhoto | null =
    thumbUrl && isValidHttpsUrl(thumbUrl) && pageUrl && isValidHttpsUrl(pageUrl)
      ? {
          url: thumbUrl,
          source: 'wikipedia',
          sourceUrl: pageUrl,
          attribution: 'Wikimedia Commons contributors (see Wikipedia file page for exact credit)',
          license: 'CC BY-SA / Public Domain (verify at Wikimedia Commons)',
          licenseUrl: pageUrl,
        }
      : null;

  return {
    commonName,
    description: extract.length >= 25 ? extract : null,
    descriptionSourceUrl: pageUrl && isValidHttpsUrl(pageUrl) ? pageUrl : null,
    photo,
  };
}

interface GbifOccurrence {
  key?: number;
  species?: string;
  speciesKey?: number;
  scientificName?: string;
  family?: string;
  genus?: string;
  country?: string;
  countryCode?: string;
  continent?: string;
  decimalLatitude?: number;
  decimalLongitude?: number;
  license?: string;
  media?: Array<{
    type?: string;
    identifier?: string;
    creator?: string;
    rightsHolder?: string;
    license?: string;
    references?: string;
  }>;
}

interface GbifOccResponse {
  results?: GbifOccurrence[];
}

function extractGbifPhoto(occ: GbifOccurrence): BotanicalPhoto | null {
  const mediaList = occ.media || [];
  for (const m of mediaList) {
    const rawUrl = m.identifier || '';
    if (!isValidHttpsUrl(rawUrl)) continue;
    // Skip very common non-image extensions
    if (/\.(pdf|mp3|wav|mp4|svg|tif|tiff)$/i.test(rawUrl)) continue;
    const creator = sanitizeCsvText(m.creator || m.rightsHolder || 'GBIF contributor', 120);
    const licenseRaw = m.license || occ.license || '';
    const sourceUrl =
      (m.references && isValidHttpsUrl(m.references) ? m.references : null) ||
      (occ.key ? `https://www.gbif.org/occurrence/${occ.key}` : 'https://www.gbif.org');
    return {
      url: rawUrl,
      source: 'gbif',
      sourceUrl,
      attribution: creator,
      license: normalizeLicenseLabel(licenseRaw),
      licenseUrl: isValidHttpsUrl(licenseRaw) ? licenseRaw : undefined,
    };
  }
  return null;
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      out[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(runners);
  return out;
}

export interface ImportOptions {
  targetCount: number;
  continent?: Continent | 'All';
  enrichWikipedia?: boolean;
  includeCurated3DBaseline?: boolean;
  triggeredBy?: string;
  onProgress?: (run: ImportRunRecord) => void;
}

const KNOWN_3D_VERIFIED_NAMES = [
  'Nelumbo nucifera',
  'Meconopsis betonicifolia',
  'Protea cynaroides',
  'Prunus serrulata',
  'Eschscholzia californica',
  'Crocus sativus',
  'Leontopodium nivale',
  'Dendrophylax lindenii',
  'Strelitzia reginae',
  'Telopea speciosissima',
  'Puya raimondii',
  'Nymphaea caerulea',
];

export async function runBotanicalImport(
  store: BotanicalStore,
  options: ImportOptions
): Promise<ImportRunRecord> {
  const startedAt = new Date().toISOString();
  const targetCount = Math.max(1, Math.min(1000, options.targetCount));
  const targetContinent = options.continent || 'All';
  const enrichWikipedia = options.enrichWikipedia !== false;

  const run: ImportRunRecord = {
    id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    startedAt,
    finishedAt: null,
    status: 'running',
    source: 'WFO Plant List 2026-12 + GBIF API v1',
    targetContinent,
    requestedCount: targetCount,
    scanned: 0,
    imported: 0,
    updated: 0,
    skippedDuplicate: 0,
    rejectedUnaccepted: 0,
    errors: [],
    triggeredBy: options.triggeredBy || 'admin',
  };
  store.recordImportRun(run);
  options.onProgress?.({ ...run });

  try {
    const dedup = store.getDedupIndex();
    const collected: BotanicalSpecies[] = [];

    // Helper to convert one GBIF occurrence candidate into a WFO-verified BotanicalSpecies
    const processCandidate = async (
      occ: GbifOccurrence,
      forcedContinent?: Continent
    ): Promise<BotanicalSpecies | null> => {
      const rawName = occ.species || occ.scientificName || '';
      const canonical = normalizeScientificName(rawName);
      if (!canonical || !canonical.includes(' ')) return null;
      if (isDuplicateSpecies({ wfoId: '', gbifTaxonKey: occ.speciesKey ?? null, scientificName: canonical }, dedup)) {
        run.skippedDuplicate += 1;
        return null;
      }

      const continent = forcedContinent || normalizeContinent(occ.continent);
      if (!continent) return null;
      if (!occ.country || !isSafeCoordinate(occ.decimalLatitude, occ.decimalLongitude)) return null;

      // Primary taxonomic verification against World Flora Online Plant List 2026-12
      const wfo = await verifyWithWfo(canonical);
      if (!wfo) {
        run.rejectedUnaccepted += 1;
        return null;
      }

      if (isDuplicateSpecies({ wfoId: wfo.wfoId, gbifTaxonKey: occ.speciesKey ?? null, scientificName: wfo.scientificName }, dedup)) {
        run.skippedDuplicate += 1;
        return null;
      }

      // Immediately reserve dedup keys so parallel workers do not insert the same species twice
      dedup.byWfoId.add(wfo.wfoId.toLowerCase());
      if (typeof occ.speciesKey === 'number') dedup.byGbifKey.add(occ.speciesKey);
      dedup.bySciName.add(wfo.scientificName.toLowerCase());

      let photo = extractGbifPhoto(occ);
      let commonName: string | null = null;
      let description: string | null = null;
      let descriptionSourceUrl: string | null = null;
      const sources = ['WFO Plant List 2026-12', 'GBIF'];

      if (typeof occ.speciesKey === 'number') {
        const vn = await fetchJson<{
          results?: Array<{ language?: string; vernacularName?: string; preferred?: boolean }>;
        }>(`${GBIF_API_BASE}/species/${occ.speciesKey}/vernacularNames?limit=60`, 5_000);
        const engList = (vn?.results || []).filter(
          (v) =>
            (v.language === 'eng' || v.language === 'en') &&
            v.vernacularName &&
            v.vernacularName.trim().length >= 3 &&
            v.vernacularName.trim().length <= 60 &&
            !/^\d+$/.test(v.vernacularName)
        );
        const preferred = engList.find((v) => v.preferred === true);
        const freq = new Map<string, { label: string; count: number }>();
        for (const v of engList) {
          const clean = sanitizeCsvText(v.vernacularName, 60);
          const k = clean.toLowerCase();
          freq.set(k, { label: clean, count: (freq.get(k)?.count || 0) + 1 });
        }
        const ranked = Array.from(freq.values()).sort((a, b) => b.count - a.count);
        const chosen = preferred?.vernacularName?.trim() || ranked[0]?.label || null;
        if (chosen) {
          commonName = chosen.replace(/\b[a-z]/g, (c) => c.toUpperCase());
        }
      }

      if (enrichWikipedia) {
        const wiki = await fetchWikipediaEnrichment(wfo.scientificName);
        if (!commonName && wiki.commonName) commonName = wiki.commonName;
        if (wiki.description) {
          description = wiki.description;
          descriptionSourceUrl = wiki.descriptionSourceUrl;
          sources.push('Wikipedia');
        }
        // Prefer GBIF photo when present (often exact occurrence record with creator), else Wikipedia
        if (!photo && wiki.photo) {
          photo = wiki.photo;
          if (!sources.includes('Wikipedia')) sources.push('Wikipedia');
        }
      }

      const id = slugifySpeciesId(wfo.scientificName);
      const has3D = AVAILABLE_3D_MODEL_IDS.has(id);
      const now = new Date().toISOString();

      return {
        id,
        wfoId: wfo.wfoId,
        gbifTaxonKey: typeof occ.speciesKey === 'number' ? occ.speciesKey : null,
        scientificName: wfo.scientificName,
        authorship: wfo.authorship,
        commonName,
        kingdom: 'Plantae',
        phylum: 'Angiosperms',
        order: wfo.order,
        family: wfo.family,
        genus: wfo.genus,
        taxonomicStatus: 'accepted',
        nativeDistribution: [occ.country],
        country: occ.country,
        countryCode: occ.countryCode || null,
        continent,
        continents: [continent],
        latitude: Number(occ.decimalLatitude!.toFixed(4)),
        longitude: Number(occ.decimalLongitude!.toFixed(4)),
        occurrenceCount: 1,
        description,
        descriptionSourceUrl,
        sourceUrl: wfo.sourceUrl,
        gbifSourceUrl: typeof occ.speciesKey === 'number' ? `https://www.gbif.org/species/${occ.speciesKey}` : null,
        license: 'CC0 1.0 (WFO Plant List 2026-12)',
        photo,
        model3D: has3D
          ? {
              available: true,
              assetType: 'procedural',
              assetId: id,
              license: 'Floraverse Procedural 3D',
              notes: 'Verified procedural WebGL botanical model linked to WFO record.',
              updatedAt: now,
            }
          : {
              available: false,
              assetType: null,
              assetId: null,
            },
        sources,
        importedAt: now,
        updatedAt: now,
      };
    };

    // 1. Optional baseline verification of the 12 species that have matching procedural 3D models
    if (options.includeCurated3DBaseline) {
      await runWithConcurrency(KNOWN_3D_VERIFIED_NAMES, 4, async (name) => {
        run.scanned += 1;
        const match = await fetchJson<{ usageKey?: number }>(
          `${GBIF_API_BASE}/species/match?name=${encodeURIComponent(name)}&rank=SPECIES`
        );
        if (!match?.usageKey) return;
        const occRes = await fetchJson<GbifOccResponse>(
          `${GBIF_API_BASE}/occurrence/search?speciesKey=${match.usageKey}&hasCoordinate=true&occurrenceStatus=PRESENT&mediaType=StillImage&limit=3`
        );
        const occFallback = occRes?.results?.length
          ? occRes
          : await fetchJson<GbifOccResponse>(
              `${GBIF_API_BASE}/occurrence/search?speciesKey=${match.usageKey}&hasCoordinate=true&occurrenceStatus=PRESENT&limit=3`
            );
        const bestOcc = (occFallback?.results || []).find(
          (o) => normalizeContinent(o.continent) && o.country && isSafeCoordinate(o.decimalLatitude, o.decimalLongitude)
        );
        if (!bestOcc) return;
        const sp = await processCandidate({ ...bestOcc, species: name, speciesKey: match.usageKey });
        if (sp) collected.push(sp);
      });
    }

    // 2. Gather real Angiosperm occurrences across target continent(s)
    const targetContList =
      targetContinent === 'All'
        ? GBIF_CONTINENTS
        : GBIF_CONTINENTS.filter((c) => c.label === targetContinent);

    const remainingTotal = Math.max(0, targetCount - collected.length);
    const perContinentGoal = Math.ceil(remainingTotal / Math.max(1, targetContList.length));

    for (const cont of targetContList) {
      if (collected.length >= targetCount) break;
      let contAdded = 0;
      const seenInCont = new Set<string>();
      const candidates: GbifOccurrence[] = [];

      // Query both Magnoliopsida (dicots) and Liliopsida (monocots) with varying offsets
      for (const classKey of GBIF_ANGIOSPERM_CLASSES) {
        const pages = classKey === 220 ? 3 : 1;
        for (let p = 0; p < pages; p += 1) {
          const offset = (Math.floor(Math.random() * 8) * 100) + p * 300;
          const mediaParam = p < 2 ? '&mediaType=StillImage' : '';
          const occUrl = `${GBIF_API_BASE}/occurrence/search?classKey=${classKey}&continent=${cont.gbif}&hasCoordinate=true&occurrenceStatus=PRESENT&basisOfRecord=HUMAN_OBSERVATION${mediaParam}&limit=250&offset=${offset}`;
          const res = await fetchJson<GbifOccResponse>(occUrl, 12_000);
          for (const occ of res?.results || []) {
            const norm = normalizeScientificName(occ.species || '');
            if (!norm || !norm.includes(' ') || seenInCont.has(norm.toLowerCase())) continue;
            if (!occ.country || !isSafeCoordinate(occ.decimalLatitude, occ.decimalLongitude)) continue;
            seenInCont.add(norm.toLowerCase());
            candidates.push(occ);
          }
        }
      }

      // Verify candidate batches concurrently until continent quota reached
      const batchSize = 18;
      for (let i = 0; i < candidates.length && contAdded < perContinentGoal && collected.length < targetCount; i += batchSize) {
        const slice = candidates.slice(i, i + batchSize);
        run.scanned += slice.length;
        const verified = await runWithConcurrency(slice, 6, (occ) =>
          processCandidate(occ, cont.label)
        );
        for (const sp of verified) {
          if (sp && collected.length < targetCount) {
            collected.push(sp);
            contAdded += 1;
          }
        }
        options.onProgress?.({ ...run });
      }
    }

    if (collected.length > 0) {
      const counts = store.upsertBatch(collected);
      run.imported = counts.imported;
      run.updated = counts.updated;
    }

    run.status = 'completed';
    run.finishedAt = new Date().toISOString();
    store.recordImportRun(run);
    options.onProgress?.({ ...run });
    return run;
  } catch (err) {
    run.status = 'failed';
    run.finishedAt = new Date().toISOString();
    run.errors.push(err instanceof Error ? err.message : String(err));
    store.recordImportRun(run);
    options.onProgress?.({ ...run });
    return run;
  }
}
