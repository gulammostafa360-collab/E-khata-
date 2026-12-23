import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Calendar,
  FilePenLine,
  FileText,
  ImagePlus,
  MoreVertical,
  Pencil,
  Phone,
  Trash2,
  X,
} from 'lucide-react';
import type { Contact, Transaction } from '../types/ledger';
import {
  formatBnAmount,
  formatBnDateShort,
  formatRelativeBn,
  toDateInputValue,
} from '../utils/bengali';
import {
  appendCalcKey,
  evaluateExpression,
  formatDisplayExpression,
  hasPendingOperator,
} from '../utils/calc';
import { compressImage } from '../data/storage';
import { Avatar } from './Avatar';
import { CalculatorKeypad } from './CalculatorKeypad';

interface TransactionViewProps {
  contact: Contact;
  balance: number;
  lastActivityAt: number;
  txCount: number;
  onBack: () => void;
  onOpenReport: () => void;
  onOpenTagada: () => void;
  onEditContact: () => void;
  onDeleteContact: () => void;
  onAddTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void;
  onToast: (msg: string) => void;
  onViewPhoto: (url: string) => void;
  keypadOpen: boolean;
  onKeypadOpenChange: (open: boolean) => void;
}

export const TransactionView: React.FC<TransactionViewProps> = ({
  contact,
  balance,
  lastActivityAt,
  txCount,
  onBack,
  onOpenReport,
  onOpenTagada,
  onEditContact,
  onDeleteContact,
  onAddTransaction,
  onToast,
  onViewPhoto,
  keypadOpen,
  onKeypadOpenChange,
}) => {
  const [givenExpr, setGivenExpr] = useState('');
  const [receivedExpr, setReceivedExpr] = useState('');
  const [note, setNote] = useState('');
  const [dateMs, setDateMs] = useState<number>(() => Date.now());
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [activeAmountField, setActiveAmountField] = useState<'given' | 'received' | null>(null);
  const [noteFocused, setNoteFocused] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  const dateInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const noteInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Reset form when switching contact
  useEffect(() => {
    setGivenExpr('');
    setReceivedExpr('');
    setNote('');
    setDateMs(Date.now());
    setPhoto(undefined);
    setActiveAmountField(null);
    setNoteFocused(false);
    setMenuOpen(false);
    onKeypadOpenChange(false);
  }, [contact.id, onKeypadOpenChange]);

  // Close custom keypad when parent clears keypadOpen (e.g. via Android Back button)
  useEffect(() => {
    if (!keypadOpen && activeAmountField !== null) {
      setActiveAmountField(null);
    }
  }, [keypadOpen, activeAmountField]);

  // Track phone native keyboard height via visualViewport so Confirm button always stays right above it
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;

    const updateInset = () => {
      // Only offset when layout viewport hasn't already shrunk to match visual viewport
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setKeyboardOffset(inset > 80 ? inset : 0);
    };

    updateInset();
    vv.addEventListener('resize', updateInset);
    vv.addEventListener('scroll', updateInset);
    return () => {
      vv.removeEventListener('resize', updateInset);
      vv.removeEventListener('scroll', updateInset);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const givenVal = evaluateExpression(givenExpr);
  const receivedVal = evaluateExpression(receivedExpr);
  const canSubmit = givenVal > 0 || receivedVal > 0;
  const showCustomKeypad = keypadOpen && activeAmountField !== null && !noteFocused;

  const openAmountKeypad = (field: 'given' | 'received') => {
    noteInputRef.current?.blur();
    setNoteFocused(false);
    setActiveAmountField(field);
    onKeypadOpenChange(true);
  };

  const closeAmountKeypad = () => {
    setActiveAmountField(null);
    onKeypadOpenChange(false);
  };

  const handleCalcKey = (key: string) => {
    if (!activeAmountField) return;
    if (activeAmountField === 'given') {
      setGivenExpr((prev) => appendCalcKey(prev, key));
    } else {
      setReceivedExpr((prev) => appendCalcKey(prev, key));
    }
  };

  // Allow physical keyboard typing on desktop when an amount field is active
  useEffect(() => {
    if (!showCustomKeypad || !activeAmountField) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleCalcKey(e.key);
      } else if (e.key === '+' || e.key === '-' || e.key === '.' || e.key === '%') {
        e.preventDefault();
        handleCalcKey(e.key);
      } else if (e.key === '*' || e.key.toLowerCase() === 'x') {
        e.preventDefault();
        handleCalcKey('X');
      } else if (e.key === '/') {
        e.preventDefault();
        handleCalcKey('÷');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleCalcKey('BACK');
      } else if (e.key === '=') {
        e.preventDefault();
        handleCalcKey('=');
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeAmountKeypad();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) return;
    const [y, m, d] = val.split('-').map(Number);
    const now = new Date();
    const updated = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds());
    setDateMs(updated.getTime());
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImage(file);
      setPhoto(dataUrl);
    } catch {
      onToast('ছবি যোগ করা যায়নি');
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canSubmit) return;
    onAddTransaction({
      contactId: contact.id,
      given: givenVal,
      received: receivedVal,
      note: note.trim(),
      date: dateMs,
      photo,
    });
    setGivenExpr('');
    setReceivedExpr('');
    setNote('');
    setDateMs(Date.now());
    setPhoto(undefined);
    setActiveAmountField(null);
    setNoteFocused(false);
    noteInputRef.current?.blur();
    onKeypadOpenChange(false);
    onToast('লেনদেন সংরক্ষিত হয়েছে');
  };

  const balanceLabel = balance > 0 ? 'পাবো' : balance < 0 ? 'দেবো' : 'পরিশোধ';
  const balanceColor =
    balance > 0 ? 'text-[#B4151D]' : balance < 0 ? 'text-[#1D6F42]' : 'text-[#4B5563]';

  const givenFocused = activeAmountField === 'given' && showCustomKeypad;
  const receivedFocused = activeAmountField === 'received' && showCustomKeypad;
  const showGivenLabel = givenFocused || Boolean(givenExpr);
  const showReceivedLabel = receivedFocused || Boolean(receivedExpr);

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Top Bar — EXACT TallyKhata Screenshot */}
      <header className="flex items-center gap-2.5 px-3 h-14 bg-white border-b border-[#F0F1F3] shrink-0 pt-safe">
        <button
          onClick={onBack}
          className="lg:hidden w-10 h-10 rounded-full flex items-center justify-center text-[#111827] hover:bg-[#F2F3F5] transition-colors shrink-0"
          aria-label="পেছনে যান"
        >
          <ArrowLeft className="w-[22px] h-[22px]" strokeWidth={2} />
        </button>

        <div className="lg:pl-2">
          <Avatar name={contact.name} variant="solid" size="sm" />
        </div>

        <h1 className="flex-1 min-w-0 text-[18px] font-semibold text-[#111827] truncate">
          {contact.name}
        </h1>

        <div className="relative shrink-0" ref={menuRef}>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="w-10 h-10 rounded-full flex items-center justify-center text-[#111827] hover:bg-[#F2F3F5] transition-colors"
            aria-label="আরও অপশন"
          >
            <MoreVertical className="w-5 h-5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-11 w-48 rounded-xl bg-white border border-[#E5E7EB] shadow-[0_10px_28px_rgba(17,24,39,0.12)] py-1.5 z-40">
              {contact.phone && (
                <a
                  href={`tel:${contact.phone}`}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3.5 py-2.5 text-[14px] text-[#111827] hover:bg-[#F5F6F8]"
                >
                  <Phone className="w-4 h-4 text-[#1D6F42]" />
                  কল করুন
                </a>
              )}
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onEditContact();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-[14px] text-[#111827] hover:bg-[#F5F6F8] text-left"
              >
                <Pencil className="w-4 h-4 text-[#4B5563]" />
                তথ্য পরিবর্তন করুন
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onOpenReport();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-[14px] text-[#111827] hover:bg-[#F5F6F8] text-left"
              >
                <FileText className="w-4 h-4 text-[#0E5A95]" />
                বিস্তারিত রিপোর্ট
              </button>
              <div className="my-1 border-t border-[#F0F1F3]" />
              <button
                onClick={() => {
                  setMenuOpen(false);
                  onDeleteContact();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-[14px] text-[#B4151D] hover:bg-[#FDF1F1] text-left"
              >
                <Trash2 className="w-4 h-4" />
                হিসাব মুছে ফেলুন
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Balance & Tagada / Report Action Row */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#ECEEF0] bg-white shrink-0">
        <div className="min-w-0">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <span className="text-[14.5px] font-medium text-[#1F2937]">{balanceLabel}</span>
            <span className={`text-[16px] font-bold tabular-nums ${balanceColor}`}>
              ৳ {formatBnAmount(balance)}
            </span>
          </div>
          <div className="text-[12.5px] text-[#6B7280] mt-0.5">
            {txCount > 0 ? `(${formatRelativeBn(lastActivityAt, true)})` : '(কোনো লেনদেন নেই)'}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenTagada}
            className="h-9 px-3 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F5F6F8] active:scale-[0.98] flex items-center gap-1.5 text-[13.5px] font-medium text-[#1F2937] transition-all whitespace-nowrap"
          >
            <Bell className="w-[15px] h-[15px] text-[#374151]" strokeWidth={1.9} />
            তাগাদা
          </button>
          <button
            type="button"
            onClick={onOpenReport}
            className="h-9 px-3 rounded-full border border-[#E5E7EB] bg-white hover:bg-[#F5F6F8] active:scale-[0.98] flex items-center gap-1.5 text-[13.5px] font-medium text-[#1F2937] transition-all whitespace-nowrap"
          >
            <FileText className="w-[15px] h-[15px] text-[#374151]" strokeWidth={1.9} />
            রিপোর্ট
          </button>
        </div>
      </div>

      {/* Main Form Container */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 flex flex-col min-h-0 overflow-hidden"
        style={keyboardOffset > 0 ? { paddingBottom: `${keyboardOffset}px` } : undefined}
      >
        {/* Scrollable Entry Area — tapping empty space hides custom keypad */}
        <div
          className="flex-1 overflow-y-auto tally-scroll px-4 pt-5 pb-4 space-y-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && showCustomKeypad) {
              closeAmountKeypad();
            }
          }}
        >
          {/* Dual Amount Inputs — open custom Calculator Keypad instead of native phone keyboard */}
          <div className="grid grid-cols-2 gap-3">
            {/* দিলাম/বেচা */}
            <div className="relative">
              {showGivenLabel && (
                <span
                  className={`absolute -top-2.5 left-3 px-1 bg-white text-[12px] font-medium leading-none z-10 ${
                    givenFocused ? 'text-[#B4151D]' : 'text-[#6B7280]'
                  }`}
                >
                  দিলাম/বেচা
                </span>
              )}
              <button
                type="button"
                onClick={() => openAmountKeypad('given')}
                className={`w-full flex items-center h-[54px] px-3.5 rounded-xl border transition-colors bg-white text-left ${
                  givenFocused
                    ? 'border-[1.8px] border-[#B4151D]'
                    : 'border border-[#9CA3AF]'
                }`}
                aria-label="দিলাম বা বেচা টাকা লিখুন"
              >
                <span className="text-[18px] font-semibold text-[#111827] mr-2 select-none shrink-0">
                  ৳
                </span>
                <span className="flex-1 min-w-0 truncate tabular-nums text-[17px]">
                  {givenExpr ? (
                    <span className="font-medium text-[#111827]">
                      {formatDisplayExpression(givenExpr)}
                      {givenFocused && (
                        <span className="inline-block w-[1.5px] h-5 bg-[#B4151D] ml-0.5 align-middle animate-pulse" />
                      )}
                    </span>
                  ) : (
                    <span className="text-[#9CA3AF] font-normal flex items-center">
                      {givenFocused ? (
                        <span className="inline-block w-[1.5px] h-5 bg-[#B4151D] animate-pulse" />
                      ) : (
                        'দিলাম/বেচা'
                      )}
                    </span>
                  )}
                </span>
              </button>
              {hasPendingOperator(givenExpr) && givenVal > 0 && (
                <div className="text-[11.5px] text-[#B4151D] font-medium mt-1 pl-1 tabular-nums">
                  = ৳ {formatBnAmount(givenVal)}
                </div>
              )}
            </div>

            {/* পেলাম */}
            <div className="relative">
              {showReceivedLabel && (
                <span
                  className={`absolute -top-2.5 left-3 px-1 bg-white text-[12px] font-medium leading-none z-10 ${
                    receivedFocused ? 'text-[#1D6F42]' : 'text-[#6B7280]'
                  }`}
                >
                  পেলাম
                </span>
              )}
              <button
                type="button"
                onClick={() => openAmountKeypad('received')}
                className={`w-full flex items-center h-[54px] px-3.5 rounded-xl border transition-colors bg-white text-left ${
                  receivedFocused
                    ? 'border-[1.8px] border-[#1D6F42]'
                    : 'border border-[#9CA3AF]'
                }`}
                aria-label="পেলাম টাকা লিখুন"
              >
                <span className="text-[18px] font-semibold text-[#111827] mr-2 select-none shrink-0">
                  ৳
                </span>
                <span className="flex-1 min-w-0 truncate tabular-nums text-[17px]">
                  {receivedExpr ? (
                    <span className="font-medium text-[#111827]">
                      {formatDisplayExpression(receivedExpr)}
                      {receivedFocused && (
                        <span className="inline-block w-[1.5px] h-5 bg-[#1D6F42] ml-0.5 align-middle animate-pulse" />
                      )}
                    </span>
                  ) : (
                    <span className="text-[#9CA3AF] font-normal flex items-center">
                      {receivedFocused ? (
                        <span className="inline-block w-[1.5px] h-5 bg-[#1D6F42] animate-pulse" />
                      ) : (
                        'পেলাম'
                      )}
                    </span>
                  )}
                </span>
              </button>
              {hasPendingOperator(receivedExpr) && receivedVal > 0 && (
                <div className="text-[11.5px] text-[#1D6F42] font-medium mt-1 pl-1 tabular-nums">
                  = ৳ {formatBnAmount(receivedVal)}
                </div>
              )}
            </div>
          </div>

          {/* Note Input — ALWAYS closes custom calculator keypad and opens phone native keyboard */}
          <div
            className={`flex items-center h-[52px] px-3.5 rounded-xl border transition-colors bg-white ${
              noteFocused
                ? 'border-[1.6px] border-[#374151]'
                : 'border border-[#9CA3AF]'
            }`}
          >
            <FilePenLine
              className="w-[18px] h-[18px] text-[#1F2937] mr-2.5 shrink-0"
              strokeWidth={1.8}
            />
            <input
              ref={noteInputRef}
              type="text"
              value={note}
              onFocus={() => {
                setNoteFocused(true);
                closeAmountKeypad();
              }}
              onBlur={() => setNoteFocused(false)}
              onChange={(e) => setNote(e.target.value)}
              placeholder="বিবরণ"
              aria-label="লেনদেনের বিবরণ"
              className="w-full bg-transparent text-[16px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
            />
          </div>

          {/* Date & Photo Chips */}
          <div className="flex items-center justify-between pt-0.5">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  closeAmountKeypad();
                  dateInputRef.current?.showPicker?.() ?? dateInputRef.current?.click();
                }}
                className="h-9 px-3.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[13.5px] font-medium text-[#374151] flex items-center gap-2 transition-colors"
              >
                <Calendar className="w-4 h-4 text-[#4B5563]" strokeWidth={1.9} />
                <span>{formatBnDateShort(dateMs)}</span>
              </button>
              <input
                ref={dateInputRef}
                type="date"
                value={toDateInputValue(dateMs)}
                onChange={handleDateChange}
                className="sr-only"
                tabIndex={-1}
                aria-label="তারিখ নির্বাচন করুন"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={() => {
                  closeAmountKeypad();
                  photoInputRef.current?.click();
                }}
                className="h-9 px-3.5 rounded-full bg-[#F2F3F5] hover:bg-[#E5E7EB] text-[13.5px] font-medium text-[#374151] flex items-center gap-2 transition-colors"
              >
                <ImagePlus className="w-4 h-4 text-[#4B5563]" strokeWidth={1.9} />
                <span>ছবি</span>
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
                aria-label="রশিদের ছবি যোগ করুন"
              />
            </div>
          </div>

          {/* Attached Photo Preview */}
          {photo && (
            <div className="pt-2 flex items-start gap-3">
              <div className="relative inline-block">
                <button
                  type="button"
                  onClick={() => onViewPhoto(photo)}
                  className="block rounded-xl overflow-hidden border border-[#E5E7EB]"
                >
                  <img
                    src={photo}
                    alt="সংযুক্ত ছবি"
                    className="w-20 h-20 object-cover"
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setPhoto(undefined)}
                  className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#111827] text-white flex items-center justify-center shadow"
                  aria-label="ছবি সরান"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="text-[12px] text-[#6B7280] pt-1">
                ছবিটি আপনার ফোনেই সংরক্ষিত থাকবে।
              </span>
            </div>
          )}

          {/* Subtle Live Balance Preview */}
          {canSubmit && (
            <div className="pt-2.5 border-t border-[#F0F1F3] flex items-center justify-between text-[13.5px] text-[#4B5563]">
              <span>নতুন ব্যালেন্স হবে</span>
              <span
                className={`font-semibold tabular-nums ${
                  balance + givenVal - receivedVal > 0
                    ? 'text-[#B4151D]'
                    : balance + givenVal - receivedVal < 0
                    ? 'text-[#1D6F42]'
                    : 'text-[#374151]'
                }`}
              >
                {balance + givenVal - receivedVal > 0
                  ? `পাবো ৳ ${formatBnAmount(balance + givenVal - receivedVal)}`
                  : balance + givenVal - receivedVal < 0
                  ? `দেবো ৳ ${formatBnAmount(balance + givenVal - receivedVal)}`
                  : 'পরিশোধ ৳ ০'}
              </span>
            </div>
          )}
        </div>

        {/* Confirm Button ALWAYS docked directly above active keyboard (or screen bottom when closed) */}
        <div
          className={`px-4 pt-3 bg-white shrink-0 transition-all duration-150 ${
            showCustomKeypad || keyboardOffset > 0 || noteFocused ? 'pb-3.5' : 'pb-5 pb-safe'
          }`}
        >
          <button
            type="submit"
            disabled={!canSubmit}
            onMouseDown={(e) => {
              // Prevent blurring native keyboard prematurely before click fires
              e.preventDefault();
            }}
            className={`w-full h-12 rounded-full text-[17px] font-semibold transition-all ${
              canSubmit
                ? 'bg-[#B4151D] hover:bg-[#941118] text-white active:scale-[0.99] shadow-[0_4px_12px_rgba(180,21,29,0.22)]'
                : 'bg-[#F0D5D7] text-white cursor-not-allowed'
            }`}
          >
            নিশ্চিত
          </button>
        </div>

        {/* Built-in TallyKhata Calculator Keypad (matches screenshot exactly!) */}
        {showCustomKeypad && <CalculatorKeypad onKey={handleCalcKey} />}
      </form>
    </div>
  );
};
