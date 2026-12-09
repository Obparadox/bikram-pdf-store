import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  CspEnquiryRecord,
  DEFAULT_BOOKS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_PROMO_CODES,
  OrderRecord,
  PriceAlertRecord,
  ReviewRecord,
  STORE_INFO,
  STORE_SERVICES,
  buildPayuCheckoutUrl,
  buildUpiUri,
  calculatePromoDiscount,
  formatOrderStatus,
  formatWhatsappNumber,
  generateUniqueOrderId,
  isOrderPaymentVerified,
  resolveAuthoritativeOrderPricing,
  sanitizeBookForPublicCache,
} from '../data/storeData';
import { filterAndSortBooks } from '../utils/catalogFilter';
import {
  computeActivePriceDrops,
  computePersonalizedRecommendations,
  computeRelatedBooks,
} from '../utils/customerRecommendations';
import { buildFixedGoogleSitesHtml } from '../utils/exportFixedEmbedHtml';
import {
  DIRTY_DOZEN_TEST_CASES,
  PHASE_3_SECURITY_CASES,
  PHASE_4_SECURITY_CASES,
  PHASE_5_SECURITY_CASES,
  PHASE_6_SECURITY_CASES,
  verifyDirtyDozenSpecs,
} from '../../firestore.rules.test';

