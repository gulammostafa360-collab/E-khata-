import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  FileSpreadsheet,
  HardDriveDownload,
  LogOut,
  MessageSquare,
  Printer,
  RotateCcw,
  Share2,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  Contact,
  ContactType,
  FilterType,
  LedgerState,
  SortType,
  Transaction,
} from '../types/ledger';
import {
  formatBnAmount,
  formatBnDate,
  formatBnTime,
  parseAmountInput,
  toDateInputValue,
} from '../utils/bengali';
import { buildTagadaMessage } from '../utils/export';
import { compressImage } from '../data/storage';

interface SheetShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

const SheetShell: React.FC<SheetShellProps> = ({ title, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[1px] sm:p-4"
    onClick={onClose}
  >
    <div
      className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="sm:hidden w-10 h-1 rounded-full bg-[#D1D5DB] mx-auto mt-2.5 shrink-0" />
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#F0F1F3] shrink-0">
        <h2 className="text-[17px] font-bold text-[#111827]">{title}</h2>
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full flex items-center justify-center text-[#6B7280] hover:bg-[#F2F3F5] hover:text-[#111827] transition-colors"
          aria-label="বন্ধ করুন"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="overflow-y-auto tally-scroll px-5 py-4 pb-safe">{children}</div>
    </div>
  </div>
);

/* ── Add / Edit Contact Sheet ─────────────────────────────── */
interface ContactFormSheetProps {
  editing?: Contact | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    phone: string;
    type: ContactType;
    openingAmount?: number;
    openingKind?: 'pabo' | 'debo';
  }) => void;
}

