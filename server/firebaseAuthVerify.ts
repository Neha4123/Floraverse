import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface JwkCertMap {
  expiresAt: number;
  keys: Record<string, string>;
}

const DEFAULT_ADMIN_EMAIL = 'neha.r.connect@gmail.com';
let cachedCerts: JwkCertMap | null = null;

function getFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve('./firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      if (typeof cfg.projectId === 'string' && cfg.projectId.length > 0) {
        return cfg.projectId;
      }
    }
  } catch {
    // ignore
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

export interface VerifiedTokenClaims {
  uid: string;
  email: string;
  emailVerified: boolean;
  role: 'admin' | 'user';
  isAdmin: boolean;
}

export function isAuthorizedAdminClaims(payload: {
  email?: string;
  email_verified?: boolean;
  admin?: boolean;
  role?: string;
}): boolean {
  if (payload.email_verified !== true) return false;
  if (payload.admin === true || payload.role === 'admin') return true;
  const configuredEmail = (
    process.env.BOTANICAL_SYNC_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL
  ).trim().toLowerCase();
  return Boolean(payload.email && payload.email.toLowerCase() === configuredEmail);
}

async function fetchGooglePublicKeys(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.keys;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(8_000) }
  );
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase token verification certificates.');
  }
  const keys = (await res.json()) as Record<string, string>;
  cachedCerts = {
    expiresAt: now + 3_600_000,
    keys,
  };
  return keys;
}

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

export interface VerifiedAdminToken {
  uid: string;
  email: string;
}

export async function verifyBearerToken(
  authHeader: string | undefined
): Promise<VerifiedTokenClaims | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const projectId = getFirebaseProjectId();
  if (!projectId) return null;

  try {
    const header = JSON.parse(decodeBase64Url(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await fetchGooglePublicKeys();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signatureValid = verifier.verify(certPem, decodeBase64Url(parts[2]));
    if (!signatureValid) return null;

    const payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      exp?: number;
      sub?: string;
      email?: string;
      email_verified?: boolean;
      admin?: boolean;
      role?: string;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (!payload.sub || !payload.email) return null;

    const adminFlag = isAuthorizedAdminClaims(payload);
    return {
      uid: payload.sub,
      email: payload.email,
      emailVerified: payload.email_verified === true,
      role: adminFlag ? 'admin' : 'user',
      isAdmin: adminFlag,
    };
  } catch {
    return null;
  }
}

export async function verifyAdminBearerToken(
  authHeader: string | undefined
): Promise<VerifiedAdminToken | null> {
  const verified = await verifyBearerToken(authHeader);
  if (!verified || !verified.isAdmin) return null;
  return {
    uid: verified.uid,
    email: verified.email,
  };
}
