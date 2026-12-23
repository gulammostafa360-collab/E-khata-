export type ContactType = 'customer' | 'supplier';

export interface Contact {
  id: string;
  name: string;
  phone: string;
  type: ContactType;
  createdAt: number;
  updatedAt: number;
  shareEnabled?: boolean;
}

export interface Transaction {
  id: string;
  contactId: string;
  given: number;    // দিলাম/বেচা (increases amount receivable / পাবো)
  received: number; // পেলাম (increases amount payable / দেবো)
  note: string;
  date: number;     // timestamp in ms
  photo?: string;   // compressed base64 data URL (stored locally)
  createdAt: number;
}

export interface LedgerState {
  shopName: string;
  shopPhone: string;
  contacts: Contact[];
  transactions: Transaction[];
  lastBackupAt: number | null;
}

export type FilterType = 'all' | 'customer' | 'supplier' | 'pabo' | 'debo' | 'settled';
export type SortType = 'recent' | 'name' | 'high_pabo' | 'high_debo';

export type ScreenMode = 'transaction' | 'report';

export interface ContactSummary {
  contact: Contact;
  totalGiven: number;
  totalReceived: number;
  balance: number; // positive = পাবো (red), negative = দেবো (green), 0 = পরিশোধ
  lastActivityAt: number;
  txCount: number;
}
