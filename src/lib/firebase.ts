import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getIdTokenResult,
  GoogleAuthProvider,
  multiFactor,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  TotpMultiFactorGenerator,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AccountStatus,
  AuditLogRecord,
  FlowerSpecimen,
  FlowerSubmission,
  SiteSettingsRecord,
  SubmissionStatus,
  UserProfileRecord,
  UserRole,
} from '../types/flower';
import { isSafeImageUrl, isValidFirestoreId, validateResubmissionPatch } from '../utils/validation';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);

// Keep sessions persistent across browser reloads
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback handled automatically by Firebase Auth
});

export const INITIAL_ADMIN_EMAIL = 'neha.r.connect@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

export async function signInWithGoogleAccount(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  await result.user.getIdToken(true);
  await ensureUserProfile(result.user);
  return result.user;
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const safeName = name.trim().slice(0, 80) || email.split('@')[0];
  await updateProfile(cred.user, { displayName: safeName });
  await sendEmailVerification(cred.user).catch(() => {
    // Do not block registration if verification email delivery is rate-limited
  });
  await ensureUserProfile({ ...cred.user, displayName: safeName } as User);
  return cred.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await cred.user.getIdToken(true);
  await ensureUserProfile(cred.user);
  return cred.user;
}

export async function sendResetPasswordEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function refreshUserSession(user: User): Promise<User> {
  await user.reload();
  await user.getIdToken(true);
  return auth.currentUser || user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function startTotpEnrollment(user: User) {
  const session = await multiFactor(user).getSession();
  const secret = await TotpMultiFactorGenerator.generateSecret(session);
  const otpAuthUrl = secret.generateQrCodeUrl(user.email || 'user', 'Floraverse');
  return { secret, otpAuthUrl };
}

export async function finishTotpEnrollment(
  user: User,
  secret: Awaited<ReturnType<typeof TotpMultiFactorGenerator.generateSecret>>,
  verificationCode: string
): Promise<void> {
  const assertion = TotpMultiFactorGenerator.assertionForEnrollment(secret, verificationCode.trim());
  await multiFactor(user).enroll(assertion, 'Floraverse Authenticator');
}

export function getEnrolledMfaCount(user: User | null): number {
  if (!user) return 0;
  try {
    return multiFactor(user).enrolledFactors.length;
  } catch {
    return 0;
  }
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = 'users';
  if (!isValidFirestoreId(user.uid)) return;
  try {
    const userRef = doc(db, path, user.uid);
    const snap = await getDoc(userRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Explorer').slice(0, 80);
    const email = (user.email || 'unknown@local').slice(0, 160);
    if (!snap.exists()) {
      // Every newly registered user strictly starts with role "user" and status "active"
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        role: 'user',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-fatal if suspended/rules reject update
      });
    }
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission-denied')) {
      handleFirestoreError(error, OperationType.WRITE, `${path}/${user.uid}`);
    }
  }
}

function mapUserDoc(id: string, data: Record<string, unknown>): UserProfileRecord {
  const toIso = (val: unknown): string => {
    if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
      return (val as { toDate: () => Date }).toDate().toISOString();
    }
    return typeof val === 'string' ? val : new Date().toISOString();
  };
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || 'Explorer'),
    email: String(data.email || ''),
    role: (data.role === 'admin' || data.role === 'member' || data.role === 'user'
      ? data.role
      : 'user') as UserRole,
    status: data.status === 'suspended' ? 'suspended' : 'active',
    bio: typeof data.bio === 'string' ? data.bio : undefined,
    location: typeof data.location === 'string' ? data.location : undefined,
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
    lastLoginAt: data.lastLoginAt ? toIso(data.lastLoginAt) : undefined,
  };
}

export async function fetchMyUserProfile(user: User): Promise<UserProfileRecord | null> {
  if (!isValidFirestoreId(user.uid)) return null;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) return null;
    return mapUserDoc(snap.id, snap.data());
  } catch {
    return null;
  }
}

