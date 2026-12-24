import { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { AlertCircle, Box, Check, ExternalLink, X } from 'lucide-react';
import type { FlowerSubmission, SubmissionStatus } from '../../types/flower';
import { createSpeciesAdmin } from '../../lib/botanicalApi';
import { formatCoordinates } from '../../utils/catalog';
import { validateModerationDecision } from '../../utils/validation';

interface AdminSubmissionsSectionProps {
  currentAdmin: User;
  submissions: FlowerSubmission[];
  onModerate: (submissionId: string, nextStatus: SubmissionStatus, notes: string) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

type FilterStatus = 'all' | SubmissionStatus;

const REGION_TO_CONTINENT: Record<string, string> = {
  'East Asia': 'Asia',
  'South Asia': 'Asia',
  Europe: 'Europe',
  'North America': 'North America',
  'South America': 'South America',
  Africa: 'Africa',
  Oceania: 'Oceania',
};

const STATUS_BADGE_MAP: Record<SubmissionStatus, { label: string; className: string }> = {
  pending: {
    label: 'Pending review',
    className:
      'border border-[#d8bd7c] dark:border-[#6e5b2e] bg-[#fbf7ec] dark:bg-[#231f13] text-[#5c4412] dark:text-[#ead294]',
  },
  needs_correction: {
    label: 'Needs correction',
    className:
      'border border-[#d49d6a] dark:border-[#734a26] bg-[#fcf3ea] dark:bg-[#261b12] text-[#703c10] dark:text-[#f0c092]',
  },
  approved: {
    label: 'Approved',
    className:
      'border border-[#9bc0b0] dark:border-[#3d6b57] bg-[#eff6f2] dark:bg-[#16251f] text-[#183d30] dark:text-[#b6dfd0]',
  },
  rejected: {
    label: 'Rejected',
    className:
      'border border-[#c98882] dark:border-[#6e332e] bg-[#fbf1f0] dark:bg-[#2a1716] text-[#7a241e] dark:text-[#f0bab5]',
  },
};

export function AdminSubmissionsSection({
  currentAdmin,
  submissions,
  onModerate,
  onNotify,
}: AdminSubmissionsSectionProps) {
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [promoteToCatalog, setPromoteToCatalog] = useState(true);

  const counts = useMemo(
    () => ({
      all: submissions.length,
      pending: submissions.filter((s) => s.status === 'pending').length,
      needs_correction: submissions.filter((s) => s.status === 'needs_correction').length,
      approved: submissions.filter((s) => s.status === 'approved').length,
      rejected: submissions.filter((s) => s.status === 'rejected').length,
    }),
    [submissions]
  );

  const visible = useMemo(
    () => (filter === 'all' ? submissions : submissions.filter((s) => s.status === filter)),
    [submissions, filter]
  );

  const handleAction = async (item: FlowerSubmission, nextStatus: SubmissionStatus) => {
    const note = (
      notesById[item.id] ??
      (item.status === 'pending' ? '' : item.reviewNotes ?? '')
    ).trim();
    const check = validateModerationDecision({
      currentStatus: item.status,
      nextStatus,
      notes: note,
      isAdmin: true,
    });
    if (!check.valid) {
      setErrorById((prev) => ({
        ...prev,
        [item.id]: check.error || 'Please provide valid moderation feedback.',
      }));
      onNotify(check.error || 'Please provide valid moderation feedback.', true);
      window.requestAnimationFrame(() => {
        document.getElementById(`mod-note-${item.id}`)?.focus();
      });
      return;
    }

    setErrorById((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setBusyId(item.id);
    try {
      await onModerate(item.id, nextStatus, note);
      if (nextStatus === 'approved' && promoteToCatalog) {
        try {
          await createSpeciesAdmin(currentAdmin, {
            commonName: item.commonName,
            scientificName: item.scientificName,
            family: item.family,
            country: item.country,
            continent: REGION_TO_CONTINENT[item.region] || 'Europe',
            description: item.description,
            photoUrl: item.imageUrl,
            photoAttribution: item.submitterName,
            photoLicense: 'Community Contribution',
            modelUrl: item.model3DUrl || null,
            latitude: item.latitude,
            longitude: item.longitude,
          });
          onNotify(`Approved and published ${item.scientificName} to the global catalog.`);
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (/already exists|409|duplicate/i.test(msg)) {
            onNotify(`Submission approved (${item.scientificName} is already present in the catalog).`);
          } else {
            onNotify(
              `Submission approved, but automatic catalog publishing failed: ${msg || 'please publish manually.'}`,
              true
            );
          }
        }
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update submission.', true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: 'pending', label: `Pending (${counts.pending})` },
              { id: 'needs_correction', label: `Corrections (${counts.needs_correction})` },
              { id: 'approved', label: `Approved (${counts.approved})` },
              { id: 'rejected', label: `Rejected (${counts.rejected})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={filter === t.id}
              onClick={() => setFilter(t.id)}
              className={`px-3.5 py-2 text-xs font-medium border cursor-pointer tabular-nums ${
                filter === t.id
                  ? 'bg-[#1f4e3d] text-white border-[#1f4e3d] dark:bg-[#79b89f] dark:text-[#0f1311]'
                  : 'border-[#e4dfd6] dark:border-[#28302b] text-[#4c534f] dark:text-[#c2c8c3]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#4c534f] dark:text-[#c2c8c3] cursor-pointer">
          <input
            type="checkbox"
            checked={promoteToCatalog}
            onChange={(e) => setPromoteToCatalog(e.target.checked)}
            className="accent-[#1f4e3d] dark:accent-[#79b89f]"
          />
          Auto-publish approved sightings to catalog
        </label>
      </div>

      {visible.length === 0 ? (
        <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] py-14 text-center text-xs text-[#68706b] dark:text-[#939d97]">
          No community submissions match this status filter.
        </div>
      ) : (
        <div className="space-y-5">
          {visible.map((item) => {
            const busy = busyId === item.id;
            const badge = STATUS_BADGE_MAP[item.status] || STATUS_BADGE_MAP.pending;
            const noteError = errorById[item.id];
            const safeModelUrl =
              item.model3DUrl && item.model3DUrl.startsWith('https://') ? item.model3DUrl : null;
            return (
              <article
                key={item.id}
                className="border border-[#e4dfd6] dark:border-[#28302b] bg-white dark:bg-[#161b18] grid grid-cols-1 md:grid-cols-12 overflow-hidden"
              >
                <div className="md:col-span-4 aspect-[4/3] md:aspect-auto bg-[#efeae2] dark:bg-[#1a211d]">
                  <img
                    src={item.imageUrl}
                    alt={`${item.commonName} submitted by ${item.submitterName}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:col-span-8 p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                          {item.commonName}
                        </h3>
                        <p className="text-xs italic text-[#4c534f] dark:text-[#c2c8c3]">
                          {item.scientificName} · {item.family}
                        </p>
                      </div>
                      <span
                        className={`font-mono text-[10px] uppercase tracking-wider px-2 py-1 ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-xs text-[#4c534f] dark:text-[#c2c8c3] leading-relaxed">
                      {item.description}
                    </p>

                    <div className="text-[11px] text-[#68706b] dark:text-[#939d97] flex flex-wrap gap-x-4 gap-y-1">
                      <span>{item.locationName}, {item.country}</span>
                      <span className="font-mono tabular-nums">{formatCoordinates(item.latitude, item.longitude)}</span>
                      <span>{item.climate} · {item.color} · {item.flowerType}</span>
                      <span>By {item.submitterName} · {item.createdAt.slice(0, 10)}</span>
                    </div>

                    {item.reviewNotes && (
                      <div className="text-[11px] text-[#4c534f] dark:text-[#c2c8c3] bg-[#f5f2ec] dark:bg-[#121714] border-l-2 border-[#bfa46f] px-3 py-2">
                        <span className="font-medium">
                          {item.status === 'rejected'
                            ? 'Rejection reason: '
                            : item.status === 'needs_correction'
                              ? 'Correction requested: '
                              : 'Previous review note: '}
                        </span>
                        {item.reviewNotes}
                      </div>
                    )}

                    {safeModelUrl && (
                      <a
                        href={safeModelUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs text-[#1f4e3d] dark:text-[#79b89f] hover:underline"
                      >
                        <Box className="w-3.5 h-3.5" />
                        Attached 3D model (GLB/GLTF)
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  <div className="border-t border-[#e4dfd6] dark:border-[#28302b] pt-4 space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id={`mod-note-${item.id}`}
                        type="text"
                        maxLength={500}
                        value={
                          notesById[item.id] ??
                          (item.status === 'pending' ? '' : item.reviewNotes ?? '')
                        }
                        onChange={(e) => {
                          setNotesById((p) => ({ ...p, [item.id]: e.target.value }));
                          if (errorById[item.id]) {
                            setErrorById((p) => {
                              const next = { ...p };
                              delete next[item.id];
                              return next;
                            });
                          }
                        }}
                        placeholder="Required for Reject / Corrections: explain reason (min 5 chars)…"
                        className={`flex-1 h-9 px-3 text-xs bg-[#faf8f4] dark:bg-[#0f1311] border ${
                          noteError
                            ? 'border-[#b44332] dark:border-[#d46f62]'
                            : 'border-[#e4dfd6] dark:border-[#28302b]'
                        }`}
                      />
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy || item.status === 'approved'}
                          onClick={() => void handleAction(item, 'approved')}
                          className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium bg-[#1f4e3d] text-white dark:bg-[#79b89f] dark:text-[#0f1311] disabled:opacity-45 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={busy || item.status === 'needs_correction'}
                          onClick={() => void handleAction(item, 'needs_correction')}
                          className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium border border-[#c9b478] text-[#6b5314] dark:text-[#ebd48e] disabled:opacity-45 cursor-pointer"
                        >
                          <AlertCircle className="w-3.5 h-3.5" />
                          Corrections
                        </button>
                        <button
                          type="button"
                          disabled={busy || item.status === 'rejected'}
                          onClick={() => void handleAction(item, 'rejected')}
                          className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium border border-[#c98882] text-[#8c2b24] dark:text-[#f0b4ae] disabled:opacity-45 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>
                    {noteError && (
                      <p role="alert" className="text-[11px] text-[#a32e27] dark:text-[#f0a59f]">
                        {noteError}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
