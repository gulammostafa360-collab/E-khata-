import React, { useMemo } from 'react';
import { ArrowLeft, BellRing, Download } from 'lucide-react';
import type { Contact, Transaction } from '../types/ledger';
import { formatBnAmount, formatBnDate, formatBnTime } from '../utils/bengali';
import { Avatar } from './Avatar';

interface ReportViewProps {
  contact: Contact;
  transactions: Transaction[];
  onBack: () => void;
  onDownloadReport: () => void;
  onOpenTagada: () => void;
  onToggleShare: (enabled: boolean) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onViewPhoto: (url: string) => void;
}

export const ReportView: React.FC<ReportViewProps> = ({
  contact,
  transactions,
  onBack,
  onDownloadReport,
  onOpenTagada,
  onToggleShare,
  onSelectTransaction,
  onViewPhoto,
}) => {
  // Compute running balance chronologically, then display newest-first (exact Screenshot 1 order)
  const { rowsDesc, totalGiven, totalReceived, netBalance } = useMemo(() => {
    const chrono = [...transactions].sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
    let running = 0;
    let givenSum = 0;
    let receivedSum = 0;
    const withBalance = chrono.map((tx) => {
      givenSum += tx.given;
      receivedSum += tx.received;
      running += tx.given - tx.received;
      return { tx, runningBalance: running };
    });
    return {
      rowsDesc: withBalance.reverse(),
      totalGiven: givenSum,
      totalReceived: receivedSum,
      netBalance: running,
    };
  }, [transactions]);

  const subtitleLabel = netBalance > 0 ? 'পাবো' : netBalance < 0 ? 'দেবো' : 'পরিশোধ';
  const subtitleColor =
    netBalance > 0 ? 'text-[#B4151D]' : netBalance < 0 ? 'text-[#1D6F42]' : 'text-[#6B7280]';

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Top Bar — EXACT TallyKhata Screenshot 1 */}
      <header className="flex items-center gap-2.5 px-3 h-16 bg-white border-b border-[#ECEEF0] shrink-0 pt-safe">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full flex items-center justify-center text-[#111827] hover:bg-[#F2F3F5] transition-colors shrink-0"
          aria-label="পেছনে যান"
        >
          <ArrowLeft className="w-[22px] h-[22px]" strokeWidth={2} />
        </button>

        <Avatar name={contact.name} variant="solid" size="md" />

        <div className="flex-1 min-w-0">
          <h1 className="text-[18px] font-bold text-[#111827] leading-tight truncate">
            {contact.name}
          </h1>
          <div className="text-[14px] leading-tight mt-0.5 flex items-center gap-1">
            <span className="text-[#4B5563]">{subtitleLabel}</span>
            {netBalance !== 0 && (
              <span className={`font-semibold tabular-nums ${subtitleColor}`}>
                {formatBnAmount(netBalance)}
              </span>
            )}
          </div>
        </div>

        <button
          onClick={onDownloadReport}
          className="flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl hover:bg-[#F2F3F5] transition-colors shrink-0"
          aria-label="রিপোর্ট ডাউনলোড করুন"
        >
          <Download className="w-[19px] h-[19px] text-[#111827]" strokeWidth={1.9} />
          <span className="text-[12px] font-medium text-[#4B5563] mt-0.5 leading-none">
            ডাউনলোড
          </span>
        </button>
      </header>

      {/* Big Tagada Message Card — EXACT Screenshot 1 */}
      <div className="px-4 pt-3.5 pb-2 bg-white shrink-0">
        <button
          onClick={onOpenTagada}
          className="w-full h-12 px-4 rounded-xl bg-[#F3F4F6] hover:bg-[#E9EBEF] active:scale-[0.99] flex items-center gap-2.5 transition-all text-left"
        >
          <BellRing className="w-[19px] h-[19px] text-[#B4151D] shrink-0" strokeWidth={1.9} />
          <span className="text-[15.5px] font-medium text-[#B4151D]">
            তাগাদা মেসেজ পাঠাই
          </span>
        </button>
      </div>

      {/* Share Report Toggle Row — EXACT Screenshot 1 */}
      <div className="flex items-center justify-between px-4 py-3.5 bg-white shrink-0">
        <span className="text-[15.5px] font-medium text-[#1F2937]">রিপোর্ট শেয়ার</span>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(contact.shareEnabled)}
          onClick={() => onToggleShare(!contact.shareEnabled)}
          className={`relative w-12 h-6 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4151D] ${
            contact.shareEnabled ? 'bg-[#C97B7F]' : 'bg-[#D1D5DB]'
          }`}
          aria-label="রিপোর্ট শেয়ার চালু বা বন্ধ করুন"
        >
          <span
            className={`absolute top-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full shadow-sm transition-all duration-200 ${
              contact.shareEnabled
                ? 'right-0 bg-[#9E141B]'
                : 'left-0 bg-white border border-[#D1D5DB]'
            }`}
          />
        </button>
      </div>

      {/* Table Header — EXACT 3-column TallyKhata Screenshot 1 */}
      <div className="grid grid-cols-[1.5fr_1fr_1fr] bg-[#F3F4F6] px-4 py-2.5 text-[13.5px] font-medium text-[#4B5563] shrink-0">
        <div>লেনদেনের বিবরণ</div>
        <div className="text-right pr-2">দিলাম</div>
        <div className="text-right">পেলাম</div>
      </div>

      {/* Scrollable Ledger Table Rows */}
      <div className="flex-1 overflow-y-auto tally-scroll bg-white">
        {rowsDesc.length === 0 ? (
          <div className="py-16 px-6 text-center text-[15px] text-[#6B7280]">
            এখনো কোনো লেনদেন যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {rowsDesc.map(({ tx, runningBalance }) => {
              const chipLabel =
                runningBalance > 0
                  ? `পাবো ${formatBnAmount(runningBalance)}`
                  : runningBalance < 0
                  ? `দেবো ${formatBnAmount(runningBalance)}`
                  : 'পরিশোধ';
              const chipTextColor =
                runningBalance > 0
                  ? 'text-[#B4151D]'
                  : runningBalance < 0
                  ? 'text-[#1D6F42]'
                  : 'text-[#4B5563]';

              return (
                <div
                  key={tx.id}
                  onClick={() => onSelectTransaction(tx)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectTransaction(tx);
                    }
                  }}
                  className="grid grid-cols-[1.5fr_1fr_1fr] items-stretch cursor-pointer hover:bg-[#F9FAFB]/60 active:bg-[#F3F4F6]/60 transition-colors"
                >
                  {/* Left: Date, Time, Note, Photo, Running Balance Pill */}
                  <div className="px-4 py-4 flex flex-col justify-between min-w-0">
                    <div>
                      <div className="text-[15.5px] font-semibold text-[#111827] leading-snug">
                        {formatBnDate(tx.date)}
                      </div>
                      <div className="text-[12.5px] text-[#4B5563] mt-0.5 tabular-nums">
                        {formatBnTime(tx.date)}
                      </div>
                      {tx.note && (
                        <div className="text-[13px] text-[#374151] mt-1 break-words leading-snug">
                          {tx.note}
                        </div>
                      )}
                      {tx.photo && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewPhoto(tx.photo!);
                          }}
                          className="mt-1.5 rounded-lg overflow-hidden border border-[#E5E7EB] inline-block"
                          aria-label="রশিদের ছবি দেখুন"
                        >
                          <img
                            src={tx.photo}
                            alt="লেনদেনের ছবি"
                            className="w-12 h-12 object-cover"
                          />
                        </button>
                      )}
                    </div>

                    <div className="mt-3">
                      <span
                        className={`inline-block rounded-full bg-[#F2F3F5] px-3 py-1 text-[12.5px] font-medium tabular-nums ${chipTextColor}`}
                      >
                        {chipLabel}
                      </span>
                    </div>
                  </div>

                  {/* Middle: দিলাম — Permanent Blush Pink Column (#FDF1F1) matching Screenshot 1 */}
                  <div className="bg-[#FDF1F1] px-2 pr-4 py-4 flex items-center justify-end">
                    {tx.given > 0 && (
                      <span className="text-[15.5px] font-medium text-[#B4151D] tabular-nums">
                        {formatBnAmount(tx.given)}
                      </span>
                    )}
                  </div>

                  {/* Right: পেলাম — Crisp White Column matching Screenshot 1 */}
                  <div className="bg-white px-2 pr-4 py-4 flex items-center justify-end">
                    {tx.received > 0 && (
                      <span className="text-[15.5px] font-medium text-[#1D6F42] tabular-nums">
                        {formatBnAmount(tx.received)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sticky Footer Row — EXACT TallyKhata Screenshot 1 */}
      <footer className="grid grid-cols-[1.5fr_1fr_1fr] items-stretch border-t border-[#E5E7EB] bg-white shrink-0 pb-safe">
        <div className="px-4 py-3.5 text-[15.5px] font-semibold text-[#1F2937] flex items-center">
          মোট
        </div>
        <div className="bg-[#FDF1F1] px-2 pr-4 py-3.5 flex items-center justify-end text-[15.5px] font-semibold text-[#B4151D] tabular-nums">
          {formatBnAmount(totalGiven)}
        </div>
        <div className="bg-white px-2 pr-4 py-3.5 flex items-center justify-end text-[15.5px] font-semibold text-[#111827] tabular-nums">
          {formatBnAmount(totalReceived)}
        </div>
      </footer>
    </div>
  );
};
