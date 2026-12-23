import React from 'react';
import {
  ChevronRight,
  Download,
  Search,
  Cloud,
  Settings,
  SlidersHorizontal,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ContactSummary, FilterType, SortType } from '../types/ledger';
import { formatBnAmount, formatRelativeBn, toBnDigits } from '../utils/bengali';
import { Avatar } from './Avatar';

interface HomeViewProps {
  shopName: string;
  summaries: ContactSummary[];
  filteredSummaries: ContactSummary[];
  totalPabo: number;
  totalDebo: number;
  customerCount: number;
  supplierCount: number;
  search: string;
  onSearchChange: (val: string) => void;
  filter: FilterType;
  sort: SortType;
  onFilterQuick: (f: FilterType) => void;
  onOpenFilter: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onOpenAddContact: () => void;
  onSelectContact: (contactId: string) => void;
  selectedContactId: string | null;
  showInstallBtn: boolean;
  onInstallClick: () => void;
  isOnline: boolean;
  user: User | null;
  onGoogleLogin: () => void;
  authBusy: boolean;
}

const FILTER_LABELS: Record<FilterType, string> = {
  all: 'সব',
  customer: 'কাস্টমার',
  supplier: 'সাপ্লায়ার',
  pabo: 'মোট পাবো',
  debo: 'মোট দেবো',
  settled: 'পরিশোধ',
};

