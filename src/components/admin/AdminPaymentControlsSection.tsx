import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  MessageCircle,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  DEFAULT_PAYMENT_SETTINGS,
  PaymentSettings,
  ProductToggleOverride,
} from '../../data/storeData';
import {
  DEFAULT_WHATSAPP_BOOKING_TEMPLATE,
  buildWhatsAppBookingMessage,
  buildWhatsAppBookingUrl,
  resolveEffectivePaymentOptions,
} from '../../utils/storePurchaseControls';

interface AdminPaymentControlsSectionProps {
  paymentSettings: PaymentSettings;
  books: BookItem[];
  onSavePaymentSettings: (settings: PaymentSettings) => Promise<void>;
  onSaveBook: (book: BookItem, isEdit: boolean) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const AdminPaymentControlsSection: React.FC<AdminPaymentControlsSectionProps> = ({
  paymentSettings,
  books,
  onSavePaymentSettings,
  onSaveBook,
  onNotify,
}) => {
  const [buyNowEnabled, setBuyNowEnabled] = useState<boolean>(
    paymentSettings.buyNowEnabled !== false
  );
  const [whatsappBookingEnabled, setWhatsappBookingEnabled] = useState<boolean>(
    paymentSettings.whatsappBookingEnabled !== false
  );
  const [whatsappBusinessNumber, setWhatsappBusinessNumber] = useState<string>(
    paymentSettings.whatsappBusinessNumber ||
      paymentSettings.whatsappNumber ||
      DEFAULT_PAYMENT_SETTINGS.whatsappNumber
  );
  const [defaultWhatsappMessage, setDefaultWhatsappMessage] = useState<string>(
    paymentSettings.defaultWhatsappMessage || DEFAULT_WHATSAPP_BOOKING_TEMPLATE
  );
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [savingBookId, setSavingBookId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    setBuyNowEnabled(paymentSettings.buyNowEnabled !== false);
    setWhatsappBookingEnabled(paymentSettings.whatsappBookingEnabled !== false);
    setWhatsappBusinessNumber(
      paymentSettings.whatsappBusinessNumber ||
        paymentSettings.whatsappNumber ||
        DEFAULT_PAYMENT_SETTINGS.whatsappNumber
    );
    setDefaultWhatsappMessage(
      paymentSettings.defaultWhatsappMessage || DEFAULT_WHATSAPP_BOOKING_TEMPLATE
    );
  }, [paymentSettings]);

  const draftSettings: PaymentSettings = useMemo(
    () => ({
      ...paymentSettings,
      whatsappNumber:
        whatsappBusinessNumber.replace(/\D/g, '') || paymentSettings.whatsappNumber,
      whatsappBusinessNumber:
        whatsappBusinessNumber.replace(/\D/g, '') || paymentSettings.whatsappNumber,
      buyNowEnabled,
      whatsappBookingEnabled,
      defaultWhatsappMessage,
    }),
    [
      paymentSettings,
      whatsappBusinessNumber,
      buyNowEnabled,
      whatsappBookingEnabled,
      defaultWhatsappMessage,
    ]
  );

  const sampleBook: BookItem = useMemo(
    () =>
      books[0] || {
        id: 'wbcs-gk-guide-2025',
        title: 'WBCS & SSC General Knowledge Master PDF',
        category: 'Govt Exams',
        price: 29,
        mrp: 79,
        rating: 4.9,
        pages: 120,
        theme: 'cover-indigo',
        payuUrl: '',
        description: 'Sample preview book',
      },
    [books]
  );

  const previewMessage = useMemo(
    () => buildWhatsAppBookingMessage(sampleBook, draftSettings),
    [sampleBook, draftSettings]
  );
  const previewUrl = useMemo(
    () => buildWhatsAppBookingUrl(sampleBook, draftSettings),
    [sampleBook, draftSettings]
  );

