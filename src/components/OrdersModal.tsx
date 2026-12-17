import { useTranslate } from '../language';
import { orderAddress } from '../utils/pdfDelivery';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  Headset,
  History,
  Loader2,
  LogIn,
  Mail,
  MessageSquare,
  Receipt,
  Save,
  Search,
  Trash2,
  User as UserIcon,
  X,
  XCircle,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  CspEnquiryRecord,
  DownloadLogRecord,
  OrderRecord,
  PaymentEventRecord,
  PriceAlertRecord,
  UserProfile,
  formatOrderStatus,
  formatWhatsappNumber,
} from '../data/storeData';
import { PWAInstallButton } from './PWAInstallButton';

export type CustomerHubTab = 'orders' | 'downloads' | 'alerts' | 'profile';

interface OrdersModalProps {
  isOpen: boolean;
  initialTab?: CustomerHubTab;
  user: User | null;
  userProfile?: UserProfile | null;
  orders: OrderRecord[];
  books?: BookItem[];
  downloadLogs?: DownloadLogRecord[];
  priceAlerts?: PriceAlertRecord[];
  cspEnquiries?: CspEnquiryRecord[];
  userSubscribedEmail?: string | null;
  paymentEvents?: PaymentEventRecord[];
  whatsappNumber: string;
  onClose: () => void;
  onSignIn: () => void;
  onCancelOrder: (orderId: string) => Promise<void>;
  onSaveProfile?: (payload: {
    displayName: string;
    phone: string;
    city: string;
    preferredCategories?: string[];
    emailOrderUpdates?: boolean;
  }) => Promise<void>;
  onRequestProtectedDownload?: (
    orderId: string,
    bookId?: string
  ) => Promise<{ downloadUrl: string; expiresAt?: string; source: 'signed_url' | 'order_link' }>;
  onTrackBookDownload?: (bookId: string) => Promise<void> | void;
  onDeletePriceAlert?: (alertId: string) => Promise<void>;
  onSubscribeNewsletter?: (email: string) => Promise<void>;
  onUnsubscribeNewsletter?: () => Promise<void>;
  onPreviewBook?: (bookId: string) => void;
  onBuyBook?: (book: BookItem) => void;
  onNotify?: (msg: string) => void;
}

type OrderHistoryFilter = 'all' | 'verified' | 'pending' | 'failed';

function formatPaymentStatusLabel(status?: OrderRecord['paymentStatus']): string {
  if (status === 'verified') return 'Paid · Verified';
  if (status === 'submitted') return 'Ref Submitted';
  if (status === 'failed') return 'Payment Failed';
  if (status === 'refunded') return 'Refunded';
  return 'Awaiting Payment';
}

