import type { LedgerState } from '../types/ledger';

const STORAGE_KEY = 'tally_khata_ledger_v1';
const DB_NAME = 'tally_khata_idb';
const STORE_NAME = 'state';
const RECORD_KEY = 'main';

export function createSeedData(): LedgerState {
  const now = Date.now();
  const h = 60 * 60 * 1000;
  const d = 24 * h;

  const contacts = [
    {
      id: 'c-medical',
      name: 'চিকিৎসা বাবদ',
      phone: '',
      type: 'customer' as const,
      createdAt: now - 30 * d,
      updatedAt: now - 2 * h,
      shareEnabled: false,
    },
    {
      id: 'c-baba',
      name: 'Baba',
      phone: '01711000000',
      type: 'customer' as const,
      createdAt: now - 60 * d,
      updatedAt: now - 2 * h,
      shareEnabled: true,
    },
    {
      id: 'c-shaheen',
      name: 'শাহীন',
      phone: '01812000000',
      type: 'customer' as const,
      createdAt: now - 20 * d,
      updatedAt: now - 8 * d,
      shareEnabled: false,
    },
    {
      id: 'c-saddam',
      name: 'Saddam',
      phone: '01913000000',
      type: 'customer' as const,
      createdAt: now - 25 * d,
      updatedAt: now - 10 * d,
      shareEnabled: false,
    },
    {
      id: 'c-arman',
      name: 'আরমান',
      phone: '01614000000',
      type: 'supplier' as const,
      createdAt: now - 40 * d,
      updatedAt: now - 10 * d,
      shareEnabled: false,
    },
    {
      id: 'c-rahim',
      name: 'রহিম ট্রেডার্স',
      phone: '01715000000',
      type: 'supplier' as const,
      createdAt: now - 45 * d,
      updatedAt: now - 14 * d,
      shareEnabled: false,
    },
  ];

  // Transactions match realistic balances inspired by the user's screenshots
  const b1 = now - 50 * d;
  const b2 = now - 42 * d;
  const b3 = now - 28 * d;
  const b4 = now - 12 * d;
  const b5 = now - 2 * h;

  const transactions = [
    // Baba -> total given: 7,45,901 | total received: 6,96,901 | balance: +49,000 (পাবো)
    { id: 't-b1', contactId: 'c-baba', given: 700901, received: 0, note: 'পূর্বের হিসাব', date: b1, createdAt: b1 },
    { id: 't-b2', contactId: 'c-baba', given: 0, received: 660901, note: 'ব্যাংক জমা', date: b2, createdAt: b2 },
    { id: 't-b3', contactId: 'c-baba', given: 11000, received: 0, note: 'বাজার খরচ', date: b3, createdAt: b3 },
    { id: 't-b4', contactId: 'c-baba', given: 0, received: 12000, note: 'নগদ পেলাম', date: b4, createdAt: b4 },
    { id: 't-b5', contactId: 'c-baba', given: 4000, received: 0, note: 'ওষুধ ও যাতায়াত', date: now - 9 * d, createdAt: now - 9 * d },
    { id: 't-b6', contactId: 'c-baba', given: 30000, received: 0, note: 'মাসিক খরচ', date: now - 5 * d, createdAt: now - 5 * d },
    { id: 't-b7', contactId: 'c-baba', given: 0, received: 24000, note: 'বিকাশে জমা', date: b5, createdAt: b5 },

    // চিকিৎসা বাবদ -> 31,950 পাবো
    { id: 't-m1', contactId: 'c-medical', given: 22450, received: 0, note: 'হাসপাতাল বিল', date: now - 15 * d, createdAt: now - 15 * d },
    { id: 't-m2', contactId: 'c-medical', given: 9500, received: 0, note: 'ডাক্তার ও টেস্ট', date: now - 2 * h, createdAt: now - 2 * h },

    // শাহীন -> 200 পাবো
    { id: 't-s1', contactId: 'c-shaheen', given: 1200, received: 0, note: 'মালামাল বাকি', date: now - 12 * d, createdAt: now - 12 * d },
    { id: 't-s2', contactId: 'c-shaheen', given: 0, received: 1000, note: 'নগদ পরিশোধ', date: now - 8 * d, createdAt: now - 8 * d },

    // Saddam -> 6,775 পাবো
    { id: 't-sd1', contactId: 'c-saddam', given: 6775, received: 0, note: 'দোকানের মালামাল', date: now - 10 * d, createdAt: now - 10 * d },

    // আরমান -> 0 পরিশোধ
    { id: 't-a1', contactId: 'c-arman', given: 15000, received: 0, note: 'অগ্রিম প্রদান', date: now - 15 * d, createdAt: now - 15 * d },
    { id: 't-a2', contactId: 'c-arman', given: 0, received: 15000, note: 'মাল বুঝে পেয়েছি', date: now - 10 * d, createdAt: now - 10 * d },

    // রহিম ট্রেডার্স -> 1,78,793 দেবো
    { id: 't-r1', contactId: 'c-rahim', given: 0, received: 178793, note: 'পাইকারি চালান বাকি', date: now - 14 * d, createdAt: now - 14 * d },
  ];

  return {
    shopName: 'E-Khata',
    shopPhone: '',
    contacts,
    transactions,
    lastBackupAt: null,
  };
}

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadInitialStateSync(): LedgerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LedgerState>;
      if (parsed && Array.isArray(parsed.contacts) && Array.isArray(parsed.transactions)) {
        return {
          shopName:
            !parsed.shopName || parsed.shopName === 'টালি খাতা'
              ? 'E-Khata'
              : parsed.shopName,
          shopPhone: parsed.shopPhone || '',
          contacts: parsed.contacts,
          transactions: parsed.transactions,
          lastBackupAt: parsed.lastBackupAt ?? null,
        };
      }
    }
  } catch {
    // Fallback to seed data
  }
  const seed = createSeedData();
  saveState(seed);
  return seed;
}

