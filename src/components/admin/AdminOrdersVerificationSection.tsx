import { drivePdfViewUrl } from '../../utils/driveBookFiles';
import type { BookAssetRecord } from '../../data/storeData';
import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  History,
  MessageSquare,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  OrderRecord,
  OrderStatus,
  PaymentEventRecord,
  PaymentStatus,
  PaymentTransactionRecord,
  STORE_INFO,
  formatOrderStatus,
  formatWhatsappNumber,
} from '../../data/storeData';
import {
  DateRangeFilter,
  buildSafeCsv,
  paginateItems,
  withinDateRange,
} from '../../utils/adminAnalytics';
import { downloadTextFile } from '../../utils/exportFixedEmbedHtml';
import {
  AdminDateRangeToolbar,
  AdminEmptyState,
  AdminPaginationBar,
  AdminSearchInput,
  formatInr,
  formatShortDateTime,
} from './AdminSharedUi';

interface AdminOrdersProps {
  bookAssets: Record<string, BookAssetRecord>;
  orders: OrderRecord[];
  paymentEvents: PaymentEventRecord[];
  onUpdateOrder: (
    orderId: string,
    payload: {
      status: OrderStatus;
      pdfDeliveryLink: string;
      adminNote: string;
      paymentStatus?: PaymentStatus;
      maxDownloads?: number;
    }
  ) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminOrdersSection: React.FC<AdminOrdersProps> = ({
  bookAssets,
  orders,
  paymentEvents,
  onUpdateOrder,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>({ preset: 'all' });
  const [page, setPage] = useState(1);
  const [savingOrderId, setSavingOrderId] = useState<string | null>(null);
  const [expandedAuditOrderId, setExpandedAuditOrderId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { link: string; note: string; maxDownloads: string }>
  >({});

  const eventsByOrderId = useMemo(() => {
    const map = new Map<string, PaymentEventRecord[]>();
    for (const evt of paymentEvents) {
      const arr = map.get(evt.orderId) || [];
      arr.push(evt);
      map.set(evt.orderId, arr);
    }
    return map;
  }, [paymentEvents]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (paymentFilter !== 'all' && (o.paymentStatus || 'submitted') !== paymentFilter) return false;
      if (!withinDateRange(o.createdAt, dateFilter)) return false;
      if (!q) return true;
      const itemTitles = o.items.map((i) => i.title.toLowerCase()).join(' ');
      return (
        o.orderId.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        (o.customerEmail || '').toLowerCase().includes(q) ||
        o.utrReference.toLowerCase().includes(q) ||
        (o.gatewayTxnId || '').toLowerCase().includes(q) ||
        itemTitles.includes(q)
      );
    });
  }, [orders, statusFilter, paymentFilter, dateFilter, search]);

  const paginated = useMemo(
    () => paginateItems(filteredOrders, page, 10),
    [filteredOrders, page]
  );

  const getDraft = (order: OrderRecord) =>
    drafts[order.orderId] ?? {
      link: order.pdfDeliveryLink || '',
      note: order.adminNote || '',
      maxDownloads: String(order.maxDownloads ?? BLUEPRINT_LIMITS.order.defaultMaxDownloads),
    };

  const setDraft = (
    order: OrderRecord,
    patch: Partial<{ link: string; note: string; maxDownloads: string }>
  ) => {
    const current = getDraft(order);
    setDrafts((prev) => ({
      ...prev,
      [order.orderId]: { ...current, ...patch },
    }));
  };

