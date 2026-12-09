import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  OrderRecord,
  PromoCodeRecord,
  convertCloudShareUrl,
  evaluateOrderDownloadEligibility,
  normalizeHttpsUrl,
  resolveAuthoritativeOrderPricing,
} from '../data/storeData';
import {
  PHASE_1_AUDIT_SECURITY_CASES,
  verifyDirtyDozenSpecs,
} from '../../firestore.rules.test';

const SAMPLE_CATALOG: BookItem[] = [
  {
    id: 'wbcs-prelims-2026',
    title: 'WBCS Prelims 2026 Complete Master Guide',
    category: 'Govt Exams',
    price: 149,
    mrp: 299,
    rating: 4.9,
    pages: 420,
    theme: 'cover-indigo',
    payuUrl: '',
    description: 'Comprehensive guide for WBCS Prelims.',
    isPublished: true,
  },
  {
    id: 'banking-csp-handbook',
    title: 'CSP & Digital Banking Operations Handbook',
    category: 'Banking & CSP',
    price: 99,
    mrp: 199,
    rating: 4.8,
    pages: 185,
    theme: 'cover-emerald',
    payuUrl: '',
    description: 'Practical handbook for CSP operators.',
    isPublished: true,
  },
  {
    id: 'draft-unpublished-book',
    title: 'Unpublished Draft Book',
    category: 'Online Services',
    price: 79,
    mrp: 149,
    rating: 4.5,
    pages: 110,
    theme: 'cover-amber',
    payuUrl: '',
    description: 'Should not be purchasable while unpublished.',
    isPublished: false,
  },
];

