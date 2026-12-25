import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { AlertCircle, Box, Check, ImagePlus, Loader2, Upload } from 'lucide-react';
import {
  CLIMATES,
  COLORS,
  FLOWER_TYPES,
  FlowerSubmission,
  REGIONS,
  SubmissionStatus,
} from '../types/flower';
import { createSubmissionRecord, uploadSubmissionModel3D, uploadSubmissionPhoto } from '../lib/firebase';
import {
  sanitizeImageFile,
  sanitizeModel3DFile,
  SubmissionDraftInput,
  validateSubmissionDraft,
} from '../utils/validation';
import {
  analyzeImageUrlSafe,
  analyzeUploadedImageFile,
  type ExtractedPhotoPalette,
} from '../three/photoTo3D';
import { Flower3DViewer } from './Flower3DViewer';

interface SubmitFlowerViewProps {
  user: User | null;
  theme?: 'light' | 'dark';
  onOpenAuth: () => void;
  onSubmissionCreated: (submission: FlowerSubmission) => void;
  mySubmissions: FlowerSubmission[];
  onNavigateProfile?: () => void;
}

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

const INITIAL_DRAFT: SubmissionDraftInput = {
  commonName: '',
  scientificName: '',
  family: '',
  description: '',
  country: '',
  region: 'Europe',
  climate: 'Temperate',
  color: 'Blue',
  flowerType: 'Wildflower',
  locationName: '',
  imageUrl: '',
  latitude: '',
  longitude: '',
  hasLocalFile: false,
};

const FIELD_INPUT_IDS: Record<string, string> = {
  commonName: 'sub-common',
  scientificName: 'sub-scientific',
  family: 'sub-family',
  country: 'sub-country',
  region: 'sub-region',
  climate: 'sub-climate',
  color: 'sub-color',
  flowerType: 'sub-type',
  locationName: 'sub-location',
  latitude: 'sub-lat',
  longitude: 'sub-lng',
  description: 'sub-desc',
  imageUrl: 'sub-url',
};

const FIELD_LABELS: Record<string, string> = {
  commonName: 'Common name',
  scientificName: 'Scientific name',
  family: 'Botanical family',
  country: 'Country',
  region: 'Region',
  climate: 'Climate',
  color: 'Primary color',
  flowerType: 'Flower type',
  locationName: 'Specific location',
  latitude: 'Latitude',
  longitude: 'Longitude',
  description: 'Field description',
  imageUrl: 'Photograph or https:// URL',
};

