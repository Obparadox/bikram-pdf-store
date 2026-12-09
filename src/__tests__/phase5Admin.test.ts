import { describe, expect, it } from 'vitest';
import {
  BookItem,
  OrderRecord,
  PromoCodeRecord,
  isOrderPaymentVerified,
} from '../data/storeData';
import {
  buildSafeCsv,
  computeVerifiedSalesAnalytics,
  paginateItems,
  resolveDateRangeBounds,
  sanitizeCsvCell,
  withinDateRange,
} from '../utils/adminAnalytics';

const SAMPLE_BOOKS: BookItem[] = [
  {
    id: 'book-ssc',
    title: 'SSC Maths Formula Handbook',
    category: 'Govt Exams',
    price: 99,
    mrp: 199,
    rating: 4.9,
    pages: 120,
    theme: 'cover-indigo',
    payuUrl: '',
    description: 'Complete SSC formula sheets',
    download_count: 14,
  },
  {
    id: 'book-csp',
    title: 'Banking CSP Field Guide',
    category: 'Banking & CSP',
    price: 150,
    mrp: 299,
    rating: 4.8,
    pages: 90,
    theme: 'cover-emerald',
    payuUrl: '',
    description: 'CSP portal workflows and KYC checklist',
    download_count: 8,
  },
];

const SAMPLE_PROMOS: PromoCodeRecord[] = [
  {
    code: 'WELCOME10',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 49,
    maxDiscountAmount: 50,
    description: '10% off orders ₹49+',
    isActive: true,
  },
];

function makeOrder(overrides: Partial<OrderRecord> & { orderId: string }): OrderRecord {
  return {
    userId: 'user-1',
    createdAt: '2026-11-10T10:00:00.000Z',
    customerName: 'Aarav Sen',
    customerPhone: '9876543210',
    paymentMethod: 'PayU',
    utrReference: 'TXN100',
    items: [{ id: 'book-ssc', title: 'SSC Maths Formula Handbook', price: 99, pages: 120 }],
    subtotalAmount: 99,
    discountCode: '',
    discountAmount: 0,
    totalAmount: 99,
    status: 'verified_delivered',
    paymentStatus: 'verified',
    pdfDeliveryLink: '',
    adminNote: '',
    ...overrides,
  };
}

