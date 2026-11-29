import { getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  updateProfile as firebaseUpdateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  FieldValue,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AdminAuditLogEntry,
  ContactInquiry,
  ContactInquiryStatus,
  CustomizationState,
  HomeModelId,
  PlatformAccountStatus,
  PlatformRole,
  PlatformUserRecord,
  UserAccount,
  UserSavedProject,
} from '../types';
import {
  findDirectoryUserByEmail,
  getDefaultPermissionsForRole,
  isAdminRole,
  PRIMARY_OWNER_EMAIL,
  sanitizeFirestoreId,
  upsertPlatformUser,
} from '../utils/userDirectory';

// Initialize Primary Firebase SDK
const app = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);

// CRITICAL: Specify firestoreDatabaseId so Firestore connects to the provisioned named database
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Standardized Operation Types & Error Handling per Firebase Integration Skill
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

// Connection Validation Test
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'permission-denied') {
      return;
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    if (value instanceof FieldValue || value instanceof Timestamp || value instanceof Date) {
      return value;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const cleaned: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleaned[k] = stripUndefined(v);
      }
    }
    return cleaned as T;
  }
  return value;
}

export const isBootstrappedFirebaseAdmin = (fbUser: FirebaseUser | null): boolean => {
  const email = fbUser?.email?.toLowerCase();
  return Boolean(
    fbUser &&
      fbUser.emailVerified &&
      (email === PRIMARY_OWNER_EMAIL || email === 'lazermouthtech@gmail.com')
  );
};

// Convert Firebase User to App UserAccount
export const mapFirebaseUserToAccount = (
  fbUser: FirebaseUser,
  extra?: {
    phone?: string;
    fullName?: string;
    projects?: UserSavedProject[];
    role?: PlatformRole;
    status?: PlatformAccountStatus;
  }
): UserAccount => {
  return {
    id: fbUser.uid,
    fullName: extra?.fullName || fbUser.displayName || fbUser.email?.split('@')[0] || 'Modular Builder',
    email: fbUser.email || '',
    phone: extra?.phone || fbUser.phoneNumber || undefined,
    role: extra?.role || 'customer',
    status: extra?.status || 'active',
    createdAt: fbUser.metadata.creationTime || new Date().toISOString(),
    savedProjects: extra?.projects || [],
  };
};

// Sync User Profile Document to Firestore (/users/{userId}) while preserving RBAC role
export async function syncUserProfileToFirestore(
  fbUser: FirebaseUser,
  profileData?: { fullName?: string; phone?: string }
): Promise<UserAccount> {
  const userPath = `users/${fbUser.uid}`;
  const fullName =
    (
      profileData?.fullName ||
      fbUser.displayName ||
      fbUser.email?.split('@')[0] ||
      '10Apples Customer'
    )
      .trim()
      .slice(0, 128) || '10Apples Customer';
  const email = (fbUser.email || '').trim().slice(0, 256);
  const phone = profileData?.phone?.trim().slice(0, 32);
  const now = new Date().toISOString().slice(0, 64);

  const localRecord = findDirectoryUserByEmail(email);
  let resolvedRole: PlatformRole =
    email.toLowerCase() === PRIMARY_OWNER_EMAIL
      ? 'super_admin'
      : localRecord?.role || 'customer';
  let resolvedStatus: PlatformAccountStatus = localRecord?.status || 'active';

  try {
    const userDocRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userDocRef);

    // Check delegated /admins/{uid} document if present
    try {
      const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
      if (adminSnap.exists()) {
        const aData = adminSnap.data();
        if (aData.role) resolvedRole = aData.role as PlatformRole;
        if (aData.status) resolvedStatus = aData.status as PlatformAccountStatus;
      }
    } catch {
      // Ignore if user has no admin doc
    }

    if (!snap.exists()) {
      const createRole = isBootstrappedFirebaseAdmin(fbUser) ? 'super_admin' : 'customer';
      const createPayload = stripUndefined({
        id: fbUser.uid,
        fullName,
        email,
        ...(phone ? { phone } : {}),
        role: createRole,
        status: 'active',
        lastLoginAt: now,
        createdAt: (fbUser.metadata.creationTime || now).slice(0, 64),
        updatedAt: now,
      });
      await setDoc(userDocRef, createPayload);
      if (createRole === 'super_admin') resolvedRole = 'super_admin';
    } else {
      const existingData = snap.data();
      if (existingData.role && email.toLowerCase() !== PRIMARY_OWNER_EMAIL) {
        resolvedRole = existingData.role as PlatformRole;
      }
      if (existingData.status) {
        resolvedStatus = existingData.status as PlatformAccountStatus;
      }
      const updatePayload = stripUndefined({
        fullName,
        ...(phone ? { phone } : {}),
        lastLoginAt: now,
        updatedAt: now,
      });
      await updateDoc(userDocRef, updatePayload);
    }
  } catch (error: unknown) {
    if ((error as { code?: string })?.code === 'permission-denied') {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
    console.warn('Could not sync user profile to Firestore (may be offline):', error);
  }

  // Mirror signed-in Firebase user into local directory cleanly
  if (email) {
    upsertPlatformUser({
      id: localRecord?.id || sanitizeFirestoreId(fbUser.uid),
      uid: fbUser.uid,
      fullName,
      email,
      phone,
      role: resolvedRole,
      status: resolvedStatus,
      lastLoginAt: now,
    });
  }

  const projects = await fetchUserProjectsFromFirestore(fbUser.uid);
  return mapFirebaseUserToAccount(fbUser, {
    fullName,
    phone,
    projects,
    role: resolvedRole,
    status: resolvedStatus,
  });
}

