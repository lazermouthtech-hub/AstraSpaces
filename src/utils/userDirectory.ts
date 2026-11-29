import {
  AdminAuditLogEntry,
  AdminPermissions,
  AdminSessionInfo,
  PlatformAccountStatus,
  PlatformRole,
  PlatformUserRecord,
  UserAccount,
} from '../types';
import { getRegisteredUsers, saveRegisteredUsers } from './authManager';

export const PRIMARY_OWNER_EMAIL = 'jude@10apples.com';
export const RUNTIME_OWNER_EMAIL = 'lazermouthtech@gmail.com';
const DIRECTORY_STORAGE_KEY = '10apples_platform_directory_v1';
const AUDIT_LOG_STORAGE_KEY = '10apples_admin_audit_logs_v1';
const ADMIN_SESSION_STORAGE_KEY = '10apples_current_admin_session';
const MASTER_PASSKEY_STORAGE_KEY = '10apples_master_admin_passkey';
export const DEFAULT_MASTER_PASSKEY = 'KingPere2022$';
export const DIRECTORY_CHANGE_EVENT = '10apples_directory_changed';

export const ROLE_META: Record<
  PlatformRole,
  {
    label: string;
    shortLabel: string;
    description: string;
    isStaff: boolean;
  }
> = {
  super_admin: {
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    description: 'Full unrestricted control over platform catalog, pricing, orders, team & security.',
    isStaff: true,
  },
  admin: {
    label: 'Administrator',
    shortLabel: 'Admin',
    description: 'Manage models, pricing, payment plans, orders, and platform operators.',
    isStaff: true,
  },
  operations_manager: {
    label: 'Operations & Production',
    shortLabel: 'Operations',
    description: 'Oversee customer build queues, factory progress milestones, shipping & site prep.',
    isStaff: true,
  },
  sales_advisor: {
    label: 'Sales Advisor',
    shortLabel: 'Sales Advisor',
    description: 'Assist clients with custom quotes, reservations, financing packages & customer records.',
    isStaff: true,
  },
  customer: {
    label: 'Customer',
    shortLabel: 'Customer',
    description: 'Standard homeowner client with 3D Configurator & Saved Builds portal access.',
    isStaff: false,
  },
};

export const isAdminRole = (role?: PlatformRole | string | null): boolean =>
  role === 'super_admin' ||
  role === 'admin' ||
  role === 'operations_manager' ||
  role === 'sales_advisor';

export const getDefaultPermissionsForRole = (role: PlatformRole): AdminPermissions => {
  switch (role) {
    case 'super_admin':
      return {
        manageOrders: true,
        manageCatalog: true,
        managePricing: true,
        manageUsers: true,
        manageBranding: true,
      };
    case 'admin':
      return {
        manageOrders: true,
        manageCatalog: true,
        managePricing: true,
        manageUsers: true,
        manageBranding: false,
      };
    case 'operations_manager':
      return {
        manageOrders: true,
        manageCatalog: false,
        managePricing: false,
        manageUsers: false,
        manageBranding: false,
      };
    case 'sales_advisor':
      return {
        manageOrders: true,
        manageCatalog: false,
        managePricing: false,
        manageUsers: false,
        manageBranding: false,
      };
    case 'customer':
    default:
      return {
        manageOrders: false,
        manageCatalog: false,
        managePricing: false,
        manageUsers: false,
        manageBranding: false,
      };
  }
};

export const sanitizeFirestoreId = (raw: string): string => {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return (cleaned || `usr-${Date.now()}`).slice(0, 128);
};

const nowIso = () => new Date().toISOString();

