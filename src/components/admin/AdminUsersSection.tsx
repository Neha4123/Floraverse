import { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { Search, Shield, UserCheck, UserX } from 'lucide-react';
import type { FlowerSubmission, UserProfileRecord } from '../../types/flower';
import { updateUserStatusAdmin } from '../../lib/firebase';
import { ConfirmDialog } from './ConfirmDialog';

interface AdminUsersSectionProps {
  currentAdmin: User;
  users: UserProfileRecord[];
  submissions: FlowerSubmission[];
  loading: boolean;
  onUsersChanged: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminUsersSection({
  currentAdmin,
  users,
  submissions,
  loading,
  onUsersChanged,
  onNotify,
}: AdminUsersSectionProps) {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'member' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'email'>('newest');
  const [selectedUser, setSelectedUser] = useState<UserProfileRecord | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    user: UserProfileRecord;
    nextStatus: 'active' | 'suspended';
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.displayName.localeCompare(b.displayName);
      if (sortBy === 'email') return a.email.localeCompare(b.email);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [users, search, roleFilter, statusFilter, sortBy]);

  const userHistory = useMemo(() => {
    if (!selectedUser) return [];
    return submissions.filter((s) => s.submittedBy === selectedUser.uid);
  }, [selectedUser, submissions]);

  const confirmStatusChange = async () => {
    if (!pendingAction) return;
    if (pendingAction.user.uid === currentAdmin.uid) {
      onNotify('You cannot suspend your own administrator account.', true);
      setPendingAction(null);
      return;
    }
    setBusy(true);
    try {
      await updateUserStatusAdmin(pendingAction.user.uid, pendingAction.nextStatus, currentAdmin);
      onNotify(
        `Account ${pendingAction.user.email} is now ${pendingAction.nextStatus}.`
      );
      onUsersChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update user status.', true);
    } finally {
      setBusy(false);
      setPendingAction(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#68706b] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or UID…"
            className="w-full h-10 pl-9 pr-3 text-xs bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b]"
          />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
            className="h-10 px-3 bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b]"
          >
            <option value="all">All roles</option>
            <option value="user">User</option>
            <option value="member">Member (legacy)</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="h-10 px-3 bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b]"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-10 px-3 bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b]"
          >
            <option value="newest">Newest first</option>
            <option value="name">Name A–Z</option>
            <option value="email">Email A–Z</option>
          </select>
        </div>
      </div>

      <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#141a17] p-3.5 text-[11px] text-[#4c534f] dark:text-[#c2c8c3] flex items-center gap-2">
        <Shield className="w-3.5 h-3.5 text-[#1f4e3d] dark:text-[#79b89f] shrink-0" />
        <span>
          Passwords are never retrieved or displayed. Granting additional administrator claims is intentionally disabled from the browser and must be run via the secure Firebase Admin SDK script.
        </span>
      </div>

      <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#141a17] text-[#68706b] dark:text-[#939d97]">
            <tr>
              <th className="py-3 px-4 font-medium">User</th>
              <th className="py-3 px-4 font-medium">Registered</th>
              <th className="py-3 px-4 font-medium">Role</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Submissions</th>
              <th className="py-3 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e4dfd6] dark:divide-[#28302b]">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#68706b]">
                  Loading registered users…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#68706b]">
                  No registered users match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((u) => {
                const subCount = submissions.filter((s) => s.submittedBy === u.uid).length;
                const isSelf = u.uid === currentAdmin.uid;
                return (
                  <tr key={u.uid} className="hover:bg-[#faf8f4] dark:hover:bg-[#1a221d]">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                        {u.displayName} {isSelf && <span className="text-[10px] font-mono text-[#1f4e3d] dark:text-[#79b89f]">(you)</span>}
                      </div>
                      <div className="text-[#68706b] dark:text-[#939d97]">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-[#68706b] dark:text-[#939d97]">
                      {u.createdAt.slice(0, 10)}
                    </td>
                    <td className="py-3 px-4 font-mono uppercase text-[11px]">{u.role}</td>
                    <td className="py-3 px-4">
                      <span className={u.status === 'suspended' ? 'text-[#8c2b24] dark:text-[#f0b4ae] font-medium' : 'text-[#1f4e3d] dark:text-[#79b89f]'}>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 tabular-nums">{subCount}</td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className="px-2.5 py-1 border border-[#e4dfd6] dark:border-[#28302b] hover:bg-[#f2efe9] dark:hover:bg-[#1f2823] cursor-pointer"
                      >
                        History
                      </button>
                      {!isSelf && u.role !== 'admin' && (
                        u.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ user: u, nextStatus: 'suspended' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#c98882] text-[#8c2b24] dark:text-[#f0b4ae] cursor-pointer"
                          >
                            <UserX className="w-3 h-3" />
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingAction({ user: u, nextStatus: 'active' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
                          >
                            <UserCheck className="w-3 h-3" />
                            Reactivate
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Selected user submission history panel */}
      {selectedUser && (
        <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Submission history: {selectedUser.displayName}
              </h3>
              <p className="text-xs text-[#68706b] dark:text-[#939d97]">
                {selectedUser.email} · UID: <span className="font-mono">{selectedUser.uid}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="text-xs text-[#68706b] hover:text-[#1a1d1b] dark:hover:text-[#f1efe9] cursor-pointer"
            >
              Close
            </button>
          </div>
          {userHistory.length === 0 ? (
            <p className="text-xs text-[#68706b] dark:text-[#939d97]">
              This user has not submitted any flowers yet.
            </p>
          ) : (
            <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] text-xs">
              {userHistory.map((s) => (
                <div key={s.id} className="py-2.5 flex justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                      {s.commonName} <span className="italic font-normal text-[#68706b]">({s.scientificName})</span>
                    </div>
                    <div className="text-[#68706b] dark:text-[#939d97]">{s.country} · {s.createdAt.slice(0, 10)}</div>
                  </div>
                  <span className="font-mono uppercase text-[11px]">{s.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.nextStatus === 'suspended' ? 'Suspend user account?' : 'Reactivate user account?'}
        description={
          pendingAction?.nextStatus === 'suspended'
            ? `Suspending ${pendingAction.user.email} blocks them from submitting flowers, editing records, saving favorites, or accessing protected features. This action is logged.`
            : `Reactivating ${pendingAction?.user.email} restores normal registered user permissions. This action is logged.`
        }
        confirmLabel={pendingAction?.nextStatus === 'suspended' ? 'Suspend account' : 'Reactivate'}
        destructive={pendingAction?.nextStatus === 'suspended'}
        busy={busy}
        onCancel={() => setPendingAction(null)}
        onConfirm={() => void confirmStatusChange()}
      />
    </div>
  );
}
