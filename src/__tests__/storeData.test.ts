import { describe, it, expect } from 'vitest';
import {
  BookItem,
  DEFAULT_BOOKS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_PROMO_CODES,
  PromoCodeRecord,
  STORE_INFO,
  buildPayuCheckoutUrl,
  calculatePromoDiscount,
  formatWhatsappNumber,
  normalizeHttpsUrl,
  resolveAuthoritativeOrderPricing,
  resolveBookMrp,
  sanitizeBookForPublicCache,
} from '../data/storeData';
import { buildFixedGoogleSitesHtml } from '../utils/exportFixedEmbedHtml';

describe('storeData helpers', () => {
  it('resolves MRP cleanly with fallback when MRP <= price', () => {
    expect(resolveBookMrp({ price: 100, mrp: 199 })).toBe(199);
    expect(resolveBookMrp({ price: 100, mrp: 80 })).toBe(180);
    expect(resolveBookMrp({ price: 100, mrp: 0 })).toBe(180);
  });

  it('formats 10-digit WhatsApp numbers with India 91 prefix and strips non-digits', () => {
    expect(formatWhatsappNumber('96415 70914')).toBe('919641570914');
    expect(formatWhatsappNumber('+91 96415-70914')).toBe('919641570914');
    expect(formatWhatsappNumber('')).toBe(STORE_INFO.whatsappNumber);
  });

  it('strips private pdfUrl and createdBy when sanitizing books for public caches', () => {
    const privateBook: BookItem = {
      ...DEFAULT_BOOKS[0],
      pdfUrl: 'https://storage.example.com/secret-full-ebook.pdf',
      createdBy: 'admin-uid-123',
      samplePdfUrl: 'https://storage.example.com/public-sample.pdf',
      sampleThumbnailUrl: 'https://storage.example.com/public-thumb.jpg',
    };

    const sanitized = sanitizeBookForPublicCache(privateBook);
    expect(sanitized.pdfUrl).toBeUndefined();
    expect(sanitized.createdBy).toBeUndefined();
    expect('pdfUrl' in sanitized).toBe(false);
    expect('createdBy' in sanitized).toBe(false);
    expect(sanitized.samplePdfUrl).toBe(privateBook.samplePdfUrl);
    expect(sanitized.sampleThumbnailUrl).toBe(privateBook.sampleThumbnailUrl);
    expect(sanitized.title).toBe(privateBook.title);
  });

  it('normalizes URLs to HTTPS and preserves template PayU placeholders', () => {
    expect(normalizeHttpsUrl('http://payu.in/pay/TEST')).toBe('https://payu.in/pay/TEST');
    expect(normalizeHttpsUrl('payu.in/pay/TEST')).toBe('https://payu.in/pay/TEST');

    const templated = buildPayuCheckoutUrl({
      baseUrl: 'https://payu.in/pay/TEST?amt={amount}&order={orderId}&name={name}',
      amount: 149,
      orderId: 'BP-123456',
      customerName: 'Asha Roy',
    });
    expect(templated).toContain('amt=149');
    expect(templated).toContain('order=BP-123456');
    expect(templated).toContain('name=Asha%20Roy');
  });
});

describe('calculatePromoDiscount & authoritative pricing', () => {
  const welcomePromo = DEFAULT_PROMO_CODES[0]; // 10% off min 49 max 50
  const flatPromo = DEFAULT_PROMO_CODES[1]; // flat 20 off min 99

  it('computes capped percent discounts correctly', () => {
    const res = calculatePromoDiscount(welcomePromo, 1000);
    expect(res.valid).toBe(true);
    expect(res.discountAmount).toBe(50);
    expect(res.finalAmount).toBe(950);
  });

  it('rejects inactive promos and orders below minimum amount', () => {
    const belowMin = calculatePromoDiscount(flatPromo, 79);
    expect(belowMin.valid).toBe(false);
    expect(belowMin.discountAmount).toBe(0);
    expect(belowMin.finalAmount).toBe(79);

    const inactive: PromoCodeRecord = { ...flatPromo, isActive: false };
    const inactiveRes = calculatePromoDiscount(inactive, 500);
    expect(inactiveRes.valid).toBe(false);
    expect(inactiveRes.finalAmount).toBe(500);
  });

  it('never drops final payable amount below 1 INR', () => {
    const hugeFlat: PromoCodeRecord = {
      ...flatPromo,
      discountValue: 500,
      minOrderAmount: 10,
    };
    const res = calculatePromoDiscount(hugeFlat, 49);
    expect(res.valid).toBe(true);
    expect(res.discountAmount).toBe(48);
    expect(res.finalAmount).toBe(1);
  });

  it('overrides tampered client-supplied prices and titles from catalog books', () => {
    const catalogBooks: BookItem[] = [
      { ...DEFAULT_BOOKS[0], id: 'book-1', title: 'Canonical Maths Notes', price: 79, pages: 112 },
      { ...DEFAULT_BOOKS[1], id: 'book-2', title: 'Canonical Banking Guide', price: 99, pages: 88 },
    ];

    const result = resolveAuthoritativeOrderPricing({
      requestedItems: [
        { id: 'book-1', title: 'Hacked Cheap Title', price: 1, pages: 1 },
        { id: 'book-2', title: 'Tampered', price: 2, pages: 5 },
      ],
      catalogBooks,
      promo: flatPromo, // flat ₹20 off on >= 99
    });

    expect(result.items[0]).toEqual({
      id: 'book-1',
      title: 'Canonical Maths Notes',
      price: 79,
      pages: 112,
    });
    expect(result.items[1]).toEqual({
      id: 'book-2',
      title: 'Canonical Banking Guide',
      price: 99,
      pages: 88,
    });
    expect(result.subtotalAmount).toBe(178);
    expect(result.discountCode).toBe('FLAT20');
    expect(result.discountAmount).toBe(20);
    expect(result.totalAmount).toBe(158);
  });

  it('keeps custom-* manual items while still checking promo rules', () => {
    const result = resolveAuthoritativeOrderPricing({
      requestedItems: [
        { id: 'custom-79', title: 'Custom PayU / UPI Payment', price: 79, pages: 1 },
      ],
      catalogBooks: DEFAULT_BOOKS,
      promo: welcomePromo, // 10% of 79 = 8
    });

    expect(result.subtotalAmount).toBe(79);
    expect(result.discountAmount).toBe(8);
    expect(result.totalAmount).toBe(71);
  });
});

describe('Google Sites export isolation', () => {
  it('excludes unpublished books and private pdfUrl / createdBy fields from exported HTML', () => {
    const secretUrl = 'https://private.example.com/full-paid-ebook-secret.pdf';
    const books: BookItem[] = [
      {
        ...DEFAULT_BOOKS[0],
        pdfUrl: secretUrl,
        createdBy: 'secret-admin-uid',
        isPublished: true,
      },
      {
        ...DEFAULT_BOOKS[1],
        title: 'Hidden Draft Ebook Should Not Export',
        pdfUrl: 'https://private.example.com/draft.pdf',
        isPublished: false,
      },
    ];

    const html = buildFixedGoogleSitesHtml(books, DEFAULT_PAYMENT_SETTINGS);
    expect(html).toContain(DEFAULT_BOOKS[0].title);
    expect(html).not.toContain(secretUrl);
    expect(html).not.toContain('secret-admin-uid');
    expect(html).not.toContain('Hidden Draft Ebook Should Not Export');
  });
});