export const OrdersModal: React.FC<OrdersModalProps> = ({
  isOpen,
  initialTab = 'orders',
  user,
  userProfile,
  orders,
  books = [],
  downloadLogs = [],
  priceAlerts = [],
  cspEnquiries = [],
  userSubscribedEmail = null,
  paymentEvents = [],
  whatsappNumber,
  onClose,
  onSignIn,
  onCancelOrder,
  onSaveProfile,
  onRequestProtectedDownload,
  onTrackBookDownload,
  onDeletePriceAlert,
  onSubscribeNewsletter,
  onUnsubscribeNewsletter,
  onPreviewBook,
  onBuyBook,
  onNotify,
}) => {
  const tr = useTranslate();
  const [activeTab, setActiveTab] = useState<CustomerHubTab>(initialTab);
  const [orderFilter, setOrderFilter] = useState<OrderHistoryFilter>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [expandedLogOrderId, setExpandedLogOrderId] = useState<string | null>(null);
  const [removingAlertId, setRemovingAlertId] = useState<string | null>(null);
  const [newsletterInput, setNewsletterInput] = useState('');
  const [newsletterBusy, setNewsletterBusy] = useState(false);

  const [profileName, setProfileName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [profileCity, setProfileCity] = useState('');
  const [profileCategories, setProfileCategories] = useState<string[]>([]);
  const [profileEmailUpdates, setProfileEmailUpdates] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setOrderFilter('all');
    setOrderSearch('');
    setExpandedLogOrderId(null);
    setProfileName(userProfile?.displayName || user?.displayName || '');
    setProfilePhone(userProfile?.phone || '');
    setProfileCity(userProfile?.city || '');
    setProfileCategories(userProfile?.preferredCategories || []);
    setProfileEmailUpdates(userProfile?.emailOrderUpdates !== false);
    setNewsletterInput(userSubscribedEmail || user?.email || '');
  }, [isOpen, initialTab, userProfile, user, userSubscribedEmail]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const booksById = useMemo(() => {
    const map = new Map<string, BookItem>();
    for (const book of books) {
      map.set(book.id, book);
    }
    return map;
  }, [books]);

  const eventsByOrderId = useMemo(() => {
    const map = new Map<string, PaymentEventRecord[]>();
    for (const evt of paymentEvents) {
      const existing = map.get(evt.orderId) || [];
      existing.push(evt);
      map.set(evt.orderId, existing);
    }
    return map;
  }, [paymentEvents]);

  const verifiedLibraryEntries = useMemo(() => {
    const entries: Array<{
      order: OrderRecord;
      bookId: string;
      title: string;
      dlCount: number;
      dlMax: number;
    }> = [];
    for (const order of orders) {
      const isVerified =
        order.status === 'verified_delivered' &&
        (!order.paymentStatus || order.paymentStatus === 'verified');
      if (!isVerified) continue;
      const dlCount = order.downloadCount ?? 0;
      const dlMax = order.maxDownloads ?? BLUEPRINT_LIMITS.order.defaultMaxDownloads;
      for (const item of order.items) {
        entries.push({
          order,
          bookId: item.id,
          title: booksById.get(item.id)?.title || item.title,
          dlCount,
          dlMax,
        });
      }
    }
    return entries;
  }, [orders, booksById]);

  const activeAlertsCount = useMemo(
    () => priceAlerts.filter((a) => a.isActive).length,
    [priceAlerts]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      const isVerified =
        order.status === 'verified_delivered' &&
        (!order.paymentStatus || order.paymentStatus === 'verified');
      const isFailedOrCancelled =
        order.status === 'cancelled' ||
        order.paymentStatus === 'failed' ||
        order.paymentStatus === 'refunded';

      if (orderFilter === 'verified' && !isVerified) return false;
      if (orderFilter === 'pending' && (isVerified || isFailedOrCancelled)) return false;
      if (orderFilter === 'failed' && !isFailedOrCancelled) return false;

      if (!q) return true;
      return (
        order.orderId.toLowerCase().includes(q) ||
        order.utrReference.toLowerCase().includes(q) ||
        order.items.some((item) => item.title.toLowerCase().includes(q))
      );
    });
  }, [orders, orderFilter, orderSearch]);

  if (!isOpen) return null;

  const targetWa = formatWhatsappNumber(whatsappNumber);

  const handleCancelClick = async (orderId: string) => {
    if (cancellingId) return;
    setCancellingId(orderId);
    try {
      await onCancelOrder(orderId);
    } finally {
      setCancellingId(null);
    }
  };

  const handleProtectedItemDownload = async (order: OrderRecord, bookId: string) => {
    const key = `${order.orderId}:${bookId}`;
    if (downloadingKey) return;
    if (!onRequestProtectedDownload) {
      void onTrackBookDownload?.(bookId);
      return;
    }

    setDownloadingKey(key);
    try {
      const res = await onRequestProtectedDownload(order.orderId, bookId);
      const anchor = document.createElement('a');
      anchor.href = res.downloadUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      void onTrackBookDownload?.(bookId);
      if (res.source === 'signed_url') {
        onNotify?.('Protected 5-minute PDF download link opened.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch protected PDF link.';
      onNotify?.(msg);
    } finally {
      setDownloadingKey(null);
    }
  };

  const togglePreferredCategory = (category: string) => {
    setProfileCategories((prev) => {
      if (prev.includes(category)) {
        return prev.filter((c) => c !== category);
      }
      if (prev.length >= BLUEPRINT_LIMITS.user.preferredCategoriesMax) {
        onNotify?.(`Select up to ${BLUEPRINT_LIMITS.user.preferredCategoriesMax} categories.`);
        return prev;
      }
      return [...prev, category];
    });
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveProfile || profileSaving) return;

    setProfileSaving(true);
    try {
      await onSaveProfile({
        displayName: profileName,
        phone: profilePhone,
        city: profileCity,
        preferredCategories: profileCategories,
        emailOrderUpdates: profileEmailUpdates,
      });
      onNotify?.('Account profile & preferences updated.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update profile.';
      onNotify?.(msg);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleRemoveAlert = async (alertId: string) => {
    if (!onDeletePriceAlert || removingAlertId) return;
    setRemovingAlertId(alertId);
    try {
      await onDeletePriceAlert(alertId);
      onNotify?.('Price drop alert removed.');
    } catch {
      onNotify?.('Could not remove price drop alert.');
    } finally {
      setRemovingAlertId(null);
    }
  };

  const handleHubNewsletterToggle = async () => {
    if (newsletterBusy) return;
    setNewsletterBusy(true);
    try {
      if (userSubscribedEmail && onUnsubscribeNewsletter) {
        await onUnsubscribeNewsletter();
        onNotify?.('Unsubscribed from release alerts.');
      } else if (onSubscribeNewsletter) {
        const cleanEmail = newsletterInput.trim().toLowerCase();
        if (!BLUEPRINT_LIMITS.subscriber.emailPattern.test(cleanEmail)) {
          onNotify?.('Please enter a valid email address.');
          return;
        }
        await onSubscribeNewsletter(cleanEmail);
        onNotify?.(`Subscribed ${cleanEmail} to PDF release alerts.`);
      }
    } catch {
      onNotify?.('Could not update newsletter preference.');
    } finally {
      setNewsletterBusy(false);
    }
  };

  const headerTitle =
    activeTab === 'profile'
      ? 'Customer Profile & Alerts'
      : activeTab === 'downloads'
      ? `PDF Library & Downloads (${downloadLogs.length})`
      : activeTab === 'alerts'
      ? 'Price Alerts & Enquiries'
      : `My PDF Orders${orders.length > 0 ? ` (${orders.length})` : ''}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customer Library, Orders and Profile"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
        <div className="bg-slate-900 dark:bg-slate-950 text-white px-5 sm:px-6 py-4 flex items-center justify-between shrink-0 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center shrink-0">
              {activeTab === 'profile' ? (
                <UserIcon className="w-4 h-4 text-indigo-200" />
              ) : activeTab === 'downloads' ? (
                <Download className="w-4 h-4 text-emerald-300" />
              ) : activeTab === 'alerts' ? (
                <Bell className="w-4 h-4 text-amber-300" />
              ) : (
                <Receipt className="w-4 h-4 text-indigo-200" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-serif font-bold tabular-nums truncate">{headerTitle}</h3>
              <p className="text-[11px] text-slate-300 truncate">
                {user
                  ? `Signed in as ${user.email} · Easy 1-click PDF downloads & order tracking`
                  : 'Sign in with Google to access your digital books on any device'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close orders and account modal"
            className="min-h-[40px] min-w-[40px] -mr-2 inline-flex items-center justify-center rounded-xl text-white/85 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {user && (
          <div className="bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 pt-3 pb-3 space-y-3 shrink-0">
            {/* Non-Technical Customer Quick Summary Strip */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('downloads')}
                className="text-left p-2.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300 transition-colors cursor-pointer"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  {tr("Ready PDFs")}
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {verifiedLibraryEntries.length}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="text-left p-2.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300 transition-colors cursor-pointer"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                  {tr("Total Orders")}
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {orders.length}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('alerts')}
                className="text-left p-2.5 rounded-xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 hover:border-indigo-300 transition-colors cursor-pointer"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  {tr("Alerts & CSP")}
                </div>
                <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
                  {activeAlertsCount + cspEnquiries.length}
                </div>
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Customer Account Sections"
              className="flex gap-2 overflow-x-auto no-scrollbar"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'orders'}
                onClick={() => setActiveTab('orders')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'orders'
                    ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="tabular-nums">{tr("My Orders (")}{orders.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'downloads'}
                onClick={() => setActiveTab('downloads')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'downloads'
                    ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="tabular-nums">
                  {tr("PDF Library (")}{verifiedLibraryEntries.length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'alerts'}
                onClick={() => setActiveTab('alerts')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'alerts'
                    ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="tabular-nums">
                  {tr("Price Alerts & CSP (")}{activeAlertsCount + cspEnquiries.length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'profile'}
                onClick={() => setActiveTab('profile')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeTab === 'profile'
                    ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tr("My Profile")}</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-slate-50/70 dark:bg-slate-950/60">
          {!user ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-7 text-center space-y-3.5">
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 mx-auto flex items-center justify-center">
                <Receipt className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  {tr("Sign in to view your PDF library & orders")}
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Your order receipts, download history, price-drop alerts, and saved preferences sync securely across all your devices.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="min-h-[44px] px-5 py-2 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] inline-flex items-center justify-center gap-2 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>{tr("Sign in with Google")}</span>
              </button>
            </div>
          ) : activeTab === 'profile' ? (
            <form
              onSubmit={handleProfileSubmit}
              className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {userProfile?.displayName || user.displayName || 'Customer'}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{user.email}</div>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md shrink-0">
                  {userProfile?.role === 'admin' ? tr("Admin") : 'Verified Member'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label htmlFor="profileDisplayName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {tr("Full Name *")}
                  </label>
                  <input
                    id="profileDisplayName"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.user.displayNameMax}
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="profilePhone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {tr("WhatsApp / Mobile Number")}
                  </label>
                  <input
                    id="profilePhone"
                    type="tel"
                    maxLength={BLUEPRINT_LIMITS.user.phoneMax}
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder={tr("10-digit mobile number")}
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-lg border border-slate-200 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label htmlFor="profileCity" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {tr("City / District (Optional)")}
                  </label>
                  <input
                    id="profileCity"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.user.cityMax}
                    value={profileCity}
                    onChange={(e) => setProfileCity(e.target.value)}
                    placeholder="e.g., South 24 Parganas"
                    className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {/* Preferred Study / Service Categories */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    Preferred Topics (personalizes recommendations)
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {profileCategories.length}/{BLUEPRINT_LIMITS.user.preferredCategoriesMax}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {BLUEPRINT_LIMITS.book.categories.map((cat) => {
                    const checked = profileCategories.includes(cat);
                    return (
                      <label
                        key={cat}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'border-indigo-300 bg-indigo-50/70 text-indigo-950 font-semibold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePreferredCategory(cat)}
                          className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
                        />
                        <span className="truncate">{tr(cat)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Email Order Notifications Preference */}
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profileEmailUpdates}
                  onChange={(e) => setProfileEmailUpdates(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
                />
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                    <span>Email notifications for order &amp; delivery updates</span>
                  </div>
                  <p className="text-slate-500 leading-relaxed">
                    Receive transactional updates when orders are logged, payment is verified, or your PDF download is unlocked.
                  </p>
                </div>
              </label>

              {/* PWA Offline Install Option */}
              <div className="space-y-2">
                <PWAInstallButton variant="drawer" />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[11px] text-slate-600 font-mono break-all">
                Account UID: {user.uid}
              </div>

              <button
                type="submit"
                disabled={profileSaving || !onSaveProfile}
                className="min-h-[44px] w-full px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] disabled:opacity-60 inline-flex items-center justify-center gap-2 transition-colors"
              >
                {profileSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{profileSaving ? 'Saving Profile...' : tr("Save Account Profile")}</span>
              </button>
            </form>
          ) : activeTab === 'downloads' ? (
            <div className="space-y-4">
              {orders.filter(order => order.status === 'pending_verification' && order.paymentStatus === 'verified').map(order =>
                <div key={order.orderId} className="rounded-xl bg-amber-50 text-amber-900 text-sm p-4">
                  Payment verified · Delivery pending for {order.items.map(i => i.title).join(', ')} ({order.orderId}).
                  Use your purchase email for restricted Drive files.
                </div>
              )}
              {/* Ready-to-Download Purchased PDFs */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {tr("Your Purchased PDF Library (")}{verifiedLibraryEntries.length})
                  </h4>
                  <span className="text-[11px] text-slate-500">{tr("Use your purchase email in Drive")}</span>
                </div>

                {verifiedLibraryEntries.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    {tr("Your PDFs appear here once the store verifies payment and attaches your delivery link.")}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {verifiedLibraryEntries.map((entry) => {
                      const dlKey = `${entry.order.orderId}:${entry.bookId}`;
                      const isBusy = downloadingKey === dlKey;
                      const quotaExhausted = entry.dlCount >= entry.dlMax;
                      return (
                        <div
                          key={dlKey}
                          className="border border-slate-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {entry.title}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                              {tr("Order")} <span className="font-mono">{entry.order.orderId}</span> &middot;{' '}
                              {entry.dlCount}/{entry.dlMax} downloads used
                            </div>
                          </div>
                          {!orderAddress(entry.order.pdfDeliveryLink || '', entry.order.items.length) ? (
                            <span className="text-xs text-amber-700">Link pending · Contact support with this order ID</span>
                          ) : onRequestProtectedDownload ? (
                            <button
                              type="button"
                              disabled={Boolean(downloadingKey) || quotaExhausted}
                              onClick={() => handleProtectedItemDownload(entry.order, entry.bookId)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {quotaExhausted
                                  ? tr("Limit Reached")
                                  : isBusy
                                  ? tr("Preparing...")
                                  : entry.order.items.length > 1 ? 'Open order folder' : tr("Open PDF")}
                              </span>
                            </button>
                          ) : entry.order.pdfDeliveryLink ? (
                            <a
                              href={entry.order.pdfDeliveryLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => {
                                void onTrackBookDownload?.(entry.bookId);
                              }}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] inline-flex items-center justify-center gap-1.5 shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>{tr("Open PDF")}</span>
                            </a>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Download Audit History */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 inline-flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                    <span>Download Activity History ({downloadLogs.length})</span>
                  </h4>
                </div>

                {downloadLogs.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    No protected PDF download links have been issued yet on this account.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {downloadLogs.map((log) => {
                      const resolvedBook = booksById.get(log.bookId);
                      const isExpired =
                        log.expiresAt && new Date(log.expiresAt).getTime() < Date.now();
                      return (
                        <div
                          key={log.logId}
                          className="border border-slate-200/80 bg-slate-50/70 rounded-lg px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {resolvedBook?.title || `Book (${log.bookId})`}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                              <span className="font-mono">{log.orderId}</span> &middot;{' '}
                              {new Date(log.issuedAt).toLocaleString()}
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-semibold shrink-0 ${
                              isExpired ? 'text-slate-500' : 'text-emerald-700'
                            }`}
                          >
                            {isExpired ? tr("Link Expired") : 'Issued'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'alerts' ? (
            <div className="space-y-4">
              {/* Price-Drop Alerts */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Price-Drop Watchlist ({priceAlerts.length})
                  </h4>
                  <span className="text-[11px] text-slate-500">Synced with your account</span>
                </div>

                {priceAlerts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    Open any book preview and click &ldquo;Notify me on price drop&rdquo; to track price reductions.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {priceAlerts.map((alert) => {
                      const currentBook = booksById.get(alert.bookId);
                      const currentPrice = currentBook?.price ?? alert.priceAtAlert;
                      const droppedBy =
                        currentBook && currentBook.price < alert.priceAtAlert
                          ? Math.round((alert.priceAtAlert - currentBook.price) * 100) / 100
                          : 0;
                      return (
                        <div
                          key={alert.alertId}
                          className={`border rounded-xl p-3 space-y-2 ${
                            droppedBy > 0
                              ? 'border-emerald-300 bg-emerald-50/50'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {currentBook?.title || alert.bookTitle}
                              </div>
                              <div className="text-[11px] text-slate-600 tabular-nums mt-0.5">
                                Saved at &#8377;{alert.priceAtAlert} &middot; Current Price:{' '}
                                <strong>&#8377;{currentPrice}</strong>
                              </div>
                            </div>
                            {droppedBy > 0 && (
                              <span className="text-[11px] font-bold text-emerald-700 shrink-0 tabular-nums">
                                Save &#8377;{droppedBy}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {currentBook && onPreviewBook && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onPreviewBook(currentBook.id);
                                }}
                                className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                              >
                                {tr("View Book")}
                              </button>
                            )}
                            {currentBook && onBuyBook && droppedBy > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onBuyBook(currentBook);
                                }}
                                className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81]"
                              >
                                Buy at &#8377;{currentBook.price}
                              </button>
                            )}
                            {onDeletePriceAlert && (
                              <button
                                type="button"
                                disabled={removingAlertId === alert.alertId}
                                onClick={() => handleRemoveAlert(alert.alertId)}
                                className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 inline-flex items-center gap-1 ml-auto"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Newsletter Subscription Status */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                  <span>New PDF Release Newsletter</span>
                </h4>
                {userSubscribedEmail ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-800 font-medium">
                      Active alerts sent to <strong>{userSubscribedEmail}</strong>
                    </span>
                    {onUnsubscribeNewsletter && (
                      <button
                        type="button"
                        disabled={newsletterBusy}
                        onClick={handleHubNewsletterToggle}
                        className="min-h-[32px] px-3 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                      >
                        {newsletterBusy ? 'Updating...' : tr("Unsubscribe")}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={newsletterInput}
                      onChange={(e) => setNewsletterInput(e.target.value)}
                      placeholder="your@email.com"
                      aria-label="Newsletter email address"
                      className="flex-1 min-h-[36px] px-3 py-1.5 text-xs rounded-lg border border-slate-200"
                    />
                    <button
                      type="button"
                      disabled={newsletterBusy || !onSubscribeNewsletter}
                      onClick={handleHubNewsletterToggle}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 shrink-0"
                    >
                      {newsletterBusy ? 'Subscribing...' : tr("Subscribe")}
                    </button>
                  </div>
                )}
              </div>

              {/* Customer CSP Service Enquiries */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 inline-flex items-center gap-1.5">
                  <Headset className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                  <span>CSP &amp; Printing Enquiries ({cspEnquiries.length})</span>
                </h4>

                {cspEnquiries.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No CSP or PVC printing service enquiries submitted yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {cspEnquiries.map((enq) => (
                      <div
                        key={enq.enquiryId}
                        className="border border-slate-200 rounded-lg p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 truncate">
                            {enq.serviceTitle}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wide text-indigo-700 shrink-0">
                            {enq.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {enq.enquiryId} &middot; {new Date(enq.createdAt).toLocaleDateString()}
                        </div>
                        <p className="text-slate-600">{enq.notes}</p>
                        {enq.adminNote && (
                          <div className="text-[11px] text-emerald-700 font-medium pt-0.5">
                            Desk Update: {enq.adminNote}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-7 text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-slate-100 text-slate-500 mx-auto flex items-center justify-center">
                <Receipt className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">{tr("No orders yet")}</p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Your confirmed PDF orders, verification status, and download links will appear here.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold bg-[#1e1b4b] hover:bg-[#312e81] text-white transition-colors"
              >
                {tr("Browse Bookstore")}
              </button>
            </div>
          ) : (
            <>
              <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder={tr("Search Order ID or book title...")}
                    aria-label="Search my orders"
                    className="w-full min-h-[36px] pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'verified', label: 'Verified & Ready' },
                      { id: 'pending', label: 'Pending Verification' },
                      { id: 'failed', label: 'Failed / Cancelled' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setOrderFilter(f.id)}
                      className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        orderFilter === f.id
                          ? 'bg-[#1e1b4b] text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {tr(f.label)}
                    </button>
                  ))}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
                  <p className="text-xs font-semibold text-slate-700">
                    {tr("No matching orders found")}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setOrderFilter('all');
                      setOrderSearch('');
                    }}
                    className="text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    {tr("Reset filters")}
                  </button>
                </div>
              ) : (
                filteredOrders.map((order) => {
                  const itemsText = order.items
                    .map((i, idx) => `${idx + 1}. ${i.title} (Rs.${i.price})`)
                    .join('\n');
                  const waMsg = encodeURIComponent(
                    `Order ${order.orderId} (${order.paymentMethod} Ref: ${order.utrReference})\nTotal: Rs.${order.totalAmount}\n${itemsText}\nPlease send my PDF.`
                  );
                  const isVerifiedPaid =
                    order.status === 'verified_delivered' &&
                    (!order.paymentStatus || order.paymentStatus === 'verified');
                  const isCancelledOrFailed =
                    order.status === 'cancelled' ||
                    order.paymentStatus === 'failed' ||
                    order.paymentStatus === 'refunded';
                  const hasDirectOrBackendDownload = Boolean(
                    isVerifiedPaid && (order.pdfDeliveryLink || onRequestProtectedDownload)
                  );
                  const dlCount = order.downloadCount ?? 0;
                  const dlMax = order.maxDownloads ?? BLUEPRINT_LIMITS.order.defaultMaxDownloads;
                  const orderEvents = eventsByOrderId.get(order.orderId) || [];
                  const isLogExpanded = expandedLogOrderId === order.orderId;

                  return (
                    <article
                      key={order.orderId}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                              {order.orderId}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">&middot;</span>
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                isVerifiedPaid
                                  ? 'text-emerald-700'
                                  : isCancelledOrFailed
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {isVerifiedPaid ? (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              ) : isCancelledOrFailed ? (
                                <XCircle className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{tr(formatOrderStatus(order.status))}</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                            {new Date(order.createdAt).toLocaleString()} &middot;{' '}
                            {tr(formatPaymentStatusLabel(order.paymentStatus))}
                          </div>
                        </div>
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          &#8377;{order.totalAmount}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-700">
                        {order.items.map((item) => {
                          const dlKey = `${order.orderId}:${item.id}`;
                          const isBusy = downloadingKey === dlKey;
                          return (
                            <div key={item.id} className="space-y-1.5">
                              <div className="flex justify-between gap-2">
                                <span className="truncate font-medium text-slate-800">
                                  {item.title}
                                </span>
                                <span className="tabular-nums shrink-0 font-medium text-slate-900">
                                  &#8377;{item.price}
                                </span>
                              </div>
                              {hasDirectOrBackendDownload &&
                                (onRequestProtectedDownload ? (
                                  <button
                                    type="button"
                                    disabled={Boolean(downloadingKey)}
                                    onClick={() => handleProtectedItemDownload(order, item.id)}
                                    className="min-h-[38px] w-full px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] disabled:opacity-60 flex items-center justify-center gap-1.5 transition-colors tabular-nums"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <ExternalLink className="w-3.5 h-3.5" />
                                    )}
                                    <span>
                                      {isBusy
                                        ? 'Preparing Protected Download...'
                                        : `Download PDF${
                                            order.items.length > 1 ? ' · Order folder' : ''
                                          } (${dlCount}/${dlMax})`}
                                    </span>
                                  </button>
                                ) : order.pdfDeliveryLink ? (
                                  <a
                                    href={order.pdfDeliveryLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => {
                                      void onTrackBookDownload?.(item.id);
                                    }}
                                    className="min-h-[38px] w-full px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] flex items-center justify-center gap-1.5 transition-colors"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>{tr("Open Verified PDF Download")}</span>
                                  </a>
                                ) : null)}
                            </div>
                          );
                        })}
                        {order.discountCode && (order.discountAmount || 0) > 0 && (
                          <div className="flex justify-between gap-2 text-emerald-700 font-semibold pt-1.5 border-t border-slate-100">
                            <span>Promo ({order.discountCode})</span>
                            <span className="tabular-nums">-&#8377;{order.discountAmount}</span>
                          </div>
                        )}
                      </div>

                      {order.adminNote && (
                        <div className="bg-indigo-50/70 border border-indigo-200 rounded-lg px-3 py-2 text-xs text-indigo-950">
                          {order.adminNote}
                        </div>
                      )}

                      {orderEvents.length > 0 && (
                        <div className="border-t border-slate-100 pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedLogOrderId((prev) =>
                                prev === order.orderId ? null : order.orderId
                              )
                            }
                            className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-600 hover:text-indigo-700 py-1"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <History className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Activity &amp; Notification Log ({orderEvents.length})</span>
                            </span>
                            {isLogExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {isLogExpanded && (
                            <div className="mt-2 space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-2.5 max-h-40 overflow-y-auto">
                              {orderEvents.map((evt) => (
                                <div
                                  key={evt.eventId}
                                  className="text-[11px] border-b last:border-b-0 border-slate-200/70 pb-1.5 last:pb-0"
                                >
                                  <div className="flex items-center justify-between gap-2 text-slate-500">
                                    <span className="font-mono font-semibold text-slate-700">
                                      {evt.eventType} ({evt.actorRole})
                                    </span>
                                    <span className="tabular-nums shrink-0">
                                      {new Date(evt.createdAt).toLocaleString()}
                                    </span>
                                  </div>
                                  <p className="text-slate-700 mt-0.5 leading-snug">{evt.message}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                        <span className="text-slate-600 font-mono truncate max-w-[60%]">
                          {order.paymentMethod} &middot; {order.utrReference}
                        </span>
                        <div className="flex items-center gap-2">
                          {order.status === 'pending_verification' && (
                            <button
                              type="button"
                              disabled={cancellingId === order.orderId}
                              onClick={() => handleCancelClick(order.orderId)}
                              className="min-h-[34px] px-3 py-1 rounded-lg font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors"
                            >
                              {cancellingId === order.orderId ? 'Cancelling...' : tr("Cancel")}
                            </button>
                          )}
                          <a
                            href={`https://wa.me/${targetWa}?text=${waMsg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>{tr("Support")}</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
