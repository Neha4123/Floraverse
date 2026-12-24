import crypto from 'node:crypto';
import { isAllowedExternalUrl } from './botanicalUtils.ts';

export type UploadKind = 'photo' | 'model';
export type UploadScope = 'submission' | 'catalog';

export interface SupabaseStorageConfig {
  url: string;
  serviceRoleKey: string;
  bucket: string;
}

export interface ValidatedUpload {
  extension: string;
  contentType: string;
  safeFilename: string;
}

const ALLOWED_PHOTO_TYPES = new Map<string, { ext: string[]; mime: string }>([
  ['image/jpeg', { ext: ['.jpg', '.jpeg'], mime: 'image/jpeg' }],
  ['image/png', { ext: ['.png'], mime: 'image/png' }],
  ['image/webp', { ext: ['.webp'], mime: 'image/webp' }],
]);

export function normalizeSupabaseBaseUrl(rawUrl: string): string {
  const cleaned = rawUrl.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:') return '';
    // If user pasted the S3 endpoint (https://<ref>.storage.supabase.co/storage/v1/s3), convert to project base URL
    const host = parsed.hostname.endsWith('.storage.supabase.co')
      ? parsed.hostname.replace(/\.storage\.supabase\.co$/, '.supabase.co')
      : parsed.hostname;
    return `https://${host}`;
  } catch {
    return '';
  }
}

export function buildSupabaseAuthHeaders(apiKey: string): Record<string, string> {
  const trimmed = apiKey.trim();
  // New opaque Supabase secret keys (sb_secret_...) are NOT JWTs and must only be sent in apikey.
  // Legacy service_role keys are JWTs (eyJ...) and expect Authorization: Bearer as well.
  if (trimmed.startsWith('eyJ')) {
    return {
      apikey: trimmed,
      Authorization: `Bearer ${trimmed}`,
    };
  }
  return {
    apikey: trimmed,
  };
}

function sanitizeSupabaseErrorMessage(raw: string): string {
  return raw
    .replace(/sb_(?:secret|publishable)_[A-Za-z0-9_-]+/g, '[redacted]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[redacted]')
    .trim()
    .slice(0, 220);
}

