import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionSubmissionStatus,
  isSafeImageUrl,
  isValidFirestoreId,
  validateSubmissionDraft,
} from './validation';

const validDraft = {
  commonName: 'Mountain Lily',
  scientificName: 'Lilium philadelphicum',
  family: 'Liliaceae',
  description: 'A bright upright wildflower observed in a sunlit rocky clearing.',
  country: 'Canada',
  region: 'North America',
  climate: 'Temperate',
  color: 'Orange',
  flowerType: 'Wildflower',
  locationName: 'Banff Lower Ridge Trail',
  imageUrl: 'https://example.com/lily.jpg',
  latitude: '51.18',
  longitude: '-115.57',
};

test('validateSubmissionDraft accepts a valid submission payload', () => {
  const result = validateSubmissionDraft(validDraft);
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
});

test('validateSubmissionDraft rejects dangerous URL schemes', () => {
  assert.equal(isSafeImageUrl('javascript:alert(1)', false), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>', false), false);
  assert.equal(isSafeImageUrl('https://firebasestorage.googleapis.com/a.jpg', false), true);
  assert.equal(isSafeImageUrl('/src/assets/images/test.jpg', true), true);
  assert.equal(isSafeImageUrl('/src/assets/images/test.jpg', false), false);

  const result = validateSubmissionDraft({
    ...validDraft,
    imageUrl: 'javascript:alert(1)',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.imageUrl);
});

test('validateSubmissionDraft rejects out-of-range coordinates and oversized text', () => {
  const result = validateSubmissionDraft({
    ...validDraft,
    latitude: '140',
    longitude: '-200',
    description: 'short',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.latitude);
  assert.ok(result.errors.longitude);
  assert.ok(result.errors.description);
});

test('canTransitionSubmissionStatus blocks non-admin moderation', () => {
  assert.equal(canTransitionSubmissionStatus('pending', 'approved', false), false);
  assert.equal(canTransitionSubmissionStatus('pending', 'approved', true), true);
  assert.equal(canTransitionSubmissionStatus('approved', 'approved', true), false);
});

test('isValidFirestoreId blocks poisoning characters and excessive length', () => {
  assert.equal(isValidFirestoreId('flower_01-abc'), true);
  assert.equal(isValidFirestoreId('bad$id!'), false);
  assert.equal(isValidFirestoreId(''), false);
  assert.equal(isValidFirestoreId('a'.repeat(129)), false);
});
