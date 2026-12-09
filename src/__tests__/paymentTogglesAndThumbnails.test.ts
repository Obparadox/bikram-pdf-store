import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BookItem,
  DEFAULT_BOOKS,
  DEFAULT_PAYMENT_SETTINGS,
  OrderRecord,
  PaymentSettings,
  evaluateOrderDownloadEligibility,
  sanitizeBookForPublicCache,
} from '../data/storeData';
import {
  MAX_CUSTOM_COVER_BYTES,
  THUMBNAIL_DEFAULT_HEIGHT,
  THUMBNAIL_DEFAULT_WIDTH,
  computeProportionPreservingRect,
  renderPdfFirstPageToThumbnail,
  validateCustomCoverImageFile,
} from '../utils/pdfThumbnailGenerator';
import {
  DEFAULT_WHATSAPP_BOOKING_TEMPLATE,
  buildWhatsAppBookingMessage,
  buildWhatsAppBookingUrl,
  evaluateOptionalDeliveryPublishRules,
  hasVerifiedBookDeliverySource,
  resolveEffectivePaymentOptions,
  validateAlternativeDeliveryUrlSyntax,
} from '../utils/storePurchaseControls';

const SAMPLE_BOOK: BookItem = {
  ...DEFAULT_BOOKS[0],
  id: 'wbcs-prelims-2026',
  title: 'WBCS Prelims Complete Guide & PYQ Pack',
  category: 'Govt Exams',
  price: 149,
  mrp: 299,
  pages: 240,
  description: 'Comprehensive WBCS Prelims handbook with chapter-wise PYQs.',
  firebaseDeliveryEnabled: true,
  deliveryProvider: 'firebase',
  deliveryStatus: 'verified',
};