// Fetch User Projects from Firestore (/users/{userId}/projects)
export async function fetchUserProjectsFromFirestore(userId: string): Promise<UserSavedProject[]> {
  const projectsPath = `users/${userId}/projects`;
  try {
    const projectsCol = collection(db, 'users', userId, 'projects');
    const snapshot = await getDocs(projectsCol);
    const list: UserSavedProject[] = [];
    snapshot.forEach((snapDoc) => {
      const data = snapDoc.data();
      list.push({
        id: snapDoc.id,
        name: data.name || `${data.modelName || 'Custom'} Build`,
        modelId: data.modelId,
        modelName: data.modelName || 'Modular Home',
        totalPrice: Number(data.totalPrice) || 0,
        currency: data.currency || 'USD',
        savedAt: data.savedAt || new Date().toISOString(),
        state: data.state || ({} as CustomizationState),
      });
    });
    return list;
  } catch (error: unknown) {
    if ((error as { code?: string })?.code === 'permission-denied') {
      handleFirestoreError(error, OperationType.LIST, projectsPath);
    }
    console.warn('Could not fetch user projects from Firestore:', error);
    return [];
  }
}

// Save Project Document to Firestore (/users/{userId}/projects/{projectId})
export async function saveProjectDocumentToFirestore(
  userId: string,
  project: {
    modelId: HomeModelId;
    modelName: string;
    totalPrice: number;
    currency: string;
    state: CustomizationState;
  }
): Promise<UserSavedProject> {
  const projectId = `proj-${Date.now()}`;
  const projectsPath = `users/${userId}/projects/${projectId}`;
  const now = new Date().toISOString();
  const cleanedState = stripUndefined(project.state);

  const savedItem: UserSavedProject = {
    id: projectId,
    name: `${project.modelName} Custom Build`.slice(0, 128),
    modelId: project.modelId,
    modelName: project.modelName.slice(0, 128),
    totalPrice: Math.max(0, Number(project.totalPrice) || 0),
    currency: (project.currency || 'USD').slice(0, 10),
    savedAt: now,
    state: cleanedState,
  };

  const firestoreData = {
    id: projectId,
    userId,
    name: savedItem.name,
    modelId: String(savedItem.modelId).slice(0, 64),
    modelName: savedItem.modelName,
    totalPrice: savedItem.totalPrice,
    currency: savedItem.currency,
    savedAt: now,
    state: cleanedState,
  };

  try {
    const projectRef = doc(db, 'users', userId, 'projects', projectId);
    await setDoc(projectRef, firestoreData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, projectsPath);
  }

  return savedItem;
}

