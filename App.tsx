import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { WifiOff } from 'lucide-react';
import type {
  Contact,
  ContactSummary,
  ContactType,
  FilterType,
  LedgerState,
  ScreenMode,
  SortType,
  Transaction,
} from './types/ledger';
import {
  createSeedData,
  loadFromIDB,
  loadInitialStateSync,
  loadLocalPhotos,
  saveLocalPhoto,
  saveState,
  validateBackupPayload,
} from './data/storage';
import {
  auth,
  createContactCloud,
  createTransactionCloud,
  deleteContactCloud,
  deleteTransactionCloud,
  signInWithGoogle,
  signOutGoogle,
  subscribeContacts,
  subscribeTransactions,
  subscribeUserProfile,
  syncLocalStateToCloud,
  updateContactCloud,
  updateTransactionCloud,
  upsertUserProfile,
} from './lib/firebase';
import { formatBnAmount, generateId, toBnDigits } from './utils/bengali';
import {
  buildShareReportText,
  exportBackupJSON,
  exportPartyReportCSV,
  exportSummaryCSV,
} from './utils/export';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { HomeView } from './components/HomeView';
import { TransactionView } from './components/TransactionView';
import { ReportView } from './components/ReportView';
import {
  ConfirmSheet,
  ContactFormSheet,
  EditTransactionSheet,
  FilterSheet,
  PhotoLightbox,
  SettingsSheet,
  TagadaSheet,
} from './components/Modals';

