import { PdfReward } from './PdfRewards';
import { ShareButton } from './ShareButton';
import { useTranslate } from '../language';
import React, { useState } from 'react';
import { OpenFreePdfLink } from './OpenFreePdfLink';
import { User } from 'firebase/auth';
import { BookItem, DEFAULT_PAYMENT_SETTINGS, PaymentSettings, ReviewRecord } from '../data/storeData';
import { BookCover } from './BookCover';
import { resolveEffectivePaymentOptions } from '../utils/storePurchaseControls';
import {
  X,
  ShoppingBag,
  ArrowUpRight,
  FileText,
  Layers,
  ShieldCheck,
  Zap,
  Bell,
  BellRing,
  Eye,
  ExternalLink,
  Sparkles,
  Heart,
  BookOpen,
  UserCheck,
  CheckCircle2,
  Download,
  Star,
  MessageCircle,
  Ban,
  Loader2,
} from 'lucide-react';
import { Reviews } from './Reviews';

interface BookModalProps {
  book: BookItem | null;
  paymentSettings?: PaymentSettings;
  user?: User | null;
  isAdmin?: boolean;
  quickBuyEnabled?: boolean;
  isWished?: boolean;
  isInCart?: boolean;
  isPriceAlertActive?: boolean;
  priceDropAlert?: { priceAtAlert: number };
  isOwned?: boolean;
  reviewSummary?: { count: number; avgRating?: number; avg?: number };
  relatedBooks?: BookItem[];
  reviews?: ReviewRecord[];
  reviewsLoading?: boolean;
  downloadingFreeBookId?: string | null;
  onClose: () => void;
  onAddToCart: (bookId: string) => void | Promise<void>;
  onProceedToBuy: (book: BookItem) => void;
  onOpenPdfPreview?: (book: BookItem) => void;
  onDownloadFreePdf?: (book: BookItem) => void;
  onToggleWish?: (bookId: string) => void | Promise<void>;
  onTogglePriceAlert?: (book: BookItem) => void | Promise<void>;
  onSelectBook?: (bookId: string) => void;
  onOpenOrders?: () => void;
  onSignIn?: () => Promise<User | null> | void;
  onSubmitReview?: (
    bookId: string,
    rating: number,
    comment: string,
    activeUser?: User
  ) => Promise<void>;
  onDeleteReview?: (reviewId: string) => Promise<void>;
  onNotify?: (msg: string) => void;
}

