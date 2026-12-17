import { drivePdfViewUrl } from './driveBookFiles';
import {
  BookAccessType,
  BookItem,
  DeliveryProvider,
  DeliveryStatus,
  PaymentSettings,
  ProductToggleOverride,
  formatWhatsappNumber,
} from '../data/storeData';

export const DEFAULT_WHATSAPP_BOOKING_TEMPLATE = [
  'Hello Bikram PDF,',
  'I want to book this digital product:',
  '',
  'Product: [Product Name]',
  'Product ID: [Product ID]',
  'Price: ₹[Price]',
  '',
  'Please share the booking and payment instructions.',
].join('\n');

/**
 * Backward-compatible accessor: existing products without `accessType` ALWAYS default to 'paid'.
 * Never silently converts a paid product into a free product.
 */
export function resolveBookAccessType(
  book: Pick<BookItem, 'accessType'> | null | undefined
): BookAccessType {
  return book?.accessType === 'free' ? 'free' : 'paid';
}

export function resolveBookPreviewUrl(book?: Partial<BookItem> | null): string {
  if (!book || book.accessType === 'free' || book.pages === 1 ||
      (book.pages && book.previewPageCount && book.previewPageCount >= book.pages)) return '';
  const original = drivePdfViewUrl(book.pdfUrl || '') || book.pdfUrl?.trim();
  for (const raw of [book.previewPdfUrl, book.samplePdfUrl]) {
    if (!raw) continue;
    try {
      const drive = drivePdfViewUrl(raw);
      const url = new URL(drive || raw);
      if (url.protocol !== 'https:' || url.username || url.password ||
          (url.hostname === 'drive.google.com' && !drive)) continue;
      if (original && original.split(/[?#]/)[0] === url.origin + url.pathname) continue;
      return drive || raw.trim();
    } catch { continue; }
  }
  return '';
}

export interface EffectivePurchaseOptions {
  accessType: BookAccessType;
  isFreePdf: boolean;
  canDownloadFreePdf: boolean;
  hasPreviewPdf: boolean;
  previewPdfUrl: string;
  globalBuyNowEnabled: boolean;
  globalWhatsAppBookingEnabled: boolean;
  buyNowEnabled: boolean;
  whatsappBookingEnabled: boolean;
  bothDisabled: boolean;
  unavailable: boolean;
  hasValidDeliverySource: boolean;
  buyNowBlockedReason?: string;
  whatsappMessage: string;
  whatsappUrl: string;
  unavailableMessage: string;
}

/**
 * Checks whether a book has a valid delivery source configured.
 * Legacy books without the new `deliveryProvider`/`deliveryStatus` fields remain backward-compatible.
 */
export function hasVerifiedBookDeliverySource(book: BookItem): boolean {
  if (book.hasDigitalFile === false && !book.pdfUrl?.trim() && !(book.accessType === 'free' && book.sampleStoragePath)) return false;
  if (book.deliveryStatus === 'missing' || book.deliveryStatus === 'disabled') {
    return false;
  }
  if (book.deliveryProvider === 'none') {
    return false;
  }
  if (book.deliveryProvider && book.deliveryStatus === 'verified') {
    return true;
  }
  if (book.deliveryProvider && book.deliveryStatus === 'pending') {
    return false;
  }
  if (book.firebaseDeliveryEnabled === false && !book.deliveryProvider) {
    return Boolean(book.pdfUrl?.trim() || book.hasDigitalFile);
  }
  // Backward compatibility: legacy catalog items without the new fields continue to work seamlessly.
  return true;
}

function resolveOverrideAgainstGlobal(
  globalEnabled: boolean,
  override?: ProductToggleOverride
): boolean {
  // Rule: If a global setting is OFF, a product cannot enable it independently.
  if (!globalEnabled) return false;
  if (override === 'off') return false;
  return true;
}

export function buildWhatsAppBookingMessage(
  book: Pick<BookItem, 'id' | 'title' | 'price' | 'whatsappBookingMessage'>,
  paymentSettings: Pick<PaymentSettings, 'defaultWhatsappMessage'>
): string {
  const template =
    book.whatsappBookingMessage?.trim() ||
    paymentSettings.defaultWhatsappMessage?.trim() ||
    DEFAULT_WHATSAPP_BOOKING_TEMPLATE;

  return template
    .replace(/\[Product Name\]/gi, book.title.trim())
    .replace(/\[Product ID\]/gi, book.id.trim())
    .replace(/\[Price\]/gi, String(Math.round(Number(book.price) || 0)));
}

export function buildWhatsAppBookingUrl(
  book: Pick<BookItem, 'id' | 'title' | 'price' | 'whatsappBookingMessage'>,
  paymentSettings: Pick<
    PaymentSettings,
    'whatsappNumber' | 'whatsappBusinessNumber' | 'defaultWhatsappMessage'
  >
): string {
  const rawNumber =
    paymentSettings.whatsappBusinessNumber?.trim() ||
    paymentSettings.whatsappNumber?.trim() ||
    '';
  const waTarget = formatWhatsappNumber(rawNumber);
  const message = buildWhatsAppBookingMessage(book, paymentSettings);
  return `https://wa.me/${waTarget}?text=${encodeURIComponent(message)}`;
}

/**
 * Resolves effective customer purchase/download options strictly combining:
 * 1. Product accessType ('free' bypasses all paid checkout / PayU / WhatsApp flows)
 * 2. Global store switches (`buyNowEnabled`, `whatsappBookingEnabled`)
 * 3. Product-level overrides (`buyNowOverride`, `whatsappBookingOverride`)
 * 4. Delivery readiness (blocks instant Buy Now on products explicitly lacking a verified delivery source)
 */
export function resolveEffectivePaymentOptions(
  book: BookItem,
  paymentSettings: PaymentSettings
): EffectivePurchaseOptions {
  const accessType = resolveBookAccessType(book);
  const isFreePdf = accessType === 'free';
  const previewPdfUrl = isFreePdf ? '' : resolveBookPreviewUrl(book);
  const hasPreviewPdf = Boolean(previewPdfUrl);

  const globalBuyNowEnabled = paymentSettings.buyNowEnabled !== false;
  const globalWhatsAppBookingEnabled = paymentSettings.whatsappBookingEnabled !== false;
  const hasValidDeliverySource = hasVerifiedBookDeliverySource(book);

  const whatsappMessage = buildWhatsAppBookingMessage(book, paymentSettings);
  const whatsappUrl = buildWhatsAppBookingUrl(book, paymentSettings);

  // Free PDFs NEVER initiate PayU/UPI checkout or WhatsApp paid booking.
  if (isFreePdf) {
    return {
      accessType: 'free',
      isFreePdf: true,
      canDownloadFreePdf: hasValidDeliverySource,
      hasPreviewPdf: false,
      previewPdfUrl: '',
      globalBuyNowEnabled,
      globalWhatsAppBookingEnabled,
      buyNowEnabled: false,
      whatsappBookingEnabled: false,
      bothDisabled: false,
      unavailable: !hasValidDeliverySource,
      hasValidDeliverySource,
      buyNowBlockedReason: 'This is a Free PDF — download it directly without checkout.',
      whatsappMessage,
      whatsappUrl,
      unavailableMessage: 'Free PDF file is currently being prepared',
    };
  }

  const buyNowAllowedBySwitches = resolveOverrideAgainstGlobal(
    globalBuyNowEnabled,
    book.buyNowOverride
  );

  let buyNowBlockedReason: string | undefined;
  if (!globalBuyNowEnabled) {
    buyNowBlockedReason = 'Online Buy Now checkout is currently paused by the store administrator.';
  } else if (book.buyNowOverride === 'off') {
    buyNowBlockedReason = 'Online Buy Now is disabled for this product.';
  } else if (!hasValidDeliverySource) {
    buyNowBlockedReason = 'Digital delivery source is pending verification.';
  }

  const buyNowEnabled = buyNowAllowedBySwitches && hasValidDeliverySource;
  const whatsappBookingEnabled = book.hasDigitalFile !== false && resolveOverrideAgainstGlobal(
    globalWhatsAppBookingEnabled,
    book.whatsappBookingOverride
  );

  return {
    accessType: 'paid',
    isFreePdf: false,
    canDownloadFreePdf: false,
    hasPreviewPdf,
    previewPdfUrl,
    globalBuyNowEnabled,
    globalWhatsAppBookingEnabled,
    buyNowEnabled,
    whatsappBookingEnabled,
    bothDisabled: !buyNowEnabled && !whatsappBookingEnabled,
    unavailable: !buyNowEnabled && !whatsappBookingEnabled,
    hasValidDeliverySource,
    buyNowBlockedReason,
    whatsappMessage,
    whatsappUrl,
    unavailableMessage: hasValidDeliverySource ? 'Currently unavailable for purchase' : 'PDF pending · Checkout paused',
  };
}

/**
 * Validates alternative HTTPS delivery URLs before allowing submission to backend verification.
 * Explicitly rejects non-HTTPS URLs, private/local hosts, and Google Drive webViewLink/viewer URLs.
 */
export function validateAlternativeDeliveryUrlSyntax(rawUrl: string): {
  valid: boolean;
  normalizedUrl: string;
  error?: string;
} {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Enter an HTTPS delivery URL to verify.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Enter a valid HTTPS URL (e.g., https://cdn.example.com/files/guide.pdf).',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Only secure HTTPS URLs are permitted for alternative delivery.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'URLs with embedded credentials are not allowed.',
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host) ||
    host === '::1'
  ) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Localhost, internal hostnames, and private IP URLs are blocked.',
    };
  }

  // Narrow exception: a Google Drive DIRECT-DOWNLOAD link for one file
  // (https://drive.google.com/uc?export=download&id=FILE_ID), as produced by Quick Add Books.
  const isDriveDirectDownload =
    host === 'drive.google.com' &&
    parsed.pathname === '/uc' &&
    parsed.searchParams.get('export') === 'download' &&
    /^[a-zA-Z0-9_-]{10,}$/.test(parsed.searchParams.get('id') || '');

  // SECURITY RULE: Never treat a Google Drive webViewLink or Docs viewer URL as a secure customer download URL.
  if (
    !isDriveDirectDownload &&
    (host === 'drive.google.com' ||
      host === 'docs.google.com' ||
      host.endsWith('.drive.google.com'))
  ) {
    return {
      valid: false,
      normalizedUrl: '',
      error:
        'Google Drive viewer links cannot be used as customer download URLs. Paste the Drive share link in Quick Add Books, or use a direct-download link (drive.google.com/uc?export=download&id=...).',
    };
  }

  if (parsed.toString().length > 500) {
    return {
      valid: false,
      normalizedUrl: '',
      error: 'Alternative delivery URL must be 500 characters or shorter.',
    };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
  };
}