export async function updateMyUserProfile(
  user: User,
  patch: { displayName: string; bio?: string; location?: string }
): Promise<void> {
  if (!isValidFirestoreId(user.uid)) return;
  const safeName = patch.displayName.trim().slice(0, 80);
  if (!safeName) throw new Error('Display name cannot be empty.');
  await updateProfile(user, { displayName: safeName });
  const payload: Record<string, unknown> = {
    displayName: safeName,
    updatedAt: serverTimestamp(),
  };
  if (patch.bio !== undefined) payload.bio = patch.bio.trim().slice(0, 400);
  if (patch.location !== undefined) payload.location = patch.location.trim().slice(0, 100);
  await updateDoc(doc(db, 'users', user.uid), payload);
}

export async function checkIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  try {
    const tokenResult = await getIdTokenResult(user, true);
    if (tokenResult.claims.admin === true || tokenResult.claims.role === 'admin') {
      return true;
    }
  } catch {
    // Continue to Firestore trusted marker check
  }
  if (user.email?.toLowerCase() === INITIAL_ADMIN_EMAIL) {
    return true;
  }
  if (!isValidFirestoreId(user.uid)) return false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

export async function fetchUserFavorites(userId: string): Promise<string[]> {
  if (!isValidFirestoreId(userId)) return [];
  const path = 'favorites';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => String(d.data().flowerId || ''))
      .filter((id) => id.length > 0);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleFavoriteInDb(
  userId: string,
  flowerId: string,
  currentlySaved: boolean
): Promise<void> {
  const favId = `${userId}_${flowerId}`;
  if (!isValidFirestoreId(favId) || !isValidFirestoreId(flowerId)) return;
  const path = 'favorites';
  try {
    const refDoc = doc(db, path, favId);
    if (currentlySaved) {
      await deleteDoc(refDoc);
    } else {
      await setDoc(refDoc, {
        userId,
        flowerId,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      currentlySaved ? OperationType.DELETE : OperationType.CREATE,
      `${path}/${favId}`
    );
  }
}

async function uploadFileViaServer(
  kind: 'photo' | 'model',
  file: File,
  scope: 'submission' | 'catalog',
  speciesId?: string
): Promise<string | null> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in before uploading files.');
  }
  const token = await currentUser.getIdToken();
  const params = new URLSearchParams();
  if (scope === 'catalog') {
    params.set('scope', 'catalog');
    if (speciesId) params.set('speciesId', speciesId);
  }
  const queryStr = params.toString();
  const contentType =
    kind === 'photo'
      ? file.type || 'image/jpeg'
      : file.name.toLowerCase().endsWith('.gltf')
        ? 'model/gltf+json'
        : 'model/gltf-binary';

  let res: Response;
  try {
    res = await fetch(`/api/uploads/${kind}${queryStr ? `?${queryStr}` : ''}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': contentType,
        'X-File-Name': file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64),
      },
      body: file,
      signal: AbortSignal.timeout(30_000),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new Error('File upload timed out. Please try a smaller file or check your connection.');
    }
    throw err;
  }

  if (res.status === 503) {
    const body = (await res.json().catch(() => ({}))) as { code?: string };
    if (body.code === 'storage_not_configured') {
      return null;
    }
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'File upload failed.');
  }

  const data = (await res.json()) as { url?: string };
  if (!data.url || !isSafeImageUrl(data.url, false)) {
    throw new Error('Uploaded asset returned an invalid URL.');
  }
  return data.url;
}

export async function uploadSubmissionPhoto(file: File, userId: string): Promise<string> {
  const viaServer = await uploadFileViaServer('photo', file, 'submission');
  if (viaServer) return viaServer;

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
  const storageRef = ref(storage, `submissions/${userId}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

export async function uploadSubmissionModel3D(file: File, userId: string): Promise<string> {
  const viaServer = await uploadFileViaServer('model', file, 'submission');
  if (viaServer) return viaServer;

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
  const storageRef = ref(storage, `models/${userId}/${Date.now()}_${safeName}`);
  const contentType = file.name.toLowerCase().endsWith('.gltf')
    ? 'model/gltf+json'
    : 'model/gltf-binary';
  await uploadBytes(storageRef, file, { contentType });
  return getDownloadURL(storageRef);
}

export async function uploadCatalogAsset(
  file: File,
  speciesId: string,
  kind: 'photo' | 'model'
): Promise<string> {
  const viaServer = await uploadFileViaServer(kind, file, 'catalog', speciesId);
  if (viaServer) return viaServer;

  const safeId = speciesId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 64);
  const folder = kind === 'photo' ? 'flowers' : 'catalog-models';
  const contentType =
    kind === 'photo'
      ? file.type
      : file.name.toLowerCase().endsWith('.gltf')
        ? 'model/gltf+json'
        : 'model/gltf-binary';
  const storageRef = ref(storage, `${folder}/${safeId}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file, { contentType });
  return getDownloadURL(storageRef);
}

export async function createSubmissionRecord(
  user: User,
  payload: {
    commonName: string;
    scientificName: string;
    family: string;
    description: string;
    country: string;
    region: FlowerSubmission['region'];
    climate: FlowerSubmission['climate'];
    color: FlowerSubmission['color'];
    flowerType: FlowerSubmission['flowerType'];
    locationName: string;
    imageUrl: string;
    model3DUrl?: string;
    latitude: number;
    longitude: number;
  }
): Promise<string> {
  if (!isSafeImageUrl(payload.imageUrl, false)) {
    throw new Error('Submission image URL must use https://.');
  }
  const submissionId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = 'submissions';
  try {
    const docData: Record<string, unknown> = {
      commonName: payload.commonName.trim().slice(0, 100),
      scientificName: payload.scientificName.trim().slice(0, 120),
      family: payload.family.trim().slice(0, 80),
      description: payload.description.trim().slice(0, 1500),
      country: payload.country.trim().slice(0, 80),
      region: payload.region,
      climate: payload.climate,
      color: payload.color,
      flowerType: payload.flowerType,
      locationName: payload.locationName.trim().slice(0, 120),
      imageUrl: payload.imageUrl.trim().slice(0, 1000),
      latitude: payload.latitude,
      longitude: payload.longitude,
      status: 'pending',
      submittedBy: user.uid,
      submitterName: (user.displayName || user.email?.split('@')[0] || 'Contributor').slice(0, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.model3DUrl && isSafeImageUrl(payload.model3DUrl, false)) {
      docData.model3DUrl = payload.model3DUrl.trim().slice(0, 1000);
    }
    await setDoc(doc(db, path, submissionId), docData);
    return submissionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${submissionId}`);
  }
}

export async function deleteMyPendingSubmission(submissionId: string): Promise<void> {
  if (!isValidFirestoreId(submissionId)) return;
  await deleteDoc(doc(db, 'submissions', submissionId));
}

export async function resubmitMySubmission(
  submissionId: string,
  patch: {
    commonName?: string;
    scientificName?: string;
    family?: string;
    country?: string;
    locationName?: string;
    description?: string;
    imageUrl?: string;
  }
): Promise<void> {
  if (!isValidFirestoreId(submissionId)) {
    throw new Error('Invalid submission identifier.');
  }
  const validation = validateResubmissionPatch(patch);
  if (!validation.valid) {
    const firstError = Object.values(validation.errors)[0] || 'Please check the edited submission fields.';
    throw new Error(firstError);
  }
  const payload: Record<string, unknown> = {
    status: 'pending',
    updatedAt: serverTimestamp(),
  };
  if (patch.commonName !== undefined) payload.commonName = patch.commonName.trim().slice(0, 100);
  if (patch.scientificName !== undefined) payload.scientificName = patch.scientificName.trim().slice(0, 120);
  if (patch.family !== undefined) payload.family = patch.family.trim().slice(0, 80);
  if (patch.country !== undefined) payload.country = patch.country.trim().slice(0, 80);
  if (patch.description !== undefined) payload.description = patch.description.trim().slice(0, 1500);
  if (patch.locationName !== undefined) payload.locationName = patch.locationName.trim().slice(0, 120);
  if (patch.imageUrl !== undefined && patch.imageUrl.trim() !== '') {
    payload.imageUrl = patch.imageUrl.trim().slice(0, 1000);
  }
  await updateDoc(doc(db, 'submissions', submissionId), payload);
}

export async function fetchSubmissions(
  user: User,
  isAdminUser: boolean
): Promise<FlowerSubmission[]> {
  const path = 'submissions';
  try {
    const q = isAdminUser
      ? query(collection(db, path), limit(200))
      : query(collection(db, path), where('submittedBy', '==', user.uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdRaw = data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString();
      const updatedRaw = data.updatedAt?.toDate ? data.updatedAt.toDate().toISOString() : createdRaw;
      return {
        id: d.id,
        commonName: String(data.commonName || ''),
        scientificName: String(data.scientificName || ''),
        family: String(data.family || ''),
        description: String(data.description || ''),
        country: String(data.country || ''),
        region: data.region,
        climate: data.climate,
        color: data.color,
        flowerType: data.flowerType,
        locationName: String(data.locationName || ''),
        imageUrl: String(data.imageUrl || ''),
        model3DUrl: typeof data.model3DUrl === 'string' ? data.model3DUrl : undefined,
        latitude: Number(data.latitude || 0),
        longitude: Number(data.longitude || 0),
        status: data.status as SubmissionStatus,
        submittedBy: String(data.submittedBy || ''),
        submitterName: String(data.submitterName || 'Contributor'),
        reviewNotes: data.reviewNotes ? String(data.reviewNotes) : undefined,
        reviewedBy: data.reviewedBy ? String(data.reviewedBy) : undefined,
        createdAt: createdRaw,
        updatedAt: updatedRaw,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function moderateSubmissionInDb(
  submissionId: string,
  status: SubmissionStatus,
  reviewNotes: string,
  adminUid: string,
  adminEmail?: string
): Promise<void> {
  if (!isValidFirestoreId(submissionId) || !isValidFirestoreId(adminUid)) return;
  const trimmedNotes = reviewNotes.trim().slice(0, 500);
  if ((status === 'rejected' || status === 'needs_correction') && trimmedNotes.length < 5) {
    throw new Error(
      status === 'rejected'
        ? 'Please enter a clear rejection reason (at least 5 characters) before rejecting.'
        : 'Please explain what needs to be corrected (at least 5 characters).'
    );
  }
  const path = 'submissions';
  try {
    await updateDoc(doc(db, path, submissionId), {
      status,
      reviewNotes: trimmedNotes,
      reviewedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
    await logAuditEventInDb({
      actorUid: adminUid,
      actorEmail: adminEmail?.trim() || adminUid,
      action: `submission_${status}`,
      targetType: 'submission',
      targetId: submissionId,
      summary: `Marked submission ${submissionId} as ${status}${trimmedNotes ? `: ${trimmedNotes.slice(0, 180)}` : ''}.`,
      severity: status === 'rejected' ? 'warning' : 'info',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${path}/${submissionId}`);
  }
}

// ----- Admin-Only Firestore Operations -----
export async function fetchAllUsersAdmin(): Promise<UserProfileRecord[]> {
  const path = 'users';
  const q = query(collection(db, path), limit(250));
  const snap = await getDocs(q);
  return snap.docs.map((d) => mapUserDoc(d.id, d.data()));
}

export async function updateUserStatusAdmin(
  targetUid: string,
  nextStatus: AccountStatus,
  adminUser: User
): Promise<void> {
  if (!isValidFirestoreId(targetUid)) return;
  await updateDoc(doc(db, 'users', targetUid), {
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });
  await logAuditEventInDb({
    actorUid: adminUser.uid,
    actorEmail: adminUser.email || 'admin',
    action: nextStatus === 'suspended' ? 'user_suspended' : 'user_reactivated',
    targetType: 'user',
    targetId: targetUid,
    summary: `Account ${targetUid} set to ${nextStatus}.`,
    severity: 'security',
  });
}

export async function logAuditEventInDb(entry: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  severity: 'info' | 'warning' | 'security';
}): Promise<void> {
  const id = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      actorUid: entry.actorUid,
      actorEmail: entry.actorEmail.slice(0, 160),
      action: entry.action.slice(0, 80),
      targetType: entry.targetType.slice(0, 40),
      targetId: entry.targetId.slice(0, 160),
      summary: entry.summary.slice(0, 500),
      severity: entry.severity,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Audit write failures should not crash UI moderation flows
  }
}

export async function fetchAuditLogsAdmin(maxCount = 100): Promise<AuditLogRecord[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorUid: String(data.actorUid || ''),
        actorEmail: String(data.actorEmail || ''),
        action: String(data.action || ''),
        targetType: String(data.targetType || ''),
        targetId: String(data.targetId || ''),
        summary: String(data.summary || ''),
        severity: (data.severity === 'warning' || data.severity === 'security'
          ? data.severity
          : 'info') as AuditLogRecord['severity'],
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
        source: 'firestore',
      };
    });
  } catch {
    return [];
  }
}

export async function saveSiteSettingsInDb(
  settings: Omit<SiteSettingsRecord, 'updatedAt' | 'updatedBy'>,
  adminUser: User
): Promise<void> {
  await setDoc(doc(db, 'settings', 'global'), {
    siteName: settings.siteName.trim().slice(0, 80),
    requireEmailVerification: Boolean(settings.requireEmailVerification),
    autoApproveSubmissions: Boolean(settings.autoApproveSubmissions),
    allowUser3DUploads: Boolean(settings.allowUser3DUploads),
    maxPhotoSizeMB: Math.max(1, Math.min(20, Number(settings.maxPhotoSizeMB) || 5)),
    maxModelSizeMB: Math.max(1, Math.min(50, Number(settings.maxModelSizeMB) || 25)),
    announcement: settings.announcement.trim().slice(0, 300),
    defaultImportBatchSize: Math.max(1, Math.min(200, Number(settings.defaultImportBatchSize) || 25)),
    updatedBy: (adminUser.email || adminUser.uid).slice(0, 160),
    updatedAt: serverTimestamp(),
  });
}

export async function fetchPublishedFlowers(): Promise<FlowerSpecimen[]> {
  const path = 'flowers';
  try {
    const q = query(collection(db, path), where('commonName', '>=', ''), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d, index) => {
      const data = d.data();
      return {
        id: d.id,
        accessionNumber: `FC-${String(index + 1).padStart(3, '0')}`,
        commonName: String(data.commonName || ''),
        scientificName: String(data.scientificName || ''),
        family: String(data.family || ''),
        description: String(data.description || ''),
        country: String(data.country || ''),
        region: data.region,
        climate: data.climate,
        color: data.color,
        flowerType: data.flowerType,
        bloomSeason: String(data.bloomSeason || 'Seasonal'),
        bloomMonths: [4, 5, 6, 7],
        habitat: String(data.habitat || 'Community-documented habitat'),
        elevation: 'Field report',
        conservationStatus: data.conservationStatus || 'Least Concern',
        culturalNote: 'Approved from a Floraverse community field submission.',
        imageUrl: typeof data.imageUrl === 'string' && isSafeImageUrl(data.imageUrl, true) ? data.imageUrl : undefined,
        model3DUrl: typeof data.model3DUrl === 'string' && isSafeImageUrl(data.model3DUrl, false) ? data.model3DUrl : undefined,
        latitude: Number(data.latitude || 0),
        longitude: Number(data.longitude || 0),
        source: 'community',
        createdBy: String(data.createdBy || ''),
      };
    });
  } catch {
    return [];
  }
}
