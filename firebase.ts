import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Contact, LedgerState, Transaction } from '../types/ledger';

// Blueprint validation constants (must stay synchronized with firebase-blueprint.json & firestore.rules)
export const LIMITS = {
  SHOP_NAME_MAX: 100,
  NAME_MAX: 120,
  PHONE_MAX: 32,
  NOTE_MAX: 300,
  AMOUNT_MAX: 1_000_000_000,
  ID_MAX: 128,
  QUERY_LIMIT: 500,
};

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, LIMITS.ID_MAX);
  return cleaned || `id-${Date.now().toString(36)}`;
}

function clampString(val: string, max: number): string {
  return val.trim().slice(0, max);
}

function clampAmount(val: number): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(LIMITS.AMOUNT_MAX, Math.round(val * 100) / 100);
}

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
export const db = dbInstance;

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

function toMillis(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value && typeof value === 'object' && 'toMillis' in value) {
    const fn = (value as Timestamp).toMillis;
    if (typeof fn === 'function') return fn.call(value);
  }
  return fallback;
}

/* ── Live Subscriptions ───────────────────────────────────── */
export function subscribeUserProfile(
  uid: string,
  onData: (profile: { shopName: string; shopPhone: string } | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        shopName:
          typeof d.shopName === 'string' && d.shopName && d.shopName !== 'টালি খাতা'
            ? d.shopName
            : 'E-Khata',
        shopPhone: typeof d.shopPhone === 'string' ? d.shopPhone : '',
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeContacts(
  uid: string,
  onData: (contacts: Contact[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/contacts`;
  const q = query(
    collection(db, 'users', uid, 'contacts'),
    where('ownerId', '==', uid),
    limit(LIMITS.QUERY_LIMIT)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const list: Contact[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: typeof data.name === 'string' ? data.name : '',
          phone: typeof data.phone === 'string' ? data.phone : '',
          type: data.type === 'supplier' ? 'supplier' : 'customer',
          shareEnabled: Boolean(data.shareEnabled),
          createdAt: toMillis(data.createdAt, now),
          updatedAt: toMillis(data.updatedAt, now),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeTransactions(
  uid: string,
  onData: (transactions: Transaction[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/transactions`;
  const q = query(
    collection(db, 'users', uid, 'transactions'),
    where('ownerId', '==', uid),
    limit(LIMITS.QUERY_LIMIT)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const list: Transaction[] = snapshot.docs.map((d) => {
        const data = d.data();
        const txDate = toMillis(data.date, now);
        return {
          id: d.id,
          contactId: typeof data.contactId === 'string' ? data.contactId : '',
          given: clampAmount(Number(data.given) || 0),
          received: clampAmount(Number(data.received) || 0),
          note: typeof data.note === 'string' ? data.note : '',
          date: txDate,
          createdAt: toMillis(data.createdAt, txDate),
        };
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

/* ── Write Operations ─────────────────────────────────────── */
export async function upsertUserProfile(
  uid: string,
  shopName: string,
  shopPhone: string,
  exists: boolean
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = clampString(shopName, LIMITS.SHOP_NAME_MAX) || 'E-Khata';
  const cleanPhone = clampString(shopPhone, LIMITS.PHONE_MAX);
  try {
    if (exists) {
      await updateDoc(doc(db, 'users', uid), {
        shopName: cleanName,
        shopPhone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid), {
        ownerId: uid,
        shopName: cleanName,
        shopPhone: cleanPhone,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function createContactCloud(
  uid: string,
  contact: Contact,
  openingTx?: Transaction
): Promise<void> {
  const cId = sanitizeId(contact.id);
  const path = `users/${uid}/contacts/${cId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'contacts', cId), {
      ownerId: uid,
      name: clampString(contact.name, LIMITS.NAME_MAX) || 'নাম নেই',
      phone: clampString(contact.phone, LIMITS.PHONE_MAX),
      type: contact.type === 'supplier' ? 'supplier' : 'customer',
      shareEnabled: Boolean(contact.shareEnabled),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (openingTx && (openingTx.given > 0 || openingTx.received > 0)) {
      const txId = sanitizeId(openingTx.id);
      batch.set(doc(db, 'users', uid, 'transactions', txId), {
        ownerId: uid,
        contactId: cId,
        given: clampAmount(openingTx.given),
        received: clampAmount(openingTx.received),
        note: clampString(openingTx.note, LIMITS.NOTE_MAX),
        date: openingTx.date > 0 ? openingTx.date : Date.now(),
        hasPhoto: Boolean(openingTx.photo),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContactCloud(
  uid: string,
  contact: Pick<Contact, 'id' | 'name' | 'phone' | 'type' | 'shareEnabled'>
): Promise<void> {
  const cId = sanitizeId(contact.id);
  const path = `users/${uid}/contacts/${cId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'contacts', cId), {
      name: clampString(contact.name, LIMITS.NAME_MAX) || 'নাম নেই',
      phone: clampString(contact.phone, LIMITS.PHONE_MAX),
      type: contact.type === 'supplier' ? 'supplier' : 'customer',
      shareEnabled: Boolean(contact.shareEnabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContactCloud(
  uid: string,
  contactId: string,
  txIds: string[]
): Promise<void> {
  const cId = sanitizeId(contactId);
  const path = `users/${uid}/contacts/${cId}`;
  try {
    const batch = writeBatch(db);
    for (const rawTxId of txIds) {
      const txId = sanitizeId(rawTxId);
      batch.delete(doc(db, 'users', uid, 'transactions', txId));
    }
    batch.delete(doc(db, 'users', uid, 'contacts', cId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createTransactionCloud(uid: string, tx: Transaction): Promise<void> {
  const txId = sanitizeId(tx.id);
  const cId = sanitizeId(tx.contactId);
  const given = clampAmount(tx.given);
  const received = clampAmount(tx.received);
  if (given <= 0 && received <= 0) return;

  const path = `users/${uid}/transactions/${txId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'transactions', txId), {
      ownerId: uid,
      contactId: cId,
      given,
      received,
      note: clampString(tx.note, LIMITS.NOTE_MAX),
      date: tx.date > 0 ? tx.date : Date.now(),
      hasPhoto: Boolean(tx.photo),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransactionCloud(uid: string, tx: Transaction): Promise<void> {
  const txId = sanitizeId(tx.id);
  const given = clampAmount(tx.given);
  const received = clampAmount(tx.received);
  if (given <= 0 && received <= 0) return;

  const path = `users/${uid}/transactions/${txId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', txId), {
      given,
      received,
      note: clampString(tx.note, LIMITS.NOTE_MAX),
      date: tx.date > 0 ? tx.date : Date.now(),
      hasPhoto: Boolean(tx.photo),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransactionCloud(uid: string, txIdRaw: string): Promise<void> {
  const txId = sanitizeId(txIdRaw);
  const path = `users/${uid}/transactions/${txId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', txId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Smart merge: when a user who worked offline logs in with Gmail for the first time
 * (or switches devices), upload any local contacts/transactions missing from their cloud account.
 */
export async function syncLocalStateToCloud(
  uid: string,
  localState: LedgerState
): Promise<{ uploadedContacts: number; uploadedTransactions: number }> {
  const contactsPath = `users/${uid}/contacts`;
  const txPath = `users/${uid}/transactions`;

  let existingContactIds = new Set<string>();
  let existingTxIds = new Set<string>();

  try {
    const [profileSnap, contactsSnap, txSnap] = await Promise.all([
      getDocFromServer(doc(db, 'users', uid)).catch(() => null),
      getDocs(query(collection(db, 'users', uid, 'contacts'), where('ownerId', '==', uid), limit(LIMITS.QUERY_LIMIT))),
      getDocs(query(collection(db, 'users', uid, 'transactions'), where('ownerId', '==', uid), limit(LIMITS.QUERY_LIMIT))),
    ]);

    existingContactIds = new Set(contactsSnap.docs.map((d) => d.id));
    existingTxIds = new Set(txSnap.docs.map((d) => d.id));

    const batchOps: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
    if (!profileSnap || !profileSnap.exists()) {
      batchOps.push((b) =>
        b.set(doc(db, 'users', uid), {
          ownerId: uid,
          shopName: clampString(localState.shopName, LIMITS.SHOP_NAME_MAX) || 'E-Khata',
          shopPhone: clampString(localState.shopPhone, LIMITS.PHONE_MAX),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    const validCloudOrNewContacts = new Set(existingContactIds);
    let uploadedContacts = 0;
    let uploadedTransactions = 0;

    for (const c of localState.contacts) {
      const cId = sanitizeId(c.id);
      if (!ID_PATTERN.test(cId) || existingContactIds.has(cId)) continue;
      validCloudOrNewContacts.add(cId);
      uploadedContacts++;
      batchOps.push((b) =>
        b.set(doc(db, 'users', uid, 'contacts', cId), {
          ownerId: uid,
          name: clampString(c.name, LIMITS.NAME_MAX) || 'নাম নেই',
          phone: clampString(c.phone, LIMITS.PHONE_MAX),
          type: c.type === 'supplier' ? 'supplier' : 'customer',
          shareEnabled: Boolean(c.shareEnabled),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    for (const t of localState.transactions) {
      const txId = sanitizeId(t.id);
      const cId = sanitizeId(t.contactId);
      if (!ID_PATTERN.test(txId) || existingTxIds.has(txId)) continue;
      if (!validCloudOrNewContacts.has(cId)) continue;
      const given = clampAmount(t.given);
      const received = clampAmount(t.received);
      if (given <= 0 && received <= 0) continue;
      uploadedTransactions++;
      batchOps.push((b) =>
        b.set(doc(db, 'users', uid, 'transactions', txId), {
          ownerId: uid,
          contactId: cId,
          given,
          received,
          note: clampString(t.note, LIMITS.NOTE_MAX),
          date: t.date > 0 ? t.date : Date.now(),
          hasPhoto: Boolean(t.photo),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }

    // Commit in safe chunks (<= 350 ops per batch)
    const chunkSize = 350;
    for (let i = 0; i < batchOps.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const op of batchOps.slice(i, i + chunkSize)) {
        op(batch);
      }
      await batch.commit();
    }

    return { uploadedContacts, uploadedTransactions };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${contactsPath} | ${txPath}`);
  }
}
