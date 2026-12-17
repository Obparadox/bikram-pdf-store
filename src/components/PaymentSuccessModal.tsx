import { useTranslate } from '../language';
import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  LogIn,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BLUEPRINT_LIMITS,
  OrderRecord,
  PendingPaymentRedirectSession,
  STORE_INFO,
  downloadPurchasePassPdf,
  formatWhatsappNumber,
} from '../data/storeData';

export interface PaymentRedirectInfo {
  redirectState: 'success' | 'pending' | 'failed';
  rawStatus?: string;
  reason?: string;
  txnid: string;
  orderId: string;
  amountPaid: number;
  discountCode?: string;
  discountAmount?: number;
  session: PendingPaymentRedirectSession | null;
  items: Array<{
    id: string;
    title: string;
    price: number;
    pages: number;
  }>;
}

interface PaymentSuccessModalProps {
  isOpen: boolean;
  redirectInfo: PaymentRedirectInfo | null;
  matchedOrder?: OrderRecord | null;
  user: User | null;
  whatsappNumber: string;
  orderSaved: boolean;
  onSyncOrder: () => Promise<void>;
  onRequestProtectedDownload?: (
    orderId: string,
    bookId?: string
  ) => Promise<{ downloadUrl: string; expiresAt?: string; source: 'signed_url' | 'order_link' }>;
  onTrackBookDownload?: (bookId: string) => Promise<void> | void;
  onRetryPayment?: () => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const PaymentSuccessModal: React.FC<PaymentSuccessModalProps> = ({
  isOpen,
  redirectInfo,
  matchedOrder,
  user,
  whatsappNumber,
  orderSaved,
  onSyncOrder,
  onRequestProtectedDownload,
  onTrackBookDownload,
  onRetryPayment,
  onClose,
  onNotify,
}) => {
  const tr = useTranslate();
  const [isSyncing, setIsSyncing] = useState(false);
  const [downloadingBookId, setDownloadingBookId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !redirectInfo) return null;

  const isVerifiedOrder = Boolean(
    matchedOrder &&
      matchedOrder.paymentStatus === 'verified' &&
      matchedOrder.status === 'verified_delivered'
  );
  const isFailed =
    !isVerifiedOrder &&
    (redirectInfo.redirectState === 'failed' ||
      matchedOrder?.paymentStatus === 'failed' ||
      matchedOrder?.status === 'cancelled');

  const displayItems = matchedOrder?.items?.length ? matchedOrder.items : redirectInfo.items;
  const displayAmount = matchedOrder?.totalAmount ?? redirectInfo.amountPaid;
  const dlCount = matchedOrder?.downloadCount ?? 0;
  const dlMax = matchedOrder?.maxDownloads ?? BLUEPRINT_LIMITS.order.defaultMaxDownloads;

  const waNum = formatWhatsappNumber(whatsappNumber);
  const itemLines = displayItems
    .map((item, idx) => `${idx + 1}. ${item.title} (Rs.${item.price})`)
    .join('\n');
  const waMsg = encodeURIComponent(
    [
      isFailed
        ? `Hello Bikram, my payment attempt at ${STORE_INFO.fullStoreName} needs assistance.`
        : `Hello Bikram, I placed an order at ${STORE_INFO.fullStoreName}.`,
      `Order ID: ${redirectInfo.orderId}`,
      redirectInfo.txnid ? `Payment Ref / Txn ID: ${redirectInfo.txnid}` : '',
      displayAmount ? `Amount: Rs.${displayAmount}` : '',
      itemLines ? `Books:\n${itemLines}` : '',
      isFailed
        ? `Status: Payment Failed — please help me complete checkout.`
        : `Please verify and confirm PDF delivery if pending.`,
    ]
      .filter(Boolean)
      .join('\n')
  );

  const handleSaveOrderClick = async () => {
    if (isSyncing || orderSaved) return;
    setIsSyncing(true);
    try {
      await onSyncOrder();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleProtectedItemDownload = async (bookId: string) => {
    if (!matchedOrder || downloadingBookId || !onRequestProtectedDownload) return;
    setDownloadingBookId(bookId);
    try {
      const res = await onRequestProtectedDownload(matchedOrder.orderId, bookId);
      const anchor = document.createElement('a');
      anchor.href = res.downloadUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      void onTrackBookDownload?.(bookId);
      onNotify(
        res.source === 'signed_url'
          ? 'Protected 5-minute PDF download link opened.'
          : 'Verified PDF delivery link opened.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to open protected PDF link.';
      onNotify(msg);
    } finally {
      setDownloadingBookId(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-redirect-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col">
        <div
          className={`text-white px-5 sm:px-6 py-4 flex items-center justify-between sticky top-0 z-10 shrink-0 ${
            isVerifiedOrder
              ? 'bg-emerald-800 dark:bg-emerald-900'
              : isFailed
              ? 'bg-rose-800 dark:bg-rose-900'
              : 'bg-slate-900 dark:bg-slate-950'
          }`}
        >
          <div className="flex items-center gap-3">
            {isVerifiedOrder ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-300" />
            ) : isFailed ? (
              <XCircle className="w-5 h-5 shrink-0 text-rose-300" />
            ) : (
              <Clock className="w-5 h-5 shrink-0 text-amber-300" />
            )}
            <div>
              <h3 id="payment-redirect-title" className="text-base font-serif font-bold">
                {isVerifiedOrder
                  ? tr("Payment Verified — PDF Ready")
                  : isFailed
                  ? 'Payment Failed or Cancelled'
                  : 'Payment Verification In Progress'}
              </h3>
              <p className="text-xs text-white/80 font-mono tabular-nums">
                {redirectInfo.orderId}
                {redirectInfo.txnid ? ` · ${redirectInfo.txnid}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment status modal"
            className="min-h-[40px] min-w-[40px] -mr-2 inline-flex items-center justify-center text-white/85 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {isVerifiedOrder ? (
            <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-2xl p-4 space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-emerald-950 dark:text-emerald-200">
                <span>Server Payment Verified &amp; Unlocked</span>
                {displayAmount > 0 && (
                  <span className="font-mono tabular-nums text-sm">Paid ₹{displayAmount}</span>
                )}
              </div>
              <p className="text-xs text-emerald-900 dark:text-emerald-300 leading-relaxed">
                Your payment has been verified against PayU / store records. Download your protected PDF edition(s) below ({dlCount}/{dlMax} downloads used).
              </p>
            </div>
          ) : isFailed ? (
            <div className="bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-rose-950 dark:text-rose-200">
                <AlertCircle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" />
                <span>{tr("Payment Not Completed")}</span>
              </div>
              <p className="text-xs text-rose-900 dark:text-rose-300 leading-relaxed">
                {redirectInfo.reason ||
                  matchedOrder?.adminNote ||
                  'PayU reported that the transaction failed, timed out, or was cancelled before capture. No paid PDF links are unlocked.'}
              </p>
              {onRetryPayment && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRetryPayment();
                  }}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{tr("Retry Checkout")}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-950 dark:text-amber-200">
                <span>{tr("Awaiting Authoritative Payment Confirmation")}</span>
                {displayAmount > 0 && (
                  <span className="font-mono tabular-nums text-sm">₹{displayAmount}</span>
                )}
              </div>
              <p className="text-xs text-amber-900 dark:text-amber-300 leading-relaxed">
                Redirect parameters alone do not unlock paid PDFs. Your PDFs unlock in <strong>{tr("Customer Hub")}</strong> as soon as store owner verification completes.
              </p>
            </div>
          )}

          {redirectInfo.discountCode && (redirectInfo.discountAmount || 0) > 0 && (
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl px-3.5 py-2">
              Promo {redirectInfo.discountCode} applied: saved ₹{redirectInfo.discountAmount}
            </p>
          )}

          <div className="space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Order Items ({displayItems.length || 1})
            </div>

            {displayItems.length > 0 ? (
              displayItems.map((item) => (
                <div
                  key={item.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 bg-slate-50/70 dark:bg-slate-800/50 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-serif font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        {item.pages} pages · Digital PDF (₹{item.price})
                      </div>
                    </div>
                    <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                  </div>

                  {isVerifiedOrder ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {onRequestProtectedDownload ? (
                        <button
                          type="button"
                          disabled={downloadingBookId === item.id}
                          onClick={() => handleProtectedItemDownload(item.id)}
                          className="min-h-[42px] flex-1 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {downloadingBookId === item.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Download className="w-4 h-4" />
                          )}
                          <span>
                            {downloadingBookId === item.id
                              ? 'Generating Protected Link...'
                              : (matchedOrder?.items.length ?? 0) > 1 ? 'Open order folder' : tr("Open PDF")}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            downloadPurchasePassPdf({
                              orderId: redirectInfo.orderId,
                              txnid: redirectInfo.txnid,
                              bookTitle: item.title,
                              pages: item.pages,
                              amountPaid: displayAmount || item.price,
                              customerName:
                                matchedOrder?.customerName || redirectInfo.session?.customerName,
                            });
                            void onTrackBookDownload?.(item.id);
                            onNotify('Verified PDF Purchase Pass downloaded.');
                          }}
                          className="min-h-[42px] flex-1 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-slate-900 dark:bg-indigo-600 hover:bg-indigo-700 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Download Verified Purchase Pass</span>
                        </button>
                      )}
                    </div>
                  ) : !isFailed ? (
                    <button
                      type="button"
                      onClick={() => {
                        downloadPurchasePassPdf({
                          orderId: redirectInfo.orderId,
                          txnid: redirectInfo.txnid,
                          bookTitle: item.title,
                          pages: item.pages,
                          amountPaid: displayAmount || item.price,
                          customerName: redirectInfo.session?.customerName,
                        });
                        onNotify('Order Receipt PDF downloaded.');
                      }}
                      className="min-h-[40px] w-full px-4 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{tr("Download Order Receipt PDF")}</span>
                    </button>
                  ) : null}
                </div>
              ))
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-4 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  Transaction reference{' '}
                  <strong className="font-mono">{redirectInfo.txnid || redirectInfo.orderId}</strong>{' '}
                  recorded. Use Check PayU Status above or contact WhatsApp support below with your Order ID.
                </p>
              </div>
            )}
          </div>

          <div className="space-y-2.5 border-t border-slate-200 dark:border-slate-800 pt-4">
            {!orderSaved && !isFailed && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={handleSaveOrderClick}
                className="min-h-[44px] w-full px-4 py-2 rounded-xl text-xs font-semibold border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-900 dark:text-indigo-200 hover:bg-indigo-100 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {user ? <ShieldCheck className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                <span>
                  {isSyncing
                    ? 'Saving Order to Account...'
                    : user
                    ? 'Save Order to My PDF Orders'
                    : 'Sign in with Google & Save Order'}
                </span>
              </button>
            )}

            {orderSaved && (
              <div className="text-xs text-center font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl py-2.5 px-3">
                {tr("Order")} {redirectInfo.orderId} is tracked inside Customer Hub.
              </div>
            )}

            <a
              href={`https://wa.me/${waNum}?text=${waMsg}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] w-full px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <MessageSquare className="w-4 h-4" />
              <span>WhatsApp Support ({STORE_INFO.phoneDisplay})</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] w-full px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {tr("Continue Browsing Store")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
