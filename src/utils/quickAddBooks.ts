/**
 * Quick Add Books: turns pasted lines (typed by hand, or prepared in chat) into
 * ready-to-save book records that deliver through a plain HTTPS / Google Drive link.
 * No Firebase Storage is used.
 */
import {
  BLUEPRINT_LIMITS,
  BookAccessType,
  BookAssetRecord,
  BookItem,
  BookTheme,
  convertCloudShareUrl,
} from '../data/storeData';
import { downloadAddress, placeholder } from './pdfDelivery';
import { drivePdfViewUrl } from './driveBookFiles';
import { validateAlternativeDeliveryUrlSyntax } from './storePurchaseControls';

export const QUICK_ADD_CATEGORIES = BLUEPRINT_LIMITS.book.categories as readonly string[];

const THEMES: BookTheme[] = ['cover-indigo', 'cover-emerald', 'cover-amber', 'cover-slate', 'cover-rose'];

export interface QuickAddDefaults {
  accessType: BookAccessType;
  price: number;
  category: string;
  pages: number;
}

export interface QuickAddRow {
  line: number;
  title: string;
  rawLink: string;
  deliveryUrl: string;
  isDrive: boolean;
  accessType: BookAccessType;
  price: number;
  pages: number;
  category: string;
  errors: string[];
  warnings: string[];
}

function matchCategory(cell: string): string | null {
  const wanted = cell.trim().toLowerCase();
  if (!wanted) return null;
  const exact = QUICK_ADD_CATEGORIES.find((c) => c.toLowerCase() === wanted);
  if (exact) return exact;
  if (wanted.length < 4) return null;
  return QUICK_ADD_CATEGORIES.find((c) => c.toLowerCase().startsWith(wanted)) || null;
}

/** Cells can be separated by | or by tabs (pasting from a spreadsheet). Order of cells does not matter. */
function splitCells(line: string): string[] {
  const separator = line.includes('|') ? '|' : line.includes('\t') ? '\t' : null;
  if (!separator) {
    // "Title https://link" style: split off the link
    const match = line.match(/^(.*?)\s*(https?:\/\/\S+)\s*(.*)$/i);
    if (match) return [match[1], match[2], ...match[3].split(/\s+/)].filter((c) => c.trim());
    return [line];
  }
  return line.split(separator).map((c) => c.trim()).filter((c) => c.length > 0);
}

export function parseQuickAddText(text: string, defaults: QuickAddDefaults): QuickAddRow[] {
  const rows: QuickAddRow[] = [];
  const lines = String(text || '').split(/\r?\n/);

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) return;

    let title = '';
    let rawLink = '';
    let accessType: BookAccessType | null = null;
    let price: number | null = null;
    let pages: number | null = null;
    let category: string | null = null;
    const errors: string[] = [];
    const warnings: string[] = [];

    for (const cell of splitCells(line)) {
      const value = cell.trim();
      if (!value) continue;
      if (/^(https?:\/\/|drive\.google\.com|www\.)/i.test(value)) {
        if (rawLink) warnings.push('More than one link found; the first one was used.');
        else rawLink = value;
        continue;
      }
      if (/^(free|paid)$/i.test(value)) {
        accessType = value.toLowerCase() === 'free' ? 'free' : 'paid';
        continue;
      }
      const numberMatch = value.match(/^(?:₹|rs\.?\s*|inr\s*)?(\d{1,6})(?:\s*(?:pp|pages?))?$/i);
      if (numberMatch) {
        const n = Number(numberMatch[1]);
        const isPagesWord = /pp|page/i.test(value);
        if (!isPagesWord && price === null) price = n;
        else if (pages === null) pages = n;
        continue;
      }
      const cat = matchCategory(value);
      if (cat && !category) {
        category = cat;
        continue;
      }
      if (!title) title = value;
      else title = `${title} ${value}`;
    }

    const resolvedAccess: BookAccessType = accessType ?? (price === 0 ? 'free' : defaults.accessType);
    const resolvedPrice = resolvedAccess === 'free' ? 0 : price ?? defaults.price;
    const resolvedPages = pages ?? defaults.pages;
    const resolvedCategory = category ?? defaults.category;

    let deliveryUrl = '';
    let isDrive = false;
    if (!rawLink) {
      errors.push('No PDF link found.');
    } else if (placeholder(rawLink)) {
      errors.push('Replace YOUR_FILE_ID with a real PDF link.');
    } else {
      const converted = convertCloudShareUrl(rawLink);
      isDrive = converted.provider === 'google_drive';
      const check = validateAlternativeDeliveryUrlSyntax(isDrive ? downloadAddress(rawLink) : converted.directUrl);
      if (!check.valid) {
        errors.push(check.error || 'The link is not allowed.');
      } else {
        deliveryUrl = check.normalizedUrl;
        if (converted.provider === 'dropbox' || converted.provider === 'onedrive') {
          warnings.push('Check that this link starts a PDF download when opened.');
        }
        if (isDrive) {
          warnings.push(resolvedAccess === 'free' ? 'Check the file opens while signed out.' : 'Share privately with the buyer after verification.');
        }
      }
    }

    if (title.length < BLUEPRINT_LIMITS.book.titleMin) errors.push('Title is missing (2+ letters).');
    if (title.length > BLUEPRINT_LIMITS.book.titleMax) errors.push(`Title is longer than ${BLUEPRINT_LIMITS.book.titleMax} characters.`);
    if (resolvedAccess === 'paid' && (resolvedPrice < 1 || resolvedPrice > 100000)) {
      errors.push('Paid price must be between 1 and 100000.');
    }
    if (resolvedPages < 1 || resolvedPages > 20000) errors.push('Pages must be between 1 and 20000.');

    rows.push({
      line: index + 1,
      title: title.replace(/\s+/g, ' ').trim(),
      rawLink,
      deliveryUrl,
      isDrive,
      accessType: resolvedAccess,
      price: resolvedPrice,
      pages: resolvedPages,
      category: resolvedCategory,
      errors,
      warnings,
    });
  });

  return rows;
}