describe('Phase 1 Audit & Stabilization — Security & Business Logic Suite', () => {
  describe('1. Client Validation Limits and Multi-Item Order Pricing', () => {
    it('maintains valid blueprint limit constants for orders and catalog items', () => {
      expect(BLUEPRINT_LIMITS.order.maxItems).toBeGreaterThanOrEqual(1);
      expect(BLUEPRINT_LIMITS.order.defaultMaxDownloads).toBeGreaterThanOrEqual(1);
      expect(BLUEPRINT_LIMITS.order.maxAllowedDownloads).toBe(100);
      expect(BLUEPRINT_LIMITS.book.idMax).toBeGreaterThan(0);
      expect(BLUEPRINT_LIMITS.book.titleMax).toBeGreaterThan(0);
    });

    it('ignores tampered client prices, deduplicates multi-item orders, and skips unpublished books', () => {
      const requestedWithTamperedPrices = [
        { id: 'wbcs-prelims-2026', title: 'Hacked Title', price: 1, pages: 5 },
        { id: 'banking-csp-handbook', title: 'Hacked 2', price: -999, pages: 0 },
        // Duplicate item ID should be deduplicated
        { id: 'wbcs-prelims-2026', title: 'Duplicate', price: 1, pages: 5 },
      ];

      const promo: PromoCodeRecord = {
        code: 'WELCOME20',
        discountType: 'percent',
        discountValue: 20,
        minOrderAmount: 200,
        maxDiscountAmount: 40,
        description: '20% off up to ₹40',
        isActive: true,
      };

      const clientPricing = resolveAuthoritativeOrderPricing({
        requestedItems: [
          ...requestedWithTamperedPrices,
          // Client skips unpublished catalog items
          { id: 'draft-unpublished-book', title: 'Unpublished', price: 10, pages: 10 },
        ],
        catalogBooks: SAMPLE_CATALOG,
        promo,
      });

      expect(clientPricing.items).toHaveLength(2);
      expect(clientPricing.subtotalAmount).toBe(248); // 149 + 99
      expect(clientPricing.discountAmount).toBe(40); // 20% of 248 = 50 -> capped at 40
      expect(clientPricing.totalAmount).toBe(208);
    });
  });

  describe('4. Protected PDF Delivery Authorization & Download Quota', () => {
    const baseVerifiedOrder: OrderRecord = {
      orderId: 'BP-555666',
      userId: 'cust-verified-1',
      customerName: 'Asha Roy',
      customerPhone: '9876543210',
      customerEmail: 'asha@example.com',
      paymentMethod: 'UPI',
      paymentStatus: 'verified',
      utrReference: '412345678901',
      items: [{ id: 'wbcs-prelims-2026', title: 'WBCS Prelims 2026', price: 149, pages: 420 }],
      totalAmount: 149,
      status: 'verified_delivered',
      pdfDeliveryLink: 'https://example.com/private/wbcs-2026.pdf',
      downloadCount: 2,
      maxDownloads: 5,
      adminNote: 'Verified UTR',
      createdAt: '2026-03-01T10:00:00.000Z',
    };

    it('blocks non-owners, unverified manual UTR orders, and exhausted quotas while allowing admin override', () => {
      // Non-owner blocked
      const nonOwner = evaluateOrderDownloadEligibility({
        requesterUid: 'attacker-uid',
        emailVerified: true,
        isAdmin: false,
        order: baseVerifiedOrder,
      });
      expect(nonOwner.allowed).toBe(false);
      expect(nonOwner.code).toBe('forbidden_owner');

      // Manual UTR submitted but not yet verified by admin -> blocked
      const unverifiedUtrClient = evaluateOrderDownloadEligibility({
        requesterUid: 'cust-verified-1',
        emailVerified: true,
        isAdmin: false,
        order: {
          ...baseVerifiedOrder,
          paymentStatus: 'submitted',
          status: 'pending_verification',
        },
      });
      expect(unverifiedUtrClient.allowed).toBe(false);
      expect(unverifiedUtrClient.code).toBe('payment_unverified');

      // Download quota exhausted for customer -> blocked, but allowed for admin
      const exhaustedCustomer = evaluateOrderDownloadEligibility({
        requesterUid: 'cust-verified-1',
        emailVerified: true,
        isAdmin: false,
        order: {
          ...baseVerifiedOrder,
          downloadCount: 5,
          maxDownloads: 5,
        },
      });
      expect(exhaustedCustomer.allowed).toBe(false);
      expect(exhaustedCustomer.code).toBe('quota_exceeded');

      const adminOverride = evaluateOrderDownloadEligibility({
        requesterUid: 'admin-uid',
        emailVerified: true,
        isAdmin: true,
        order: {
          ...baseVerifiedOrder,
          downloadCount: 5,
          maxDownloads: 5,
        },
      });
      expect(adminOverride.allowed).toBe(true);
      expect(adminOverride.code).toBe('ok');
    });
  });

  describe('5. Cloud Share URL Converter (Alternative PDF Upload Solution)', () => {
    it('automatically converts Google Drive and Dropbox share links to direct download URLs', () => {
      const driveShare =
        'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123456/view?usp=sharing';
      const convertedDrive = convertCloudShareUrl(driveShare);
      expect(convertedDrive.wasConverted).toBe(true);
      expect(convertedDrive.provider).toBe('google_drive');
      expect(convertedDrive.directUrl).toBe(
        'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUvWxYz123456'
      );
      expect(normalizeHttpsUrl(driveShare)).toBe(
        'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUvWxYz123456'
      );

      const dropboxShare = 'https://www.dropbox.com/s/xyz987654/wbcs-guide.pdf?dl=0';
      const convertedDropbox = convertCloudShareUrl(dropboxShare);
      expect(convertedDropbox.wasConverted).toBe(true);
      expect(convertedDropbox.provider).toBe('dropbox');
      expect(convertedDropbox.directUrl).toContain('dl=1');
    });
  });

  describe('6. Firestore & Storage Security Rules Invariants', () => {
    it('verifies Dirty Dozen + Phase 1-6 security test cases and static rules invariants', () => {
      expect(verifyDirtyDozenSpecs()).toBe(true);
      expect(PHASE_1_AUDIT_SECURITY_CASES).toHaveLength(2);

      const firestoreRulesText = readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8');
      expect(firestoreRulesText).toContain('function isValidOrderItem(item)');
      expect(firestoreRulesText).toContain('isValidOrderItem(data.items[0])');
      expect(firestoreRulesText).toContain(
        'isValidOrderItem(data.items[data.items.size() - 1])'
      );
      expect(firestoreRulesText).toContain('match /{document=**}');
      expect(firestoreRulesText).toContain('allow read, write: if false;');

      const storageRulesText = readFileSync(resolve(process.cwd(), 'storage.rules'), 'utf8');
      expect(storageRulesText).toContain('match /private_pdfs/{bookId}/{fileName}');
      expect(storageRulesText).toContain('allow read: if isStorageAdmin();');
    });
  });
});
