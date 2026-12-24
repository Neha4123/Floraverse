import { FormEvent, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { fetchAdminSiteSettings, saveAdminSiteSettings } from '../../lib/botanicalApi';
import { saveSiteSettingsInDb } from '../../lib/firebase';

interface AdminSettingsSectionProps {
  currentAdmin: User;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdminSettingsSection({
  currentAdmin,
  onNotify,
}: AdminSettingsSectionProps) {
  const [siteName, setSiteName] = useState('Floraverse');
  const [requireEmailVerification, setRequireEmailVerification] = useState(true);
  const [autoApproveSubmissions, setAutoApproveSubmissions] = useState(false);
  const [allowUser3DUploads, setAllowUser3DUploads] = useState(true);
  const [maxPhotoSizeMB, setMaxPhotoSizeMB] = useState(5);
  const [maxModelSizeMB, setMaxModelSizeMB] = useState(25);
  const [defaultImportBatchSize, setDefaultImportBatchSize] = useState(25);
  const [announcement, setAnnouncement] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAdminSiteSettings(currentAdmin)
      .then((res) => {
        if (cancelled) return;
        if (typeof res.siteName === 'string') setSiteName(res.siteName);
        if (typeof res.requireEmailVerification === 'boolean') setRequireEmailVerification(res.requireEmailVerification);
        if (typeof res.autoApproveSubmissions === 'boolean') setAutoApproveSubmissions(res.autoApproveSubmissions);
        if (typeof res.allowUser3DUploads === 'boolean') setAllowUser3DUploads(res.allowUser3DUploads);
        if (typeof res.maxPhotoSizeMB === 'number') setMaxPhotoSizeMB(res.maxPhotoSizeMB);
        if (typeof res.maxModelSizeMB === 'number') setMaxModelSizeMB(res.maxModelSizeMB);
        if (typeof res.defaultImportBatchSize === 'number') setDefaultImportBatchSize(res.defaultImportBatchSize);
        if (typeof res.announcement === 'string') setAnnouncement(res.announcement);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currentAdmin]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      siteName,
      requireEmailVerification,
      autoApproveSubmissions,
      allowUser3DUploads,
      maxPhotoSizeMB,
      maxModelSizeMB,
      defaultImportBatchSize,
      announcement,
    };
    try {
      await Promise.all([
        saveAdminSiteSettings(currentAdmin, payload),
        saveSiteSettingsInDb(payload, currentAdmin).catch(() => {}),
      ]);
      onNotify('Website settings saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save settings.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <form
        onSubmit={handleSave}
        className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] p-6 space-y-5 text-xs"
      >
        <h3 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          Website & moderation configuration
        </h3>

        <label className="block space-y-1">
          <span className="font-medium">Site display name</span>
          <input
            type="text"
            value={siteName}
            onChange={(e) => setSiteName(e.target.value)}
            className="w-full h-9 px-3 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
          />
        </label>

        <div className="space-y-2.5 pt-1">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={requireEmailVerification}
              onChange={(e) => setRequireEmailVerification(e.target.checked)}
              className="accent-[#1f4e3d] dark:accent-[#79b89f]"
            />
            Require verified email before submitting flowers or saving favorites
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoApproveSubmissions}
              onChange={(e) => setAutoApproveSubmissions(e.target.checked)}
              className="accent-[#1f4e3d] dark:accent-[#79b89f]"
            />
            Auto-approve trusted submissions (disabled in enforcement rules — all new submissions start as Pending for manual review)
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={allowUser3DUploads}
              onChange={(e) => setAllowUser3DUploads(e.target.checked)}
              className="accent-[#1f4e3d] dark:accent-[#79b89f]"
            />
            Allow verified users to attach optional GLB/GLTF 3D models to submissions
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1">
            <span>Max photo size (MB)</span>
            <input
              type="number"
              min={1}
              max={20}
              value={maxPhotoSizeMB}
              onChange={(e) => setMaxPhotoSizeMB(Number(e.target.value) || 5)}
              className="w-full h-9 px-3 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b] tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span>Max 3D model size (MB)</span>
            <input
              type="number"
              min={1}
              max={50}
              value={maxModelSizeMB}
              onChange={(e) => setMaxModelSizeMB(Number(e.target.value) || 25)}
              className="w-full h-9 px-3 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b] tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span>Default sync batch</span>
            <input
              type="number"
              min={1}
              max={200}
              value={defaultImportBatchSize}
              onChange={(e) => setDefaultImportBatchSize(Number(e.target.value) || 25)}
              className="w-full h-9 px-3 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b] tabular-nums"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span>Optional announcement banner</span>
          <input
            type="text"
            maxLength={300}
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
            placeholder="Leave empty to hide"
            className="w-full h-9 px-3 bg-[#faf8f4] dark:bg-[#0f1311] border border-[#e4dfd6] dark:border-[#28302b]"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="h-9 px-5 bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          Save settings
        </button>
      </form>

      <section className="border border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#141a17] p-6 space-y-2 text-xs text-[#4c534f] dark:text-[#c2c8c3]">
        <h3 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          Administrator setup checklist (no secrets stored in app)
        </h3>
        <ul className="list-disc pl-5 space-y-1.5 leading-relaxed">
          <li>Enable <strong>Email/Password</strong> and <strong>Google</strong> sign-in providers in Firebase Console → Authentication → Sign-in method.</li>
          <li>Enable <strong>Firebase Storage</strong> and deploy <code>storage.rules</code> from the project root to enforce photo (5 MB) and GLB/GLTF (25 MB) limits.</li>
          <li>For custom-claim RBAC on a user-owned/upgraded Firebase project, run <code>npx tsx scripts/set-admin-claim.ts neha.r.connect@gmail.com</code> locally with Application Default Credentials after email verification.</li>
          <li>Optionally enable TOTP Multi-Factor Authentication under Firebase Authentication → Settings.</li>
        </ul>
      </section>
    </div>
  );
}