describe('Phase 7 QA: End-to-End Production Readiness & Regression Suite (Domains 1-18)', () => {
  it('1-3. Homepage, Navigation, Catalogue Search & Product Details: validates store identity, multi-token search, filters, and public cache sanitization', () => {
    expect(STORE_INFO.fullStoreName).toContain('Bikram');
    expect(STORE_INFO.phoneHref).toMatch(/^tel:\+91/);
    expect(STORE_SERVICES.length).toBeGreaterThanOrEqual(4);
    expect(DEFAULT_BOOKS.length).toBeGreaterThanOrEqual(4);

    for (const book of DEFAULT_BOOKS) {
      expect(book.title.length).toBeGreaterThanOrEqual(BLUEPRINT_LIMITS.book.titleMin);
      expect(book.title.length).toBeLessThanOrEqual(BLUEPRINT_LIMITS.book.titleMax);
      expect(BLUEPRINT_LIMITS.book.categories).toContain(book.category);
      expect(book.price).toBeGreaterThanOrEqual(1);
      expect(book.price).toBeLessThanOrEqual(100000);

      const withPrivateLeak: BookItem = {
        ...book,
        pdfUrl: 'https://storage.googleapis.com/private_pdfs/secret.pdf',
      };
      const sanitized = sanitizeBookForPublicCache(withPrivateLeak);
      expect(sanitized.pdfUrl).toBeUndefined();
    }

    const searchResult = filterAndSortBooks(DEFAULT_BOOKS, {
      activeCategory: 'All',
      searchQuery: DEFAULT_BOOKS[0].title.split(' ').slice(0, 2).join(' '),
      sortBy: 'featured',
      pricePreset: 'all',
    });
    expect(searchResult.some((b: BookItem) => b.id === DEFAULT_BOOKS[0].id)).toBe(true);

    const related = computeRelatedBooks(DEFAULT_BOOKS[0], DEFAULT_BOOKS, 3);
    expect(related.every((b: BookItem) => b.id !== DEFAULT_BOOKS[0].id)).toBe(true);
  });

  it('4-7. Cart, Wishlist, Auth, Customer & Admin Permissions: validates limits and Firestore/Storage security rule contracts', () => {
    expect(BLUEPRINT_LIMITS.user.cartMax).toBe(20);
    expect(BLUEPRINT_LIMITS.user.wishlistMax).toBe(50);
    expect(BLUEPRINT_LIMITS.user.recentlyViewedMax).toBe(12);
    expect(BLUEPRINT_LIMITS.user.preferredCategoriesMax).toBe(6);

    expect(verifyDirtyDozenSpecs()).toBe(true);
    const totalSecurityCases =
      DIRTY_DOZEN_TEST_CASES.length +
      PHASE_3_SECURITY_CASES.length +
      PHASE_4_SECURITY_CASES.length +
      PHASE_5_SECURITY_CASES.length +
      PHASE_6_SECURITY_CASES.length;
    expect(totalSecurityCases).toBe(24);

    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const storageRulesPath = path.resolve(process.cwd(), 'storage.rules');
    const firestoreRules = fs.readFileSync(rulesPath, 'utf8');
    const storageRules = fs.readFileSync(storageRulesPath, 'utf8');

    expect(firestoreRules).toContain("request.auth.token.email == 'adssub00@gmail.com'");
    expect(firestoreRules).toContain('request.auth.token.email_verified == true');
    expect(firestoreRules).toContain('match /book_assets/{bookId}');
    expect(firestoreRules).toContain('match /payment_transactions/{txId}');
    expect(firestoreRules).toContain('match /payment_events/{eventId}');
    expect(firestoreRules).toContain('match /download_logs/{logId}');
    expect(storageRules).toContain('match /private_pdfs/{bookId}/{fileName}');
    expect(storageRules).toContain('allow read, write: if false;');
    expect(storageRules).toContain('allow read: if isStorageAdmin();');
  });

  it('8 & 11. Promo Code Validation & Authoritative Order Creation: rejects tampered prices and applies promos accurately', () => {
    const welcomePromo = DEFAULT_PROMO_CODES.find((p) => p.code === 'WELCOME10')!;
    const flatPromo = DEFAULT_PROMO_CODES.find((p) => p.code === 'FLAT20')!;

    const pctEval = calculatePromoDiscount(welcomePromo, 250);
    expect(pctEval.valid).toBe(true);
    expect(pctEval.discountAmount).toBe(25);
    expect(pctEval.finalAmount).toBe(225);

    const flatBelowMin = calculatePromoDiscount(flatPromo, 79);
    expect(flatBelowMin.valid).toBe(false);

    const flatValid = calculatePromoDiscount(flatPromo, 150);
    expect(flatValid.valid).toBe(true);
    expect(flatValid.discountAmount).toBe(20);
    expect(flatValid.finalAmount).toBe(130);

    const lineItems = [
      { id: DEFAULT_BOOKS[0].id, title: 'Tampered Title', price: 1, pages: 10 },
      { id: DEFAULT_BOOKS[1].id, title: 'Tampered 2', price: 1, pages: 10 },
    ];

    const clientAuth = resolveAuthoritativeOrderPricing({
      requestedItems: lineItems,
      catalogBooks: DEFAULT_BOOKS,
      promo: welcomePromo,
    });

    const expectedSubtotal = DEFAULT_BOOKS[0].price + DEFAULT_BOOKS[1].price;
    const expectedPromo = calculatePromoDiscount(welcomePromo, expectedSubtotal);
    expect(clientAuth.subtotalAmount).toBe(expectedSubtotal);
    expect(clientAuth.discountAmount).toBe(expectedPromo.discountAmount);
    expect(clientAuth.totalAmount).toBe(expectedPromo.finalAmount);
  });

  it('9 & 10. UPI Workflow & PayU Payment Link Builder: generates valid UPI URIs, PayU links, and unique order IDs', () => {
    const orderId = generateUniqueOrderId();
    expect(orderId).toMatch(/^BP-[0-9]{8}$/);

    const upi = buildUpiUri({
      upiId: 'bikrampurkait@ybl',
      merchantName: 'Bikram Purkait Digital Store',
      amount: 149,
      note: `${orderId} PDF Store`,
      tr: orderId,
    });
    expect(upi).toContain('upi://pay?');
    expect(upi).toContain('pa=bikrampurkait%40ybl');
    expect(upi).toContain('am=149.00');
    expect(upi).toContain('cu=INR');

    const payuLink = buildPayuCheckoutUrl({
      baseUrl:
        'https://pmny.in/exampleCheckout?amount={amount}&txnid={orderId}&product={product}',
      amount: 149,
      orderId,
      customerName: 'Bikram Customer',
      customerPhone: '9876543210',
      productInfo: 'WBCS Prelims Set',
    });
    expect(payuLink).toContain('https://pmny.in/exampleCheckout?');
    expect(payuLink).toContain('amount=149');
    expect(payuLink).toContain(`txnid=${orderId}`);
    expect(formatWhatsappNumber('+91 86378-69473')).toBe('918637869473');
  });

  it('12. PDF Delivery Gate: enforces strict payment verification and never marks UTR submissions as paid automatically', () => {
    const baseOrder: OrderRecord = {
      orderId: 'BP-99911122',
      userId: 'user-1',
      createdAt: '2026-04-01T00:00:00Z',
      customerName: 'Customer',
      customerPhone: '9876543210',
      paymentMethod: 'UPI',
      utrReference: '412345678901',
      items: [{ id: 'book-1', title: 'Book 1', price: 99, pages: 50 }],
      totalAmount: 99,
      status: 'pending_verification',
      paymentStatus: 'submitted',
    };

    expect(isOrderPaymentVerified(baseOrder)).toBe(false);
    expect(formatOrderStatus(baseOrder.status)).toBe('Pending Verification');

    const verifiedOrder: OrderRecord = {
      ...baseOrder,
      status: 'verified_delivered',
      paymentStatus: 'verified',
    };
    expect(isOrderPaymentVerified(verifiedOrder)).toBe(true);
    expect(formatOrderStatus(verifiedOrder.status)).toBe('Verified & PDF Delivered');
  });

  it('13-15. Reviews, Price Alerts, Newsletter & CSP Enquiries: validates schemas and real-signal recommendations', () => {
    const sampleReview: ReviewRecord = {
      reviewId: 'user-1_book-1',
      bookId: DEFAULT_BOOKS[0].id,
      userId: 'user-1',
      userName: 'Verified Reader',
      rating: 5,
      comment: 'Clear, well-structured exam checklist with accurate dates.',
      createdAt: '2026-04-10T10:00:00Z',
      updatedAt: '2026-04-10T10:00:00Z',
      isVisible: true,
    };
    expect(sampleReview.comment.length).toBeGreaterThanOrEqual(BLUEPRINT_LIMITS.review.commentMin);
    expect(sampleReview.comment.length).toBeLessThanOrEqual(BLUEPRINT_LIMITS.review.commentMax);

    const droppedAlert: PriceAlertRecord = {
      alertId: `user-1_${DEFAULT_BOOKS[0].id}`,
      userId: 'user-1',
      userEmail: 'reader@example.com',
      bookId: DEFAULT_BOOKS[0].id,
      bookTitle: DEFAULT_BOOKS[0].title,
      priceAtAlert: DEFAULT_BOOKS[0].price + 40,
      createdAt: '2026-04-01T00:00:00Z',
      updatedAt: '2026-04-01T00:00:00Z',
      isActive: true,
    };
    const activeDrops = computeActivePriceDrops([droppedAlert], DEFAULT_BOOKS);
    expect(activeDrops).toHaveLength(1);
    expect(activeDrops[0].savings).toBe(40);

    const recs = computePersonalizedRecommendations({
      catalogBooks: DEFAULT_BOOKS,
      wishlistIds: new Set<string>([DEFAULT_BOOKS[0].id]),
      recentlyViewedBooks: [],
      orders: [],
      priceAlerts: [droppedAlert],
      preferredCategories: [DEFAULT_BOOKS[1].category],
      maxResults: 4,
    });
    expect(recs.items.length).toBeGreaterThan(0);

    expect(BLUEPRINT_LIMITS.subscriber.emailPattern.test('reader@example.com')).toBe(true);
    expect(BLUEPRINT_LIMITS.subscriber.emailPattern.test('invalid-email')).toBe(false);

    const sampleEnquiry: CspEnquiryRecord = {
      enquiryId: 'CSP-12345678',
      userId: 'user-1',
      customerName: 'Bikram Customer',
      customerPhone: '+91 9876543210',
      customerEmail: 'reader@example.com',
      serviceId: STORE_SERVICES[0].id,
      serviceTitle: STORE_SERVICES[0].title,
      notes: 'Need AEPS cash withdrawal and PAN card correction help.',
      status: 'new',
      adminNote: '',
      createdAt: '2026-04-10T10:00:00Z',
      updatedAt: '2026-04-10T10:00:00Z',
    };
    expect(BLUEPRINT_LIMITS.cspEnquiry.idPattern.test(sampleEnquiry.enquiryId)).toBe(true);
    expect(BLUEPRINT_LIMITS.cspEnquiry.customerPhonePattern.test(sampleEnquiry.customerPhone)).toBe(true);
  });

  it('16-18. Mobile Responsiveness, PWA Functionality & Google Sites Export: validates HTML meta, PWA manifest/icons, and safe standalone export', () => {
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(indexHtml).toContain('name="viewport"');
    expect(indexHtml).toContain('width=device-width, initial-scale=1.0');
    expect(indexHtml).toContain('name="theme-color" content="#1e1b4b"');

    const viteConfig = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    expect(viteConfig).toContain("short_name: 'Bikram PDF'");
    expect(viteConfig).toContain("display: 'standalone'");
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/pwa-192x192.png'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/pwa-512x512.png'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'public/pwa-maskable-512x512.png'))).toBe(true);

    const booksWithDraftAndPrivateUrl: BookItem[] = [
      {
        ...DEFAULT_BOOKS[0],
        pdfUrl: 'https://storage.googleapis.com/private_pdfs/paid-secret.pdf',
        description: 'Safe description </script><script>evil()</script>',
      },
      {
        ...DEFAULT_BOOKS[1],
        id: 'draft-hidden-book',
        title: 'Internal Unpublished Book',
        isPublished: false,
      },
    ];

    const html = buildFixedGoogleSitesHtml(
      booksWithDraftAndPrivateUrl,
      DEFAULT_PAYMENT_SETTINGS
    );

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain(DEFAULT_BOOKS[0].title);
    expect(html).not.toContain('Internal Unpublished Book');
    expect(html).not.toContain('paid-secret.pdf');
    expect(html).not.toContain('</script><script>evil()');
    expect(html).toContain('\\u003c/script>');
  });
});


