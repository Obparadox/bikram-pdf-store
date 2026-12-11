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
  /** Heading used to group presets in the picker */
  group: string;
  width: number;
  height: number;
  maxKb: number;
  /** Lower limit asked by the form (the file is padded with harmless JPEG comment bytes to reach it) */
  minKb?: number;
  dpi?: number;
  /** Printed size as written in the notice, for example "3.5 x 4.5 cm" */
  cm?: string;
  /** Plain-words warning or source note shown under the limits */
  note?: string;
}

const BANK_NOTE =
  'IBPS and SBI notices ask for JPG/JPEG, with these sizes as the preferred values. Check the notice of your exam year.';
const BSF_NOTE =
  'BSF RO/RM (2025 notice) asks for a maximum of 50 KB for each upload. It does not fix a pixel size, so the size shown is a safe default.';
const SSC_NOTE =
  'SSC CGL 2026 captures the photo live, so this photo size is for SSC exams that ask for an upload. Sources quote different signature sizes (4x2 or 6x2 cm); the 10-20 KB limit is the same everywhere. Check your form.';
const PAN_NOTE =
  'NSDL/UTI portals ask for 300 DPI. Websites quote different KB limits for the PAN signature, so the safest (smaller) limit is used. Check the portal.';

/**
 * Starting values collected from exam notices and coaching-site summaries.
 * Notices change every year: always match your own form's instructions.
 */
export const IMAGE_PRESETS: ImagePreset[] = [
  { id: 'photo', label: 'Passport photo', group: 'General', width: 200, height: 230, maxKb: 50 },
  { id: 'signature', label: 'Signature', group: 'General', width: 140, height: 60, maxKb: 20 },
  { id: 'custom', label: 'Custom size', group: 'General', width: 300, height: 300, maxKb: 100 },
  { id: 'bank-photo', label: 'Photo (IBPS / SBI / RRB)', group: 'Banking: IBPS, SBI, RRB', width: 200, height: 230, minKb: 20, maxKb: 50, dpi: 200, cm: '3.5 x 4.5 cm', note: BANK_NOTE },
  { id: 'bank-signature', label: 'Signature (IBPS / SBI / RRB)', group: 'Banking: IBPS, SBI, RRB', width: 140, height: 60, minKb: 10, maxKb: 20, dpi: 200, note: BANK_NOTE },
  { id: 'bank-thumb', label: 'Left thumb impression', group: 'Banking: IBPS, SBI, RRB', width: 240, height: 240, minKb: 20, maxKb: 50, dpi: 200, cm: '3 x 3 cm', note: BANK_NOTE },
  { id: 'bank-declaration', label: 'Handwritten declaration', group: 'Banking: IBPS, SBI, RRB', width: 800, height: 400, minKb: 50, maxKb: 100, dpi: 200, cm: '10 x 5 cm', note: BANK_NOTE },
  { id: 'bsf-photo', label: 'Photo (BSF RO/RM)', group: 'BSF RO/RM', width: 200, height: 230, maxKb: 50, note: BSF_NOTE },
  { id: 'bsf-signature', label: 'Signature (BSF RO/RM)', group: 'BSF RO/RM', width: 140, height: 60, maxKb: 50, note: BSF_NOTE },
  { id: 'bsf-thumb', label: 'Thumb impression (BSF RO/RM)', group: 'BSF RO/RM', width: 240, height: 240, maxKb: 50, note: BSF_NOTE },
  { id: 'ssc-photo', label: 'Photo (SSC upload exams)', group: 'SSC', width: 200, height: 230, minKb: 20, maxKb: 50, dpi: 200, cm: '3.5 x 4.5 cm', note: SSC_NOTE },
  { id: 'ssc-signature', label: 'Signature (SSC)', group: 'SSC', width: 354, height: 118, minKb: 10, maxKb: 20, dpi: 150, cm: '6 x 2 cm', note: SSC_NOTE },
  { id: 'pan-photo', label: 'Photo (PAN NSDL/UTI)', group: 'PAN card', width: 213, height: 213, maxKb: 30, dpi: 300, cm: '2.5 x 3.5 cm on paper form', note: PAN_NOTE },
  { id: 'pan-signature', label: 'Signature (PAN NSDL/UTI)', group: 'PAN card', width: 400, height: 200, maxKb: 30, dpi: 300, note: PAN_NOTE },
];

export function presetGroups(presets: ImagePreset[] = IMAGE_PRESETS): { group: string; items: ImagePreset[] }[] {
  const groups: { group: string; items: ImagePreset[] }[] = [];
  presets.forEach((preset) => {
    const found = groups.find((g) => g.group === preset.group);
    if (found) found.items.push(preset);
    else groups.push({ group: preset.group, items: [preset] });
  });
  return groups;
}

export function describeLimits(p: Pick<ImagePreset, 'width' | 'height' | 'minKb' | 'maxKb' | 'dpi' | 'cm'>): string {
  const kb = p.minKb ? `${p.minKb}-${p.maxKb} KB` : `up to ${p.maxKb} KB`;
  const dpi = p.dpi ? `, ${p.dpi} DPI` : '';
  const cm = p.cm ? ` (${p.cm})` : '';
  return `${p.width} x ${p.height} px${cm}, ${kb}${dpi}`;
}

/** Writes the DPI into the JPEG header (JFIF). Forms such as PAN check it. Returns a new array. */
export function setJpegDpi(bytes: Uint8Array, dpi: number): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  const d = Math.max(1, Math.min(65535, Math.round(dpi)));
  const hasJfif =
    bytes[2] === 0xff && bytes[3] === 0xe0 && bytes[6] === 0x4a && bytes[7] === 0x46 && bytes[8] === 0x49 && bytes[9] === 0x46;
  if (hasJfif) {
    const out = bytes.slice();
    out[13] = 1; // units: dots per inch
    out[14] = d >> 8; out[15] = d & 255;
    out[16] = d >> 8; out[17] = d & 255;
    return out;
  }
  const app0 = [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, d >> 8, d & 255, d >> 8, d & 255, 0, 0];
  const out = new Uint8Array(bytes.length + app0.length);
  out.set(bytes.subarray(0, 2), 0);
  out.set(app0, 2);
  out.set(bytes.subarray(2), 2 + app0.length);
  return out;
}

/**
 * Some forms reject files that are too SMALL. This adds valid JPEG comment segments (invisible,
 * the picture does not change) until the file reaches minBytes. Returns a new array.
 */
export function padJpegToMinSize(bytes: Uint8Array, minBytes: number): Uint8Array {
  if (bytes.length >= minBytes || bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return bytes;
  let insertAt = 2;
  if (bytes[2] === 0xff && bytes[3] === 0xe0) insertAt = 4 + ((bytes[4] << 8) | bytes[5]);
  const MAX_COMMENT = 65533;
  let need = minBytes - bytes.length;
  const segments: number[] = [];
  while (need > 0) {
    const payload = Math.min(MAX_COMMENT, Math.max(0, need - 4));
    segments.push(payload);
    need -= payload + 4;
  }
  const total = segments.reduce((sum, n) => sum + n + 4, 0);
  const out = new Uint8Array(bytes.length + total);
  out.set(bytes.subarray(0, insertAt), 0);
  let pos = insertAt;
  segments.forEach((payload) => {
    out[pos++] = 0xff;
    out[pos++] = 0xfe;
    const len = payload + 2;
    out[pos++] = len >> 8;
    out[pos++] = len & 255;
    pos += payload; // zero bytes are valid comment text
  });
  out.set(bytes.subarray(insertAt), pos);
  return out;
}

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
