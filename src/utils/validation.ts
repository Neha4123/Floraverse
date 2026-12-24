import {
  CLIMATES,
  COLORS,
  FLOWER_TYPES,
  REGIONS,
  SubmissionStatus,
} from '../types/flower';

// Exact limits synchronized with firebase-blueprint.json
export const FIELD_LIMITS = {
  commonName: { min: 2, max: 100 },
  scientificName: { min: 2, max: 120 },
  family: { min: 2, max: 80 },
  description: { min: 10, max: 1500 },
  country: { min: 2, max: 80 },
  locationName: { min: 2, max: 120 },
  imageUrl: { min: 8, max: 1000 },
  reviewNotes: { max: 500 },
  displayName: { min: 1, max: 80 },
} as const;

export interface SubmissionDraftInput {
  commonName: string;
  scientificName: string;
  family: string;
  description: string;
  country: string;
  region: string;
  climate: string;
  color: string;
  flowerType: string;
  locationName: string;
  imageUrl: string;
  latitude: string;
  longitude: string;
  hasLocalFile?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function isSafeImageUrl(url: string, allowLocalAsset = true): boolean {
  const trimmed = url.trim();
  if (trimmed.length < FIELD_LIMITS.imageUrl.min || trimmed.length > FIELD_LIMITS.imageUrl.max) {
    return false;
  }
  if (allowLocalAsset && trimmed.startsWith('/src/assets/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateSubmissionDraft(draft: SubmissionDraftInput): ValidationResult {
  const errors: Record<string, string> = {};

  const common = draft.commonName.trim();
  if (common.length < FIELD_LIMITS.commonName.min || common.length > FIELD_LIMITS.commonName.max) {
    errors.commonName = `Common name must be ${FIELD_LIMITS.commonName.min}–${FIELD_LIMITS.commonName.max} characters.`;
  }

  const scientific = draft.scientificName.trim();
  if (
    scientific.length < FIELD_LIMITS.scientificName.min ||
    scientific.length > FIELD_LIMITS.scientificName.max
  ) {
    errors.scientificName = `Scientific name must be ${FIELD_LIMITS.scientificName.min}–${FIELD_LIMITS.scientificName.max} characters.`;
  }

  const family = draft.family.trim();
  if (family.length < FIELD_LIMITS.family.min || family.length > FIELD_LIMITS.family.max) {
    errors.family = `Botanical family must be ${FIELD_LIMITS.family.min}–${FIELD_LIMITS.family.max} characters.`;
  }

  const description = draft.description.trim();
  if (
    description.length < FIELD_LIMITS.description.min ||
    description.length > FIELD_LIMITS.description.max
  ) {
    errors.description = `Description must be ${FIELD_LIMITS.description.min}–${FIELD_LIMITS.description.max} characters.`;
  }

  const country = draft.country.trim();
  if (country.length < FIELD_LIMITS.country.min || country.length > FIELD_LIMITS.country.max) {
    errors.country = `Country must be ${FIELD_LIMITS.country.min}–${FIELD_LIMITS.country.max} characters.`;
  }

  if (!REGIONS.includes(draft.region as (typeof REGIONS)[number])) {
    errors.region = 'Please select a valid geographic region.';
  }

  if (!CLIMATES.includes(draft.climate as (typeof CLIMATES)[number])) {
    errors.climate = 'Please select a valid climate zone.';
  }

  if (!COLORS.includes(draft.color as (typeof COLORS)[number])) {
    errors.color = 'Please select a primary flower color.';
  }

  if (!FLOWER_TYPES.includes(draft.flowerType as (typeof FLOWER_TYPES)[number])) {
    errors.flowerType = 'Please select a valid flower type.';
  }

  const location = draft.locationName.trim();
  if (
    location.length < FIELD_LIMITS.locationName.min ||
    location.length > FIELD_LIMITS.locationName.max
  ) {
    errors.locationName = `Location note must be ${FIELD_LIMITS.locationName.min}–${FIELD_LIMITS.locationName.max} characters.`;
  }

  if (!draft.hasLocalFile && !isSafeImageUrl(draft.imageUrl, false)) {
    errors.imageUrl = 'Upload an image file or provide a valid https:// image URL.';
  }

  const lat = Number(draft.latitude);
  if (draft.latitude.trim() === '' || Number.isNaN(lat) || lat < -90 || lat > 90) {
    errors.latitude = 'Latitude must be a number between -90 and 90.';
  }

  const lng = Number(draft.longitude);
  if (draft.longitude.trim() === '' || Number.isNaN(lng) || lng < -180 || lng > 180) {
    errors.longitude = 'Longitude must be a number between -180 and 180.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function canTransitionSubmissionStatus(
  current: SubmissionStatus,
  next: SubmissionStatus,
  isAdmin: boolean
): boolean {
  if (!isAdmin) return false;
  if (current === next) return false;
  return (
    next === 'approved' ||
    next === 'rejected' ||
    next === 'needs_correction' ||
    next === 'pending'
  );
}

export function sanitizeImageFile(file: File): string | null {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return 'Please upload a JPEG, PNG, or WebP photograph.';
  }
  const maxBytes = 5 * 1024 * 1024;
  if (file.size > maxBytes) {
    return 'Image file must be 5 MB or smaller.';
  }
  return null;
}

export function sanitizeModel3DFile(file: File): string | null {
  const name = file.name.toLowerCase();
  if (!name.endsWith('.glb') && !name.endsWith('.gltf')) {
    return 'Only GLB or GLTF 3D model files are supported.';
  }
  const maxBytes = 25 * 1024 * 1024;
  if (file.size <= 0) {
    return 'The selected 3D model file is empty.';
  }
  if (file.size > maxBytes) {
    return '3D model file must be 25 MB or smaller.';
  }
  return null;
}

export function evaluatePasswordStrength(password: string): {
  score: number;
  label: 'Weak' | 'Fair' | 'Strong';
  valid: boolean;
  hint: string;
} {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (password.length < 8) {
    return {
      score: 0,
      label: 'Weak',
      valid: false,
      hint: 'Use at least 8 characters with uppercase, lowercase, numbers, and a symbol.',
    };
  }
  if (score <= 2) {
    return {
      score,
      label: 'Fair',
      valid: true,
      hint: 'Consider adding a number and symbol for stronger protection.',
    };
  }
  return {
    score,
    label: 'Strong',
    valid: true,
    hint: 'Strong password.',
  };
}

export function canAccessAdminPanel(input: {
  signedIn: boolean;
  emailVerified: boolean;
  isAdmin: boolean;
  accountStatus?: 'active' | 'suspended';
}): { allowed: boolean; reason?: 'unauthenticated' | 'unverified' | 'suspended' | 'forbidden' } {
  if (!input.signedIn) return { allowed: false, reason: 'unauthenticated' };
  if (input.accountStatus === 'suspended') return { allowed: false, reason: 'suspended' };
  if (!input.emailVerified) return { allowed: false, reason: 'unverified' };
  if (!input.isAdmin) return { allowed: false, reason: 'forbidden' };
  return { allowed: true };
}

export function canManageSubmission(input: {
  actorUid: string | null;
  actorIsAdmin: boolean;
  submissionOwnerUid: string;
  submissionStatus: SubmissionStatus;
}): boolean {
  if (!input.actorUid) return false;
  if (input.actorIsAdmin) return true;
  if (input.actorUid !== input.submissionOwnerUid) return false;
  return input.submissionStatus === 'pending' || input.submissionStatus === 'needs_correction';
}

export function isValidFirestoreId(id: string): boolean {
  return id.length > 0 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function isSafeInternalRedirect(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('\\');
}