export interface ProductPublishRulesInput {
  accessType?: BookAccessType;
  title: string;
  category: string;
  description: string;
  price: number;
  firebaseDeliveryEnabled: boolean;
  firebaseStoragePath?: string;
  firebaseUploadVerified: boolean;
  alternativeDeliveryMode: 'none' | 'verified_https' | 'manual_authorized';
  alternativeDeliveryUrl?: string;
  alternativeUrlVerified: boolean;
  hasUnacknowledgedDuplicate?: boolean;
  globalBuyNowEnabled: boolean;
  globalWhatsAppEnabled: boolean;
  buyNowOverride?: ProductToggleOverride;
  whatsappBookingOverride?: ProductToggleOverride;
  /** When true (e.g., new Paid PDF upload), publishing as Paid requires a verified 10% preview PDF. */
  previewRequired?: boolean;
  previewGenerated?: boolean;
  previewError?: string;
  /** Explicit admin confirmation required when converting an existing Paid product to Free. */
  convertingPaidToFree?: boolean;
  freeDistributionConfirmed?: boolean;
}

export interface ProductPublishRulesReport {
  accessType: BookAccessType;
  deliveryProvider: DeliveryProvider;
  deliveryStatus: DeliveryStatus;
  hasValidDeliverySource: boolean;
  canSaveDraft: boolean;
  canPublishPaidBuyNow: boolean;
  canPublishWhatsAppOnly: boolean;
  canPublishFreePdf: boolean;
  canPublishToStorefront: boolean;
  blockers: string[];
  warnings: string[];
}

