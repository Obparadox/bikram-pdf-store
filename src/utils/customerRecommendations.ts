import { BookItem, OrderRecord, PriceAlertRecord } from '../data/storeData';
import { BookReviewSummary, resolveBookEffectiveRating } from './catalogFilter';

export interface PersonalizedRecommendation {
  book: BookItem;
  reason: string;
  score: number;
}

export interface RecommendationsResult {
  items: PersonalizedRecommendation[];
  hasPersonalSignals: boolean;
  topCategory: string | null;
}

export interface ActivePriceDrop {
  alert: PriceAlertRecord;
  book: BookItem;
  savings: number;
}

export function computeActivePriceDrops(
  alerts: PriceAlertRecord[],
  books: BookItem[]
): ActivePriceDrop[] {
  const booksById = new Map<string, BookItem>();
  for (const book of books) {
    if (book.isPublished !== false) {
      booksById.set(book.id, book);
    }
  }

  const drops: ActivePriceDrop[] = [];
  for (const alert of alerts) {
    if (!alert.isActive) continue;
    const book = booksById.get(alert.bookId);
    if (!book) continue;
    if (book.price < alert.priceAtAlert) {
      drops.push({
        alert,
        book,
        savings: Math.round((alert.priceAtAlert - book.price) * 100) / 100,
      });
    }
  }

  return drops.sort((a, b) => b.savings - a.savings);
}

/**
 * Computes transparent personalized recommendations strictly from real customer signals:
 * orders, saved wishlist, active price alerts, recently viewed editions, and chosen category preferences.
 * Never fabricates popularity metrics or invented reviews.
 */
export function computePersonalizedRecommendations(params: {
  catalogBooks: BookItem[];
  orders: OrderRecord[];
  wishlistIds: Set<string>;
  recentlyViewedBooks: BookItem[];
  priceAlerts: PriceAlertRecord[];
  preferredCategories?: string[];
  reviewStatsByBookId?: Record<string, BookReviewSummary>;
  maxResults?: number;
}): RecommendationsResult {
  const maxResults = Math.max(1, params.maxResults ?? 6);
  const publishedBooks = params.catalogBooks.filter((b) => b.isPublished !== false);
  const booksById = new Map<string, BookItem>();
  for (const book of publishedBooks) {
    booksById.set(book.id, book);
  }

  const ownedBookIds = new Set<string>();
  const categoryScore = new Map<string, number>();
  const categorySignalSource = new Map<string, string>();
  const interactedPrices: number[] = [];

  const bumpCategory = (cat: string, weight: number, sourceLabel: string) => {
    if (!cat) return;
    categoryScore.set(cat, (categoryScore.get(cat) || 0) + weight);
    if (!categorySignalSource.has(cat)) {
      categorySignalSource.set(cat, sourceLabel);
    }
  };

  for (const order of params.orders) {
    if (order.status === 'cancelled' || order.paymentStatus === 'failed' || order.paymentStatus === 'refunded') {
      continue;
    }
    for (const item of order.items) {
      ownedBookIds.add(item.id);
      const book = booksById.get(item.id);
      if (book) {
        bumpCategory(book.category, 3.0, 'your past orders');
        interactedPrices.push(book.price);
      } else if (item.price > 0) {
        interactedPrices.push(item.price);
      }
    }
  }

  for (const wishedId of params.wishlistIds) {
    const book = booksById.get(wishedId);
    if (book) {
      bumpCategory(book.category, 2.5, 'your wishlist');
      interactedPrices.push(book.price);
    }
  }

  for (const alert of params.priceAlerts) {
    if (!alert.isActive) continue;
    const book = booksById.get(alert.bookId);
    if (book) {
      bumpCategory(book.category, 2.0, 'your price alerts');
      interactedPrices.push(book.price);
    }
  }

  params.recentlyViewedBooks.forEach((viewed, idx) => {
    const recencyWeight = Math.max(0.75, 1.8 - idx * 0.12);
    bumpCategory(viewed.category, recencyWeight, 'recently viewed');
    if (viewed.price > 0) {
      interactedPrices.push(viewed.price);
    }
  });

  for (const prefCat of params.preferredCategories || []) {
    bumpCategory(prefCat, 2.2, 'your profile preferences');
  }

  const hasPersonalSignals = categoryScore.size > 0;
  let topCategory: string | null = null;
  let topCatWeight = 0;
  for (const [cat, weight] of categoryScore.entries()) {
    if (weight > topCatWeight) {
      topCatWeight = weight;
      topCategory = cat;
    }
  }

  const avgTargetPrice =
    interactedPrices.length > 0
      ? interactedPrices.reduce((sum, p) => sum + p, 0) / interactedPrices.length
      : null;

  const candidateBooks = publishedBooks.filter((b) => !ownedBookIds.has(b.id));
  const pool = candidateBooks.length > 0 ? candidateBooks : publishedBooks;

  const scored: PersonalizedRecommendation[] = pool.map((book) => {
    const catWeight = categoryScore.get(book.category) || 0;
    const effectiveRating = resolveBookEffectiveRating(book, params.reviewStatsByBookId);
    const hasSample = Boolean(book.samplePdfUrl?.trim() || book.sampleThumbnailUrl?.trim());

    let score = catWeight * 10;
    score += effectiveRating * 1.5;
    if (hasSample) score += 0.6;
    if (params.wishlistIds.has(book.id)) score += 1.2;

    if (avgTargetPrice !== null && avgTargetPrice > 0) {
      const diffRatio = Math.min(1, Math.abs(book.price - avgTargetPrice) / Math.max(avgTargetPrice, 50));
      score += (1 - diffRatio) * 2.0;
    }

    let reason = '';
    if (catWeight > 0) {
      const source = categorySignalSource.get(book.category) || 'your browsing';
      reason = `Matches ${book.category} from ${source}`;
    } else if (hasSample) {
      reason = `${book.category} · Page 1 preview ready`;
    } else {
      reason = `${book.category} · ${book.pages} pages PDF`;
    }

    return { book, reason, score };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.book.createdAt || '').localeCompare(a.book.createdAt || '');
  });

  return {
    items: scored.slice(0, maxResults),
    hasPersonalSignals,
    topCategory,
  };
}

export function computeRelatedBooks(
  targetBook: BookItem | null,
  catalogBooks: BookItem[],
  maxResults = 3
): BookItem[] {
  if (!targetBook) return [];
  const published = catalogBooks.filter(
    (b) => b.isPublished !== false && b.id !== targetBook.id
  );
  const sameCategory = published.filter((b) => b.category === targetBook.category);
  const others = published.filter((b) => b.category !== targetBook.category);
  return [...sameCategory, ...others].slice(0, maxResults);
}