/** Marks rows whose title already exists (case-insensitive) or repeats inside the pasted list. */
export function flagDuplicateRows(rows: QuickAddRow[], existingTitles: string[]): QuickAddRow[] {
  const taken = new Set(existingTitles.map((t) => t.trim().toLowerCase()));
  return rows.map((row) => {
    const key = row.title.trim().toLowerCase();
    if (!key) return row;
    if (taken.has(key)) {
      return { ...row, errors: [...row.errors, 'A book with this title already exists.'] };
    }
    taken.add(key);
    return row;
  });
}

export function makeQuickBookId(index: number, now = Date.now()): string {
  return `book-${now}${index > 0 ? `-${index}` : ''}`;
}

export function buildQuickAddRecords(
  row: QuickAddRow,
  options: { id: string; theme?: BookTheme; publish: boolean }
): { book: BookItem; asset: BookAssetRecord } {
  const isFree = row.accessType === 'free';
  const price = isFree ? 0 : row.price;
  const theme = options.theme ?? THEMES[0];

  const book: BookItem = {
    id: options.id,
    title: row.title.slice(0, BLUEPRINT_LIMITS.book.titleMax),
    category: row.category,
    accessType: row.accessType,
    paymentTier: isFree ? 'free' : 'paid',
    freeDownloadConfirmedByAdmin: isFree ? true : undefined,
    price,
    mrp: isFree ? 0 : Math.round(price * 1.8),
    rating: 4.8,
    pages: row.pages,
    totalPages: row.pages,
    theme,
    payuUrl: '',
    // Free PDFs are public by definition, so the customer page needs the link on the book itself.
    // Paid PDFs keep the link only in the admin-only asset record.
    pdfUrl: isFree ? row.deliveryUrl : '',
    hasDigitalFile: true,
    firebaseDeliveryEnabled: false,
    deliveryProvider: 'verified_https',
    deliveryStatus: 'verified',
    buyNowOverride: isFree ? 'off' : 'inherit',
    whatsappBookingOverride: isFree ? 'off' : 'inherit',
    samplePdfUrl: '',
    sampleThumbnailUrl: '',
    sampleStoragePath: '',
    thumbnailSource: 'none',
    description: `${row.title} - digital PDF study material for competitive exams.`.slice(
      0,
      BLUEPRINT_LIMITS.book.descriptionMax
    ),
    isPublished: options.publish,
    download_count: 0,
  };

  const asset: BookAssetRecord = {
    bookId: options.id,
    ...(!isFree && row.isDrive ? { driveWebViewLink: drivePdfViewUrl(row.deliveryUrl) } : {}),
    pdfUrl: row.deliveryUrl,
    storagePath: '',
    maxDownloads: BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads,
    firebaseDeliveryEnabled: false,
    deliveryProvider: 'verified_https',
    deliveryStatus: 'verified',
    alternativeDeliveryUrl: row.deliveryUrl,
    alternativeUrlVerified: true,
    alternativeUrlVerifiedAt: new Date().toISOString(),
  };

  return { book, asset };
}

export function pickTheme(index: number): BookTheme {
  return THEMES[index % THEMES.length];
}
