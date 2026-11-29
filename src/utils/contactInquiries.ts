import { ContactInquiry, ContactInquiryStatus } from '../types';

export const CONTACT_INQUIRIES_STORAGE_KEY = 'boxabl_contact_inquiries';
export const CONTACT_INQUIRIES_EVENT = 'boxabl_contact_inquiries_updated';

export const CONTACT_INQUIRY_TOPICS = [
  'General Inquiry',
  'Model Pricing & Quote',
  'Site Inspection & Delivery',
  'Custom Floor Plan',
  'Commercial / Bulk Order',
  'Financing & Payment Plans',
] as const;

export const CONTACT_INQUIRY_STATUS_META: Record<
  ContactInquiryStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  new: {
    label: 'New',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    dotClass: 'bg-orange-500',
  },
  in_review: {
    label: 'In Review',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    dotClass: 'bg-blue-500',
  },
  contacted: {
    label: 'Contacted',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  resolved: {
    label: 'Resolved',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
};

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function generateInquiryId(): string {
  return `inq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function validateContactInquiryFields(fields: {
  fullName: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
}): string | null {
  const fullName = fields.fullName.trim();
  const email = fields.email.trim();
  const phone = fields.phone.trim();
  const topic = fields.topic.trim();
  const message = fields.message.trim();

  if (fullName.length < 1 || fullName.length > 128) {
    return 'Please enter your full name (up to 128 characters).';
  }
  if (!EMAIL_REGEX.test(email) || email.length > 256) {
    return 'Please enter a valid email address.';
  }
  if (phone.length < 3 || phone.length > 32) {
    return 'Please enter a valid phone or WhatsApp number (3 to 32 characters).';
  }
  if (topic.length < 1 || topic.length > 80) {
    return 'Please choose an inquiry topic.';
  }
  if (message.length < 1 || message.length > 1500) {
    return 'Please enter a short message (1 to 1500 characters).';
  }
  return null;
}

export function getLocalContactInquiries(): ContactInquiry[] {
  try {
    const raw = localStorage.getItem(CONTACT_INQUIRIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is ContactInquiry => Boolean(item && item.id && item.email))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  } catch {
    return [];
  }
}

export function saveLocalContactInquiries(list: ContactInquiry[]): void {
  try {
    localStorage.setItem(CONTACT_INQUIRIES_STORAGE_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent(CONTACT_INQUIRIES_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertLocalContactInquiry(inquiry: ContactInquiry): ContactInquiry[] {
  const current = getLocalContactInquiries();
  const idx = current.findIndex((i) => i.id === inquiry.id);
  const next = [...current];
  if (idx >= 0) {
    next[idx] = { ...next[idx], ...inquiry };
  } else {
    next.unshift(inquiry);
  }
  const sorted = next.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  saveLocalContactInquiries(sorted);
  return sorted;
}

export function updateLocalContactInquiry(
  id: string,
  patch: Partial<Pick<ContactInquiry, 'status' | 'adminNotes' | 'updatedAt' | 'syncedToCloud'>>
): ContactInquiry[] {
  const current = getLocalContactInquiries();
  const now = new Date().toISOString();
  const next = current.map((item) =>
    item.id === id
      ? {
          ...item,
          ...patch,
          updatedAt: patch.updatedAt || now,
        }
      : item
  );
  saveLocalContactInquiries(next);
  return next;
}

export function deleteLocalContactInquiry(id: string): ContactInquiry[] {
  const next = getLocalContactInquiries().filter((item) => item.id !== id);
  saveLocalContactInquiries(next);
  return next;
}

export function mergeContactInquiries(
  cloudList: ContactInquiry[],
  localList: ContactInquiry[]
): ContactInquiry[] {
  const byId = new Map<string, ContactInquiry>();
  for (const local of localList) {
    byId.set(local.id, local);
  }
  for (const cloud of cloudList) {
    const prev = byId.get(cloud.id);
    byId.set(cloud.id, {
      ...(prev || {}),
      ...cloud,
      syncedToCloud: true,
    });
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export function subscribeToLocalContactInquiries(
  callback: (list: ContactInquiry[]) => void
): () => void {
  const handler = () => callback(getLocalContactInquiries());
  const storageHandler = (e: StorageEvent) => {
    if (e.key === CONTACT_INQUIRIES_STORAGE_KEY) handler();
  };
  window.addEventListener(CONTACT_INQUIRIES_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(CONTACT_INQUIRIES_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}
