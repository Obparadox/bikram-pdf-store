import { PDFDocument } from 'pdf-lib';

export const DEFAULT_PREVIEW_PERCENTAGE = 10;
export const MAX_DEFAULT_PREVIEW_PERCENTAGE = 10;

export interface PreviewPageCalculation {
  totalPages: number;
  previewPercentage: number;
  previewPageCount: number;
  isSinglePageWarning: boolean;
  warning?: string;
}

export interface GeneratedPdfPreview {
  totalPages: number;
  previewPercentage: number;
  previewPageCount: number;
  verifiedOutputPageCount: number;
  fileSizeBytes: number;
  bytes: Uint8Array;
  blob: Blob;
  file: File;
  objectUrl?: string;
  isSinglePageWarning: boolean;
  warning?: string;
}

/**
 * Computes the exact number of preview pages for a Paid PDF under Bikram PDF policy:
 *   previewPageCount = Math.ceil(totalPages * (previewPercentage / 100))
 * Clamped to [1, totalPages], with previewPercentage capped at 10% under default policy.
 */
export function calculatePreviewPageCount(
  totalPages: number,
  previewPercentage: number = DEFAULT_PREVIEW_PERCENTAGE,
  maxAllowedPercentage: number = MAX_DEFAULT_PREVIEW_PERCENTAGE
): PreviewPageCalculation {
  const safeTotal = Math.max(1, Math.floor(Number(totalPages) || 0));
  const rawPct = Number(previewPercentage);
  const clampedPct = Number.isFinite(rawPct)
    ? Math.min(maxAllowedPercentage, Math.max(1, Math.round(rawPct)))
    : DEFAULT_PREVIEW_PERCENTAGE;

  const rawCount = Math.ceil(safeTotal * (clampedPct / 100));
  const previewPageCount = Math.min(safeTotal, Math.max(1, rawCount));
  const isSinglePageWarning = safeTotal === 1;

  return {
    totalPages: safeTotal,
    previewPercentage: clampedPct,
    previewPageCount,
    isSinglePageWarning,
    warning: isSinglePageWarning
      ? 'This PDF has only 1 page. A 1-page preview exposes 100% of the document — consider adding more pages or reviewing before publishing as Paid.'
      : undefined,
  };
}

/**
 * Reads and verifies the exact page count of any PDF binary using pdf-lib.
 */
export async function verifyPdfPageCount(pdfBytes: Uint8Array): Promise<number> {
  if (!pdfBytes || pdfBytes.byteLength < 8) {
    throw new Error('PDF binary is empty or truncated.');
  }
  const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: false });
  return doc.getPageCount();
}

/**
 * Generates a brand-new standalone preview PDF containing ONLY pages 1..previewPageCount
 * using pdf-lib, then reloads the output binary to verify the exact output page count.
 *
 * SECURITY: Never copies the full paid PDF into public storage; the generated binary
 * physically contains only the permitted leading preview pages.
 */
export async function generateStandalonePdfPreview(
  pdfBytes: Uint8Array,
  options: {
    previewPercentage?: number;
    maxAllowedPercentage?: number;
    fileNamePrefix?: string;
    createObjectUrl?: boolean;
  } = {}
): Promise<GeneratedPdfPreview> {
  if (!pdfBytes || pdfBytes.byteLength < 8) {
    throw new Error('Cannot generate preview: source PDF file is empty or invalid.');
  }

  // Verify %PDF- header magic bytes
  const header = String.fromCharCode(
    pdfBytes[0] || 0,
    pdfBytes[1] || 0,
    pdfBytes[2] || 0,
    pdfBytes[3] || 0,
    pdfBytes[4] || 0
  );
  if (!header.startsWith('%PDF-')) {
    throw new Error('Cannot generate preview: file is not a valid PDF document.');
  }

  let sourceDoc: PDFDocument;
  let totalPages = 0;
  try {
    sourceDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: false });
    totalPages = sourceDoc.getPageCount();
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Corrupt or encrypted PDF';
    throw new Error(
      `Failed to parse PDF for preview generation (${detail}). Remove password protection or re-export the PDF.`
    );
  }

  if (totalPages < 1) {
    throw new Error('Source PDF has 0 pages and cannot generate a preview.');
  }

  const calc = calculatePreviewPageCount(
    totalPages,
    options.previewPercentage ?? DEFAULT_PREVIEW_PERCENTAGE,
    options.maxAllowedPercentage ?? MAX_DEFAULT_PREVIEW_PERCENTAGE
  );

  const pageIndices = Array.from({ length: calc.previewPageCount }, (_, idx) => idx);
  const previewDoc = await PDFDocument.create();
  const copiedPages = await previewDoc.copyPages(sourceDoc, pageIndices);
  for (const page of copiedPages) {
    previewDoc.addPage(page);
  }

  previewDoc.setTitle(`Bikram PDF Preview (First ${calc.previewPercentage}%)`);
  previewDoc.setProducer('Bikram PDF Preview Generator');
  previewDoc.setCreator('Bikram PDF Digital Store');

  const savedBytes = await previewDoc.save({ useObjectStreams: true });
  const outputBytes = new Uint8Array(savedBytes);

  // Mandatory independent verification of the generated preview binary
  const verifiedDoc = await PDFDocument.load(outputBytes, { ignoreEncryption: false });
  const verifiedOutputPageCount = verifiedDoc.getPageCount();

  if (verifiedOutputPageCount !== calc.previewPageCount) {
    throw new Error(
      `Preview verification failed: expected ${calc.previewPageCount} pages, got ${verifiedOutputPageCount}.`
    );
  }
  if (totalPages > 1 && verifiedOutputPageCount >= totalPages && calc.previewPageCount < totalPages) {
    throw new Error('Security check failed: generated preview would expose the complete paid PDF.');
  }

  const safePrefix = String(options.fileNamePrefix || 'preview')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '-')
    .slice(0, 48) || 'preview';
  const fileName = `${safePrefix}-preview.pdf`;
  const blob = new Blob([outputBytes], { type: 'application/pdf' });
  const file = new File([blob], fileName, { type: 'application/pdf' });

  let objectUrl: string | undefined;
  if (
    options.createObjectUrl !== false &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  ) {
    objectUrl = URL.createObjectURL(blob);
  }

  return {
    totalPages: calc.totalPages,
    previewPercentage: calc.previewPercentage,
    previewPageCount: calc.previewPageCount,
    verifiedOutputPageCount,
    fileSizeBytes: outputBytes.byteLength,
    bytes: outputBytes,
    blob,
    file,
    objectUrl,
    isSinglePageWarning: calc.isSinglePageWarning,
    warning: calc.warning,
  };
}
