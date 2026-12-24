import { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { ShieldAlert } from 'lucide-react';
import type { AuditLogRecord } from '../../types/flower';
import { fetchServerAnalyticsSummary, fetchServerAuditLogs } from '../../lib/botanicalApi';

interface AdminAuditLogsSectionProps {
  currentAdmin: User;
  firestoreLogs: AuditLogRecord[];
}

export function AdminAuditLogsSection({
  currentAdmin,
  firestoreLogs,
}: AdminAuditLogsSectionProps) {
  const [serverLogs, setServerLogs] = useState<AuditLogRecord[]>([]);
  const [failed24h, setFailed24h] = useState(0);
  const [recentFailed, setRecentFailed] = useState<Array<{ label: string; createdAt: string }>>([]);
  const [severityFilter, setSeverityFilter] = useState<'all' | 'info' | 'warning' | 'security'>('all');

  useEffect(() => {
    let cancelled = false;
    fetchServerAuditLogs(currentAdmin, 120)
      .then((res) => {
        if (!cancelled) {
          setServerLogs(res.items.map((l) => ({ ...l, source: 'server' as const })));
        }
      })
      .catch(() => {});
    fetchServerAnalyticsSummary(currentAdmin)
      .then((res) => {
        if (!cancelled) {
          setFailed24h(res.failedLoginsLast24h || 0);
          setRecentFailed(res.recentFailedLogins || []);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentAdmin]);

  const combined = useMemo(() => {
    const merged = [...firestoreLogs, ...serverLogs].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return severityFilter === 'all'
      ? merged
      : merged.filter((l) => l.severity === severityFilter);
  }, [firestoreLogs, serverLogs, severityFilter]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-4">
          <div className="font-serif text-2xl tabular-nums">{combined.length}</div>
          <div className="text-xs text-[#68706b]">Logged admin events</div>
        </div>
        <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-4">
          <div className="font-serif text-2xl tabular-nums">{failed24h}</div>
          <div className="text-xs text-[#68706b]">Failed logins (24h)</div>
        </div>
        <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-4 flex items-center gap-2">
          <ShieldAlert className={`w-4 h-4 shrink-0 ${failed24h >= 5 ? 'text-[#8c2b24]' : 'text-[#1f4e3d] dark:text-[#79b89f]'}`} />
          <div className="text-xs">
            <div className="font-medium">{failed24h >= 5 ? 'Elevated login failures' : 'Normal activity'}</div>
            <div className="text-[#68706b]">Rate limits active on APIs</div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs">
        {(['all', 'info', 'warning', 'security'] as const).map((sev) => (
          <button
            key={sev}
            type="button"
            onClick={() => setSeverityFilter(sev)}
            className={`px-3 py-1.5 border capitalize cursor-pointer ${
              severityFilter === sev
                ? 'bg-[#1f4e3d] text-white border-[#1f4e3d] dark:bg-[#79b89f] dark:text-[#0f1311]'
                : 'border-[#e4dfd6] dark:border-[#28302b]'
            }`}
          >
            {sev}
          </button>
        ))}
      </div>

      <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#141a17] text-[#68706b]">
            <tr>
              <th className="py-3 px-4 font-medium">Timestamp</th>
              <th className="py-3 px-4 font-medium">Action</th>
              <th className="py-3 px-4 font-medium">Actor</th>
              <th className="py-3 px-4 font-medium">Summary</th>
              <th className="py-3 px-4 font-medium">Severity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4dfd6] dark:divide-[#28302b]">
            {combined.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-[#68706b]">
                  No audit records match the selected filter yet.
                </td>
              </tr>
            ) : (
              combined.map((log) => (
                <tr key={`${log.source || 'log'}_${log.id}`}>
                  <td className="py-3 px-4 font-mono text-[11px] tabular-nums whitespace-nowrap text-[#68706b]">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px]">{log.action}</td>
                  <td className="py-3 px-4">{log.actorEmail}</td>
                  <td className="py-3 px-4 text-[#4c534f] dark:text-[#c2c8c3]">{log.summary}</td>
                  <td className="py-3 px-4 uppercase font-mono text-[10px]">{log.severity}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {recentFailed.length > 0 && (
        <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-5 space-y-3 text-xs">
          <h3 className="font-serif text-lg font-medium">Recent failed authentication attempts</h3>
          <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b]">
            {recentFailed.map((f, idx) => (
              <div key={`${f.createdAt}_${idx}`} className="py-2 flex justify-between gap-2">
                <span>{f.label}</span>
                <span className="font-mono text-[11px] text-[#68706b]">{new Date(f.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
