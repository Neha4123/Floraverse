import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { BotanicalStore } from './server/botanicalStore.ts';
import { runBotanicalImport } from './server/importer.ts';
import { verifyAdminBearerToken, verifyBearerToken } from './server/firebaseAuthVerify.ts';
import {
  buildStorageObjectPath,
  isSupabaseStorageConfigured,
  uploadBufferToSupabaseStorage,
  validateUploadBuffer,
  type UploadKind,
} from './server/supabaseStorage.ts';
import { isAllowedExternalUrl, isSafeCoordinate, normalizeContinent, normalizeLicenseLabel } from './server/botanicalUtils.ts';
import { getWfoReleaseMetadata } from './server/wfoDataset.ts';
import {
  appendServerAuditLog,
  createRateLimiter,
  getAnalyticsSummary,
  getServerAuditLogs,
  getServerSiteSettings,
  recordServerAnalyticsEvent,
  saveServerSiteSettings,
} from './server/securityMiddleware.ts';
import type {
  BotanicalSpecies,
  Continent,
  ImportRunRecord,
  LiveOccurrenceSummary,
  SpeciesQueryParams,
} from './src/types/botanical.ts';

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const IS_PROD = process.env.NODE_ENV === 'production';

const store = new BotanicalStore();
let activeRun: ImportRunRecord | null = null;
let isSyncRunning = false;

function readStringParam(val: unknown, maxLen = 120): string | undefined {
  if (typeof val !== 'string') return undefined;
  const cleaned = val.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : undefined;
}

function readTriFilter(val: unknown): 'all' | 'true' | 'false' {
  if (val === 'true' || val === 'false') return val;
  return 'all';
}

