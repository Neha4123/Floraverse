import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  BarChart3,
  ClipboardCheck,
  Database,
  Flower2,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { FlowerLogo } from './FlowerLogo';
import type {
  AuditLogRecord,
  FlowerSubmission,
  SubmissionStatus,
  UserProfileRecord,
} from '../types/flower';
import type { BotanicalSpecies, BotanicalStats, SyncStatusResponse } from '../types/botanical';
import { fetchAdminSyncStatus, fetchSpeciesPage } from '../lib/botanicalApi';
import { fetchAllUsersAdmin, fetchAuditLogsAdmin } from '../lib/firebase';
import { AdminOverviewSection } from './admin/AdminOverviewSection';
import { AdminUsersSection } from './admin/AdminUsersSection';
import { AdminFlowersSection } from './admin/AdminFlowersSection';
import { AdminSubmissionsSection } from './admin/AdminSubmissionsSection';
import { AdminBotanicalDbSection } from './admin/AdminBotanicalDbSection';
import { AdminAnalyticsSection } from './admin/AdminAnalyticsSection';
import { AdminAuditLogsSection } from './admin/AdminAuditLogsSection';
import { AdminSettingsSection } from './admin/AdminSettingsSection';

export type AdminSectionId =
  | 'overview'
  | 'users'
  | 'flowers'
  | 'submissions'
  | 'database'
  | 'analytics'
  | 'audit'
  | 'settings';

interface AdminDashboardViewProps {
  user: User | null;
  isAdmin: boolean;
  submissions: FlowerSubmission[];
  onModerate: (
    submissionId: string,
    nextStatus: SubmissionStatus,
    notes: string
  ) => Promise<void>;
  onOpenAuth: () => void;
  onRefreshSubmissions?: () => void;
}

const NAV_ITEMS: Array<{
  id: AdminSectionId;
  label: string;
  description: string;
  icon: ReactNode;
}> = [
  {
    id: 'overview',
    label: 'Overview',
    description: 'Platform KPIs, recent species, registrations, and sync status.',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'users',
    label: 'Users',
    description: 'Search accounts, inspect submission history, and suspend or reactivate users.',
    icon: <Users className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'flowers',
    label: 'Flowers',
    description: 'Create, edit, verify, upload photos or 3D models, and manage global species.',
    icon: <Flower2 className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'submissions',
    label: 'Submissions',
    description: 'Review community sightings, request corrections, and promote approved records.',
    icon: <ClipboardCheck className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'database',
    label: 'Botanical DB',
    description: 'Manage World Flora Online and GBIF sync, duplicates, licensing, and missing media.',
    icon: <Database className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    description: 'Real collected usage metrics, viewer engagement, and search trends.',
    icon: <BarChart3 className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'audit',
    label: 'Audit Logs',
    description: 'Administrative actions, security alerts, and failed login attempts.',
    icon: <Activity className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'settings',
    label: 'Settings',
    description: 'Website preferences, verification rules, upload limits, and import defaults.',
    icon: <Settings className="w-4 h-4 shrink-0" />,
  },
];

