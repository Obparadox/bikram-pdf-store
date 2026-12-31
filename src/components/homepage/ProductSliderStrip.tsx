import { ShareButton } from '../ShareButton';
import { useTranslate } from '../../language';
import React, { useRef } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Ban,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Heart,
  Loader2,
  MessageCircle,
  Star,
} from 'lucide-react';
import {
  BookItem,
  DEFAULT_PAYMENT_SETTINGS,
  PaymentSettings,
  getDiscountPct,
  resolveBookPaymentTier,
} from '../../data/storeData';
import { resolveEffectivePaymentOptions } from '../../utils/storePurchaseControls';
import { BookCover } from '../BookCover';

export type SliderStripTone =
  | 'recommended'
  | 'tier-9'
  | 'tier-29'
  | 'tier-49'
  | 'exam'
  | 'neutral';

export interface ProductSliderItem {
  book: BookItem;
  highlightNote?: string;
}

interface ProductSliderStripProps {
  id?: string;
  title: string;
  subtitle?: string;
  items: ProductSliderItem[];
  paymentSettings?: PaymentSettings;
  tone?: SliderStripTone;
  viewAllLabel?: string;
  onViewAll?: () => void;
  ownedBookIds?: Set<string>;
  wishlistIds: Set<string>;
  reviewStatsByBookId?: Record<string, { count: number; avgRating: number }>;
  downloadingFreeBookId?: string | null;
  onToggleWish: (bookId: string) => void | Promise<void>;
  onPreviewBook: (bookId: string) => void;
  onOpenPdfPreview?: (book: BookItem) => void;
  onDownloadFreePdf?: (book: BookItem) => void;
  onBuyNow: (book: BookItem) => void;
  emptyNotice?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

const SliderBookThumbnail: React.FC<{ book: BookItem }> = ({ book }) => (
  <div className="w-24 sm:w-28">
    <BookCover book={book} size="sm" />
  </div>
);

export const ProductSliderStrip: React.FC<ProductSliderStripProps> = ({
  id,
  title,
  subtitle,
  items,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  tone = 'neutral',
  viewAllLabel = 'View All',
  onViewAll,
  ownedBookIds,
  wishlistIds,
  reviewStatsByBookId,
  downloadingFreeBookId = null,
  onToggleWish,
  onPreviewBook,
  onOpenPdfPreview,
  onDownloadFreePdf,
  onBuyNow,
  emptyNotice,
  emptyActionLabel,
  onEmptyAction,
}) => {
  const tr = useTranslate();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const [more,setMore] = React.useState(false);
  React.useEffect(()=>{
    const el=scrollContainerRef.current;
    if(!el)return;
    const sync=()=>setMore(el.scrollLeft+el.clientWidth<el.scrollWidth-2);
    const observer=new ResizeObserver(sync);
    observer.observe(el);
    el.addEventListener('scroll',sync);
    sync();
    return ()=>{observer.disconnect();el.removeEventListener('scroll',sync)};
  },[items.length]);
  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const isVibrant = items.length > 0;

  const containerStyle = (() => {
    switch (tone) {
      case 'recommended':
        return 'bg-gradient-to-br from-[#1e3a8a] via-[#2563eb] to-[#0284c7] dark:from-[#0f172a] dark:via-[#1e1b4b] dark:to-[#1d4ed8] border-blue-500/40 dark:border-indigo-700/60 text-white shadow-sm';
      case 'tier-9':
        return 'bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/60 dark:from-emerald-950/35 dark:via-slate-900 dark:to-slate-900 border-emerald-200/90 dark:border-emerald-900/60';
      case 'tier-29':
        return 'bg-gradient-to-r from-sky-50/90 via-white to-indigo-50/60 dark:from-sky-950/35 dark:via-slate-900 dark:to-slate-900 border-sky-200/90 dark:border-sky-900/60';
      case 'tier-49':
        return 'bg-gradient-to-r from-amber-50/85 via-white to-orange-50/50 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900 border-amber-200/90 dark:border-amber-900/60';
      case 'exam':
        return 'bg-gradient-to-r from-indigo-50/80 via-white to-white dark:from-indigo-950/30 dark:via-slate-900 dark:to-slate-900 border-indigo-200/80 dark:border-slate-800';
      case 'neutral':
      default:
        return 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800';
    }
  })();

  const tierAccentLabel = (() => {
    if (tone === 'tier-9') return 'text-emerald-700 dark:text-emerald-400';
    if (tone === 'tier-29') return 'text-sky-700 dark:text-sky-400';
    if (tone === 'tier-49') return 'text-amber-800 dark:text-amber-400';
    return 'text-indigo-700 dark:text-indigo-400';
  })();

  return (
    <section
      id={id}
      aria-label={title}
      data-tone={tone} className={`festive-strip rounded-2xl border overflow-hidden transition-colors ${containerStyle}`}
    >
      {more && <button className="festive-next hidden sm:grid" type="button" aria-label={tr("Next")+' · '+tr(title)} onClick={()=>handleScroll('right')}><ChevronRight/></button>}
      <div
        className={`bg-black/50 px-5 sm:px-6 py-4 flex items-center justify-between gap-3 ${
          isVibrant
            ? 'border-b border-white/15'
            : 'border-b border-slate-100 dark:border-slate-800/90'
        }`}
      >
        <div className="min-w-0">
          <h2
            className={`font-editorial text-lg sm:text-xl font-semibold leading-tight truncate ${
              'text-white'
            }`}
          >
            {tr(title)}
          </h2>
          {subtitle && (
            <p
              className={`text-xs mt-0.5 line-clamp-1 ${
                'text-white'
              }`}
            >
              {tr(subtitle)}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {items.length > 2 && (
            <div className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleScroll('left')}
                aria-label={`Scroll ${title} left`}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  isVibrant
                    ? 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                    : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleScroll('right')}
                aria-label={`Scroll ${title} right`}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  isVibrant
                    ? 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                    : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                isVibrant
                  ? 'bg-amber-200 text-[#1e1b4b] hover:bg-amber-300 shadow-xs'
                  : 'bg-[#1e1b4b] dark:bg-indigo-600 text-white hover:bg-[#312e81] dark:hover:bg-indigo-500'
              }`}
            >
              <span>{tr(viewAllLabel)}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Slider Body or Honest Empty Tier State */}
      {items.length === 0 ? (
        <div className="px-5 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {emptyNotice || 'New digital PDF editions are added to this collection soon.'}
          </p>
          {emptyActionLabel && onEmptyAction && (
            <button
              type="button"
              onClick={onEmptyAction}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 self-start sm:self-auto transition-colors cursor-pointer"
            >
              {tr(emptyActionLabel)}
            </button>
          )}
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className="p-4 sm:p-5 flex gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory"
        >
          {items.map(({ book, highlightNote }) => {
            const isWished = wishlistIds.has(book.id);
            const discountPct = getDiscountPct(book.price, book.mrp);
            const paymentTier = resolveBookPaymentTier(book.price);
            const effectiveOptions = resolveEffectivePaymentOptions(book, paymentSettings);
            const reviewStats = reviewStatsByBookId?.[book.id];
            const displayRating =
              reviewStats && reviewStats.count > 0 ? reviewStats.avgRating : 0;
            const secondaryMeta =
              book.author?.trim() ||
              (Array.isArray(book.examRelevance) && book.examRelevance[0]) ||
              book.category;

            return (
              <article
                key={book.id}
                onClick={() => onPreviewBook(book.id)}
                className="text-slate-900 dark:text-white snap-start w-[212px] sm:w-[228px] shrink-0 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-500/50 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden cursor-pointer group"
              >
                {/* Cover Area */}
                <div className="relative pt-4 pb-3 px-4 bg-slate-50/90 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onToggleWish(book.id);
                    }}
                    aria-label={isWished ? `Remove ${book.title} from wishlist` : `Save ${book.title} to wishlist`}
                    className={`absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                      isWished
                        ? 'bg-rose-50 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/30'
                        : 'bg-white/90 dark:bg-slate-800/90 text-slate-400 hover:text-rose-600 border-slate-200/80 dark:border-slate-700'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isWished ? 'fill-current' : ''}`} />
                  </button>

                  {effectiveOptions.isFreePdf ? (
                    <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-2xs">
                      {tr("FREE")}
                    </span>
                  ) : paymentTier !== 'standard' ? (
                    <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded-md bg-emerald-700 text-white text-[10px] font-bold tabular-nums shadow-2xs">
                      ₹{paymentTier} Tier
                    </span>
                  ) : null}

                  <div className="transition-transform duration-200 group-hover:-translate-y-0.5">
                    <SliderBookThumbnail book={book} />
                  </div>
                </div>

                {/* Metadata & Actions */}
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5 text-[11px]">
                      <span className={`font-semibold truncate ${tierAccentLabel}`}>
                        {secondaryMeta}
                      </span>
                      {displayRating > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-slate-700 dark:text-slate-300 font-semibold tabular-nums shrink-0">
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400" aria-hidden="true" />
                          {displayRating.toFixed(1)}
                        </span>
                      )}
                    </div>

                    <h3 className="font-serif font-semibold text-sm text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-indigo-700 dark:group-hover:text-indigo-400 transition-colors">
                      {book.title}
                    </h3>
                    <ShareButton kind="book" id={book.id} title={book.title}/>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {highlightNote || `${book.pages} pages · Digital PDF`}
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-baseline justify-between gap-1.5 tabular-nums">
                      {effectiveOptions.isFreePdf ? (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                            {tr("FREE")}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                            ₹0
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-base font-bold font-mono text-slate-900 dark:text-white">
                            ₹{book.price}
                          </span>
                          {book.mrp > book.price && (
                            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 line-through">
                              ₹{book.mrp}
                            </span>
                          )}
                        </div>
                      )}
                      {effectiveOptions.isFreePdf ? (
                        <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          {tr("No Payment")}
                        </span>
                      ) : discountPct > 0 ? (
                        <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {discountPct}{tr("% off")}
                        </span>
                      ) : null}
                    </div>

                    {effectiveOptions.isFreePdf ? (
                      effectiveOptions.canDownloadFreePdf && onDownloadFreePdf ? (
                        <button
                          type="button"
                          disabled={downloadingFreeBookId === book.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDownloadFreePdf(book);
                          }}
                          className="w-full min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {downloadingFreeBookId === book.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                          ) : (
                            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {downloadingFreeBookId === book.id ? tr("Preparing...") : tr("Download Free PDF")}
                          </span>
                        </button>
                      ) : (
                        <div className="min-h-[34px] px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold flex items-center justify-center gap-1 text-center">
                          <Ban className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>{effectiveOptions.unavailableMessage}</span>
                        </div>
                      )
                    ) : ownedBookIds?.has(book.id) ? (
                      <button type="button" className="w-full rounded-lg bg-indigo-600 text-white font-semibold text-xs py-2"
                        onClick={e => { e.stopPropagation(); onBuyNow(book); }}>{tr("Open My PDF Library")}</button>
                    ) : effectiveOptions.unavailable ? (
                      <div className="min-h-[34px] px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold flex items-center justify-center gap-1 text-center">
                        <Ban className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>{effectiveOptions.unavailableMessage}</span>
                      </div>
                    ) : effectiveOptions.buyNowEnabled && effectiveOptions.whatsappBookingEnabled ? (
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (effectiveOptions.hasPreviewPdf && onOpenPdfPreview) {
                                onOpenPdfPreview(book);
                              } else {
                                onPreviewBook(book.id);
                              }
                            }}
                            className="min-h-[32px] px-2 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{effectiveOptions.hasPreviewPdf ? tr("Preview") : tr("Details")}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onBuyNow(book);
                            }}
                            className="min-h-[32px] px-2 rounded-lg text-[11px] font-semibold bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                          >
                            <span>{tr("Buy Now")}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </button>
                        </div>
                        <a
                          href={effectiveOptions.whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="w-full min-h-[30px] px-2 rounded-lg text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/30 inline-flex items-center justify-center gap-1 transition-colors"
                        >
                          <MessageCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{tr("WhatsApp Booking")}</span>
                        </a>
                      </div>
                    ) : effectiveOptions.buyNowEnabled ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (effectiveOptions.hasPreviewPdf && onOpenPdfPreview) {
                              onOpenPdfPreview(book);
                            } else {
                              onPreviewBook(book.id);
                            }
                          }}
                          className="min-h-[34px] px-2 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{effectiveOptions.hasPreviewPdf ? tr("Preview") : tr("Details")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onBuyNow(book);
                          }}
                          className="min-h-[34px] px-2 rounded-lg text-[11px] font-semibold bg-slate-900 hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                        >
                          <span>{tr("Buy Now")}</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <a
                        href={effectiveOptions.whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="w-full min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-700 hover:bg-emerald-800 text-white inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <MessageCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{tr("WhatsApp Booking")}</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
