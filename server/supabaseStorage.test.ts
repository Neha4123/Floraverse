import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStorageObjectPath,
  buildSupabaseAuthHeaders,
  getSupabaseStorageConfig,
  normalizeSupabaseBaseUrl,
  sanitizeUploadFilename,
  validateUploadBuffer,
} from './supabaseStorage.ts';

test('sanitizeUploadFilename strips path traversal and unsafe characters', () => {
  const out = sanitizeUploadFilename('../../etc/lotus photo?.png', 'photo.png');
  assert.equal(out.includes('..'), false);
  assert.equal(out.includes('/'), false);
  assert.equal(out.endsWith('.png'), true);
});

test('validateUploadBuffer accepts valid PNG and rejects spoofed JPEG bytes', () => {
  const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
  const valid = validateUploadBuffer({
    kind: 'photo',
    buffer: pngHeader,
    rawFilename: 'lotus.png',
    declaredContentType: 'image/png',
    maxBytes: 1024 * 1024,
  });
  assert.equal(valid.ok, true);

  const spoofed = validateUploadBuffer({
    kind: 'photo',
    buffer: Buffer.from('not-a-real-jpeg'),
    rawFilename: 'evil.jpg',
    declaredContentType: 'image/jpeg',
    maxBytes: 1024 * 1024,
  });
  assert.equal(spoofed.ok, false);
  if (!spoofed.ok) {
    assert.equal(spoofed.status, 400);
  }
});

test('validateUploadBuffer enforces GLB and GLTF checks and size limits', () => {
  const glbHeader = Buffer.from([0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 12, 0, 0, 0]);
  const glb = validateUploadBuffer({
    kind: 'model',
    buffer: glbHeader,
    rawFilename: 'flower.glb',
    declaredContentType: 'model/gltf-binary',
    maxBytes: 1024,
  });
  assert.equal(glb.ok, true);

  const tooBig = validateUploadBuffer({
    kind: 'model',
    buffer: glbHeader,
    rawFilename: 'flower.glb',
    declaredContentType: 'model/gltf-binary',
    maxBytes: 8,
  });
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) {
    assert.equal(tooBig.status, 413);
  }

  const badExt = validateUploadBuffer({
    kind: 'model',
    buffer: glbHeader,
    rawFilename: 'flower.exe',
    declaredContentType: 'application/octet-stream',
    maxBytes: 1024,
  });
  assert.equal(badExt.ok, false);

  const validGltf = validateUploadBuffer({
    kind: 'model',
    buffer: Buffer.from(JSON.stringify({ asset: { version: '2.0' } })),
    rawFilename: 'flower.gltf',
    declaredContentType: 'model/gltf+json',
    maxBytes: 1024,
  });
  assert.equal(validGltf.ok, true);
});

test('buildStorageObjectPath scopes uploads by folder and owner safely', () => {
  const p = buildStorageObjectPath({
    kind: 'photo',
    scope: 'submission',
    ownerOrSpeciesId: 'user/123',
    safeFilename: 'bloom.webp',
  });
  assert.match(p, /^submissions\/user_123\/\d+_[a-f0-9]{8}_bloom\.webp$/);
});

test('buildSupabaseAuthHeaders omits Bearer for opaque sb_secret keys and includes it for JWT keys', () => {
  const secretHeaders = buildSupabaseAuthHeaders('sb_secret_example_key');
  assert.equal(secretHeaders.apikey, 'sb_secret_example_key');
  assert.equal(secretHeaders.Authorization, undefined);

  const jwtHeaders = buildSupabaseAuthHeaders('eyJhbGciOiJIUzI1NiJ9.payload.sig');
  assert.equal(jwtHeaders.apikey, 'eyJhbGciOiJIUzI1NiJ9.payload.sig');
  assert.equal(jwtHeaders.Authorization, 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig');
});

test('normalizeSupabaseBaseUrl converts S3 endpoint URLs to project HTTPS origin', () => {
  assert.equal(
    normalizeSupabaseBaseUrl('https://demo.storage.supabase.co/storage/v1/s3/'),
    'https://demo.supabase.co'
  );
  assert.equal(
    normalizeSupabaseBaseUrl('https://demo.supabase.co/'),
    'https://demo.supabase.co'
  );
  assert.equal(normalizeSupabaseBaseUrl('http://demo.supabase.co'), '');
});

test('getSupabaseStorageConfig returns null when env vars are missing', () => {
  const prevUrl = process.env.SUPABASE_URL;
  const prevKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    assert.equal(getSupabaseStorageConfig(), null);
  } finally {
    if (prevUrl !== undefined) process.env.SUPABASE_URL = prevUrl;
    if (prevKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevKey;
  }
});