export const HomeView: React.FC<HomeViewProps> = ({
  shopName,
  filteredSummaries,
  totalPabo,
  totalDebo,
  customerCount,
  supplierCount,
  search,
  onSearchChange,
  filter,
  sort,
  onFilterQuick,
  onOpenFilter,
  onOpenExport,
  onOpenSettings,
  onOpenAddContact,
  onSelectContact,
  selectedContactId,
  showInstallBtn,
  onInstallClick,
  isOnline,
  user,
  onGoogleLogin,
  authBusy,
}) => {
  const hasActiveFilter = filter !== 'all' || sort !== 'recent';

  return (
    <div className="relative flex flex-col h-full bg-white">
      {/* Compact TallyKhata Top Bar */}
      <header className="flex items-center justify-between px-4 h-13 border-b border-[#ECEEF0] bg-white shrink-0 pt-safe">
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-2 min-w-0 py-1.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4151D] rounded-lg"
          title="দোকানের নাম ও ব্যাকআপ"
        >
          <img
            src="/assets/aistudio/pwa-512x512_5a8a7700.png"
            alt="E-Khata লোগো"
            className="w-7 h-7 rounded-lg object-cover shrink-0"
          />
          <span className="text-[17px] font-bold text-[#111827] truncate tracking-tight">
            {shopName}
          </span>
          {!isOnline && (
            <span className="text-[11px] font-medium text-[#92400E] whitespace-nowrap shrink-0">
              · অফলাইন
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {showInstallBtn && (
            <button
              onClick={onInstallClick}
              className="h-8 px-2.5 rounded-full bg-[#FDF1F1] text-[#B4151D] text-[12px] font-semibold flex items-center gap-1 hover:bg-[#F9DCE0] transition-colors whitespace-nowrap shrink-0"
              aria-label="অ্যাপ ইনস্টল করুন"
            >
              <Smartphone className="w-3.5 h-3.5" />
              ইনস্টল
            </button>
          )}
          {user ? (
            <button
              onClick={onOpenSettings}
              className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F2F3F5] transition-colors overflow-hidden border border-[#E5E7EB]"
              aria-label="জিমেইল অ্যাকাউন্ট ও ব্যাকআপ"
              title={user.email || 'জিমেইল সিঙ্ক চালু'}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'প্রোফাইল'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Cloud className="w-[18px] h-[18px] text-[#1D6F42]" />
              )}
            </button>
          ) : (
            <button
              onClick={onGoogleLogin}
              disabled={authBusy}
              className="h-8 px-2.5 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F5F6F8] text-[#1F2937] text-[12px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              aria-label="জিমেইল দিয়ে লগইন করুন"
            >
              <Cloud className="w-3.5 h-3.5 text-[#B4151D]" />
              {authBusy ? 'অপেক্ষা...' : 'লগইন'}
            </button>
          )}
          <button
            onClick={onOpenSettings}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#374151] hover:bg-[#F2F3F5] transition-colors"
            aria-label="সেটিংস ও ব্যাকআপ"
          >
            <Settings className="w-[19px] h-[19px]" />
          </button>
        </div>
      </header>

      {/* Top Summary Split — EXACT TallyKhata layout from Screenshot 2 */}
      <section className="grid grid-cols-2 items-center pt-5 pb-4 px-4 bg-white shrink-0">
        <button
          onClick={() => onFilterQuick(filter === 'pabo' ? 'all' : 'pabo')}
          className={`flex flex-col items-center justify-center py-2 px-2 border-r border-[#E5E7EB] transition-opacity focus-visible:outline-none ${
            filter === 'debo' ? 'opacity-50' : 'opacity-100'
          }`}
        >
          <span className="text-[28px] sm:text-[31px] leading-[1.15] font-bold text-[#B4151D] tabular-nums tracking-tight">
            {formatBnAmount(totalPabo)}
          </span>
          <span className="mt-1 text-[14px] font-medium text-[#1F2937]">
            মোট পাবো
          </span>
        </button>

        <button
          onClick={() => onFilterQuick(filter === 'debo' ? 'all' : 'debo')}
          className={`flex flex-col items-center justify-center py-2 px-2 transition-opacity focus-visible:outline-none ${
            filter === 'pabo' ? 'opacity-50' : 'opacity-100'
          }`}
        >
          <span className="text-[28px] sm:text-[31px] leading-[1.15] font-bold text-[#1D6F42] tabular-nums tracking-tight">
            {formatBnAmount(totalDebo)}
          </span>
          <span className="mt-1 text-[14px] font-medium text-[#1F2937]">
            মোট দেবো
          </span>
        </button>
      </section>

      {/* Search & Circular Action Icons — EXACT TallyKhata row from Screenshot 2 */}
      <div className="flex items-center gap-2.5 px-4 pb-3.5 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-[19px] h-[19px] text-[#374151] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={2}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="খোঁজ"
            aria-label="কাস্টমার বা সাপ্লায়ার খুঁজুন"
            className="w-full h-11 pl-11 pr-9 rounded-full bg-[#F2F3F5] text-[15px] text-[#111827] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#B4151D]/25 focus:bg-[#ECEEF0] transition-colors"
          />
          {search && (
            <button
              onClick={() => onSearchChange('')}
              className="w-7 h-7 rounded-full flex items-center justify-center text-[#6B7280] hover:text-[#111827] absolute right-2 top-1/2 -translate-y-1/2"
              aria-label="খোঁজ মুছুন"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          onClick={onOpenFilter}
          className={`relative w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-colors ${
            hasActiveFilter
              ? 'bg-[#FDF1F1] text-[#B4151D]'
              : 'bg-[#F2F3F5] text-[#1F2937] hover:bg-[#E5E7EB]'
          }`}
          aria-label="ফিল্টার ও সাজানো"
        >
          <SlidersHorizontal className="w-[19px] h-[19px]" strokeWidth={1.9} />
        </button>

        <button
          onClick={onOpenExport}
          className="w-11 h-11 rounded-full bg-[#F2F3F5] text-[#1F2937] hover:bg-[#E5E7EB] flex items-center justify-center shrink-0 transition-colors"
          aria-label="রিপোর্ট ও ব্যাকআপ ডাউনলোড"
        >
          <Download className="w-[19px] h-[19px]" strokeWidth={1.9} />
        </button>
      </div>

      {/* Customer / Supplier Count Line */}
      <div className="flex items-center justify-between px-4 pb-2.5 text-[14px] text-[#374151] shrink-0">
        <span>
          কাস্টমার {toBnDigits(customerCount)} / সাপ্লায়ার {toBnDigits(supplierCount)}
        </span>
        {filter !== 'all' && (
          <button
            onClick={() => onFilterQuick('all')}
            className="text-[12px] font-medium text-[#B4151D] hover:underline whitespace-nowrap"
          >
            {FILTER_LABELS[filter]} · মুছুন
          </button>
        )}
      </div>

      {/* Scrollable Contact Ledger List */}
      <div className="flex-1 overflow-y-auto tally-scroll pb-24">
        {filteredSummaries.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="w-14 h-14 rounded-full bg-[#F2F3F5] flex items-center justify-center mb-3 text-[#6B7280]">
              <UserPlus className="w-6 h-6" />
            </div>
            <p className="text-[16px] font-medium text-[#1F2937]">
              {search || filter !== 'all'
                ? 'কোনো হিসাব পাওয়া যায়নি'
                : 'এখনো কোনো কাস্টমার বা সাপ্লায়ার নেই'}
            </p>
            <p className="text-[13px] text-[#6B7280] mt-1">
              {search || filter !== 'all'
                ? 'অন্য নাম লিখে খুঁজুন অথবা ফিল্টার পরিবর্তন করুন।'
                : 'নিচের লাল বাটনে ট্যাপ করে প্রথম হিসাব যোগ করুন।'}
            </p>
            {!search && filter === 'all' && (
              <button
                onClick={onOpenAddContact}
                className="mt-4 px-5 py-2.5 rounded-full bg-[#B4151D] text-white text-[14px] font-semibold hover:bg-[#941118] transition-colors"
              >
                নতুন হিসাব যোগ করুন
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[#F0F1F3]">
            {filteredSummaries.map((item, index) => {
              const { contact, balance, lastActivityAt } = item;
              const isSelected = selectedContactId === contact.id;
              return (
                <li key={contact.id}>
                  <button
                    onClick={() => onSelectContact(contact.id)}
                    className={`w-full flex items-center gap-3.5 px-4 py-3.5 text-left transition-colors active:bg-[#F5F6F8] ${
                      isSelected ? 'lg:bg-[#FDF1F1]/70 bg-white' : 'bg-white hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <Avatar name={contact.name} variant="pastel" />

                    <div className="flex-1 min-w-0">
                      <div
                        className={`text-[16px] font-medium leading-[1.3] truncate ${
                          index === 1 ? 'text-[#222827]' : 'text-[#111827]'
                        }`}
                      >
                        {contact.name}
                      </div>
                      <div className="text-[12.5px] text-[#6B7280] mt-0.5 truncate">
                        {item.txCount > 0 ? formatRelativeBn(lastActivityAt) : 'কোনো লেনদেন নেই'}
                        {contact.type === 'supplier' ? ' · সাপ্লায়ার' : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 pl-2">
                      {balance !== 0 ? (
                        <span
                          className={`text-[16px] font-medium tabular-nums ${
                            balance > 0 ? 'text-[#B4151D]' : 'text-[#1D6F42]'
                          }`}
                        >
                          {formatBnAmount(balance)}
                        </span>
                      ) : (
                        <span className="text-[13px] text-[#9CA3AF]">পরিশোধ</span>
                      )}
                      <ChevronRight className="w-[18px] h-[18px] text-[#111827]" strokeWidth={1.8} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Crimson Floating Action Button — EXACT TallyKhata FAB from Screenshot 2 */}
      <button
        onClick={onOpenAddContact}
        className="absolute bottom-6 right-5 w-14 h-14 rounded-full bg-[#B4151D] hover:bg-[#941118] active:scale-95 text-white shadow-[0_6px_18px_rgba(180,21,29,0.34)] flex items-center justify-center transition-all z-20"
        aria-label="নতুন কাস্টমার বা সাপ্লায়ার যোগ করুন"
      >
        <UserPlus className="w-[23px] h-[23px]" strokeWidth={2} />
      </button>
    </div>
  );
};
