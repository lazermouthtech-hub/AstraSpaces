import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  auth,
  deleteContactInquiryFromFirestore,
  fetchContactInquiriesFromFirestore,
  isBootstrappedFirebaseAdmin,
  submitContactInquiryToFirestore,
  subscribeContactInquiriesFromFirestore,
  updateContactInquiryInFirestore,
} from '../../lib/firebase';
import { ContactInquiry, ContactInquiryStatus } from '../../types';
import {
  CONTACT_INQUIRY_STATUS_META,
  deleteLocalContactInquiry,
  getLocalContactInquiries,
  mergeContactInquiries,
  subscribeToLocalContactInquiries,
  updateLocalContactInquiry,
  upsertLocalContactInquiry,
} from '../../utils/contactInquiries';
import { PRIMARY_OWNER_EMAIL } from '../../utils/userDirectory';

const STATUS_OPTIONS: ContactInquiryStatus[] = [
  'new',
  'in_review',
  'contacted',
  'resolved',
];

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

export const ContactInquiriesManager: React.FC = () => {
  const { firebaseUser, signInWithGoogle } = useAuth();

  const [localInquiries, setLocalInquiries] = useState<ContactInquiry[]>(() =>
    getLocalContactInquiries()
  );
  const [cloudInquiries, setCloudInquiries] = useState<ContactInquiry[]>([]);

  const [statusFilter, setStatusFilter] = useState<'all' | ContactInquiryStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [draftStatus, setDraftStatus] = useState<ContactInquiryStatus>('new');
  const [draftNotes, setDraftNotes] = useState('');
  const [isSavingTriage, setIsSavingTriage] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const isCloudAdminConnected = useMemo(
    () => isBootstrappedFirebaseAdmin(firebaseUser),
    [firebaseUser]
  );

  const showToast = (type: 'success' | 'error', text: string) => {
    setBannerMsg({ type, text });
    setTimeout(() => {
      setBannerMsg((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  // Subscribe to local mirror
  useEffect(() => {
    setLocalInquiries(getLocalContactInquiries());
    return subscribeToLocalContactInquiries((list) => {
      setLocalInquiries(list);
    });
  }, []);

  // Subscribe to real-time Cloud inquiries when cloud admin session is active
  useEffect(() => {
    if (!isCloudAdminConnected) {
      setCloudInquiries([]);
      return;
    }
    const unsub = subscribeContactInquiriesFromFirestore(
      (list) => {
        setCloudInquiries(list);
      },
      (err) => {
        console.warn('Cloud inquiry listener warning:', err.message);
      }
    );
    return unsub;
  }, [isCloudAdminConnected]);

  const inquiries = useMemo(
    () => mergeContactInquiries(cloudInquiries, localInquiries),
    [cloudInquiries, localInquiries]
  );

  const stats = useMemo(() => {
    const total = inquiries.length;
    const newCount = inquiries.filter((i) => i.status === 'new').length;
    const activeCount = inquiries.filter(
      (i) => i.status === 'in_review' || i.status === 'contacted'
    ).length;
    const resolvedCount = inquiries.filter((i) => i.status === 'resolved').length;
    return { total, newCount, activeCount, resolvedCount };
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    return inquiries.filter((inq) => {
      if (statusFilter !== 'all' && inq.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          inq.fullName.toLowerCase().includes(q) ||
          inq.email.toLowerCase().includes(q) ||
          inq.phone.toLowerCase().includes(q) ||
          inq.topic.toLowerCase().includes(q) ||
          inq.message.toLowerCase().includes(q) ||
          (inq.location && inq.location.toLowerCase().includes(q)) ||
          (inq.interestedModelName && inq.interestedModelName.toLowerCase().includes(q)) ||
          inq.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [inquiries, statusFilter, searchQuery]);

  // Keep selected inquiry synchronized
  const selectedInquiry = useMemo(() => {
    if (selectedId) {
      const found = inquiries.find((i) => i.id === selectedId);
      if (found) return found;
    }
    return filteredInquiries[0] || null;
  }, [inquiries, filteredInquiries, selectedId]);

  useEffect(() => {
    if (selectedInquiry) {
      setDraftStatus(selectedInquiry.status);
      setDraftNotes(selectedInquiry.adminNotes || '');
      setConfirmDeleteId(null);
    }
  }, [selectedInquiry?.id, selectedInquiry?.status, selectedInquiry?.adminNotes]);

  const handleConnectGoogleAdmin = async () => {
    setIsSyncingCloud(true);
    const res = await signInWithGoogle();
    if (!res.success) {
      setIsSyncingCloud(false);
      showToast('error', res.error || 'Google authentication did not complete.');
      return;
    }
    await handleSyncCloudNow();
    setIsSyncingCloud(false);
  };

  const handleSyncCloudNow = async () => {
    if (!isBootstrappedFirebaseAdmin(auth.currentUser)) {
      showToast(
        'error',
        `Sign in with an authorized Cloud Admin account (${PRIMARY_OWNER_EMAIL}) to sync cloud inquiries.`
      );
      return;
    }
    setIsSyncingCloud(true);
    try {
      const unsyncedLocal = getLocalContactInquiries().filter((item) => !item.syncedToCloud);
      for (const localItem of unsyncedLocal) {
        try {
          const synced = await submitContactInquiryToFirestore({
            id: localItem.id,
            fullName: localItem.fullName,
            email: localItem.email,
            phone: localItem.phone,
            topic: localItem.topic,
            message: localItem.message,
            interestedModelId: localItem.interestedModelId,
            interestedModelName: localItem.interestedModelName,
            location: localItem.location,
            source: localItem.source,
          });
          upsertLocalContactInquiry(synced);
        } catch {
          // Skip if ID already exists or fails validation
        }
      }
      const remote = await fetchContactInquiriesFromFirestore();
      setCloudInquiries(remote);
      showToast('success', `Synced ${remote.length} inquiry record(s) with Cloud service.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cloud sync failed.';
      showToast('error', msg);
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleSaveTriage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry) return;
    setIsSavingTriage(true);

    const trimmedNotes = draftNotes.trim().slice(0, 1000);
    const nowIso = new Date().toISOString();

    updateLocalContactInquiry(selectedInquiry.id, {
      status: draftStatus,
      adminNotes: trimmedNotes,
      updatedAt: nowIso,
    });

    if (isCloudAdminConnected && selectedInquiry.syncedToCloud !== false) {
      try {
        await updateContactInquiryInFirestore(selectedInquiry.id, {
          status: draftStatus,
          adminNotes: trimmedNotes,
        });
        showToast('success', `Updated inquiry ${selectedInquiry.id} in Cloud service.`);
      } catch (err) {
        console.warn('Could not update inquiry in cloud:', err);
        showToast('error', 'Saved locally, but Cloud sync returned an error.');
      }
    } else {
      showToast('success', `Updated status for ${selectedInquiry.fullName}.`);
    }

    setIsSavingTriage(false);
  };

  const handleDeleteInquiry = async (inq: ContactInquiry) => {
    deleteLocalContactInquiry(inq.id);
    setConfirmDeleteId(null);
    if (selectedId === inq.id) {
      setSelectedId(null);
    }

    if (isCloudAdminConnected && inq.syncedToCloud !== false) {
      try {
        await deleteContactInquiryFromFirestore(inq.id);
      } catch (err) {
        console.warn('Could not delete cloud inquiry:', err);
      }
    }
    showToast('success', `Deleted inquiry from ${inq.fullName}.`);
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleExportCsv = () => {
    const headers = [
      'Reference ID',
      'Full Name',
      'Email',
      'Phone',
      'Location',
      'Interested Model',
      'Topic',
      'Status',
      'Message',
      'Admin Notes',
      'Created At',
    ];
    const rows = filteredInquiries.map((i) =>
      [
        i.id,
        i.fullName,
        i.email,
        i.phone,
        i.location || '',
        i.interestedModelName || '',
        i.topic,
        i.status,
        i.message,
        i.adminNotes || '',
        i.createdAt,
      ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
    );
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `10apples-contact-inquiries-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Total Inquiries</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</span>
            <span className="text-xs text-slate-500">Captured leads</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">New Submissions</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-orange-600 tabular-nums">
              {stats.newCount}
            </span>
            <span className="text-xs text-orange-700 font-medium">Awaiting review</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">In Review / Contacted</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-blue-700 tabular-nums">
              {stats.activeCount}
            </span>
            <span className="text-xs text-slate-500">Active follow-up</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs font-medium text-slate-500">Resolved</div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold text-emerald-700 tabular-nums">
              {stats.resolvedCount}
            </span>
            <span className="text-xs text-slate-500">Completed threads</span>
          </div>
        </div>
      </div>

      {/* Cloud Sync Banner */}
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
                  ? 'Live Cloud Inquiries Stream Connected'
                  : 'Local Inquiry Queue Active · Connect Cloud Admin for Cross-Device Sync'}
              </span>
              {firebaseUser?.email && (
                <span className="text-slate-500 font-normal">· {firebaseUser.email}</span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {isCloudAdminConnected
                ? 'Incoming visitor submissions from Contact 10Apples appear here in real time.'
                : `Sign in with Google Admin (${PRIMARY_OWNER_EMAIL}) to read and triage customer inquiries from all visitors across sessions.`}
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
              onClick={handleSyncCloudNow}
              disabled={isSyncingCloud}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
              <span>{isSyncingCloud ? 'Syncing...' : 'Refresh Cloud'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Container */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
        {/* Toolbar */}
        <div className="px-5 py-4 bg-slate-50/70 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl w-fit overflow-x-auto">
            {(
              [
                { id: 'all', label: `All (${stats.total})` },
                { id: 'new', label: `New (${stats.newCount})` },
                {
                  id: 'in_review',
                  label: `In Review (${inquiries.filter((i) => i.status === 'in_review').length})`,
                },
                {
                  id: 'contacted',
                  label: `Contacted (${inquiries.filter((i) => i.status === 'contacted').length})`,
                },
                { id: 'resolved', label: `Resolved (${stats.resolvedCount})` },
              ] as { id: 'all' | ContactInquiryStatus; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  statusFilter === tab.id
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[230px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, email, model, message..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredInquiries.length === 0}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Empty or Split Master-Detail */}
        {filteredInquiries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-900">
              {inquiries.length === 0
                ? 'No Contact 10Apples inquiries yet'
                : 'No inquiries match your filter'}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {inquiries.length === 0
                ? 'When visitors submit the "Contact 10Apples" form on the homepage, their contact details, selected model, and message appear here immediately.'
                : 'Try clearing your search or choosing another status filter.'}
            </p>
            {(statusFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Left List */}
            <div className="lg:col-span-5 divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filteredInquiries.map((inq) => {
                const isSelected = selectedInquiry?.id === inq.id;
                const statusMeta = CONTACT_INQUIRY_STATUS_META[inq.status];
                return (
                  <button
                    key={inq.id}
                    type="button"
                    onClick={() => setSelectedId(inq.id)}
                    className={`w-full text-left p-4 transition-colors cursor-pointer block ${
                      isSelected ? 'bg-orange-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-slate-900 truncate">
                          {inq.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {inq.email} · {inq.phone}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-bold shrink-0 ${statusMeta.badgeClass}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                        {statusMeta.label}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-2 flex-wrap text-[11px]">
                      <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                        {inq.topic}
                      </span>
                      {inq.interestedModelName && (
                        <span className="font-semibold text-orange-700 bg-orange-50 border border-orange-200/70 px-2 py-0.5 rounded-md">
                          {inq.interestedModelName}
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {inq.message}
                    </p>

                    <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDateTime(inq.createdAt)}
                      </span>
                      <span className="font-mono">{inq.id}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail & Triage */}
            <div className="lg:col-span-7 p-6 bg-slate-50/40">
              {selectedInquiry && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-extrabold text-slate-900">
                          {selectedInquiry.fullName}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${
                            CONTACT_INQUIRY_STATUS_META[selectedInquiry.status].badgeClass
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              CONTACT_INQUIRY_STATUS_META[selectedInquiry.status].dotClass
                            }`}
                          />
                          {CONTACT_INQUIRY_STATUS_META[selectedInquiry.status].label}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                        <span className="font-mono">{selectedInquiry.id}</span>
                        <span>·</span>
                        <span>Submitted {formatDateTime(selectedInquiry.createdAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {confirmDeleteId === selectedInquiry.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteInquiry(selectedInquiry)}
                            className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedInquiry.id)}
                          className="p-2 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors cursor-pointer"
                          title="Delete inquiry"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Contact Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Email
                        </div>
                        <a
                          href={`mailto:${selectedInquiry.email}`}
                          className="text-xs font-bold text-slate-900 hover:text-orange-600 truncate block mt-0.5"
                        >
                          {selectedInquiry.email}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('email', selectedInquiry.email)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 cursor-pointer shrink-0"
                        title="Copy email"
                      >
                        {copiedKey === 'email' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Phone / WhatsApp
                        </div>
                        <a
                          href={`tel:${selectedInquiry.phone}`}
                          className="text-xs font-bold text-slate-900 hover:text-orange-600 truncate block mt-0.5 tabular-nums"
                        >
                          {selectedInquiry.phone}
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy('phone', selectedInquiry.phone)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 cursor-pointer shrink-0"
                        title="Copy phone"
                      >
                        {copiedKey === 'phone' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Inquiry Topic
                      </div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {selectedInquiry.topic}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Interested Model
                      </div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {selectedInquiry.interestedModelName || 'Unspecified / Multiple'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        <span>Location</span>
                      </div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {selectedInquiry.location || 'Not provided'}
                      </div>
                    </div>
                  </div>

                  {/* Customer Message */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Customer Message
                    </div>
                    <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                      {selectedInquiry.message}
                    </p>
                  </div>

                  {/* Admin Triage Form */}
                  <form
                    onSubmit={handleSaveTriage}
                    className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Pipeline Status
                        </label>
                        <select
                          value={draftStatus}
                          onChange={(e) => setDraftStatus(e.target.value as ContactInquiryStatus)}
                          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 cursor-pointer"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {CONTACT_INQUIRY_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-2">
                        <a
                          href={`mailto:${selectedInquiry.email}?subject=${encodeURIComponent(
                            `Re: 10Apples Inquiry — ${selectedInquiry.topic}`
                          )}`}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Reply via Email</span>
                        </a>
                        <a
                          href={`tel:${selectedInquiry.phone}`}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>Call</span>
                        </a>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Internal Admin Notes
                        </label>
                        <span className="text-[10px] font-mono text-slate-400">
                          {draftNotes.length}/1000
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={1000}
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        placeholder="Record follow-up notes, quote details, or assigned advisor..."
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 resize-none"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-500">
                        {selectedInquiry.syncedToCloud
                          ? 'Synced with 10Apples Cloud service'
                          : 'Stored locally in browser queue'}
                      </span>
                      <button
                        type="submit"
                        disabled={isSavingTriage}
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5 text-orange-400" />
                        <span>{isSavingTriage ? 'Saving...' : 'Save Triage'}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