// Delete Project Document from Firestore (/users/{userId}/projects/{projectId})
export async function deleteProjectDocumentFromFirestore(
  userId: string,
  projectId: string
): Promise<void> {
  const projectsPath = `users/${userId}/projects/${projectId}`;
  try {
    const projectRef = doc(db, 'users', userId, 'projects', projectId);
    await deleteDoc(projectRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, projectsPath);
  }
}

// Update Project Document in Firestore
export async function updateProjectDocumentInFirestore(
  userId: string,
  projectId: string,
  updates: Partial<UserSavedProject>
): Promise<void> {
  const projectsPath = `users/${userId}/projects/${projectId}`;
  const cleanedUpdates = stripUndefined(updates);
  try {
    const projectRef = doc(db, 'users', userId, 'projects', projectId);
    await updateDoc(projectRef, cleanedUpdates as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, projectsPath);
  }
}

// Check if current signed-in Firebase user is authorized to run privileged Firestore directory writes
export async function hasActiveFirebaseAdminSession(): Promise<boolean> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return false;
  if (fbUser.email?.toLowerCase() === PRIMARY_OWNER_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', fbUser.uid));
    return snap.exists() && snap.data()?.status === 'active';
  } catch {
    return false;
  }
}

// Provision optional Firebase Email/Password auth user on isolated secondary instance
export async function provisionSecondaryFirebaseUser(
  fullName: string,
  email: string,
  password: string
): Promise<{ ok: boolean; uid?: string; reason?: string }> {
  if (!password || password.length < 6) {
    return { ok: false, reason: 'short-password' };
  }
  try {
    const secondaryName = 'AdminUserProvisioner';
    const secondaryApp =
      getApps().find((a) => a.name === secondaryName) ||
      initializeApp(firebaseConfig, secondaryName);
    const secondaryAuth = getAuth(secondaryApp);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
    if (fullName.trim()) {
      await firebaseUpdateProfile(cred.user, { displayName: fullName.trim() });
    }
    const createdUid = cred.user.uid;
    await firebaseSignOut(secondaryAuth);
    return { ok: true, uid: createdUid };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || 'unknown';
    return { ok: false, reason: code };
  }
}

