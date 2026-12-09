import fs from 'node:fs';
import path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  BookItem,
  DEFAULT_PAYMENT_SETTINGS,
  OrderRecord,
  evaluateOrderDownloadEligibility,
  resolveAuthoritativeOrderPricing,
} from '../data/storeData';
import {
  calculatePreviewPageCount,
  generateStandalonePdfPreview,
  verifyPdfPageCount,
} from '../utils/pdfPreviewGenerator';
import {
  computeProportionPreservingRect,
  validateCustomCoverImageFile,
} from '../utils/pdfThumbnailGenerator';
import {
  evaluateOptionalDeliveryPublishRules,
  resolveBookAccessType,
  resolveBookPreviewUrl,
  resolveEffectivePaymentOptions,
  validateAlternativeDeliveryUrlSyntax,
} from '../utils/storePurchaseControls';
import {
  getBestValueBooks,
  getFreeBooks,
  getPaidBooks,
  getPriceTierCollections,
} from '../utils/homepageCatalog';

async function createSamplePdfBytes(pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i += 1) {
    const page = doc.addPage([595, 842]);
    page.drawText(`Bikram PDF Test Page ${i + 1} of ${pageCount}`, {
      x: 48,
      y: 760,
      size: 16,
    });
  }
  return new Uint8Array(await doc.save());
}

const makeBook = (overrides: Partial<BookItem> = {}): BookItem => ({
  id: 'book-test-1',
  title: 'SSC Maths Master Handbook',
  category: 'Govt Exams',
  price: 29,
  mrp: 99,
  rating: 4.8,
  pages: 100,
  theme: 'cover-indigo',
  payuUrl: '',
  pdfUrl: '',
  description: 'Comprehensive exam preparation PDF handbook.',
  isPublished: true,
  hasDigitalFile: true,
  firebaseDeliveryEnabled: true,
  deliveryProvider: 'firebase',
  deliveryStatus: 'verified',
  ...overrides,
});

describe('1. PDF & Automatic First 10% Preview Generator Tests', () => {
  it('calculates exact Math.ceil(totalPages * 0.10) across all required page counts', () => {
    const cases: Array<[number, number]> = [
      [1, 1],
      [10, 1],
      [25, 3],
      [50, 5],
      [100, 10],
      [250, 25],
      [500, 50],
    ];
    for (const [total, expected] of cases) {
      const clientCalc = calculatePreviewPageCount(total, 10);
      expect(clientCalc.previewPageCount).toBe(expected);
      expect(clientCalc.isSinglePageWarning).toBe(total === 1);
    }
    expect(calculatePreviewPageCount(1, 10).warning).toContain('1 page');
  });

  it('caps preview percentage at 10% by default policy', () => {
    const calc = calculatePreviewPageCount(100, 40);
    expect(calc.previewPercentage).toBe(10);
    expect(calc.previewPageCount).toBe(10);
  });

  it('generates a real standalone PDF binary physically containing ONLY pages 1..previewPageCount', async () => {
    const full25 = await createSamplePdfBytes(25);
    const preview25 = await generateStandalonePdfPreview(full25, {
      previewPercentage: 10,
      fileNamePrefix: 'book-25p',
      createObjectUrl: false,
    });

    expect(preview25.totalPages).toBe(25);
    expect(preview25.previewPageCount).toBe(3);
    expect(preview25.verifiedOutputPageCount).toBe(3);
    expect(await verifyPdfPageCount(preview25.bytes)).toBe(3);
    expect(preview25.bytes.byteLength).toBeLessThan(full25.byteLength);

    const full50 = await createSamplePdfBytes(50);
    const preview50 = await generateStandalonePdfPreview(full50, {
      previewPercentage: 10,
      fileNamePrefix: 'book-50p',
      createObjectUrl: false,
    });
    expect(preview50.previewPageCount).toBe(5);
    expect(await verifyPdfPageCount(preview50.bytes)).toBe(5);
  });

  it('warns clearly on 1-page PDFs and rejects corrupt or non-PDF bytes', async () => {
    const onePage = await createSamplePdfBytes(1);
    const preview1 = await generateStandalonePdfPreview(onePage, { createObjectUrl: false });
    expect(preview1.previewPageCount).toBe(1);
    expect(preview1.isSinglePageWarning).toBe(true);
    expect(preview1.warning).toBeTruthy();

    const invalidBytes = new TextEncoder().encode('NOT_A_PDF_DOCUMENT_AT_ALL');
    await expect(
      generateStandalonePdfPreview(invalidBytes, { createObjectUrl: false })
    ).rejects.toThrow(/valid PDF/i);

    const corruptPdf = new TextEncoder().encode('%PDF-1.7\ncorrupted-body-truncated');
    await expect(
      generateStandalonePdfPreview(corruptPdf, { createObjectUrl: false })
    ).rejects.toThrow(/Failed to parse PDF/i);
  });

  it('preserves PDF Page 1 proportions without cropping and validates custom cover uploads', () => {
    const rect = computeProportionPreservingRect({
      sourceWidth: 1200,
      sourceHeight: 800,
      canvasWidth: 600,
      canvasHeight: 800,
      paddingPx: 20,
    });
    expect(rect.drawWidth).toBeLessThanOrEqual(560);
    expect(rect.drawHeight).toBeLessThanOrEqual(760);
    expect(Math.abs(rect.drawWidth / rect.drawHeight - 1.5)).toBeLessThan(0.02);

    const validPng = new File([new Uint8Array(1024)], 'cover.png', { type: 'image/png' });
    expect(validateCustomCoverImageFile(validPng).valid).toBe(true);

    const badExe = new File([new Uint8Array(1024)], 'malware.exe', {
      type: 'application/octet-stream',
    });
    expect(validateCustomCoverImageFile(badExe).valid).toBe(false);
  });
});

