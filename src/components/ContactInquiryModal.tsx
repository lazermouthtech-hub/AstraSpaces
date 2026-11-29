import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { BASE_MODELS } from '../data/models';
import { submitContactInquiryToFirestore } from '../lib/firebase';
import { ContactInquiry, HomeModelId } from '../types';
import {
  CONTACT_INQUIRY_TOPICS,
  generateInquiryId,
  upsertLocalContactInquiry,
  validateContactInquiryFields,
} from '../utils/contactInquiries';

interface ContactInquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultModelId?: HomeModelId;
  source?: string;
}

export const ContactInquiryModal: React.FC<ContactInquiryModalProps> = ({
  isOpen,
  onClose,
  defaultModelId,
  source = 'homepage-cta',
}) => {
  const { config } = useAppConfig();
  const { currentUser } = useAuth();

  const availableModels = useMemo(() => {
    const raw = config.models?.length ? config.models : BASE_MODELS;
    return raw.filter((m) => m.isAvailable !== false && m.isActive !== false);
  }, [config.models]);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [interestedModelId, setInterestedModelId] = useState<string>(defaultModelId || '');
  const [location, setLocation] = useState('');
  const [topic, setTopic] = useState<string>(CONTACT_INQUIRY_TOPICS[0]);
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedInquiry, setSubmittedInquiry] = useState<ContactInquiry | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (currentUser) {
      setFullName((prev) => prev || currentUser.fullName || '');
      setEmail((prev) => prev || currentUser.email || '');
      setPhone((prev) => prev || currentUser.phone || '');
    }
    if (defaultModelId) {
      setInterestedModelId(defaultModelId);
    }
  }, [isOpen, currentUser, defaultModelId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resetFormForNew = () => {
    setSubmittedInquiry(null);
    setErrorMsg(null);
    setTopic(CONTACT_INQUIRY_TOPICS[0]);
    setMessage('');
    setLocation('');
  };

  const handleClose = () => {
    setSubmittedInquiry(null);
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const validationError = validateContactInquiryFields({
      fullName,
      email,
      phone,
      topic,
      message,
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSubmitting(true);
    const id = generateInquiryId();
    const matchedModel = availableModels.find((m) => m.id === interestedModelId);
    const nowIso = new Date().toISOString();

    const payload = {
      id,
      fullName: fullName.trim().slice(0, 128),
      email: email.trim().toLowerCase().slice(0, 256),
      phone: phone.trim().slice(0, 32),
      topic: topic.trim().slice(0, 80),
      message: message.trim().slice(0, 1500),
      interestedModelId: matchedModel?.id || undefined,
      interestedModelName: matchedModel?.name || undefined,
      location: location.trim().slice(0, 128) || undefined,
      source,
    };

    let savedRecord: ContactInquiry = {
      ...payload,
      status: 'new',
      createdAt: nowIso,
      updatedAt: nowIso,
      syncedToCloud: false,
    };

    try {
      savedRecord = await submitContactInquiryToFirestore(payload);
    } catch (err) {
      console.warn('Cloud inquiry write deferred to local cache:', err);
      savedRecord = {
        ...savedRecord,
        syncedToCloud: false,
      };
    }

    upsertLocalContactInquiry(savedRecord);
    setSubmittedInquiry(savedRecord);
    setSubmitting(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-10apples-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-5 bg-neutral-950 text-white flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-orange-400">
              10Apples Modular Architecture
            </div>
            <h3 id="contact-10apples-title" className="text-xl font-extrabold tracking-tight mt-0.5">
              Contact 10Apples
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Share your project details below. Our architectural &amp; engineering team will review your request directly in the 10Apples portal.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close contact form"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedInquiry ? (
          <div className="p-6 sm:p-8 space-y-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <h4 className="text-lg font-extrabold text-slate-900">
                Inquiry Received by 10Apples
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                Thank you, <span className="font-bold text-slate-900">{submittedInquiry.fullName}</span>. Your details have been recorded for our engineering advisors, and we will reach out via <span className="font-semibold">{submittedInquiry.email}</span> or <span className="font-semibold">{submittedInquiry.phone}</span>.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-left text-xs space-y-2 max-w-md mx-auto">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-medium">Reference ID</span>
                <span className="font-mono font-bold text-slate-900">{submittedInquiry.id}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 font-medium">Topic</span>
                <span className="font-semibold text-slate-800">{submittedInquiry.topic}</span>
              </div>
              {submittedInquiry.interestedModelName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500 font-medium">Selected Model</span>
                  <span className="font-semibold text-slate-800">
                    {submittedInquiry.interestedModelName}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200">
                <span className="text-slate-500 font-medium">Delivery Status</span>
                <span className="font-semibold text-emerald-700">
                  {submittedInquiry.syncedToCloud
                    ? 'Synced to 10Apples Cloud service'
                    : 'Recorded in 10Apples portal queue'}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={resetFormForNew}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Send Another Inquiry
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Back to Website
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {errorMsg && (
              <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs font-semibold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    maxLength={128}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Kwame Mensah"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    maxLength={256}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Phone / WhatsApp *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    maxLength={32}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+233 24 000 0000"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  City / Project Location
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    maxLength={128}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. East Legon, Accra"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Interested Model
                </label>
                <select
                  value={interestedModelId}
                  onChange={(e) => setInterestedModelId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 cursor-pointer"
                >
                  <option value="">Not sure yet / Multiple models</option>
                  {availableModels.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.name} ({model.sqft} sq ft)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Inquiry Topic *
                </label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 cursor-pointer"
                >
                  {CONTACT_INQUIRY_TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  How Can 10Apples Help? *
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  {message.length}/1500
                </span>
              </div>
              <div className="relative">
                <MessageSquare className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
                <textarea
                  required
                  rows={4}
                  maxLength={1500}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us about your land readiness, preferred timeline, off-grid options, or any engineering questions..."
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 resize-none"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                Direct support:{' '}
                <span className="font-semibold text-slate-700">
                  {config.branding?.supportEmail || 'support@10apples.com'}
                </span>
              </p>
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white text-xs font-extrabold flex items-center gap-2 transition-colors shadow-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{submitting ? 'Submitting...' : 'Submit Inquiry'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