describe('Feature 1: Optional Firebase PDF Upload & Publishing Rules', () => {
  it('Rule 1: When Firebase PDF Delivery is ON, blocks publishing until private Storage upload is verified', () => {
    const pending = evaluateOptionalDeliveryPublishRules({
      title: 'SSC Reasoning Booster',
      category: 'Govt Exams',
      description: 'Complete reasoning notes with 500 solved sets.',
      price: 99,
      firebaseDeliveryEnabled: true,
      firebaseStoragePath: '',
      firebaseUploadVerified: false,
      alternativeDeliveryMode: 'none',
      alternativeUrlVerified: false,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
    });

    expect(pending.deliveryProvider).toBe('firebase');
    expect(pending.deliveryStatus).toBe('pending');
    expect(pending.canSaveDraft).toBe(true);
    expect(pending.canPublishPaidBuyNow).toBe(false);
    expect(pending.canPublishToStorefront).toBe(false);
    expect(pending.blockers.some((b) => /Firebase PDF Delivery is ON/i.test(b))).toBe(true);

    const verified = evaluateOptionalDeliveryPublishRules({
      title: 'SSC Reasoning Booster',
      category: 'Govt Exams',
      description: 'Complete reasoning notes with 500 solved sets.',
      price: 99,
      firebaseDeliveryEnabled: true,
      firebaseStoragePath: 'private_pdfs/ssc-reasoning/original.pdf',
      firebaseUploadVerified: true,
      alternativeDeliveryMode: 'none',
      alternativeUrlVerified: false,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
    });

    expect(verified.deliveryProvider).toBe('firebase');
    expect(verified.deliveryStatus).toBe('verified');
    expect(verified.canPublishPaidBuyNow).toBe(true);
    expect(verified.canPublishToStorefront).toBe(true);
    expect(verified.blockers).toHaveLength(0);
  });

  it('Rule 2: When Firebase PDF Delivery is OFF, allows publishing with backend-verified HTTPS alternative delivery', () => {
    const unverifiedAlt = evaluateOptionalDeliveryPublishRules({
      title: 'Railway GK Digest',
      category: 'Govt Exams',
      description: 'Curated Railway NTPC & Group D General Knowledge notes.',
      price: 79,
      firebaseDeliveryEnabled: false,
      firebaseUploadVerified: false,
      alternativeDeliveryMode: 'verified_https',
      alternativeDeliveryUrl: 'https://cdn.bikrampdf.example/files/railway-gk.pdf',
      alternativeUrlVerified: false,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
    });

    expect(unverifiedAlt.canPublishPaidBuyNow).toBe(false);
    expect(unverifiedAlt.deliveryProvider).toBe('verified_https');
    expect(unverifiedAlt.deliveryStatus).toBe('pending');

    const verifiedAlt = evaluateOptionalDeliveryPublishRules({
      title: 'Railway GK Digest',
      category: 'Govt Exams',
      description: 'Curated Railway NTPC & Group D General Knowledge notes.',
      price: 79,
      firebaseDeliveryEnabled: false,
      firebaseUploadVerified: false,
      alternativeDeliveryMode: 'verified_https',
      alternativeDeliveryUrl: 'https://cdn.bikrampdf.example/files/railway-gk.pdf',
      alternativeUrlVerified: true,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
    });

    expect(verifiedAlt.deliveryProvider).toBe('verified_https');
    expect(verifiedAlt.deliveryStatus).toBe('verified');
    expect(verifiedAlt.canPublishPaidBuyNow).toBe(true);
    expect(verifiedAlt.canPublishToStorefront).toBe(true);
  });

  it('Rules 3, 4 & 5: Allows Draft without delivery source, allows WhatsApp-only with warning, never silently publishes inaccessible book', () => {
    // WhatsApp ON, no delivery source -> Draft allowed, paid Buy Now blocked, WhatsApp-only allowed with clear warning
    const waOnly = evaluateOptionalDeliveryPublishRules({
      title: 'Bengali Grammar Workbook',
      category: 'WB Board',
      description: 'Practice sheets for Madhyamik Bengali grammar.',
      price: 59,
      firebaseDeliveryEnabled: false,
      firebaseUploadVerified: false,
      alternativeDeliveryMode: 'none',
      alternativeUrlVerified: false,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
    });

    expect(waOnly.canSaveDraft).toBe(true);
    expect(waOnly.canPublishPaidBuyNow).toBe(false);
    expect(waOnly.canPublishWhatsAppOnly).toBe(true);
    expect(waOnly.canPublishToStorefront).toBe(true);
    expect(waOnly.warnings.some((w) => /Paid Buy Now is blocked/i.test(w))).toBe(true);

    // WhatsApp OFF, no delivery source -> cannot publish at all, only save as Draft
    const inaccessible = evaluateOptionalDeliveryPublishRules({
      title: 'Bengali Grammar Workbook',
      category: 'WB Board',
      description: 'Practice sheets for Madhyamik Bengali grammar.',
      price: 59,
      firebaseDeliveryEnabled: false,
      firebaseUploadVerified: false,
      alternativeDeliveryMode: 'none',
      alternativeUrlVerified: false,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: false,
    });

    expect(inaccessible.canSaveDraft).toBe(true);
    expect(inaccessible.canPublishPaidBuyNow).toBe(false);
    expect(inaccessible.canPublishWhatsAppOnly).toBe(false);
    expect(inaccessible.canPublishToStorefront).toBe(false);
    expect(inaccessible.blockers.length).toBeGreaterThan(0);
  });

  it('Rejects Drive webViewLink, HTTP, localhost, and private IPs on frontend URL verification', () => {
    const blockedUrls = [
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing',
      'https://docs.google.com/document/d/abc123/edit',
      'http://cdn.example.com/book.pdf',
      'https://localhost:3000/secret.pdf',
      'https://127.0.0.1/secret.pdf',
      'https://192.168.1.5/internal.pdf',
      'https://user:pass@cdn.example.com/book.pdf',
    ];

    for (const url of blockedUrls) {
      const syntax = validateAlternativeDeliveryUrlSyntax(url);
      expect(syntax.valid).toBe(false);
    }

    // Valid HTTPS syntax passes frontend pre-check cleanly
    const validSyntax = validateAlternativeDeliveryUrlSyntax(
      'https://cdn.bikrampdf.example/ebooks/wbcs-guide.pdf'
    );
    expect(validSyntax.valid).toBe(true);
    expect(validSyntax.normalizedUrl).toBe('https://cdn.bikrampdf.example/ebooks/wbcs-guide.pdf');
  });

  it('Public cache sanitizer never leaks private pdfUrl or admin fields', () => {
    const sanitized = sanitizeBookForPublicCache({
      ...SAMPLE_BOOK,
      id: 'book-42',
      title: 'Public Safe Title',
      pdfUrl: 'https://secret.example.com/alt.pdf',
      createdBy: 'admin-uid-1',
    });
    expect(sanitized.pdfUrl).toBeUndefined();
    expect(sanitized.createdBy).toBeUndefined();
    expect(sanitized.title).toBe('Public Safe Title');
  });
});