export function SubmitFlowerView({
  user,
  theme = 'light',
  onOpenAuth,
  onSubmissionCreated,
  mySubmissions,
  onNavigateProfile,
}: SubmitFlowerViewProps) {
  const [draft, setDraft] = useState<SubmissionDraftInput>(INITIAL_DRAFT);
  const [file, setFile] = useState<File | null>(null);
  const [modelFile, setModelFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [extractedPalette, setExtractedPalette] = useState<ExtractedPhotoPalette | null>(null);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [expanded3DSubId, setExpanded3DSubId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [validationSummary, setValidationSummary] = useState<string>('');
  const [submitError, setSubmitError] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState('');
  const submissionsRef = useRef<HTMLElement | null>(null);
  const statusRef = useRef<HTMLDivElement | null>(null);

  // Extract floral colours safely when a user pastes an https:// image URL (no local file)
  useEffect(() => {
    if (file) return;
    const url = draft.imageUrl.trim();
    if (!url.startsWith('https://')) {
      setExtractedPalette(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setAnalyzingPhoto(true);
      void analyzeImageUrlSafe(url, true)
        .then((palette) => {
          if (cancelled) return;
          setExtractedPalette(palette);
          if (palette) {
            setDraft((prev) => ({ ...prev, color: palette.nearestColorName }));
          }
        })
        .finally(() => {
          if (!cancelled) setAnalyzingPhoto(false);
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft.imageUrl, file]);

  const handleField = (key: keyof SubmissionDraftInput, value: string) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (validationSummary) setValidationSummary('');
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const err = sanitizeImageFile(picked);
    if (err) {
      setErrors((prev) => ({ ...prev, imageUrl: err }));
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(picked);
    const localUrl = URL.createObjectURL(picked);
    setPreviewUrl(localUrl);
    setDraft((prev) => ({ ...prev, hasLocalFile: true }));
    setValidationSummary('');
    setErrors((prev) => {
      const next = { ...prev };
      delete next.imageUrl;
      return next;
    });
    setAnalyzingPhoto(true);
    void analyzeUploadedImageFile(picked)
      .then((palette) => {
        setExtractedPalette(palette);
        if (palette) {
          setDraft((prev) => ({ ...prev, color: palette.nearestColorName }));
        }
      })
      .finally(() => {
        setAnalyzingPhoto(false);
      });
  };

  const handleModelFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    const err = sanitizeModel3DFile(picked);
    if (err) {
      setErrors((prev) => ({ ...prev, model3D: err }));
      return;
    }
    setModelFile(picked);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.model3D;
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSuccessMessage('');
    setValidationSummary('');

    if (!user) {
      onOpenAuth();
      return;
    }

    if (!user.emailVerified) {
      setSubmitError(
        'Please verify your email address before submitting a flower sighting. Check your inbox or visit your Profile page to resend the verification link.'
      );
      window.requestAnimationFrame(() =>
        statusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      );
      return;
    }

    const validation = validateSubmissionDraft(draft);
    if (!validation.valid) {
      setErrors(validation.errors);
      const invalidKeys = Object.keys(validation.errors);
      const labels = invalidKeys.map((k) => FIELD_LABELS[k] || k).join(', ');
      setValidationSummary(
        `Please fix ${invalidKeys.length} required ${invalidKeys.length === 1 ? 'field' : 'fields'}: ${labels}.`
      );
      const firstId = invalidKeys.map((k) => FIELD_INPUT_IDS[k]).find(Boolean);
      if (firstId) {
        window.requestAnimationFrame(() => {
          const el = document.getElementById(firstId);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el?.focus();
        });
      }
      return;
    }

    setSubmitting(true);
    try {
      let finalImageUrl = draft.imageUrl.trim();
      if (file) {
        setSubmitStage('Uploading photograph…');
        finalImageUrl = await uploadSubmissionPhoto(file, user.uid);
      }
      let finalModelUrl: string | undefined;
      if (modelFile) {
        setSubmitStage('Uploading 3D model…');
        finalModelUrl = await uploadSubmissionModel3D(modelFile, user.uid);
      }

      const payload = {
        commonName: draft.commonName.trim(),
        scientificName: draft.scientificName.trim(),
        family: draft.family.trim(),
        description: draft.description.trim(),
        country: draft.country.trim(),
        region: draft.region as FlowerSubmission['region'],
        climate: draft.climate as FlowerSubmission['climate'],
        color: draft.color as FlowerSubmission['color'],
        flowerType: draft.flowerType as FlowerSubmission['flowerType'],
        locationName: draft.locationName.trim(),
        imageUrl: finalImageUrl,
        ...(finalModelUrl ? { model3DUrl: finalModelUrl } : {}),
        latitude: Number(draft.latitude),
        longitude: Number(draft.longitude),
      };

      setSubmitStage('Saving submission…');
      const id = await createSubmissionRecord(user, payload);
      const now = new Date().toISOString();
      onSubmissionCreated({
        id,
        ...payload,
        status: 'pending',
        submittedBy: user.uid,
        submitterName: user.displayName || user.email?.split('@')[0] || 'Contributor',
        createdAt: now,
        updatedAt: now,
      });

      const submittedName = payload.commonName;
      setDraft(INITIAL_DRAFT);
      setFile(null);
      setModelFile(null);
      setExtractedPalette(null);
      setExpanded3DSubId(id);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl('');
      }
      setErrors({});
      setValidationSummary('');
      setSuccessMessage(
        `"${submittedName}" has been submitted for curator review (status: Pending). You can see it in "Your submissions" below.`
      );
      window.requestAnimationFrame(() =>
        submissionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Submission could not be completed.';
      if (msg.includes('storage/')) {
        setSubmitError(
          'File upload failed because cloud storage is not configured yet. Try pasting an https:// image URL or finishing your Supabase Storage setup.'
        );
      } else if (msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied')) {
        setSubmitError(
          'Your submission was blocked by database permissions. Please confirm your email is verified and your account is active, then try again.'
        );
      } else {
        setSubmitError(msg);
      }
      window.requestAnimationFrame(() =>
        statusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      );
    } finally {
      setSubmitting(false);
      setSubmitStage('');
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-8 space-y-12">
      <div className="space-y-2 border-b border-[#e4dfd6] dark:border-[#28302b] pb-8">
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
          Submit a botanical sighting
        </h1>
        <p className="text-sm text-[#4c534f] dark:text-[#c2c8c3] max-w-2xl">
          Share a documented flower observation with its native location, climate zone, and photograph. Every entry passes through curator review before entering the public encyclopedia.
        </p>
      </div>

      {!user && (
        <div className="border border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#161b18] p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-serif text-lg font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Sign in required to publish
            </h2>
            <p className="text-xs text-[#4c534f] dark:text-[#c2c8c3] mt-1">
              You can draft details below, or sign in now to upload photographs and track review status.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-5 py-2.5 text-sm font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in / Register
          </button>
        </div>
      )}

      {user && !user.emailVerified && (
        <div
          role="alert"
          className="border border-[#d8bd7c] dark:border-[#6e5b2e] bg-[#fbf7ec] dark:bg-[#231f13] p-4 flex items-start gap-3 text-sm text-[#5c4412] dark:text-[#ead294]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Please verify your email address before submitting a sighting. Open the link sent to{' '}
            <strong>{user.email}</strong> or visit your Profile page to resend it.
          </span>
        </div>
      )}

      <div ref={statusRef} className="space-y-3 empty:hidden">
        {successMessage && (
          <div
            role="status"
            className="border border-[#9bc0b0] dark:border-[#3d6b57] bg-[#eff6f2] dark:bg-[#16251f] p-4 flex items-center gap-3 text-sm text-[#183d30] dark:text-[#b6dfd0]"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="border border-[#c98882] dark:border-[#6e332e] bg-[#fbf1f0] dark:bg-[#2a1716] p-4 flex items-start gap-3 text-sm text-[#7a241e] dark:text-[#f0bab5]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-8" noValidate>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-1.5">
            <label htmlFor="sub-common" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Common name *
            </label>
            <input
              id="sub-common"
              type="text"
              value={draft.commonName}
              onChange={(e) => handleField('commonName', e.target.value)}
              placeholder="e.g. Alpine Gentian"
              className="w-full h-11 px-3.5 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            />
            {errors.commonName && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.commonName}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sub-scientific" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Scientific name *
            </label>
            <input
              id="sub-scientific"
              type="text"
              value={draft.scientificName}
              onChange={(e) => handleField('scientificName', e.target.value)}
              placeholder="e.g. Gentiana acaulis"
              className="w-full h-11 px-3.5 text-sm italic bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            />
            {errors.scientificName && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.scientificName}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sub-family" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Botanical family *
            </label>
            <input
              id="sub-family"
              type="text"
              value={draft.family}
              onChange={(e) => handleField('family', e.target.value)}
              placeholder="e.g. Gentianaceae"
              className="w-full h-11 px-3.5 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            />
            {errors.family && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.family}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sub-country" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Country *
            </label>
            <input
              id="sub-country"
              type="text"
              value={draft.country}
              onChange={(e) => handleField('country', e.target.value)}
              placeholder="e.g. Austria"
              className="w-full h-11 px-3.5 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
            />
            {errors.country && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.country}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-region" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Region
              </label>
              <select
                id="sub-region"
                value={draft.region}
                onChange={(e) => handleField('region', e.target.value)}
                className="w-full h-11 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
              >
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sub-climate" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Climate
              </label>
              <select
                id="sub-climate"
                value={draft.climate}
                onChange={(e) => handleField('climate', e.target.value)}
                className="w-full h-11 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
              >
                {CLIMATES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-color" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Primary color
              </label>
              <select
                id="sub-color"
                value={draft.color}
                onChange={(e) => handleField('color', e.target.value)}
                className="w-full h-11 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
              >
                {COLORS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sub-type" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Flower type
              </label>
              <select
                id="sub-type"
                value={draft.flowerType}
                onChange={(e) => handleField('flowerType', e.target.value)}
                className="w-full h-11 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
              >
                {FLOWER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sub-location" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
              Specific location *
            </label>
            <input
              id="sub-location"
              type="text"
              value={draft.locationName}
              onChange={(e) => handleField('locationName', e.target.value)}
              placeholder="e.g. Karwendel Alpine Meadow"
              className="w-full h-11 px-3.5 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
            />
            {errors.locationName && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.locationName}</p>}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="sub-lat" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Latitude *
              </label>
              <input
                id="sub-lat"
                type="number"
                step="any"
                value={draft.latitude}
                onChange={(e) => handleField('latitude', e.target.value)}
                placeholder="47.41"
                className="w-full h-11 px-3.5 text-sm font-mono tabular-nums bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
              />
              {errors.latitude && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.latitude}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="sub-lng" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Longitude *
              </label>
              <input
                id="sub-lng"
                type="number"
                step="any"
                value={draft.longitude}
                onChange={(e) => handleField('longitude', e.target.value)}
                placeholder="11.44"
                className="w-full h-11 px-3.5 text-sm font-mono tabular-nums bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
              />
              {errors.longitude && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.longitude}</p>}
            </div>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <label htmlFor="sub-desc" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Field description & habitat notes *
          </label>
          <textarea
            id="sub-desc"
            rows={4}
            value={draft.description}
            onChange={(e) => handleField('description', e.target.value)}
            placeholder="Describe petal morphology, soil conditions, elevation, and observed pollinators..."
            className="w-full p-3.5 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9] focus:outline-none focus:border-[#1f4e3d] dark:focus:border-[#79b89f]"
          />
          {errors.description && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.description}</p>}
        </div>

        {/* Image Upload or URL */}
        <div className="space-y-6 border-t border-[#e4dfd6] dark:border-[#28302b] pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <label htmlFor="sub-file" className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Upload specimen photograph (JPEG, PNG, WebP · max 5 MB)
              </label>
              <label
                htmlFor="sub-file"
                className="flex items-center justify-center gap-2 border border-dashed border-[#bfb8ac] dark:border-[#3c4640] bg-white dark:bg-[#161b18] py-8 px-4 text-sm text-[#4c534f] dark:text-[#c2c8c3] hover:border-[#1f4e3d] dark:hover:border-[#79b89f] cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4" />
                <span>{file ? file.name : 'Choose photograph'}</span>
              </label>
              <input
                id="sub-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
              <div className="space-y-1.5 pt-2">
                <label htmlFor="sub-url" className="block text-xs text-[#68706b] dark:text-[#939d97]">
                  Or paste an https:// image URL
                </label>
                <input
                  id="sub-url"
                  type="url"
                  value={draft.imageUrl}
                  onChange={(e) => handleField('imageUrl', e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 text-sm bg-white dark:bg-[#161b18] border border-[#e4dfd6] dark:border-[#28302b] text-[#1a1d1b] dark:text-[#f1efe9]"
                />
              </div>
              {errors.imageUrl && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.imageUrl}</p>}
              <div className="space-y-1.5 pt-2 border-t border-[#e4dfd6] dark:border-[#28302b]">
                <label htmlFor="sub-model3d" className="block text-xs text-[#68706b] dark:text-[#939d97]">
                  Optional 3D model (.glb or .gltf · max 25 MB)
                </label>
                <input
                  id="sub-model3d"
                  type="file"
                  accept=".glb,.gltf"
                  onChange={handleModelFileChange}
                  className="block w-full text-xs text-[#4c534f] dark:text-[#c2c8c3] file:mr-3 file:py-1.5 file:px-3 file:border file:border-[#e4dfd6] dark:file:border-[#28302b] file:bg-white dark:file:bg-[#161b18] file:text-xs"
                />
                {modelFile && (
                  <p className="text-[11px] text-[#1f4e3d] dark:text-[#79b89f]">
                    Attached 3D model: {modelFile.name}
                  </p>
                )}
                {errors.model3D && <p className="text-xs text-[#a32e27] dark:text-[#f0a59f]">{errors.model3D}</p>}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                Photo preview
              </span>
              <div className="aspect-[4/3] w-full border border-[#e4dfd6] dark:border-[#28302b] bg-[#f2efe9] dark:bg-[#19201c] overflow-hidden flex items-center justify-center">
                {previewUrl || draft.imageUrl.startsWith('https://') ? (
                  <img
                    src={previewUrl || draft.imageUrl}
                    alt="Submission preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-[#68706b] dark:text-[#939d97] text-xs">
                    <ImagePlus className="w-6 h-6 stroke-[1.5]" />
                    <span>Upload a flower photo to preview & convert to 3D</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {(previewUrl || draft.imageUrl.startsWith('https://') || draft.commonName.trim() || draft.scientificName.trim()) && (
            <div className="space-y-2.5 pt-2" data-testid="upload-instant-3d-section">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4c534f] dark:text-[#c2c8c3]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                  <Box className="w-3.5 h-3.5 text-[#1f4e3d] dark:text-[#79b89f]" />
                  Instant 3D model conversion
                </span>
                {analyzingPhoto ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#68706b] dark:text-[#939d97]">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    Extracting photo colours…
                  </span>
                ) : extractedPalette ? (
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px]">
                    <span
                      className="w-2.5 h-2.5 border border-black/15 dark:border-white/20"
                      style={{ backgroundColor: extractedPalette.petalBase }}
                      title={`Base ${extractedPalette.petalBase}`}
                    />
                    <span
                      className="w-2.5 h-2.5 border border-black/15 dark:border-white/20"
                      style={{ backgroundColor: extractedPalette.petalTip }}
                      title={`Tip ${extractedPalette.petalTip}`}
                    />
                    <span
                      className="w-2.5 h-2.5 border border-black/15 dark:border-white/20"
                      style={{ backgroundColor: extractedPalette.centerColor }}
                      title={`Center ${extractedPalette.centerColor}`}
                    />
                    <span className="text-[#1f4e3d] dark:text-[#79b89f]">
                      Matched {extractedPalette.nearestColorName}
                    </span>
                  </span>
                ) : (
                  <span className="font-mono text-[10px] text-[#68706b] dark:text-[#939d97]">
                    Generated from form traits
                  </span>
                )}
              </div>
              <Flower3DViewer
                variant="detail"
                theme={theme}
                customPalette={extractedPalette}
                flower={{
                  id: `upload-preview-${(draft.scientificName || draft.commonName || 'draft').toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
                  accessionNumber: 'LIVE 3D',
                  commonName: draft.commonName.trim() || 'Uploaded Flower',
                  scientificName: draft.scientificName.trim() || 'Botanical upload',
                  family: draft.family.trim() || 'Unknown',
                  description: draft.description.trim(),
                  country: draft.country.trim() || 'Global',
                  region: draft.region as FlowerSubmission['region'],
                  climate: draft.climate as FlowerSubmission['climate'],
                  color: (extractedPalette?.nearestColorName || draft.color) as FlowerSubmission['color'],
                  flowerType: draft.flowerType as FlowerSubmission['flowerType'],
                  bloomSeason: 'Seasonal',
                  bloomMonths: [],
                  habitat: '',
                  elevation: '',
                  conservationStatus: 'Least Concern',
                  culturalNote: '',
                  imageUrl: previewUrl || (draft.imageUrl.startsWith('https://') ? draft.imageUrl : undefined),
                  latitude: Number(draft.latitude) || 0,
                  longitude: Number(draft.longitude) || 0,
                }}
              />
            </div>
          )}
        </div>

        <div className="pt-2 space-y-3">
          {validationSummary && (
            <div
              role="alert"
              className="border border-[#c98882] dark:border-[#6e332e] bg-[#fbf1f0] dark:bg-[#2a1716] p-3.5 flex items-start gap-2.5 text-xs text-[#7a241e] dark:text-[#f0bab5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{validationSummary}</span>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="border border-[#c98882] dark:border-[#6e332e] bg-[#fbf1f0] dark:bg-[#2a1716] p-3.5 flex items-start gap-2.5 text-xs text-[#7a241e] dark:text-[#f0bab5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="border border-[#9bc0b0] dark:border-[#3d6b57] bg-[#eff6f2] dark:bg-[#16251f] p-3.5 flex items-center gap-2.5 text-xs text-[#183d30] dark:text-[#b6dfd0]"
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={submitting}
              className="px-7 py-3 text-sm font-medium bg-[#1f4e3d] text-white hover:bg-[#183d30] dark:bg-[#79b89f] dark:text-[#0f1311] dark:hover:bg-[#9bc0b0] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting
                ? submitStage || 'Submitting…'
                : user
                  ? 'Submit for review'
                  : 'Sign in & submit'}
            </button>
            <span className="text-xs text-[#68706b] dark:text-[#939d97]">
              Fields marked with * are required. New sightings start as Pending until reviewed.
            </span>
          </div>
        </div>
      </form>

      {/* Personal submissions history */}
      {(user || mySubmissions.length > 0) && (
        <section
          ref={submissionsRef}
          className="space-y-4 border-t border-[#e4dfd6] dark:border-[#28302b] pt-10"
        >
          <h2 className="font-serif text-xl font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
            Your submissions
          </h2>
          {mySubmissions.length === 0 ? (
            <p className="text-sm text-[#68706b] dark:text-[#939d97]">
              No sightings submitted yet. Approved entries move to the public encyclopedia, and pending ones appear here and in the Admin dashboard.
            </p>
          ) : (
            <div className="divide-y divide-[#e4dfd6] dark:divide-[#28302b] border-y border-[#e4dfd6] dark:border-[#28302b]">
              {mySubmissions.map((item) => {
                const badge = STATUS_BADGE_MAP[item.status] || STATUS_BADGE_MAP.pending;
                const needsAction = item.status === 'rejected' || item.status === 'needs_correction';
                return (
                  <div key={item.id} className="py-4 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.commonName}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 object-cover border border-[#e4dfd6] dark:border-[#28302b] shrink-0 bg-[#f2efe9] dark:bg-[#19201c]"
                          />
                        )}
                        <div>
                          <div className="font-serif text-base font-medium text-[#1a1d1b] dark:text-[#f1efe9]">
                            {item.commonName}{' '}
                            <span className="italic font-normal text-[#68706b] dark:text-[#939d97]">
                              ({item.scientificName})
                            </span>
                          </div>
                          <div className="text-xs text-[#68706b] dark:text-[#939d97]">
                            {item.locationName} · {item.country}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-start sm:self-center">
                        <button
                          type="button"
                          onClick={() => setExpanded3DSubId((cur) => (cur === item.id ? null : item.id))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider border border-[#e4dfd6] dark:border-[#28302b] text-[#1f4e3d] dark:text-[#79b89f] hover:border-[#1f4e3d] dark:hover:border-[#79b89f] cursor-pointer"
                        >
                          <Box className="w-3 h-3" />
                          {expanded3DSubId === item.id ? 'Hide 3D' : 'View 3D'}
                        </button>
                        <span
                          className={`text-[10px] font-mono uppercase tracking-wider px-2 py-1 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>
                    {expanded3DSubId === item.id && (
                      <div className="pt-2">
                        <Flower3DViewer
                          variant="detail"
                          theme={theme}
                          flower={{
                            id: item.id,
                            accessionNumber: item.status === 'approved' ? 'APPROVED' : 'SUBMISSION',
                            commonName: item.commonName,
                            scientificName: item.scientificName,
                            family: item.family,
                            description: item.description,
                            country: item.country,
                            region: item.region,
                            climate: item.climate,
                            color: item.color,
                            flowerType: item.flowerType,
                            bloomSeason: 'Seasonal',
                            bloomMonths: [],
                            habitat: '',
                            elevation: '',
                            conservationStatus: 'Least Concern',
                            culturalNote: '',
                            imageUrl: item.imageUrl || undefined,
                            latitude: item.latitude,
                            longitude: item.longitude,
                          }}
                        />
                      </div>
                    )}
                    {item.reviewNotes && (
                      <div
                        className={`text-xs p-2.5 border ${
                          item.status === 'rejected'
                            ? 'border-[#c98882] dark:border-[#6e332e] bg-[#fbf1f0] dark:bg-[#2a1716] text-[#7a241e] dark:text-[#f0bab5]'
                            : item.status === 'needs_correction'
                              ? 'border-[#d49d6a] dark:border-[#734a26] bg-[#fcf3ea] dark:bg-[#261b12] text-[#703c10] dark:text-[#f0c092]'
                              : 'border-[#e4dfd6] dark:border-[#28302b] bg-[#f5f2ec] dark:bg-[#121714] text-[#4c534f] dark:text-[#c2c8c3]'
                        }`}
                      >
                        <span className="font-medium">
                          {item.status === 'rejected'
                            ? 'Rejection reason: '
                            : item.status === 'needs_correction'
                              ? 'Correction requested: '
                              : item.status === 'pending'
                                ? 'Previous curator feedback: '
                                : 'Curator note: '}
                        </span>
                        {item.reviewNotes}
                      </div>
                    )}
                    {needsAction && onNavigateProfile && (
                      <button
                        type="button"
                        onClick={onNavigateProfile}
                        className="text-xs font-medium text-[#1f4e3d] dark:text-[#79b89f] hover:underline cursor-pointer"
                      >
                        Edit & resubmit in your Profile →
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
