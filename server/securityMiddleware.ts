import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

// ----- Zero-dependency sliding-window rate limiter -----
interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  name: string;
}) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const ip =
      String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown')
        .split(',')[0]
        .trim();
    const key = `${options.name}:${ip}`;
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      if (buckets.size > 2000) {
        for (const [k, v] of buckets.entries()) {
          if (v.resetAt <= now) buckets.delete(k);
        }
      }
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }
    next();
  };
}

// ----- Safe atomic JSON helper -----
function ensureDir(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  ensureDir(filePath);
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
  fs.renameSync(tmp, filePath);
}

// ----- Server-side Audit Log Store -----
export interface ServerAuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  severity: 'info' | 'warning' | 'security';
  createdAt: string;
}

const AUDIT_PATH = path.resolve('./data/audit-logs.json');

export function appendServerAuditLog(
  entry: Omit<ServerAuditLog, 'id' | 'createdAt'>
): ServerAuditLog {
  const logs = readJsonFile<ServerAuditLog[]>(AUDIT_PATH, []);
  const record: ServerAuditLog = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    actorUid: String(entry.actorUid || 'system').slice(0, 128),
    actorEmail: String(entry.actorEmail || 'system').slice(0, 160),
    action: String(entry.action || 'admin_action').slice(0, 80),
    targetType: String(entry.targetType || 'system').slice(0, 40),
    targetId: String(entry.targetId || 'global').slice(0, 160),
    summary: String(entry.summary || '').slice(0, 500),
    severity:
      entry.severity === 'warning' || entry.severity === 'security' ? entry.severity : 'info',
    createdAt: new Date().toISOString(),
  };
  const next = [record, ...logs].slice(0, 500);
  writeJsonAtomic(AUDIT_PATH, next);
  return record;
}

export function getServerAuditLogs(limitCount = 100): ServerAuditLog[] {
  const logs = readJsonFile<ServerAuditLog[]>(AUDIT_PATH, []);
  return logs.slice(0, Math.max(1, Math.min(500, limitCount)));
}

// ----- Real Product Analytics Store (zero fabricated data) -----
export type AnalyticsEventType =
  | 'flower_view'
  | 'search'
  | 'viewer_2d'
  | 'viewer_3d'
  | 'favorite'
  | 'login'
  | 'login_failed'
  | 'registration';

const ALLOWED_EVENT_TYPES = new Set<AnalyticsEventType>([
  'flower_view',
  'search',
  'viewer_2d',
  'viewer_3d',
  'favorite',
  'login',
  'login_failed',
  'registration',
]);

export interface StoredAnalyticsEvent {
  type: AnalyticsEventType;
  label?: string;
  country?: string;
  continent?: string;
  createdAt: string;
}

const ANALYTICS_PATH = path.resolve('./data/analytics.json');

export function sanitizeAnalyticsPayload(raw: Record<string, unknown>): StoredAnalyticsEvent | null {
  const type = String(raw?.eventType || '') as AnalyticsEventType;
  if (!ALLOWED_EVENT_TYPES.has(type)) return null;

  const clean = (val: unknown, maxLen: number): string | undefined => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
    return trimmed.length > 0 ? trimmed : undefined;
  };

  return {
    type,
    label: clean(raw?.label, 120),
    country: clean(raw?.country, 80),
    continent: clean(raw?.continent, 40),
    createdAt: new Date().toISOString(),
  };
}

export function recordServerAnalyticsEvent(raw: Record<string, unknown>): StoredAnalyticsEvent | null {
  const sanitized = sanitizeAnalyticsPayload(raw);
  if (!sanitized) return null;
  const events = readJsonFile<StoredAnalyticsEvent[]>(ANALYTICS_PATH, []);
  const next = [sanitized, ...events].slice(0, 5000);
  writeJsonAtomic(ANALYTICS_PATH, next);
  return sanitized;
}

export interface AnalyticsSummary {
  totalEvents: number;
  countsByType: Record<AnalyticsEventType, number>;
  topViewedFlowers: Array<{ label: string; count: number }>;
  topSearches: Array<{ label: string; count: number }>;
  topCountries: Array<{ label: string; count: number }>;
  topContinents: Array<{ label: string; count: number }>;
  viewer2DCount: number;
  viewer3DCount: number;
  failedLoginsLast24h: number;
  recentFailedLogins: Array<{ label: string; createdAt: string }>;
  lastEventAt: string | null;
}