describe('Feature 2: Global & Product-Level Admin Payment & WhatsApp Booking Controls', () => {
  it('Handles all 4 global switch combinations accurately', () => {
    const bothOn: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      buyNowEnabled: true,
      whatsappBookingEnabled: true,
    };
    const resBothOn = resolveEffectivePaymentOptions(SAMPLE_BOOK, bothOn);
    expect(resBothOn.buyNowEnabled).toBe(true);
    expect(resBothOn.whatsappBookingEnabled).toBe(true);
    expect(resBothOn.bothDisabled).toBe(false);

    const onlyBuyNow: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      buyNowEnabled: true,
      whatsappBookingEnabled: false,
    };
    const resOnlyBuyNow = resolveEffectivePaymentOptions(SAMPLE_BOOK, onlyBuyNow);
    expect(resOnlyBuyNow.buyNowEnabled).toBe(true);
    expect(resOnlyBuyNow.whatsappBookingEnabled).toBe(false);
    expect(resOnlyBuyNow.bothDisabled).toBe(false);

    const onlyWhatsApp: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      buyNowEnabled: false,
      whatsappBookingEnabled: true,
    };
    const resOnlyWa = resolveEffectivePaymentOptions(SAMPLE_BOOK, onlyWhatsApp);
    expect(resOnlyWa.buyNowEnabled).toBe(false);
    expect(resOnlyWa.whatsappBookingEnabled).toBe(true);
    expect(resOnlyWa.bothDisabled).toBe(false);

    const bothOff: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      buyNowEnabled: false,
      whatsappBookingEnabled: false,
    };
    const resBothOff = resolveEffectivePaymentOptions(SAMPLE_BOOK, bothOff);
    expect(resBothOff.buyNowEnabled).toBe(false);
    expect(resBothOff.whatsappBookingEnabled).toBe(false);
    expect(resBothOff.bothDisabled).toBe(true);
    expect(resBothOff.unavailableMessage).toBe('Currently unavailable for purchase');
  });

  it('Enforces strict global precedence: global OFF always overrides product-level ON', () => {
    const productForcedOn: BookItem = {
      ...SAMPLE_BOOK,
      buyNowOverride: 'on',
      whatsappBookingOverride: 'on',
    };
    const globalBothOff: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      buyNowEnabled: false,
      whatsappBookingEnabled: false,
    };

    const resolved = resolveEffectivePaymentOptions(productForcedOn, globalBothOff);
    expect(resolved.buyNowEnabled).toBe(false);
    expect(resolved.whatsappBookingEnabled).toBe(false);
    expect(resolved.bothDisabled).toBe(true);

    // When global is ON, product-level OFF disables only that option for this product
    const productBuyNowOff: BookItem = {
      ...SAMPLE_BOOK,
      buyNowOverride: 'off',
      whatsappBookingOverride: 'inherit',
    };
    const globalBothOn: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      buyNowEnabled: true,
      whatsappBookingEnabled: true,
    };
    const resolvedSelective = resolveEffectivePaymentOptions(productBuyNowOff, globalBothOn);
    expect(resolvedSelective.buyNowEnabled).toBe(false);
    expect(resolvedSelective.whatsappBookingEnabled).toBe(true);
    expect(resolvedSelective.bothDisabled).toBe(false);
  });

  it('Formats and URL-encodes WhatsApp booking message with placeholders and custom per-product overrides', () => {
    const settings: PaymentSettings = {
      ...DEFAULT_PAYMENT_SETTINGS,
      whatsappBusinessNumber: '+91 96415 70914',
      defaultWhatsappMessage: DEFAULT_WHATSAPP_BOOKING_TEMPLATE,
    };

    const msg = buildWhatsAppBookingMessage(SAMPLE_BOOK, settings);
    expect(msg).toContain('WBCS Prelims Complete Guide & PYQ Pack');
    expect(msg).toContain('wbcs-prelims-2026');
    expect(msg).toContain('₹149');
    expect(msg).not.toContain('[Product Name]');
    expect(msg).not.toContain('[Product ID]');
    expect(msg).not.toContain('[Price]');

    const url = buildWhatsAppBookingUrl(SAMPLE_BOOK, settings);
    expect(url.startsWith('https://wa.me/919641570914?text=')).toBe(true);
    expect(decodeURIComponent(url.split('?text=')[1])).toBe(msg);

    // Product-specific message override takes priority over default template
    const customMsgBook: BookItem = {
      ...SAMPLE_BOOK,
      whatsappBookingMessage: 'Custom booking for [Product Name] (#[Product ID]) at Rs [Price].',
    };
    const customMsg = buildWhatsAppBookingMessage(customMsgBook, settings);
    expect(customMsg).toBe(
      'Custom booking for WBCS Prelims Complete Guide & PYQ Pack (#wbcs-prelims-2026) at Rs 149.'
    );
  });

  it('Never grants protected PDF download for unverified WhatsApp bookings before admin payment verification', () => {
    const baseOrder: OrderRecord = {
      orderId: 'BP-12345678',
      userId: 'customer-123',
      customerName: 'Test Buyer',
      customerPhone: '9876543210',
      paymentMethod: 'UPI',
      paymentStatus: 'unpaid',
      utrReference: '',
      items: [{ id: 'wbcs-prelims-2026', title: SAMPLE_BOOK.title, price: 149, pages: 240 }],
      totalAmount: 149,
      status: 'pending_verification',
      downloadCount: 0,
      maxDownloads: 5,
      createdAt: '2026-04-01T10:00:00.000Z',
    };

    const pendingWhatsappOrder = evaluateOrderDownloadEligibility({
      requesterUid: 'customer-123',
      emailVerified: true,
      isAdmin: false,
      order: baseOrder,
    });
    expect(pendingWhatsappOrder.allowed).toBe(false);
    expect(pendingWhatsappOrder.code).toBe('payment_unverified');

    const verifiedPaidOrder = evaluateOrderDownloadEligibility({
      requesterUid: 'customer-123',
      emailVerified: true,
      isAdmin: false,
      order: {
        ...baseOrder,
        status: 'verified_delivered',
        paymentStatus: 'verified',
      },
    });
    expect(verifiedPaidOrder.allowed).toBe(true);
    expect(verifiedPaidOrder.code).toBe('ok');
  });
});

