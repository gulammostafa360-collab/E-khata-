import type { Contact, ContactSummary, LedgerState, Transaction } from '../types/ledger';
import { formatBnAmount, formatBnDate, formatBnTime } from './bengali';

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: string | number): string {
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportSummaryCSV(shopName: string, summaries: ContactSummary[]): void {
  const header = ['নাম', 'ধরন', 'মোবাইল', 'মোট দিলাম', 'মোট পেলাম', 'ব্যালেন্স', 'অবস্থা'];
  const rows = summaries.map((s) => [
    s.contact.name,
    s.contact.type === 'customer' ? 'কাস্টমার' : 'সাপ্লায়ার',
    s.contact.phone || '',
    s.totalGiven,
    s.totalReceived,
    Math.abs(s.balance),
    s.balance > 0 ? 'পাবো' : s.balance < 0 ? 'দেবো' : 'পরিশোধ',
  ]);
  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadBlob(csv, `${shopName.replace(/\s+/g, '_')}_summary_${dateTag}.csv`, 'text/csv;charset=utf-8;');
}

export function exportPartyReportCSV(
  shopName: string,
  contact: Contact,
  transactions: Transaction[]
): void {
  // Sort chronologically to compute running balance
  const chrono = [...transactions].sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
  let running = 0;
  const rows = chrono.map((tx) => {
    running += tx.given - tx.received;
    const status = running > 0 ? `পাবো ${running}` : running < 0 ? `দেবো ${Math.abs(running)}` : 'পরিশোধ';
    return [
      formatBnDate(tx.date),
      formatBnTime(tx.date),
      tx.note || '',
      tx.given || '',
      tx.received || '',
      status,
    ];
  });
  const totalGiven = chrono.reduce((sum, t) => sum + t.given, 0);
  const totalReceived = chrono.reduce((sum, t) => sum + t.received, 0);
  const header = ['তারিখ', 'সময়', 'বিবরণ', 'দিলাম', 'পেলাম', 'ব্যালেন্স'];
  const footer = ['মোট', '', '', totalGiven, totalReceived, running > 0 ? `পাবো ${running}` : running < 0 ? `দেবো ${Math.abs(running)}` : 'পরিশোধ'];
  const meta = [`দোকান: ${shopName}`, `নাম: ${contact.name}`, `মোবাইল: ${contact.phone || '-'}`];
  const csv =
    '\uFEFF' +
    meta.map(escapeCsvCell).join(',') +
    '\n\n' +
    [header, ...rows, footer].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadBlob(csv, `${contact.name.replace(/\s+/g, '_')}_report_${dateTag}.csv`, 'text/csv;charset=utf-8;');
}

export function exportBackupJSON(state: LedgerState): void {
  const payload = {
    app: 'tally-khata-offline',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...state,
  };
  const json = JSON.stringify(payload, null, 2);
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadBlob(json, `tally-khata-backup-${dateTag}.json`, 'application/json;charset=utf-8;');
}

export function buildTagadaMessage(shopName: string, contactName: string, balance: number): string {
  const amt = formatBnAmount(Math.abs(balance));
  if (balance > 0) {
    return `আসসালামু আলাইকুম ${contactName}, ${shopName}-এ আপনার বাকি টাকার পরিমাণ ৳ ${amt}। অনুগ্রহ করে সুবিধামতো পরিশোধ করুন। ধন্যবাদ।`;
  }
  if (balance < 0) {
    return `আসসালামু আলাইকুম ${contactName}, ${shopName}-এ আপনার পাওনা টাকার পরিমাণ ৳ ${amt}। ধন্যবাদ।`;
  }
  return `আসসালামু আলাইকুম ${contactName}, ${shopName}-এ আপনার হিসাব বর্তমানে পরিশোধ রয়েছে। ধন্যবাদ।`;
}

export function buildShareReportText(
  shopName: string,
  contact: Contact,
  transactions: Transaction[]
): string {
  const chrono = [...transactions].sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
  const totalGiven = chrono.reduce((sum, t) => sum + t.given, 0);
  const totalReceived = chrono.reduce((sum, t) => sum + t.received, 0);
  const balance = totalGiven - totalReceived;
  const statusLine =
    balance > 0
      ? `বাকি (পাবো): ৳ ${formatBnAmount(balance)}`
      : balance < 0
      ? `জমা (দেবো): ৳ ${formatBnAmount(Math.abs(balance))}`
      : 'হিসাব পরিশোধ';
  const lines = [
    `${shopName} — লেনদেন রিপোর্ট`,
    `নাম: ${contact.name}`,
    statusLine,
    `মোট দিলাম: ৳ ${formatBnAmount(totalGiven)}`,
    `মোট পেলাম: ৳ ${formatBnAmount(totalReceived)}`,
    `──────────`,
  ];
  const recent = chrono.slice(-10).reverse();
  for (const tx of recent) {
    const dt = formatBnDate(tx.date);
    const kind = tx.given > 0 && tx.received > 0
      ? `দিলাম ৳${formatBnAmount(tx.given)}, পেলাম ৳${formatBnAmount(tx.received)}`
      : tx.given > 0
      ? `দিলাম ৳${formatBnAmount(tx.given)}`
      : `পেলাম ৳${formatBnAmount(tx.received)}`;
    lines.push(`${dt}: ${kind}${tx.note ? ` (${tx.note})` : ''}`);
  }
  return lines.join('\n');
}