  const handleSave = async (
    order: OrderRecord,
    nextStatus: OrderStatus,
    nextPaymentStatus?: PaymentStatus
  ) => {
    const draft = getDraft(order);
    const cleanLink = draft.link.trim();
    if (!BLUEPRINT_LIMITS.order.pdfDeliveryLinkPattern.test(cleanLink)) {
      onNotify('PDF Delivery Link must start with https:// or be left blank.');
      return;
    }
    const maxDl = Math.min(
      BLUEPRINT_LIMITS.order.maxAllowedDownloads,
      Math.max(1, Math.round(Number(draft.maxDownloads) || BLUEPRINT_LIMITS.order.defaultMaxDownloads))
    );

    setSavingOrderId(order.orderId);
    try {
      await onUpdateOrder(order.orderId, {
        status: nextStatus,
        paymentStatus: nextPaymentStatus,
        pdfDeliveryLink: cleanLink,
        adminNote: draft.note.trim().slice(0, BLUEPRINT_LIMITS.order.adminNoteMax),
        maxDownloads: maxDl,
      });
      onNotify(`Order ${order.orderId} updated.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : `Could not update ${order.orderId}.`);
    } finally {
      setSavingOrderId(null);
    }
  };

  const handleExportOrdersCsv = () => {
    const csv = buildSafeCsv(
      [
        'OrderID',
        'CreatedAt',
        'CustomerName',
        'Phone',
        'Email',
        'PaymentMethod',
        'PaymentStatus',
        'OrderStatus',
        'UTR_TxnID',
        'Items',
        'SubtotalINR',
        'PromoCode',
        'DiscountINR',
        'TotalINR',
        'Downloads',
      ],
      filteredOrders.map((o) => [
        o.orderId,
        o.createdAt,
        o.customerName,
        o.customerPhone,
        o.customerEmail || '',
        o.paymentMethod,
        o.paymentStatus || 'submitted',
        o.status,
        o.gatewayTxnId || o.utrReference,
        o.items.map((i) => i.title).join('; '),
        o.subtotalAmount ?? o.totalAmount,
        o.discountCode || '',
        o.discountAmount ?? 0,
        o.totalAmount,
        `${o.downloadCount ?? 0}/${o.maxDownloads ?? BLUEPRINT_LIMITS.order.defaultMaxDownloads}`,
      ])
    );
    downloadTextFile('bikram-pdf-orders.csv', csv, 'text/csv');
    onNotify(`Exported ${filteredOrders.length} order(s) to CSV.`);
  };

  return (
    <div className="space-y-4">
      <AdminDateRangeToolbar
        value={dateFilter}
        onChange={(next) => {
          setDateFilter(next);
          setPage(1);
        }}
        onExportCsv={handleExportOrdersCsv}
        exportLabel="Export Orders CSV"
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search order ID, customer, phone, UTR, PayU txnid, or book..."
        />

        <select
          aria-label="Filter by order status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | OrderStatus);
            setPage(1);
          }}
          className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
        >
          <option value="all">All Order Statuses</option>
          <option value="pending_verification">Pending Verification</option>
          <option value="verified_delivered">Verified &amp; Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          aria-label="Filter by payment status"
          value={paymentFilter}
          onChange={(e) => {
            setPaymentFilter(e.target.value as 'all' | PaymentStatus);
            setPage(1);
          }}
          className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
        >
          <option value="all">All Payment States</option>
          <option value="submitted">UTR Submitted</option>
          <option value="unpaid">Unpaid / Initiated</option>
          <option value="verified">Payment Verified</option>
          <option value="failed">Payment Failed</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      {paginated.items.length === 0 ? (
        <AdminEmptyState
          title="No orders match these filters"
          description="Try widening the date range, clearing your search query, or switching the status filter."
        />
      ) : (
        <div className="space-y-3">
          {paginated.items.map((order) => {
            const draft = getDraft(order);
            const isSaving = savingOrderId === order.orderId;
            const waTarget = formatWhatsappNumber(order.customerPhone, '');
            const waDeliverMsg = encodeURIComponent(
              `Hello ${order.customerName}, your order ${order.orderId} at ${STORE_INFO.fullStoreName} is verified!${
                draft.link ? `\nDownload PDF: ${draft.link}` : ''
              }`
            );
            const orderEvents = eventsByOrderId.get(order.orderId) || [];
            const isAuditOpen = expandedAuditOrderId === order.orderId;

            return (
              <div
                key={order.orderId}
                className="border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5 bg-white"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {order.orderId}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        &middot;
                      </span>
                      <span className="font-medium text-slate-800">
                        {order.customerName} ({order.customerPhone})
                      </span>
                      {order.customerEmail && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">
                            &middot;
                          </span>
                          <span className="text-slate-500">{order.customerEmail}</span>
                        </>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {formatShortDateTime(order.createdAt)} &middot; {order.paymentMethod} Ref:{' '}
                      <strong className="font-mono text-slate-800">
                        {order.gatewayTxnId || order.utrReference}
                      </strong>{' '}
                      &middot; Downloads:{' '}
                      <strong className="text-slate-800">
                        {order.downloadCount ?? 0}/{order.maxDownloads ?? BLUEPRINT_LIMITS.order.defaultMaxDownloads}
                      </strong>
                    </div>
                  </div>

                  <div className="text-right space-y-0.5">
                    <div className="text-base font-bold text-slate-900 tabular-nums">
                      {formatInr(order.totalAmount)}
                    </div>
                    <div
                      className={`text-xs font-semibold ${
                        order.status === 'verified_delivered'
                          ? 'text-emerald-700'
                          : order.status === 'cancelled'
                          ? 'text-rose-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {formatOrderStatus(order.status)}
                      {order.paymentStatus ? ` (${order.paymentStatus})` : ''}
                    </div>
                  </div>
                </div>

                <div className="text-xs text-slate-700 space-y-1">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-800">
                        {item.title}
                        {drivePdfViewUrl(bookAssets[item.id]?.driveWebViewLink || '') && (
                          <a href={drivePdfViewUrl(bookAssets[item.id].driveWebViewLink || '')}
                            target="_blank" rel="noopener noreferrer" className="ml-2 underline text-indigo-700">
                            Open in Drive
                          </a>
                        )}
                      </span>
                      <span className="text-slate-600 tabular-nums font-mono">
                        {formatInr(item.price)}
                      </span>
                    </div>
                  ))}
                  {order.discountCode && (order.discountAmount || 0) > 0 && (
                    <div className="text-emerald-700 font-semibold pt-0.5 tabular-nums">
                      Promo Applied: {order.discountCode} (-{formatInr(order.discountAmount || 0)})
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 pt-1">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      {order.items.length > 1 ? 'Order folder URL · Include every purchased PDF' : 'PDF delivery URL (https://)'}
                    </label>
                    {order.items.some((item) => drivePdfViewUrl(bookAssets[item.id]?.driveWebViewLink || '')) && (
                      <p className="mb-1 text-sm text-slate-600">
                        After verifying payment, share the file or order folder with {order.customerEmail || 'the buyer'} in Drive. Paste its link before marking delivered.
                      </p>
                    )}
                    <input
                      type="url"
                      maxLength={BLUEPRINT_LIMITS.order.pdfDeliveryLinkMax}
                      value={draft.link}
                      onChange={(e) => setDraft(order, { link: e.target.value })}
                      placeholder="https://drive.google.com/..."
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Admin Fulfillment Note
                    </label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.order.adminNoteMax}
                      value={draft.note}
                      onChange={(e) => setDraft(order, { note: e.target.value })}
                      placeholder="e.g., Payment verified, PDF delivered"
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Max Downloads
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={BLUEPRINT_LIMITS.order.maxAllowedDownloads}
                      value={draft.maxDownloads}
                      onChange={(e) => setDraft(order, { maxDownloads: e.target.value })}
                      className="w-full min-h-[38px] px-3 py-1.5 text-xs font-mono tabular-nums rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSave(order, 'verified_delivered', 'verified')}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isSaving ? 'Saving...' : 'Verify & Mark Delivered'}</span>
                  </button>

                  {order.paymentStatus !== 'verified' && order.paymentStatus !== 'failed' && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSave(order, 'pending_verification', 'failed')}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reject Payment</span>
                    </button>
                  )}

