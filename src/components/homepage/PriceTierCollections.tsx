import { useTranslate } from '../../language';
import React from 'react';
import { Tag } from 'lucide-react';
import { BookItem, DEFAULT_PAYMENT_SETTINGS, PaymentSettings } from '../../data/storeData';
import { PriceRangePreset } from '../../utils/catalogFilter';
import { PriceTierCollection } from '../../utils/homepageCatalog';
import { ProductSliderStrip, SliderStripTone } from './ProductSliderStrip';

interface PriceTierCollectionsProps {
  collections: PriceTierCollection[];
  paymentSettings?: PaymentSettings;
  ownedBookIds?: Set<string>;
  wishlistIds: Set<string>;
  reviewStatsByBookId?: Record<string, { count: number; avgRating: number }>;
  downloadingFreeBookId?: string | null;
  onToggleWish: (bookId: string) => void | Promise<void>;
  onPreviewBook: (bookId: string) => void;
  onOpenPdfPreview?: (book: BookItem) => void;
  onDownloadFreePdf?: (book: BookItem) => void;
  onBuyNow: (book: BookItem) => void;
  onViewAllTier: (preset: PriceRangePreset) => void;
  onBrowseAllBooks: () => void;
}

export const PriceTierCollections: React.FC<PriceTierCollectionsProps> = ({
  collections,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  ownedBookIds,
  wishlistIds,
  reviewStatsByBookId,
  downloadingFreeBookId = null,
  onToggleWish,
  onPreviewBook,
  onOpenPdfPreview,
  onDownloadFreePdf,
  onBuyNow,
  onViewAllTier,
  onBrowseAllBooks,
}) => {
  const tr = useTranslate();
  return (
    <div id="priceTiersSection" className="space-y-4">
      {/* Three-Tier Value Quick-Jump Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 px-5 sm:px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3.5 transition-colors">
        <div className="flex items-start sm:items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Tag className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-editorial text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-tight">
              {tr("Shop by Affordable Price Tiers")}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {tr("Browse available paid PDFs by budget.")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {collections.map((tierCol) => {
            const accent =
              tierCol.tier === 9
                ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                : tierCol.tier === 29
                ? 'border-sky-200 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/50'
                : 'border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/50 text-amber-950 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50';

            return (
              <button
                key={tierCol.id}
                type="button"
                onClick={() => onViewAllTier(tierCol.preset)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors tabular-nums cursor-pointer ${accent}`}
              >
                <span>{tr("Up to ₹")}{tierCol.tier}</span>
                <span className="opacity-70">({tierCol.books.length})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Individual Strict Price-Tier Strips */}
      <div className="space-y-4">
        {collections.map((tierCol) => {
          const tone: SliderStripTone =
            tierCol.tier === 9 ? 'tier-9' : tierCol.tier === 29 ? 'tier-29' : 'tier-49';

          return (
            <ProductSliderStrip
              key={tierCol.id}
              id={tierCol.id}
              title={tierCol.title}
              subtitle={tierCol.subtitle}
              tone={tone}
              items={tierCol.books.map((book) => ({
                book,
                highlightNote: `${book.category} · ${book.pages}p`,
              }))}
              paymentSettings={paymentSettings}
              viewAllLabel={`View Up to ₹${tierCol.tier}`}
              onViewAll={() => onViewAllTier(tierCol.preset)}
              ownedBookIds={ownedBookIds}
              wishlistIds={wishlistIds}
              reviewStatsByBookId={reviewStatsByBookId}
              downloadingFreeBookId={downloadingFreeBookId}
              onToggleWish={onToggleWish}
              onPreviewBook={onPreviewBook}
              onOpenPdfPreview={onOpenPdfPreview}
              onDownloadFreePdf={onDownloadFreePdf}
              onBuyNow={onBuyNow}
              emptyNotice={`No published PDF editions are priced at or under ₹${tierCol.tier} yet. New ₹${tierCol.tier} tier study sheets will appear here automatically once published.`}
              emptyActionLabel="Browse All Editions"
              onEmptyAction={onBrowseAllBooks}
            />
          );
        })}
      </div>
    </div>
  );
};