describe('2. Paid PDF Access, Security & Payment Idempotency Tests', () => {
  it('defaults legacy books without accessType to paid (never auto-converts to free)', () => {
    const legacyBook = makeBook({ accessType: undefined, price: 49 });
    expect(resolveBookAccessType(legacyBook)).toBe('paid');
    expect(
      resolveEffectivePaymentOptions(legacyBook, DEFAULT_PAYMENT_SETTINGS).isFreePdf
    ).toBe(false);
  });

  it('resolves public preview URL while never leaking private storage paths', () => {
    const paidBook = makeBook({
      accessType: 'paid',
      previewPdfUrl:
        'https://firebasestorage.googleapis.com/v0/b/demo/o/public_samples%2Fbook-test-1%2Fpreviews%2Fpreview.pdf?alt=media',
      previewStoragePath: 'public_samples/book-test-1/previews/preview.pdf',
      pdfUrl: '',
    });
    expect(resolveBookPreviewUrl(paidBook)).toContain('public_samples');
    expect(resolveBookPreviewUrl(paidBook)).not.toContain('private_pdfs');
  });

  it('requires verified payment and ownership for full paid PDF downloads', () => {
    const baseOrder: OrderRecord = {
      orderId: 'BP-10010001',
      userId: 'user-1',
      customerName: 'Buyer',
      customerPhone: '9876543210',
      paymentMethod: 'UPI',
      paymentStatus: 'submitted',
      utrReference: '412345678901',
      items: [{ id: 'book-test-1', title: 'SSC Maths Master Handbook', price: 29, pages: 100 }],
      totalAmount: 29,
      status: 'pending_verification',
      downloadCount: 0,
      maxDownloads: 5,
      createdAt: '2026-04-01T10:00:00.000Z',
    };

    const unpaid = evaluateOrderDownloadEligibility({
      requesterUid: 'user-1',
      emailVerified: true,
      isAdmin: false,
      order: baseOrder,
    });
    expect(unpaid.allowed).toBe(false);
    expect(unpaid.code).toBe('payment_unverified');

    const wrongUser = evaluateOrderDownloadEligibility({
      requesterUid: 'attacker-uid',
      emailVerified: true,
      isAdmin: false,
      order: {
        ...baseOrder,
        paymentStatus: 'verified',
        status: 'verified_delivered',
      },
    });
    expect(wrongUser.allowed).toBe(false);
    expect(wrongUser.code).toBe('forbidden_owner');

    const verifiedOwner = evaluateOrderDownloadEligibility({
      requesterUid: 'user-1',
      emailVerified: true,
      isAdmin: false,
      order: {
        ...baseOrder,
        paymentStatus: 'verified',
        status: 'verified_delivered',
        downloadCount: 1,
      },
    });
    expect(verifiedOwner.allowed).toBe(true);
    expect(verifiedOwner.code).toBe('ok');
  });
});

