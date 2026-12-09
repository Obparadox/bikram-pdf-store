import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  Database,
  Download,
  Headset,
  IndianRupee,
  Lock,
  ShieldCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  BookAssetRecord,
  BookItem,
  CspEnquiryRecord,
  DownloadLogRecord,
  OrderRecord,
  PriceAlertRecord,
  PromoCodeRecord,
  ReviewRecord,
  SubscriberRecord,
  UserProfile,
  isOrderPaymentVerified,
} from '../../data/storeData';
import {
  DateRangeFilter,
  buildSafeCsv,
  computeVerifiedSalesAnalytics,
} from '../../utils/adminAnalytics';
import { downloadTextFile } from '../../utils/exportFixedEmbedHtml';
import {
  AdminDateRangeToolbar,
  AdminEmptyState,
  formatInr,
  formatShortDateTime,
} from './AdminSharedUi';

interface AdminOverviewProps {
  books: BookItem[];
  bookAssets: Record<string, BookAssetRecord>;
  orders: OrderRecord[];
  customers: UserProfile[];
  allReviews: ReviewRecord[];
  priceAlerts: PriceAlertRecord[];
  subscribers: SubscriberRecord[];
  promoCodes: PromoCodeRecord[];
  cspEnquiries: CspEnquiryRecord[];
  downloadLogs: DownloadLogRecord[];
  isAppCheckEnabled: boolean;
  onNavigateTab: (
    tab:
      | 'overview'
      | 'analytics'
      | 'books'
      | 'files'
      | 'orders'
      | 'verification'
      | 'customers'
      | 'promo'
      | 'reviews'
      | 'alerts'
      | 'subscribers'
      | 'enquiries'
      | 'settings'
  ) => void;
}