export function getAnalyticsSummary(): AnalyticsSummary {
  const events = readJsonFile<StoredAnalyticsEvent[]>(ANALYTICS_PATH, []);
  const countsByType: Record<AnalyticsEventType, number> = {
    flower_view: 0,
    search: 0,
    viewer_2d: 0,
    viewer_3d: 0,
    favorite: 0,
    login: 0,
    login_failed: 0,
    registration: 0,
  };

  const viewMap = new Map<string, number>();
  const searchMap = new Map<string, number>();
  const countryMap = new Map<string, number>();
  const continentMap = new Map<string, number>();
  const cutoff24h = Date.now() - 24 * 3_600_000;
  let failedLoginsLast24h = 0;
  const recentFailedLogins: Array<{ label: string; createdAt: string }> = [];

  for (const ev of events) {
    countsByType[ev.type] = (countsByType[ev.type] || 0) + 1;
    if (ev.type === 'flower_view' && ev.label) {
      viewMap.set(ev.label, (viewMap.get(ev.label) || 0) + 1);
    }
    if (ev.type === 'search' && ev.label) {
      const term = ev.label.toLowerCase();
      searchMap.set(term, (searchMap.get(term) || 0) + 1);
    }
    if (ev.country) {
      countryMap.set(ev.country, (countryMap.get(ev.country) || 0) + 1);
    }
    if (ev.continent) {
      continentMap.set(ev.continent, (continentMap.get(ev.continent) || 0) + 1);
    }
    if (ev.type === 'login_failed') {
      const ts = Date.parse(ev.createdAt);
      if (Number.isFinite(ts) && ts >= cutoff24h) failedLoginsLast24h += 1;
      if (recentFailedLogins.length < 15) {
        recentFailedLogins.push({
          label: ev.label || 'Authentication failure',
          createdAt: ev.createdAt,
        });
      }
    }
  }

  const topFromMap = (m: Map<string, number>, max = 10) =>
    Array.from(m.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, max);

  return {
    totalEvents: events.length,
    countsByType,
    topViewedFlowers: topFromMap(viewMap),
    topSearches: topFromMap(searchMap),
    topCountries: topFromMap(countryMap),
    topContinents: topFromMap(continentMap),
    viewer2DCount: countsByType.viewer_2d,
    viewer3DCount: countsByType.viewer_3d,
    failedLoginsLast24h,
    recentFailedLogins,
    lastEventAt: events[0]?.createdAt || null,
  };
}

// ----- Website Settings Store -----
export interface ServerSiteSettings {
  siteName: string;
  requireEmailVerification: boolean;
  autoApproveSubmissions: boolean;
  allowUser3DUploads: boolean;
  maxPhotoSizeMB: number;
  maxModelSizeMB: number;
  announcement: string;
  defaultImportBatchSize: number;
  categories: string[];
  flowerTypes: string[];
  updatedAt: string;
  updatedBy: string;
}

const SETTINGS_PATH = path.resolve('./data/settings.json');

const DEFAULT_SETTINGS: ServerSiteSettings = {
  siteName: 'Floraverse',
  requireEmailVerification: true,
  autoApproveSubmissions: false,
  allowUser3DUploads: true,
  maxPhotoSizeMB: 5,
  maxModelSizeMB: 25,
  announcement: '',
  defaultImportBatchSize: 25,
  categories: ['Tropical', 'Subtropical', 'Temperate', 'Mediterranean', 'Alpine', 'Arid'],
  flowerTypes: ['Tree Blossom', 'Shrub', 'Aquatic', 'Perennial', 'Wildflower', 'Bulb', 'Orchid'],
  updatedAt: new Date().toISOString(),
  updatedBy: 'default',
};

export function getServerSiteSettings(): ServerSiteSettings {
  const loaded = readJsonFile<Partial<ServerSiteSettings>>(SETTINGS_PATH, {});
  return { ...DEFAULT_SETTINGS, ...loaded };
}

export function saveServerSiteSettings(
  patch: Partial<ServerSiteSettings>,
  updatedBy: string
): ServerSiteSettings {
  const prev = getServerSiteSettings();
  const next: ServerSiteSettings = {
    siteName:
      typeof patch.siteName === 'string' && patch.siteName.trim().length >= 2
        ? patch.siteName.trim().slice(0, 80)
        : prev.siteName,
    requireEmailVerification:
      typeof patch.requireEmailVerification === 'boolean'
        ? patch.requireEmailVerification
        : prev.requireEmailVerification,
    autoApproveSubmissions:
      typeof patch.autoApproveSubmissions === 'boolean'
        ? patch.autoApproveSubmissions
        : prev.autoApproveSubmissions,
    allowUser3DUploads:
      typeof patch.allowUser3DUploads === 'boolean'
        ? patch.allowUser3DUploads
        : prev.allowUser3DUploads,
    maxPhotoSizeMB:
      typeof patch.maxPhotoSizeMB === 'number'
        ? Math.max(1, Math.min(20, patch.maxPhotoSizeMB))
        : prev.maxPhotoSizeMB,
    maxModelSizeMB:
      typeof patch.maxModelSizeMB === 'number'
        ? Math.max(1, Math.min(50, patch.maxModelSizeMB))
        : prev.maxModelSizeMB,
    announcement:
      typeof patch.announcement === 'string'
        ? patch.announcement.trim().slice(0, 300)
        : prev.announcement,
    defaultImportBatchSize:
      typeof patch.defaultImportBatchSize === 'number'
        ? Math.max(1, Math.min(200, Math.round(patch.defaultImportBatchSize)))
        : prev.defaultImportBatchSize,
    categories: Array.isArray(patch.categories)
      ? patch.categories.map((c) => String(c).trim().slice(0, 40)).filter(Boolean).slice(0, 20)
      : prev.categories,
    flowerTypes: Array.isArray(patch.flowerTypes)
      ? patch.flowerTypes.map((c) => String(c).trim().slice(0, 40)).filter(Boolean).slice(0, 20)
      : prev.flowerTypes,
    updatedAt: new Date().toISOString(),
    updatedBy: updatedBy.slice(0, 160),
  };
  writeJsonAtomic(SETTINGS_PATH, next);
  return next;
}
