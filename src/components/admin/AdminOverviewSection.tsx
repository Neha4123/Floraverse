import type { AuditLogRecord, FlowerSubmission, UserProfileRecord } from '../../types/flower';
import type { BotanicalSpecies, SyncStatusResponse } from '../../types/botanical';

interface AdminOverviewSectionProps {
  syncStatus: SyncStatusResponse | null;
  users: UserProfileRecord[];
  submissions: FlowerSubmission[];
  recentSpecies: BotanicalSpecies[];
  auditLogs: AuditLogRecord[];
  onNavigateTab: (tab: string) => void;
}

export function AdminOverviewSection({
  syncStatus,
  users,
  submissions,
  recentSpecies,
  auditLogs,
  onNavigateTab,
}: AdminOverviewSectionProps) {
  const stats = syncStatus?.stats;
  const subCounts = {
    total: submissions.length,
    pending: submissions.filter((s) => s.status === 'pending').length,
    needsCorrection: submissions.filter((s) => s.status === 'needs_correction').length,
    approved: submissions.filter((s) => s.status === 'approved').length,
    rejected: submissions.filter((s) => s.status === 'rejected').length,
  };

  const kpis = [
    { label: 'Registered users', value: users.length.toLocaleString(), tab: 'users' },
    { label: 'Flower species', value: stats ? stats.totalSpecies.toLocaleString() : '—', tab: 'flowers' },
    { label: 'Countries covered', value: stats ? stats.countriesCovered.toLocaleString() : '—', tab: 'database' },
    { label: 'Community submissions', value: subCounts.total.toLocaleString(), tab: 'submissions' },
    { label: 'Pending / corrections', value: `${subCounts.pending} / ${subCounts.needsCorrection}`, tab: 'submissions' },
    { label: 'Approved / rejected', value: `${subCounts.approved} / ${subCounts.rejected}`, tab: 'submissions' },
    { label: 'Photographs available', value: stats ? stats.photosAvailable.toLocaleString() : '—', tab: 'database' },
    { label: 'Interactive 3D models', value: stats ? stats.models3DAvailable.toLocaleString() : '—', tab: 'flowers' },
  ];

  const recentUsers = [...users]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => onNavigateTab(k.tab)}
            className="text-left border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-5 hover:border-[#1f4e3d] dark:hover:border-[#79b89f] transition-colors cursor-pointer"
          >
            <div className="font-serif text-2xl sm:text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9] tabular-nums">
              {k.value}
            </div>
            <div className="text-xs text-[#68706b] dark:text-[#939d97] mt-1">{k.label}</div>
          </button>
        ))}
      </div>

      {/* Sync status banner */}
      <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#141a17] p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="space-y-1">
          <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Botanical database status:{' '}
            <span className="text-[#1f4e3d] dark:text-[#79b89f]">
              {syncStatus?.running ? 'Synchronization running' : 'Ready'}
            </span>
          </div>
          <div className="text-[#68706b] dark:text-[#939d97]">
            Last sync: {syncStatus?.lastSyncAt ? new Date(syncStatus.lastSyncAt).toLocaleString() : 'Initial import'} ·{' '}
            {syncStatus?.sourceConfig.wfoDatasetKey || 'WFO Plant List'} · No API key required
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('database')}
          className="px-4 py-2 border border-[#1f4e3d] dark:border-[#79b89f] text-[#1f4e3d] dark:text-[#79b89f] font-medium cursor-pointer"
        >
          Manage sync
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-5 space-y-4">
          <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Recently added flowers
          </h3>
          {recentSpecies.length === 0 ? (
            <p className="text-xs text-[#68706b] dark:text-[#939d97]">No species loaded yet.</p>
          ) : (
            <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] text-xs">
              {recentSpecies.slice(0, 5).map((sp) => (
                <div key={sp.id} className="py-2.5">
                  <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9] truncate">
                    {sp.commonName || sp.scientificName}
                  </div>
                  <div className="text-[#68706b] dark:text-[#939d97] italic truncate">
                    {sp.scientificName} · {sp.country}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-5 space-y-4">
          <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Recent registrations
          </h3>
          {recentUsers.length === 0 ? (
            <p className="text-xs text-[#68706b] dark:text-[#939d97]">
              No registered user records found in Firestore yet.
            </p>
          ) : (
            <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] text-xs">
              {recentUsers.map((u) => (
                <div key={u.uid} className="py-2.5">
                  <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9] truncate">
                    {u.displayName}
                  </div>
                  <div className="text-[#68706b] dark:text-[#939d97] truncate">
                    {u.email} · {u.role}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-5 space-y-4">
          <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Recent admin activity
          </h3>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[#68706b] dark:text-[#939d97]">
              No administrative actions logged yet.
            </p>
          ) : (
            <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] text-xs">
              {auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="py-2.5 space-y-0.5">
                  <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9] truncate">
                    {log.action.replace(/_/g, ' ')}
                  </div>
                  <div className="text-[#68706b] dark:text-[#939d97] line-clamp-2">
                    {log.summary}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