export const AdminOverviewSection: React.FC<AdminOverviewProps> = ({
  books,
  bookAssets,
  orders,
  customers,
  allReviews,
  priceAlerts,
  subscribers,
  promoCodes,
  cspEnquiries,
  downloadLogs,
  isAppCheckEnabled,
  onNavigateTab,
}) => {
  const analytics = useMemo(
    () => computeVerifiedSalesAnalytics(orders, books, promoCodes, { preset: 'all' }),
    [orders, books, promoCodes]
  );

  const pendingVerificationOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'pending_verification' &&
          o.paymentStatus !== 'failed' &&
          o.paymentStatus !== 'refunded'
      ),
    [orders]
  );

  const openEnquiries = useMemo(
    () => cspEnquiries.filter((e) => e.status === 'new' || e.status === 'in_progress'),
    [cspEnquiries]
  );

  const publishedCount = useMemo(
    () => books.filter((b) => b.isPublished !== false).length,
    [books]
  );

  const booksWithPrivateFile = useMemo(
    () =>
      books.filter(
        (b) =>
          Boolean(bookAssets[b.id]?.storagePath || bookAssets[b.id]?.pdfUrl || b.pdfUrl?.trim())
      ).length,
    [books, bookAssets]
  );

  return (
    <div className="space-y-6">
      {/* Executive KPI Grid (strictly calculated from real Firestore records) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="border border-slate-200 rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Verified Revenue</span>
            <IndianRupee className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {formatInr(analytics.verifiedRevenue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {analytics.verifiedOrdersCount} verified order(s) &middot; Avg{' '}
            {formatInr(analytics.averageVerifiedOrderValue)}
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending Verification</span>
            <Clock
              className={`w-4 h-4 ${
                pendingVerificationOrders.length > 0 ? 'text-amber-600' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
          </div>
          <div
            className={`text-2xl font-bold tabular-nums mt-1.5 ${
              pendingVerificationOrders.length > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {pendingVerificationOrders.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {formatInr(analytics.pendingVerificationAmount)} awaiting check
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Books &amp; Private PDFs</span>
            <BookOpen className="w-4 h-4 text-indigo-700" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {publishedCount}{' '}
            <span className="text-xs font-medium text-slate-500">/ {books.length}</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {booksWithPrivateFile} digital file(s) &middot; {analytics.totalCatalogDownloads} downloads
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-4 bg-white">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Accounts &amp; CSP Queue</span>
            <Users className="w-4 h-4 text-indigo-700" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1.5">
            {customers.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {openEnquiries.length} open CSP &middot; {subscribers.length} subscribers
          </div>
        </div>
      </div>

      {/* Action Queues Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Payment Verification Queue Preview */}
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Payments Needing Verification ({pendingVerificationOrders.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('verification')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
            >
              <span>Open Queue</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {pendingVerificationOrders.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              All UPI and PayU orders are reconciled. No pending verifications right now.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingVerificationOrders.slice(0, 5).map((order) => (
                <div
                  key={order.orderId}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      <span className="font-mono">{order.orderId}</span> &middot;{' '}
                      {order.customerName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5 font-mono">
                      {order.paymentMethod} &middot; Ref: {order.utrReference || 'Pending'}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-bold text-slate-900 tabular-nums">
                      {formatInr(order.totalAmount)}
                    </div>
                    <div className="text-[11px] text-amber-700 font-semibold">
                      {order.paymentStatus || 'submitted'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Open CSP Enquiries Preview */}
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Active CSP Service Enquiries ({openEnquiries.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('enquiries')}
              className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 inline-flex items-center gap-1"
            >
              <span>Manage Enquiries</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {openEnquiries.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No pending CSP enquiries in the inbox.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {openEnquiries.slice(0, 5).map((enq) => (
                <div
                  key={enq.enquiryId}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {enq.serviceTitle}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {enq.customerName} ({enq.customerPhone}) &middot;{' '}
                      {formatShortDateTime(enq.createdAt)}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      enq.status === 'new' ? 'text-indigo-700' : 'text-amber-700'
                    }`}
                  >
                    {enq.status === 'new' ? 'New' : 'In Progress'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Store Pulse & Security Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
        <button
          type="button"
          onClick={() => onNavigateTab('reviews')}
          className="text-left border border-slate-200 rounded-xl p-4 bg-white hover:border-indigo-300 transition-colors space-y-1"
        >
          <div className="flex items-center justify-between text-slate-500 font-semibold">
            <span>Reader Reviews</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          </div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">
            {allReviews.length} review(s)
          </div>
          <div className="text-[11px] text-slate-500">
            {allReviews.filter((r) => !r.isVisible).length} hidden by moderation
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('alerts')}
          className="text-left border border-slate-200 rounded-xl p-4 bg-white hover:border-indigo-300 transition-colors space-y-1"
        >
          <div className="flex items-center justify-between text-slate-500 font-semibold">
            <span>Price Drop Watchers</span>
            <Bell className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <div className="text-lg font-bold text-slate-900 tabular-nums">
            {priceAlerts.filter((a) => a.isActive).length} active alert(s)
          </div>
          <div className="text-[11px] text-slate-500">
            Across {new Set(priceAlerts.map((a) => a.bookId)).size} book edition(s)
          </div>
        </button>

        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-1.5">
          <div className="flex items-center justify-between text-slate-700 font-semibold">
            <span>Security &amp; Delivery Posture</span>
            <ShieldCheck className="w-4 h-4 text-indigo-700" aria-hidden="true" />
          </div>
          <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>
              Store Engine:{' '}
              <strong className="text-emerald-700">Direct Firestore &amp; PayU Links</strong>
            </span>
          </div>
          <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            <span>
              App Check:{' '}
              <strong className={isAppCheckEnabled ? 'text-emerald-700' : 'text-amber-700'}>
                {isAppCheckEnabled ? 'Active' : 'Site Key Needed'}
              </strong>{' '}
              &middot; {downloadLogs.length} download log(s)
            </span>
          </div>
        </div>
      </div>

      {/* Quick Shortcuts */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onNavigateTab('analytics')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] inline-flex items-center gap-1.5"
        >
          <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
          <span>View Sales Analytics</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('files')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>PDF Assets &amp; Download Logs</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('enquiries')}
          className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          <Headset className="w-3.5 h-3.5" aria-hidden="true" />
          <span>CSP Enquiries ({cspEnquiries.length})</span>
        </button>
      </div>
    </div>
  );
};

interface AdminSalesAnalyticsProps {
  orders: OrderRecord[];
  books: BookItem[];
  promoCodes: PromoCodeRecord[];
  onNotify: (msg: string) => void;
}

export const AdminSalesAnalyticsSection: React.FC<AdminSalesAnalyticsProps> = ({
  orders,
  books,
  promoCodes,
  onNotify,
}) => {
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>({ preset: '30d' });

  const analytics = useMemo(
    () => computeVerifiedSalesAnalytics(orders, books, promoCodes, dateFilter),
    [orders, books, promoCodes, dateFilter]
  );

  const maxChannelRevenue = useMemo(
    () => Math.max(1, ...analytics.byMethod.map((m) => m.verifiedRevenue)),
    [analytics.byMethod]
  );

  const handleExportAnalyticsCsv = () => {
    const csv = buildSafeCsv(
      ['Section', 'Label', 'VerifiedOrdersOrUnits', 'VerifiedRevenueINR', 'ExtraInfo'],
      [
        [
          'Summary',
          `Verified Revenue (${dateFilter.preset})`,
          analytics.verifiedOrdersCount,
          analytics.verifiedRevenue,
          `AvgOrder=${analytics.averageVerifiedOrderValue}`,
        ],
        [
          'Summary',
          'Pending Verification (Excluded from Revenue)',
          analytics.pendingVerificationCount,
          analytics.pendingVerificationAmount,
          'Unverified/Submitted',
        ],
        [
          'Summary',
          'Failed / Refunded / Cancelled (Excluded from Revenue)',
          analytics.failedOrRefundedCount,
          analytics.failedOrRefundedAmount,
          'Excluded',
        ],
        ...analytics.byMethod.map((m) => [
          'Channel',
          m.method,
          m.verifiedCount,
          m.verifiedRevenue,
          `Pending=${m.pendingCount}; FailedOrRefunded=${m.failedOrRefundedCount}`,
        ]),
        ...analytics.topBooks.map((b) => [
          'Book',
          b.title,
          b.verifiedUnits,
          b.verifiedRevenue,
          `Downloads=${b.downloadCount}`,
        ]),
        ...analytics.promoPerformance.map((p) => [
          'Promo',
          p.code,
          p.verifiedRedemptions,
          p.verifiedRevenueGenerated,
          `DiscountGiven=${p.verifiedDiscountGiven}`,
        ]),
      ]
    );
    downloadTextFile(`bikram-pdf-analytics-${dateFilter.preset}.csv`, csv, 'text/csv');
    onNotify('Verified sales analytics CSV exported.');
  };

  return (
    <div className="space-y-5">
      <AdminDateRangeToolbar
        value={dateFilter}
        onChange={setDateFilter}
        onExportCsv={handleExportAnalyticsCsv}
        exportLabel="Export Analytics CSV"
      />

      {/* Verified-Only Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="border border-slate-200 rounded-xl p-4 bg-white">
          <div className="text-xs text-slate-500">Verified Revenue Only</div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {formatInr(analytics.verifiedRevenue)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Excludes unpaid, submitted, failed &amp; refunded
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-4 bg-white">
          <div className="text-xs text-slate-500">Verified / Total Orders</div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {analytics.verifiedOrdersCount}{' '}
            <span className="text-sm font-medium text-slate-500">
              / {analytics.totalOrdersInRange}
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Avg Verified Order: {formatInr(analytics.averageVerifiedOrderValue)}
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-4 bg-white">
          <div className="text-xs text-slate-500">Pending Payment Queue</div>
          <div className="text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {formatInr(analytics.pendingVerificationAmount)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {analytics.pendingVerificationCount} order(s) awaiting review
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl p-4 bg-white">
          <div className="text-xs text-slate-500">Failed / Refunded / Cancelled</div>
          <div className="text-2xl font-bold text-rose-700 tabular-nums mt-1">
            {analytics.failedOrRefundedCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {formatInr(analytics.failedOrRefundedAmount)} excluded volume
          </div>
        </div>
      </div>

      {/* Payment Channel Breakdown & Daily Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 inline-flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
              <span>Verified Revenue by Channel</span>
            </h3>
            <span className="text-[11px] text-slate-500">Real orders</span>
          </div>
          <div className="space-y-3">
            {analytics.byMethod.map((ch) => {
              const widthPct = Math.round((ch.verifiedRevenue / maxChannelRevenue) * 100);
              return (
                <div key={ch.method} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{ch.method}</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {formatInr(ch.verifiedRevenue)} ({ch.verifiedCount} paid)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#1e1b4b] rounded-full transition-all"
                      style={{ width: `${ch.verifiedRevenue > 0 ? Math.max(4, widthPct) : 0}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {ch.pendingCount} pending &middot; {ch.failedOrRefundedCount} failed/refunded
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Verified Revenue Ledger */}
        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Daily Verified Sales Ledger
            </h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {analytics.dailySeries.length} active day(s)
            </span>
          </div>
          {analytics.dailySeries.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No verified sales recorded within this date range.
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
              {[...analytics.dailySeries].reverse().map((day) => (
                <div
                  key={day.dateKey}
                  className="px-4 py-2.5 flex items-center justify-between gap-3"
                >
                  <span className="font-mono text-slate-700 tabular-nums">{day.dateKey}</span>
                  <span className="text-slate-500 tabular-nums">
                    {day.verifiedOrders} verified order(s)
                  </span>
                  <span className="font-bold text-emerald-700 tabular-nums">
                    {formatInr(day.verifiedRevenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Selling Books & Promo Effectiveness */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Top Selling Editions (Verified Purchases)
            </h3>
            <span className="text-[11px] text-slate-500 tabular-nums">
              Total Catalog Downloads: {analytics.totalCatalogDownloads}
            </span>
          </div>
          {analytics.topBooks.length === 0 ? (
            <div className="p-6">
              <AdminEmptyState
                title="No verified book sales in selected range"
                description="Once customer payments are verified via PayU webhook or admin UTR verification, top books by verified revenue appear here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Book Title</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Verified Sold</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Downloads</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Verified Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.topBooks.map((item) => (
                    <tr key={item.bookId} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-900">{item.title}</div>
                        <div className="text-[11px] text-slate-500">{item.category}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {item.verifiedUnits}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {item.downloadCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold tabular-nums text-emerald-700">
                        {formatInr(item.verifiedRevenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Promo Code Performance
            </h3>
          </div>
          {analytics.promoPerformance.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No promo code redemptions in this period.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {analytics.promoPerformance.map((promo) => (
                <div key={promo.code} className="px-4 py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-slate-900">{promo.code}</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      Discount given: {formatInr(promo.verifiedDiscountGiven)}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-bold text-slate-900">
                      {promo.verifiedRedemptions} use(s)
                    </div>
                    <div className="text-[11px] text-emerald-700 font-semibold">
                      {formatInr(promo.verifiedRevenueGenerated)} rev
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Latest Verified Orders Reference */}
      <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-1">
        <span>
          Revenue metric strictly sums orders with <code className="font-mono">paymentStatus=&apos;verified&apos;</code> and{' '}
          <code className="font-mono">status=&apos;verified_delivered&apos;</code>.
        </span>
        <span className="tabular-nums">
          Total verified in full history:{' '}
          <strong className="text-slate-800">
            {orders.filter(isOrderPaymentVerified).length}
          </strong>
        </span>
      </div>
    </div>
  );
};
