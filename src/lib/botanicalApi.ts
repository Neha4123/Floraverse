import { User } from 'firebase/auth';
import type {
  BotanicalModel3D,
  BotanicalSpecies,
  BotanicalStats,
  LiveOccurrenceSummary,
  SpeciesFacets,
  SpeciesMapPoint,
  SpeciesPageResponse,
  SpeciesQueryParams,
  SyncStatusResponse,
} from '../types/botanical';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.error === 'string') message = body.error;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

async function authHeaders(user: User | null): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (user) {
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export function fetchBotanicalStats(): Promise<BotanicalStats> {
  return fetchJson<BotanicalStats>('/api/stats');
}

export function fetchSpeciesFacets(): Promise<SpeciesFacets> {
  return fetchJson<SpeciesFacets>('/api/species/facets');
}

export function fetchSpeciesPage(
  params: SpeciesQueryParams,
  includeFacets = false
): Promise<SpeciesPageResponse> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.country && params.country !== 'All') qs.set('country', params.country);
  if (params.continent && params.continent !== 'All') qs.set('continent', params.continent);
  if (params.family && params.family !== 'All') qs.set('family', params.family);
  if (params.genus && params.genus !== 'All') qs.set('genus', params.genus);
  if (params.hasPhoto && params.hasPhoto !== 'all') qs.set('hasPhoto', params.hasPhoto);
  if (params.has3D && params.has3D !== 'all') qs.set('has3D', params.has3D);
  if (params.sort) qs.set('sort', params.sort);
  qs.set('page', String(params.page ?? 1));
  qs.set('pageSize', String(params.pageSize ?? 24));
  if (includeFacets) qs.set('includeFacets', 'true');
  return fetchJson<SpeciesPageResponse>(`/api/species?${qs.toString()}`);
}

export function fetchSpeciesMapPoints(
  params: Pick<SpeciesQueryParams, 'q' | 'country' | 'continent' | 'family' | 'hasPhoto' | 'has3D'>,
  limit = 1500
): Promise<{ total: number; points: SpeciesMapPoint[] }> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.country && params.country !== 'All') qs.set('country', params.country);
  if (params.continent && params.continent !== 'All') qs.set('continent', params.continent);
  if (params.family && params.family !== 'All') qs.set('family', params.family);
  if (params.hasPhoto && params.hasPhoto !== 'all') qs.set('hasPhoto', params.hasPhoto);
  if (params.has3D && params.has3D !== 'all') qs.set('has3D', params.has3D);
  qs.set('limit', String(limit));
  return fetchJson<{ total: number; points: SpeciesMapPoint[] }>(`/api/species/map?${qs.toString()}`);
}

export function fetchSpeciesDetail(
  id: string
): Promise<{ item: BotanicalSpecies; related: BotanicalSpecies[] }> {
  return fetchJson<{ item: BotanicalSpecies; related: BotanicalSpecies[] }>(
    `/api/species/${encodeURIComponent(id)}`
  );
}

export function fetchSpeciesOccurrences(id: string): Promise<LiveOccurrenceSummary> {
  return fetchJson<LiveOccurrenceSummary>(
    `/api/species/${encodeURIComponent(id)}/occurrences`
  );
}

export interface WfoReleaseInfo {
  title: string;
  doi: string;
  doiUrl: string;
  license: string;
  publishedAt: string;
  source: 'zenodo-live' | 'zenodo-fallback';
  files: Array<{ name: string; sizeMB: number; downloadUrl: string }>;
  localArchivePresent: boolean;
  localArchiveFiles: string[];
}

export function fetchWfoReleaseInfo(): Promise<WfoReleaseInfo> {
  return fetchJson<WfoReleaseInfo>('/api/sources/wfo');
}

export function fetchAdminSyncStatus(): Promise<SyncStatusResponse> {
  return fetchJson<SyncStatusResponse>('/api/admin/sync/status');
}