describe('3. Free PDF Access & Checkout Guard Tests', () => {
  it('blocks Free PDFs from entering client paid checkout / PayU orders', () => {
    const freeBook = makeBook({
      id: 'book-free-1',
      title: 'Free Bengali Grammar Notes',
      accessType: 'free',
      price: 0,
      mrp: 0,
    });

    const effective = resolveEffectivePaymentOptions(freeBook, DEFAULT_PAYMENT_SETTINGS);
    expect(effective.isFreePdf).toBe(true);
    expect(effective.canDownloadFreePdf).toBe(true);
    expect(effective.buyNowEnabled).toBe(false);
    expect(effective.whatsappBookingEnabled).toBe(false);

    const clientPricing = resolveAuthoritativeOrderPricing({
      requestedItems: [{ id: freeBook.id, title: freeBook.title, price: 0, pages: 100 }],
      catalogBooks: [freeBook],
    });
    expect(clientPricing.items).toEqual([]);
    expect(clientPricing.totalAmount).toBe(0);
  });
});

describe('4. Admin Payment Controls, Optional Firebase Upload & Conversion Safeguards', () => {
  it('enforces global OFF precedence over product-level Buy Now and WhatsApp overrides', () => {
    const paidBook = makeBook({
      buyNowOverride: 'on',
      whatsappBookingOverride: 'on',
    });

    const buyNowOff = resolveEffectivePaymentOptions(paidBook, {
      ...DEFAULT_PAYMENT_SETTINGS,
      buyNowEnabled: false,
      whatsappBookingEnabled: true,
    });
    expect(buyNowOff.buyNowEnabled).toBe(false);
    expect(buyNowOff.whatsappBookingEnabled).toBe(true);

    const bothOff = resolveEffectivePaymentOptions(paidBook, {
      ...DEFAULT_PAYMENT_SETTINGS,
      buyNowEnabled: false,
      whatsappBookingEnabled: false,
    });
    expect(bothOff.buyNowEnabled).toBe(false);
    expect(bothOff.whatsappBookingEnabled).toBe(false);
    expect(bothOff.bothDisabled).toBe(true);
    expect(bothOff.unavailable).toBe(true);
  });

  it('requires explicit admin confirmation when publishing Free or converting Paid → Free', () => {
    const unconfirmed = evaluateOptionalDeliveryPublishRules({
      accessType: 'free',
      title: 'Free Static GK Digest',
      category: 'General Knowledge',
      description: 'Complete exam-focused static GK notes.',
      price: 0,
      firebaseDeliveryEnabled: true,
      firebaseStoragePath: 'private_pdfs/book-free-gk/original.pdf',
      firebaseUploadVerified: true,
      alternativeDeliveryMode: 'none',
      alternativeUrlVerified: false,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
      convertingPaidToFree: true,
      freeDistributionConfirmed: false,
    });
    expect(unconfirmed.canPublishToStorefront).toBe(false);
    expect(unconfirmed.blockers.some((b) => /confirm/i.test(b))).toBe(true);

    const confirmed = evaluateOptionalDeliveryPublishRules({
      accessType: 'free',
      title: 'Free Static GK Digest',
      category: 'General Knowledge',
      description: 'Complete exam-focused static GK notes.',
      price: 0,
      firebaseDeliveryEnabled: true,
      firebaseStoragePath: 'private_pdfs/book-free-gk/original.pdf',
      firebaseUploadVerified: true,
      alternativeDeliveryMode: 'none',
      alternativeUrlVerified: false,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
      convertingPaidToFree: true,
      freeDistributionConfirmed: true,
    });
    expect(confirmed.canPublishFreePdf).toBe(true);
    expect(confirmed.canPublishToStorefront).toBe(true);
  });

  it('blocks Paid PDF publication if mandatory 10% preview failed or is missing', () => {
    const blocked = evaluateOptionalDeliveryPublishRules({
      accessType: 'paid',
      title: 'WBCS Prelims Solved Papers',
      category: 'Govt Exams',
      description: '10 years solved questions with explanations.',
      price: 49,
      firebaseDeliveryEnabled: true,
      firebaseStoragePath: 'private_pdfs/book-wbcs/original.pdf',
      firebaseUploadVerified: true,
      alternativeDeliveryMode: 'none',
      alternativeUrlVerified: false,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
      previewRequired: true,
      previewGenerated: false,
      previewError: 'Storage upload failed',
    });
    expect(blocked.canPublishToStorefront).toBe(false);
    expect(blocked.blockers.some((b) => /preview/i.test(b))).toBe(true);
  });

  it('supports Optional Firebase Upload OFF with verified HTTPS and rejects Google Drive webViewLink', () => {
    const driveCheck = validateAlternativeDeliveryUrlSyntax(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing'
    );
    expect(driveCheck.valid).toBe(false);

    const altVerified = evaluateOptionalDeliveryPublishRules({
      accessType: 'paid',
      title: 'Railway NTPC Practice PDF',
      category: 'Govt Exams',
      description: 'Verified CDN delivery edition.',
      price: 29,
      firebaseDeliveryEnabled: false,
      firebaseUploadVerified: false,
      alternativeDeliveryMode: 'verified_https',
      alternativeDeliveryUrl: 'https://cdn.bikrampdf.example/secure/ntpc.pdf',
      alternativeUrlVerified: true,
      globalBuyNowEnabled: true,
      globalWhatsAppEnabled: true,
    });
    expect(altVerified.canPublishPaidBuyNow).toBe(true);
    expect(altVerified.deliveryProvider).toBe('verified_https');
  });
});

