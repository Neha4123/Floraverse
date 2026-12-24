/**
 * One-time Firebase Admin SDK script to assign the administrator custom claim
 * (`{ role: 'admin', admin: true }`) and trusted `/admins/{uid}` marker document
 * to the initial verified administrator account.
 *
 * SECURITY NOTES:
 * - Run this script ONLY in a secure local terminal or CI environment with
 *   Application Default Credentials (`gcloud auth application-default login` or
 *   `GOOGLE_APPLICATION_CREDENTIALS` pointing to an off-repo key file).
 * - NEVER hardcode passwords, commit service account keys, or run this from the browser.
 * - Requires a user-owned/upgraded Firebase project with IAM roles:
 *   `roles/firebaseauth.admin` and `roles/datastore.user`.
 *
 * Usage:
 *   npm install --no-save firebase-admin
 *   npx tsx scripts/set-admin-claim.ts neha.r.connect@gmail.com
 */

import fs from 'node:fs';
import path from 'node:path';

async function main() {
  const email = (process.argv[2] || process.env.BOTANICAL_SYNC_ADMIN_EMAIL || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    console.error('Usage: npx tsx scripts/set-admin-claim.ts <verified-admin-email>');
    process.exit(1);
  }

  const configPath = path.resolve('./firebase-applet-config.json');
  const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
    projectId: string;
    firestoreDatabaseId?: string;
  };

  // Dynamic runtime import keeps firebase-admin out of client/runtime preview bundles
  const appModuleName = 'firebase-admin/app';
  const authModuleName = 'firebase-admin/auth';
  const firestoreModuleName = 'firebase-admin/firestore';
  const { initializeApp, getApps, getApp } = await import(appModuleName);
  const { getAuth } = await import(authModuleName);
  const { getFirestore, FieldValue } = await import(firestoreModuleName);

  const app = getApps().length ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
  const adminAuth = getAuth(app);
  const db =
    firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);

  const user = await adminAuth.getUserByEmail(email);
  if (!user.emailVerified) {
    console.error(
      `Refusing to grant admin claim: ${email} has not verified their email address yet.`
    );
    process.exit(1);
  }

  await adminAuth.setCustomUserClaims(user.uid, {
    ...(user.customClaims || {}),
    role: 'admin',
    admin: true,
  });

  await db.doc(`admins/${user.uid}`).set(
    {
      active: true,
      grantedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.doc(`users/${user.uid}`).set(
    {
      role: 'admin',
      status: 'active',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await db.collection('auditLogs').add({
    actorUid: user.uid,
    actorEmail: email,
    action: 'admin_claim_granted',
    targetType: 'user',
    targetId: user.uid,
    summary: `Initial administrator custom claim assigned to verified account ${email}.`,
    severity: 'security',
    createdAt: FieldValue.serverTimestamp(),
  });

  console.log(`Administrator custom claims granted to ${email} (uid: ${user.uid}).`);
  console.log('The user must sign out/in or refresh their ID token to pick up the new claims.');
}

main().catch((err) => {
  console.error('[set-admin-claim] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
