import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import type { FlowerSubmission, UserProfileRecord } from '../../types/flower';
import { fetchServerAnalyticsSummary, type ServerAnalyticsSummary } from '../../lib/botanicalApi';

interface AdminAnalyticsSectionProps {
  currentAdmin: User;
  users: UserProfileRecord[];
  submissions: FlowerSubmission[];
}

function BarList({
  title,
  items,
  emptyText,
}: {
  title: string;
  items: Array<{ label: string; count: number }>;
  emptyText: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.count));
  return (
    <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-5 space-y-3">
      <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">{title}</h3>
      {items.length === 0 ? (
        <p className="text-xs text-[#68706b] dark:text-[#939d97]">{emptyText}</p>
      ) : (
        <div className="space-y-2.5 text-xs">
          {items.map((item) => (
            <div key={item.label} className="space-y-1">
              <div className="flex justify-between gap-2">
                <span className="truncate">{item.label}</span>
                <span className="font-mono tabular-nums text-[#68706b]">{item.count}</span>
              </div>
              <div className="h-1.5 bg-[#efeae2] dark:bg-[#232c27] overflow-hidden">
                <div
                  className="h-full bg-[#1f4e3d] dark:bg-[#79b89f]"
                  style={{ width: `${Math.max(4, Math.round((item.count / max) * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AdminAnalyticsSection({
  currentAdmin,
  users,
  submissions,
}: AdminAnalyticsSectionProps) {
  const [data, setData] = useState<ServerAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchServerAnalyticsSummary(currentAdmin)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentAdmin]);

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#68706b]">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading collected analytics…
      </div>
    );
  }

  const totalEvents = data?.totalEvents || 0;
  const activeUsers = users.filter((u) => u.status === 'active').length;

  return (
    <div className="space-y-6">
      <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#141a17] p-4 text-xs text-[#4c534f] dark:text-[#c2c8c3]">
        Showing real collected events only — zero fabricated metrics. {totalEvents === 0 ? 'Insufficient engagement events recorded yet; browse species pages, run searches, and switch between 2D/3D viewers to populate analytics.' : `${totalEvents.toLocaleString()} total events recorded. Last event: ${data?.lastEventAt ? new Date(data.lastEventAt).toLocaleString() : '—'}`}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total registered users', value: users.length },
          { label: 'Active users', value: activeUsers },
          { label: '2D viewer uses', value: data?.viewer2DCount || 0 },
          { label: '3D viewer uses', value: data?.viewer3DCount || 0 },
          { label: 'Flower page views', value: data?.countsByType?.flower_view || 0 },
          { label: 'Favorites added', value: data?.countsByType?.favorite || 0 },
          { label: 'Community submissions', value: submissions.length },
          { label: 'Registrations logged', value: data?.countsByType?.registration || 0 },
        ].map((item) => (
          <div
            key={item.label}
            className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-4"
          >
            <div className="font-serif text-2xl tabular-nums text-[#1a1d1b] dark:text-[#f1efe9]">
              {item.value.toLocaleString()}
            </div>
            <div className="text-xs text-[#68706b] dark:text-[#939d97] mt-0.5">{item.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <BarList
          title="Most viewed flowers"
          items={data?.topViewedFlowers || []}
          emptyText="No real flower view events have been collected yet."
        />
        <BarList
          title="Most searched terms"
          items={data?.topSearches || []}
          emptyText="No search trend events have been collected yet."
        />
        <BarList
          title="Popular countries"
          items={data?.topCountries || []}
          emptyText="No country engagement data collected yet."
        />
        <BarList
          title="Popular continents"
          items={data?.topContinents || []}
          emptyText="No continent engagement data collected yet."
        />
      </div>
    </div>
  );
}
