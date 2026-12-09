/**
 * Pure helper logic for the Smart Tools section (no browser APIs needed),
 * so it can be unit tested.
 */

export interface ExamAgeRule {
  id: string;
  label: string;
  min: number;
  max: number;
  note: string;
}

/**
 * Typical age limits only. Limits change by post and by year,
 * so the screen always tells the user to confirm with the official notification.
 */
export const EXAM_AGE_RULES: ExamAgeRule[] = [
  { id: 'bsf-ro-rm', label: 'BSF Head Constable (RO/RM)', min: 18, max: 25, note: 'Typical limit. Check the latest BSF notification.' },
  { id: 'ssc-cgl', label: 'SSC CGL', min: 18, max: 32, note: 'Limit differs by post (27, 30 or 32). Check the notification for your post.' },
  { id: 'ibps-po', label: 'IBPS PO', min: 20, max: 30, note: 'Typical limit. Check the latest CRP notification.' },
  { id: 'ibps-clerk', label: 'IBPS Clerk', min: 20, max: 28, note: 'Typical limit. Check the latest CRP notification.' },
  { id: 'sbi-po', label: 'SBI PO', min: 21, max: 30, note: 'Typical limit. Check the latest SBI notification.' },
  { id: 'sbi-clerk', label: 'SBI Clerk (JA)', min: 20, max: 28, note: 'Typical limit. Check the latest SBI notification.' },
  { id: 'custom', label: 'Other exam (enter limits)', min: 18, max: 30, note: 'Enter the limits from your exam notification.' },
];

export type AgeCategory = 'general' | 'obc' | 'sc_st';

export const CATEGORY_LABELS: Record<AgeCategory, string> = {
  general: 'General / EWS',
  obc: 'OBC (non-creamy layer)',
  sc_st: 'SC / ST',
};

export const CATEGORY_RELAXATION: Record<AgeCategory, number> = {
  general: 0,
  obc: 3,
  sc_st: 5,
};

/** Extra years commonly allowed for persons with benchmark disability. */
export const PWBD_EXTRA_RELAXATION = 10;

export interface AgeResult {
  years: number;
  months: number;
  days: number;
}

/** Parse "YYYY-MM-DD" (from <input type="date">) without timezone problems. */
export function parseIsoDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function toIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Date `months` after `dob`, clamped to the last day of a shorter month (31 Jan + 1 month = 28 Feb). */
function addMonthsClamped(dob: Date, months: number): Date {
  const totalMonths = dob.getUTCFullYear() * 12 + dob.getUTCMonth() + months;
  const year = Math.floor(totalMonths / 12);
  const month = totalMonths % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(dob.getUTCDate(), lastDay)));
}

/** Exact age (years, months, days) of someone born on `dob`, counted on `ref`. */
export function calculateAge(dob: Date, ref: Date): AgeResult | null {
  if (ref.getTime() < dob.getTime()) return null;

  let wholeMonths =
    (ref.getUTCFullYear() - dob.getUTCFullYear()) * 12 +
    (ref.getUTCMonth() - dob.getUTCMonth());
  let anchor = addMonthsClamped(dob, wholeMonths);
  if (anchor.getTime() > ref.getTime()) {
    wholeMonths -= 1;
    anchor = addMonthsClamped(dob, wholeMonths);
  }
  const days = Math.round((ref.getTime() - anchor.getTime()) / 86_400_000);
  return { years: Math.floor(wholeMonths / 12), months: wholeMonths % 12, days };
}

export interface EligibilityInput {
  dob: Date;
  ref: Date;
  minAge: number;
  maxAge: number;
  category: AgeCategory;
  pwbd: boolean;
}

export interface EligibilityResult {
  age: AgeResult | null;
  relaxation: number;
  effectiveMax: number;
  status: 'eligible' | 'too_young' | 'too_old' | 'invalid';
}