export async function triggerAdminImport(
  user: User,
  payload: { count: number; continent: string; enrichWikipedia: boolean }
): Promise<{ accepted: boolean; message: string }> {
  const headers = await authHeaders(user);
  return fetchJson<{ accepted: boolean; message: string }>('/api/admin/import', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
}

export async function updateSpeciesModel3D(
  user: User,
  speciesId: string,
  patch: Partial<BotanicalModel3D>
): Promise<{ item: BotanicalSpecies; stats: BotanicalStats }> {
  const headers = await authHeaders(user);
  return fetchJson<{ item: BotanicalSpecies; stats: BotanicalStats }>(
    `/api/admin/species/${encodeURIComponent(speciesId)}/model`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify(patch),
    }
  );
}

export async function clearServerCache(user: User): Promise<{ ok: boolean; clearedAt: string }> {
  const headers = await authHeaders(user);
  return fetchJson<{ ok: boolean; clearedAt: string }>('/api/admin/cache', {
    method: 'DELETE',
    headers,
  });
}

export interface SpeciesAuditSummary {
  missingPhotoCount: number;
  missingPhoto: Array<{ id: string; scientificName: string; commonName: string | null; family: string; country: string }>;
  missingDescriptionCount: number;
  missingDescription: Array<{ id: string; scientificName: string; commonName: string | null; family: string; country: string }>;
  missing3DCount: number;
  duplicates: Array<{ key: string; reason: 'scientificName' | 'wfoId'; ids: string[] }>;
}

export async function fetchSpeciesAudit(user: User): Promise<SpeciesAuditSummary> {
  const headers = await authHeaders(user);
  return fetchJson<SpeciesAuditSummary>('/api/admin/species/audit', { headers });
}

export async function createSpeciesAdmin(
  user: User,
  payload: Record<string, unknown>
): Promise<{ item: BotanicalSpecies; stats: BotanicalStats }> {
  const headers = await authHeaders(user);
  return fetchJson<{ item: BotanicalSpecies; stats: BotanicalStats }>('/api/admin/species', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
}

export async function updateSpeciesAdmin(
  user: User,
  speciesId: string,
  payload: Record<string, unknown>
): Promise<{ item: BotanicalSpecies; stats: BotanicalStats }> {
  const headers = await authHeaders(user);
  return fetchJson<{ item: BotanicalSpecies; stats: BotanicalStats }>(
    `/api/admin/species/${encodeURIComponent(speciesId)}`,
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteSpeciesAdmin(
  user: User,
  speciesId: string
): Promise<{ ok: boolean; deletedId: string; stats: BotanicalStats }> {
  const headers = await authHeaders(user);
  return fetchJson<{ ok: boolean; deletedId: string; stats: BotanicalStats }>(
    `/api/admin/species/${encodeURIComponent(speciesId)}`,
    {
      method: 'DELETE',
      headers,
    }
  );
}

export interface ServerAnalyticsSummary {
  totalEvents: number;
  countsByType: Record<string, number>;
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

export async function fetchServerAnalyticsSummary(user: User): Promise<ServerAnalyticsSummary> {
  const headers = await authHeaders(user);
  return fetchJson<ServerAnalyticsSummary>('/api/admin/analytics/summary', { headers });
}

export interface ServerAuditLogItem {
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

export async function fetchServerAuditLogs(
  user: User,
  limit = 100
): Promise<{ items: ServerAuditLogItem[] }> {
  const headers = await authHeaders(user);
  return fetchJson<{ items: ServerAuditLogItem[] }>(`/api/admin/audit-logs?limit=${limit}`, { headers });
}

export async function fetchAdminSiteSettings(user: User): Promise<Record<string, unknown>> {
  const headers = await authHeaders(user);
  return fetchJson<Record<string, unknown>>('/api/admin/settings', { headers });
}

export async function saveAdminSiteSettings(
  user: User,
  patch: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const headers = await authHeaders(user);
  return fetchJson<Record<string, unknown>>('/api/admin/settings', {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
}

export function trackAnalyticsEvent(payload: {
  eventType: 'flower_view' | 'search' | 'viewer_2d' | 'viewer_3d' | 'favorite' | 'login' | 'login_failed' | 'registration';
  label?: string;
  country?: string;
  continent?: string;
}): void {
  try {
    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // analytics must never block UX
    });
  } catch {
    // ignore
  }
}
