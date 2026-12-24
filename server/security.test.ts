import assert from 'node:assert/strict';
import test from 'node:test';
import type { Request, Response } from 'express';
import { isAuthorizedAdminClaims } from './firebaseAuthVerify.ts';
import { createRateLimiter, sanitizeAnalyticsPayload } from './securityMiddleware.ts';

test('isAuthorizedAdminClaims requires verified email and valid admin claim or initial admin email', () => {
  // Unverified email is always rejected even if admin claim or initial email matches
  assert.equal(
    isAuthorizedAdminClaims({
      email: 'neha.r.connect@gmail.com',
      email_verified: false,
      admin: true,
      role: 'admin',
    }),
    false
  );

  // Regular verified user is rejected
  assert.equal(
    isAuthorizedAdminClaims({
      email: 'visitor@example.com',
      email_verified: true,
      role: 'user',
    }),
    false
  );

  // Verified user with admin custom claim is allowed
  assert.equal(
    isAuthorizedAdminClaims({
      email: 'curator@example.com',
      email_verified: true,
      admin: true,
    }),
    true
  );

  // Verified user with role=admin claim is allowed
  assert.equal(
    isAuthorizedAdminClaims({
      email: 'curator@example.com',
      email_verified: true,
      role: 'admin',
    }),
    true
  );

  // Verified initial administrator email is allowed (case-insensitive)
  assert.equal(
    isAuthorizedAdminClaims({
      email: 'Neha.R.Connect@gmail.com',
      email_verified: true,
    }),
    true
  );
});

test('sanitizeAnalyticsPayload strips unknown event types and unsafe characters', () => {
  assert.equal(sanitizeAnalyticsPayload({ eventType: 'malicious_event', label: 'x' }), null);
  assert.equal(sanitizeAnalyticsPayload({}), null);

  const sanitized = sanitizeAnalyticsPayload({
    eventType: 'search',
    label: '  <script>lotus</script>\n  ',
    country: 'India',
    continent: 'Asia',
    email: 'should-be-dropped@example.com',
  });
  assert.ok(sanitized);
  assert.equal(sanitized.type, 'search');
  assert.equal(sanitized.label, 'script lotus /script');
  assert.equal(sanitized.country, 'India');
  assert.equal(sanitized.continent, 'Asia');
  assert.equal('email' in sanitized, false);
});

test('createRateLimiter allows requests up to max and returns 429 afterwards', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2, name: 'test-bucket' });
  const makeReq = (ip: string) =>
    ({ headers: { 'x-forwarded-for': ip }, socket: { remoteAddress: ip } }) as unknown as Request;

  const invoke = (ip: string) => {
    let statusCode = 200;
    let passed = false;
    const headers: Record<string, string> = {};
    const res = {
      setHeader: (k: string, v: string) => {
        headers[k] = v;
      },
      status: (code: number) => {
        statusCode = code;
        return res;
      },
      json: () => res,
    } as unknown as Response;

    limiter(makeReq(ip), res, () => {
      passed = true;
    });
    return { statusCode, passed, headers };
  };

  assert.equal(invoke('10.0.0.1').passed, true);
  assert.equal(invoke('10.0.0.1').passed, true);

  const blocked = invoke('10.0.0.1');
  assert.equal(blocked.passed, false);
  assert.equal(blocked.statusCode, 429);
  assert.ok(blocked.headers['Retry-After']);

  // Distinct IP gets its own quota
  assert.equal(invoke('10.0.0.2').passed, true);
});
