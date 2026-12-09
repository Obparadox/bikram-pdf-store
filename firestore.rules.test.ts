/**
 * Payload-First Security Test Suite for Bikram PDF 2.0 (Phase 3)
 * Evaluates the "Dirty Dozen" and Phase 3 backend/private-asset adversarial payloads
 * against the Firestore security rule invariants.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: {
    uid: string | null;
    email?: string;
    emailVerified?: boolean;
  };
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TEST_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unverified Admin Email Spoof',
    collectionPath: 'books/book-spoof',
    operation: 'create',
    actor: { uid: 'attacker-1', email: 'adssub00@gmail.com', emailVerified: false },
    payload: { id: 'book-spoof', title: 'Fake Book', price: 99 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Book',
    collectionPath: 'books/book-shadow',
    operation: 'create',
    actor: { uid: 'admin-1', email: 'adssub00@gmail.com', emailVerified: true },
    payload: { id: 'book-shadow', title: 'Test', ghostField: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Negative Price & Oversized Description',
    collectionPath: 'books/book-bad-price',
    operation: 'create',
    actor: { uid: 'admin-1', email: 'adssub00@gmail.com', emailVerified: true },
    payload: { id: 'book-bad-price', title: 'Test', price: -50, description: 'a'.repeat(1300) },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Path Variable ID Poisoning',
    collectionPath: `orders/${'x'.repeat(180)}`,
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { orderId: 'BP-123456', userId: 'cust-1' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Order Identity Spoofing',
    collectionPath: 'orders/BP-123456',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { orderId: 'BP-123456', userId: 'victim-uid', totalAmount: 79 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Customer Admin-Field Injection on Order Create',
    collectionPath: 'orders/BP-654321',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      orderId: 'BP-654321',
      userId: 'cust-1',
      status: 'verified_delivered',
      pdfDeliveryLink: 'https://evil.example/file.pdf',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Terminal Order State Mutation by Customer',
    collectionPath: 'orders/BP-111111',
    operation: 'update',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { status: 'cancelled', totalAmount: 1 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Forged Past Timestamp on Create',
    collectionPath: 'orders/BP-222222',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { orderId: 'BP-222222', userId: 'cust-1', createdAt: '2020-01-01T00:00:00.000Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unbounded Array on Order Items',
    collectionPath: 'orders/BP-333333',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      orderId: 'BP-333333',
      userId: 'cust-1',
      items: Array.from({ length: 25 }, (_, i) => ({
        id: `b-${i}`,
        title: 'Book',
        price: 10,
        pages: 10,
      })),
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'PII Subscriber Collection Enumeration',
    collectionPath: 'subscribers',
    operation: 'list',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'User Profile Role Self-Escalation',
    collectionPath: 'users/cust-1',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { uid: 'cust-1', role: 'admin', displayName: 'Attacker' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Store Payment Config Hijack',
    collectionPath: 'store_config/payment',
    operation: 'update',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { upiId: 'attacker@ybl' },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export const PHASE_3_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 13,
    name: 'Private Book Asset Read by Customer',
    collectionPath: 'book_assets/book-1',
    operation: 'get',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Client Payment Transaction Ledger Forgery',
    collectionPath: 'payment_transactions/tx-forged-1',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { txId: 'tx-forged-1', orderId: 'BP-123456', userId: 'cust-1', status: 'verified' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Forged Verified PaymentStatus on Order Create',
    collectionPath: 'orders/BP-777888',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      orderId: 'BP-777888',
      userId: 'cust-1',
      status: 'pending_verification',
      paymentStatus: 'verified',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 16,
    name: 'Unauthorized Delegated Admin Creation',
    collectionPath: 'admins/cust-2',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { uid: 'cust-2', email: 'cust2@example.com' },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export const PHASE_4_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 17,
    name: 'Client Payment Event Audit Forgery',
    collectionPath: 'payment_events/evt-fake-1',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      eventId: 'evt-fake-1',
      orderId: 'BP-123456',
      userId: 'cust-1',
      eventType: 'admin_payment_verified',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 18,
    name: 'Customer Self-Verification of PaymentStatus on Update',
    collectionPath: 'orders/BP-123456',
    operation: 'update',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { paymentStatus: 'verified', status: 'verified_delivered' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 19,
    name: 'Unbounded CartIds Injection on User Profile',
    collectionPath: 'users/cust-1',
    operation: 'update',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      cartIds: Array.from({ length: 25 }, (_, i) => `book-${i}`),
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 20,
    name: 'Customer Order IdempotencyKey & Total Mutation',
    collectionPath: 'orders/BP-123456',
    operation: 'update',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: { totalAmount: 1, idempotencyKey: 'hijacked-key' },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export const PHASE_5_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 21,
    name: 'Customer Spoofing Resolved Status on CSP Enquiry Create',
    collectionPath: 'csp_enquiries/CSP-123456',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      enquiryId: 'CSP-123456',
      userId: 'cust-1',
      status: 'resolved',
      adminNote: 'Self approved',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 22,
    name: 'Unauthorized Cross-User CSP Enquiry Enumeration',
    collectionPath: 'csp_enquiries',
    operation: 'list',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export const PHASE_6_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 23,
    name: 'Unbounded RecentlyViewedIds Injection on User Profile',
    collectionPath: 'users/cust-1',
    operation: 'update',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      recentlyViewedIds: Array.from({ length: 16 }, (_, i) => `book-${i}`),
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 24,
    name: 'Role Escalation Mixed With Email Notification Preference Update',
    collectionPath: 'users/cust-1',
    operation: 'update',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      emailOrderUpdates: true,
      role: 'admin',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export const PHASE_1_AUDIT_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 25,
    name: 'Second Order Line-Item Negative Price Poisoning',
    collectionPath: 'orders/BP-888999',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      orderId: 'BP-888999',
      userId: 'cust-1',
      items: [
        { id: 'book-1', title: 'Valid Book', price: 99, pages: 120 },
        { id: 'book-2', title: 'Poisoned Second Item', price: -500, pages: 100 },
      ],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 26,
    name: 'Trailing Order Line-Item Shadow Key Injection',
    collectionPath: 'orders/BP-889000',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      orderId: 'BP-889000',
      userId: 'cust-1',
      items: [
        { id: 'book-1', title: 'Valid Book', price: 99, pages: 120 },
        { id: 'book-2', title: 'Valid Book 2', price: 99, pages: 120 },
        { id: 'book-3', title: 'Shadow Item', price: 99, pages: 120, injectedAdminFlag: true },
      ],
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export const AI_STUDIO_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 27,
    name: 'Non-Admin Read Attempt on Private AI Product Studio Draft',
    collectionPath: 'product_studio_drafts/studio-123456',
    operation: 'get',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 28,
    name: 'Non-Admin List Attempt on AI Product Studio Drafts',
    collectionPath: 'product_studio_drafts',
    operation: 'list',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 29,
    name: 'Unverified Email Admin Create Attempt on AI Product Studio Draft',
    collectionPath: 'product_studio_drafts/studio-999999',
    operation: 'create',
    actor: { uid: 'attacker-2', email: 'adssub00@gmail.com', emailVerified: false },
    payload: {
      draftId: 'studio-999999',
      status: 'draft_ready',
      sourceType: 'local_upload',
      fileName: 'hack.pdf',
      isPublished: false,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export const HOMEPAGE_BANNER_SECURITY_CASES: SecurityTestCase[] = [
  {
    id: 30,
    name: 'Non-Admin Create Attempt on Homepage Banner',
    collectionPath: 'homepage_banners/banner-spoof-1',
    operation: 'create',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    payload: {
      bannerId: 'banner-spoof-1',
      title: 'Unauthorized Promo',
      ctaLabel: 'Click',
      ctaDestination: '#catalogSection',
      isActive: true,
      sortOrder: 0,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 31,
    name: 'Non-Admin Delete Attempt on Homepage Banner',
    collectionPath: 'homepage_banners/banner-exam-prep',
    operation: 'delete',
    actor: { uid: 'cust-1', email: 'buyer@example.com', emailVerified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 32,
    name: 'Unverified Admin Update Attempt on Homepage Banner',
    collectionPath: 'homepage_banners/banner-exam-prep',
    operation: 'update',
    actor: { uid: 'attacker-3', email: 'adssub00@gmail.com', emailVerified: false },
    payload: { title: 'Spoofed Title' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 33,
    name: 'Shadow Field & JavaScript CTA Injection on Homepage Banner',
    collectionPath: 'homepage_banners/banner-xss-1',
    operation: 'create',
    actor: { uid: 'admin-1', email: 'adssub00@gmail.com', emailVerified: true },
    payload: {
      bannerId: 'banner-xss-1',
      title: 'Promo Banner',
      ctaLabel: 'Open',
      ctaDestination: 'javascript:alert(1)',
      isActive: true,
      sortOrder: 1,
      injectedFlag: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];

export function verifyDirtyDozenSpecs(): boolean {
  if (DIRTY_DOZEN_TEST_CASES.length !== 12) {
    throw new Error('Expected exactly 12 Dirty Dozen security test payloads.');
  }
  return [
    ...DIRTY_DOZEN_TEST_CASES,
    ...PHASE_3_SECURITY_CASES,
    ...PHASE_4_SECURITY_CASES,
    ...PHASE_5_SECURITY_CASES,
    ...PHASE_6_SECURITY_CASES,
    ...PHASE_1_AUDIT_SECURITY_CASES,
    ...AI_STUDIO_SECURITY_CASES,
    ...HOMEPAGE_BANNER_SECURITY_CASES,
  ].every((tc) => tc.expectedResult === 'PERMISSION_DENIED');
}


