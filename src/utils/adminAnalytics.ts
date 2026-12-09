import {
  BookItem,
  OrderRecord,
  PromoCodeRecord,
  isOrderPaymentVerified,
} from '../data/storeData';

export type DateRangePreset = '7d' | '30d' | '90d' | 'all' | 'custom';

export interface DateRangeFilter {
  preset: DateRangePreset;
  customFrom?: string;
  customTo?: string;
}

export interface ChannelRevenueSummary {
  method: OrderRecord['paymentMethod'];
  verifiedCount: number;
  verifiedRevenue: number;
  pendingCount: number;
  failedOrRefundedCount: number;
}

export interface BookSalesSummary {
  bookId: string;
  title: string;
  category: string;
  verifiedUnits: number;
  verifiedRevenue: number;
  downloadCount: number;
}

export interface DailyRevenuePoint {
  dateKey: string;
  label: string;
  verifiedOrders: number;
  verifiedRevenue: number;
}

export interface PromoPerformanceRow {
  code: string;
  verifiedRedemptions: number;
  verifiedDiscountGiven: number;
  verifiedRevenueGenerated: number;
}

export interface VerifiedSalesAnalytics {
  totalOrdersInRange: number;
  verifiedOrdersCount: number;
  verifiedRevenue: number;
  averageVerifiedOrderValue: number;
  pendingVerificationCount: number;
  pendingVerificationAmount: number;
  failedOrRefundedCount: number;
  failedOrRefundedAmount: number;
  totalCatalogDownloads: number;
  byMethod: ChannelRevenueSummary[];
  topBooks: BookSalesSummary[];
  dailySeries: DailyRevenuePoint[];
  promoPerformance: PromoPerformanceRow[];
}

export function resolveDateRangeBounds(
  filter: DateRangeFilter,
  nowMs = Date.now()
): { startMs: number | null; endMs: number | null } {
  if (filter.preset === 'all') {
    return { startMs: null, endMs: null };
  }

  if (filter.preset === 'custom') {
    const startMs = filter.customFrom
      ? new Date(`${filter.customFrom}T00:00:00`).getTime()
      : null;
    const endMs = filter.customTo
      ? new Date(`${filter.customTo}T23:59:59.999`).getTime()
      : null;
    return {
      startMs: startMs !== null && Number.isFinite(startMs) ? startMs : null,
      endMs: endMs !== null && Number.isFinite(endMs) ? endMs : null,
    };
  }

  const days = filter.preset === '7d' ? 7 : filter.preset === '30d' ? 30 : 90;
  return {
    startMs: nowMs - days * 24 * 60 * 60 * 1000,
    endMs: nowMs,
  };
}

export function withinDateRange(
  isoDate: string | undefined,
  filter: DateRangeFilter,
  nowMs = Date.now()
): boolean {
  if (filter.preset === 'all') return true;
  if (!isoDate) return false;
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return false;

  const { startMs, endMs } = resolveDateRangeBounds(filter, nowMs);
  if (startMs !== null && ts < startMs) return false;
  if (endMs !== null && ts > endMs) return false;
  return true;
}