export const BookModal: React.FC<BookModalProps> = ({
  book,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  user = null,
  isAdmin = false,
  quickBuyEnabled = false,
  isWished = false,
  isInCart = false,
  isPriceAlertActive = false,
  priceDropAlert,
  isOwned = false,
  reviewSummary,
  relatedBooks = [],
  reviews = [],
  reviewsLoading = false,
  downloadingFreeBookId = null,
  onClose,
  onAddToCart,
  onProceedToBuy,
  onOpenPdfPreview,
  onDownloadFreePdf,
  onToggleWish,
  onTogglePriceAlert,
  onSelectBook,
  onOpenOrders,
  onSignIn,
  onSubmitReview,
  onDeleteReview,
  onNotify,
}) => {
  const tr = useTranslate();
  const [showSamplePreview, setShowSamplePreview] = useState(false);

  if (!book) return null;

  const effectiveOptions = resolveEffectivePaymentOptions(book, paymentSettings);
  const discount =
    book.mrp > book.price ? Math.round(((book.mrp - book.price) / book.mrp) * 100) : 0;
  const priceDropAmount =
    priceDropAlert && priceDropAlert.priceAtAlert > book.price
      ? Math.round((priceDropAlert.priceAtAlert - book.price) * 100) / 100
      : 0;
  const sampleUrl = effectiveOptions.previewPdfUrl;
  const displayRating =
    reviewSummary && reviewSummary.count > 0
      ? reviewSummary.avgRating ?? reviewSummary.avg ?? 0
      : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="relative bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200/80 dark:border-slate-800 z-10 flex flex-col">
        {/* Top Close Action */}
        <button
          type="button"
          onClick={onClose}
          aria-label={tr("Close book details")}
          className="absolute top-4 right-4 z-20 w-10 h-10 bg-white/90 dark:bg-slate-800/90 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-full flex items-center justify-center shadow-xs border border-slate-200/70 dark:border-slate-700 transition-all cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Primary Two-Column Book Showcase */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left Column: Large Book Cover & Preview Trigger */}
          <div className="md:col-span-5 bg-gradient-to-b from-slate-100/80 via-slate-50/60 to-white dark:from-slate-800/60 dark:via-slate-900/50 dark:to-slate-900 p-6 sm:p-8 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-200/70 dark:border-slate-800">
            <div className="w-48 sm:w-56">
              <BookCover book={book} size="lg" />
            </div>

            {/* Quick Sample & Alert Controls under Cover */}
            <div className="mt-5 w-full max-w-[250px] flex flex-col gap-2">
              {!effectiveOptions.isFreePdf && effectiveOptions.hasPreviewPdf && (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenPdfPreview) {
                      onOpenPdfPreview(book);
                    } else {
                      setShowSamplePreview((prev) => !prev);
                    }
                  }}
                  className="w-full py-2.5 px-3.5 rounded-xl text-xs font-semibold border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/80 dark:bg-indigo-500/10 text-indigo-800 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/20 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>
                    {onOpenPdfPreview
                      ? tr("Preview PDF") + (book.previewPageCount ? " · " + book.previewPageCount + " " + tr("pages") : "")
                      : showSamplePreview
                      ? 'Hide Sample PDF Preview'
                      : 'Read Free Sample Preview'}
                  </span>
                </button>
              )}

              {!effectiveOptions.isFreePdf && onTogglePriceAlert && (
                <button
                  type="button"
                  onClick={() => void onTogglePriceAlert(book)}
                  className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                    isPriceAlertActive
                      ? 'border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {isPriceAlertActive ? (
                    <>
                      <BellRing className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>
                        {tr("Price Alert Active")}
                        {priceDropAlert ? ` (Saved at ₹${priceDropAlert.priceAtAlert})` : ''}
                      </span>
                    </>
                  ) : (
                    <>
                      <Bell className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                      <span>{tr("Notify Me on Price Drop")}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Editorial Details, Specifications & Purchase */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              {/* Unboxed Metadata Breadcrumb */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
                <span className="uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                  {tr(book.category)}
                </span>
                <span>·</span>
                <span className="font-mono tabular-nums">{book.pages} {tr("Pages")}</span>
                {displayRating > 0 && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 tabular-nums">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      {displayRating.toFixed(1)}
                    </span>
                  </>
                )}
                {priceDropAmount > 0 && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-bold">
                      <Sparkles className="w-3.5 h-3.5" /> Price Dropped ₹{priceDropAmount}
                    </span>
                  </>
                )}
              </div>

              {/* Title & Optional Subtitle */}
              <h2
                id="book-modal-title"
                className="text-2xl sm:text-3xl font-serif font-bold text-slate-900 dark:text-white leading-tight mb-1.5"
              >
                {book.title}
              </h2>
              <ShareButton kind="book" id={book.id} title={book.title}/>
              {!isOwned && book.isPublished !== false && !effectiveOptions.isFreePdf && book.price>0 &&
                <PdfReward key={JSON.stringify([book.id,user?.uid,book.price])} book={book} user={user} signIn={onSignIn}/>}
              {book.subtitle && (
                <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 mb-2">
                  {book.subtitle}
                </p>
              )}

              {/* Author / Imprint Line */}
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-5">
                <UserCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>
                  {book.author ? (
                    <>
                      {tr("By")} <strong className="font-semibold text-slate-800 dark:text-slate-200">{book.author}</strong> ·{' '}
                    </>
                  ) : (
                    <>
                      Curated by{' '}
                      <strong className="font-semibold text-slate-800 dark:text-slate-200">
                        Bikram Purkait
                      </strong>{' '}
                      ·{' '}
                    </>
                  )}
                  Bikram PDF Digital Edition
                  {book.language ? ` · ${book.language}` : ''}
                </span>
              </div>

              {/* Price & Discount Block */}
              <div className="flex flex-wrap items-baseline gap-3 mb-5 p-4 bg-slate-50/90 dark:bg-slate-800/60 rounded-2xl border border-slate-200/70 dark:border-slate-800">
                {effectiveOptions.isFreePdf ? (
                  <>
                    <span className="text-3xl font-extrabold text-emerald-700 dark:text-emerald-400">
                      {tr("FREE")}
                    </span>
                    <span className="text-base font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      ₹0
                    </span>
                    <span className="px-2.5 py-1 bg-emerald-600 text-white text-xs font-bold rounded-lg">
                      {tr("Free Study Material · No Payment Required")}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      ₹{book.price}
                    </span>
                    {book.mrp > book.price && (
                      <span className="text-base text-slate-400 dark:text-slate-500 line-through font-mono tabular-nums">
                        ₹{book.mrp}
                      </span>
                    )}
                    {discount > 0 && (
                      <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold font-mono rounded-lg">
                        {tr("Save")} {discount}% (₹{book.mrp - book.price} OFF)
                      </span>
                    )}
                  </>
                )}
              </div>

              {/* Description */}
              <div className="mb-5 space-y-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    {tr("Edition Overview")}
                  </h4>
                  <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed whitespace-pre-line">
                    {book.description}
                  </p>
                </div>
                {book.learningOutcomes && book.learningOutcomes.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      {tr("Key Highlights")}
                    </h4>
                    <ul className="list-disc pl-4 space-y-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      {book.learningOutcomes.slice(0, 6).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* 4-Cell Specification Grid */}
              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                  <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{tr("Extent")}</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                      {book.pages} {tr("Pages")}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                  <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{tr("Format")}</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      High-Res Searchable PDF
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                  <Zap className="w-4 h-4 text-amber-500 shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{tr("Delivery")}</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {effectiveOptions.isFreePdf ? tr("Free download") : !effectiveOptions.hasValidDeliverySource ? 'PDF pending' : 'After payment verification'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{tr("Access")}</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {tr("Multi-Device Sync")}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons: Free Download, Owned Shortcut, Buy Now, WhatsApp Booking & Wishlist */}
            <div className="space-y-2.5 pt-5 border-t border-slate-200/80 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row gap-2.5">
                {effectiveOptions.isFreePdf ? (
                  effectiveOptions.canDownloadFreePdf && onDownloadFreePdf ? (
                    <>
                    <button
                      type="button"
                      disabled={downloadingFreeBookId === book.id}
                      onClick={() => onDownloadFreePdf(book)}
                      className="flex-1 py-3 px-5 rounded-xl font-semibold text-sm bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
                    >
                      {downloadingFreeBookId === book.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>
                        {downloadingFreeBookId === book.id
                          ? 'Preparing Free PDF...'
                          : tr("Download Free PDF (Complete Edition)")}
                      </span>
                    </button>
                    <OpenFreePdfLink book={book} className="py-3 px-5 text-sm" label={tr("Open PDF (read online)")} />
                    </>
                  ) : (
                    <div className="flex-1 py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold flex items-center justify-center gap-2">
                      <Ban className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{effectiveOptions.unavailableMessage}</span>
                    </div>
                  )
                ) : isOwned && onOpenOrders ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenOrders();
                    }}
                    className="flex-1 py-3 px-4 rounded-xl font-semibold text-sm bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{tr("Open in My PDF Library")}</span>
                  </button>
                ) : effectiveOptions.unavailable ? (
                  <div className="flex-1 py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-sm font-semibold flex items-center justify-center gap-2">
                    <Ban className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{effectiveOptions.unavailableMessage}</span>
                  </div>
                ) : (
                  <>
                    {effectiveOptions.buyNowEnabled && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onAddToCart(book.id)}
                          className={`flex-1 py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            isInCart
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                              : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white'
                          }`}
                        >
                          {isInCart ? (
                            <>
                              <CheckCircle2 className="w-4 h-4" />
                              <span>{tr("Added to Cart")}</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-4 h-4" />
                              <span>{tr("Add to Cart")}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onProceedToBuy(book);
                          }}
                          className="flex-1 py-3 px-5 rounded-xl font-semibold text-sm bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
                        >
                          <span>
                            {quickBuyEnabled ? tr("Quick Buy") : tr("Buy Now")} · ₹{book.price}
                          </span>
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    {!effectiveOptions.buyNowEnabled && effectiveOptions.whatsappBookingEnabled && (
                      <a
                        href={effectiveOptions.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-3 px-5 rounded-xl font-semibold text-sm bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center gap-2 transition-all shadow-md"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{tr("WhatsApp Booking · ₹")}{book.price}</span>
                      </a>
                    )}
                  </>
                )}

                {onToggleWish && (
                  <button
                    type="button"
                    onClick={() => void onToggleWish(book.id)}
                    aria-label={isWished ? 'Remove from wishlist' : 'Add to wishlist'}
                    title={isWished ? tr("Saved in Wishlist") : tr("Save to Wishlist")}
                    className={`py-3 px-4 rounded-xl font-semibold text-sm border flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      isWished
                        ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isWished ? 'fill-current' : ''}`} />
                    <span className="sm:hidden">{isWished ? tr("Saved") : tr("Wishlist")}</span>
                  </button>
                )}
              </div>

              {!isOwned && effectiveOptions.buyNowEnabled && effectiveOptions.whatsappBookingEnabled && (
                <a
                  href={effectiveOptions.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs sm:text-sm bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{tr("Book via WhatsApp")}</span>
                </a>
              )}

              {!isOwned && effectiveOptions.whatsappBookingEnabled && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                  WhatsApp Booking sends a booking request directly to Bikram PDF. Protected PDF download access is granted after payment verification.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Expandable Sample PDF Preview Section */}
        {sampleUrl && showSamplePreview && (
          <div className="p-6 sm:p-8 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>{tr("Sample PDF Reader —")} {book.title}</span>
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Inspect sample pages before purchasing the complete {book.pages}-page edition
                </p>
              </div>
              <a
                href={sampleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{tr("Open in New Tab")}</span>
              </a>
            </div>
            <div className="w-full h-96 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <iframe
                src={sampleUrl}
                title={`${book.title} Sample PDF`}
                className="w-full h-full"
              />
            </div>
          </div>
        )}

        {/* Related Books Section */}
        {relatedBooks.length > 0 && (
          <div className="p-6 sm:p-8 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Related Books in {tr(book.category)} &amp; Similar Subjects
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Selected from our catalogue based on subject and reading level
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {relatedBooks.slice(0, 4).map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectBook?.(rel.id)}
                  className="text-left p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-800/70 hover:border-indigo-300 dark:hover:border-indigo-500/40 transition-all flex items-center gap-3 group cursor-pointer"
                >
                  <div className="w-12 shrink-0">
                    <BookCover book={rel} size="sm" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 truncate">
                      {rel.category}
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                      {rel.title}
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200 mt-0.5 tabular-nums">
                      ₹{rel.price}{' '}
                      <span className="text-[10px] text-slate-400 line-through font-normal">
                        ₹{rel.mrp}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Customer Reviews Section */}
        <div className="p-6 sm:p-8 bg-slate-50/50 dark:bg-slate-900/40 border-t border-slate-200/80 dark:border-slate-800">
          <Reviews
            bookId={book.id}
            user={user}
            isAdmin={isAdmin}
            isOwned={isOwned}
            reviews={reviews}
            reviewsLoading={reviewsLoading}
            onSignIn={onSignIn}
            onSubmitReview={onSubmitReview}
            onDeleteReview={onDeleteReview}
            onNotify={onNotify}
          />
        </div>
      </div>
    </div>
  );
};