export function getSupabaseStorageConfig(): SupabaseStorageConfig | null {
  const rawUrl = normalizeSupabaseBaseUrl(process.env.SUPABASE_URL || '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '')
    .trim()
    .replace(/^["']|["']$/g, '');
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || 'floraverse-uploads')
    .trim()
    .replace(/^["']|["']$/g, '');

  if (!rawUrl || !serviceRoleKey || !bucket) {
    return null;
  }
  if (!isAllowedExternalUrl(rawUrl)) {
    return null;
  }
  if (!/^[a-z0-9][a-z0-9._-]{1,62}$/i.test(bucket)) {
    return null;
  }
  return { url: rawUrl, serviceRoleKey, bucket };
}

export function isSupabaseStorageConfigured(): boolean {
  return getSupabaseStorageConfig() !== null;
}

export function sanitizeUploadFilename(rawName: string | undefined, fallback: string): string {
  const base = (rawName || fallback)
    .split(/[\\/]/)
    .pop() || fallback;
  const cleaned = base
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^\.+/, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function sanitizeObjectSegment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'item';
}

function hasJpegMagicBytes(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

function hasPngMagicBytes(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  );
}

function hasWebpMagicBytes(buf: Buffer): boolean {
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

function hasGlbMagicBytes(buf: Buffer): boolean {
  return buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'glTF';
}

function isValidGltfJson(buf: Buffer): boolean {
  try {
    const parsed = JSON.parse(buf.toString('utf8')) as unknown;
    return Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed));
  } catch {
    return false;
  }
}

export function validateUploadBuffer(params: {
  kind: UploadKind;
  buffer: Buffer;
  rawFilename?: string;
  declaredContentType?: string;
  maxBytes: number;
}): { ok: true; value: ValidatedUpload } | { ok: false; error: string; status: number } {
  const { kind, buffer, rawFilename, declaredContentType, maxBytes } = params;

  if (!buffer || buffer.length === 0) {
    return { ok: false, status: 400, error: 'Uploaded file is empty.' };
  }
  if (buffer.length > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return { ok: false, status: 413, error: `File exceeds the maximum allowed size (${maxMb} MB).` };
  }

  const normalizedMime = (declaredContentType || '').split(';')[0].trim().toLowerCase();
  const safeFilename = sanitizeUploadFilename(
    rawFilename,
    kind === 'photo' ? 'photo.jpg' : 'model.glb'
  );
  const lowerName = safeFilename.toLowerCase();

  if (kind === 'photo') {
    const match = ALLOWED_PHOTO_TYPES.get(normalizedMime);
    if (!match) {
      return { ok: false, status: 400, error: 'Only JPEG, PNG, and WebP photographs are allowed.' };
    }
    const validSignature =
      (match.mime === 'image/jpeg' && hasJpegMagicBytes(buffer)) ||
      (match.mime === 'image/png' && hasPngMagicBytes(buffer)) ||
      (match.mime === 'image/webp' && hasWebpMagicBytes(buffer));
    if (!validSignature) {
      return { ok: false, status: 400, error: 'File contents do not match the declared image format.' };
    }
    const hasValidExt = match.ext.some((ext) => lowerName.endsWith(ext));
    const ext = hasValidExt ? lowerName.slice(lowerName.lastIndexOf('.')) : match.ext[0];
    const finalName = hasValidExt ? safeFilename : `${safeFilename}${ext}`;
    return {
      ok: true,
      value: {
        extension: ext,
        contentType: match.mime,
        safeFilename: finalName,
      },
    };
  }

  if (lowerName.endsWith('.glb')) {
    if (!hasGlbMagicBytes(buffer)) {
      return { ok: false, status: 400, error: 'Invalid GLB binary 3D model file.' };
    }
    return {
      ok: true,
      value: {
        extension: '.glb',
        contentType: 'model/gltf-binary',
        safeFilename,
      },
    };
  }

  if (lowerName.endsWith('.gltf')) {
    if (!isValidGltfJson(buffer)) {
      return { ok: false, status: 400, error: 'Invalid GLTF JSON 3D model file.' };
    }
    return {
      ok: true,
      value: {
        extension: '.gltf',
        contentType: 'model/gltf+json',
        safeFilename,
      },
    };
  }

  return { ok: false, status: 400, error: 'Only .glb and .gltf 3D model files are supported.' };
}

export function buildStorageObjectPath(params: {
  kind: UploadKind;
  scope: UploadScope;
  ownerOrSpeciesId: string;
  safeFilename: string;
}): string {
  const folder =
    params.scope === 'catalog'
      ? params.kind === 'photo'
        ? 'flowers'
        : 'catalog-models'
      : params.kind === 'photo'
        ? 'submissions'
        : 'models';
  const safeOwner = sanitizeObjectSegment(params.ownerOrSpeciesId);
  const nonce = crypto.randomBytes(4).toString('hex');
  return `${folder}/${safeOwner}/${Date.now()}_${nonce}_${params.safeFilename}`;
}

export async function uploadBufferToSupabaseStorage(params: {
  buffer: Buffer;
  objectPath: string;
  contentType: string;
}): Promise<string> {
  const config = getSupabaseStorageConfig();
  if (!config) {
    throw new Error('SUPABASE_NOT_CONFIGURED');
  }

  const encodedPath = params.objectPath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const uploadUrl = `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodedPath}`;

  const isPublishableKey = config.serviceRoleKey.startsWith('sb_publishable_');
  if (isPublishableKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is currently set to a publishable key (sb_publishable_...). Please replace it with a Secret key (sb_secret_...) or legacy service_role key in Secrets.'
    );
  }

  const response = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      ...buildSupabaseAuthHeaders(config.serviceRoleKey),
      'Content-Type': params.contentType,
      'x-upsert': 'false',
    },
    body: new Uint8Array(params.buffer),
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    let detail = '';
    try {
      const errBody = (await response.json()) as { message?: string; error?: string };
      detail = sanitizeSupabaseErrorMessage(String(errBody.message || errBody.error || ''));
    } catch {
      // ignore non-JSON error body
    }

    const baseMsg = response.status === 404
      ? 'Storage bucket was not found.'
      : response.status === 401 || response.status === 403
        ? 'Storage upload rejected by Supabase.'
        : 'Supabase Storage upload failed.';
    throw new Error(detail ? `${baseMsg} ${detail} (HTTP ${response.status})` : `${baseMsg} (HTTP ${response.status})`);
  }

  const publicUrl = `${config.url}/storage/v1/object/public/${encodeURIComponent(config.bucket)}/${encodedPath}`;
  if (!isAllowedExternalUrl(publicUrl)) {
    throw new Error('Generated public asset URL is invalid.');
  }
  return publicUrl;
}
