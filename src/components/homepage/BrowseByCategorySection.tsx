import { useTranslate } from '../../language';
import React from 'react';
import { ArrowRight, BookOpen, Compass } from 'lucide-react';
import { BrowseCategoryCardItem } from '../../utils/homepageCatalog';

interface BrowseByCategorySectionProps {
  cards: BrowseCategoryCardItem[];
  onSelectCategoryCard: (card: BrowseCategoryCardItem) => void;
}

const ACCENT_PALETTES = [
  'border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/45 dark:bg-indigo-950/30 hover:border-indigo-400',
  'border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/45 dark:bg-emerald-950/30 hover:border-emerald-400',
  'border-amber-200/80 dark:border-amber-900/60 bg-amber-50/45 dark:bg-amber-950/30 hover:border-amber-400',
  'border-sky-200/80 dark:border-sky-900/60 bg-sky-50/45 dark:bg-sky-950/30 hover:border-sky-400',
  'border-violet-200/80 dark:border-violet-900/60 bg-violet-50/45 dark:bg-violet-950/30 hover:border-violet-400',
  'border-teal-200/80 dark:border-teal-900/60 bg-teal-50/45 dark:bg-teal-950/30 hover:border-teal-400',
];

export const BrowseByCategorySection: React.FC<BrowseByCategorySectionProps> = ({
  cards,
  onSelectCategoryCard,
}) => {
  const tr = useTranslate();
  if (cards.length === 0) return null;

  return (
    <section
      id="popularCategories"
      aria-label={tr("Browse by Category")}
      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs transition-colors"
    >
      <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <Compass className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-editorial text-lg sm:text-xl font-semibold text-slate-900 dark:text-white leading-tight">
              {tr("Browse by Category")}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {tr("Jump directly into curated exam, banking, computer, and portal study collections")}
            </p>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card, index) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectCategoryCard(card)}
            className={`group text-left rounded-xl border p-4 transition-all flex flex-col justify-between gap-3 cursor-pointer ${
              ACCENT_PALETTES[index % ACCENT_PALETTES.length]
            }`}
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" aria-hidden="true" />
                  <span>
                    {card.bookCount} {card.bookCount === 1 ? tr("PDF Edition") : tr("PDF Editions")}
                  </span>
                </span>
                {card.lowestPrice !== null && (
                  <span className="text-xs font-mono font-bold text-emerald-800 dark:text-emerald-300 tabular-nums">
                    {tr("From ₹")}{card.lowestPrice}
                  </span>
                )}
              </div>

              <h3 className="font-editorial text-base font-semibold text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-300 transition-colors">
                {tr(card.label)}
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                {tr(card.description)}
              </p>
            </div>

            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/80 flex items-center justify-between text-xs font-semibold text-indigo-800 dark:text-indigo-300">
              <span>{tr("Explore Collection")}</span>
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