export function computeVerifiedSalesAnalytics(
  orders: OrderRecord[],
  books: BookItem[],
  promoCodes: PromoCodeRecord[],
  filter: DateRangeFilter,
  nowMs = Date.now()
): VerifiedSalesAnalytics {
  const scopedOrders = orders.filter((o) => withinDateRange(o.createdAt, filter, nowMs));

  const verifiedOrders = scopedOrders.filter(isOrderPaymentVerified);
  const pendingOrders = scopedOrders.filter(
    (o) =>
      o.status === 'pending_verification' &&
      o.paymentStatus !== 'failed' &&
      o.paymentStatus !== 'refunded'
  );
  const failedOrRefundedOrders = scopedOrders.filter(
    (o) =>
      o.paymentStatus === 'failed' ||
      o.paymentStatus === 'refunded' ||
      o.status === 'cancelled'
  );

  const verifiedRevenue = verifiedOrders.reduce(
    (sum, o) => sum + (Number(o.totalAmount) || 0),
    0
  );
  const pendingVerificationAmount = pendingOrders.reduce(
    (sum, o) => sum + (Number(o.totalAmount) || 0),
    0
  );
  const failedOrRefundedAmount = failedOrRefundedOrders.reduce(
    (sum, o) => sum + (Number(o.totalAmount) || 0),
    0
  );
  const averageVerifiedOrderValue =
    verifiedOrders.length > 0 ? Math.round(verifiedRevenue / verifiedOrders.length) : 0;

  const methods: OrderRecord['paymentMethod'][] = ['PayU', 'UPI', 'WhatsApp'];
  const byMethod: ChannelRevenueSummary[] = methods.map((method) => {
    const matching = scopedOrders.filter((o) => o.paymentMethod === method);
    const verified = matching.filter(isOrderPaymentVerified);
    const pending = matching.filter(
      (o) =>
        o.status === 'pending_verification' &&
        o.paymentStatus !== 'failed' &&
        o.paymentStatus !== 'refunded'
    );
    const failed = matching.filter(
      (o) =>
        o.paymentStatus === 'failed' ||
        o.paymentStatus === 'refunded' ||
        o.status === 'cancelled'
    );

    return {
      method,
      verifiedCount: verified.length,
      verifiedRevenue: verified.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0),
      pendingCount: pending.length,
      failedOrRefundedCount: failed.length,
    };
  });

  const bookMap = new Map<string, BookItem>();
  for (const b of books) {
    bookMap.set(b.id, b);
  }

  const bookSales = new Map<string, BookSalesSummary>();
  for (const order of verifiedOrders) {
    const lineItems = Array.isArray(order.items) ? order.items : [];
    const orderSubtotal = lineItems.reduce((sum, i) => sum + Math.max(0, Number(i.price) || 0), 0);
    const discountRatio =
      orderSubtotal > 0
        ? Math.max(0, Math.min(1, Number(order.totalAmount || 0) / orderSubtotal))
        : 1;

    for (const item of lineItems) {
      const catalogMatch = bookMap.get(item.id);
      const prev = bookSales.get(item.id) || {
        bookId: item.id,
        title: catalogMatch?.title || item.title,
        category: catalogMatch?.category || (item.id.startsWith('custom-') ? 'Custom Order' : 'General'),
        verifiedUnits: 0,
        verifiedRevenue: 0,
        downloadCount: Number(catalogMatch?.download_count || 0),
      };
      prev.verifiedUnits += 1;
      prev.verifiedRevenue += Math.round((Number(item.price) || 0) * discountRatio);
      bookSales.set(item.id, prev);
    }
  }

  const topBooks = Array.from(bookSales.values()).sort(
    (a, b) => b.verifiedRevenue - a.verifiedRevenue || b.verifiedUnits - a.verifiedUnits
  );

  const dailyBuckets = new Map<string, DailyRevenuePoint>();
  for (const order of verifiedOrders) {
    const dt = new Date(order.paymentVerifiedAt || order.createdAt);
    if (!Number.isFinite(dt.getTime())) continue;
    const dateKey = dt.toISOString().slice(0, 10);
    const prev = dailyBuckets.get(dateKey) || {
      dateKey,
      label: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      verifiedOrders: 0,
      verifiedRevenue: 0,
    };
    prev.verifiedOrders += 1;
    prev.verifiedRevenue += Number(order.totalAmount) || 0;
    dailyBuckets.set(dateKey, prev);
  }
  const dailySeries = Array.from(dailyBuckets.values()).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  const promoStats = new Map<string, PromoPerformanceRow>();
  for (const p of promoCodes) {
    promoStats.set(p.code, {
      code: p.code,
      verifiedRedemptions: 0,
      verifiedDiscountGiven: 0,
      verifiedRevenueGenerated: 0,
    });
  }
  for (const order of verifiedOrders) {
    const code = (order.discountCode || '').trim().toUpperCase();
    if (!code) continue;
    const row = promoStats.get(code) || {
      code,
      verifiedRedemptions: 0,
      verifiedDiscountGiven: 0,
      verifiedRevenueGenerated: 0,
    };
    row.verifiedRedemptions += 1;
    row.verifiedDiscountGiven += Number(order.discountAmount) || 0;
    row.verifiedRevenueGenerated += Number(order.totalAmount) || 0;
    promoStats.set(code, row);
  }
  const promoPerformance = Array.from(promoStats.values()).sort(
    (a, b) => b.verifiedRedemptions - a.verifiedRedemptions || a.code.localeCompare(b.code)
  );

  const totalCatalogDownloads = books.reduce(
    (sum, b) => sum + (Number(b.download_count) || 0),
    0
  );

  return {
    totalOrdersInRange: scopedOrders.length,
    verifiedOrdersCount: verifiedOrders.length,
    verifiedRevenue,
    averageVerifiedOrderValue,
    pendingVerificationCount: pendingOrders.length,
    pendingVerificationAmount,
    failedOrRefundedCount: failedOrRefundedOrders.length,
    failedOrRefundedAmount,
    totalCatalogDownloads,
    byMethod,
    topBooks,
    dailySeries,
    promoPerformance,
  };
}

/**
 * Escapes CSV cell values per RFC 4180 and neutralizes spreadsheet formula injection.
 */
export function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSafeCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): string {
  const headerLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  return [headerLine, ...bodyLines].join('\n');
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
}

export function paginateItems<T>(
  allItems: T[],
  requestedPage: number,
  pageSize = 10
): PaginatedResult<T> {
  const safeSize = Math.max(1, pageSize);
  const totalItems = allItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.min(totalPages, Math.max(1, Math.floor(requestedPage) || 1));
  const start = (page - 1) * safeSize;
  const slice = allItems.slice(start, start + safeSize);

  return {
    items: slice,
    page,
    pageSize: safeSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : start + 1,
    endIndex: totalItems === 0 ? 0 : start + slice.length,
  };
}