export function checkAgeEligibility(input: EligibilityInput): EligibilityResult {
  const relaxation =
    CATEGORY_RELAXATION[input.category] + (input.pwbd ? PWBD_EXTRA_RELAXATION : 0);
  const effectiveMax = input.maxAge + relaxation;
  const age = calculateAge(input.dob, input.ref);

  if (!age) {
    return { age: null, relaxation, effectiveMax, status: 'invalid' };
  }
  if (age.years < input.minAge) {
    return { age, relaxation, effectiveMax, status: 'too_young' };
  }
  // "Not above N years": allowed until the N+1th birthday.
  if (age.years > effectiveMax) {
    return { age, relaxation, effectiveMax, status: 'too_old' };
  }
  return { age, relaxation, effectiveMax, status: 'eligible' };
}

/**
 * Turn "1-3, 5, 8-10" into zero-based page indexes [0,1,2,4,7,8,9].
 * Throws an Error with a user-friendly message on bad input.
 */
export function parsePageRanges(input: string, totalPages: number): number[] {
  const text = input.trim();
  if (!text) throw new Error('Please enter page numbers, for example 1-3, 5.');
  if (!Number.isInteger(totalPages) || totalPages < 1) {
    throw new Error('This PDF has no pages.');
  }

  const result: number[] = [];
  for (const rawPart of text.split(',')) {
    const part = rawPart.trim();
    if (!part) continue;
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    if (!match) {
      throw new Error(`"${part}" is not a valid page or range.`);
    }
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
      throw new Error(`Pages must be between 1 and ${totalPages}.`);
    }
    if (start > end) {
      throw new Error(`"${part}" is backwards. Write it like ${end}-${start}.`);
    }
    for (let page = start; page <= end; page += 1) {
      result.push(page - 1);
    }
  }
  if (result.length === 0) {
    throw new Error('Please enter page numbers, for example 1-3, 5.');
  }
  return result;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export interface ImagePreset {
  id: string;
  label: string;
  width: number;
  height: number;
  maxKb: number;
}

/** Common starting values only. Always match your own exam form instructions. */
export const IMAGE_PRESETS: ImagePreset[] = [
  { id: 'photo', label: 'Passport photo', width: 200, height: 230, maxKb: 50 },
  { id: 'signature', label: 'Signature', width: 140, height: 60, maxKb: 20 },
  { id: 'custom', label: 'Custom size', width: 300, height: 300, maxKb: 100 },
];

export interface ChecklistGroup {
  id: string;
  label: string;
  items: string[];
}

export const COMMON_CHECKLIST_ITEMS: string[] = [
  'Aadhaar card (name must match your certificates)',
  '10th certificate or admit card (proof of date of birth)',
  'Recent passport-size photo (scanned, in the size asked)',
  'Scanned signature (on white paper, in the size asked)',
  'Active mobile number and email ID',
  'Educational certificates / marksheets required by the post',
  'Category certificate (only if you claim OBC / SC / ST / EWS)',
  'Disability certificate (only if you claim PwBD relaxation)',
  'Debit card / UPI / net banking for the application fee',
];

export const EXAM_CHECKLISTS: ChecklistGroup[] = [
  {
    id: 'bsf',
    label: 'BSF RO/RM',
    items: [
      'Domicile / residence certificate (if the notification asks for it)',
      'Certificates for the trade qualification asked in the notification',
      'NCC / sports / ex-servicemen certificate (only if you claim it)',
      'Medical and physical standard details (read the notification)',
    ],
  },
  {
    id: 'ssc',
    label: 'SSC CGL',
    items: [
      'One Time Registration (OTR) completed',
      'Graduation degree or provisional certificate',
      'Post preference list decided before filling the form',
    ],
  },
  {
    id: 'ibps-sbi',
    label: 'IBPS / SBI (PO and Clerk)',
    items: [
      'Left thumb impression (scanned)',
      'Handwritten declaration (scanned, in the language asked)',
      'Graduation marksheet or provisional certificate',
      'Local language knowledge proof (for Clerk, if asked)',
    ],
  },
];
