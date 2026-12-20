import { ShareButton } from './ShareButton';
import { useTranslate } from '../language';
import React from 'react';
import { BookItem, DEFAULT_PAYMENT_SETTINGS, PaymentSettings } from '../data/storeData';
import { BookCover } from './BookCover';
import { OpenFreePdfLink } from './OpenFreePdfLink';
import { resolveEffectivePaymentOptions } from '../utils/storePurchaseControls';
import {
  Heart,
  Eye,
  ShoppingBag,
  Check,
  ArrowUpRight,
  Star,
  Sparkles,
  Edit3,
  Trash2,
  CheckCircle2,
  MessageCircle,
  Ban,
  Download,
  Loader2,
} from 'lucide-react';

interface BookCardProps {
  book: BookItem;
  paymentSettings?: PaymentSettings;
  isWished: boolean;
  isInCart: boolean;
  isManagerOpen?: boolean;
  hasStorePaymentFallback?: boolean;
  quickBuyEnabled?: boolean;
  reviewSummary?: { count: number; avgRating?: number; avg?: number };
  priceDropAlert?: { priceAtAlert: number };
  isOwned?: boolean;
  downloadingFreeBookId?: string | null;
  onToggleWish: (id: string) => void | Promise<void>;
  onAddToCart: (id: string) => void | Promise<void>;
  onPreviewBook: (id: string) => void;
  onOpenPdfPreview?: (book: BookItem) => void;
  onDownloadFreePdf?: (book: BookItem) => void;
  onBuyNow: (book: BookItem) => void;
  onEditBook?: (book: BookItem) => void;
  onDeleteBook?: (id: string) => void | Promise<void>;
}

