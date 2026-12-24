import { FormEvent, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bookmark,
  CheckCircle2,
  KeyRound,
  Loader2,
  MailWarning,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { FlowerSubmission, UserProfileRecord } from '../types/flower';
import {
  deleteMyPendingSubmission,
  fetchMyUserProfile,
  finishTotpEnrollment,
  getEnrolledMfaCount,
  refreshUserSession,
  resendVerificationEmail,
  resubmitMySubmission,
  sendResetPasswordEmail,
  startTotpEnrollment,
  updateMyUserProfile,
} from '../lib/firebase';
import { formatCoordinates } from '../utils/catalog';

interface ProfileViewProps {
  user: User | null;
  isAdmin: boolean;
  favorites: string[];
  mySubmissions: FlowerSubmission[];
  onOpenAuth: () => void;
  onToggleFavorite: (speciesId: string) => void;
  onSelectSpeciesId: (speciesId: string) => void;
  onSubmissionMutated: () => void;
  onUserRefreshed: (user: User) => void;
  onNavigateAdmin?: () => void;
}

export function ProfileView({
  user,
  isAdmin,
  favorites,
  mySubmissions,
  onOpenAuth,
  onToggleFavorite,
  onSelectSpeciesId,
  onSubmissionMutated,
  onUserRefreshed,
  onNavigateAdmin,
}: ProfileViewProps) {
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [mfaSecret, setMfaSecret] = useState<Awaited<ReturnType<typeof startTotpEnrollment>>['secret'] | null>(null);
  const [mfaUrl, setMfaUrl] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);

  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName || user.email?.split('@')[0] || '');
    void fetchMyUserProfile(user).then((rec) => {
      if (rec) {
        setProfile(rec);
        setDisplayName(rec.displayName);
        setBio(rec.bio || '');
        setLocation(rec.location || '');
      }
    });
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-[680px] mx-auto px-5 sm:px-8 py-24 text-center space-y-5">
        <h1 className="font-serif text-3xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          Sign in to view your profile
        </h1>
        <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3]">
          Manage your account details, saved favorite flowers, email verification, and personal botanical submissions.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="h-10 px-6 text-xs font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
        >
          Sign in / Register
        </button>
      </div>
    );
  }

  const mfaCount = getEnrolledMfaCount(user);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await updateMyUserProfile(user, { displayName, bio, location });
      setNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    setError('');
    setNotice('');
    try {
      await resendVerificationEmail(user);
      setNotice('Verification link sent to your email inbox.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification email.');
    }
  };

  const handleRefreshVerification = async () => {
    setError('');
    setNotice('');
    try {
      const fresh = await refreshUserSession(user);
      onUserRefreshed(fresh);
      setNotice(fresh.emailVerified ? 'Email verified!' : 'Still awaiting verification — check your inbox.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh account status.');
    }
  };

  const handlePasswordReset = async () => {
    if (!user.email) return;
    setError('');
    setNotice('');
    try {
      await sendResetPasswordEmail(user.email);
      setNotice('A password reset link has been sent to your email address.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send password reset email.');
    }
  };

  const handleStartMfa = async () => {
    setError('');
    setNotice('');
    setMfaBusy(true);
    try {
      const res = await startTotpEnrollment(user);
      setMfaSecret(res.secret);
      setMfaUrl(res.otpAuthUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        msg.includes('operation-not-allowed') || msg.includes('multi-factor')
          ? 'TOTP multi-factor authentication requires enabling Identity Platform MFA in Firebase Console first.'
          : msg
      );
    } finally {
      setMfaBusy(false);
    }
  };

  const handleFinishMfa = async () => {
    if (!mfaSecret || !mfaCode.trim()) return;
    setError('');
    setMfaBusy(true);
    try {
      await finishTotpEnrollment(user, mfaSecret, mfaCode);
      setMfaSecret(null);
      setMfaUrl('');
      setMfaCode('');
      setNotice('Authenticator app multi-factor authentication enabled.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setMfaBusy(false);
    }
  };

  const handleDeleteSub = async (id: string) => {
    try {
      await deleteMyPendingSubmission(id);
      onSubmissionMutated();
      setNotice('Submission removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete submission.');
    }
  };

  const handleResubmit = async (id: string) => {
    try {
      await resubmitMySubmission(id, { description: editDesc });
      setEditingSubId(null);
      onSubmissionMutated();
      setNotice('Updated submission sent back for review.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update submission.');
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-16 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#e4dfd6] dark:border-[#28302b] pb-6">
        <div className="space-y-1.5">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#68706b] dark:text-[#939d97]">
            Account · {isAdmin ? 'Administrator' : 'Registered User'} · {profile?.status === 'suspended' ? 'Suspended' : 'Active'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            {displayName || user.email}
          </h1>
          <p className="text-xs text-[#68706b] dark:text-[#939d97]">{user.email}</p>
        </div>

        {isAdmin && onNavigateAdmin && (
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="h-10 px-5 text-xs font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
          >
            Open Admin Dashboard
          </button>
        )}
      </div>

      {!user.emailVerified && (
        <div className="border border-[#c9b478] bg-[#fbf7ec] dark:bg-[#242014] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#6b5314] dark:text-[#ebd48e]">
            <MailWarning className="w-4 h-4 shrink-0" />
            <span>Your email address is not yet verified. Verify it to submit flowers, upload media, or save favorites.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              className="px-3 py-1.5 bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
            >
              Resend link
            </button>
            <button
              type="button"
              onClick={() => void handleRefreshVerification()}
              className="px-3 py-1.5 border border-[#e4dfd6] dark:border-[#3e4640] text-[#1a1d1b] dark:text-[#f1efe9] cursor-pointer"
            >
              Refresh status
            </button>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="border border-[#c98882] bg-[#fbf1f0] dark:bg-[#2a1716] p-4 text-xs text-[#7a241e] dark:text-[#f0bab5]">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="border border-[#9bc0b0] bg-[#eff6f2] dark:bg-[#16251f] p-4 text-xs text-[#183d30] dark:text-[#b6dfd0]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Profile edit form */}
        <form onSubmit={handleSaveProfile} className="lg:col-span-7 border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-4">
          <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Personal profile
          </h2>
          <div className="space-y-1">
            <label htmlFor="prof-name" className="text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Display name
            </label>
            <input
              id="prof-name"
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full h-10 px-3 text-sm bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="prof-location" className="text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Location
            </label>
            <input
              id="prof-location"
              type="text"
              maxLength={100}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Country"
              className="w-full h-10 px-3 text-sm bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="prof-bio" className="text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Botanical interests / bio
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Regions or plant families you study…"
              className="w-full p-3 text-sm bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="h-10 px-5 text-xs font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] disabled:opacity-60 inline-flex items-center gap-2 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Save profile
          </button>
        </form>

        {/* Security & MFA card */}
        <section className="lg:col-span-5 border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-4">
          <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Account security
          </h2>
          <div className="space-y-2 text-xs text-[#4c534f] dark:text-[#c2c8c3]">
            <div className="flex items-center justify-between py-2 border-b border-[#e4dfd6] dark:border-[#28302b]">
              <span>Email verification</span>
              <span className="inline-flex items-center gap-1 font-medium text-[#1f4e3d] dark:text-[#79b89f]">
                {user.emailVerified ? <CheckCircle2 className="w-3.5 h-3.5" /> : <MailWarning className="w-3.5 h-3.5 text-[#9c7822]" />}
                {user.emailVerified ? 'Verified' : 'Unverified'}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#e4dfd6] dark:border-[#28302b]">
              <span>Multi-factor auth (TOTP)</span>
              <span className="inline-flex items-center gap-1 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                {mfaCount > 0 ? `${mfaCount} enrolled` : 'Not enabled'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handlePasswordReset()}
            className="w-full h-9 inline-flex items-center justify-center gap-2 text-xs font-medium border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] hover:bg-[#f2efe9] dark:hover:bg-[#1d2521] cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Send password reset email
          </button>

          {!mfaSecret ? (
            <button
              type="button"
              disabled={mfaBusy}
              onClick={() => void handleStartMfa()}
              className="w-full h-9 inline-flex items-center justify-center gap-2 text-xs font-medium border border-[#1f4e3d] dark:border-[#79b89f] text-[#1f4e3d] dark:text-[#79b89f] cursor-pointer"
            >
              {mfaBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Set up authenticator app (MFA)
            </button>
          ) : (
            <div className="space-y-2 border-t border-[#e4dfd6] dark:border-[#28302b] pt-3 text-xs">
              <p className="text-[#4c534f] dark:text-[#c2c8c3]">
                Add this secret URI to your authenticator app, then enter the 6-digit code:
              </p>
              <code className="block break-all p-2 bg-[#f5f2ec] dark:bg-[#0f1311] text-[10px]">
                {mfaUrl}
              </code>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="123456"
                  className="flex-1 h-9 px-3 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                />
                <button
                  type="button"
                  onClick={() => void handleFinishMfa()}
                  className="px-4 h-9 bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
                >
                  Verify
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Saved Favorites */}
      <section className="space-y-4 border-t border-[#e4dfd6] dark:border-[#28302b] pt-8">
        <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          Saved favorites ({favorites.length})
        </h2>
        {favorites.length === 0 ? (
          <p className="text-xs text-[#68706b] dark:text-[#939d97]">
            You have not bookmarked any flowers yet. Browse the encyclopedia to save species.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {favorites.map((id) => (
              <div
                key={id}
                className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] px-4 py-3 flex items-center justify-between gap-2 text-xs"
              >
                <button
                  type="button"
                  onClick={() => onSelectSpeciesId(id)}
                  className="inline-flex items-center gap-2 font-medium text-[#1a1d1b] dark:text-[#f1efe9] hover:text-[#1f4e3d] dark:hover:text-[#79b89f] truncate cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5 shrink-0" fill="currentColor" />
                  <span className="truncate">{id.replace(/-/g, ' ')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(id)}
                  aria-label={`Remove ${id} from favorites`}
                  className="text-[#68706b] hover:text-[#9e332c] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Personal Submissions */}
      <section className="space-y-4 border-t border-[#e4dfd6] dark:border-[#28302b] pt-8">
        <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          Your submissions ({mySubmissions.length})
        </h2>
        {mySubmissions.length === 0 ? (
          <p className="text-xs text-[#68706b] dark:text-[#939d97]">
            You have not submitted any sightings yet.
          </p>
        ) : (
          <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18]">
            {mySubmissions.map((sub) => {
              const editable = sub.status === 'pending' || sub.status === 'needs_correction';
              return (
                <div key={sub.id} className="p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-sm text-[#1a1d1b] dark:text-[#f1efe9]">
                        {sub.commonName} <span className="italic font-normal text-[#68706b]">({sub.scientificName})</span>
                      </div>
                      <div className="text-[#68706b] dark:text-[#939d97]">
                        {sub.locationName}, {sub.country} · {formatCoordinates(sub.latitude, sub.longitude)}
                      </div>
                    </div>
                    <span className="font-mono uppercase tracking-wider text-[11px]">
                      {sub.status.replace('_', ' ')}
                    </span>
                  </div>
                  {sub.reviewNotes && (
                    <p className="text-[#4c534f] dark:text-[#c2c8c3] bg-[#f5f2ec] dark:bg-[#121714] p-2.5">
                      Moderator feedback: {sub.reviewNotes}
                    </p>
                  )}
                  {editingSubId === sub.id ? (
                    <div className="space-y-2 pt-1">
                      <textarea
                        rows={2}
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        className="w-full p-2 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void handleResubmit(sub.id)}
                          className="px-3 py-1.5 bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] cursor-pointer"
                        >
                          Save & resubmit
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSubId(null)}
                          className="px-3 py-1.5 border border-[#e4dfd6] dark:border-[#28302b] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : editable ? (
                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubId(sub.id);
                          setEditDesc(sub.description);
                        }}
                        className="text-[#1f4e3d] dark:text-[#79b89f] hover:underline cursor-pointer"
                      >
                        Edit / resubmit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSub(sub.id)}
                        className="text-[#8c2b24] dark:text-[#f0b4ae] hover:underline cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