export const ContactFormSheet: React.FC<ContactFormSheetProps> = ({
  editing,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<ContactType>(editing?.type ?? 'customer');
  const [name, setName] = useState(editing?.name ?? '');
  const [phone, setPhone] = useState(editing?.phone ?? '');
  const [openingRaw, setOpeningRaw] = useState('');
  const [openingKind, setOpeningKind] = useState<'pabo' | 'debo'>('pabo');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    const openingAmount = !editing ? parseAmountInput(openingRaw) : 0;
    onSave({
      name: cleanName,
      phone: phone.trim(),
      type,
      openingAmount,
      openingKind,
    });
    onClose();
  };

  return (
    <SheetShell
      title={editing ? 'হিসাব তথ্য পরিবর্তন' : 'নতুন কাস্টমার / সাপ্লায়ার'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-[#F2F3F5]">
          <button
            type="button"
            onClick={() => setType('customer')}
            className={`h-9 rounded-full text-[14px] font-semibold transition-all ${
              type === 'customer'
                ? 'bg-white text-[#B4151D] shadow-sm'
                : 'text-[#4B5563]'
            }`}
          >
            কাস্টমার
          </button>
          <button
            type="button"
            onClick={() => setType('supplier')}
            className={`h-9 rounded-full text-[14px] font-semibold transition-all ${
              type === 'supplier'
                ? 'bg-white text-[#1D6F42] shadow-sm'
                : 'text-[#4B5563]'
            }`}
          >
            সাপ্লায়ার
          </button>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#374151] mb-1.5">
            নাম *
          </label>
          <input
            type="text"
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="যেমন: করিম স্টোর বা Baba"
            className="w-full h-11 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] text-[#111827] focus:outline-none focus:border-[#B4151D] focus:ring-2 focus:ring-[#B4151D]/15"
          />
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#374151] mb-1.5">
            মোবাইল নম্বর (ঐচ্ছিক)
          </label>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01XXXXXXXXX"
            className="w-full h-11 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] text-[#111827] focus:outline-none focus:border-[#B4151D] focus:ring-2 focus:ring-[#B4151D]/15 tabular-nums"
          />
        </div>

        {!editing && (
          <div>
            <label className="block text-[13px] font-medium text-[#374151] mb-1.5">
              পূর্বের বাকি/জমা (ঐচ্ছিক)
            </label>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center h-11 px-3 rounded-xl border border-[#D1D5DB] focus-within:border-[#B4151D]">
                <span className="text-[16px] font-semibold text-[#374151] mr-1.5">৳</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={openingRaw}
                  onChange={(e) => setOpeningRaw(e.target.value)}
                  placeholder="০"
                  className="w-full bg-transparent text-[15px] focus:outline-none tabular-nums"
                />
              </div>
              <button
                type="button"
                onClick={() => setOpeningKind('pabo')}
                className={`px-3.5 h-11 rounded-xl text-[13.5px] font-semibold border transition-colors ${
                  openingKind === 'pabo'
                    ? 'bg-[#FDF1F1] border-[#B4151D] text-[#B4151D]'
                    : 'bg-white border-[#D1D5DB] text-[#4B5563]'
                }`}
              >
                পাবো
              </button>
              <button
                type="button"
                onClick={() => setOpeningKind('debo')}
                className={`px-3.5 h-11 rounded-xl text-[13.5px] font-semibold border transition-colors ${
                  openingKind === 'debo'
                    ? 'bg-[#ECFDF3] border-[#1D6F42] text-[#1D6F42]'
                    : 'bg-white border-[#D1D5DB] text-[#4B5563]'
                }`}
              >
                দেবো
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={!name.trim()}
          className="w-full h-12 mt-2 rounded-full bg-[#B4151D] hover:bg-[#941118] disabled:bg-[#F0D5D7] text-white text-[16px] font-semibold transition-colors"
        >
          {editing ? 'পরিবর্তন সংরক্ষণ করুন' : 'সংরক্ষণ করুন'}
        </button>
      </form>
    </SheetShell>
  );
};

/* ── Edit / Delete Transaction Sheet ──────────────────────── */
interface EditTransactionSheetProps {
  transaction: Transaction;
  onClose: () => void;
  onSave: (updated: Transaction) => void;
  onDelete: (id: string) => void;
  onToast: (msg: string) => void;
}

export const EditTransactionSheet: React.FC<EditTransactionSheetProps> = ({
  transaction,
  onClose,
  onSave,
  onDelete,
  onToast,
}) => {
  const [givenInput, setGivenInput] = useState(transaction.given > 0 ? String(transaction.given) : '');
  const [receivedInput, setReceivedInput] = useState(
    transaction.received > 0 ? String(transaction.received) : ''
  );
  const [note, setNote] = useState(transaction.note);
  const [dateMs, setDateMs] = useState(transaction.date);
  const [photo, setPhoto] = useState(transaction.photo);
  const fileRef = useRef<HTMLInputElement>(null);

  const givenVal = parseAmountInput(givenInput);
  const receivedVal = parseAmountInput(receivedInput);
  const valid = givenVal > 0 || receivedVal > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    onSave({
      ...transaction,
      given: givenVal,
      received: receivedVal,
      note: note.trim(),
      date: dateMs,
      photo,
    });
    onClose();
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await compressImage(file);
      setPhoto(url);
    } catch {
      onToast('ছবি যোগ করা যায়নি');
    }
  };

  return (
    <SheetShell title="লেনদেন সম্পাদনা" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[12.5px] font-medium text-[#B4151D] mb-1">
              দিলাম/বেচা
            </label>
            <div className="flex items-center h-11 px-3 rounded-xl border border-[#D1D5DB] focus-within:border-[#B4151D]">
              <span className="text-[16px] font-semibold mr-1.5">৳</span>
              <input
                type="text"
                inputMode="decimal"
                value={givenInput}
                onChange={(e) => setGivenInput(e.target.value)}
                placeholder="০"
                className="w-full bg-transparent text-[15px] text-[#B4151D] font-medium focus:outline-none tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-[#1D6F42] mb-1">
              পেলাম
            </label>
            <div className="flex items-center h-11 px-3 rounded-xl border border-[#D1D5DB] focus-within:border-[#1D6F42]">
              <span className="text-[16px] font-semibold mr-1.5">৳</span>
              <input
                type="text"
                inputMode="decimal"
                value={receivedInput}
                onChange={(e) => setReceivedInput(e.target.value)}
                placeholder="০"
                className="w-full bg-transparent text-[15px] text-[#1D6F42] font-medium focus:outline-none tabular-nums"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[12.5px] font-medium text-[#374151] mb-1">বিবরণ</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="বিবরণ লিখুন"
            className="w-full h-11 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] focus:outline-none focus:border-[#374151]"
          />
        </div>

        <div>
          <label className="block text-[12.5px] font-medium text-[#374151] mb-1">তারিখ</label>
          <input
            type="date"
            value={toDateInputValue(dateMs)}
            onChange={(e) => {
              if (!e.target.value) return;
              const [y, m, d] = e.target.value.split('-').map(Number);
              const old = new Date(dateMs);
              setDateMs(new Date(y, m - 1, d, old.getHours(), old.getMinutes()).getTime());
            }}
            className="w-full h-11 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] focus:outline-none focus:border-[#374151]"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 rounded-full bg-[#F2F3F5] text-[13px] font-medium text-[#374151] hover:bg-[#E5E7EB]"
          >
            {photo ? 'ছবি পরিবর্তন করুন' : 'ছবি যোগ করুন'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handlePhoto}
            className="sr-only"
          />
          {photo && (
            <button
              type="button"
              onClick={() => setPhoto(undefined)}
              className="text-[13px] font-medium text-[#B4151D]"
            >
              ছবি মুছুন
            </button>
          )}
        </div>

        {photo && (
          <img
            src={photo}
            alt="রশিদের ছবি"
            className="w-24 h-24 rounded-xl object-cover border border-[#E5E7EB]"
          />
        )}

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              onDelete(transaction.id);
              onClose();
            }}
            className="h-12 px-4 rounded-full border border-[#F3D8D9] bg-[#FDF1F1] text-[#B4151D] text-[15px] font-semibold flex items-center gap-1.5 hover:bg-[#F9DCE0]"
          >
            <Trash2 className="w-4 h-4" />
            মুছুন
          </button>
          <button
            type="submit"
            disabled={!valid}
            className="flex-1 h-12 rounded-full bg-[#B4151D] hover:bg-[#941118] disabled:bg-[#F0D5D7] text-white text-[16px] font-semibold"
          >
            আপডেট করুন
          </button>
        </div>
      </form>
    </SheetShell>
  );
};

/* ── Filter & Sort Sheet ──────────────────────────────────── */
interface FilterSheetProps {
  filter: FilterType;
  sort: SortType;
  onApply: (filter: FilterType, sort: SortType) => void;
  onClose: () => void;
}

export const FilterSheet: React.FC<FilterSheetProps> = ({
  filter,
  sort,
  onApply,
  onClose,
}) => {
  const [f, setF] = useState<FilterType>(filter);
  const [s, setS] = useState<SortType>(sort);

  const filterOptions: { key: FilterType; label: string }[] = [
    { key: 'all', label: 'সব' },
    { key: 'customer', label: 'কাস্টমার' },
    { key: 'supplier', label: 'সাপ্লায়ার' },
    { key: 'pabo', label: 'মোট পাবো (বাকি)' },
    { key: 'debo', label: 'মোট দেবো (দেনা)' },
    { key: 'settled', label: 'পরিশোধ' },
  ];

  const sortOptions: { key: SortType; label: string }[] = [
    { key: 'recent', label: 'সর্বশেষ লেনদেন' },
    { key: 'name', label: 'নাম অনুযায়ী' },
    { key: 'high_pabo', label: 'বেশি পাবো উপরে' },
    { key: 'high_debo', label: 'বেশি দেবো উপরে' },
  ];

  return (
    <SheetShell title="ফিল্টার ও সাজানো" onClose={onClose}>
      <div className="space-y-5">
        <div>
          <h3 className="text-[13.5px] font-semibold text-[#4B5563] mb-2.5">দেখান</h3>
          <div className="grid grid-cols-2 gap-2">
            {filterOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setF(opt.key)}
                className={`h-10 px-3 rounded-xl text-[14px] font-medium border text-left flex items-center justify-between transition-colors ${
                  f === opt.key
                    ? 'border-[#B4151D] bg-[#FDF1F1] text-[#B4151D]'
                    : 'border-[#E5E7EB] bg-white text-[#1F2937]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {f === opt.key && <Check className="w-4 h-4 shrink-0" />}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-[13.5px] font-semibold text-[#4B5563] mb-2.5">সাজান</h3>
          <div className="space-y-1.5">
            {sortOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setS(opt.key)}
                className={`w-full h-11 px-3.5 rounded-xl text-[14.5px] font-medium border flex items-center justify-between transition-colors ${
                  s === opt.key
                    ? 'border-[#B4151D] bg-[#FDF1F1] text-[#B4151D]'
                    : 'border-[#E5E7EB] bg-white text-[#1F2937]'
                }`}
              >
                <span>{opt.label}</span>
                {s === opt.key && <Check className="w-4 h-4" />}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              onApply('all', 'recent');
              onClose();
            }}
            className="h-12 px-5 rounded-full bg-[#F2F3F5] text-[#374151] text-[15px] font-semibold"
          >
            রিসেট
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(f, s);
              onClose();
            }}
            className="flex-1 h-12 rounded-full bg-[#B4151D] hover:bg-[#941118] text-white text-[16px] font-semibold"
          >
            প্রয়োগ করুন
          </button>
        </div>
      </div>
    </SheetShell>
  );
};

/* ── Tagada Reminder Sheet ────────────────────────────────── */
interface TagadaSheetProps {
  shopName: string;
  contact: Contact;
  balance: number;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const TagadaSheet: React.FC<TagadaSheetProps> = ({
  shopName,
  contact,
  balance,
  onClose,
  onToast,
}) => {
  const [message, setMessage] = useState(() =>
    buildTagadaMessage(shopName, contact.name, balance)
  );
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      onToast('মেসেজ কপি করা হয়েছে');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('কপি করা যায়নি');
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text: message });
        return;
      } catch {
        // Fallback to copy
      }
    }
    void handleCopy();
  };

  const cleanPhone = contact.phone.replace(/[^\d+]/g, '');
  const smsHref = cleanPhone
    ? `sms:${cleanPhone}?body=${encodeURIComponent(message)}`
    : `sms:?body=${encodeURIComponent(message)}`;

  return (
    <SheetShell title="তাগাদা মেসেজ" onClose={onClose}>
      <div className="space-y-4">
        <div className="flex items-center justify-between text-[14px] px-3.5 py-2.5 rounded-xl bg-[#F2F3F5]">
          <span className="font-medium text-[#1F2937]">{contact.name}</span>
          <span
            className={`font-bold tabular-nums ${
              balance > 0 ? 'text-[#B4151D]' : balance < 0 ? 'text-[#1D6F42]' : 'text-[#4B5563]'
            }`}
          >
            {balance > 0
              ? `পাবো ৳ ${formatBnAmount(balance)}`
              : balance < 0
              ? `দেবো ৳ ${formatBnAmount(balance)}`
              : 'পরিশোধ'}
          </span>
        </div>

        <div>
          <label className="block text-[13px] font-medium text-[#4B5563] mb-1.5">
            মেসেজের লেখা (প্রয়োজনে পরিবর্তন করুন)
          </label>
          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full p-3.5 rounded-xl border border-[#D1D5DB] text-[15px] leading-relaxed text-[#111827] focus:outline-none focus:border-[#B4151D]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="h-11 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[14.5px] font-semibold flex items-center justify-center gap-2"
          >
            {copied ? <Check className="w-4 h-4 text-[#1D6F42]" /> : <Copy className="w-4 h-4" />}
            {copied ? 'কপি হয়েছে' : 'কপি করুন'}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="h-11 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[#111827] text-[14.5px] font-semibold flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            শেয়ার করুন
          </button>
        </div>

        <a
          href={smsHref}
          className="w-full h-12 rounded-full bg-[#B4151D] hover:bg-[#941118] text-white text-[16px] font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <MessageSquare className="w-4 h-4" />
          SMS অ্যাপে পাঠান
        </a>
      </div>
    </SheetShell>
  );
};

/* ── Export, Backup, Restore & Settings Sheet ─────────────── */
interface SettingsSheetProps {
  state: LedgerState;
  mode: 'export' | 'settings';
  user: User | null;
  authBusy: boolean;
  syncing: boolean;
  isOnline: boolean;
  onGoogleLogin: () => void;
  onGoogleLogout: () => void;
  onSyncNow: () => void;
  onClose: () => void;
  onUpdateShopName: (name: string) => void;
  onExportCSV: () => void;
  onExportBackup: () => void;
  onRestoreBackup: (file: File) => void;
  onPrintReport: () => void;
  onReloadDemo: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstall: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  state,
  mode,
  user,
  authBusy,
  syncing,
  isOnline,
  onGoogleLogin,
  onGoogleLogout,
  onSyncNow,
  onClose,
  onUpdateShopName,
  onExportCSV,
  onExportBackup,
  onRestoreBackup,
  onPrintReport,
  onReloadDemo,
  isInstallable,
  isInstalled,
  isIOS,
  onInstall,
}) => {
  const [shopName, setShopName] = useState(state.shopName);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setShopName(state.shopName);
  }, [state.shopName]);

  return (
    <SheetShell
      title={mode === 'export' ? 'রিপোর্ট ও ডাটা ব্যাকআপ' : 'সেটিংস ও অফলাইন ব্যাকআপ'}
      onClose={onClose}
    >
      <div className="space-y-5">
        {/* Gmail / Firebase Cloud Sync Card */}
        <div className="p-4 rounded-2xl bg-[#F5F6F8] space-y-3">
          {user ? (
            <>
              <div className="flex items-center gap-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'প্রোফাইল'}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-[#1D6F42] text-white flex items-center justify-center shrink-0">
                    <Cloud className="w-5 h-5" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-bold text-[#111827] truncate">
                    {user.displayName || 'জিমেইল অ্যাকাউন্ট'}
                  </div>
                  <div className="text-[12.5px] text-[#4B5563] truncate">{user.email}</div>
                  <div className="text-[12px] text-[#1D6F42] font-medium mt-0.5 flex items-center gap-1">
                    {isOnline ? (
                      <>
                        <Cloud className="w-3.5 h-3.5" />
                        {syncing ? 'সিঙ্ক হচ্ছে...' : 'ক্লাউড ব্যাকআপ চালু আছে'}
                      </>
                    ) : (
                      <>
                        <CloudOff className="w-3.5 h-3.5 text-[#92400E]" />
                        <span className="text-[#92400E]">অফলাইন — অনলাইন হলেই সিঙ্ক হবে</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncing || !isOnline}
                  className="flex-1 h-9 rounded-full bg-white border border-[#E5E7EB] text-[13px] font-semibold text-[#111827] hover:bg-[#ECEEF0] disabled:opacity-50"
                >
                  {syncing ? 'সিঙ্ক হচ্ছে...' : 'এখনই সিঙ্ক করুন'}
                </button>
                <button
                  type="button"
                  onClick={onGoogleLogout}
                  disabled={authBusy}
                  className="h-9 px-3.5 rounded-full bg-white border border-[#E5E7EB] text-[13px] font-semibold text-[#B4151D] hover:bg-[#FDF1F1] flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  লগআউট
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-[#FDF1F1] text-[#B4151D] flex items-center justify-center shrink-0 mt-0.5">
                  <Cloud className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-bold text-[#111827]">
                    জিমেইল দিয়ে লগইন করুন
                  </div>
                  <p className="text-[12.5px] text-[#4B5563] leading-relaxed mt-0.5">
                    জিমেইল ছাড়াই অফলাইনে ব্যবহার করা যাবে। লগইন করলে আপনার সব হিসাব নিরাপদে ক্লাউডে
                    সংরক্ষিত থাকবে।
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={authBusy}
                className="w-full h-11 rounded-full bg-[#B4151D] hover:bg-[#941118] disabled:bg-[#F0D5D7] text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Cloud className="w-4 h-4" />
                {authBusy ? 'লগইন হচ্ছে...' : 'Google / জিমেইল দিয়ে লগইন'}
              </button>
            </>
          )}
        </div>

        {mode === 'settings' && (
          <div>
            <label className="block text-[13px] font-semibold text-[#374151] mb-1.5">
              দোকান / প্রতিষ্ঠানের নাম
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="flex-1 h-11 px-3.5 rounded-xl border border-[#D1D5DB] text-[15px] focus:outline-none focus:border-[#B4151D]"
              />
              <button
                type="button"
                onClick={() => {
                  if (shopName.trim()) onUpdateShopName(shopName.trim());
                }}
                className="h-11 px-4 rounded-xl bg-[#111827] text-white text-[14px] font-semibold shrink-0"
              >
                সেভ
              </button>
            </div>
          </div>
        )}

        {/* PWA Install Prompt */}
        {!isInstalled && (isInstallable || isIOS) && (
          <div className="p-3.5 rounded-2xl bg-[#FDF1F1] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#B4151D] font-semibold text-[14.5px]">
                <Smartphone className="w-4 h-4 shrink-0" />
                ফোনে অ্যাপ হিসেবে ইনস্টল করুন
              </div>
              {isInstallable ? (
                <button
                  type="button"
                  onClick={onInstall}
                  className="px-3.5 py-1.5 rounded-full bg-[#B4151D] text-white text-[13px] font-semibold whitespace-nowrap"
                >
                  ইনস্টল
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((v) => !v)}
                  className="px-3 py-1.5 rounded-full bg-[#B4151D] text-white text-[13px] font-semibold whitespace-nowrap"
                >
                  নিয়ম দেখুন
                </button>
              )}
            </div>
            {showIOSGuide && (
              <p className="text-[13px] text-[#374151] leading-relaxed">
                iPhone/iPad-এ Safari-এর <strong>Share</strong> বাটনে ট্যাপ করে{' '}
                <strong>Add to Home Screen</strong> নির্বাচন করুন।
              </p>
            )}
          </div>
        )}

        {/* Export & Backup Actions */}
        <div className="space-y-2">
          <h3 className="text-[13px] font-semibold text-[#4B5563]">ডাউনলোড ও ব্যাকআপ</h3>

          <button
            type="button"
            onClick={onExportCSV}
            className="w-full p-3.5 rounded-xl bg-[#F5F6F8] hover:bg-[#ECEEF0] flex items-center gap-3 text-left transition-colors"
          >
            <FileSpreadsheet className="w-5 h-5 text-[#1D6F42] shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[14.5px] font-semibold text-[#111827]">
                Excel / CSV রিপোর্ট ডাউনলোড
              </div>
              <div className="text-[12.5px] text-[#6B7280]">
                সব কাস্টমার ও সাপ্লায়ারের সারাংশ
              </div>
            </div>
            <Download className="w-4 h-4 text-[#6B7280]" />
          </button>

          <button
            type="button"
            onClick={onPrintReport}
            className="w-full p-3.5 rounded-xl bg-[#F5F6F8] hover:bg-[#ECEEF0] flex items-center gap-3 text-left transition-colors"
          >
            <Printer className="w-5 h-5 text-[#0E5A95] shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[14.5px] font-semibold text-[#111827]">
                প্রিন্ট বা PDF রিপোর্ট
              </div>
              <div className="text-[12.5px] text-[#6B7280]">
                সম্পূর্ণ হিসাব প্রিন্ট বা PDF হিসেবে সংরক্ষণ
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onExportBackup}
            className="w-full p-3.5 rounded-xl bg-[#F5F6F8] hover:bg-[#ECEEF0] flex items-center gap-3 text-left transition-colors"
          >
            <HardDriveDownload className="w-5 h-5 text-[#B4151D] shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[14.5px] font-semibold text-[#111827]">
                সম্পূর্ণ ডাটা ব্যাকআপ (.json)
              </div>
              <div className="text-[12.5px] text-[#6B7280]">
                Google Drive বা Gmail-এ নিরাপদে সেভ করে রাখুন
              </div>
            </div>
            <Download className="w-4 h-4 text-[#6B7280]" />
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full p-3.5 rounded-xl bg-[#F5F6F8] hover:bg-[#ECEEF0] flex items-center gap-3 text-left transition-colors"
          >
            <Upload className="w-5 h-5 text-[#374151] shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[14.5px] font-semibold text-[#111827]">
                ব্যাকআপ থেকে রিস্টোর করুন
              </div>
              <div className="text-[12.5px] text-[#6B7280]">
                আগে ডাউনলোড করা .json ফাইল নির্বাচন করুন
              </div>
            </div>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) onRestoreBackup(f);
            }}
          />

          {state.lastBackupAt && (
            <p className="text-[12px] text-[#6B7280] px-1">
              সর্বশেষ ব্যাকআপ: {formatBnDate(state.lastBackupAt)}, {formatBnTime(state.lastBackupAt)}
            </p>
          )}
        </div>

        {/* Offline + Cloud storage note */}
        <p className="text-[12.5px] text-[#6B7280] leading-relaxed px-1">
          অ্যাপটি অনলাইন ও অফলাইন দুটোতেই কাজ করে। জিমেইলে লগইন থাকলে সব হিসাব আপনার নিজস্ব
          Firebase ক্লাউড অ্যাকাউন্টে স্বয়ংক্রিয়ভাবে সিঙ্ক হয়।
        </p>

        {/* Demo reload only — no clear-all option per user request */}
        {mode === 'settings' && !user && (
          <div className="pt-2 border-t border-[#F0F1F3] flex items-center justify-start">
            <button
              type="button"
              onClick={() => {
                onReloadDemo();
                onClose();
              }}
              className="text-[13px] font-medium text-[#4B5563] hover:text-[#111827] flex items-center gap-1.5 py-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              নমুনা ডাটা লোড করুন
            </button>
          </div>
        )}
      </div>
    </SheetShell>
  );
};

/* ── Confirmation Modal ───────────────────────────────────── */
interface ConfirmSheetProps {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmSheet: React.FC<ConfirmSheetProps> = ({
  title,
  description,
  confirmLabel,
  onConfirm,
  onClose,
}) => (
  <SheetShell title={title} onClose={onClose}>
    <p className="text-[15px] text-[#374151] leading-relaxed mb-5">{description}</p>
    <div className="flex gap-2.5">
      <button
        type="button"
        onClick={onClose}
        className="flex-1 h-11 rounded-full bg-[#F2F3F5] text-[#111827] text-[15px] font-semibold"
      >
        বাতিল
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          onClose();
        }}
        className="flex-1 h-11 rounded-full bg-[#B4151D] hover:bg-[#941118] text-white text-[15px] font-semibold"
      >
        {confirmLabel}
      </button>
    </div>
  </SheetShell>
);

/* ── Photo Lightbox ───────────────────────────────────────── */
export const PhotoLightbox: React.FC<{ url: string; onClose: () => void }> = ({
  url,
  onClose,
}) => (
  <div
    className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
    onClick={onClose}
  >
    <button
      onClick={onClose}
      className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
      aria-label="ছবি বন্ধ করুন"
    >
      <X className="w-6 h-6" />
    </button>
    <img
      src={url}
      alt="রশিদের ছবি"
      className="max-w-full max-h-[88vh] rounded-xl object-contain"
      onClick={(e) => e.stopPropagation()}
    />
  </div>
);