const SEED_DIRECTORY: PlatformUserRecord[] = [
  {
    id: 'adm-primary-owner',
    fullName: 'Jude (Primary Admin)',
    email: PRIMARY_OWNER_EMAIL,
    role: 'super_admin',
    status: 'active',
    department: 'Executive Leadership',
    jobTitle: 'Founder & Primary Administrator',
    authMethod: 'hybrid',
    portalPasskey: DEFAULT_MASTER_PASSKEY,
    permissions: getDefaultPermissionsForRole('super_admin'),
    notes: 'Primary platform administrator & bootstrapped Firestore owner.',
    isProtectedOwner: true,
    createdBy: 'system',
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
  },
  {
    id: 'adm-ops-lead',
    fullName: 'Kwame Boateng',
    email: 'kwame.ops@10apples.com',
    phone: '+233 24 555 0194',
    role: 'operations_manager',
    status: 'active',
    department: 'Factory & Logistics',
    jobTitle: 'Head of Modular Assembly & Dispatch',
    authMethod: 'passkey',
    portalPasskey: 'Ops10Apples#26',
    permissions: getDefaultPermissionsForRole('operations_manager'),
    notes: 'Coordinates sea freight manifests, clearing & on-site installation teams.',
    createdBy: PRIMARY_OWNER_EMAIL,
    createdAt: new Date(Date.now() - 86400000 * 18).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    id: 'adm-sales-advisor',
    fullName: 'Abena Mensah',
    email: 'abena.advisory@10apples.com',
    phone: '+233 50 441 8820',
    role: 'sales_advisor',
    status: 'active',
    department: 'Client Advisory',
    jobTitle: 'Senior Modular Housing Specialist',
    authMethod: 'hybrid',
    portalPasskey: 'Sales10Apples#26',
    permissions: getDefaultPermissionsForRole('sales_advisor'),
    notes: 'Handles buyer financing pre-qualification with partner banks & NHF.',
    createdBy: PRIMARY_OWNER_EMAIL,
    createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
    updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

const mapRegisteredUserToRecord = (u: UserAccount): PlatformUserRecord => {
  const emailLower = u.email.trim().toLowerCase();
  const isOwner = emailLower === PRIMARY_OWNER_EMAIL;
  const resolvedRole: PlatformRole = isOwner
    ? 'super_admin'
    : u.role || 'customer';
  return {
    id: sanitizeFirestoreId(u.id || `usr-${emailLower}`),
    uid: u.id && !u.id.startsWith('user-') && !u.id.startsWith('usr-') ? u.id : undefined,
    fullName: u.fullName || emailLower.split('@')[0] || 'Platform User',
    email: emailLower,
    phone: u.phone,
    role: resolvedRole,
    status: u.status || 'active',
    authMethod: 'hybrid',
    portalPasskey: u.password,
    permissions: getDefaultPermissionsForRole(resolvedRole),
    isProtectedOwner: isOwner,
    createdBy: 'self_registration',
    createdAt: u.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
};

export const getPlatformUsers = (): PlatformUserRecord[] => {
  let stored: PlatformUserRecord[] = [];
  try {
    const raw = localStorage.getItem(DIRECTORY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) stored = parsed;
    }
  } catch (e) {
    console.warn('Failed to parse platform directory', e);
  }

  const byEmail = new Map<string, PlatformUserRecord>();

  const seedOrBase = stored.length > 0 ? stored : SEED_DIRECTORY;
  seedOrBase.forEach((rec) => {
    if (!rec?.email) return;
    const rawEmail = rec.email.trim().toLowerCase();
    // Migrate previous default placeholder if uncustomized
    const isOldSeedPlaceholder =
      rec.id === 'adm-primary-owner' &&
      rawEmail === RUNTIME_OWNER_EMAIL &&
      rec.fullName === 'Primary Platform Owner';
    const email = isOldSeedPlaceholder ? PRIMARY_OWNER_EMAIL : rawEmail;
    const isOwner = email === PRIMARY_OWNER_EMAIL;
    byEmail.set(email, {
      ...rec,
      fullName: isOldSeedPlaceholder ? SEED_DIRECTORY[0].fullName : rec.fullName,
      email,
      id: sanitizeFirestoreId(rec.id || `usr-${email}`),
      role: isOwner ? 'super_admin' : rec.role || 'customer',
      status: isOwner ? 'active' : rec.status || 'active',
      portalPasskey: isOwner ? rec.portalPasskey || DEFAULT_MASTER_PASSKEY : rec.portalPasskey,
      permissions:
        rec.permissions ||
        getDefaultPermissionsForRole(isOwner ? 'super_admin' : rec.role || 'customer'),
      authMethod: rec.authMethod || 'hybrid',
      isProtectedOwner: isOwner || rec.isProtectedOwner,
    });
  });

  // Always ensure bootstrapped owner exists
  if (!byEmail.has(PRIMARY_OWNER_EMAIL)) {
    byEmail.set(PRIMARY_OWNER_EMAIL, SEED_DIRECTORY[0]);
  }

  // Merge registered users from authManager so any newly registered customer appears automatically
  const registered = getRegisteredUsers();
  registered.forEach((regUser) => {
    if (!regUser?.email) return;
    const email = regUser.email.trim().toLowerCase();
    const existing = byEmail.get(email);
    if (!existing) {
      byEmail.set(email, mapRegisteredUserToRecord(regUser));
    } else {
      byEmail.set(email, {
        ...existing,
        uid: existing.uid || (!regUser.id.startsWith('user-') && !regUser.id.startsWith('usr-') ? regUser.id : undefined),
        phone: existing.phone || regUser.phone,
      });
    }
  });

  return Array.from(byEmail.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
};

export const savePlatformUsers = (users: PlatformUserRecord[]): void => {
  try {
    localStorage.setItem(DIRECTORY_STORAGE_KEY, JSON.stringify(users));
    // Also mirror customer/passkey accounts to authManager storage for seamless login sync
    const existingReg = getRegisteredUsers();
    const regMap = new Map(existingReg.map((u) => [u.email.toLowerCase(), u]));
    users.forEach((rec) => {
      const email = rec.email.toLowerCase();
      const prev = regMap.get(email);
      regMap.set(email, {
        id: rec.uid || prev?.id || rec.id,
        fullName: rec.fullName,
        email,
        phone: rec.phone ?? prev?.phone,
        password: rec.portalPasskey || prev?.password || 'welcome123',
        role: rec.role,
        status: rec.status,
        createdAt: prev?.createdAt || rec.createdAt,
        savedProjects: prev?.savedProjects || [],
      });
    });
    saveRegisteredUsers(Array.from(regMap.values()));
    window.dispatchEvent(new CustomEvent(DIRECTORY_CHANGE_EVENT, { detail: users }));
  } catch (e) {
    console.error('Failed saving platform directory', e);
  }
};

export const findDirectoryUserByEmail = (emailInput?: string | null): PlatformUserRecord | undefined => {
  if (!emailInput) return undefined;
  const email = emailInput.trim().toLowerCase();
  return getPlatformUsers().find((u) => u.email.toLowerCase() === email);
};

export const upsertPlatformUser = (
  record: Partial<PlatformUserRecord> & { email: string; fullName: string },
  actor?: { email: string; name?: string }
): PlatformUserRecord => {
  const users = getPlatformUsers();
  const normalizedEmail = record.email.trim().toLowerCase();
  const existingIdx = users.findIndex(
    (u) => u.email.toLowerCase() === normalizedEmail || (record.id && u.id === record.id)
  );
  const existing = existingIdx >= 0 ? users[existingIdx] : undefined;
  const isOwner = normalizedEmail === PRIMARY_OWNER_EMAIL;
  const role: PlatformRole = isOwner ? 'super_admin' : record.role || existing?.role || 'customer';
  const status: PlatformAccountStatus = isOwner ? 'active' : record.status || existing?.status || 'active';
  const now = nowIso();

  const merged: PlatformUserRecord = {
    id: sanitizeFirestoreId(record.id || existing?.id || `${isAdminRole(role) ? 'adm' : 'usr'}-${Date.now()}`),
    uid: record.uid ?? existing?.uid,
    fullName: record.fullName.trim().slice(0, 128),
    email: normalizedEmail.slice(0, 256),
    phone: record.phone !== undefined ? record.phone.trim().slice(0, 32) || undefined : existing?.phone,
    role,
    status,
    department: record.department !== undefined ? record.department.trim().slice(0, 64) || undefined : existing?.department,
    jobTitle: record.jobTitle !== undefined ? record.jobTitle.trim().slice(0, 64) || undefined : existing?.jobTitle,
    authMethod: record.authMethod || existing?.authMethod || 'hybrid',
    portalPasskey: record.portalPasskey !== undefined ? record.portalPasskey : existing?.portalPasskey,
    permissions: record.permissions || (record.role && record.role !== existing?.role
      ? getDefaultPermissionsForRole(role)
      : existing?.permissions || getDefaultPermissionsForRole(role)),
    notes: record.notes !== undefined ? record.notes.trim().slice(0, 512) || undefined : existing?.notes,
    isProtectedOwner: isOwner || existing?.isProtectedOwner,
    createdBy: existing?.createdBy || actor?.email || PRIMARY_OWNER_EMAIL,
    lastLoginAt: record.lastLoginAt || existing?.lastLoginAt,
    createdAt: existing?.createdAt || record.createdAt || now,
    updatedAt: now,
  };

  const next = existingIdx >= 0
    ? users.map((u, idx) => (idx === existingIdx ? merged : u))
    : [merged, ...users];

  savePlatformUsers(next);
  return merged;
};

export const deletePlatformUser = (userId: string): { success: boolean; removed?: PlatformUserRecord; error?: string } => {
  const users = getPlatformUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) return { success: false, error: 'Account not found.' };
  if (target.isProtectedOwner || target.email.toLowerCase() === PRIMARY_OWNER_EMAIL) {
    return { success: false, error: 'The primary owner account cannot be deleted.' };
  }
  const currentSession = getCurrentAdminSession();
  if (currentSession && currentSession.email.toLowerCase() === target.email.toLowerCase()) {
    return { success: false, error: 'You cannot delete the admin account currently signed in.' };
  }

  const next = users.filter((u) => u.id !== userId);
  savePlatformUsers(next);
  return { success: true, removed: target };
};

export const getMasterAdminPasskey = (): string => {
  try {
    return localStorage.getItem(MASTER_PASSKEY_STORAGE_KEY) || DEFAULT_MASTER_PASSKEY;
  } catch {
    return DEFAULT_MASTER_PASSKEY;
  }
};

export const setMasterAdminPasskey = (nextKey: string): void => {
  const trimmed = nextKey.trim();
  if (trimmed.length >= 6) {
    localStorage.setItem(MASTER_PASSKEY_STORAGE_KEY, trimmed);
  }
};

export const getCurrentAdminSession = (): AdminSessionInfo | null => {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return null;
};

export const setCurrentAdminSession = (session: AdminSessionInfo | null): void => {
  try {
    if (session) {
      localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(session));
      localStorage.setItem('isAuthenticated', 'true');
    } else {
      localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      localStorage.removeItem('isAuthenticated');
    }
  } catch {
    // ignore
  }
};

export const authenticateAdminWithCredentials = (
  emailInput: string,
  passkeyInput: string
): { success: boolean; session?: AdminSessionInfo; error?: string } => {
  const passkey = passkeyInput.trim();
  const email = emailInput.trim().toLowerCase();
  const masterKey = getMasterAdminPasskey();

  // Mode 1: Direct Master Access Key without email specified
  if (!email && passkey === masterKey) {
    const owner = findDirectoryUserByEmail(PRIMARY_OWNER_EMAIL) || SEED_DIRECTORY[0];
    const session: AdminSessionInfo = {
      id: owner.id,
      uid: owner.uid,
      fullName: owner.fullName,
      email: owner.email,
      role: 'super_admin',
      permissions: getDefaultPermissionsForRole('super_admin'),
      authType: 'master_key',
      signedInAt: nowIso(),
    };
    setCurrentAdminSession(session);
    return { success: true, session };
  }

  if (!email) {
    return { success: false, error: 'Invalid master access key or enter your staff email.' };
  }

  const record = findDirectoryUserByEmail(email);
  if (!record) {
    return { success: false, error: 'No staff or admin account found for that email address.' };
  }
  if (!isAdminRole(record.role)) {
    return { success: false, error: 'This account is a customer account and does not have admin dashboard access.' };
  }
  if (record.status === 'suspended') {
    return { success: false, error: 'This admin account is currently suspended. Contact the Super Admin.' };
  }

  const validPasskey =
    (record.portalPasskey && passkey === record.portalPasskey) ||
    (record.isProtectedOwner && passkey === masterKey);

  if (!validPasskey) {
    return { success: false, error: 'Incorrect passkey for this admin account.' };
  }

  const updated = upsertPlatformUser({
    ...record,
    status: 'active',
    lastLoginAt: nowIso(),
  });

  const session: AdminSessionInfo = {
    id: updated.id,
    uid: updated.uid,
    fullName: updated.fullName,
    email: updated.email,
    role: updated.role,
    permissions: updated.permissions,
    authType: 'passkey',
    signedInAt: nowIso(),
  };
  setCurrentAdminSession(session);
  return { success: true, session };
};

export const authenticateAdminByGoogleEmail = (
  emailInput: string,
  uid?: string,
  displayName?: string
): { success: boolean; session?: AdminSessionInfo; error?: string } => {
  const email = emailInput.trim().toLowerCase();
  const isOwner = email === PRIMARY_OWNER_EMAIL || email === RUNTIME_OWNER_EMAIL;
  const record = findDirectoryUserByEmail(email);

  if (!isOwner && (!record || !isAdminRole(record.role))) {
    return {
      success: false,
      error: `Google account (${email}) is not registered in the Admin & Staff directory.`,
    };
  }

  if (record && record.status === 'suspended' && !isOwner) {
    return {
      success: false,
      error: 'Your staff account has been suspended by an administrator.',
    };
  }

  const resolvedRecord = upsertPlatformUser({
    ...(record || {
      fullName: displayName || 'Platform Owner',
      email,
      role: 'super_admin' as PlatformRole,
      status: 'active' as PlatformAccountStatus,
      authMethod: 'google',
      permissions: getDefaultPermissionsForRole('super_admin'),
    }),
    uid: uid || record?.uid,
    fullName: record?.fullName || displayName || email.split('@')[0],
    status: 'active',
    lastLoginAt: nowIso(),
  });

  const session: AdminSessionInfo = {
    id: resolvedRecord.id,
    uid: resolvedRecord.uid,
    fullName: resolvedRecord.fullName,
    email: resolvedRecord.email,
    role: resolvedRecord.role,
    permissions: resolvedRecord.permissions,
    authType: 'google',
    signedInAt: nowIso(),
  };
  setCurrentAdminSession(session);
  return { success: true, session };
};

export const getAdminAuditLogs = (): AdminAuditLogEntry[] => {
  try {
    const raw = localStorage.getItem(AUDIT_LOG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'audit-seed-1',
      actorEmail: PRIMARY_OWNER_EMAIL,
      actorName: 'Primary Platform Owner',
      action: 'user_added',
      targetEmail: 'kwame.ops@10apples.com',
      targetName: 'Kwame Boateng',
      summary: 'Provisioned Operations & Production access for Factory & Logistics coordination.',
      timestamp: new Date(Date.now() - 86400000 * 18).toISOString(),
    },
    {
      id: 'audit-seed-2',
      actorEmail: PRIMARY_OWNER_EMAIL,
      actorName: 'Primary Platform Owner',
      action: 'user_added',
      targetEmail: 'abena.advisory@10apples.com',
      targetName: 'Abena Mensah',
      summary: 'Added Sales Advisor role for buyer mortgage & NHF scheme assistance.',
      timestamp: new Date(Date.now() - 86400000 * 12).toISOString(),
    },
  ];
};

export const appendAdminAuditLog = (
  entry: Omit<AdminAuditLogEntry, 'id' | 'timestamp'>
): AdminAuditLogEntry => {
  const newEntry: AdminAuditLogEntry = {
    id: `audit-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    timestamp: nowIso(),
    ...entry,
  };
  try {
    const existing = getAdminAuditLogs();
    const next = [newEntry, ...existing].slice(0, 150);
    localStorage.setItem(AUDIT_LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return newEntry;
};
