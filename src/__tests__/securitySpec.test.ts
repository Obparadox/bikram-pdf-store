import { describe, it, expect } from 'vitest';
import {
  DIRTY_DOZEN_TEST_CASES,
  PHASE_3_SECURITY_CASES,
  PHASE_4_SECURITY_CASES,
  PHASE_5_SECURITY_CASES,
  PHASE_6_SECURITY_CASES,
  verifyDirtyDozenSpecs,
} from '../../firestore.rules.test';
import { BLUEPRINT_LIMITS } from '../data/storeData';

describe('Firestore Dirty Dozen & Phase 3-6 security spec & blueprint alignment', () => {
  it('defines all 12 Dirty Dozen plus Phase 3-6 adversarial specs expecting PERMISSION_DENIED', () => {
    expect(DIRTY_DOZEN_TEST_CASES).toHaveLength(12);
    expect(PHASE_3_SECURITY_CASES).toHaveLength(4);
    expect(PHASE_3_SECURITY_CASES.map((tc) => tc.id)).toEqual([13, 14, 15, 16]);
    expect(PHASE_4_SECURITY_CASES).toHaveLength(4);
    expect(PHASE_4_SECURITY_CASES.map((tc) => tc.id)).toEqual([17, 18, 19, 20]);
    expect(PHASE_5_SECURITY_CASES).toHaveLength(2);
    expect(PHASE_5_SECURITY_CASES.map((tc) => tc.id)).toEqual([21, 22]);
    expect(PHASE_6_SECURITY_CASES).toHaveLength(2);
    expect(PHASE_6_SECURITY_CASES.map((tc) => tc.id)).toEqual([23, 24]);
    expect(verifyDirtyDozenSpecs()).toBe(true);
  });

  it('has negative/oversized payload in test case #3 exceeding BLUEPRINT_LIMITS', () => {
    const tc3 = DIRTY_DOZEN_TEST_CASES.find((t) => t.id === 3);
    expect(tc3).toBeDefined();
    expect(Number(tc3?.payload?.price)).toBeLessThan(1);
    expect(String(tc3?.payload?.description || '').length).toBeGreaterThan(
      BLUEPRINT_LIMITS.book.descriptionMax
    );
  });

  it('has unbounded items payload in test case #9 exceeding order maxItems', () => {
    const tc9 = DIRTY_DOZEN_TEST_CASES.find((t) => t.id === 9);
    expect(tc9).toBeDefined();
    const items = tc9?.payload?.items as unknown[];
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBeGreaterThan(BLUEPRINT_LIMITS.order.maxItems);
  });

  it('verifies promo regex, pattern limits, private asset paths, cart cap, CSP enquiry schema, and phone validation match blueprint', () => {
    expect(BLUEPRINT_LIMITS.promo.codePattern.test('WELCOME10')).toBe(true);
    expect(BLUEPRINT_LIMITS.promo.codePattern.test('welcome10')).toBe(false);
    expect(BLUEPRINT_LIMITS.order.orderIdPattern.test('BP-123456')).toBe(true);
    expect(BLUEPRINT_LIMITS.order.orderIdPattern.test('BP-12345678')).toBe(true);
    expect(BLUEPRINT_LIMITS.order.orderIdPattern.test('BP-12')).toBe(false);
    expect(BLUEPRINT_LIMITS.user.cartMax).toBe(20);

    expect(BLUEPRINT_LIMITS.cspEnquiry.idPattern.test('CSP-12345678')).toBe(true);
    expect(BLUEPRINT_LIMITS.cspEnquiry.statuses).toEqual([
      'new',
      'in_progress',
      'resolved',
      'closed',
    ]);
    expect(BLUEPRINT_LIMITS.cspEnquiry.customerPhonePattern.test('+91 96415 70914')).toBe(true);
    expect(BLUEPRINT_LIMITS.cspEnquiry.customerPhonePattern.test('999')).toBe(false);

    expect(
      BLUEPRINT_LIMITS.bookAsset.storagePathPattern.test('private_pdfs/book-1/guide.pdf')
    ).toBe(true);
    expect(
      BLUEPRINT_LIMITS.bookAsset.storagePathPattern.test('public_samples/book-1/guide.pdf')
    ).toBe(false);

    expect(
      BLUEPRINT_LIMITS.book.sampleStoragePathPattern.test('public_samples/book-1/preview.pdf')
    ).toBe(true);
    expect(
      BLUEPRINT_LIMITS.book.sampleStoragePathPattern.test('private_pdfs/book-1/secret.pdf')
    ).toBe(false);

    expect(BLUEPRINT_LIMITS.user.phonePattern.test('9641570914')).toBe(true);
    expect(BLUEPRINT_LIMITS.user.phonePattern.test('+91 9641570914')).toBe(true);
    expect(BLUEPRINT_LIMITS.user.phonePattern.test('')).toBe(true);
    expect(BLUEPRINT_LIMITS.user.phonePattern.test('123')).toBe(false);
  });
});