export const BookCard: React.FC<BookCardProps> = ({
  book,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  isWished,
  isInCart,
  isManagerOpen = false,
  quickBuyEnabled = false,
  reviewSummary,
  priceDropAlert,
  isOwned = false,
  downloadingFreeBookId = null,
  onToggleWish,
  onAddToCart,
  onPreviewBook,
  onOpenPdfPreview,
  onDownloadFreePdf,
  onBuyNow,
  onEditBook,
  onDeleteBook,
}) => {
  const tr = useTranslate();
  const effectiveOptions = resolveEffectivePaymentOptions(book, paymentSettings);
  const discount =
    book.mrp > book.price ? Math.round(((book.mrp - book.price) / book.mrp) * 100) : 0;
  const priceDropAmount =
    priceDropAlert && priceDropAlert.priceAtAlert > book.price
      ? Math.round((priceDropAlert.priceAtAlert - book.price) * 100) / 100
      : 0;
  const isDownloadingFree = downloadingFreeBookId === book.id;
  const hasSample = effectiveOptions.hasPreviewPdf;
  const displayRating =
    reviewSummary && reviewSummary.count > 0
      ? reviewSummary.avgRating ?? reviewSummary.avg ?? 0
      : 0;
  const reviewCount = reviewSummary?.count ?? 0;

  return (
    <article
      onClick={() => onPreviewBook(book.id)}
      className="group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/85 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-500/40 shadow-[0_1px_3px_rgba(15,23,42,0.03)] hover:shadow-[0_16px_36px_-12px_rgba(15,23,42,0.12)] dark:hover:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.5)] transition-all duration-200 flex flex-col overflow-hidden cursor-pointer"
    >
      {/* Upper Book Cover Stage */}
      <div className="relative pt-5 pb-4 px-5 bg-gradient-to-b from-slate-100/80 via-slate-50/50 to-white dark:from-slate-800/55 dark:via-slate-900/40 dark:to-slate-900 flex items-center justify-center border-b border-slate-100 dark:border-slate-800/80">
        {/* Top Status Indicator */}
        <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-1">
          {effectiveOptions.isFreePdf ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold tracking-wider uppercase shadow-2xs">
              {tr("FREE")}
            </span>
          ) : isOwned ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold tracking-wide uppercase shadow-2xs">
              <CheckCircle2 className="w-2.5 h-2.5" /> {tr("In Library")}
            </span>
          ) : priceDropAmount > 0 ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold tracking-wide uppercase shadow-2xs">
              <Sparkles className="w-2.5 h-2.5" /> Dropped ₹{priceDropAmount}
            </span>
          ) : discount >= 35 ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-indigo-500/12 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300 text-[10px] font-bold tracking-wider uppercase">
              {tr("Save")} {discount}%
            </span>
          ) : null}
        </div>

        {/* Wishlist Heart Toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void onToggleWish(book.id);
          }}
          aria-label={isWished ? `Remove ${book.title} from wishlist` : `Save ${book.title} to wishlist`}
          title={isWished ? tr("Saved in Wishlist") : tr("Save to Wishlist")}
          className={`absolute top-3 right-3 z-20 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-150 cursor-pointer ${
            isWished
              ? 'bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 shadow-2xs'
              : 'bg-white/90 dark:bg-slate-800/90 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200/80 dark:border-slate-700 hover:scale-105'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-current' : ''}`} />
        </button>

        {/* Book Cover with Subtle Hover Lift */}
        <div className="w-32 sm:w-36 transition-transform duration-200 ease-out group-hover:-translate-y-1">
          <BookCover book={book} size="md" />
        </div>

        {/* Hover Preview Prompt */}
        <div className="absolute bottom-2.5 right-3 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none">
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900/85 dark:bg-slate-950/90 text-white text-[10px] font-medium backdrop-blur-xs shadow-xs">
            <Eye className="w-3 h-3" /> {hasSample ? tr("Sample & Details") : tr("Inspect Book")}
          </span>
        </div>
      </div>

      {/* Editorial Metadata & Pricing Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Unboxed Inline Metadata Row (Zero-Pill Discipline) */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            <div className="flex items-center gap-1.5 truncate">
              <span className="font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 truncate">
                {tr(book.category)}
              </span>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <span className="font-mono tabular-nums shrink-0">{book.pages}p</span>
              {hasSample && (
                <>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                    {tr("Sample")}
                  </span>
                </>
              )}
            </div>

            {displayRating > 0 && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 shrink-0 tabular-nums"
                title={`Rated ${displayRating.toFixed(1)} out of 5`}
              >
                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                {displayRating.toFixed(1)}
                {reviewCount > 0 && (
                  <span className="text-slate-400 dark:text-slate-500 font-normal">
                    ({reviewCount})
                  </span>
                )}
              </span>
            )}
          </div>

          {/* Book Title */}
          <h3 className="font-serif font-semibold text-slate-900 dark:text-white text-[15px] sm:text-base leading-snug line-clamp-2 group-hover:text-indigo-700 dark:group-hover:text-indigo-400 transition-colors">
            {book.title}
          </h3>
          <ShareButton kind="book" id={book.id} title={book.title}/>

          {/* Description Snippet */}
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
            {book.description}
          </p>
        </div>

        {/* Bottom Pricing & Dual Action Bar */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800/90">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            {effectiveOptions.isFreePdf ? (
              <div className="flex items-baseline gap-2">
                <span className="text-lg sm:text-xl font-extrabold text-emerald-700 dark:text-emerald-400">
                  {tr("FREE")}
                </span>
                <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  ₹0
                </span>
              </div>
            ) : (
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  ₹{book.price}
                </span>
                {book.mrp > book.price && (
                  <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 line-through">
                    ₹{book.mrp}
                  </span>
                )}
              </div>
            )}

            {effectiveOptions.isFreePdf ? (
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {tr("Direct Download")}
              </span>
            ) : effectiveOptions.hasPreviewPdf && onOpenPdfPreview ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenPdfPreview(book);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 transition-colors cursor-pointer"
              >
                <Eye className="w-3 h-3 shrink-0" />
                <span>{tr("Preview PDF")}</span>
              </button>
            ) : discount > 0 ? (
              <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {tr("Save")} {discount}%
              </span>
            ) : null}
          </div>

          {effectiveOptions.isFreePdf ? (
            effectiveOptions.canDownloadFreePdf && onDownloadFreePdf ? (
              <div className="space-y-1.5">
              <button
                type="button"
                disabled={isDownloadingFree}
                onClick={(e) => {
                  e.stopPropagation();
                  onDownloadFreePdf(book);
                }}
                className="w-full min-h-[38px] px-3 rounded-xl font-semibold text-xs bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white flex items-center justify-center gap-1.5 transition-colors shadow-2xs cursor-pointer"
              >
                {isDownloadingFree ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <Download className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{isDownloadingFree ? tr("Preparing PDF...") : tr("Download Free PDF")}</span>
              </button>
              <OpenFreePdfLink book={book} className="w-full min-h-[34px] px-3 text-xs" label={tr("Open PDF (read online)")} />
              </div>
            ) : (
              <div className="min-h-[38px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 text-center">
                <Ban className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>{effectiveOptions.unavailableMessage}</span>
              </div>
            )
          ) : isOwned ? (
            <button type="button" className="w-full rounded-xl bg-indigo-600 text-white text-sm font-semibold py-3"
              onClick={e => { e.stopPropagation(); onBuyNow(book); }}>{tr("Open My PDF Library")}</button>
          ) : effectiveOptions.unavailable ? (
            <div className="min-h-[38px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 text-center">
              <Ban className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{effectiveOptions.unavailableMessage}</span>
            </div>
          ) : effectiveOptions.buyNowEnabled && effectiveOptions.whatsappBookingEnabled ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onBuyNow(book);
                  }}
                  className="flex-1 min-h-[38px] px-2.5 rounded-xl font-semibold text-xs bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white flex items-center justify-center gap-1 transition-colors shadow-2xs cursor-pointer"
                >
                  <span>{quickBuyEnabled ? tr("Quick Buy") : tr("Buy Now")}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onAddToCart(book.id);
                  }}
                  aria-label={isInCart ? `${book.title} is in cart` : `Add ${book.title} to cart`}
                  title={isInCart ? tr("In Cart") : tr("Add to Cart")}
                  className={`min-h-[38px] w-10 shrink-0 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                    isInCart
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {isInCart ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
              </div>
              <a
                href={effectiveOptions.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="w-full min-h-[34px] px-2.5 rounded-xl font-semibold text-xs bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-200/90 dark:border-emerald-500/30 flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{tr("WhatsApp Booking")}</span>
              </a>
            </div>
          ) : effectiveOptions.buyNowEnabled ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void onAddToCart(book.id);
                }}
                className={`min-h-[38px] px-2.5 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  isInCart
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                {isInCart ? (
                  <>
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{tr("In Cart")}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                    <span>{tr("Add to Cart")}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onBuyNow(book);
                }}
                className="min-h-[38px] px-2.5 rounded-xl font-semibold text-xs bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white flex items-center justify-center gap-1 transition-colors shadow-2xs cursor-pointer"
              >
                <span>{quickBuyEnabled ? tr("Quick Buy") : tr("Buy Now")}</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            </div>
          ) : (
            <a
              href={effectiveOptions.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="w-full min-h-[38px] px-3 rounded-xl font-semibold text-xs bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{tr("WhatsApp Booking")}</span>
            </a>
          )}

          {/* Inline Admin Shortcut Controls when Admin Console is Open */}
          {isManagerOpen && (onEditBook || onDeleteBook) && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              {onEditBook && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditBook(book);
                  }}
                  className="flex-1 min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 hover:bg-amber-100 inline-flex items-center justify-center gap-1"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Edit Book</span>
                </button>
              )}
              {onDeleteBook && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void onDeleteBook(book.id);
                  }}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-100 inline-flex items-center justify-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
