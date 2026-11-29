import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  History,
  KeyRound,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AdminAuditLogEntry,
  AdminPermissions,
  PlatformAccountStatus,
  PlatformAuthMethod,
  PlatformRole,
  PlatformUserRecord,
} from '../../types';
import {
  appendAdminAuditLog,
  deletePlatformUser,
  DIRECTORY_CHANGE_EVENT,
  getAdminAuditLogs,
  getCurrentAdminSession,
  getDefaultPermissionsForRole,
  getMasterAdminPasskey,
  getPlatformUsers,
  isAdminRole,
  PRIMARY_OWNER_EMAIL,
  ROLE_META,
  sanitizeFirestoreId,
  savePlatformUsers,
  setMasterAdminPasskey,
  upsertPlatformUser,
} from '../../utils/userDirectory';
import { getOrders } from '../../utils/orderManager';
import { useAuth } from '../../context/AuthContext';
import {
  auth,
  deletePlatformMemberFromFirestore,
  fetchPlatformDirectoryFromFirestore,
  isBootstrappedFirebaseAdmin,
  provisionSecondaryFirebaseUser,
  syncPlatformMemberToFirestore,
  writeAuditLogToFirestore,
} from '../../lib/firebase';
import { formatCurrency } from '../../utils/currency';
import { useAppConfig } from '../../context/AppConfigContext';

type SubSectionTab = 'directory' | 'roles' | 'audit';
type QuickSegment = 'all' | 'staff' | 'customers' | 'suspended';

const PERMISSION_META: {
  key: keyof AdminPermissions;
  label: string;
  description: string;
}[] = [
  {
    key: 'manageOrders',
    label: 'Orders & Production',
    description: 'View & update reservations, work orders, logistics & factory progress stages.',
  },
  {
    key: 'manageCatalog',
    label: 'Models & 3D Catalog',
    description: 'Manage house models, bedrooms, wall cladding, windows, finishes & 3D viewer.',
  },
  {
    key: 'managePricing',
    label: 'Pricing & Payment Plans',
    description: 'Edit base prices, currencies, exchange rates, freight fees & financing rules.',
  },
  {
    key: 'manageUsers',
    label: 'Users & Admin Access',
    description: 'Create, invite, promote, suspend or remove users, staff & administrators.',
  },
  {
    key: 'manageBranding',
    label: 'Branding & Storefront',
    description: 'Modify brand copy, support contact email, deposit fee & theme accents.',
  },
];

const STAFF_ROLES: PlatformRole[] = [
  'super_admin',
  'admin',
  'operations_manager',
  'sales_advisor',
];

const ALL_ROLES: PlatformRole[] = [...STAFF_ROLES, 'customer'];

const generateSecurePasskey = (): string => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const symbols = '!@#$%';
  let code = '10A-';
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  code += symbols[Math.floor(Math.random() * symbols.length)];
  return code;
};