describe('Feature 3: Automatic First-Page PDF Thumbnail & Custom Cover Management', () => {
  it('Preserves aspect ratio with zero cropping across A4 portrait, landscape, and square PDF pages', () => {
    const testPages = [
      { label: 'A4 Portrait', width: 595, height: 842 },
      { label: 'Landscape Slide', width: 842, height: 595 },
      { label: 'Square Booklet', width: 600, height: 600 },
    ];

    for (const page of testPages) {
      const padding = 14;
      const rect = computeProportionPreservingRect({
        sourceWidth: page.width,
        sourceHeight: page.height,
        canvasWidth: THUMBNAIL_DEFAULT_WIDTH,
        canvasHeight: THUMBNAIL_DEFAULT_HEIGHT,
        paddingPx: padding,
      });

      expect(rect.x).toBeGreaterThanOrEqual(padding);
      expect(rect.y).toBeGreaterThanOrEqual(padding);
      expect(rect.x + rect.drawWidth).toBeLessThanOrEqual(THUMBNAIL_DEFAULT_WIDTH - padding + 1);
      expect(rect.y + rect.drawHeight).toBeLessThanOrEqual(THUMBNAIL_DEFAULT_HEIGHT - padding + 1);

      const originalRatio = page.width / page.height;
      const drawnRatio = rect.drawWidth / rect.drawHeight;
      expect(Math.abs(originalRatio - drawnRatio)).toBeLessThan(0.02);
    }
  });

  it('Validates custom cover image types and 5 MB size cap cleanly', () => {
    expect(
      validateCustomCoverImageFile({ name: 'cover.webp', type: 'image/webp', size: 250_000 }).valid
    ).toBe(true);
    expect(
      validateCustomCoverImageFile({ name: 'cover.png', type: 'image/png', size: 1_200_000 }).valid
    ).toBe(true);
    expect(
      validateCustomCoverImageFile({ name: 'cover.jpg', type: 'image/jpeg', size: 800_000 }).valid
    ).toBe(true);

    expect(
      validateCustomCoverImageFile({ name: 'doc.pdf', type: 'application/pdf', size: 100_000 }).valid
    ).toBe(false);
    expect(
      validateCustomCoverImageFile({ name: 'vector.svg', type: 'image/svg+xml', size: 5_000 }).valid
    ).toBe(false);
    expect(
      validateCustomCoverImageFile({
        name: 'huge.png',
        type: 'image/png',
        size: MAX_CUSTOM_COVER_BYTES + 1,
      }).valid
    ).toBe(false);
    expect(
      validateCustomCoverImageFile({ name: 'empty.jpg', type: 'image/jpeg', size: 0 }).valid
    ).toBe(false);
  });

  it('Fails gracefully with clear error when PDF rendering is called without browser DOM or with invalid bytes', async () => {
    await expect(renderPdfFirstPageToThumbnail(new Uint8Array([]))).rejects.toThrow(
      /Browser canvas environment|Valid PDF bytes/i
    );
  });
});