function readSort(val: unknown): SpeciesQueryParams['sort'] {
  if (
    val === 'name_asc' ||
    val === 'name_desc' ||
    val === 'family_asc' ||
    val === 'occurrences_desc' ||
    val === 'recent'
  ) {
    return val;
  }
  return 'occurrences_desc';
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Enforce HTTPS behind reverse proxies in production (skip localhost/loopback)
  if (IS_PROD) {
    app.use((req, res, next) => {
      const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
      const host = String(req.headers.host || '');
      const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
      if (forwardedProto === 'http' && !isLocal && /^[a-z0-9.-]+(:\d+)?$/i.test(host)) {
        res.redirect(301, `https://${host}${req.originalUrl}`);
        return;
      }
      next();
    });
  }

  // Lightweight security headers (compatible with AI Studio preview iframe & Google OAuth popups)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  const adminRateLimit = createRateLimiter({ name: 'admin', windowMs: 60_000, max: 60 });
  const analyticsRateLimit = createRateLimiter({ name: 'analytics', windowMs: 60_000, max: 120 });
  const uploadRateLimit = createRateLimiter({ name: 'uploads', windowMs: 60_000, max: 20 });

  // Public safe website settings (no secrets)
  app.get('/api/settings/public', (_req, res) => {
    const s = getServerSiteSettings();
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({
      siteName: s.siteName,
      requireEmailVerification: s.requireEmailVerification,
      allowUser3DUploads: s.allowUser3DUploads,
      maxPhotoSizeMB: s.maxPhotoSizeMB,
      maxModelSizeMB: s.maxModelSizeMB,
      announcement: s.announcement,
    });
  });

  // Rate-limited anonymized real analytics event collector (zero PII stored)
  app.post('/api/analytics/event', analyticsRateLimit, (req, res) => {
    const saved = recordServerAnalyticsEvent(
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {}
    );
    if (!saved) {
      res.status(400).json({ error: 'Invalid analytics event payload.' });
      return;
    }
    res.status(202).json({ ok: true });
  });

  // Public health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      indexedSpecies: store.getAll().length,
      syncRunning: isSyncRunning,
      storageProvider: isSupabaseStorageConfigured() ? 'supabase' : 'firebase',
    });
  });

  // Public database statistics
  app.get('/api/stats', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.json(store.getStats());
    } catch (err) {
      console.error('[API /stats]', err);
      res.status(500).json({ error: 'Unable to compute botanical statistics.' });
    }
  });

  // Public cached facets (continents, countries, plant families)
  app.get('/api/species/facets', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json(store.getFacets());
    } catch (err) {
      console.error('[API /species/facets]', err);
      res.status(500).json({ error: 'Unable to load catalog facets.' });
    }
  });

  // Public lightweight geo distribution endpoint for the interactive World Atlas
  app.get('/api/species/map', (req, res) => {
    try {
      const limitNum = Number.parseInt(String(req.query.limit ?? '1500'), 10);
      const safeLimit = Number.isFinite(limitNum) ? Math.max(1, Math.min(2000, limitNum)) : 1500;
      const points = store.getMapPoints(
        {
          q: readStringParam(req.query.q),
          country: readStringParam(req.query.country, 80),
          continent: readStringParam(req.query.continent, 40),
          family: readStringParam(req.query.family, 80),
          hasPhoto: readTriFilter(req.query.hasPhoto),
          has3D: readTriFilter(req.query.has3D),
        },
        safeLimit
      );
      res.setHeader('Cache-Control', 'public, max-age=45');
      res.json({
        total: points.length,
        points,
      });
    } catch (err) {
      console.error('[API /species/map]', err);
      res.status(500).json({ error: 'Unable to load geographic occurrence data.' });
    }
  });

  // Public paginated & indexed botanical species search
  app.get('/api/species', (req, res) => {
    try {
      const includeFacets = req.query.includeFacets === 'true';
      const result = store.querySpecies(
        {
          q: readStringParam(req.query.q),
          country: readStringParam(req.query.country, 80),
          continent: readStringParam(req.query.continent, 40),
          family: readStringParam(req.query.family, 80),
          genus: readStringParam(req.query.genus, 80),
          hasPhoto: readTriFilter(req.query.hasPhoto),
          has3D: readTriFilter(req.query.has3D),
          sort: readSort(req.query.sort),
          page: Number.parseInt(String(req.query.page ?? '1'), 10),
          pageSize: Number.parseInt(String(req.query.pageSize ?? '24'), 10),
        },
        includeFacets
      );
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.json(result);
    } catch (err) {
      console.error('[API /species]', err);
      res.status(500).json({ error: 'Unable to query botanical records.' });
    }
  });

  // Public species detail endpoint with related taxa
  app.get('/api/species/:id', (req, res) => {
    const id = readStringParam(req.params.id, 120);
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid species identifier.' });
      return;
    }
    const item = store.getById(id);
    if (!item) {
      res.status(404).json({ error: 'Species record not found.' });
      return;
    }
    const related = store.getRelated(item, 3);
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json({ item, related });
  });

  // Public downloadable World Flora Online Zenodo release metadata (no API key required)
  app.get('/api/sources/wfo', async (_req, res) => {
    try {
      const release = await getWfoReleaseMetadata();
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.json(release);
    } catch (err) {
      console.error('[API /sources/wfo]', err);
      res.status(502).json({ error: 'Unable to fetch World Flora Online release metadata.' });
    }
  });

  // Cached public read-only GBIF occurrence lookup (no API key required)
  const occCache = new Map<number, { expiresAt: number; data: LiveOccurrenceSummary }>();
  app.get('/api/species/:id/occurrences', async (req, res) => {
    const id = readStringParam(req.params.id, 120);
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid species identifier.' });
      return;
    }
    const item = store.getById(id);
    if (!item || typeof item.gbifTaxonKey !== 'number') {
      res.status(404).json({ error: 'GBIF taxon key not available for this species.' });
      return;
    }
    const taxonKey = item.gbifTaxonKey;
    const now = Date.now();
    const cached = occCache.get(taxonKey);
    if (cached && cached.expiresAt > now) {
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({ ...cached.data, cached: true });
      return;
    }

    try {
      const gbifBase = 'https://api.gbif.org/v1';
      const url = `${gbifBase}/occurrence/search?taxonKey=${taxonKey}&hasCoordinate=true&occurrenceStatus=PRESENT&facet=country&facetLimit=12&limit=8`;
      const upstream = await fetch(url, {
        headers: {
          'User-Agent': 'FloraverseBotanicalAtlas/1.0 (open-data botanical atlas)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(9_000),
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `GBIF API returned HTTP ${upstream.status}.` });
        return;
      }
      const data = (await upstream.json()) as {
        count?: number;
        results?: Array<{
          key?: number;
          country?: string;
          continent?: string;
          eventDate?: string;
          decimalLatitude?: number;
          decimalLongitude?: number;
          basisOfRecord?: string;
          license?: string;
        }>;
        facets?: Array<{
          field?: string;
          counts?: Array<{ name?: string; count?: number }>;
        }>;
      };

      const countryFacet = data.facets?.find((f) => f.field === 'COUNTRY')?.counts || [];
      const countries = countryFacet
        .filter((c) => Boolean(c.name) && typeof c.count === 'number')
        .map((c) => ({ value: String(c.name), count: Number(c.count) }));

      const recentSamples = (data.results || [])
        .filter(
          (o) =>
            typeof o.key === 'number' &&
            Boolean(o.country) &&
            isSafeCoordinate(o.decimalLatitude, o.decimalLongitude)
        )
        .map((o) => ({
          key: Number(o.key),
          country: String(o.country),
          continent: normalizeContinent(o.continent),
          eventDate: o.eventDate ? String(o.eventDate).slice(0, 10) : null,
          latitude: Number(o.decimalLatitude!.toFixed(4)),
          longitude: Number(o.decimalLongitude!.toFixed(4)),
          basisOfRecord: o.basisOfRecord ? String(o.basisOfRecord) : null,
          license: normalizeLicenseLabel(o.license),
          sourceUrl: `https://www.gbif.org/occurrence/${o.key}`,
        }));

      const summary: LiveOccurrenceSummary = {
        taxonKey,
        totalOccurrences: Number(data.count || 0),
        countries,
        recentSamples,
        sourceUrl: `https://www.gbif.org/species/${taxonKey}`,
        cached: false,
      };
      if (occCache.size > 300) {
        const firstKey = occCache.keys().next().value;
        if (firstKey !== undefined) occCache.delete(firstKey);
      }
      occCache.set(taxonKey, { expiresAt: now + 300_000, data: summary });
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(summary);
    } catch {
      res.status(502).json({ error: 'Unable to reach public GBIF API right now.' });
    }
  });

  // Admin sync status (public safe metrics; zero API keys needed for WFO/GBIF)
  app.get('/api/admin/sync/status', (_req, res) => {
    const history = store.getSyncHistory();
    res.json({
      running: isSyncRunning,
      currentRun: activeRun,
      recentRuns: history.recentRuns,
      lastSyncAt: history.lastSyncAt,
      stats: store.getStats(),
      sourceConfig: {
        authRequired: false,
        wfoChecklistApi: 'https://api.checklistbank.org/dataset/2004',
        wfoDatasetKey: '2004 (WFO Plant List 2026-12)',
        wfoZenodoDoiUrl: 'https://doi.org/10.5281/zenodo.25488478',
        gbifApiBase: 'https://api.gbif.org/v1',
        dataLicense: 'CC0 1.0 (WFO) · Per-record CC licenses (GBIF)',
      },
    });
  });

  // Protected admin import endpoint (requires verified Firebase Admin ID token)
  app.post('/api/admin/import', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Verified administrator sign-in is required to run live imports.' });
      return;
    }
    if (isSyncRunning) {
      res.status(409).json({ error: 'A botanical import job is already running.', currentRun: activeRun });
      return;
    }

    const rawCount = Number.parseInt(String(req.body?.count ?? '24'), 10);
    const targetCount = Number.isFinite(rawCount) ? Math.max(1, Math.min(200, rawCount)) : 24;
    const rawContinent = readStringParam(req.body?.continent, 40);
    const continent: Continent | 'All' =
      rawContinent && rawContinent !== 'All' ? normalizeContinent(rawContinent) || 'All' : 'All';
    const enrichWikipedia = req.body?.enrichWikipedia !== false;

    isSyncRunning = true;
    activeRun = null;

    // Launch import asynchronously so long syncs never hit HTTP timeout
    void runBotanicalImport(store, {
      targetCount,
      continent,
      enrichWikipedia,
      triggeredBy: admin.email,
      onProgress: (progress) => {
        activeRun = progress;
      },
    })
      .catch((err) => {
        console.error('[API /admin/import]', err);
      })
      .finally(() => {
        isSyncRunning = false;
      });

    appendServerAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: 'botanical_import_started',
      targetType: 'database',
      targetId: continent,
      summary: `Started WFO + GBIF import for up to ${targetCount} species (${continent}).`,
      severity: 'info',
    });

    res.status(202).json({
      accepted: true,
      message: `Started live WFO + GBIF import for up to ${targetCount} accepted Angiosperm species (${continent}).`,
    });
  });

  // Protected admin flower CRUD routes
  app.post('/api/admin/species', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Administrator privileges required.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const scientificName = readStringParam(body.scientificName, 120);
    const family = readStringParam(body.family, 80);
    const country = readStringParam(body.country, 80);
    const continent = normalizeContinent(String(body.continent || ''));
    if (!scientificName || !family || !country || !continent) {
      res.status(400).json({ error: 'Scientific name, family, country, and valid continent are required.' });
      return;
    }
    const slug = scientificName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
    const photoUrl = readStringParam(body.photoUrl, 1000);
    const modelUrl = readStringParam(body.modelUrl, 1000);
    const latNum = Number(body.latitude);
    const lngNum = Number(body.longitude);

    const record: Omit<BotanicalSpecies, 'importedAt' | 'updatedAt'> = {
      id: slug,
      wfoId: readStringParam(body.wfoId, 40) || `custom-${slug.slice(0, 24)}`,
      gbifTaxonKey: typeof body.gbifTaxonKey === 'number' ? body.gbifTaxonKey : null,
      scientificName,
      authorship: readStringParam(body.authorship, 80) || null,
      commonName: readStringParam(body.commonName, 100) || null,
      kingdom: 'Plantae',
      phylum: readStringParam(body.phylum, 60) || 'Angiosperms',
      order: readStringParam(body.order, 60) || null,
      family,
      genus: readStringParam(body.genus, 60) || scientificName.split(' ')[0] || family,
      taxonomicStatus: 'accepted',
      nativeDistribution: Array.isArray(body.nativeDistribution)
        ? body.nativeDistribution.map((x) => String(x).trim().slice(0, 80)).filter(Boolean).slice(0, 25)
        : [country],
      country,
      countryCode: readStringParam(body.countryCode, 4)?.toUpperCase() || null,
      continent,
      continents: [continent],
      latitude: isSafeCoordinate(latNum, lngNum) ? latNum : null,
      longitude: isSafeCoordinate(latNum, lngNum) ? lngNum : null,
      occurrenceCount: Math.max(0, Number.parseInt(String(body.occurrenceCount || '0'), 10) || 0),
      description: readStringParam(body.description, 2000) || null,
      descriptionSourceUrl: null,
      sourceUrl:
        readStringParam(body.sourceUrl, 500) && isAllowedExternalUrl(String(body.sourceUrl))
          ? String(body.sourceUrl)
          : 'https://www.worldfloraonline.org',
      gbifSourceUrl: null,
      license: readStringParam(body.license, 120) || 'Curated by Floraverse Admin',
      photo:
        photoUrl && isAllowedExternalUrl(photoUrl)
          ? {
              url: photoUrl,
              source: 'curated',
              sourceUrl: photoUrl,
              attribution: readStringParam(body.photoAttribution, 120) || admin.email,
              license: readStringParam(body.photoLicense, 80) || 'Curated Archive',
            }
          : null,
      model3D:
        modelUrl && isAllowedExternalUrl(modelUrl)
          ? {
              available: true,
              assetType: modelUrl.toLowerCase().endsWith('.gltf') ? 'gltf' : 'glb',
              assetId: slug,
              modelUrl,
              license: 'Uploaded GLB/GLTF',
              updatedAt: new Date().toISOString(),
            }
          : { available: false, assetType: null, assetId: null },
      sources: ['Floraverse Admin Curation'],
    };

    const result = store.createSpecies(record);
    if (!result.item) {
      res.status(409).json({ error: result.error || 'Could not create species.' });
      return;
    }
    appendServerAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: 'flower_created',
      targetType: 'species',
      targetId: result.item.id,
      summary: `Added species record ${result.item.scientificName} (${result.item.country}).`,
      severity: 'info',
    });
    res.status(201).json({ item: result.item, stats: store.getStats() });
  });

  app.patch('/api/admin/species/:id', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Administrator privileges required.' });
      return;
    }
    const id = readStringParam(req.params.id, 120);
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid species identifier.' });
      return;
    }
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const patch: Partial<BotanicalSpecies> = {};
    if (typeof body.commonName === 'string') patch.commonName = body.commonName.trim().slice(0, 100) || null;
    if (typeof body.scientificName === 'string' && body.scientificName.trim().length >= 2) {
      patch.scientificName = body.scientificName.trim().slice(0, 120);
    }
    if (typeof body.family === 'string' && body.family.trim().length >= 2) {
      patch.family = body.family.trim().slice(0, 80);
    }
    if (typeof body.genus === 'string' && body.genus.trim().length >= 1) {
      patch.genus = body.genus.trim().slice(0, 80);
    }
    if (typeof body.order === 'string') patch.order = body.order.trim().slice(0, 60) || null;
    if (typeof body.country === 'string' && body.country.trim().length >= 2) {
      patch.country = body.country.trim().slice(0, 80);
    }
    if (typeof body.continent === 'string') {
      const c = normalizeContinent(body.continent);
      if (c) patch.continent = c;
    }
    if (typeof body.description === 'string') patch.description = body.description.trim().slice(0, 2000) || null;
    if (typeof body.license === 'string' && body.license.trim()) {
      patch.license = body.license.trim().slice(0, 120);
    }
    if (Array.isArray(body.nativeDistribution)) {
      patch.nativeDistribution = body.nativeDistribution
        .map((x) => String(x).trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 25);
    }
    if (body.photoUrl === null || body.photoUrl === '') {
      patch.photo = null;
    } else if (typeof body.photoUrl === 'string' && isAllowedExternalUrl(body.photoUrl.trim())) {
      const url = body.photoUrl.trim();
      patch.photo = {
        url,
        source: 'curated',
        sourceUrl: url,
        attribution: readStringParam(body.photoAttribution, 120) || admin.email,
        license: readStringParam(body.photoLicense, 80) || 'Curated Archive',
      };
    }
    if (body.modelUrl === null || body.modelUrl === '') {
      patch.model3D = { available: false, assetType: null, assetId: null, modelUrl: null };
    } else if (typeof body.modelUrl === 'string' && isAllowedExternalUrl(body.modelUrl.trim())) {
      const url = body.modelUrl.trim();
      patch.model3D = {
        available: true,
        assetType: url.toLowerCase().endsWith('.gltf') ? 'gltf' : 'glb',
        assetId: id,
        modelUrl: url,
        license: 'Admin uploaded 3D model',
        updatedAt: new Date().toISOString(),
      };
    }

    const updated = store.updateSpecies(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Species record not found.' });
      return;
    }
    appendServerAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: 'flower_updated',
      targetType: 'species',
      targetId: updated.id,
      summary: `Updated species record ${updated.scientificName}.`,
      severity: 'info',
    });
    res.json({ item: updated, stats: store.getStats() });
  });

  app.delete('/api/admin/species/:id', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Administrator privileges required.' });
      return;
    }
    const id = readStringParam(req.params.id, 120);
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid species identifier.' });
      return;
    }
    const removed = store.deleteSpecies(id);
    if (!removed) {
      res.status(404).json({ error: 'Species record not found.' });
      return;
    }
    appendServerAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: 'flower_deleted',
      targetType: 'species',
      targetId: removed.id,
      summary: `Deleted species record ${removed.scientificName} (${removed.wfoId}).`,
      severity: 'warning',
    });
    res.json({ ok: true, deletedId: removed.id, stats: store.getStats() });
  });

  // Protected admin data quality audit (duplicates, missing photos & descriptions)
  app.get('/api/admin/species/audit', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Administrator privileges required.' });
      return;
    }
    res.json(store.getMissingMediaSummary());
  });

  // Protected admin analytics summary (real collected events only)
  app.get('/api/admin/analytics/summary', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Administrator privileges required.' });
      return;
    }
    res.json(getAnalyticsSummary());
  });

  // Protected admin audit logs
  app.get('/api/admin/audit-logs', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Administrator privileges required.' });
      return;
    }
    const lim = Number.parseInt(String(req.query.limit ?? '100'), 10);
    res.json({ items: getServerAuditLogs(Number.isFinite(lim) ? lim : 100) });
  });

  // Protected admin website settings
  app.get('/api/admin/settings', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Administrator privileges required.' });
      return;
    }
    res.json(getServerSiteSettings());
  });

  app.patch('/api/admin/settings', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Administrator privileges required.' });
      return;
    }
    const saved = saveServerSiteSettings(
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {},
      admin.email
    );
    appendServerAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: 'settings_updated',
      targetType: 'settings',
      targetId: 'global',
      summary: 'Updated website settings, moderation options, and upload limits.',
      severity: 'info',
    });
    res.json(saved);
  });

  // Protected admin optional 3D model management
  app.patch('/api/admin/species/:id/model', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Verified administrator sign-in is required to update 3D model records.' });
      return;
    }

    const id = readStringParam(req.params.id, 120);
    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'Invalid species identifier.' });
      return;
    }

    const available = Boolean(req.body?.available);
    const assetTypeRaw = req.body?.assetType;
    const assetType =
      assetTypeRaw === 'procedural' || assetTypeRaw === 'glb' || assetTypeRaw === 'gltf'
        ? assetTypeRaw
        : null;
    const assetId = readStringParam(req.body?.assetId, 120) ?? null;
    const rawModelUrl = readStringParam(req.body?.modelUrl, 500) ?? null;
    if (rawModelUrl && !isAllowedExternalUrl(rawModelUrl)) {
      res.status(400).json({ error: '3D model URL must use a valid https:// address.' });
      return;
    }
    const modelUrl = rawModelUrl;
    const license = readStringParam(req.body?.license, 120) ?? null;
    const notes = readStringParam(req.body?.notes, 300) ?? null;

    const updated = store.updateModel3D(id, {
      available,
      assetType: available ? assetType || 'procedural' : null,
      assetId: available ? assetId : null,
      modelUrl: available ? modelUrl : null,
      license: available ? license : null,
      notes,
    });

    if (!updated) {
      res.status(404).json({ error: 'Species record not found.' });
      return;
    }

    appendServerAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: available ? 'model_3d_linked' : 'model_3d_unlinked',
      targetType: 'species',
      targetId: id,
      summary: `${available ? 'Linked' : 'Removed'} optional 3D model for ${updated.scientificName}.`,
      severity: 'info',
    });

    res.json({ item: updated, stats: store.getStats() });
  });

  // Protected admin cache clear
  app.delete('/api/admin/cache', adminRateLimit, async (req, res) => {
    const admin = await verifyAdminBearerToken(req.headers.authorization);
    if (!admin) {
      res.status(401).json({ error: 'Verified administrator sign-in is required to clear cache.' });
      return;
    }
    store.clearCache();
    appendServerAuditLog({
      actorUid: admin.uid,
      actorEmail: admin.email,
      action: 'cache_cleared',
      targetType: 'system',
      targetId: 'query_cache',
      summary: 'Cleared server botanical query and map caches.',
      severity: 'info',
    });
    res.json({ ok: true, clearedAt: new Date().toISOString() });
  });

  // Safe public upload backend capability indicator (exposes no secrets or URLs)
  app.get('/api/uploads/status', (_req, res) => {
    const configured = isSupabaseStorageConfigured();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      provider: configured ? 'supabase' : 'firebase',
      configured,
    });
  });

  // Shared authenticated server-side Supabase Storage upload handler
  function createUploadHandler(kind: UploadKind) {
    const rawLimit = kind === 'photo' ? '20mb' : '50mb';
    const acceptedTypes =
      kind === 'photo'
        ? ['image/jpeg', 'image/png', 'image/webp']
        : ['application/octet-stream', 'model/gltf-binary', 'model/gltf+json', 'application/json'];

    return [
      uploadRateLimit,
      async (req: express.Request, res: express.Response, next: express.NextFunction) => {
        if (!isSupabaseStorageConfigured()) {
          res.status(503).json({
            error: 'Supabase Storage is not configured yet.',
            code: 'storage_not_configured',
          });
          return;
        }

        const claims = await verifyBearerToken(req.headers.authorization);
        if (!claims) {
          res.status(401).json({ error: 'Please sign in before uploading files.' });
          return;
        }

        const scope = req.query.scope === 'catalog' ? 'catalog' : 'submission';
        const settings = getServerSiteSettings();

        if ((settings.requireEmailVerification || scope === 'catalog') && !claims.emailVerified) {
          res.status(403).json({ error: 'Please verify your email address before uploading files.' });
          return;
        }
        if (scope === 'catalog' && !claims.isAdmin) {
          res.status(403).json({ error: 'Administrator privileges are required for catalog uploads.' });
          return;
        }
        if (kind === 'model' && scope !== 'catalog' && !settings.allowUser3DUploads) {
          res.status(403).json({ error: 'Community 3D model uploads are currently disabled.' });
          return;
        }

        res.locals.uploadClaims = claims;
        res.locals.uploadScope = scope;
        res.locals.uploadSettings = settings;
        next();
      },
      express.raw({ type: acceptedTypes, limit: rawLimit }),
      async (req: express.Request, res: express.Response) => {
        const claims = res.locals.uploadClaims as { uid: string; email: string; isAdmin: boolean };
        const scope = res.locals.uploadScope as 'submission' | 'catalog';
        const settings = res.locals.uploadSettings as ReturnType<typeof getServerSiteSettings>;

        const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        const maxMb = kind === 'photo'
          ? Math.max(1, Math.min(20, Number(settings.maxPhotoSizeMB) || 5))
          : Math.max(1, Math.min(50, Number(settings.maxModelSizeMB) || 25));

        const rawFilename =
          typeof req.headers['x-file-name'] === 'string'
            ? req.headers['x-file-name']
            : undefined;
        const declaredContentType =
          typeof req.headers['content-type'] === 'string'
            ? req.headers['content-type']
            : undefined;

        const validated = validateUploadBuffer({
          kind,
          buffer,
          rawFilename,
          declaredContentType,
          maxBytes: maxMb * 1024 * 1024,
        });

        if (!validated.ok) {
          res.status(validated.status).json({ error: validated.error });
          return;
        }

        const speciesIdParam = readStringParam(req.query.speciesId, 64);
        const ownerOrSpeciesId =
          scope === 'catalog' && speciesIdParam ? speciesIdParam : claims.uid;
        const objectPath = buildStorageObjectPath({
          kind,
          scope,
          ownerOrSpeciesId,
          safeFilename: validated.value.safeFilename,
        });

        try {
          const url = await uploadBufferToSupabaseStorage({
            buffer,
            objectPath,
            contentType: validated.value.contentType,
          });

          if (scope === 'catalog') {
            appendServerAuditLog({
              actorUid: claims.uid,
              actorEmail: claims.email,
              action: kind === 'photo' ? 'catalog_photo_uploaded' : 'catalog_model_uploaded',
              targetType: 'storage',
              targetId: objectPath,
              summary: `Uploaded ${kind} asset to Supabase Storage for ${ownerOrSpeciesId}.`,
              severity: 'info',
            });
          }

          res.status(201).json({
            url,
            path: objectPath,
            provider: 'supabase',
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Upload failed.';
          console.error('[API /uploads]', kind, msg);
          res.status(502).json({ error: msg });
        }
      },
    ];
  }

  app.post('/api/uploads/photo', ...createUploadHandler('photo'));
  app.post('/api/uploads/model', ...createUploadHandler('model'));

  // Return proper JSON 404 for unknown API endpoints before SPA fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // SEO crawl directives and dynamic XML sitemap covering all public routes and species
  function getPublicBaseUrl(req: express.Request): string {
    const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (envUrl && isAllowedExternalUrl(envUrl)) {
      return envUrl;
    }
    const host = String(req.headers.host || 'localhost:3000');
    const safeHost = /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? host : 'localhost:3000';
    const proto = safeHost.startsWith('localhost') || safeHost.startsWith('127.0.0.1') ? 'http' : 'https';
    return `${proto}://${safeHost}`;
  }

  function escapeXml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  app.get('/robots.txt', (req, res) => {
    const base = getPublicBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /profile',
        'Disallow: /login',
        'Disallow: /api/',
        `Sitemap: ${base}/sitemap.xml`,
        '',
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const base = getPublicBaseUrl(req);
    const staticPaths = ['/', '/encyclopedia', '/atlas', '/submit', '/privacy', '/terms', '/contact'];
    const speciesPaths = store.getAll().map((s) => `/species/${encodeURIComponent(s.id)}`);
    const allPaths = [...staticPaths, ...speciesPaths];
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...allPaths.map((p) => `  <url><loc>${escapeXml(base + p)}</loc></url>`),
      '</urlset>',
      '',
    ].join('\n');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(xml);
  });

  // Serve Vite dev middlewares in development or built dist/ in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('./dist');
    if (fs.existsSync(distDir)) {
      app.use(
        '/assets',
        express.static(path.join(distDir, 'assets'), {
          maxAge: '1y',
          immutable: true,
        })
      );
      app.use(
        express.static(distDir, {
          index: false,
          maxAge: '1h',
        })
      );
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      console.error('[Floraverse] WARNING: dist/ directory not found. Run "npm run build" before starting in production.');
    }
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    const initialCount = store.getAll().length;
    console.log(
      `[Floraverse] Server ready on http://0.0.0.0:${PORT} (${initialCount} indexed WFO species, mode=${IS_PROD ? 'production' : 'development'})`
    );

    // Keyless initial bootstrap: if the botanical database is ever empty,
    // import 500 verified flowering plant species directly from public WFO + GBIF
    // without requiring any API keys or administrator credentials.
    if (initialCount === 0 && !isSyncRunning) {
      isSyncRunning = true;
      activeRun = null;
      console.log('[Floraverse] Database empty — starting automatic public WFO + GBIF bootstrap (500 species)...');
      void runBotanicalImport(store, {
        targetCount: 500,
        continent: 'All',
        enrichWikipedia: true,
        includeCurated3DBaseline: true,
        triggeredBy: 'auto-bootstrap-public',
        onProgress: (progress) => {
          activeRun = progress;
        },
      })
        .then((run) => {
          console.log(`[Floraverse] Initial public bootstrap finished: ${run.imported} imported (${run.status}).`);
        })
        .catch((err) => {
          console.error('[Floraverse] Initial public bootstrap failed:', err);
        })
        .finally(() => {
          isSyncRunning = false;
        });
    }
  });

  const shutdown = (signal: string) => {
    console.log(`[Floraverse] Received ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

createServer().catch((err) => {
  console.error('[Floraverse] Failed to start server:', err);
  process.exit(1);
});