describe('Phase 5 Admin Analytics, Date Filtering, CSV Safety & Pagination', () => {
  it('calculates verified revenue strictly from verified + delivered orders and excludes submitted/unpaid/failed/refunded', () => {
    const orders: OrderRecord[] = [
      // Verified PayU order with promo
      makeOrder({
        orderId: 'BP-10000001',
        paymentMethod: 'PayU',
        subtotalAmount: 249,
        discountCode: 'WELCOME10',
        discountAmount: 25,
        totalAmount: 224,
        items: [
          { id: 'book-ssc', title: 'SSC Maths Formula Handbook', price: 99, pages: 120 },
          { id: 'book-csp', title: 'Banking CSP Field Guide', price: 150, pages: 90 },
        ],
        status: 'verified_delivered',
        paymentStatus: 'verified',
      }),
      // Verified legacy delivered order (without explicit paymentStatus field)
      makeOrder({
        orderId: 'BP-10000002',
        paymentMethod: 'UPI',
        totalAmount: 99,
        status: 'verified_delivered',
        paymentStatus: undefined,
      }),
      // Unverified submitted UPI UTR — must NOT be counted in verified revenue
      makeOrder({
        orderId: 'BP-10000003',
        paymentMethod: 'UPI',
        totalAmount: 500,
        status: 'pending_verification',
        paymentStatus: 'submitted',
      }),
      // Initiated unpaid PayU session — must NOT be counted
      makeOrder({
        orderId: 'BP-10000004',
        paymentMethod: 'PayU',
        totalAmount: 400,
        status: 'pending_verification',
        paymentStatus: 'unpaid',
      }),
      // Failed payment — must NOT be counted
      makeOrder({
        orderId: 'BP-10000005',
        paymentMethod: 'PayU',
        totalAmount: 300,
        status: 'pending_verification',
        paymentStatus: 'failed',
      }),
      // Refunded + cancelled — must NOT be counted
      makeOrder({
        orderId: 'BP-10000006',
        paymentMethod: 'UPI',
        totalAmount: 250,
        status: 'cancelled',
        paymentStatus: 'refunded',
      }),
    ];

    expect(isOrderPaymentVerified(orders[0])).toBe(true);
    expect(isOrderPaymentVerified(orders[1])).toBe(true);
    expect(isOrderPaymentVerified(orders[2])).toBe(false);
    expect(isOrderPaymentVerified(orders[3])).toBe(false);
    expect(isOrderPaymentVerified(orders[4])).toBe(false);
    expect(isOrderPaymentVerified(orders[5])).toBe(false);

    const analytics = computeVerifiedSalesAnalytics(
      orders,
      SAMPLE_BOOKS,
      SAMPLE_PROMOS,
      { preset: 'all' }
    );

    expect(analytics.totalOrdersInRange).toBe(6);
    expect(analytics.verifiedOrdersCount).toBe(2);
    expect(analytics.verifiedRevenue).toBe(323); // 224 + 99 ONLY
    expect(analytics.averageVerifiedOrderValue).toBe(162); // Math.round(323 / 2)
    expect(analytics.pendingVerificationCount).toBe(2); // BP-10000003 & BP-10000004
    expect(analytics.pendingVerificationAmount).toBe(900);
    expect(analytics.failedOrRefundedCount).toBe(2);
    expect(analytics.failedOrRefundedAmount).toBe(550);
    expect(analytics.totalCatalogDownloads).toBe(22);

    const payuRow = analytics.byMethod.find((m) => m.method === 'PayU');
    expect(payuRow?.verifiedCount).toBe(1);
    expect(payuRow?.verifiedRevenue).toBe(224);
    expect(payuRow?.pendingCount).toBe(1);
    expect(payuRow?.failedOrRefundedCount).toBe(1);

    const upiRow = analytics.byMethod.find((m) => m.method === 'UPI');
    expect(upiRow?.verifiedCount).toBe(1);
    expect(upiRow?.verifiedRevenue).toBe(99);
    expect(upiRow?.pendingCount).toBe(1);
    expect(upiRow?.failedOrRefundedCount).toBe(1);

    const promoRow = analytics.promoPerformance.find((p) => p.code === 'WELCOME10');
    expect(promoRow?.verifiedRedemptions).toBe(1);
    expect(promoRow?.verifiedDiscountGiven).toBe(25);
    expect(promoRow?.verifiedRevenueGenerated).toBe(224);

    expect(analytics.topBooks[0]?.bookId).toBe('book-ssc');
    expect(analytics.topBooks[0]?.verifiedUnits).toBe(2);
    expect(analytics.dailySeries).toHaveLength(1);
  });

  it('filters records accurately across preset and custom date ranges', () => {
    const nowMs = new Date('2026-11-17T12:00:00.000Z').getTime();
    expect(withinDateRange('2026-11-15T08:00:00.000Z', { preset: '7d' }, nowMs)).toBe(true);
    expect(withinDateRange('2026-11-01T08:00:00.000Z', { preset: '7d' }, nowMs)).toBe(false);
    expect(withinDateRange('2026-11-01T08:00:00.000Z', { preset: '30d' }, nowMs)).toBe(true);
    expect(
      withinDateRange(
        '2026-11-05T12:00:00.000Z',
        { preset: 'custom', customFrom: '2026-11-01', customTo: '2026-11-10' },
        nowMs
      )
    ).toBe(true);
    expect(
      withinDateRange(
        '2026-11-12T12:00:00.000Z',
        { preset: 'custom', customFrom: '2026-11-01', customTo: '2026-11-10' },
        nowMs
      )
    ).toBe(false);

    const bounds = resolveDateRangeBounds({ preset: 'all' }, nowMs);
    expect(bounds).toEqual({ startMs: null, endMs: null });
  });

  it('escapes RFC 4180 CSV delimiters and neutralizes spreadsheet formula injection', () => {
    expect(sanitizeCsvCell('=cmd|calc')).toBe("'=cmd|calc");
    expect(sanitizeCsvCell('+12345')).toBe("'+12345");
    expect(sanitizeCsvCell('-SUM(A1:A2)')).toBe("'-SUM(A1:A2)");
    expect(sanitizeCsvCell('@evil')).toBe("'@evil");
    expect(sanitizeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');

    const csv = buildSafeCsv(
      ['OrderID', 'Customer', 'Amount'],
      [
        ['BP-1', '=HYPERLINK("http://bad")', 199],
        ['BP-2', 'Rohan, Das', 99],
      ]
    );
    expect(csv).toBe(
      'OrderID,Customer,Amount\nBP-1,"\'=HYPERLINK(""http://bad"")",199\nBP-2,"Rohan, Das",99'
    );
  });

  it('paginates item collections cleanly with boundary clamping', () => {
    const items = Array.from({ length: 23 }, (_, i) => i + 1);
    const page1 = paginateItems(items, 1, 10);
    expect(page1.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(page1.totalPages).toBe(3);
    expect(page1.startIndex).toBe(1);
    expect(page1.endIndex).toBe(10);

    const pageLast = paginateItems(items, 99, 10);
    expect(pageLast.page).toBe(3);
    expect(pageLast.items).toEqual([21, 22, 23]);
    expect(pageLast.startIndex).toBe(21);
    expect(pageLast.endIndex).toBe(23);

    const empty = paginateItems([], 2, 10);
    expect(empty.page).toBe(1);
    expect(empty.totalPages).toBe(1);
    expect(empty.startIndex).toBe(0);
    expect(empty.endIndex).toBe(0);
  });
});