describe('5. Storefront Segregation, Security Rules & Header Preservation Tests', () => {
  it('segregates Free PDFs into Free Study Materials and excludes ₹0 Free books from Paid ₹9/₹29/₹49 tiers', () => {
    const catalog: BookItem[] = [
      makeBook({ id: 'free-1', title: 'Free GK Notes', accessType: 'free', price: 0, mrp: 0 }),
      makeBook({
        id: 'free-draft',
        title: 'Unpublished Free Notes',
        accessType: 'free',
        price: 0,
        mrp: 0,
        isPublished: false,
      }),
      makeBook({ id: 'paid-9', title: '₹9 Formula Sheet', accessType: 'paid', price: 9, mrp: 29 }),
      makeBook({ id: 'paid-29', title: '₹29 Reasoning Guide', accessType: 'paid', price: 29, mrp: 79 }),
      makeBook({ id: 'paid-49', title: '₹49 Complete Mock Pack', accessType: 'paid', price: 49, mrp: 149 }),
    ];

    const freeBooks = getFreeBooks(catalog);
    expect(freeBooks.map((b) => b.id)).toEqual(['free-1']);

    const paidBooks = getPaidBooks(catalog);
    expect(paidBooks.map((b) => b.id)).toEqual(['paid-9', 'paid-29', 'paid-49']);

    const tiers = getPriceTierCollections(catalog);
    for (const tier of tiers) {
      expect(tier.books.every((b) => b.accessType !== 'free' && b.price > 0)).toBe(true);
    }
    expect(tiers.find((t) => t.id === 'tier-9')?.books.map((b) => b.id)).toEqual(['paid-9']);
    expect(tiers.find((t) => t.id === 'tier-29')?.books.map((b) => b.id)).toEqual([
      'paid-9',
      'paid-29',
    ]);
    expect(tiers.find((t) => t.id === 'tier-49')?.books.map((b) => b.id)).toEqual([
      'paid-9',
      'paid-29',
      'paid-49',
    ]);

    const bestValue = getBestValueBooks(catalog);
    expect(bestValue.every((b) => b.accessType !== 'free' && b.price > 0)).toBe(true);
  });

  it('verifies Storage & Firestore security rules protect private PDFs and allow public 10% previews & free download logs', () => {
    const root = process.cwd();
    const storageRules = fs.readFileSync(path.join(root, 'storage.rules'), 'utf8');
    const firestoreRules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
    const navbarSource = fs.readFileSync(path.join(root, 'src/components/Navbar.tsx'), 'utf8');

    // Private PDFs never publicly readable
    expect(storageRules).toContain('match /private_pdfs/{bookId}/{fileName}');
    expect(storageRules).toContain('allow read: if isStorageAdmin();');
    // Public 10% previews allowed for read, restricted to PDFs & admin writes
    expect(storageRules).toContain('match /public_samples/{bookId}/previews/{fileName}');
    expect(storageRules).toContain('application/pdf');

    // Firestore rules enforce accessType, ₹0 only for free, and free_download_logs
    expect(firestoreRules).toContain('match /free_download_logs/{logId}');
    expect(firestoreRules).toContain("data.accessType == 'free'");
    expect(firestoreRules).toContain('previewPdfUrl');

    // Navbar preserved intact (no second header / retains announcement strip & branding)
    expect(navbarSource).toContain('Bikram PDF');
  });
});
