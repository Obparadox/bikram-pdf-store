import { ShareButton } from '../ShareButton';
import { useTranslate } from '../../language';
import React, { useMemo, useState } from 'react';
import { OpenFreePdfLink } from '../OpenFreePdfLink';
import {
  ArrowRight,
  BookOpen,
  Download,
  FileText,
  Gift,
  Loader2,
  Search,
  Sparkles,
} from 'lucide-react';
import { BookItem } from '../../data/storeData';
import { BookCover } from '../BookCover';

interface FreeStudyMaterialsSectionProps {
  freeBooks: BookItem[];
  isCollectionView?: boolean;
  downloadingBookId?: string | null;
  onDownloadFreePdf: (book: BookItem) => void;
  onOpenDetails: (book: BookItem) => void;
  onViewAllFreePdfs?: () => void;
  onExitCollectionView?: () => void;
}

export const FreeStudyMaterialsSection: React.FC<FreeStudyMaterialsSectionProps> = ({
  freeBooks,
  isCollectionView = false,
  downloadingBookId,
  onDownloadFreePdf,
  onOpenDetails,
  onViewAllFreePdfs,
  onExitCollectionView,
}) => {
  const tr = useTranslate();
  const [localSearch, setLocalSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Strictly enforce Free-only isolation at the presentation boundary as well
  const publishedFreeBooks = useMemo(
    () => freeBooks.filter((b) => b.isPublished !== false && b.accessType === 'free'),
    [freeBooks]
  );

  const availableCategories = useMemo(() => {
    const cats = Array.from(new Set(publishedFreeBooks.map((b) => b.category))).sort();
    return ['All', ...cats];
  }, [publishedFreeBooks]);

  const filteredBooks = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    return publishedFreeBooks.filter((book) => {
      const catOk = selectedCategory === 'All' || book.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      const hay = `${book.title} ${book.author || ''} ${book.category} ${book.description} ${(book.tags || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [publishedFreeBooks, localSearch, selectedCategory]);

  const recentlyAddedFree = useMemo(() => publishedFreeBooks.slice(0, 4), [publishedFreeBooks]);

  // On the main homepage, hide empty section cleanly if admin hasn't published any Free PDFs yet;
  // in the dedicated Free PDFs Collection view, show an informative empty state.
  if (publishedFreeBooks.length === 0 && !isCollectionView) {
    return null;
  }

  const displayList = isCollectionView ? filteredBooks : publishedFreeBooks.slice(0, 4);

  return (
    <section
      id="freeStudyMaterialsSection"
      aria-label={tr("Free Study Materials")}
    >
      <div className="bg-white dark:bg-slate-900 border border-emerald-200/80 dark:border-emerald-900/60 rounded-2xl overflow-hidden shadow-xs">
        {/* Section Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-emerald-100 dark:border-emerald-900/40 bg-gradient-to-r from-emerald-50/90 via-teal-50/40 to-white dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {isCollectionView ? tr("Free PDFs Collection") : tr("Free Study Materials")}
                </h2>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wider bg-emerald-600 text-white">
                  {tr("100% Free")}
                </span>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {publishedFreeBooks.length} {publishedFreeBooks.length === 1 ? tr("edition") : tr("editions")}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                {tr("Explore and download useful study materials for free. No payment required.")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            {isCollectionView && onExitCollectionView ? (
              <button
                type="button"
                onClick={onExitCollectionView}
                className="px-3.5 py-2 rounded-lg text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                {tr("Back to All Books")}
              </button>
            ) : onViewAllFreePdfs && publishedFreeBooks.length > 0 ? (
              <button
                type="button"
                onClick={onViewAllFreePdfs}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-xs"
              >
                {tr("View All Free PDFs")}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Dedicated Collection Search + Category Filters */}
        {isCollectionView && (
          <div className="px-5 py-3.5 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={tr("Search free notes, exam guides, subjects...")}
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {availableCategories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {tr(cat)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Recently Added Free PDFs highlight strip inside Collection View */}
        {isCollectionView &&
          recentlyAddedFree.length > 0 &&
          !localSearch.trim() &&
          selectedCategory === 'All' && (
            <div className="px-5 py-3 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-emerald-50/30 dark:bg-emerald-950/15">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                {tr("Recently Added Free PDFs")}
              </div>
              <div className="flex flex-wrap gap-2">
                {recentlyAddedFree.map((item) => (
                  <button
                    key={`recent-free-${item.id}`}
                    type="button"
                    onClick={() => onOpenDetails(item)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800/60 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-emerald-500 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate max-w-[200px]">{item.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

        {/* Cards Grid */}
        <div className="p-5 sm:p-6">
          {displayList.length === 0 ? (
            <div className="py-10 text-center">
              <BookOpen className="w-9 h-9 text-emerald-500/60 mx-auto mb-2.5" />
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {publishedFreeBooks.length === 0
                  ? tr("No Free Study Materials published yet")
                  : tr("No Free PDFs match your filter")}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                {publishedFreeBooks.length === 0
                  ? 'Check back soon — free exam notes, formula sheets, and study guides published by the store admin appear here.'
                  : 'Try clearing your search or switching to All categories.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {displayList.map((book) => {
                const isDownloading = downloadingBookId === book.id;
                return (
                  <article
                    key={book.id}
                    className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col hover:border-emerald-400 dark:hover:border-emerald-600 hover:shadow-md transition-all"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenDetails(book)}
                      className="relative w-full pt-4 pb-3 px-4 bg-gradient-to-b from-emerald-50/70 via-slate-50/40 to-white dark:from-emerald-950/25 dark:via-slate-900/40 dark:to-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-center focus:outline-none cursor-pointer"
                    >
                      <div className="w-28 sm:w-32 transition-transform duration-200 group-hover:-translate-y-0.5">
                        <BookCover book={book} size="md" />
                      </div>
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wider bg-emerald-600 text-white shadow-sm">
                        {tr("FREE")}
                      </span>
                    </button>

                    <div className="p-3.5 flex flex-col flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                          {tr(book.category)}
                        </span>
                        <span className="shrink-0">{book.pages} {tr("pages")}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenDetails(book)}
                        className="text-left text-sm font-bold text-slate-900 dark:text-white line-clamp-2 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                      >
                        {book.title}
                      </button>
                      <ShareButton kind="book" id={book.id} title={book.title}/>

                      {book.author && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {tr("By")} {book.author}
                        </p>
                      )}

                      <div className="mt-auto pt-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-400">
                            {tr("FREE")} <span className="text-xs font-semibold text-slate-400">₹0</span>
                          </span>
                          {(book.download_count ?? 0) > 0 && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {book.download_count} {tr("downloads")}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDownloading}
                            onClick={() => onDownloadFreePdf(book)}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white transition-colors"
                          >
                            {isDownloading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                            {isDownloading ? tr("Preparing...") : tr("Download Free PDF")}
                          </button>
                          <OpenFreePdfLink book={book} className="px-2.5 py-2 text-xs rounded-lg" label="Open" />
                          <button
                            type="button"
                            onClick={() => onOpenDetails(book)}
                            className="px-2.5 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            title={tr("View Details")}
                          >
                            {tr("Info")}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
