import { describe, expect, it } from 'vitest';
import {
  BookItem,
  PromoCodeRecord,
  buildUpiUri,
  calculatePromoDiscount,
  generateUniqueOrderId,
  resolveAuthoritativeOrderPricing,
  sanitizeBookForPublicCache,
} from '../data/storeData';

describe('Phase 4 E-commerce Engine: Pricing, Promos, UPI Helpers & Public Cache Sanitization', () => {
  const catalogBooks: BookItem[] = [
    {
      id: 'book-1',
      title: 'SSC & Govt Exam Quick Maths Notes',
      category: 'Govt Exams',
      price: 79,
      mrp: 149,
      rating: 4.9,
      pages: 112,
      theme: 'cover-indigo',
      payuUrl: '',
      description: 'Quick Maths revision notes.',
      isPublished: true,
    },
    {
      id: 'book-2',
      title: 'IIBF BC/BF & CSP Operations Guide',
      category: 'Banking & CSP',
      price: 99,
      mrp: 199,
      rating: 4.8,
      pages: 88,
      theme: 'cover-emerald',
      payuUrl: '',
      description: 'Complete CSP operations guide.',
      isPublished: true,
    },
  ];

  const promoWelcome10: PromoCodeRecord = {
    code: 'WELCOME10',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 49,
    maxDiscountAmount: 50,
    description: '10% off up to ₹50',
    isActive: true,
  };

  describe('Catalog-authoritative pricing & promo validation', () => {
    it('overrides tampered client prices and deduplicates identical book IDs', () => {
      const result = resolveAuthoritativeOrderPricing({
        requestedItems: [
          { id: 'book-1', title: 'Hacked Title', price: 1, pages: 1 },
          { id: 'book-1', title: 'Duplicate Copy', price: 1, pages: 1 },
          { id: 'book-2', title: 'Tampered', price: 2, pages: 5 },
        ],
        catalogBooks,
        promo: promoWelcome10,
      });

      expect(result.items).toHaveLength(2);
      expect(result.subtotalAmount).toBe(178);
      expect(result.discountCode).toBe('WELCOME10');
      expect(result.discountAmount).toBe(18);
      expect(result.totalAmount).toBe(160);
    });

    it('rejects inactive and below-minimum promos cleanly', () => {
      const inactive = calculatePromoDiscount({ ...promoWelcome10, isActive: false }, 178);
      expect(inactive.valid).toBe(false);
      expect(inactive.discountAmount).toBe(0);

      const belowMin = calculatePromoDiscount({ ...promoWelcome10, minOrderAmount: 200 }, 79);
      expect(belowMin.valid).toBe(false);
      expect(belowMin.discountAmount).toBe(0);
    });
  });

  describe('UPI reconciliation helper & public cache sanitization', () => {
    it('appends tr transaction reference parameter to UPI URIs and generates valid order IDs', () => {
      const orderId = generateUniqueOrderId();
      expect(orderId).toMatch(/^BP-[0-9]{8}$/);

      const uri = buildUpiUri({
        upiId: '9641570914@ybl',
        merchantName: 'Bikram Purkait Digital Store',
        amount: 149,
        note: `${orderId} PDF Store`,
        tr: orderId,
      });

      expect(uri).toContain(`&tr=${orderId}`);
      expect(uri).toContain('&am=149.00');
    });

    it('strips sensitive pdfUrl and createdBy fields before storing public cache entries', () => {
      const unsafeBook: BookItem = {
        id: 'book-1',
        title: 'Secret Guide',
        category: 'Govt Exams',
        price: 79,
        mrp: 149,
        rating: 4.9,
        pages: 100,
        theme: 'cover-indigo',
        payuUrl: '',
        pdfUrl: 'https://private.example/secret-full-edition.pdf',
        createdBy: 'uid-admin',
        description: 'Sample description',
      };
      const sanitized = sanitizeBookForPublicCache(unsafeBook);
      expect(sanitized.pdfUrl).toBeUndefined();
      expect(sanitized.createdBy).toBeUndefined();
      expect(sanitized.title).toBe('Secret Guide');
    });
  });
});