                  {waTarget && (
                    <a
                      href={`https://wa.me/${waTarget}?text=${waDeliverMsg}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 inline-flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Send on WhatsApp</span>
                    </a>
                  )}

                  {order.status !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() =>
                        handleSave(
                          order,
                          'cancelled',
                          order.paymentStatus === 'verified' ? 'refunded' : 'failed'
                        )
                      }
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      {order.paymentStatus === 'verified' ? 'Refund / Cancel' : 'Mark Cancelled'}
                    </button>
                  )}
                </div>

                {orderEvents.length > 0 && (
                  <div className="border-t border-slate-100 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedAuditOrderId((prev) =>
                          prev === order.orderId ? null : order.orderId
                        )
                      }
                      className="w-full flex items-center justify-between text-xs font-semibold text-slate-600 hover:text-indigo-700 py-1"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Lifecycle Audit Trail ({orderEvents.length})</span>
                      </span>
                      {isAuditOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                    {isAuditOpen && (
                      <div className="mt-2 space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3 max-h-44 overflow-y-auto text-[11px]">
                        {orderEvents.map((evt) => (
                          <div
                            key={evt.eventId}
                            className="border-b last:border-b-0 border-slate-200/70 pb-1.5 last:pb-0"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500">
                              <span className="font-mono font-semibold text-slate-800">
                                {evt.eventType} &middot; {evt.actorRole}
                              </span>
                              <span className="tabular-nums">
                                {formatShortDateTime(evt.createdAt)}
                              </span>
                            </div>
                            <p className="text-slate-700 mt-0.5">{evt.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AdminPaginationBar pagination={paginated} onPageChange={setPage} />
    </div>
  );
};

interface AdminPaymentVerificationProps {
  bookAssets: Record<string, BookAssetRecord>;
  orders: OrderRecord[];
  paymentTransactions: PaymentTransactionRecord[];
  paymentEvents: PaymentEventRecord[];
  onUpdateOrder: (
    orderId: string,
    payload: {
      status: OrderStatus;
      pdfDeliveryLink: string;
      adminNote: string;
      paymentStatus?: PaymentStatus;
      maxDownloads?: number;
    }
  ) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminPaymentVerificationSection: React.FC<AdminPaymentVerificationProps> = ({
  bookAssets,
  orders,
  paymentTransactions,
  paymentEvents,
  onUpdateOrder,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | 'UPI' | 'PayU' | 'WhatsApp'>('all');
  const [queueFilter, setQueueFilter] = useState<'pending' | 'failed'>('pending');
  const [txPage, setTxPage] = useState(1);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [noteByOrderId, setNoteByOrderId] = useState<Record<string, string>>({});

  const queueOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (methodFilter !== 'all' && o.paymentMethod !== methodFilter) return false;
      const isPending =
        o.status === 'pending_verification' &&
        o.paymentStatus !== 'failed' &&
        o.paymentStatus !== 'refunded' &&
        o.paymentStatus !== 'verified';
      const isFailedOrRefunded =
        o.paymentStatus === 'failed' || o.paymentStatus === 'refunded';
      if (queueFilter === 'pending' && !isPending) return false;
      if (queueFilter === 'failed' && !isFailedOrRefunded) return false;
      if (!q) return true;
      return (
        o.orderId.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.utrReference.toLowerCase().includes(q) ||
        (o.gatewayTxnId || '').toLowerCase().includes(q)
      );
    });
  }, [orders, methodFilter, queueFilter, search]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return paymentTransactions;
    return paymentTransactions.filter(
      (tx) =>
        tx.txId.toLowerCase().includes(q) ||
        tx.orderId.toLowerCase().includes(q) ||
        tx.gateway.toLowerCase().includes(q) ||
        (tx.rawReference || '').toLowerCase().includes(q)
    );
  }, [paymentTransactions, search]);

  const pagedTx = useMemo(() => paginateItems(filteredTransactions, txPage, 10), [filteredTransactions, txPage]);

  const handleDecision = async (
    order: OrderRecord,
    action: 'approve' | 'reject'
  ) => {
    const asset = bookAssets[order.items[0]?.id];
    const needsDriveSharing = order.items.length !== 1 || Boolean(asset?.driveWebViewLink) ||
      !asset?.alternativeUrlVerified || asset.deliveryStatus !== 'verified' ||
      !(asset.alternativeDeliveryUrl || asset.pdfUrl);
    setBusyOrderId(order.orderId);
    const note =
      (noteByOrderId[order.orderId] || '').trim() ||
      (action === 'approve'
        ? 'Manual UTR / payment reference verified by admin.'
        : 'Payment reference did not match statement — marked failed.');
    try {
      await onUpdateOrder(order.orderId, {
        status: action === 'approve' && !needsDriveSharing ? 'verified_delivered' : 'pending_verification',
        paymentStatus: action === 'approve' ? 'verified' : 'failed',
        pdfDeliveryLink: order.pdfDeliveryLink || '',
        adminNote: note.slice(0, BLUEPRINT_LIMITS.order.adminNoteMax),
      });
      onNotify(
        action === 'approve'
          ? needsDriveSharing
            ? `${order.orderId} payment verified. Attach the buyer’s delivery link in Orders.`
            : `${order.orderId} payment verified & unlocked for PDF download.`
          : `${order.orderId} marked payment failed.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Verification action failed.');
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <AdminSearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setTxPage(1);
            }}
            placeholder="Search by Order ID, UTR, PayU Txn ID, or Customer..."
          />
          <select
            aria-label="Filter payment channel"
            value={methodFilter}
            onChange={(e) =>
              setMethodFilter(e.target.value as 'all' | 'UPI' | 'PayU' | 'WhatsApp')
            }
            className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
          >
            <option value="all">All Channels</option>
            <option value="UPI">Manual UPI UTR</option>
            <option value="PayU">PayU Gateway</option>
            <option value="WhatsApp">WhatsApp Manual</option>
          </select>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setQueueFilter('pending')}
              className={`px-3 py-1 rounded-md font-semibold ${
                queueFilter === 'pending' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Pending Queue
            </button>
            <button
              type="button"
              onClick={() => setQueueFilter('failed')}
              className={`px-3 py-1 rounded-md font-semibold ${
                queueFilter === 'failed' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Failed / Refunded
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const csv = buildSafeCsv(
              ['TxID', 'OrderID', 'Gateway', 'AmountINR', 'Status', 'HashVerified', 'Reference', 'VerifiedAt'],
              filteredTransactions.map((tx) => [
                tx.txId,
                tx.orderId,
                tx.gateway,
                tx.amount,
                tx.status,
                tx.hashVerified ? 'Yes' : 'No',
                tx.rawReference || '',
                tx.verifiedAt,
              ])
            );
            downloadTextFile('bikram-pdf-payment-transactions.csv', csv, 'text/csv');
            onNotify('Payment transaction ledger CSV exported.');
          }}
          className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export Ledger CSV</span>
        </button>
      </div>