export default function App() {
  const [state, setState] = useState<LedgerState>(() => loadInitialStateSync());
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [screenMode, setScreenMode] = useState<ScreenMode>('transaction');
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [sort, setSort] = useState<SortType>('recent');

  // Firebase Auth & Sync state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [profileExists, setProfileExists] = useState(false);
  const syncedUidRef = useRef<string | null>(null);
  const stateRef = useRef<LedgerState>(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Modals
  const [showAddContact, setShowAddContact] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const [showTagada, setShowTagada] = useState(false);
  const [settingsMode, setSettingsMode] = useState<'export' | 'settings' | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Keep live UI navigation ref for Android/browser Back button interception
  const lastBackPressRef = useRef(0);
  const navRef = useRef({
    lightboxUrl,
    confirmAction,
    editingTx,
    showAddContact,
    editingContact,
    showFilter,
    showTagada,
    settingsMode,
    keypadOpen,
    screenMode,
    selectedContactId,
  });
  useEffect(() => {
    navRef.current = {
      lightboxUrl,
      confirmAction,
      editingTx,
      showAddContact,
      editingContact,
      showFilter,
      showTagada,
      settingsMode,
      keypadOpen,
      screenMode,
      selectedContactId,
    };
  }, [
    lightboxUrl,
    confirmAction,
    editingTx,
    showAddContact,
    editingContact,
    showFilter,
    showTagada,
    settingsMode,
    keypadOpen,
    screenMode,
    selectedContactId,
  ]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Push one guard entry so the first Android Back press stays inside the app
    window.history.pushState({ eKhataGuard: true }, '');

    const handlePopState = () => {
      const nav = navRef.current;

      if (nav.lightboxUrl) {
        setLightboxUrl(null);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.confirmAction) {
        setConfirmAction(null);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.editingTx) {
        setEditingTx(null);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.showAddContact || nav.editingContact) {
        setShowAddContact(false);
        setEditingContact(null);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.showFilter) {
        setShowFilter(false);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.showTagada) {
        setShowTagada(false);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.settingsMode) {
        setSettingsMode(null);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.keypadOpen) {
        setKeypadOpen(false);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.selectedContactId && nav.screenMode === 'report') {
        setScreenMode('transaction');
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }
      if (nav.selectedContactId) {
        setSelectedContactId(null);
        setKeypadOpen(false);
        window.history.pushState({ eKhataGuard: true }, '');
        return;
      }

      // Already on Home screen: double-back guard prevents accidental exit
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        return;
      }
      lastBackPressRef.current = now;
      setToast('অ্যাপ থেকে বের হতে আবার ব্যাক চাপুন');
      window.history.pushState({ eKhataGuard: true }, '');
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Recover full photos/records from IndexedDB if localStorage ever hit quota
  useEffect(() => {
    void loadFromIDB().then((idbState) => {
      if (idbState && idbState.transactions.some((t) => Boolean(t.photo))) {
        setState((curr) => {
          const currHasPhotos = curr.transactions.some((t) => Boolean(t.photo));
          if (!currHasPhotos && idbState.transactions.length === curr.transactions.length) {
            return idbState;
          }
          return curr;
        });
      }
    });
  }, []);

  // Persist every local mutation offline immediately
  const updateState = useCallback((updater: (prev: LedgerState) => LedgerState) => {
    setState((prev) => {
      const next = updater(prev);
      saveState(next);
      return next;
    });
  }, []);

  // Firebase Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        syncedUidRef.current = null;
        setProfileExists(false);
      }
    });
    return unsub;
  }, []);

  // Subscribe to Firestore live data when signed in with Gmail
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) return;

    const localPhotos = loadLocalPhotos();
    const unsubProfile = subscribeUserProfile(
      uid,
      (profile) => {
        if (profile) {
          setProfileExists(true);
          updateState((prev) => ({
            ...prev,
            shopName: profile.shopName,
            shopPhone: profile.shopPhone,
          }));
        } else {
          setProfileExists(false);
        }
      },
      () => {
        showToast('ক্লাউড প্রোফাইল লোড করতে সমস্যা হয়েছে');
      }
    );

    const unsubContacts = subscribeContacts(
      uid,
      (cloudContacts) => {
        updateState((prev) => ({
          ...prev,
          contacts: cloudContacts,
        }));
      },
      () => {
        showToast('ক্লাউড ডাটা লোড করতে সমস্যা হয়েছে');
      }
    );

    const unsubTx = subscribeTransactions(
      uid,
      (cloudTxs) => {
        const merged = cloudTxs.map((t) => ({
          ...t,
          photo: localPhotos[t.id] ?? undefined,
        }));
        updateState((prev) => {
          const prevPhotos = new Map<string, string>();
          for (const t of prev.transactions) {
            if (t.photo) prevPhotos.set(t.id, t.photo);
          }
          return {
            ...prev,
            transactions: merged.map((t) => ({
              ...t,
              photo: t.photo ?? prevPhotos.get(t.id),
            })),
          };
        });
      },
      () => {
        showToast('লেনদেন সিঙ্ক করতে সমস্যা হয়েছে');
      }
    );

    // One-time smart upload of offline local data when logging in for the first time
    if (syncedUidRef.current !== uid && navigator.onLine) {
      syncedUidRef.current = uid;
      setSyncing(true);
      void syncLocalStateToCloud(uid, stateRef.current)
        .then(({ uploadedContacts, uploadedTransactions }) => {
          if (uploadedContacts > 0 || uploadedTransactions > 0) {
            showToast('অফলাইন ডাটা জিমেইলে সংরক্ষিত হয়েছে');
          }
        })
        .catch(() => {
          showToast('প্রাথমিক সিঙ্ক সম্পন্ন করা যায়নি');
        })
        .finally(() => setSyncing(false));
    }

    return () => {
      unsubProfile();
      unsubContacts();
      unsubTx();
    };
  }, [authReady, uid, showToast, updateState]);

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    try {
      const signedIn = await signInWithGoogle();
      showToast(`${signedIn.email || 'জিমেইল'} দিয়ে লগইন হয়েছে`);
    } catch {
      showToast('জিমেইল লগইন বাতিল বা ব্যর্থ হয়েছে');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleLogout = async () => {
    setAuthBusy(true);
    try {
      await signOutGoogle();
      setSettingsMode(null);
      showToast('লগআউট হয়েছে — অফলাইন মোড চালু আছে');
    } catch {
      showToast('লগআউট করা যায়নি');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSyncNow = async () => {
    if (!user) return;
    setSyncing(true);
    try {
      const { uploadedContacts, uploadedTransactions } = await syncLocalStateToCloud(
        user.uid,
        stateRef.current
      );
      if (uploadedContacts > 0 || uploadedTransactions > 0) {
        showToast('সব ডাটা জিমেইলে সিঙ্ক হয়েছে');
      } else {
        showToast('সব ডাটা আগেই আপডেট আছে');
      }
    } catch {
      showToast('সিঙ্ক করতে সমস্যা হয়েছে');
    } finally {
      setSyncing(false);
    }
  };

  // Build summaries per contact
  const { summaries, totalPabo, totalDebo, customerCount, supplierCount } = useMemo(() => {
    const txByContact = new Map<string, Transaction[]>();
    for (const tx of state.transactions) {
      const arr = txByContact.get(tx.contactId);
      if (arr) arr.push(tx);
      else txByContact.set(tx.contactId, [tx]);
    }

    let pabo = 0;
    let debo = 0;
    let customers = 0;
    let suppliers = 0;

    const list: ContactSummary[] = state.contacts.map((contact) => {
      if (contact.type === 'customer') customers++;
      else suppliers++;

      const listTx = txByContact.get(contact.id) ?? [];
      let totalGiven = 0;
      let totalReceived = 0;
      let lastActivityAt = contact.updatedAt;
      for (const tx of listTx) {
        totalGiven += tx.given;
        totalReceived += tx.received;
        if (tx.date > lastActivityAt) lastActivityAt = tx.date;
      }
      const balance = totalGiven - totalReceived;
      if (balance > 0) pabo += balance;
      else if (balance < 0) debo += Math.abs(balance);

      return {
        contact,
        totalGiven,
        totalReceived,
        balance,
        lastActivityAt,
        txCount: listTx.length,
      };
    });

    return {
      summaries: list,
      totalPabo: pabo,
      totalDebo: debo,
      customerCount: customers,
      supplierCount: suppliers,
    };
  }, [state.contacts, state.transactions]);

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = summaries.filter((item) => {
      if (filter === 'customer' && item.contact.type !== 'customer') return false;
      if (filter === 'supplier' && item.contact.type !== 'supplier') return false;
      if (filter === 'pabo' && item.balance <= 0) return false;
      if (filter === 'debo' && item.balance >= 0) return false;
      if (filter === 'settled' && item.balance !== 0) return false;

      if (q) {
        const nameMatch = item.contact.name.toLowerCase().includes(q);
        const phoneMatch = item.contact.phone.toLowerCase().includes(q);
        if (!nameMatch && !phoneMatch) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sort === 'name') return a.contact.name.localeCompare(b.contact.name, 'bn');
      if (sort === 'high_pabo') return b.balance - a.balance;
      if (sort === 'high_debo') return a.balance - b.balance;
      return b.lastActivityAt - a.lastActivityAt;
    });

    return list;
  }, [summaries, search, filter, sort]);

  const activeSummary = useMemo(
    () => summaries.find((s) => s.contact.id === selectedContactId) ?? null,
    [summaries, selectedContactId]
  );

  const activeTransactions = useMemo(
    () =>
      selectedContactId
        ? state.transactions.filter((t) => t.contactId === selectedContactId)
        : [],
    [state.transactions, selectedContactId]
  );

  // CRUD handlers (always update local immediately + push to Firestore when signed in)
  const handleSaveContact = (data: {
    name: string;
    phone: string;
    type: ContactType;
    openingAmount?: number;
    openingKind?: 'pabo' | 'debo';
  }) => {
    const now = Date.now();
    if (editingContact) {
      const updated: Contact = {
        ...editingContact,
        name: data.name,
        phone: data.phone,
        type: data.type,
        updatedAt: now,
      };
      updateState((prev) => ({
        ...prev,
        contacts: prev.contacts.map((c) => (c.id === editingContact.id ? updated : c)),
      }));
      if (user) {
        void updateContactCloud(user.uid, updated).catch(() =>
          showToast('ক্লাউড আপডেটে সমস্যা হয়েছে')
        );
      }
      setEditingContact(null);
      showToast('তথ্য আপডেট হয়েছে');
      return;
    }

    const newId = generateId();
    const newContact: Contact = {
      id: newId,
      name: data.name,
      phone: data.phone,
      type: data.type,
      createdAt: now,
      updatedAt: now,
      shareEnabled: false,
    };

    const openingTx: Transaction | undefined =
      data.openingAmount && data.openingAmount > 0
        ? {
            id: generateId(),
            contactId: newId,
            given: data.openingKind === 'pabo' ? data.openingAmount : 0,
            received: data.openingKind === 'debo' ? data.openingAmount : 0,
            note: 'পূর্বের হিসাব',
            date: now,
            createdAt: now,
          }
        : undefined;

    updateState((prev) => ({
      ...prev,
      contacts: [newContact, ...prev.contacts],
      transactions: openingTx ? [...prev.transactions, openingTx] : prev.transactions,
    }));

    if (user) {
      void createContactCloud(user.uid, newContact, openingTx).catch(() =>
        showToast('ক্লাউড সেভে সমস্যা হয়েছে')
      );
    }

    setSelectedContactId(newId);
    setScreenMode('transaction');
    showToast(`${data.name} যোগ করা হয়েছে`);
  };

  const handleDeleteContact = (contact: Contact) => {
    setConfirmAction({
      title: 'হিসাব মুছে ফেলবেন?',
      description: `“${contact.name}” এবং তার সব লেনদেন স্থায়ীভাবে মুছে যাবে।`,
      confirmLabel: 'মুছে ফেলুন',
      onConfirm: () => {
        const txIds = state.transactions
          .filter((t) => t.contactId === contact.id)
          .map((t) => t.id);

        for (const txId of txIds) {
          saveLocalPhoto(txId, undefined);
        }

        updateState((prev) => ({
          ...prev,
          contacts: prev.contacts.filter((c) => c.id !== contact.id),
          transactions: prev.transactions.filter((t) => t.contactId !== contact.id),
        }));

        if (user) {
          void deleteContactCloud(user.uid, contact.id, txIds).catch(() =>
            showToast('ক্লাউড থেকে মুছতে সমস্যা হয়েছে')
          );
        }

        if (selectedContactId === contact.id) {
          setSelectedContactId(null);
        }
        showToast('হিসাব মুছে ফেলা হয়েছে');
      },
    });
  };

  const handleAddTransaction = (tx: Omit<Transaction, 'id' | 'createdAt'>) => {
    const now = Date.now();
    const created: Transaction = {
      ...tx,
      id: generateId(),
      createdAt: now,
    };
    if (created.photo) {
      saveLocalPhoto(created.id, created.photo);
    }
    updateState((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) =>
        c.id === tx.contactId ? { ...c, updatedAt: Math.max(c.updatedAt, tx.date) } : c
      ),
      transactions: [...prev.transactions, created],
    }));

    if (user) {
      void createTransactionCloud(user.uid, created).catch(() =>
        showToast('ক্লাউড সেভে সমস্যা হয়েছে')
      );
    }
  };

  const handleUpdateTransaction = (updated: Transaction) => {
    saveLocalPhoto(updated.id, updated.photo);
    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === updated.id ? updated : t)),
    }));
    if (user) {
      void updateTransactionCloud(user.uid, updated).catch(() =>
        showToast('ক্লাউড আপডেটে সমস্যা হয়েছে')
      );
    }
    showToast('লেনদেন আপডেট হয়েছে');
  };

  const handleDeleteTransaction = (id: string) => {
    setConfirmAction({
      title: 'লেনদেনটি মুছে ফেলবেন?',
      description: 'এই লেনদেনটি মুছে ফেললে ব্যালেন্স পুনরায় হিসাব হবে।',
      confirmLabel: 'মুছে ফেলুন',
      onConfirm: () => {
        saveLocalPhoto(id, undefined);
        updateState((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== id),
        }));
        if (user) {
          void deleteTransactionCloud(user.uid, id).catch(() =>
            showToast('ক্লাউড থেকে মুছতে সমস্যা হয়েছে')
          );
        }
        showToast('লেনদেন মুছে ফেলা হয়েছে');
      },
    });
  };

  const handleToggleShare = async (contact: Contact, enabled: boolean) => {
    const updated = { ...contact, shareEnabled: enabled };
    updateState((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) => (c.id === contact.id ? updated : c)),
    }));
    if (user) {
      void updateContactCloud(user.uid, updated).catch(() => {});
    }
    if (enabled) {
      const text = buildShareReportText(state.shopName, contact, activeTransactions);
      if (navigator.share) {
        try {
          await navigator.share({ title: `${contact.name} — রিপোর্ট`, text });
          return;
        } catch {
          // Fallback to copy
        }
      }
      try {
        await navigator.clipboard.writeText(text);
        showToast('রিপোর্ট টেক্সট কপি করা হয়েছে');
      } catch {
        showToast('রিপোর্ট শেয়ার চালু হয়েছে');
      }
    }
  };

  const handleRestoreBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const valid = validateBackupPayload(parsed);
      if (!valid) {
        showToast('সঠিক ব্যাকআপ ফাইল নয়');
        return;
      }
      updateState(() => valid);
      if (user) {
        setSyncing(true);
        void syncLocalStateToCloud(user.uid, valid)
          .then(() => showToast('ব্যাকআপ রিস্টোর ও ক্লাউডে সিঙ্ক হয়েছে'))
          .catch(() => showToast('ব্যাকআপ ফোনে রিস্টোর হয়েছে'))
          .finally(() => setSyncing(false));
      } else {
        showToast('ব্যাকআপ সফলভাবে রিস্টোর হয়েছে');
      }
      setSelectedContactId(null);
      setSettingsMode(null);
    } catch {
      showToast('ফাইল পড়া যায়নি');
    }
  };

  const handleInstallClick = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) showToast('অ্যাপ ইনস্টল হয়েছে');
    } else if (isIOS) {
      setSettingsMode('settings');
    }
  };

  const handleSelectContact = (id: string) => {
    setSelectedContactId(id);
    setScreenMode('transaction');
  };

  return (
    <div className="h-[100dvh] w-full bg-[#F5F6F8] flex flex-col overflow-hidden">
      {/* Main Responsive Layout: Mobile 100% Native TallyKhata Stack | Desktop Two-Pane */}
      <div className="flex-1 flex min-h-0 w-full max-w-[1440px] mx-auto bg-white lg:border-x lg:border-[#ECEEF0]">
        {/* Left Pane / Mobile Home Screen */}
        <div
          className={`w-full lg:w-[420px] xl:w-[450px] lg:border-r lg:border-[#ECEEF0] h-full shrink-0 no-print ${
            selectedContactId ? 'hidden lg:block' : 'block'
          }`}
        >
          <HomeView
            shopName={state.shopName}
            summaries={summaries}
            filteredSummaries={filteredSummaries}
            totalPabo={totalPabo}
            totalDebo={totalDebo}
            customerCount={customerCount}
            supplierCount={supplierCount}
            search={search}
            onSearchChange={setSearch}
            filter={filter}
            sort={sort}
            onFilterQuick={setFilter}
            onOpenFilter={() => setShowFilter(true)}
            onOpenExport={() => setSettingsMode('export')}
            onOpenSettings={() => setSettingsMode('settings')}
            onOpenAddContact={() => {
              setEditingContact(null);
              setShowAddContact(true);
            }}
            onSelectContact={handleSelectContact}
            selectedContactId={selectedContactId}
            showInstallBtn={!isInstalled && (isInstallable || isIOS)}
            onInstallClick={handleInstallClick}
            isOnline={isOnline}
            user={user}
            onGoogleLogin={() => void handleGoogleLogin()}
            authBusy={authBusy}
          />
        </div>

        {/* Right Pane / Mobile Detail Stack */}
        <main
          className={`flex-1 min-w-0 h-full bg-white ${
            selectedContactId
              ? 'block'
              : 'hidden lg:flex lg:flex-col lg:items-center lg:justify-center'
          }`}
        >
          {activeSummary ? (
            screenMode === 'report' ? (
              <ReportView
                contact={activeSummary.contact}
                transactions={activeTransactions}
                onBack={() => setScreenMode('transaction')}
                onDownloadReport={() => {
                  exportPartyReportCSV(
                    state.shopName,
                    activeSummary.contact,
                    activeTransactions
                  );
                  showToast('রিপোর্ট ডাউনলোড হয়েছে');
                }}
                onOpenTagada={() => setShowTagada(true)}
                onToggleShare={(enabled) =>
                  void handleToggleShare(activeSummary.contact, enabled)
                }
                onSelectTransaction={(tx) => setEditingTx(tx)}
                onViewPhoto={(url) => setLightboxUrl(url)}
              />
            ) : (
              <TransactionView
                contact={activeSummary.contact}
                balance={activeSummary.balance}
                lastActivityAt={activeSummary.lastActivityAt}
                txCount={activeSummary.txCount}
                onBack={() => {
                  setKeypadOpen(false);
                  setSelectedContactId(null);
                }}
                onOpenReport={() => {
                  setKeypadOpen(false);
                  setScreenMode('report');
                }}
                onOpenTagada={() => {
                  setKeypadOpen(false);
                  setShowTagada(true);
                }}
                onEditContact={() => {
                  setKeypadOpen(false);
                  setEditingContact(activeSummary.contact);
                  setShowAddContact(true);
                }}
                onDeleteContact={() => {
                  setKeypadOpen(false);
                  handleDeleteContact(activeSummary.contact);
                }}
                onAddTransaction={handleAddTransaction}
                onToast={showToast}
                onViewPhoto={(url) => setLightboxUrl(url)}
                keypadOpen={keypadOpen}
                onKeypadOpenChange={setKeypadOpen}
              />
            )
          ) : (
            <div className="hidden lg:flex flex-col items-center justify-center max-w-sm text-center px-8">
              <img
                src="/assets/aistudio/pwa-512x512_5a8a7700.png"
                alt="E-Khata লোগো"
                className="w-16 h-16 rounded-2xl object-cover mb-4 shadow-sm"
              />
              <h2 className="text-[20px] font-bold text-[#111827]">{state.shopName}</h2>
              <p className="text-[14.5px] text-[#6B7280] mt-2 leading-relaxed">
                বাম পাশের তালিকা থেকে যেকোনো কাস্টমার বা সাপ্লায়ার নির্বাচন করুন লেনদেন যোগ করতে
                অথবা বিস্তারিত রিপোর্ট দেখতে।
              </p>
              <div className="mt-6 grid grid-cols-2 gap-3 w-full text-left">
                <div className="p-3.5 rounded-xl bg-[#FDF1F1]">
                  <div className="text-[12px] text-[#6B7280]">মোট পাবো</div>
                  <div className="text-[20px] font-bold text-[#B4151D] tabular-nums mt-0.5">
                    ৳ {formatBnAmount(totalPabo)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#ECFDF3]">
                  <div className="text-[12px] text-[#6B7280]">মোট দেবো</div>
                  <div className="text-[20px] font-bold text-[#1D6F42] tabular-nums mt-0.5">
                    ৳ {formatBnAmount(totalDebo)}
                  </div>
                </div>
              </div>
              <div className="mt-4 text-[12.5px] text-[#6B7280]">
                মোট হিসাব: {toBnDigits(customerCount + supplierCount)} টি ·{' '}
                {user ? 'জিমেইল ক্লাউড সিঙ্ক চালু' : 'অফলাইন মোড চালু'}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="no-print fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full bg-[#1F2937] text-white px-3.5 py-2 text-[12.5px] font-medium shadow-lg">
          <WifiOff className="w-3.5 h-3.5 text-[#FCD34D]" />
          অফলাইন মোড চালু — অনলাইন হলেই সিঙ্ক হবে
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-20 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-full bg-[#111827] text-white text-[13.5px] font-medium shadow-xl whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      {/* Modals & Bottom Sheets */}
      {(showAddContact || editingContact) && (
        <ContactFormSheet
          editing={editingContact}
          onClose={() => {
            setShowAddContact(false);
            setEditingContact(null);
          }}
          onSave={handleSaveContact}
        />
      )}

      {editingTx && (
        <EditTransactionSheet
          transaction={editingTx}
          onClose={() => setEditingTx(null)}
          onSave={handleUpdateTransaction}
          onDelete={handleDeleteTransaction}
          onToast={showToast}
        />
      )}

      {showFilter && (
        <FilterSheet
          filter={filter}
          sort={sort}
          onApply={(f, s) => {
            setFilter(f);
            setSort(s);
          }}
          onClose={() => setShowFilter(false)}
        />
      )}

      {showTagada && activeSummary && (
        <TagadaSheet
          shopName={state.shopName}
          contact={activeSummary.contact}
          balance={activeSummary.balance}
          onClose={() => setShowTagada(false)}
          onToast={showToast}
        />
      )}

      {settingsMode && (
        <SettingsSheet
          state={state}
          mode={settingsMode}
          user={user}
          authBusy={authBusy}
          syncing={syncing}
          isOnline={isOnline}
          onGoogleLogin={() => void handleGoogleLogin()}
          onGoogleLogout={() => void handleGoogleLogout()}
          onSyncNow={() => void handleSyncNow()}
          onClose={() => setSettingsMode(null)}
          onUpdateShopName={(name) => {
            updateState((prev) => ({ ...prev, shopName: name }));
            if (user) {
              void upsertUserProfile(user.uid, name, state.shopPhone, profileExists).catch(() =>
                showToast('ক্লাউডে নাম সেভ হয়নি')
              );
            }
            showToast('দোকানের নাম আপডেট হয়েছে');
          }}
          onExportCSV={() => {
            exportSummaryCSV(state.shopName, summaries);
            showToast('CSV রিপোর্ট ডাউনলোড হয়েছে');
          }}
          onExportBackup={() => {
            exportBackupJSON(state);
            updateState((prev) => ({ ...prev, lastBackupAt: Date.now() }));
            showToast('ব্যাকআপ ফাইল ডাউনলোড হয়েছে');
          }}
          onRestoreBackup={handleRestoreBackup}
          onPrintReport={() => {
            setSettingsMode(null);
            setTimeout(() => window.print(), 150);
          }}
          onReloadDemo={() => {
            updateState(() => createSeedData());
            setSelectedContactId(null);
            showToast('নমুনা ডাটা লোড হয়েছে');
          }}
          isInstallable={isInstallable}
          isInstalled={isInstalled}
          isIOS={isIOS}
          onInstall={() => void handleInstallClick()}
        />
      )}

      {confirmAction && (
        <ConfirmSheet
          title={confirmAction.title}
          description={confirmAction.description}
          confirmLabel={confirmAction.confirmLabel}
          onConfirm={confirmAction.onConfirm}
          onClose={() => setConfirmAction(null)}
        />
      )}

      {lightboxUrl && (
        <PhotoLightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
      )}
    </div>
  );
}