// Sync a PlatformUserRecord into Firestore /platform_users, /admins (if staff), and /users/{uid}
export async function syncPlatformMemberToFirestore(
  member: PlatformUserRecord
): Promise<{ synced: boolean; error?: string }> {
  const fbUser = auth.currentUser;
  if (!fbUser) {
    return { synced: false, error: 'Not signed into Firebase Admin session.' };
  }

  const memberId = sanitizeFirestoreId(member.id);
  const memberPath = `platform_users/${memberId}`;
  const now = new Date().toISOString().slice(0, 64);

  const memberPayload = stripUndefined({
    id: memberId,
    uid: member.uid ? String(member.uid).slice(0, 128) : undefined,
    fullName: member.fullName.trim().slice(0, 128) || 'Platform Member',
    email: member.email.trim().toLowerCase().slice(0, 256),
    phone: member.phone ? member.phone.trim().slice(0, 32) : undefined,
    role: member.role,
    status: member.status,
    department: member.department ? member.department.trim().slice(0, 64) : undefined,
    jobTitle: member.jobTitle ? member.jobTitle.trim().slice(0, 64) : undefined,
    authMethod: member.authMethod || 'hybrid',
    permissions: member.permissions || getDefaultPermissionsForRole(member.role),
    notes: member.notes ? member.notes.trim().slice(0, 512) : undefined,
    createdBy: (member.createdBy || fbUser.email || PRIMARY_OWNER_EMAIL).slice(0, 256),
    lastLoginAt: member.lastLoginAt ? member.lastLoginAt.slice(0, 64) : undefined,
    createdAt: (member.createdAt || now).slice(0, 64),
    updatedAt: now,
  });

  try {
    await setDoc(doc(db, 'platform_users', memberId), memberPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, memberPath);
  }

  // Sync /admins/{adminId} if elevated staff role
  const adminDocId = sanitizeFirestoreId(member.uid || memberId);
  const adminPath = `admins/${adminDocId}`;
  if (isAdminRole(member.role)) {
    const adminPayload = stripUndefined({
      id: adminDocId,
      uid: member.uid ? String(member.uid).slice(0, 128) : undefined,
      fullName: memberPayload.fullName,
      email: memberPayload.email,
      role: member.role,
      status: member.status,
      department: memberPayload.department,
      jobTitle: memberPayload.jobTitle,
      permissions: memberPayload.permissions,
      createdBy: memberPayload.createdBy,
      createdAt: memberPayload.createdAt,
      updatedAt: now,
    });
    try {
      await setDoc(doc(db, 'admins', adminDocId), adminPayload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, adminPath);
    }
  } else if (adminDocId !== fbUser.uid) {
    // Demoted to customer — revoke /admins privilege record if one exists
    try {
      await deleteDoc(doc(db, 'admins', adminDocId));
    } catch (error) {
      if ((error as { code?: string })?.code === 'permission-denied') {
        handleFirestoreError(error, OperationType.DELETE, adminPath);
      }
    }
  }

  // If linked to a registered Firebase UID, also sync /users/{uid} role & status
  if (member.uid) {
    const uid = sanitizeFirestoreId(member.uid);
    const userPath = `users/${uid}`;
    try {
      await setDoc(
        doc(db, 'users', uid),
        stripUndefined({
          id: uid,
          fullName: memberPayload.fullName,
          email: memberPayload.email,
          phone: memberPayload.phone,
          role: member.role,
          status: member.status,
          department: memberPayload.department,
          jobTitle: memberPayload.jobTitle,
          updatedAt: now,
        }),
        { merge: true }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }

  return { synced: true };
}

export async function deletePlatformMemberFromFirestore(
  member: PlatformUserRecord
): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser) return;

  const memberId = sanitizeFirestoreId(member.id);
  const memberPath = `platform_users/${memberId}`;
  try {
    await deleteDoc(doc(db, 'platform_users', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, memberPath);
  }

  const adminDocId = sanitizeFirestoreId(member.uid || memberId);
  if (adminDocId !== fbUser.uid) {
    const adminPath = `admins/${adminDocId}`;
    try {
      await deleteDoc(doc(db, 'admins', adminDocId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, adminPath);
    }
  }
}

export async function writeAuditLogToFirestore(entry: AdminAuditLogEntry): Promise<void> {
  if (!auth.currentUser) return;
  const logId = sanitizeFirestoreId(entry.id);
  const logPath = `admin_audit_logs/${logId}`;
  try {
    await setDoc(
      doc(db, 'admin_audit_logs', logId),
      stripUndefined({
        id: logId,
        actorEmail: entry.actorEmail.slice(0, 256),
        actorName: entry.actorName?.slice(0, 128),
        action: entry.action.slice(0, 64),
        targetEmail: entry.targetEmail.slice(0, 256),
        targetName: entry.targetName?.slice(0, 128),
        summary: entry.summary.slice(0, 512),
        timestamp: entry.timestamp.slice(0, 64),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, logPath);
  }
}

// Fetch unified cloud directory & audit logs (for Bootstrapped Primary Admin)
export async function fetchPlatformDirectoryFromFirestore(): Promise<{
  members: PlatformUserRecord[];
  auditLogs: AdminAuditLogEntry[];
}> {
  if (!isBootstrappedFirebaseAdmin(auth.currentUser)) {
    return { members: [], auditLogs: [] };
  }

  const byEmail = new Map<string, PlatformUserRecord>();

  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    usersSnap.forEach((snapDoc) => {
      const d = snapDoc.data();
      if (!d.email) return;
      const email = String(d.email).toLowerCase();
      const role = (d.role as PlatformRole) || 'customer';
      byEmail.set(email, {
        id: sanitizeFirestoreId(d.id || snapDoc.id),
        uid: snapDoc.id,
        fullName: String(d.fullName || email.split('@')[0]),
        email,
        phone: d.phone ? String(d.phone) : undefined,
        role,
        status: (d.status as PlatformAccountStatus) || 'active',
        department: d.department ? String(d.department) : undefined,
        jobTitle: d.jobTitle ? String(d.jobTitle) : undefined,
        authMethod: 'google',
        permissions: getDefaultPermissionsForRole(role),
        isProtectedOwner: email === PRIMARY_OWNER_EMAIL,
        lastLoginAt: d.lastLoginAt ? String(d.lastLoginAt) : undefined,
        createdAt: String(d.createdAt || new Date().toISOString()),
        updatedAt: String(d.updatedAt || new Date().toISOString()),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  try {
    const membersSnap = await getDocs(collection(db, 'platform_users'));
    membersSnap.forEach((snapDoc) => {
      const d = snapDoc.data();
      if (!d.email) return;
      const email = String(d.email).toLowerCase();
      const prev = byEmail.get(email);
      const role = (d.role as PlatformRole) || prev?.role || 'customer';
      byEmail.set(email, {
        ...(prev || {}),
        id: sanitizeFirestoreId(d.id || snapDoc.id),
        uid: d.uid ? String(d.uid) : prev?.uid,
        fullName: String(d.fullName || prev?.fullName || email.split('@')[0]),
        email,
        phone: d.phone ? String(d.phone) : prev?.phone,
        role,
        status: (d.status as PlatformAccountStatus) || prev?.status || 'active',
        department: d.department ? String(d.department) : prev?.department,
        jobTitle: d.jobTitle ? String(d.jobTitle) : prev?.jobTitle,
        authMethod: d.authMethod || prev?.authMethod || 'hybrid',
        permissions: d.permissions || getDefaultPermissionsForRole(role),
        notes: d.notes ? String(d.notes) : prev?.notes,
        isProtectedOwner: email === PRIMARY_OWNER_EMAIL,
        createdBy: d.createdBy ? String(d.createdBy) : undefined,
        lastLoginAt: d.lastLoginAt ? String(d.lastLoginAt) : prev?.lastLoginAt,
        createdAt: String(d.createdAt || prev?.createdAt || new Date().toISOString()),
        updatedAt: String(d.updatedAt || new Date().toISOString()),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'platform_users');
  }

  const auditLogs: AdminAuditLogEntry[] = [];
  try {
    const auditSnap = await getDocs(collection(db, 'admin_audit_logs'));
    auditSnap.forEach((snapDoc) => {
      const d = snapDoc.data();
      auditLogs.push({
        id: snapDoc.id,
        actorEmail: String(d.actorEmail || ''),
        actorName: d.actorName ? String(d.actorName) : undefined,
        action: (d.action as AdminAuditLogEntry['action']) || 'user_updated',
        targetEmail: String(d.targetEmail || ''),
        targetName: d.targetName ? String(d.targetName) : undefined,
        summary: String(d.summary || ''),
        timestamp: String(d.timestamp || new Date().toISOString()),
      });
    });
    auditLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_audit_logs');
  }

  return {
    members: Array.from(byEmail.values()),
    auditLogs,
  };
}

const toIsoTimestamp = (val: unknown): string => {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) return val;
  return new Date().toISOString();
};

const mapDocToContactInquiry = (docId: string, d: Record<string, unknown>): ContactInquiry => ({
  id: sanitizeFirestoreId(String(d.id || docId)),
  fullName: String(d.fullName || ''),
  email: String(d.email || ''),
  phone: String(d.phone || ''),
  topic: String(d.topic || 'General Inquiry'),
  message: String(d.message || ''),
  interestedModelId: d.interestedModelId ? String(d.interestedModelId) : undefined,
  interestedModelName: d.interestedModelName ? String(d.interestedModelName) : undefined,
  location: d.location ? String(d.location) : undefined,
  source: d.source ? String(d.source) : undefined,
  submitterUid: d.submitterUid ? String(d.submitterUid) : undefined,
  status: (['new', 'in_review', 'contacted', 'resolved'].includes(String(d.status))
    ? String(d.status)
    : 'new') as ContactInquiryStatus,
  adminNotes: d.adminNotes ? String(d.adminNotes) : undefined,
  createdAt: toIsoTimestamp(d.createdAt),
  updatedAt: toIsoTimestamp(d.updatedAt),
  syncedToCloud: true,
});

export interface CreateContactInquiryInput {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  interestedModelId?: string;
  interestedModelName?: string;
  location?: string;
  source?: string;
}

export async function submitContactInquiryToFirestore(
  input: CreateContactInquiryInput
): Promise<ContactInquiry> {
  const safeId = sanitizeFirestoreId(input.id);
  const path = `contact_inquiries/${safeId}`;
  const cleanFullName = input.fullName.trim().slice(0, 128);
  const cleanEmail = input.email.trim().toLowerCase().slice(0, 256);
  const cleanPhone = input.phone.trim().slice(0, 32);
  const cleanTopic = input.topic.trim().slice(0, 80) || 'General Inquiry';
  const cleanMessage = input.message.trim().slice(0, 1500);
  const cleanModelId = input.interestedModelId?.trim().slice(0, 64) || undefined;
  const cleanModelName = input.interestedModelName?.trim().slice(0, 128) || undefined;
  const cleanLocation = input.location?.trim().slice(0, 128) || undefined;
  const cleanSource = input.source?.trim().slice(0, 64) || 'homepage-cta';
  const currentUid = auth.currentUser?.uid ? String(auth.currentUser.uid).slice(0, 128) : undefined;

  const firestorePayload = {
    ...stripUndefined({
      id: safeId,
      fullName: cleanFullName,
      email: cleanEmail,
      phone: cleanPhone,
      topic: cleanTopic,
      message: cleanMessage,
      ...(cleanModelId ? { interestedModelId: cleanModelId } : {}),
      ...(cleanModelName ? { interestedModelName: cleanModelName } : {}),
      ...(cleanLocation ? { location: cleanLocation } : {}),
      ...(cleanSource ? { source: cleanSource } : {}),
      ...(currentUid ? { submitterUid: currentUid } : {}),
      status: 'new' as const,
    }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'contact_inquiries', safeId), firestorePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  const nowIso = new Date().toISOString();
  return {
    id: safeId,
    fullName: cleanFullName,
    email: cleanEmail,
    phone: cleanPhone,
    topic: cleanTopic,
    message: cleanMessage,
    interestedModelId: cleanModelId,
    interestedModelName: cleanModelName,
    location: cleanLocation,
    source: cleanSource,
    submitterUid: currentUid,
    status: 'new',
    createdAt: nowIso,
    updatedAt: nowIso,
    syncedToCloud: true,
  };
}

export function subscribeContactInquiriesFromFirestore(
  onData: (inquiries: ContactInquiry[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isBootstrappedFirebaseAdmin(auth.currentUser)) {
    onData([]);
    return () => {};
  }

  const q = query(collection(db, 'contact_inquiries'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: ContactInquiry[] = [];
      snapshot.forEach((snapDoc) => {
        list.push(mapDocToContactInquiry(snapDoc.id, snapDoc.data() as Record<string, unknown>));
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'contact_inquiries');
      } catch (wrapped) {
        if (onError) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(error)));
        }
      }
    }
  );
}

export async function fetchContactInquiriesFromFirestore(): Promise<ContactInquiry[]> {
  if (!isBootstrappedFirebaseAdmin(auth.currentUser)) {
    return [];
  }
  try {
    const q = query(collection(db, 'contact_inquiries'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    const list: ContactInquiry[] = [];
    snap.forEach((snapDoc) => {
      list.push(mapDocToContactInquiry(snapDoc.id, snapDoc.data() as Record<string, unknown>));
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'contact_inquiries');
  }
}

export async function updateContactInquiryInFirestore(
  inquiryId: string,
  updates: { status?: ContactInquiryStatus; adminNotes?: string }
): Promise<void> {
  const safeId = sanitizeFirestoreId(inquiryId);
  const path = `contact_inquiries/${safeId}`;
  const payload = {
    ...stripUndefined({
      ...(updates.status ? { status: updates.status } : {}),
      ...(updates.adminNotes !== undefined
        ? { adminNotes: updates.adminNotes.trim().slice(0, 1000) }
        : {}),
    }),
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(doc(db, 'contact_inquiries', safeId), payload as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactInquiryFromFirestore(inquiryId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(inquiryId);
  const path = `contact_inquiries/${safeId}`;
  try {
    await deleteDoc(doc(db, 'contact_inquiries', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