  const filteredBooks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
    );
  }, [books, searchTerm]);

  const insertPlaceholder = (token: '[Product Name]' | '[Product ID]' | '[Price]') => {
    setDefaultWhatsappMessage((prev) => {
      const next = prev.trim() ? `${prev.trim()} ${token}` : token;
      return next.slice(0, BLUEPRINT_LIMITS.payment.defaultWhatsappMessageMax);
    });
  };

  const handleSaveGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    const digitsOnly = whatsappBusinessNumber.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 16) {
      onNotify(
        'Enter a valid WhatsApp business phone number (10–16 digits including country code, e.g. 919002531188).',
        true
      );
      return;
    }

    setSavingGlobal(true);
    try {
      await onSavePaymentSettings({
        ...paymentSettings,
        whatsappNumber: digitsOnly,
        whatsappBusinessNumber: digitsOnly,
        buyNowEnabled,
        whatsappBookingEnabled,
        defaultWhatsappMessage:
          defaultWhatsappMessage.trim() || DEFAULT_WHATSAPP_BOOKING_TEMPLATE,
      });
      onNotify('Store Payment & Booking Controls saved.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save Store Payment & Booking Controls.',
        true
      );
    } finally {
      setSavingGlobal(false);
    }
  };

  const handleQuickOverrideUpdate = async (
    book: BookItem,
    field: 'buyNowOverride' | 'whatsappBookingOverride',
    value: ProductToggleOverride
  ) => {
    setSavingBookId(book.id);
    try {
      await onSaveBook(
        {
          ...book,
          [field]: value,
        },
        true
      );
      onNotify(`Updated ${field === 'buyNowOverride' ? 'Buy Now' : 'WhatsApp Booking'} override for "${book.title}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Could not update product purchase override.',
        true
      );
    } finally {
      setSavingBookId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Store Payment &amp; Booking Controls
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Control global Buy Now online checkout and WhatsApp Booking availability across the entire Bikram PDF storefront.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span
              className={`px-2.5 py-1 rounded-lg border ${
                buyNowEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                  : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
              }`}
            >
              Buy Now: {buyNowEnabled ? 'ON' : 'OFF'}
            </span>
            <span
              className={`px-2.5 py-1 rounded-lg border ${
                whatsappBookingEnabled
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              WhatsApp Booking: {whatsappBookingEnabled ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>
      </div>

      {/* Global Switches & WhatsApp Config Form */}
      <form
        onSubmit={handleSaveGlobal}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Global Buy Now Toggle */}
          <div
            className={`rounded-xl border p-4 transition-colors ${
              buyNowEnabled
                ? 'border-indigo-200 dark:border-indigo-500/40 bg-indigo-50/40 dark:bg-indigo-950/25'
                : 'border-rose-200 dark:border-rose-500/40 bg-rose-50/40 dark:bg-rose-950/20'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                  <CreditCard className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Global Buy Now (Online Checkout)
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Controls PayU, UPI QR, cart online checkout, and ₹9 / ₹29 / ₹49 price-tier purchase buttons. When OFF, customers cannot initiate online checkout on any product.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={buyNowEnabled}
                aria-label="Toggle Global Buy Now"
                onClick={() => setBuyNowEnabled((prev) => !prev)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  buyNowEnabled
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-300'
                }`}
              >
                {buyNowEnabled ? (
                  <>
                    <ToggleRight className="w-4 h-4" /> ON
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-4 h-4" /> OFF
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Global WhatsApp Booking Toggle */}
          <div
            className={`rounded-xl border p-4 transition-colors ${
              whatsappBookingEnabled
                ? 'border-emerald-200 dark:border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/25'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
                  <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Global WhatsApp Booking
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Displays a WhatsApp Booking CTA with pre-filled product details. Customers open WhatsApp directly with your business number to request booking.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={whatsappBookingEnabled}
                aria-label="Toggle Global WhatsApp Booking"
                onClick={() => setWhatsappBookingEnabled((prev) => !prev)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  whatsappBookingEnabled
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-300'
                }`}
              >
                {whatsappBookingEnabled ? (
                  <>
                    <ToggleRight className="w-4 h-4" /> ON
                  </>
                ) : (
                  <>
                    <ToggleLeft className="w-4 h-4" /> OFF
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Warning if both are disabled */}
        {!buyNowEnabled && !whatsappBookingEnabled && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <strong>Both purchase channels are OFF.</strong> Customers will see{' '}
              <span className="font-mono">"Currently unavailable for purchase"</span> on all storefront product cards and detail modals until at least one option is re-enabled.
            </div>
          </div>
        )}

        {/* WhatsApp Business Number & Default Message */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                WhatsApp Business Phone Number (Country Code + Digits Only)
              </label>
              <input
                type="text"
                value={whatsappBusinessNumber}
                onChange={(e) => setWhatsappBusinessNumber(e.target.value.replace(/[^0-9]/g, '').slice(0, 16))}
                placeholder="919002531188"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Example: <span className="font-mono">919002531188</span> (no + sign or spaces).
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Default WhatsApp Booking Message Template
                </label>
                <button
                  type="button"
                  onClick={() => setDefaultWhatsappMessage(DEFAULT_WHATSAPP_BOOKING_TEMPLATE)}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reset Default
                </button>
              </div>
              <textarea
                rows={4}
                maxLength={BLUEPRINT_LIMITS.payment.defaultWhatsappMessageMax}
                value={defaultWhatsappMessage}
                onChange={(e) => setDefaultWhatsappMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Insert placeholder:</span>
                {(['[Product Name]', '[Product ID]', '[Price]'] as const).map((token) => (
                  <button
                    key={token}
                    type="button"
                    onClick={() => insertPlaceholder(token)}
                    className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    {token}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Preview & Security Notice */}
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/50 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Live Booking Preview ({sampleBook.id})
                </span>
                {previewUrl && (
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                  >
                    Test wa.me Link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 rounded-lg p-3 border border-slate-200/80 dark:border-slate-700 whitespace-pre-wrap">
                {previewMessage}
              </p>
              <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 break-all">
                {previewUrl || 'Enter a valid WhatsApp number to generate wa.me URL.'}
              </p>
            </div>

            <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-950/30 p-3.5 text-xs text-indigo-950 dark:text-indigo-200 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                Payment Verification Security Rule
              </div>
              <p className="leading-relaxed">
                WhatsApp Booking initiates a manual booking request only — it is <strong>never</strong> treated as a completed payment. Always verify payment receipt in Orders before marking an order verified and granting protected PDF access.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="submit"
            disabled={savingGlobal}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingGlobal ? 'Saving Controls...' : 'Save Payment & Booking Controls'}
          </button>
        </div>
      </form>

      {/* Per-Product Overrides Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Per-Product Purchase Overrides ({books.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Global OFF always takes priority — a product cannot force Buy Now or WhatsApp Booking ON while the global switch is OFF.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter books..."
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3 font-semibold">Book</th>
                <th className="py-2.5 px-2 font-semibold">Price</th>
                <th className="py-2.5 px-2 font-semibold">Buy Now Override</th>
                <th className="py-2.5 px-2 font-semibold">WhatsApp Override</th>
                <th className="py-2.5 pl-2 font-semibold">Effective Storefront UI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredBooks.map((book) => {
                const eff = resolveEffectivePaymentOptions(book, draftSettings);
                const isBusy = savingBookId === book.id;
                return (
                  <tr key={book.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                        {book.title}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {book.id} · {book.isPublished === false ? 'Draft' : 'Published'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      ₹{book.price}
                    </td>
                    <td className="py-2.5 px-2">
                      <select
                        disabled={isBusy}
                        value={book.buyNowOverride || 'inherit'}
                        onChange={(e) =>
                          void handleQuickOverrideUpdate(
                            book,
                            'buyNowOverride',
                            e.target.value as ProductToggleOverride
                          )
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <option value="inherit">Inherit Global</option>
                        <option value="on">Prefer ON</option>
                        <option value="off">Force OFF</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-2">
                      <select
                        disabled={isBusy}
                        value={book.whatsappBookingOverride || 'inherit'}
                        onChange={(e) =>
                          void handleQuickOverrideUpdate(
                            book,
                            'whatsappBookingOverride',
                            e.target.value as ProductToggleOverride
                          )
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
                      >
                        <option value="inherit">Inherit Global</option>
                        <option value="on">Prefer ON</option>
                        <option value="off">Force OFF</option>
                      </select>
                    </td>
                    <td className="py-2.5 pl-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {eff.buyNowEnabled && (
                          <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-200 font-semibold">
                            Buy Now
                          </span>
                        )}
                        {eff.whatsappBookingEnabled && (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-semibold">
                            WhatsApp
                          </span>
                        )}
                        {eff.unavailable && (
                          <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 font-semibold">
                            Unavailable
                          </span>
                        )}
                        {!eff.buyNowEnabled && eff.buyNowBlockedReason && (
                          <span className="text-[10px] text-slate-500 dark:text-slate-400">
                            ({eff.buyNowBlockedReason})
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