      {/* Verification Queue Cards */}
      {queueOrders.length === 0 ? (
        <AdminEmptyState
          title={
            queueFilter === 'pending'
              ? 'No payments awaiting verification'
              : 'No failed or refunded payments found'
          }
          description="UTR submissions never auto-approve orders. Any incoming UPI UTR or unverified PayU session appears here for manual verification or gateway reconciliation."
        />
      ) : (
        <div className="space-y-3">
          {queueOrders.map((order) => {
            const isBusy = busyOrderId === order.orderId;
            return (
              <div
                key={order.orderId}
                className="border border-slate-200 rounded-xl p-4 bg-white space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{order.orderId}</span>
                      <span className="text-slate-300" aria-hidden="true">&middot;</span>
                      <span className="font-semibold text-slate-800">
                        {order.customerName} ({order.customerPhone})
                      </span>
                      <span className="text-slate-300" aria-hidden="true">&middot;</span>
                      <span className="font-semibold text-indigo-700">{order.paymentMethod}</span>
                    </div>
                    <div className="text-slate-600 font-mono text-[11px]">
                      UTR / Reference: <strong className="text-slate-900">{order.utrReference || '—'}</strong>
                      {order.gatewayTxnId ? ` · TxnID: ${order.gatewayTxnId}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {order.items.map((i) => i.title).join(', ')} &middot; Submitted{' '}
                      {formatShortDateTime(order.createdAt)}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-lg font-bold text-slate-900 tabular-nums">
                      {formatInr(order.totalAmount)}
                    </div>
                    <div className="text-[11px] font-semibold text-amber-700">
                      {order.paymentStatus || 'submitted'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Verification remark (e.g., UTR matched in HDFC statement)"
                    maxLength={BLUEPRINT_LIMITS.order.adminNoteMax}
                    value={noteByOrderId[order.orderId] ?? order.adminNote ?? ''}
                    onChange={(e) =>
                      setNoteByOrderId((prev) => ({ ...prev, [order.orderId]: e.target.value }))
                    }
                    className="flex-1 min-w-[220px] min-h-[36px] px-3 py-1 text-xs rounded-lg border border-slate-300 bg-white"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDecision(order, 'approve')}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isBusy ? 'Saving...' : 'Verify payment'}</span>
                  </button>
                  {order.paymentStatus !== 'failed' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDecision(order, 'reject')}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reject UTR</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Server-Written Gateway Transaction Ledger */}
      <div className="border-t border-slate-200 pt-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Verified Payment Transaction Ledger ({filteredTransactions.length})
            </h3>
            <p className="text-xs text-slate-500">
              Immutable ledger entries written by PayU webhook hash verification and admin approval.
            </p>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {paymentEvents.length} audit event(s) logged
          </span>
        </div>

        {pagedTx.items.length === 0 ? (
          <AdminEmptyState
            title="No gateway ledger records yet"
            description="Verified PayU callbacks and admin-approved UTR verifications record immutable entries in payment_transactions."
          />
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Tx / Reference</th>
                  <th className="py-2.5 px-3 font-semibold">Order</th>
                  <th className="py-2.5 px-3 font-semibold">Gateway</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                  <th className="py-2.5 px-3 font-semibold">Hash Proof</th>
                  <th className="py-2.5 px-4 font-semibold">Status &amp; Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedTx.items.map((tx) => (
                  <tr key={tx.txId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono text-[11px] text-slate-800">
                      <div className="font-semibold text-slate-900">{tx.txId}</div>
                      {tx.rawReference && (
                        <div className="text-slate-500 truncate max-w-[200px]">
                          Ref: {tx.rawReference}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                      {tx.orderId}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{tx.gateway}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                      {formatInr(tx.amount)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-semibold ${
                          tx.hashVerified ? 'text-emerald-700' : 'text-slate-600'
                        }`}
                      >
                        {tx.hashVerified ? 'SHA-512 Verified' : 'Admin Audited'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 tabular-nums">
                      <span
                        className={`font-semibold ${
                          tx.status === 'verified'
                            ? 'text-emerald-700'
                            : tx.status === 'refunded'
                            ? 'text-amber-700'
                            : 'text-rose-700'
                        }`}
                      >
                        {tx.status}
                      </span>{' '}
                      <span className="text-slate-500">
                        &middot; {formatShortDateTime(tx.verifiedAt)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminPaginationBar pagination={pagedTx} onPageChange={setTxPage} />
      </div>
    </div>
  );
};