const formatShortDate = (iso?: string): string => {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const formatDateTime = (iso?: string): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const UsersAdminsManager: React.FC = () => {
  const { config } = useAppConfig();
  const { firebaseUser, signInWithGoogle } = useAuth();
  const activeAdminSession = getCurrentAdminSession();

  const [subTab, setSubTab] = useState<SubSectionTab>('directory');
  const [users, setUsers] = useState<PlatformUserRecord[]>(() => getPlatformUsers());
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>(() => getAdminAuditLogs());

  // Directory filters
  const [segment, setSegment] = useState<QuickSegment>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'role' | 'lastLogin'>('newest');
  const [auditSearch, setAuditSearch] = useState('');

  // Sync & Toast feedback
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add / Invite Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [addAccountKind, setAddAccountKind] = useState<'staff' | 'customer'>('staff');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newDepartment, setNewDepartment] = useState('');
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newRole, setNewRole] = useState<PlatformRole>('admin');
  const [newStatus, setNewStatus] = useState<PlatformAccountStatus>('active');
  const [newAuthMethod, setNewAuthMethod] = useState<PlatformAuthMethod>('hybrid');
  const [newPasskey, setNewPasskey] = useState<string>(() => generateSecurePasskey());
  const [showNewPasskey, setShowNewPasskey] = useState(true);
  const [newPermissions, setNewPermissions] = useState<AdminPermissions>(() =>
    getDefaultPermissionsForRole('admin')
  );
  const [newNotes, setNewNotes] = useState('');
  const [provisionFirebaseEmail, setProvisionFirebaseEmail] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  // Inspector / Edit Drawer state
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<PlatformUserRecord | null>(null);
  const [showEditPasskey, setShowEditPasskey] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Master Access Key Rotation state
  const [masterKeyInput, setMasterKeyInput] = useState<string>(() => getMasterAdminPasskey());
  const [showMasterKey, setShowMasterKey] = useState(false);

  const actorInfo = useMemo(
    () => ({
      email:
        firebaseUser?.email ||
        activeAdminSession?.email ||
        PRIMARY_OWNER_EMAIL,
      name:
        firebaseUser?.displayName ||
        activeAdminSession?.fullName ||
        'Primary Platform Owner',
    }),
    [firebaseUser, activeAdminSession]
  );

  const isCloudAdminConnected = Boolean(
    firebaseUser &&
      firebaseUser.emailVerified &&
      (firebaseUser.email?.toLowerCase() === PRIMARY_OWNER_EMAIL ||
        firebaseUser.email?.toLowerCase() === 'lazermouthtech@gmail.com' ||
        users.some(
          (u) =>
            u.email.toLowerCase() === firebaseUser.email?.toLowerCase() &&
            isAdminRole(u.role) &&
            u.status === 'active'
        ))
  );

  const showToast = (type: 'success' | 'error', text: string) => {
    setBannerMsg({ type, text });
    setTimeout(() => {
      setBannerMsg((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  useEffect(() => {
    const syncLocal = () => {
      setUsers(getPlatformUsers());
      setAuditLogs(getAdminAuditLogs());
    };
    window.addEventListener(DIRECTORY_CHANGE_EVENT, syncLocal);
    return () => window.removeEventListener(DIRECTORY_CHANGE_EVENT, syncLocal);
  }, []);

  const ordersByEmail = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getOrders>>();
    getOrders().forEach((ord) => {
      const email = ord.customer?.email?.trim().toLowerCase();
      if (!email) return;
      const list = map.get(email) || [];
      list.push(ord);
      map.set(email, list);
    });
    return map;
  }, [users]);

  const stats = useMemo(() => {
    const total = users.length;
    const staffCount = users.filter((u) => isAdminRole(u.role)).length;
    const customerCount = users.filter((u) => !isAdminRole(u.role)).length;
    const attentionCount = users.filter(
      (u) => u.status === 'suspended' || u.status === 'invited'
    ).length;
    const activeAdmins = users.filter(
      (u) => isAdminRole(u.role) && u.status === 'active'
    ).length;
    return { total, staffCount, customerCount, attentionCount, activeAdmins };
  }, [users]);

  const filteredUsers = useMemo(() => {
    return users
      .filter((u) => {
        if (segment === 'staff' && !isAdminRole(u.role)) return false;
        if (segment === 'customers' && isAdminRole(u.role)) return false;
        if (segment === 'suspended' && u.status !== 'suspended' && u.status !== 'invited') {
          return false;
        }
        if (roleFilter !== 'all' && u.role !== roleFilter) return false;
        if (statusFilter !== 'all' && u.status !== statusFilter) return false;

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            u.fullName.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            (u.phone && u.phone.toLowerCase().includes(q)) ||
            (u.department && u.department.toLowerCase().includes(q)) ||
            (u.jobTitle && u.jobTitle.toLowerCase().includes(q)) ||
            u.id.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.fullName.localeCompare(b.fullName);
        if (sortBy === 'role') {
          const rank = (r: PlatformRole) => ALL_ROLES.indexOf(r);
          return rank(a.role) - rank(b.role);
        }
        if (sortBy === 'lastLogin') {
          return (
            new Date(b.lastLoginAt || 0).getTime() -
            new Date(a.lastLoginAt || 0).getTime()
          );
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [users, segment, roleFilter, statusFilter, searchQuery, sortBy]);

  const filteredAuditLogs = useMemo(() => {
    if (!auditSearch.trim()) return auditLogs;
    const q = auditSearch.toLowerCase();
    return auditLogs.filter(
      (a) =>
        a.actorEmail.toLowerCase().includes(q) ||
        a.targetEmail.toLowerCase().includes(q) ||
        (a.targetName && a.targetName.toLowerCase().includes(q)) ||
        a.summary.toLowerCase().includes(q) ||
        a.action.toLowerCase().includes(q)
    );
  }, [auditLogs, auditSearch]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) || null,
    [users, selectedUserId]
  );

  const recordAuditAndCloud = async (
    entry: Omit<AdminAuditLogEntry, 'id' | 'timestamp'>,
    savedRecord?: PlatformUserRecord
  ) => {
    const logged = appendAdminAuditLog(entry);
    setAuditLogs(getAdminAuditLogs());

    if (auth.currentUser && isCloudAdminConnected) {
      try {
        if (savedRecord) {
          await syncPlatformMemberToFirestore(savedRecord);
        }
        await writeAuditLogToFirestore(logged);
      } catch (err) {
        console.warn('Firestore background sync notice:', err);
      }
    }
  };

  const handleConnectGoogleAdmin = async () => {
    setIsSyncingCloud(true);
    const res = await signInWithGoogle();
    if (!res.success) {
      setIsSyncingCloud(false);
      showToast('error', res.error || 'Google authentication did not complete.');
      return;
    }
    await handleSyncFirestoreNow();
    setIsSyncingCloud(false);
  };

  const handleSyncFirestoreNow = async () => {
    if (!auth.currentUser) {
      showToast('error', 'Connect a Google Firebase admin account first to sync Firestore.');
      return;
    }
    setIsSyncingCloud(true);
    try {
      // Push local directory entries to Firestore when bootstrapped owner is signed in
      if (isBootstrappedFirebaseAdmin(auth.currentUser)) {
        const localUsers = getPlatformUsers();
        for (const member of localUsers) {
          await syncPlatformMemberToFirestore(member);
        }
        const cloud = await fetchPlatformDirectoryFromFirestore();
        if (cloud.members.length > 0) {
          const mergedByEmail = new Map<string, PlatformUserRecord>();
          localUsers.forEach((m) => mergedByEmail.set(m.email.toLowerCase(), m));
          cloud.members.forEach((c) => {
            const prev = mergedByEmail.get(c.email.toLowerCase());
            mergedByEmail.set(c.email.toLowerCase(), {
              ...c,
              portalPasskey: prev?.portalPasskey || c.portalPasskey,
              isProtectedOwner: prev?.isProtectedOwner || c.email === PRIMARY_OWNER_EMAIL,
            });
          });
          const mergedList = Array.from(mergedByEmail.values());
          savePlatformUsers(mergedList);
          setUsers(mergedList);
        }
        if (cloud.auditLogs.length > 0) {
          const localLogs = getAdminAuditLogs();
          const byId = new Map<string, AdminAuditLogEntry>();
          [...cloud.auditLogs, ...localLogs].forEach((l) => byId.set(l.id, l));
          setAuditLogs(
            Array.from(byId.values()).sort(
              (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            )
          );
        }
        showToast('success', 'Synchronized users, admins & audit trail with Cloud Firestore.');
      } else if (isCloudAdminConnected) {
        for (const member of getPlatformUsers()) {
          await syncPlatformMemberToFirestore(member);
        }
        showToast('success', 'Pushed platform directory records to Cloud Firestore.');
      } else {
        showToast(
          'error',
          `Signed in as ${auth.currentUser.email}, which is not an active Firestore admin.`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Firestore synchronization failed.';
      showToast('error', msg);
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const openAddModal = (kind: 'staff' | 'customer') => {
    setAddAccountKind(kind);
    const initialRole: PlatformRole = kind === 'staff' ? 'admin' : 'customer';
    setNewFullName('');
    setNewEmail('');
    setNewPhone('');
    setNewDepartment(kind === 'staff' ? 'Operations' : '');
    setNewJobTitle(kind === 'staff' ? 'Platform Administrator' : '');
    setNewRole(initialRole);
    setNewStatus('active');
    setNewAuthMethod(kind === 'staff' ? 'hybrid' : 'google');
    setNewPasskey(generateSecurePasskey());
    setNewPermissions(getDefaultPermissionsForRole(initialRole));
    setNewNotes('');
    setProvisionFirebaseEmail(false);
    setShowAddModal(true);
  };

  const handleRoleChangeInAddModal = (role: PlatformRole) => {
    setNewRole(role);
    setAddAccountKind(isAdminRole(role) ? 'staff' : 'customer');
    setNewPermissions(getDefaultPermissionsForRole(role));
    if (!newJobTitle.trim() || Object.values(ROLE_META).some((m) => m.label === newJobTitle)) {
      setNewJobTitle(isAdminRole(role) ? ROLE_META[role].label : '');
    }
  };

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = newEmail.trim().toLowerCase();
    const trimmedName = newFullName.trim();

    if (!trimmedName || !trimmedEmail || !trimmedEmail.includes('@')) {
      showToast('error', 'Please enter a valid full name and email address.');
      return;
    }

    if (users.some((u) => u.email.toLowerCase() === trimmedEmail)) {
      showToast('error', 'An account with this email already exists in the directory. Edit the existing row instead.');
      return;
    }

    if (newAuthMethod !== 'google' && newPasskey.trim().length < 6) {
      showToast('error', 'Portal passkey / password must be at least 6 characters.');
      return;
    }

    setIsCreatingUser(true);

    let firebaseUid: string | undefined;
    let firebaseProvisionNote = '';

    if (provisionFirebaseEmail && newPasskey.trim().length >= 6) {
      const prov = await provisionSecondaryFirebaseUser(
        trimmedName,
        trimmedEmail,
        newPasskey.trim()
      );
      if (prov.ok && prov.uid) {
        firebaseUid = prov.uid;
        firebaseProvisionNote = ' Created Firebase Auth credentials.';
      } else if (prov.reason === 'auth/operation-not-allowed') {
        firebaseProvisionNote =
          ' Firebase email/password signup is disabled in console; pre-authorized for Google Sign-In & Admin Portal passkey.';
      } else if (prov.reason === 'auth/email-already-in-use') {
        firebaseProvisionNote =
          ' Account already exists in Firebase Auth; linked directory permissions.';
      }
    }

    const created = upsertPlatformUser(
      {
        id: sanitizeFirestoreId(
          firebaseUid || `${isAdminRole(newRole) ? 'adm' : 'usr'}-${Date.now()}`
        ),
        uid: firebaseUid,
        fullName: trimmedName,
        email: trimmedEmail,
        phone: newPhone.trim() || undefined,
        role: newRole,
        status: newStatus,
        department: newDepartment.trim() || undefined,
        jobTitle: newJobTitle.trim() || undefined,
        authMethod: newAuthMethod,
        portalPasskey: newAuthMethod === 'google' ? undefined : newPasskey.trim(),
        permissions: newPermissions,
        notes: newNotes.trim() || undefined,
      },
      actorInfo
    );

    setUsers(getPlatformUsers());

    await recordAuditAndCloud(
      {
        actorEmail: actorInfo.email,
        actorName: actorInfo.name,
        action: 'user_added',
        targetEmail: created.email,
        targetName: created.fullName,
        summary: `Added ${created.fullName} (${ROLE_META[created.role].label}) with status "${created.status}".`,
      },
      created
    );

    setIsCreatingUser(false);
    setShowAddModal(false);
    showToast(
      'success',
      `Added ${created.fullName} as ${ROLE_META[created.role].label}.${firebaseProvisionNote}`
    );
  };

  const openInspector = (user: PlatformUserRecord) => {
    setSelectedUserId(user.id);
    setEditDraft({ ...user, permissions: { ...user.permissions } });
    setShowEditPasskey(false);
    setConfirmDeleteId(null);
  };

  const handleSaveInspectorChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft || !selectedUser) return;

    const cleanEmail = editDraft.email.trim().toLowerCase();
    if (!editDraft.fullName.trim() || !cleanEmail.includes('@')) {
      showToast('error', 'Full name and a valid email address are required.');
      return;
    }

    const saved = upsertPlatformUser(
      {
        ...editDraft,
        email: cleanEmail,
      },
      actorInfo
    );

    setUsers(getPlatformUsers());

    const roleChanged = saved.role !== selectedUser.role;
    const statusChanged = saved.status !== selectedUser.status;
    const passkeyChanged =
      saved.portalPasskey && saved.portalPasskey !== selectedUser.portalPasskey;

    let action: AdminAuditLogEntry['action'] = 'user_updated';
    const changes: string[] = [];
    if (roleChanged) {
      action = 'role_changed';
      changes.push(`role -> ${ROLE_META[saved.role].label}`);
    }
    if (statusChanged) {
      action = 'status_changed';
      changes.push(`status -> ${saved.status}`);
    }
    if (passkeyChanged) {
      action = 'passkey_reset';
      changes.push('portal passkey updated');
    }
    if (changes.length === 0) changes.push('updated profile & permissions');

    await recordAuditAndCloud(
      {
        actorEmail: actorInfo.email,
        actorName: actorInfo.name,
        action,
        targetEmail: saved.email,
        targetName: saved.fullName,
        summary: `Updated ${saved.fullName} (${changes.join(', ')}).`,
      },
      saved
    );

    setSelectedUserId(null);
    setEditDraft(null);
    showToast('success', `Saved changes for ${saved.fullName}.`);
  };

  const handleQuickToggleStatus = async (user: PlatformUserRecord) => {
    if (user.isProtectedOwner || user.email.toLowerCase() === PRIMARY_OWNER_EMAIL) {
      showToast('error', 'The bootstrapped primary owner account cannot be suspended.');
      return;
    }
    const nextStatus: PlatformAccountStatus =
      user.status === 'suspended' ? 'active' : 'suspended';
    const updated = upsertPlatformUser(
      {
        ...user,
        status: nextStatus,
      },
      actorInfo
    );
    setUsers(getPlatformUsers());
    if (editDraft && editDraft.id === user.id) {
      setEditDraft(updated);
    }

    await recordAuditAndCloud(
      {
        actorEmail: actorInfo.email,
        actorName: actorInfo.name,
        action: 'status_changed',
        targetEmail: updated.email,
        targetName: updated.fullName,
        summary:
          nextStatus === 'suspended'
            ? `Suspended platform access for ${updated.fullName}.`
            : `Reactivated platform access for ${updated.fullName}.`,
      },
      updated
    );
    showToast(
      'success',
      nextStatus === 'suspended'
        ? `Suspended ${updated.fullName}.`
        : `Reactivated ${updated.fullName}.`
    );
  };

  const handleDeleteAccount = async (user: PlatformUserRecord) => {
    const res = deletePlatformUser(user.id);
    if (!res.success) {
      showToast('error', res.error || 'Could not delete account.');
      return;
    }

    setUsers(getPlatformUsers());
    setSelectedUserId(null);
    setEditDraft(null);
    setConfirmDeleteId(null);

    if (auth.currentUser && isCloudAdminConnected) {
      try {
        await deletePlatformMemberFromFirestore(user);
      } catch (err) {
        console.warn('Firestore delete cleanup notice:', err);
      }
    }

    await recordAuditAndCloud({
      actorEmail: actorInfo.email,
      actorName: actorInfo.name,
      action: 'user_removed',
      targetEmail: user.email,
      targetName: user.fullName,
      summary: `Removed ${user.fullName} (${ROLE_META[user.role].label}) from platform directory.`,
    });

    showToast('success', `Removed ${user.fullName} from the platform.`);
  };

  const handleSaveMasterPasskey = async () => {
    if (masterKeyInput.trim().length < 6) {
      showToast('error', 'Master Admin Passkey must be at least 6 characters.');
      return;
    }
    setMasterAdminPasskey(masterKeyInput.trim());
    await recordAuditAndCloud({
      actorEmail: actorInfo.email,
      actorName: actorInfo.name,
      action: 'master_key_updated',
      targetEmail: PRIMARY_OWNER_EMAIL,
      targetName: 'Master Admin Key',
      summary: 'Rotated global Master Admin Portal Access Key.',
    });
    showToast('success', 'Master Admin Access Key updated successfully.');
  };

  const handleCopyText = (id: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Full Name',
      'Email',
      'Phone',
      'Role',
      'Status',
      'Department',
      'Job Title',
      'Auth Method',
      'Orders',
      'Last Login',
      'Created At',
    ];
    const rows = filteredUsers.map((u) => {
      const orderCount = ordersByEmail.get(u.email.toLowerCase())?.length || 0;
      return [
        u.id,
        u.fullName,
        u.email,
        u.phone || '',
        ROLE_META[u.role].label,
        u.status,
        u.department || '',
        u.jobTitle || '',
        u.authMethod,
        String(orderCount),
        u.lastLoginAt || '',
        u.createdAt,
      ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`);
    });
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `10apples-users-admins-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Feedback Toast Banner */}
      {bannerMsg && (
        <div
          className={`px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold ${
            bannerMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{bannerMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Total Platform Accounts</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</span>
            <span className="text-xs text-slate-500">Synced directory</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Admins & Staff Operators</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">{stats.staffCount}</span>
            <span className="text-xs text-emerald-700 font-medium tabular-nums">
              {stats.activeAdmins} active
            </span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Customer Accounts</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">{stats.customerCount}</span>
            <span className="text-xs text-slate-500">Portal buyers</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Suspended / Pending</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">{stats.attentionCount}</span>
            <span className="text-xs text-slate-500">Requires review</span>
          </div>
        </div>
      </div>

      {/* Firebase Cloud Sync Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isCloudAdminConnected
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <Cloud className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 flex-wrap">
              <span>
                {isCloudAdminConnected
                  ? 'Firebase Firestore Admin Sync Connected'
                  : 'Local Admin Directory Active · Connect Firebase for Cloud Sync'}
              </span>
              {firebaseUser?.email && (
                <span className="text-slate-500 font-normal">
                  · {firebaseUser.email}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {isCloudAdminConnected
                ? 'Changes to admins, roles, suspensions & audit logs sync directly to Firestore security collections.'
                : `Sign in with Google (${PRIMARY_OWNER_EMAIL}) to synchronize accounts and RBAC rules with Cloud Firestore.`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!isCloudAdminConnected ? (
            <button
              type="button"
              onClick={handleConnectGoogleAdmin}
              disabled={isSyncingCloud}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
              <span>Connect Google Admin</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSyncFirestoreNow}
              disabled={isSyncingCloud}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
              <span>{isSyncingCloud ? 'Syncing...' : 'Sync Firestore Now'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Navigation Sub-Tabs + Primary Add Button */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit max-w-full overflow-x-auto">
            <button
              type="button"
              onClick={() => setSubTab('directory')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'directory'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Users & Admins ({stats.total})</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('roles')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'roles'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Roles & Passkey Policy</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('audit')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                subTab === 'audit'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Access Audit Log ({auditLogs.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => openAddModal('customer')}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 text-slate-600" />
              <span>Add Customer</span>
            </button>
            <button
              type="button"
              onClick={() => openAddModal('staff')}
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
            >
              <Plus className="w-4 h-4" />
              <span>Add Admin / Staff</span>
            </button>
          </div>
        </div>

        {/* SUB-TAB 1: DIRECTORY */}
        {subTab === 'directory' && (
          <div>
            {/* Filters Row */}
            <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl w-fit overflow-x-auto">
                {(
                  [
                    { id: 'all', label: `All (${stats.total})` },
                    { id: 'staff', label: `Admins & Staff (${stats.staffCount})` },
                    { id: 'customers', label: `Customers (${stats.customerCount})` },
                    { id: 'suspended', label: `Pending / Suspended (${stats.attentionCount})` },
                  ] as { id: QuickSegment; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSegment(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                      segment === item.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[220px] flex-1 sm:flex-initial">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, email, department..."
                    className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  />
                </div>

                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_META[r].label}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="invited">Invited</option>
                  <option value="suspended">Suspended</option>
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="name">Sort: Name A–Z</option>
                  <option value="role">Sort: Role Hierarchy</option>
                  <option value="lastLogin">Sort: Last Active</option>
                </select>
              </div>
            </div>

            {/* Table or Empty State */}
            {filteredUsers.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                  <Users className="w-5 h-5" />
                </div>
                <div className="text-sm font-bold text-slate-900">
                  No matching accounts found
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Adjust your filters or add a new administrator, staff operator, or customer account directly.
                </p>
                <div className="pt-1 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSegment('all');
                      setRoleFilter('all');
                      setStatusFilter('all');
                      setSearchQuery('');
                    }}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Clear Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddModal('staff')}
                    className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 cursor-pointer"
                  >
                    Add Admin / Staff
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/40 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <th className="py-3 pl-5 pr-3">Account Holder</th>
                      <th className="py-3 px-3">Role & Team</th>
                      <th className="py-3 px-3">Access & Sign-In</th>
                      <th className="py-3 px-3 text-right">Orders</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Activity</th>
                      <th className="py-3 pl-3 pr-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredUsers.map((user) => {
                      const orderCount = ordersByEmail.get(user.email.toLowerCase())?.length || 0;
                      const enabledPerms = PERMISSION_META.filter(
                        (p) => user.permissions?.[p.key]
                      ).map((p) => p.label.split(' ')[0]);
                      const isOwner =
                        user.isProtectedOwner || user.email.toLowerCase() === PRIMARY_OWNER_EMAIL;

                      return (
                        <tr
                          key={user.id}
                          onClick={() => openInspector(user)}
                          className="hover:bg-slate-50/90 transition-colors cursor-pointer"
                        >
                          <td className="py-3.5 pl-5 pr-3">
                            <div className="flex items-center gap-3 min-w-[220px]">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                                  isAdminRole(user.role)
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-700 border border-slate-200'
                                }`}
                              >
                                {getInitials(user.fullName)}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 flex items-center gap-1.5 truncate">
                                  <span className="truncate">{user.fullName}</span>
                                  {isOwner && (
                                    <span className="text-[11px] font-semibold text-orange-700">
                                      · Primary Owner
                                    </span>
                                  )}
                                </div>
                                <div className="text-slate-500 truncate flex items-center gap-1.5 mt-0.5">
                                  <span>{user.email}</span>
                                  {user.phone && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="tabular-nums">{user.phone}</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="font-semibold text-slate-900">
                              {ROLE_META[user.role].label}
                            </div>
                            <div className="text-slate-500 mt-0.5">
                              {user.department || (isAdminRole(user.role) ? 'Administration' : 'Homeowner')}
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="text-slate-700 font-medium">
                              {isAdminRole(user.role)
                                ? enabledPerms.length > 0
                                  ? enabledPerms.join(' · ')
                                  : 'Read-Only'
                                : '3D Studio · Orders Portal'}
                            </div>
                            <div className="text-slate-500 mt-0.5 flex items-center gap-1.5">
                              <span>
                                {user.authMethod === 'google'
                                  ? 'Google SSO'
                                  : user.authMethod === 'passkey'
                                  ? 'Email + Passkey'
                                  : 'Google SSO · Passkey'}
                              </span>
                              {user.uid && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-emerald-700 font-medium">Firebase Linked</span>
                                </>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 text-right tabular-nums font-semibold text-slate-900">
                            {orderCount}
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap">
                            {user.status === 'active' && (
                              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Active</span>
                              </span>
                            )}
                            {user.status === 'invited' && (
                              <span className="inline-flex items-center gap-1.5 text-amber-700 font-semibold">
                                <Clock className="w-3.5 h-3.5" />
                                <span>Invited</span>
                              </span>
                            )}
                            {user.status === 'suspended' && (
                              <span className="inline-flex items-center gap-1.5 text-red-700 font-semibold">
                                <Ban className="w-3.5 h-3.5" />
                                <span>Suspended</span>
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-3 whitespace-nowrap text-slate-500 tabular-nums">
                            <div>Joined {formatShortDate(user.createdAt)}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              Last seen: {formatShortDate(user.lastLoginAt)}
                            </div>
                          </td>

                          <td
                            className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openInspector(user)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Manage</span>
                              </button>
                              {!isOwner && (
                                <button
                                  type="button"
                                  onClick={() => handleQuickToggleStatus(user)}
                                  className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer transition-colors ${
                                    user.status === 'suspended'
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                      : 'border-slate-200 bg-white text-slate-600 hover:text-red-700 hover:border-red-200 hover:bg-red-50'
                                  }`}
                                  title={
                                    user.status === 'suspended'
                                      ? 'Restore account access'
                                      : 'Suspend account access'
                                  }
                                >
                                  {user.status === 'suspended' ? 'Restore' : 'Suspend'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SUB-TAB 2: ROLES & PASSKEY POLICY */}
        {subTab === 'roles' && (
          <div className="p-6 space-y-8">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Role-Based Access Control (RBAC) Matrix
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Default capability templates assigned when creating or promoting accounts. Individual overrides can be customized per operator in the Directory.
              </p>

              <div className="mt-4 overflow-x-auto border border-slate-200 rounded-2xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-3 px-4">Role Tier</th>
                      {PERMISSION_META.map((perm) => (
                        <th key={perm.key} className="py-3 px-3 text-center whitespace-nowrap">
                          {perm.label}
                        </th>
                      ))}
                      <th className="py-3 px-4 text-right">Assigned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ALL_ROLES.map((role) => {
                      const defaults = getDefaultPermissionsForRole(role);
                      const count = users.filter((u) => u.role === role).length;
                      return (
                        <tr key={role} className="hover:bg-slate-50/70">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-900">{ROLE_META[role].label}</div>
                            <div className="text-slate-500 mt-0.5 max-w-xs">
                              {ROLE_META[role].description}
                            </div>
                          </td>
                          {PERMISSION_META.map((perm) => (
                            <td key={perm.key} className="py-3.5 px-3 text-center">
                              {defaults[perm.key] ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
                              ) : (
                                <span className="text-slate-300 font-bold">—</span>
                              )}
                            </td>
                          ))}
                          <td className="py-3.5 px-4 text-right font-bold text-slate-900 tabular-nums">
                            {count}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Master Access Key Policy */}
            <div className="border-t border-slate-200 pt-6 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-1.5">
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-orange-600" />
                  <span>Master Staff Portal Passkey</span>
                </h4>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Used on the Staff / Admin login tab when authenticating directly without a staff email, or as the recovery passkey for the Primary Owner ({PRIMARY_OWNER_EMAIL}). Individual added admins can use their own Email + Portal Passkey or Google Sign-In.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <label className="block text-xs font-bold text-slate-700">
                  Active Master Admin Key
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showMasterKey ? 'text' : 'password'}
                      value={masterKeyInput}
                      onChange={(e) => setMasterKeyInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-mono font-semibold pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowMasterKey(!showMasterKey)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showMasterKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveMasterPasskey}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Update Key
                  </button>
                </div>
                <div className="text-[11px] text-slate-500">
                  Minimum 6 characters · Takes effect immediately on `/login`.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: ACCESS AUDIT LOG */}
        {subTab === 'audit' && (
          <div>
            <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  Administrative Security & Role Change Trail
                </h3>
                <p className="text-xs text-slate-500">
                  Immutable log of team invitations, role promotions, suspensions & credential updates.
                </p>
              </div>
              <div className="relative min-w-[240px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter audit events..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            {filteredAuditLogs.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No audit log events match your search.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredAuditLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50/70 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900">{entry.summary}</div>
                      <div className="text-slate-500 flex flex-wrap items-center gap-1.5">
                        <span>By {entry.actorName || entry.actorEmail}</span>
                        <span aria-hidden="true">·</span>
                        <span>Target: {entry.targetEmail}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px]">{entry.action}</span>
                      </div>
                    </div>
                    <div className="text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                      {formatDateTime(entry.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ADD / INVITE USER OR ADMIN MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {addAccountKind === 'staff'
                    ? 'Add Administrator or Staff Member'
                    : 'Add Platform Customer Account'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure role tier, sign-in credentials & granular permissions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit} className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Account Kind Segmented Toggle */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => handleRoleChangeInAddModal('admin')}
                  className={`py-2 rounded-lg font-bold transition-colors cursor-pointer ${
                    addAccountKind === 'staff'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Admin / Staff Operator
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleChangeInAddModal('customer')}
                  className={`py-2 rounded-lg font-bold transition-colors cursor-pointer ${
                    addAccountKind === 'customer'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Customer Account
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Full Name <span className="text-orange-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    placeholder="e.g. Nadia Owusu"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Email Address <span className="text-orange-600">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="nadia@10apples.com"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+233 24 000 0000"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Role Tier</label>
                  <select
                    value={newRole}
                    onChange={(e) => handleRoleChangeInAddModal(e.target.value as PlatformRole)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold cursor-pointer"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_META[r].label}
                      </option>
                    ))}
                  </select>
                </div>

                {addAccountKind === 'staff' && (
                  <>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Department</label>
                      <input
                        type="text"
                        value={newDepartment}
                        onChange={(e) => setNewDepartment(e.target.value)}
                        placeholder="e.g. Operations, Sales, Finance"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Job Title</label>
                      <input
                        type="text"
                        value={newJobTitle}
                        onChange={(e) => setNewJobTitle(e.target.value)}
                        placeholder="e.g. Project Coordinator"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Initial Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as PlatformAccountStatus)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold cursor-pointer"
                  >
                    <option value="active">Active (Immediate Access)</option>
                    <option value="invited">Invited (Pending First Login)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Authentication Mode</label>
                  <select
                    value={newAuthMethod}
                    onChange={(e) => setNewAuthMethod(e.target.value as PlatformAuthMethod)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold cursor-pointer"
                  >
                    <option value="hybrid">Google SSO + Email Passkey</option>
                    <option value="google">Google SSO Only</option>
                    <option value="passkey">Email + Portal Passkey Only</option>
                  </select>
                </div>
              </div>

              {newAuthMethod !== 'google' && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-slate-800">
                      Portal Passkey / Initial Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setNewPasskey(generateSecurePasskey())}
                      className="text-orange-600 hover:text-orange-700 font-bold cursor-pointer"
                    >
                      Regenerate Passkey
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <input
                        type={showNewPasskey ? 'text' : 'password'}
                        value={newPasskey}
                        onChange={(e) => setNewPasskey(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl font-mono font-semibold pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPasskey(!showNewPasskey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showNewPasskey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyText('new-passkey', newPasskey)}
                      className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === 'new-passkey' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy</span>
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-slate-600 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={provisionFirebaseEmail}
                      onChange={(e) => setProvisionFirebaseEmail(e.target.checked)}
                      className="rounded border-slate-300 text-orange-600 accent-orange-600"
                    />
                    <span>
                      Also register Email/Password credential in Firebase Auth (if Email provider is enabled in Firebase Console)
                    </span>
                  </label>
                </div>
              )}

              {/* Granular Staff Permissions */}
              {isAdminRole(newRole) && (
                <div className="space-y-2.5">
                  <div className="font-bold text-slate-800">
                    Dashboard Capability Permissions
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PERMISSION_META.map((perm) => (
                      <label
                        key={perm.key}
                        className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 flex items-start gap-2.5 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={newPermissions[perm.key]}
                          onChange={(e) =>
                            setNewPermissions({
                              ...newPermissions,
                              [perm.key]: e.target.checked,
                            })
                          }
                          className="mt-0.5 rounded border-slate-300 accent-orange-600"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{perm.label}</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">{perm.description}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Internal Notes</label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Optional scope, region assignment, or verification notes..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingUser}
                  className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{isCreatingUser ? 'Provisioning...' : 'Save Account'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT & INSPECT ACCOUNT DRAWER / MODAL */}
      {selectedUser && editDraft && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-end">
          <div className="bg-white h-full max-w-xl w-full border-l border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {getInitials(editDraft.fullName)}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 truncate">
                    {selectedUser.fullName}
                  </h3>
                  <div className="text-xs text-slate-500 truncate flex items-center gap-1.5">
                    <span>{selectedUser.email}</span>
                    {selectedUser.uid && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[11px]">UID {selectedUser.uid.slice(0, 8)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedUserId(null);
                  setEditDraft(null);
                }}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveInspectorChanges}
              className="flex-1 overflow-y-auto p-6 space-y-6 text-xs"
            >
              {/* Status & Quick Actions Bar */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-slate-500 font-semibold">Current Status</div>
                  <div className="font-bold text-slate-900 capitalize mt-0.5 flex items-center gap-1.5">
                    {editDraft.status === 'active' && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                    {editDraft.status === 'invited' && (
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                    )}
                    {editDraft.status === 'suspended' && (
                      <Ban className="w-3.5 h-3.5 text-red-600" />
                    )}
                    <span>{editDraft.status}</span>
                    {editDraft.isProtectedOwner && (
                      <span className="text-orange-700 font-semibold">
                        · Protected Primary Owner
                      </span>
                    )}
                  </div>
                </div>
                {!editDraft.isProtectedOwner &&
                  editDraft.email.toLowerCase() !== PRIMARY_OWNER_EMAIL && (
                    <button
                      type="button"
                      onClick={() => handleQuickToggleStatus(editDraft)}
                      className={`px-3 py-1.5 rounded-xl font-bold border cursor-pointer ${
                        editDraft.status === 'suspended'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-red-50 border-red-200 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      {editDraft.status === 'suspended' ? 'Restore Access' : 'Suspend Account'}
                    </button>
                  )}
              </div>

              {/* Core Profile Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editDraft.fullName}
                    onChange={(e) => setEditDraft({ ...editDraft, fullName: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    disabled={Boolean(editDraft.isProtectedOwner)}
                    value={editDraft.email}
                    onChange={(e) => setEditDraft({ ...editDraft, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={editDraft.phone || ''}
                    onChange={(e) => setEditDraft({ ...editDraft, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Role Tier</label>
                  <select
                    disabled={Boolean(editDraft.isProtectedOwner)}
                    value={editDraft.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as PlatformRole;
                      setEditDraft({
                        ...editDraft,
                        role: nextRole,
                        permissions: getDefaultPermissionsForRole(nextRole),
                      });
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_META[r].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Department</label>
                  <input
                    type="text"
                    value={editDraft.department || ''}
                    onChange={(e) => setEditDraft({ ...editDraft, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Job Title</label>
                  <input
                    type="text"
                    value={editDraft.jobTitle || ''}
                    onChange={(e) => setEditDraft({ ...editDraft, jobTitle: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Auth & Portal Passkey */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-slate-800">Sign-In & Credentials</div>
                  <select
                    value={editDraft.authMethod}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        authMethod: e.target.value as PlatformAuthMethod,
                      })
                    }
                    className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-semibold cursor-pointer"
                  >
                    <option value="hybrid">Google SSO + Passkey</option>
                    <option value="google">Google SSO Only</option>
                    <option value="passkey">Email + Passkey Only</option>
                  </select>
                </div>

                {editDraft.authMethod !== 'google' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 font-medium">Portal Passkey / Password</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditDraft({
                            ...editDraft,
                            portalPasskey: generateSecurePasskey(),
                          })
                        }
                        className="text-orange-600 hover:text-orange-700 font-bold cursor-pointer"
                      >
                        Reset Passkey
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showEditPasskey ? 'text' : 'password'}
                          value={editDraft.portalPasskey || ''}
                          onChange={(e) =>
                            setEditDraft({ ...editDraft, portalPasskey: e.target.value })
                          }
                          placeholder="Set custom portal passkey..."
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono pr-9"
                        />
                        <button
                          type="button"
                          onClick={() => setShowEditPasskey(!showEditPasskey)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showEditPasskey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      {editDraft.portalPasskey && (
                        <button
                          type="button"
                          onClick={() => handleCopyText('edit-pass', editDraft.portalPasskey || '')}
                          className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === 'edit-pass' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>Copy</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Granular Permissions (when Staff Role) */}
              {isAdminRole(editDraft.role) && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">Custom Staff Permissions</span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditDraft({
                          ...editDraft,
                          permissions: getDefaultPermissionsForRole(editDraft.role),
                        })
                      }
                      className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                    >
                      Apply Role Defaults
                    </button>
                  </div>
                  <div className="space-y-2">
                    {PERMISSION_META.map((perm) => (
                      <label
                        key={perm.key}
                        className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{perm.label}</div>
                          <div className="text-[11px] text-slate-500">{perm.description}</div>
                        </div>
                        <input
                          type="checkbox"
                          disabled={Boolean(editDraft.isProtectedOwner)}
                          checked={Boolean(editDraft.permissions?.[perm.key])}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              permissions: {
                                ...editDraft.permissions,
                                [perm.key]: e.target.checked,
                              },
                            })
                          }
                          className="w-4 h-4 rounded border-slate-300 accent-orange-600"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Linked Orders Lookup */}
              <div className="space-y-2">
                <div className="font-bold text-slate-800 flex items-center justify-between">
                  <span>Linked Reservations & Orders</span>
                  <span className="text-slate-500 tabular-nums">
                    {(ordersByEmail.get(selectedUser.email.toLowerCase()) || []).length} total
                  </span>
                </div>
                {(ordersByEmail.get(selectedUser.email.toLowerCase()) || []).length === 0 ? (
                  <div className="p-3.5 rounded-xl border border-dashed border-slate-200 text-slate-500">
                    No customer orders matched to {selectedUser.email}.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {(ordersByEmail.get(selectedUser.email.toLowerCase()) || []).map((ord) => (
                      <div key={ord.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900">{ord.customization.modelName}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {ord.id} · {ord.status.replace(/_/g, ' ')}
                          </div>
                        </div>
                        <div className="font-bold text-slate-900 tabular-nums">
                          {formatCurrency(ord.pricing.totalPrice || 0, config.currency || 'USD', {
                            ratesMap: config.exchangeRates,
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Admin Notes</label>
                <textarea
                  rows={2}
                  value={editDraft.notes || ''}
                  onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              {/* Footer Actions */}
              <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                {!editDraft.isProtectedOwner &&
                editDraft.email.toLowerCase() !== PRIMARY_OWNER_EMAIL ? (
                  confirmDeleteId === editDraft.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteAccount(editDraft)}
                        className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold cursor-pointer"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(editDraft.id)}
                      className="px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove User</span>
                    </button>
                  )
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Primary Owner cannot be removed
                  </span>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserId(null);
                      setEditDraft(null);
                    }}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
