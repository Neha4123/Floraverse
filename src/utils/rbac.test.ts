import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAccessAdminPanel,
  canManageSubmission,
  canTransitionSubmissionStatus,
  evaluatePasswordStrength,
  isSafeInternalRedirect,
  sanitizeModel3DFile,
  validateModerationDecision,
} from './validation.ts';

test('canAccessAdminPanel enforces authentication, suspension, verification, and admin role', () => {
  assert.deepEqual(
    canAccessAdminPanel({ signedIn: false, emailVerified: false, isAdmin: false }),
    { allowed: false, reason: 'unauthenticated' }
  );
  assert.deepEqual(
    canAccessAdminPanel({
      signedIn: true,
      emailVerified: true,
      isAdmin: true,
      accountStatus: 'suspended',
    }),
    { allowed: false, reason: 'suspended' }
  );
  assert.deepEqual(
    canAccessAdminPanel({ signedIn: true, emailVerified: false, isAdmin: true }),
    { allowed: false, reason: 'unverified' }
  );
  assert.deepEqual(
    canAccessAdminPanel({ signedIn: true, emailVerified: true, isAdmin: false }),
    { allowed: false, reason: 'forbidden' }
  );
  assert.deepEqual(
    canAccessAdminPanel({
      signedIn: true,
      emailVerified: true,
      isAdmin: true,
      accountStatus: 'active',
    }),
    { allowed: true }
  );
});

test('canManageSubmission allows owner resubmission of pending, needs_correction, and rejected entries only', () => {
  assert.equal(
    canManageSubmission({
      actorUid: null,
      actorIsAdmin: false,
      submissionOwnerUid: 'u1',
      submissionStatus: 'pending',
    }),
    false
  );
  assert.equal(
    canManageSubmission({
      actorUid: 'u1',
      actorIsAdmin: false,
      submissionOwnerUid: 'u1',
      submissionStatus: 'pending',
    }),
    true
  );
  assert.equal(
    canManageSubmission({
      actorUid: 'u1',
      actorIsAdmin: false,
      submissionOwnerUid: 'u1',
      submissionStatus: 'needs_correction',
    }),
    true
  );
  assert.equal(
    canManageSubmission({
      actorUid: 'u1',
      actorIsAdmin: false,
      submissionOwnerUid: 'u1',
      submissionStatus: 'rejected',
    }),
    true
  );
  assert.equal(
    canManageSubmission({
      actorUid: 'u1',
      actorIsAdmin: false,
      submissionOwnerUid: 'u1',
      submissionStatus: 'approved',
    }),
    false
  );
  assert.equal(
    canManageSubmission({
      actorUid: 'u2',
      actorIsAdmin: false,
      submissionOwnerUid: 'u1',
      submissionStatus: 'rejected',
    }),
    false
  );
  assert.equal(
    canManageSubmission({
      actorUid: 'admin-1',
      actorIsAdmin: true,
      submissionOwnerUid: 'u1',
      submissionStatus: 'approved',
    }),
    true
  );
});

test('canTransitionSubmissionStatus supports needs_correction for admins only', () => {
  assert.equal(canTransitionSubmissionStatus('pending', 'needs_correction', false), false);
  assert.equal(canTransitionSubmissionStatus('pending', 'needs_correction', true), true);
  assert.equal(canTransitionSubmissionStatus('needs_correction', 'approved', true), true);
  assert.equal(canTransitionSubmissionStatus('approved', 'approved', true), false);
});

test('validateModerationDecision blocks non-admins and requires a clear reason for reject/corrections', () => {
  assert.equal(
    validateModerationDecision({
      currentStatus: 'pending',
      nextStatus: 'approved',
      notes: '',
      isAdmin: false,
    }).valid,
    false
  );
  assert.equal(
    validateModerationDecision({
      currentStatus: 'pending',
      nextStatus: 'rejected',
      notes: '',
      isAdmin: true,
    }).valid,
    false
  );
  assert.equal(
    validateModerationDecision({
      currentStatus: 'pending',
      nextStatus: 'rejected',
      notes: '   ',
      isAdmin: true,
    }).valid,
    false
  );
  assert.equal(
    validateModerationDecision({
      currentStatus: 'pending',
      nextStatus: 'rejected',
      notes: 'no',
      isAdmin: true,
    }).valid,
    false
  );
  assert.equal(
    validateModerationDecision({
      currentStatus: 'pending',
      nextStatus: 'needs_correction',
      notes: 'ok',
      isAdmin: true,
    }).valid,
    false
  );
  assert.equal(
    validateModerationDecision({
      currentStatus: 'pending',
      nextStatus: 'rejected',
      notes: 'Photo is too blurry to verify petal morphology.',
      isAdmin: true,
    }).valid,
    true
  );
  assert.equal(
    validateModerationDecision({
      currentStatus: 'pending',
      nextStatus: 'needs_correction',
      notes: 'Please add the exact mountain elevation and country.',
      isAdmin: true,
    }).valid,
    true
  );
  assert.equal(
    validateModerationDecision({
      currentStatus: 'pending',
      nextStatus: 'approved',
      notes: '',
      isAdmin: true,
    }).valid,
    true
  );
  assert.equal(
    validateModerationDecision({
      currentStatus: 'rejected',
      nextStatus: 'rejected',
      notes: 'Still blurry.',
      isAdmin: true,
    }).valid,
    false
  );
});

test('sanitizeModel3DFile accepts valid GLB/GLTF and rejects unsafe or oversized files', () => {
  const validGlb = { name: 'lotus.glb', size: 1024 * 500 } as File;
  const validGltf = { name: 'orchid.GLTF', size: 2048 } as File;
  const exeFile = { name: 'malware.exe', size: 100 } as File;
  const emptyGlb = { name: 'empty.glb', size: 0 } as File;
  const hugeGlb = { name: 'huge.glb', size: 26 * 1024 * 1024 } as File;

  assert.equal(sanitizeModel3DFile(validGlb), null);
  assert.equal(sanitizeModel3DFile(validGltf), null);
  assert.match(sanitizeModel3DFile(exeFile) || '', /GLB or GLTF/);
  assert.match(sanitizeModel3DFile(emptyGlb) || '', /empty/);
  assert.match(sanitizeModel3DFile(hugeGlb) || '', /25 MB/);
});

test('evaluatePasswordStrength distinguishes weak, fair, and strong passwords', () => {
  assert.equal(evaluatePasswordStrength('short').valid, false);
  assert.equal(evaluatePasswordStrength('short').label, 'Weak');
  assert.equal(evaluatePasswordStrength('longpassword').label, 'Fair');
  assert.equal(evaluatePasswordStrength('Flora!2026').label, 'Strong');
  assert.equal(evaluatePasswordStrength('Flora!2026').valid, true);
});

test('isSafeInternalRedirect blocks open redirects', () => {
  assert.equal(isSafeInternalRedirect('/admin'), true);
  assert.equal(isSafeInternalRedirect('/profile'), true);
  assert.equal(isSafeInternalRedirect('https://evil.example'), false);
  assert.equal(isSafeInternalRedirect('//evil.example'), false);
  assert.equal(isSafeInternalRedirect('/\\evil'), false);
});