export async function loadFromIDB(): Promise<LedgerState | null> {
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => {
        const val = req.result as LedgerState | undefined;
        if (val && Array.isArray(val.contacts) && Array.isArray(val.transactions)) {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function saveState(state: LedgerState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota full — try saving without receipt photos in localStorage while keeping IDB
    try {
      const slim: LedgerState = {
        ...state,
        transactions: state.transactions.map((t) => ({ ...t, photo: undefined })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    } catch {
      // Ignore
    }
  }

  void openIDB().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(state, RECORD_KEY);
    } catch {
      // Ignore
    }
  });
}

/**
 * Compress an uploaded image to a crisp lightweight JPEG data URL for offline storage.
 */
export function compressImage(file: File, maxDim = 900, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ছবি লোড করা যায়নি'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ক্যানভাস তৈরি করা যায়নি'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function validateBackupPayload(raw: unknown): LedgerState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.contacts) || !Array.isArray(obj.transactions)) return null;
  const contacts = obj.contacts.filter(
    (c): c is LedgerState['contacts'][number] =>
      Boolean(c && typeof c === 'object' && typeof (c as Record<string, unknown>).id === 'string' && typeof (c as Record<string, unknown>).name === 'string')
  );
  const transactions = obj.transactions.filter(
    (t): t is LedgerState['transactions'][number] =>
      Boolean(t && typeof t === 'object' && typeof (t as Record<string, unknown>).id === 'string' && typeof (t as Record<string, unknown>).contactId === 'string')
  );
  return {
    shopName: typeof obj.shopName === 'string' && obj.shopName.trim() ? obj.shopName.trim() : 'E-Khata',
    shopPhone: typeof obj.shopPhone === 'string' ? obj.shopPhone : '',
    contacts,
    transactions,
    lastBackupAt: Date.now(),
  };
}

const PHOTO_STORE_KEY = 'tally_khata_photos_v1';

export function loadLocalPhotos(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PHOTO_STORE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, string>;
  } catch {
    // Ignore
  }
  return {};
}

export function saveLocalPhoto(txId: string, dataUrl?: string): void {
  try {
    const map = loadLocalPhotos();
    if (dataUrl) {
      map[txId] = dataUrl;
    } else {
      delete map[txId];
    }
    localStorage.setItem(PHOTO_STORE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}