describe('Security Rules, Backward Compatibility & Storefront Header Preservation', () => {
  it('Preserves backward compatibility for legacy catalog books without new delivery/toggle fields', () => {
    const legacyBook: BookItem = {
      ...DEFAULT_BOOKS[0],
      firebaseDeliveryEnabled: undefined,
      deliveryProvider: undefined,
      deliveryStatus: undefined,
      buyNowOverride: undefined,
      whatsappBookingOverride: undefined,
    };

    expect(hasVerifiedBookDeliverySource(legacyBook)).toBe(true);
    const resolved = resolveEffectivePaymentOptions(legacyBook, DEFAULT_PAYMENT_SETTINGS);
    expect(resolved.buyNowEnabled).toBe(true);
    expect(resolved.whatsappBookingEnabled).toBe(true);
    expect(resolved.bothDisabled).toBe(false);
  });

  it('Verifies storage.rules keeps private_pdfs admin-only and permits public thumbnail/cover reads', () => {
    const storageRules = fs.readFileSync(path.resolve(process.cwd(), 'storage.rules'), 'utf8');
    expect(storageRules).toMatch(/match\s+\/private_pdfs\/\{bookId\}\/\{fileName\}/);
    expect(storageRules).toMatch(/match\s+\/public_samples\/\{bookId\}\/thumbnails\/\{fileName\}/);
    expect(storageRules).toMatch(/match\s+\/public_samples\/\{bookId\}\/covers\/\{fileName\}/);
    // Paid PDFs must never have allow read: if true
    const privateSection = storageRules.split('match /private_pdfs/{bookId}/{fileName}')[1]?.split('match /')[0] || '';
    expect(privateSection).not.toMatch(/allow\s+read\s*:\s*if\s+true/);
    expect(privateSection).toMatch(/allow\s+read\s*:\s*if\s+isStorageAdmin\(\)/);
  });

  it('Verifies firestore.rules allowlists new payment toggle, optional delivery, and thumbnail metadata fields', () => {
    const firestoreRules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    const requiredKeys = [
      'buyNowEnabled',
      'whatsappBookingEnabled',
      'whatsappBusinessNumber',
      'defaultWhatsappMessage',
      'firebaseDeliveryEnabled',
      'deliveryProvider',
      'deliveryStatus',
      'buyNowOverride',
      'whatsappBookingOverride',
      'thumbnailSource',
      'thumbnailStoragePath',
      'customCoverStoragePath',
      'pdfFirstPageThumbnailUrl',
    ];
    for (const key of requiredKeys) {
      expect(firestoreRules).toContain(`'${key}'`);
    }
  });
});
