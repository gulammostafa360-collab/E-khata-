const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const EN_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export function toBnDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

export function toEnDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => EN_MAP[ch] ?? ch);
}

/**
 * Parse numeric input accepting both Bengali and English digits and commas.
 */
export function parseAmountInput(raw: string): number {
  const normalized = toEnDigits(raw).replace(/[^\d.]/g, '');
  if (!normalized) return 0;
  const parts = normalized.split('.');
  const clean = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : normalized;
  const num = parseFloat(clean);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100) / 100;
}

/**
 * Format numbers in South Asian (Bangladeshi) comma style with Bengali digits:
 * e.g. 178793 -> ১,৭৮,৭৯৩ | 49000 -> ৪৯,০০০
 */
export function formatBnAmount(amount: number): string {
  const abs = Math.abs(amount);
  const rounded = Math.round(abs * 100) / 100;
  const [intPart, decPart] = rounded.toString().split('.');
  let formattedInt = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    formattedInt = `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}`;
  }
  const combined = decPart && decPart !== '0' ? `${formattedInt}.${decPart}` : formattedInt;
  return toBnDigits(combined);
}

/**
 * e.g. "২৩ নভেম্বর, ২০২৬"
 */
export function formatBnDate(timestamp: number): string {
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = BN_MONTHS[d.getMonth()];
  const year = d.getFullYear();
  return `${toBnDigits(day)} ${month}, ${toBnDigits(year)}`;
}

/**
 * e.g. "২১ ডিসেম্বর"
 */
export function formatBnDateShort(timestamp: number): string {
  const d = new Date(timestamp);
  const day = d.getDate();
  const month = BN_MONTHS[d.getMonth()];
  return `${toBnDigits(day)} ${month}`;
}

/**
 * e.g. "১১:০৪ AM"
 */
export function formatBnTime(timestamp: number): string {
  const d = new Date(timestamp);
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  const hStr = String(hours).padStart(2, '0');
  return `${toBnDigits(hStr)}:${toBnDigits(minutes)} ${period}`;
}

/**
 * Relative time matching TallyKhata Home screen ("২ ঘণ্টা", "৮ দিন", "১০ দিন").
 */
export function formatRelativeBn(timestamp: number, withSuffix = false): string {
  if (!timestamp) return 'কোনো লেনদেন নেই';
  const diffMs = Math.max(0, Date.now() - timestamp);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'এইমাত্র';
  if (mins < 60) return `${toBnDigits(mins)} মিনিট${withSuffix ? ' আগে' : ''}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${toBnDigits(hours)} ঘণ্টা${withSuffix ? ' আগে' : ''}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${toBnDigits(days)} দিন${withSuffix ? ' আগে' : ''}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${toBnDigits(months)} মাস${withSuffix ? ' আগে' : ''}`;
  const years = Math.floor(months / 12);
  return `${toBnDigits(years)} বছর${withSuffix ? ' আগে' : ''}`;
}

/**
 * Convert timestamp to YYYY-MM-DD for native date input.
 */
export function toDateInputValue(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Extract 2-character initials matching TallyKhata:
 * "Baba" -> "BA", "Saddam" -> "SA", "চিকিৎসা বাবদ" -> "চব", "শাহীন" -> "শা", "আরমান" -> "আর"
 */
export function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return '?';
  const isLatin = /^[A-Za-z0-9\s.'-]+$/.test(clean);
  if (isLatin) {
    return clean.replace(/\s+/g, '').slice(0, 2).toUpperCase();
  }
  const words = clean.split(/\s+/).filter(Boolean);
  // Use Intl.Segmenter when available to keep Bengali grapheme clusters intact
  const segment = (str: string): string[] => {
    const Seg = (Intl as unknown as { Segmenter?: new (lang: string, opts: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
    if (Seg) {
      return Array.from(new Seg('bn', { granularity: 'grapheme' }).segment(str), (s) => s.segment);
    }
    return Array.from(str);
  };
  if (words.length >= 2) {
    const a = segment(words[0])[0] ?? '';
    const b = segment(words[1])[0] ?? '';
    return `${a}${b}`;
  }
  const chars = segment(words[0]);
  return chars.slice(0, 2).join('');
}

const PASTEL_PALETTES = [
  { bg: '#D7F5D8', text: '#1C2E1E' }, // soft mint green (screenshot)
  { bg: '#FCF2C5', text: '#352D0C' }, // soft butter yellow (screenshot)
  { bg: '#E6EEF9', text: '#1B2A42' }, // soft ice blue (screenshot)
  { bg: '#F9DCE0', text: '#3D1C22' }, // soft blush pink (screenshot)
  { bg: '#D8F3DC', text: '#1B3320' }, // soft sage mint (screenshot)
  { bg: '#EAE4F8', text: '#291E40' }, // soft lavender
  { bg: '#FDE8D4', text: '#3C2512' }, // soft peach
];

export function getPastelAvatar(key: string): { bg: string; text: string } {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash) % PASTEL_PALETTES.length;
  return PASTEL_PALETTES[idx];
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
