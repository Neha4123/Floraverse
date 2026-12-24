import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Download, ExternalLink, Loader2, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import { CONTINENTS, type SyncStatusResponse } from '../../types/botanical';
import {
  clearServerCache,
  fetchSpeciesAudit,
  fetchWfoReleaseInfo,
  triggerAdminImport,
  type SpeciesAuditSummary,
  type WfoReleaseInfo,
} from '../../lib/botanicalApi';

interface AdminBotanicalDbSectionProps {
  currentAdmin: User;
  syncStatus: SyncStatusResponse | null;
  onRefreshStatus: () => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminBotanicalDbSection({
  currentAdmin,
  syncStatus,
  onRefreshStatus,
  onNotify,
}: AdminBotanicalDbSectionProps) {
  const [importCount, setImportCount] = useState(25);
  const [importContinent, setImportContinent] = useState('All');
  const [enrichWiki, setEnrichWiki] = useState(true);
  const [triggering, setTriggering] = useState(false);

  const [wfoRelease, setWfoRelease] = useState<WfoReleaseInfo | null>(null);
  const [wfoLoading, setWfoLoading] = useState(true);
  const [audit, setAudit] = useState<SpeciesAuditSummary | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchWfoReleaseInfo()
      .then((res) => {
        if (!cancelled) setWfoRelease(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setWfoLoading(false);
      });
    fetchSpeciesAudit(currentAdmin)
      .then((res) => {
        if (!cancelled) setAudit(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentAdmin]);

  const handleImport = async (continentOverride?: string, countOverride?: number) => {
    setTriggering(true);
    try {
      const res = await triggerAdminImport(currentAdmin, {
        count: countOverride ?? importCount,
        continent: continentOverride ?? importContinent,
        enrichWikipedia: enrichWiki,
      });
      onNotify(res.message);
      await onRefreshStatus();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to start import.', true);
    } finally {
      setTriggering(false);
    }
  };

  const handleClearCache = async () => {
    try {
      await clearServerCache(currentAdmin);
      onNotify('Server botanical query and map caches cleared.');
      await onRefreshStatus();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to clear cache.', true);
    }
  };

  const stats = syncStatus?.stats;
  const maxContCount = Math.max(1, ...(stats?.byContinent.map((c) => c.count) || [1]));

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              WFO + GBIF live sync
            </h3>
            <button
              type="button"
              onClick={() => void onRefreshStatus()}
              aria-label="Refresh sync status"
              className="p-1.5 border border-[#e4dfd6] dark:border-[#28302b] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-[#4c534f] dark:text-[#c2c8c3] leading-relaxed">
            Public open-data sources require no API keys. New species are verified as accepted Angiosperms against World Flora Online Plant List 2026-12 and deduplicated by WFO ID and scientific name.
          </p>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[#68706b]">Target continent</span>
              <select
                value={importContinent}
                onChange={(e) => setImportContinent(e.target.value)}
                className="w-full h-9 px-3 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
              >
                <option value="All">All 6 inhabited continents</option>
                {CONTINENTS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[#68706b]">Batch size (new species)</span>
              <input
                type="number"
                min={1}
                max={200}
                value={importCount}
                onChange={(e) => setImportCount(Math.max(1, Math.min(200, Number(e.target.value) || 25)))}
                className="w-full h-9 px-3 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b] tabular-nums"
              />
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={enrichWiki}
                onChange={(e) => setEnrichWiki(e.target.checked)}
                className="accent-[#1f4e3d] dark:accent-[#79b89f]"
              />
              Enrich verified descriptions via Wikipedia
            </label>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              disabled={triggering || Boolean(syncStatus?.running)}
              onClick={() => void handleImport()}
              className="flex-1 h-9 px-4 inline-flex items-center justify-center gap-2 text-xs font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] disabled:opacity-50 cursor-pointer"
            >
              {(triggering || syncStatus?.running) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {syncStatus?.running ? 'Sync running…' : 'Start import sync'}
            </button>
            <button
              type="button"
              onClick={() => void handleClearCache()}
              className="h-9 px-3 inline-flex items-center gap-1.5 text-xs border border-[#e4dfd6] dark:border-[#28302b] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear cache
            </button>
          </div>

          <div className="border-t border-[#e4dfd6] dark:border-[#28302b] pt-3 text-[11px] text-[#68706b] dark:text-[#939d97] space-y-1">
            <div className="text-[#1f4e3d] dark:text-[#79b89f] font-medium">
              Public open data · No API key required
            </div>
            <div>WFO: {syncStatus?.sourceConfig.wfoDatasetKey}</div>
            <div>GBIF: {syncStatus?.sourceConfig.gbifApiBase}</div>
            <div>License: {syncStatus?.sourceConfig.dataLicense}</div>
          </div>
        </section>

        <div className="lg:col-span-7 space-y-6">
          {/* Continental coverage */}
          <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-3">
            <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Coverage across inhabited continents
            </h3>
            {(stats?.byContinent || []).map((c) => (
              <div key={c.value} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span>{c.value}</span>
                  <span className="font-mono tabular-nums text-[#68706b]">{c.count.toLocaleString()}</span>
                </div>
                <div className="h-2 bg-[#efeae2] dark:bg-[#232c27] overflow-hidden">
                  <div
                    className="h-full bg-[#1f4e3d] dark:bg-[#79b89f]"
                    style={{ width: `${Math.round((c.count / maxContCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </section>

          {/* Data quality & duplicates */}
          <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-3 text-xs">
            <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Data quality & duplicates
            </h3>
            {audit ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="border border-[#e4dfd6] dark:border-[#28302b] p-3">
                  <div className="font-serif text-xl tabular-nums">{audit.duplicates.length}</div>
                  <div className="text-[#68706b]">Duplicate groups</div>
                </div>
                <div className="border border-[#e4dfd6] dark:border-[#28302b] p-3">
                  <div className="font-serif text-xl tabular-nums">{audit.missingPhotoCount}</div>
                  <div className="text-[#68706b]">Missing photos</div>
                </div>
                <div className="border border-[#e4dfd6] dark:border-[#28302b] p-3">
                  <div className="font-serif text-xl tabular-nums">{audit.missingDescriptionCount}</div>
                  <div className="text-[#68706b]">Missing summaries</div>
                </div>
                <div className="border border-[#e4dfd6] dark:border-[#28302b] p-3">
                  <div className="font-serif text-xl tabular-nums">{audit.missing3DCount}</div>
                  <div className="text-[#68706b]">Without 3D model</div>
                </div>
              </div>
            ) : (
              <p className="text-[#68706b]">Checking database integrity…</p>
            )}
          </section>
        </div>
      </div>

      {/* Recent / failed import runs */}
      <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-3">
        <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          Import run history
        </h3>
        {(syncStatus?.recentRuns || []).length === 0 ? (
          <p className="text-xs text-[#68706b]">No import runs recorded yet.</p>
        ) : (
          <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] text-xs">
            {(syncStatus?.recentRuns || []).map((run) => (
              <div key={run.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-medium">
                    {run.targetContinent} · <span className={run.status === 'failed' ? 'text-[#8c2b24]' : ''}>{run.status}</span>
                  </div>
                  <div className="font-mono text-[10px] text-[#68706b]">
                    {new Date(run.startedAt).toLocaleString()} · by {run.triggeredBy}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] tabular-nums text-[#4c534f] dark:text-[#c2c8c3]">
                    +{run.imported} added · {run.skippedDuplicate} dup · {run.rejectedUnaccepted} unaccepted skipped
                  </span>
                  {run.status === 'failed' && (
                    <button
                      type="button"
                      onClick={() => void handleImport(run.targetContinent, run.requestedCount)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#c98882] text-[#8c2b24] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Retry
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Downloadable WFO Zenodo releases */}
      <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-3 text-xs">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Downloadable World Flora Online datasets
          </h3>
          {wfoRelease?.doiUrl?.startsWith('https://') && (
            <a
              href={wfoRelease.doiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#1f4e3d] dark:text-[#79b89f] font-mono hover:underline"
            >
              {wfoRelease.doi}
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        {wfoLoading ? (
          <p className="text-[#68706b]">Checking latest public Zenodo release…</p>
        ) : wfoRelease ? (
          <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b]">
            {wfoRelease.files.map((file) =>
              file.downloadUrl.startsWith('https://') ? (
                <div key={file.name} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] truncate">{file.name}</div>
                    <div className="text-[11px] text-[#68706b] tabular-nums">{file.sizeMB.toFixed(1)} MB · CC0 1.0 · No key required</div>
                  </div>
                  <a
                    href={file.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#e4dfd6] dark:border-[#28302b] text-[#1f4e3d] dark:text-[#79b89f] whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </a>
                </div>
              ) : null
            )}
          </div>
        ) : (
          <p className="text-[#68706b]">Release metadata temporarily unavailable.</p>
        )}
      </section>
    </div>
  );
}