/**
 * Evaluates publishing rules across Paid PDFs (Optional Firebase Upload + 10% Preview + Payment Controls)
 * and Free PDFs (₹0 price + verified delivery source + explicit conversion confirmation).
 */
export function evaluateOptionalDeliveryPublishRules(
  input: ProductPublishRulesInput
): ProductPublishRulesReport {
  const accessType: BookAccessType = input.accessType === 'free' ? 'free' : 'paid';
  const cleanTitle = String(input.title || '').trim();
  const cleanDesc = String(input.description || '').trim();
  const numPrice = Math.round(Number(input.price) || 0);
  const metadataValid = cleanTitle.length >= 2 && cleanDesc.length >= 4 && Boolean(input.category);
  const duplicateClear = !input.hasUnacknowledgedDuplicate;

  const firebaseVerified =
    input.firebaseDeliveryEnabled &&
    input.firebaseUploadVerified &&
    /^private_pdfs\/[a-zA-Z0-9_.\-\/]{3,240}$/.test(String(input.firebaseStoragePath || '').trim());

  const altHttpsSyntax = input.alternativeDeliveryUrl
    ? validateAlternativeDeliveryUrlSyntax(input.alternativeDeliveryUrl)
    : { valid: false, normalizedUrl: '' };

  const altHttpsVerified =
    !input.firebaseDeliveryEnabled &&
    input.alternativeDeliveryMode === 'verified_https' &&
    altHttpsSyntax.valid &&
    input.alternativeUrlVerified;

  const altManualAuthorized =
    !input.firebaseDeliveryEnabled && input.alternativeDeliveryMode === 'manual_authorized';

  let deliveryProvider: DeliveryProvider = 'none';
  let deliveryStatus: DeliveryStatus = 'missing';

  if (input.firebaseDeliveryEnabled) {
    deliveryProvider = 'firebase';
    deliveryStatus = firebaseVerified ? 'verified' : 'pending';
  } else if (input.alternativeDeliveryMode === 'verified_https') {
    deliveryProvider = 'verified_https';
    deliveryStatus = altHttpsVerified ? 'verified' : 'pending';
  } else if (altManualAuthorized) {
    deliveryProvider = 'manual_authorized';
    deliveryStatus = 'verified';
  } else {
    deliveryProvider = 'none';
    deliveryStatus = 'missing';
  }

  const hasValidDeliverySource = deliveryStatus === 'verified';
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!metadataValid) {
    blockers.push('Enter a valid product title (2+ chars), category, and description (4+ chars).');
  }
  if (!duplicateClear) {
    blockers.push('Acknowledge or resolve the duplicate file warning before publishing.');
  }

  // FREE PDF PUBLISHING PATH
  if (accessType === 'free') {
    const freePriceValid = numPrice === 0;
    if (!freePriceValid) {
      blockers.push('Free PDFs must have price set to ₹0.');
    }
    if (input.convertingPaidToFree && !input.freeDistributionConfirmed) {
      blockers.push(
        'Confirm that you are authorized to distribute the complete PDF freely before converting from Paid to Free.'
      );
    }

    const freeHasDownloadableFile =
      (input.firebaseDeliveryEnabled && firebaseVerified) || altHttpsVerified;

    if (!freeHasDownloadableFile) {
      if (input.firebaseDeliveryEnabled) {
        blockers.push(
          'Upload and verify the PDF in Firebase Storage so customers can download this Free PDF securely.'
        );
      } else {
        blockers.push(
          'Configure a backend-verified HTTPS delivery URL (or turn ON Firebase PDF Delivery) before publishing a Free PDF.'
        );
      }
    }

    const canSaveDraft = metadataValid;
    const canPublishFreePdf =
      metadataValid &&
      freePriceValid &&
      duplicateClear &&
      freeHasDownloadableFile &&
      (!input.convertingPaidToFree || Boolean(input.freeDistributionConfirmed));

    return {
      accessType: 'free',
      deliveryProvider,
      deliveryStatus: freeHasDownloadableFile ? 'verified' : deliveryStatus,
      hasValidDeliverySource: freeHasDownloadableFile,
      canSaveDraft,
      canPublishPaidBuyNow: false,
      canPublishWhatsAppOnly: false,
      canPublishFreePdf,
      canPublishToStorefront: canPublishFreePdf,
      blockers,
      warnings,
    };
  }

  // PAID PDF PUBLISHING PATH
  const priceValid = numPrice >= 1 && numPrice <= 100000;
  if (!priceValid) {
    blockers.push('Enter a valid selling price (₹1 to ₹100,000) for Paid PDFs.');
  }

  const previewClear =
    !input.previewError && (!input.previewRequired || Boolean(input.previewGenerated));
  if (input.previewError) {
    blockers.push(`10% Preview generation failed: ${input.previewError}`);
  } else if (input.previewRequired && !input.previewGenerated) {
    blockers.push(
      'Generate and verify the standalone 10% Paid PDF Preview before publishing this Paid PDF.'
    );
  }

  const effectiveBuyNow =
    resolveOverrideAgainstGlobal(input.globalBuyNowEnabled, input.buyNowOverride) &&
    hasValidDeliverySource;
  const effectiveWhatsApp = resolveOverrideAgainstGlobal(
    input.globalWhatsAppEnabled,
    input.whatsappBookingOverride
  );

  if (input.firebaseDeliveryEnabled && !firebaseVerified) {
    blockers.push(
      'Firebase PDF Delivery is ON: upload and verify the private PDF in Firebase Storage before enabling paid Buy Now delivery, or turn Firebase PDF Delivery OFF.'
    );
  } else if (!input.firebaseDeliveryEnabled && !hasValidDeliverySource) {
    if (input.alternativeDeliveryMode === 'verified_https') {
      blockers.push(
        'Verify the alternative HTTPS delivery URL on the backend before enabling paid Buy Now delivery.'
      );
    } else if (!effectiveWhatsApp) {
      blockers.push(
        'No verified PDF delivery source is configured and WhatsApp Booking is disabled. Save as Draft or configure a verified delivery method / WhatsApp Booking.'
      );
    } else {
      warnings.push(
        'No automated PDF delivery source is configured. Paid Buy Now is blocked; only WhatsApp Booking (manual fulfillment after payment verification) will appear to customers.'
      );
    }
  }

  const canSaveDraft = metadataValid;
  const canPublishPaidBuyNow =
    metadataValid && priceValid && duplicateClear && previewClear && hasValidDeliverySource;
  const canPublishWhatsAppOnly =
    metadataValid &&
    priceValid &&
    duplicateClear &&
    previewClear &&
    !input.firebaseDeliveryEnabled &&
    !hasValidDeliverySource &&
    effectiveWhatsApp;

  const canPublishToStorefront = canPublishPaidBuyNow || canPublishWhatsAppOnly;

  if (!effectiveBuyNow && !effectiveWhatsApp && hasValidDeliverySource) {
    warnings.push(
      'Both Buy Now and WhatsApp Booking are currently turned OFF for this product; storefront cards will show "Currently unavailable for purchase" until enabled.'
    );
  }

  return {
    accessType: 'paid',
    deliveryProvider,
    deliveryStatus,
    hasValidDeliverySource,
    canSaveDraft,
    canPublishPaidBuyNow,
    canPublishWhatsAppOnly,
    canPublishFreePdf: false,
    canPublishToStorefront,
    blockers,
    warnings,
  };
}

