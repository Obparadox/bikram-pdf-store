import { useTranslate } from '../language';
import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  LogIn,
  MessageSquare,
  QrCode,
  ShieldCheck,
  Smartphone,
  Tag,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  OrderLineItem,
  OrderRecord,
  PENDING_PAYU_STORAGE_KEY,
  PaymentSettings,
  PendingPaymentRedirectSession,
  PromoCodeRecord,
  STORE_INFO,
  UserProfile,
  buildPayuCheckoutUrl,
  buildUpiUri,
  calculatePromoDiscount,
  downloadPurchasePassPdf,
  formatWhatsappNumber,
  generateUniqueOrderId,
} from '../data/storeData';
import { PromoValidationResult } from '../context/FirebaseContext';

interface CheckoutModalProps {
  isOpen: boolean;
  items: BookItem[];
  paymentSettings: PaymentSettings;
  user: User | null;
  userProfile?: UserProfile | null;
  isAdmin: boolean;
  isQuickBuy?: boolean;
  onClose: () => void;
  onSignIn: () => Promise<User>;
  onValidatePromo: (
    code: string,
    subtotal: number,
    items?: OrderLineItem[]
  ) => Promise<PromoValidationResult>;
  onOrderConfirmed: (
    order: OrderRecord & { checkoutMode?: 'hosted_payu' | 'standard' }
  ) => Promise<OrderRecord>;
  onOpenOwnerPayments: () => void;
  onNotify: (msg: string) => void;
}

type PaymentTab = 'payu' | 'upi' | 'whatsapp';

function createIdempotencyKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `chk_${crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')}`.slice(0, 48);
    }
  } catch {
    // Fallback below
  }
  return `chk_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  items,
  paymentSettings,
  user,
  userProfile,
  isAdmin,
  isQuickBuy = false,
  onClose,
  onSignIn,
  onValidatePromo,
  onOrderConfirmed,
  onOpenOwnerPayments,
  onNotify,
}) => {
  const tr = useTranslate();
  const [activeTab, setActiveTab] = useState<PaymentTab>('payu');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [utrReference, setUtrReference] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeRecord | null>(null);
  const [promoFeedback, setPromoFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [qrSvgDataUrl, setQrSvgDataUrl] = useState<string>('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedPayuAmount, setCopiedPayuAmount] = useState(false);
  const [copiedPayuLink, setCopiedPayuLink] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);
  const [orderIdSeed, setOrderIdSeed] = useState<string>(() => generateUniqueOrderId());
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());

  const subtotalAmount = useMemo(
    () => items.reduce((sum, item) => sum + Number(item.price || 0), 0),
    [items]
  );

  const discountEvaluation = useMemo(() => {
    if (!appliedPromo) {
      return {
        valid: false,
        discountAmount: 0,
        finalAmount: subtotalAmount,
        message: '',
      };
    }
    return calculatePromoDiscount(appliedPromo, subtotalAmount);
  }, [appliedPromo, subtotalAmount]);

  const discountAmount = discountEvaluation.valid ? discountEvaluation.discountAmount : 0;
  const discountCode = discountEvaluation.valid && appliedPromo ? appliedPromo.code : '';
  const totalAmount = discountEvaluation.valid ? discountEvaluation.finalAmount : subtotalAmount;

  const resolvedPayuBaseLink = useMemo(() => {
    if (items.length === 1 && items[0].payuUrl?.trim()) {
      return items[0].payuUrl.trim();
    }
    if (paymentSettings.defaultPayuUrl?.trim()) {
      return paymentSettings.defaultPayuUrl.trim();
    }
    return '';
  }, [items, paymentSettings.defaultPayuUrl]);

  const resolvedPayuLink = useMemo(() => {
    if (!resolvedPayuBaseLink) return '';
    const productSummary =
      items.length === 1
        ? items[0].title
        : `${items.length} PDF Books (${items[0]?.title || 'Order'})`;
    return buildPayuCheckoutUrl({
      baseUrl: resolvedPayuBaseLink,
      amount: totalAmount,
      orderId: orderIdSeed,
      customerName,
      customerPhone,
      productInfo: productSummary,
    });
  }, [resolvedPayuBaseLink, totalAmount, orderIdSeed, customerName, customerPhone, items]);

  const hasUpiConfigured = Boolean(paymentSettings.upiId && paymentSettings.upiId.trim());

  const upiUri = useMemo(() => {
    if (!hasUpiConfigured) return '';
    return buildUpiUri({
      upiId: paymentSettings.upiId,
      merchantName: paymentSettings.merchantName || STORE_INFO.fullStoreName,
      amount: totalAmount,
      note: `${orderIdSeed} PDF Store`,
      tr: orderIdSeed,
    });
  }, [hasUpiConfigured, paymentSettings.upiId, paymentSettings.merchantName, totalAmount, orderIdSeed]);

  const usingBookCustomPayu = Boolean(items.length === 1 && items[0].payuUrl?.trim());

  const isBuyNowAllowed = paymentSettings.buyNowEnabled !== false;
  const isWhatsappAllowed = paymentSettings.whatsappBookingEnabled !== false;

  useEffect(() => {
    if (!isOpen) return;
    setConfirmedOrder(null);
    setUtrReference('');
    setFormError(null);
    setPromoInput('');
    setPromoBusy(false);
    setAppliedPromo(null);
    setPromoFeedback(null);
    setIsSubmitting(false);
    setOrderIdSeed(generateUniqueOrderId());
    setIdempotencyKey(createIdempotencyKey());
    if (isBuyNowAllowed && resolvedPayuBaseLink) {
      setActiveTab('payu');
    } else if (isBuyNowAllowed && hasUpiConfigured) {
      setActiveTab('upi');
    } else if (isWhatsappAllowed) {
      setActiveTab('whatsapp');
    } else {
      setActiveTab('payu');
    }
    // Intentionally reset checkout session only when modal opens; live paymentSettings updates must not wipe active form inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const resolvedName = userProfile?.displayName || user?.displayName || '';
    if (resolvedName && !customerName) {
      setCustomerName(resolvedName.slice(0, BLUEPRINT_LIMITS.order.customerNameMax));
    }
    if (userProfile?.phone && !customerPhone) {
      setCustomerPhone(userProfile.phone.slice(0, BLUEPRINT_LIMITS.order.customerPhoneMax));
    }
  }, [isOpen, user, userProfile, customerName, customerPhone]);

  useEffect(() => {
    if (!isOpen || !upiUri) {
      setQrSvgDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrSvgDataUrl(url);
      })
      .catch(() => {
        if (active) setQrSvgDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [isOpen, upiUri]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen || items.length === 0) return null;

  const whatsappTarget = formatWhatsappNumber(paymentSettings.whatsappNumber);

  const buildWhatsappReceiptUrl = (order: OrderRecord) => {
    const itemLines = order.items
      .map((item, idx) => `${idx + 1}. ${item.title} (Rs.${item.price})`)
      .join('\n');
    const discountLine =
      order.discountCode && (order.discountAmount || 0) > 0
        ? `Promo (${order.discountCode}): -Rs.${order.discountAmount}`
        : '';
    const msg = [
      `Hello Bikram, I have placed an order at ${STORE_INFO.fullStoreName}.`,
      `Order ID: ${order.orderId}`,
      `Name: ${order.customerName}`,
      `WhatsApp: ${order.customerPhone}`,
      `Payment Method: ${order.paymentMethod}`,
      order.utrReference ? `Ref / UTR: ${order.utrReference}` : '',
      discountLine,
      `Total: Rs.${order.totalAmount}`,
      `Books:\n${itemLines}`,
      `Please send my PDF download link.`,
    ]
      .filter(Boolean)
      .join('\n');
    return `https://wa.me/${whatsappTarget}?text=${encodeURIComponent(msg)}`;
  };

  const buildDirectWhatsappOrderUrl = () => {
    const itemLines = items
      .map((item, idx) => `${idx + 1}. ${item.title} (Rs.${item.price})`)
      .join('\n');
    const discountLine =
      discountCode && discountAmount > 0
        ? `Promo (${discountCode}): -Rs.${discountAmount}`
        : '';
    const msg = [
      `Hello Bikram, I want to buy the following PDF(s):`,
      `Order Ref: ${orderIdSeed}`,
      customerName.trim() ? `Name: ${customerName.trim()}` : '',
      customerPhone.trim() ? `Mobile: ${customerPhone.trim()}` : '',
      `Books:\n${itemLines}`,
      discountLine,
      `Total Payable: Rs.${totalAmount}`,
      `Please share the payment link / QR for instant PDF delivery.`,
    ]
      .filter(Boolean)
      .join('\n');
    return `https://wa.me/${whatsappTarget}?text=${encodeURIComponent(msg)}`;
  };

  const handleApplyPromo = async () => {
    if (promoBusy) return;
    const raw = promoInput.trim();
    if (!raw) {
      setPromoFeedback({ type: 'error', text: 'Enter a promo code first.' });
      return;
    }

    setPromoBusy(true);
    setPromoFeedback(null);
    try {
      const promoLineItems: OrderLineItem[] = items.map((b) => ({
        id: b.id,
        title: b.title,
        price: b.price,
        pages: b.pages,
      }));
      const result = await onValidatePromo(raw, subtotalAmount, promoLineItems);
      if (result.valid && result.promo) {
        setAppliedPromo(result.promo);
        setPromoInput(result.promo.code);
        setPromoFeedback({
          type: 'success',
          text: `${result.promo.code} applied — saved ₹${result.discountAmount}!`,
        });
        onNotify(`Promo ${result.promo.code} applied (₹${result.discountAmount} off).`);
      } else {
        setAppliedPromo(null);
        setPromoFeedback({
          type: 'error',
          text: result.message,
        });
      }
    } catch {
      setAppliedPromo(null);
      setPromoFeedback({
        type: 'error',
        text: 'Could not validate promo code right now.',
      });
    } finally {
      setPromoBusy(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoFeedback(null);
    onNotify('Promo code removed.');
  };

  const persistPendingPayuSession = (savedOrder?: OrderRecord) => {
    try {
      const session: PendingPaymentRedirectSession = {
        orderId: savedOrder?.orderId || orderIdSeed,
        customerName: savedOrder?.customerName || customerName.trim() || user?.displayName?.trim() || '',
        customerPhone: savedOrder?.customerPhone || customerPhone.trim(),
        items: (savedOrder?.items || items.map((b) => ({
          id: b.id,
          title: b.title,
          price: b.price,
          pages: b.pages,
          category: b.category,
        }))).map((b) => ({
          id: b.id,
          title: b.title,
          price: b.price,
          pages: b.pages,
        })),
        subtotalAmount: savedOrder?.subtotalAmount ?? subtotalAmount,
        discountCode: savedOrder?.discountCode ?? discountCode,
        discountAmount: savedOrder?.discountAmount ?? discountAmount,
        totalAmount: savedOrder?.totalAmount ?? totalAmount,
        createdAt: new Date().toISOString(),
      };
      window.localStorage.setItem(PENDING_PAYU_STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage write error
    }
  };

  const handleCopyUpi = async () => {
    if (!paymentSettings.upiId) return;
    try {
      await navigator.clipboard.writeText(paymentSettings.upiId);
      setCopiedUpi(true);
      onNotify('UPI ID copied.');
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      onNotify('Copy UPI ID: ' + paymentSettings.upiId);
    }
  };

  const handleCopyPayuAmount = async () => {
    try {
      await navigator.clipboard.writeText(String(totalAmount));
      setCopiedPayuAmount(true);
      onNotify(`Amount ₹${totalAmount} copied.`);
      window.setTimeout(() => setCopiedPayuAmount(false), 2000);
    } catch {
      onNotify(`Amount: ₹${totalAmount}`);
    }
  };

  const handleCopyPayuLink = async () => {
    if (!resolvedPayuLink) return;
    try {
      await navigator.clipboard.writeText(resolvedPayuLink);
      setCopiedPayuLink(true);
      onNotify('Custom-amount PayU link copied.');
      window.setTimeout(() => setCopiedPayuLink(false), 2000);
    } catch {
      onNotify('Unable to copy PayU link.');
    }
  };

  const validateCustomerFields = (): { cleanName: string; cleanPhone: string } | null => {
    const cleanName = customerName.trim().slice(0, BLUEPRINT_LIMITS.order.customerNameMax);
    const cleanPhone = customerPhone.trim().slice(0, BLUEPRINT_LIMITS.order.customerPhoneMax);

    if (cleanName.length < BLUEPRINT_LIMITS.order.customerNameMin) {
      const msg = 'Please enter your full name (at least 2 characters).';
      setFormError(msg);
      onNotify(msg);
      return null;
    }

    if (!BLUEPRINT_LIMITS.order.customerPhonePattern.test(cleanPhone)) {
      const msg = 'Please enter a valid 10-digit WhatsApp or mobile number.';
      setFormError(msg);
      onNotify(msg);
      return null;
    }

    if (items.length > BLUEPRINT_LIMITS.order.maxItems) {
      const msg = `Maximum ${BLUEPRINT_LIMITS.order.maxItems} items allowed per order.`;
      setFormError(msg);
      onNotify(msg);
      return null;
    }

    return { cleanName, cleanPhone };
  };

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    const validated = validateCustomerFields();
    if (!validated) return;

    const cleanUtr =
      activeTab === 'whatsapp'
        ? utrReference.trim() || 'WhatsApp Direct'
        : utrReference.trim();

    if ((activeTab === 'payu' || activeTab === 'upi') && cleanUtr.length < BLUEPRINT_LIMITS.order.utrMin) {
      const msg = 'Please enter your PayU Payment ID or UPI UTR reference after paying.';
      setFormError(msg);
      onNotify(msg);
      return;
    }

    setIsSubmitting(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onSignIn();
      }
      if (!activeUser.emailVerified) {
        const msg = 'Please use a verified Google account to confirm orders.';
        setFormError(msg);
        onNotify(msg);
        setIsSubmitting(false);
        return;
      }

      const order: OrderRecord & { checkoutMode?: 'hosted_payu' | 'standard' } = {
        orderId: orderIdSeed,
        userId: activeUser.uid,
        idempotencyKey,
        checkoutMode: 'standard',
        createdAt: new Date().toISOString(),
        customerName: validated.cleanName,
        customerPhone: validated.cleanPhone,
        customerEmail: activeUser.email || '',
        paymentMethod: activeTab === 'payu' ? 'PayU' : activeTab === 'upi' ? 'UPI' : 'WhatsApp',
        paymentStatus: activeTab === 'whatsapp' ? 'unpaid' : 'submitted',
        utrReference: cleanUtr.slice(0, BLUEPRINT_LIMITS.order.utrMax),
        items: items.map((b) => ({
          id: b.id,
          title: b.title,
          price: b.price,
          pages: b.pages,
        })),
        subtotalAmount,
        discountCode,
        discountAmount,
        totalAmount,
        status: 'pending_verification',
        pdfDeliveryLink: '',
        adminNote: '',
      };

      const savedOrder = await onOrderConfirmed(order);
      setConfirmedOrder(savedOrder);
      onNotify(`Order ${savedOrder.orderId} submitted for verification!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to confirm order right now.';
      const readable = msg.includes('popup-closed')
        ? 'Google sign-in was cancelled before saving the order.'
        : msg;
      setFormError(readable);
      onNotify(readable);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200/80 dark:border-slate-800 flex flex-col">
        {/* Header */}
        <div className="bg-slate-900 dark:bg-slate-950 text-white px-5 sm:px-6 py-4 flex items-center justify-between sticky top-0 z-10 shrink-0 border-b border-slate-800">
          <div>
            <h3 id="checkout-modal-title" className="text-base sm:text-lg font-serif font-bold">
              {confirmedOrder
                ? tr("Order Submitted")
                : isQuickBuy && items.length === 1
                ? tr("Quick Buy Checkout")
                : tr("Secure Digital Checkout")}
            </h3>
            <p className="text-xs text-slate-300 font-mono tabular-nums mt-0.5">
              {confirmedOrder
                ? `${tr("Reference")} ${confirmedOrder.orderId} · ${tr("Pending Verification")}`
                : isQuickBuy && items.length === 1
                ? `Express 1-step checkout · Instant Delivery`
                : `${items.length} ${items.length === 1 ? tr("PDF Edition") : tr("PDF Editions")} · PayU, UPI or WhatsApp`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr("Close checkout")}
            className="min-h-[40px] min-w-[40px] -mr-2 inline-flex items-center justify-center text-white/85 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmedOrder ? (
          /* Order Receipt Screen */
          <div className="p-5 sm:p-6 space-y-5">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-sm font-bold text-emerald-950">
                  {tr("Order")} {confirmedOrder.orderId} {tr("Recorded — Pending Verification")}
                </div>
                <p className="text-xs text-emerald-900 leading-relaxed">
                  {tr("Your payment reference has been synced to your account. Send this receipt to Bikram on WhatsApp for instant PDF delivery, or download it from My PDF Orders once verified.")}
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs sm:text-sm overflow-hidden">
              <div className="p-3.5 flex justify-between gap-2">
                <span className="text-slate-500">{tr("Customer")}</span>
                <span className="font-semibold text-slate-900 text-right">
                  {confirmedOrder.customerName} ({confirmedOrder.customerPhone})
                </span>
              </div>
              <div className="p-3.5 flex justify-between gap-2">
                <span className="text-slate-500">{tr("Payment Reference")}</span>
                <span className="font-semibold text-slate-900 font-mono text-xs">
                  {confirmedOrder.paymentMethod} &middot; {confirmedOrder.utrReference}
                </span>
              </div>
              <div className="p-3.5 space-y-1.5">
                <div className="text-slate-500 text-xs font-medium">{tr("Items Ordered")}</div>
                {confirmedOrder.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2 text-xs sm:text-sm">
                    <span className="text-slate-800">{item.title}</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      &#8377;{item.price}
                    </span>
                  </div>
                ))}
              </div>
              {confirmedOrder.discountCode && (confirmedOrder.discountAmount || 0) > 0 && (
                <div className="p-3.5 flex justify-between gap-2 text-xs sm:text-sm text-emerald-700 bg-emerald-50/60">
                  <span className="font-medium">
                    Promo Discount ({confirmedOrder.discountCode})
                  </span>
                  <span className="font-bold tabular-nums">
                    -&#8377;{confirmedOrder.discountAmount}
                  </span>
                </div>
              )}
              <div className="p-3.5 bg-slate-50 flex justify-between items-center font-bold text-slate-900 tabular-nums">
                <span>{tr("Total Amount")}</span>
                <span className="text-lg">&#8377;{confirmedOrder.totalAmount}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  downloadPurchasePassPdf({
                    orderId: confirmedOrder.orderId,
                    txnid: confirmedOrder.utrReference,
                    bookTitle: confirmedOrder.items.map((i) => i.title).join(', '),
                    pages: confirmedOrder.items.reduce((s, i) => s + i.pages, 0),
                    amountPaid: confirmedOrder.totalAmount,
                    customerName: confirmedOrder.customerName,
                  });
                  onNotify('Order Receipt PDF downloaded.');
                }}
                className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{tr("Download Order Receipt PDF")}</span>
              </button>
              <a
                href={buildWhatsappReceiptUrl(confirmedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>{tr("Send Receipt on WhatsApp")}</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] w-full px-4 py-2 rounded-lg text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                {tr("Back to Storefront")}
              </button>
            </div>
          </div>
        ) : (
          /* Payment Selection & Verification Flow */
          <form onSubmit={handleConfirmOrder} className="p-5 sm:p-6 space-y-5">
            {formError && (
              <div
                role="alert"
                className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-rose-900"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            {/* Order Summary & Promo Code Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                <span className="font-mono">{tr("Order Summary ·")} {orderIdSeed}</span>
                <div className="flex items-baseline gap-2 tabular-nums">
                  {discountAmount > 0 && (
                    <span className="text-xs text-slate-400 line-through">
                      &#8377;{subtotalAmount}
                    </span>
                  )}
                  <span className="text-slate-900 text-base font-bold">
                    &#8377;{totalAmount}
                  </span>
                </div>
              </div>
              <div className="divide-y divide-slate-200/70">
                {items.map((b) => (
                  <div key={b.id} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-800 truncate">{b.title}</span>
                    <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                      &#8377;{b.price}
                    </span>
                  </div>
                ))}
              </div>

              {/* Promo / Discount Code Input */}
              <div className="pt-2.5 border-t border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="checkoutPromoInput"
                    className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
                  >
                    <Tag className="w-3.5 h-3.5 text-indigo-700" />
                    <span>{tr("Promo / Discount Code")}</span>
                  </label>
                  {appliedPromo && (
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Remove ({appliedPromo.code})
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    id="checkoutPromoInput"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.promo.codeMax}
                    value={promoInput}
                    disabled={Boolean(appliedPromo) || promoBusy}
                    onChange={(e) => {
                      setPromoInput(e.target.value.toUpperCase());
                      if (promoFeedback) setPromoFeedback(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyPromo();
                      }
                    }}
                    placeholder={tr("Enter code (e.g., WELCOME10)")}
                    className="flex-1 min-h-[40px] px-3 py-1.5 text-xs font-mono font-semibold uppercase tracking-wide rounded-lg bg-white border border-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                  <button
                    type="button"
                    disabled={promoBusy || Boolean(appliedPromo)}
                    onClick={handleApplyPromo}
                    className="min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    {promoBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    <span>{promoBusy ? tr("Checking") : appliedPromo ? tr("Applied") : tr("Apply")}</span>
                  </button>
                </div>

                {discountAmount > 0 && discountCode && (
                  <div className="flex items-center justify-between text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    <span>Discount ({discountCode})</span>
                    <span className="tabular-nums">-&#8377;{discountAmount}</span>
                  </div>
                )}

                {promoFeedback && !discountAmount && (
                  <p
                    role="status"
                    className={`text-xs font-medium ${
                      promoFeedback.type === 'error' ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {promoFeedback.text}
                  </p>
                )}
              </div>
            </div>

            {/* Customer Delivery Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="checkoutName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {tr("Your Full Name *")}
                </label>
                <input
                  id="checkoutName"
                  type="text"
                  required
                  maxLength={BLUEPRINT_LIMITS.order.customerNameMax}
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={tr("Enter your full name")}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-lg border border-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label htmlFor="checkoutPhone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {tr("WhatsApp Number (for PDF) *")}
                </label>
                <input
                  id="checkoutPhone"
                  type="tel"
                  required
                  maxLength={BLUEPRINT_LIMITS.order.customerPhoneMax}
                  value={customerPhone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={tr("10-digit mobile number")}
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm rounded-lg border border-slate-200 tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {/* Payment Method Tabs */}
            <div className="space-y-3">
              {!isBuyNowAllowed && !isWhatsappAllowed ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-xs font-semibold text-rose-800">
                  Currently unavailable for purchase. Both online Buy Now and WhatsApp Booking are currently turned off.
                </div>
              ) : (
                <>
                  <div className="text-xs font-semibold text-slate-700">{tr("Select Payment Method")}</div>
                  <div
                    className={`grid gap-1.5 p-1 bg-slate-100 rounded-xl ${
                      isBuyNowAllowed && isWhatsappAllowed
                        ? 'grid-cols-3'
                        : isBuyNowAllowed
                        ? 'grid-cols-2'
                        : 'grid-cols-1'
                    }`}
                  >
                    {isBuyNowAllowed && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveTab('payu')}
                          className={`min-h-[42px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                            activeTab === 'payu'
                              ? 'bg-white text-[#1e1b4b] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          <span>{tr("PayU Link")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('upi')}
                          className={`min-h-[42px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                            activeTab === 'upi'
                              ? 'bg-white text-[#1e1b4b] shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <QrCode className="w-3.5 h-3.5 shrink-0" />
                          <span>UPI QR</span>
                        </button>
                      </>
                    )}
                    {isWhatsappAllowed && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('whatsapp')}
                        className={`min-h-[42px] px-2 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                          activeTab === 'whatsapp'
                            ? 'bg-white text-emerald-800 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>WhatsApp</span>
                      </button>
                    )}
                  </div>
                </>
              )}

              {/* PayU Tab Panel */}
              {isBuyNowAllowed && activeTab === 'payu' && (
                <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/70">
                  {resolvedPayuLink ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900 tabular-nums">
                            {tr("Payable Amount: ₹")}{totalAmount}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Ref {orderIdSeed} &middot;{' '}
                            {usingBookCustomPayu ? 'Book PayU Link' : 'Store PayU Link'}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={handleCopyPayuAmount}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-indigo-800 font-semibold"
                          >
                            {copiedPayuAmount ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span className="tabular-nums">{copiedPayuAmount ? tr("Copied") : `₹${totalAmount}`}</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyPayuLink}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold"
                          >
                            {copiedPayuLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedPayuLink ? tr("Copied") : 'Link'}</span>
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {tr("Pay")}{' '}
                        <strong className="text-slate-900 tabular-nums">&#8377;{totalAmount}</strong>{' '}
                        via PayU link, then enter your PayU Payment ID below. Manual submissions enter <strong>{tr("Pending Verification")}</strong> until verified.
                      </p>
                      <a
                        href={resolvedPayuLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          persistPendingPayuSession();
                          try {
                            navigator.clipboard?.writeText(String(totalAmount)).catch(() => {});
                            onNotify(`Amount ₹${totalAmount} copied — complete payment on PayU.`);
                          } catch {
                            // Ignore clipboard restriction
                          }
                        }}
                        className="min-h-[42px] w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-700 hover:bg-indigo-800 transition-colors"
                      >
                        <span className="tabular-nums">Open PayU Link (&#8377;{totalAmount})</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-lg p-3">
                        No PayU link is configured yet. Use <strong>UPI QR</strong> or <strong>WhatsApp</strong>.
                      </p>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenOwnerPayments();
                          }}
                          className="text-xs font-semibold text-indigo-700 hover:underline"
                        >
                          Owner: Configure PayU &amp; UPI Settings &rarr;
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* UPI QR / App Tab Panel */}
              {isBuyNowAllowed && activeTab === 'upi' && (
                <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/70">
                  {hasUpiConfigured ? (
                    <>
                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        {qrSvgDataUrl && (
                          <div className="bg-white p-2.5 border border-slate-200 rounded-xl shrink-0">
                            <img
                              src={qrSvgDataUrl}
                              alt={`UPI QR Code for Rs ${totalAmount}`}
                              className="w-36 h-36"
                            />
                          </div>
                        )}
                        <div className="flex-1 space-y-2.5 text-center sm:text-left w-full">
                          <div>
                            <div className="text-xs text-slate-500">{tr("Scan with GPay, PhonePe, Paytm or BHIM")}</div>
                            <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                              {tr("Pay ₹")}{totalAmount}
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs">
                            <span className="font-mono text-slate-800 truncate">
                              {paymentSettings.upiId}
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyUpi}
                              className="inline-flex items-center gap-1 text-indigo-700 font-semibold shrink-0"
                            >
                              {copiedUpi ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedUpi ? tr("Copied") : tr("Copy")}</span>
                            </button>
                          </div>
                          <a
                            href={upiUri}
                            className="min-h-[42px] w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] transition-colors"
                          >
                            <Smartphone className="w-4 h-4" />
                            <span>{tr("Open UPI App on Phone")}</span>
                          </a>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {tr("Order ref")} <span className="font-mono font-semibold">{orderIdSeed}</span> {tr("is attached to your UPI link. After paying, submit the 12-digit UTR below — orders remain in")} <strong>{tr("Pending Verification")}</strong> {tr("until confirmed by the store owner.")}
                      </p>
                    </>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-amber-950 bg-amber-50 border border-amber-200 rounded-lg p-3">
                        Store UPI ID is not configured yet. Please use <strong>WhatsApp</strong> checkout.
                      </p>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenOwnerPayments();
                          }}
                          className="text-xs font-semibold text-indigo-700 hover:underline"
                        >
                          Owner: Set Store UPI ID &rarr;
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* WhatsApp Direct Tab Panel */}
              {isWhatsappAllowed && activeTab === 'whatsapp' && (
                <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/70">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Send your book booking request directly to <strong>{STORE_INFO.phoneDisplay}</strong> on WhatsApp. Booking is not a completed payment — protected PDF access is granted once payment is verified.
                  </p>
                  <a
                    href={buildDirectWhatsappOrderUrl()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span className="tabular-nums">Book &#8377;{totalAmount} via WhatsApp</span>
                  </a>
                </div>
              )}
            </div>

            {/* Step 2: Transaction ID Confirmation */}
            {isBuyNowAllowed && (activeTab === 'payu' || activeTab === 'upi') && (
              <div className="space-y-1.5 border-t border-slate-200 pt-4">
                <label htmlFor="utrRefInput" className="block text-xs font-semibold text-slate-700">
                  {tr("Manual Payment Verification: Enter PayU Payment ID / UPI UTR *")}
                </label>
                <input
                  id="utrRefInput"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.order.utrMax}
                  value={utrReference}
                  onChange={(e) => {
                    setUtrReference(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="e.g., 432198765432 or payu_12345"
                  className="w-full min-h-[42px] px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <p className="text-[11px] text-slate-500">
                  {tr("Manual UTR submission creates a Pending Verification order and never auto-unlocks paid PDFs.")}
                </p>
              </div>
            )}

            {!user && (isBuyNowAllowed || isWhatsappAllowed) && (
              <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3.5 text-xs text-indigo-950">
                {tr("Sign in with Google when confirming so your order receipt and PDF delivery link stay saved to your account.")}
              </div>
            )}

            {(isBuyNowAllowed || isWhatsappAllowed) && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="min-h-[46px] w-full px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] disabled:opacity-60 flex items-center justify-center gap-2 transition-colors"
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : !user ? (
                  <LogIn className="w-4 h-4" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>
                  {isSubmitting
                    ? tr("Saving Order...")
                    : !user
                    ? tr("Sign in with Google & Submit Order")
                    : activeTab === 'whatsapp'
                    ? tr("Log WhatsApp Booking Request")
                    : tr("Submit Manual Payment Reference")}
                </span>
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
