import { resolveBookPreviewUrl } from './storePurchaseControls';
import { BookItem } from '../data/storeData';
import { buildBookSearchHaystack, doesBookMatchNavCategory } from './homepageCatalog';

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating';
export type PriceRangePreset =
  | 'all'
  | 'under-9'
  | 'under-29'
  | 'under-49'
  | 'under-79'
  | '80-149'
  | '150-plus'
  | 'custom';
export type RatingThreshold = 'all' | '4.0' | '4.5';

export interface BookReviewSummary {
  count: number;
  avgRating: number;
}

export interface CatalogFilterOptions {
  activeCategory: string;
  navCategoryId?: string | null;
  searchQuery: string;
  sortBy: SortOption;
  pricePreset?: PriceRangePreset;
  minPrice?: number | null;
  maxPrice?: number | null;
  minRating?: RatingThreshold;
  onlyWithSample?: boolean;
}

export function resolveBookEffectiveRating(
  book: Pick<BookItem, 'id' | 'rating'>,
  reviewStatsByBookId?: Record<string, BookReviewSummary>
): number {
  const stats = reviewStatsByBookId?.[book.id];
  if (stats && stats.count > 0) {
    return stats.avgRating;
  }
  return 0;
}

export function resolvePriceBounds(
  preset: PriceRangePreset = 'all',
  customMin?: number | null,
  customMax?: number | null
): { min: number | null; max: number | null } {
  if (preset === 'under-9') return { min: null, max: 9 };
  if (preset === 'under-29') return { min: null, max: 29 };
  if (preset === 'under-49') return { min: null, max: 49 };
  if (preset === 'under-79') return { min: null, max: 79 };
  if (preset === '80-149') return { min: 80, max: 149 };
  if (preset === '150-plus') return { min: 150, max: null };
  if (preset === 'custom') {
    const cleanMin =
      typeof customMin === 'number' && Number.isFinite(customMin) && customMin >= 0
        ? customMin
        : null;
    const cleanMax =
      typeof customMax === 'number' && Number.isFinite(customMax) && customMax >= 0
        ? customMax
        : null;
    return { min: cleanMin, max: cleanMax };
  }
  return { min: null, max: null };
}

export function filterAndSortBooks(
  books: BookItem[],
  options: CatalogFilterOptions,
  reviewStatsByBookId?: Record<string, BookReviewSummary>
): BookItem[] {
  const tokens = options.searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const bounds = resolvePriceBounds(
    options.pricePreset,
    options.minPrice,
    options.maxPrice
  );

  const ratingFloor =
    options.minRating === '4.5' ? 4.5 : options.minRating === '4.0' ? 4.0 : 0;

  const filtered = books.filter((b) => {
    if (options.activeCategory !== 'All' && b.category !== options.activeCategory) {
      return false;
    }

    if (
      options.navCategoryId &&
      options.navCategoryId !== 'all-books' &&
      options.navCategoryId !== 'for-you' &&
      !doesBookMatchNavCategory(b, options.navCategoryId)
    ) {
      return false;
    }

    if (bounds.min !== null && b.price < bounds.min) {
      return false;
    }
    if (bounds.max !== null && b.price > bounds.max) {
      return false;
    }

    const effectiveRating = resolveBookEffectiveRating(b, reviewStatsByBookId);
    if (ratingFloor > 0 && effectiveRating < ratingFloor) {
      return false;
    }

    const hasSample = Boolean(resolveBookPreviewUrl(b));
    if (options.onlyWithSample && !hasSample) {
      return false;
    }

    if (tokens.length > 0) {
      const searchable = buildBookSearchHaystack(b);

      for (const token of tokens) {
        if (!searchable.includes(token)) {
          return false;
        }
      }
    }

    return true;
  });

  if (options.sortBy === 'price-asc') {
    return [...filtered].sort((a, b) => a.price - b.price);
  }
  if (options.sortBy === 'price-desc') {
    return [...filtered].sort((a, b) => b.price - a.price);
  }
  if (options.sortBy === 'rating') {
    return [...filtered].sort(
      (a, b) =>
        resolveBookEffectiveRating(b, reviewStatsByBookId) -
        resolveBookEffectiveRating(a, reviewStatsByBookId)
    );
  }

  return filtered;
}