export function AdminDashboardView({
  user,
  isAdmin,
  submissions,
  onModerate,
  onOpenAuth,
  onRefreshSubmissions,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminSectionId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [syncStatus, setSyncStatus] = useState<SyncStatusResponse | null>(null);
  const [recentSpecies, setRecentSpecies] = useState<BotanicalSpecies[]>([]);
  const [users, setUsers] = useState<UserProfileRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<{ message: string; isError?: boolean } | null>(null);

  const notify = useCallback((message: string, isError = false) => {
    setNotice({ message, isError });
  }, []);

  const loadSyncStatus = useCallback(async () => {
    try {
      const status = await fetchAdminSyncStatus();
      setSyncStatus(status);
    } catch {
      // Keep previous status if transiently unavailable
    }
  }, []);

  const loadAllAdminData = useCallback(
    async (showSpinner = false) => {
      if (!user || !isAdmin) return;
      if (showSpinner) setRefreshing(true);
      try {
        const [statusRes, recentRes, usersRes, logsRes] = await Promise.allSettled([
          fetchAdminSyncStatus(),
          fetchSpeciesPage({ page: 1, pageSize: 5, sort: 'recent' }),
          fetchAllUsersAdmin(),
          fetchAuditLogsAdmin(100),
        ]);

        if (statusRes.status === 'fulfilled') setSyncStatus(statusRes.value);
        if (recentRes.status === 'fulfilled') setRecentSpecies(recentRes.value.items);
        if (usersRes.status === 'fulfilled') setUsers(usersRes.value);
        if (logsRes.status === 'fulfilled') {
          setAuditLogs(logsRes.value);
        }
        onRefreshSubmissions?.();
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, isAdmin, onRefreshSubmissions]
  );

  useEffect(() => {
    if (!user || !isAdmin) return;
    void loadAllAdminData(false);
  }, [user, isAdmin, loadAllAdminData]);

  // Poll sync progress automatically while an import job is active
  useEffect(() => {
    if (!user || !isAdmin || !syncStatus?.running) return;
    const timer = window.setInterval(() => {
      void loadSyncStatus();
    }, 2500);
    return () => window.clearInterval(timer);
  }, [user, isAdmin, syncStatus?.running, loadSyncStatus]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Defense-in-depth gate (App.tsx already blocks unauthorized visitors with AccessDeniedView)
  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
        <FlowerLogo size={36} className="mx-auto" />
        <h1 className="font-serif text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          Administrator access required
        </h1>
        <p className="text-sm text-[#57605b] dark:text-[#a2aba5]">
          Sign in with a verified administrator account to access the Floraverse console.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="px-5 py-2.5 text-sm font-medium bg-[#1f4e3d] text-[#faf8f4] hover:bg-[#173c2e] dark:bg-[#79b89f] dark:text-[#0f1311] transition-colors cursor-pointer"
        >
          Sign in
        </button>
      </div>
    );
  }

  const activeMeta = NAV_ITEMS.find((item) => item.id === activeTab) || NAV_ITEMS[0];
  const pendingSubmissionCount = submissions.filter(
    (s) => s.status === 'pending' || s.status === 'needs_correction'
  ).length;

  const handleSelectTab = (tab: string) => {
    if (NAV_ITEMS.some((item) => item.id === tab)) {
      setActiveTab(tab as AdminSectionId);
      setMobileMenuOpen(false);
    }
  };

  const handleStatsUpdated = (stats: BotanicalStats) => {
    setSyncStatus((prev) => (prev ? { ...prev, stats } : prev));
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-[#e4dfd6] dark:border-[#28302b]">
        <div className="flex items-center gap-2 text-[#1a1d1b] dark:text-[#f1efe9]">
          <FlowerLogo size={20} />
          <span className="font-serif text-base font-semibold tracking-tight leading-none">
            Floraverse
          </span>
        </div>
        <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#1f4e3d] dark:text-[#79b89f] mt-1.5">
          Admin Console
        </p>
        <p className="text-xs text-[#68706b] dark:text-[#939d97] mt-0.5 truncate" title={user.email || ''}>
          {user.email}
        </p>
      </div>

      <nav aria-label="Admin sections" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const isActive = item.id === activeTab;
          const badge =
            item.id === 'submissions' && pendingSubmissionCount > 0
              ? pendingSubmissionCount
              : null;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#1f4e3d] text-[#faf8f4] dark:bg-[#79b89f] dark:text-[#0f1311] font-medium'
                  : 'text-[#39413c] dark:text-[#c7cfc9] hover:bg-[#efeae2] dark:hover:bg-[#1e2621]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {badge !== null && (
                <span
                  className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 ${
                    isActive
                      ? 'bg-[#faf8f4]/20 text-[#faf8f4] dark:bg-[#0f1311]/15 dark:text-[#0f1311]'
                      : 'bg-[#e4dfd6] dark:bg-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-[#e4dfd6] dark:border-[#28302b] text-[11px] text-[#68706b] dark:text-[#939d97] space-y-1">
        <div className="flex justify-between">
          <span>Verified email</span>
          <span className="font-mono text-[#1f4e3d] dark:text-[#79b89f]">
            {user.emailVerified ? 'Yes' : 'No'}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Species indexed</span>
          <span className="font-mono tabular-nums">
            {syncStatus?.stats ? syncStatus.stats.totalSpecies.toLocaleString() : '—'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-[calc(100vh-4rem)]">
      {/* Desktop sidebar rail */}
      <aside className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col border-r border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#131815]">
        {sidebarContent}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-[#f5f2ec] dark:bg-[#131815] border-r border-[#e4dfd6] dark:border-[#28302b] flex flex-col">
            <div className="flex items-center justify-end px-3 pt-3">
              <button
                type="button"
                aria-label="Close admin navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#57605b] dark:text-[#a2aba5] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main workspace */}
      <div className="flex-1 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e4dfd6] dark:border-[#28302b] pb-5">
            <div className="flex items-start gap-3">
              <button
                type="button"
                aria-label="Open admin navigation"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden mt-1 p-2 border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] text-[#1a1d1b] dark:text-[#f1efe9] cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div>
                <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                  {activeMeta.label}
                </h1>
                <p className="text-xs sm:text-sm text-[#57605b] dark:text-[#a2aba5] mt-1">
                  {activeMeta.description}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadAllAdminData(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-[#d6d0c6] dark:border-[#2f3833] bg-white dark:bg-[#161b18] text-[#1a1d1b] dark:text-[#f1efe9] hover:border-[#1f4e3d] dark:hover:border-[#79b89f] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </header>

          {notice && (
            <div
              role="status"
              aria-live="polite"
              className={`px-4 py-3 text-xs font-medium border flex items-center justify-between gap-4 ${
                notice.isError
                  ? 'border-[#b44332] bg-[#fbeee9] text-[#8d2f21] dark:bg-[#2c1916] dark:text-[#f2a89c]'
                  : 'border-[#1f4e3d] bg-[#e8f0ec] text-[#173c2e] dark:border-[#79b89f] dark:bg-[#182620] dark:text-[#b6decb]'
              }`}
            >
              <span>{notice.message}</span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setNotice(null)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <AdminOverviewSection
              syncStatus={syncStatus}
              users={users}
              submissions={submissions}
              recentSpecies={recentSpecies}
              auditLogs={auditLogs}
              onNavigateTab={handleSelectTab}
            />
          )}

          {activeTab === 'users' && (
            <AdminUsersSection
              currentAdmin={user}
              users={users}
              submissions={submissions}
              loading={loading}
              onUsersChanged={() => void loadAllAdminData(false)}
              onNotify={notify}
            />
          )}

          {activeTab === 'flowers' && (
            <AdminFlowersSection
              currentAdmin={user}
              onStatsUpdated={handleStatsUpdated}
              onNotify={notify}
            />
          )}

          {activeTab === 'submissions' && (
            <AdminSubmissionsSection
              currentAdmin={user}
              submissions={submissions}
              onModerate={async (submissionId, nextStatus, notes) => {
                await onModerate(submissionId, nextStatus, notes);
                void fetchAuditLogsAdmin(100).then(setAuditLogs).catch(() => {});
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'database' && (
            <AdminBotanicalDbSection
              currentAdmin={user}
              syncStatus={syncStatus}
              onRefreshStatus={loadSyncStatus}
              onNotify={notify}
            />
          )}

          {activeTab === 'analytics' && (
            <AdminAnalyticsSection
              currentAdmin={user}
              users={users}
              submissions={submissions}
            />
          )}

          {activeTab === 'audit' && (
            <AdminAuditLogsSection
              currentAdmin={user}
              firestoreLogs={auditLogs}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSettingsSection
              currentAdmin={user}
              onNotify={notify}
            />
          )}
        </div>
      </div>
    </div>
  );
}
