import { describe, expect, it } from 'vitest';
import { BookItem, OrderRecord, PriceAlertRecord } from '../data/storeData';
import {
  filterAndSortBooks,
  resolveBookEffectiveRating,
  resolvePriceBounds,
} from '../utils/catalogFilter';
import {
  computeActivePriceDrops,
  computePersonalizedRecommendations,
  computeRelatedBooks,
} from '../utils/customerRecommendations';

const SAMPLE_BOOKS: BookItem[] = [
  {
    id: 'bk-psc-1',
    title: 'WBCS Prelims Complete Practice Set',
    category: 'Govt Exams & PSC',
    price: 75,
    mrp: 150,
    rating: 4.9,
    pages: 120,
    theme: 'cover-indigo',
    payuUrl: '',
    description: 'Model questions and answer keys for West Bengal PSC.',
    samplePdfUrl: 'https://example.com/wbcs-sample.pdf',
    isPublished: true,
    createdAt: '2026-01-10T10:00:00Z',
  },
  {
    id: 'bk-csp-1',
    title: 'Banking CSP & AEPS Daily Handbook',
    category: 'Banking & CSP Guides',
    price: 129,
    mrp: 199,
    rating: 4.3,
    pages: 85,
    theme: 'cover-emerald',
    payuUrl: '',
    description: 'KYC checklist, AEPS dispute matrix, and commission rules.',
    sampleThumbnailUrl: 'https://example.com/csp-thumb.png',
    isPublished: true,
    createdAt: '2026-02-12T10:00:00Z',
  },
  {
    id: 'bk-portal-1',
    title: 'Banglarbhumi & Ration Portal Guide',
    category: 'Online Services',
    price: 165,
    mrp: 249,
    rating: 4.2,
    pages: 95,
    theme: 'cover-slate',
    payuUrl: '',
    description: 'Step by step online land mutation and ration correction workflows.',
    isPublished: true,
    createdAt: '2026-03-01T10:00:00Z',
  },
  {
    id: 'bk-csp-2',
    title: 'SBI Kiosk & BC Audit Ready Checklist',
    category: 'Banking & CSP Guides',
    price: 199,
    mrp: 299,
    rating: 4.8,
    pages: 64,
    theme: 'cover-emerald',
    description: 'Register templates, biometric log formats, and RBAC rules.',
    payuUrl: 'https://pmny.in/example',
    isPublished: true,
    createdAt: '2026-03-20T10:00:00Z',
  },
  {
    id: 'bk-draft',
    title: 'Unpublished Draft Notes',
    category: 'Online Services',
    price: 49,
    mrp: 99,
    rating: 5.0,
    pages: 40,
    theme: 'cover-slate',
    payuUrl: '',
    description: 'Internal draft.',
    isPublished: false,
    createdAt: '2026-04-01T10:00:00Z',
  },
];

describe('Phase 6: Catalog Filtering & Sorting', () => {
  it('uses only published reviews and ignores preset scores', () => {
    const stats = {
      'bk-portal-1': { count: 4, avgRating: 4.7 },
    };
    expect(resolveBookEffectiveRating(SAMPLE_BOOKS[2], stats)).toBe(4.7);
    expect(resolveBookEffectiveRating(SAMPLE_BOOKS[0], stats)).toBe(0);
  });

  it('resolves price preset and custom price bounds', () => {
    expect(resolvePriceBounds('under-79')).toEqual({ min: null, max: 79 });
    expect(resolvePriceBounds('80-149')).toEqual({ min: 80, max: 149 });
    expect(resolvePriceBounds('150-plus')).toEqual({ min: 150, max: null });
    expect(resolvePriceBounds('custom', 90, 180)).toEqual({ min: 90, max: 180 });
  });

  it('filters by multi-token query, price range, rating threshold, and sample preview flag', () => {
    const published = SAMPLE_BOOKS.filter((b) => b.isPublished !== false);

    const sharedTokenMatch = filterAndSortBooks(published, {
      activeCategory: 'All',
      searchQuery: 'banking checklist',
      sortBy: 'featured',
    });
    expect(sharedTokenMatch.map((b) => b.id)).toEqual(['bk-csp-1', 'bk-csp-2']);

    const specificTokenMatch = filterAndSortBooks(published, {
      activeCategory: 'All',
      searchQuery: 'banking aeps',
      sortBy: 'featured',
    });
    expect(specificTokenMatch.map((b) => b.id)).toEqual(['bk-csp-1']);

    const under79WithSample = filterAndSortBooks(published, {
      activeCategory: 'All',
      searchQuery: '',
      sortBy: 'featured',
      pricePreset: 'under-79',
      onlyWithSample: true,
    });
    expect(under79WithSample.map((b) => b.id)).toEqual(['bk-psc-1']);

    const highRatedUsingLiveReviews = filterAndSortBooks(
      published,
      {
        activeCategory: 'All',
        searchQuery: '',
        sortBy: 'rating',
        minRating: '4.5',
      },
      { 'bk-portal-1': { count: 3, avgRating: 4.6 }, 'bk-psc-1': { count: 2, avgRating: 4.9 } }
    );
    expect(highRatedUsingLiveReviews.map((b) => b.id)).toEqual([
      'bk-psc-1',
      'bk-portal-1',
    ]);
  });
});

describe('Phase 6: Personalized Recommendations & Price Drop Alerts', () => {
  it('computes active price drops only for active alerts where current price decreased', () => {
    const alerts: PriceAlertRecord[] = [
      {
        alertId: 'al-1',
        userId: 'u1',
        userEmail: 'u@example.com',
        bookId: 'bk-psc-1',
        bookTitle: 'WBCS Prelims',
        priceAtAlert: 99,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        isActive: true,
      },
      {
        alertId: 'al-2',
        userId: 'u1',
        userEmail: 'u@example.com',
        bookId: 'bk-csp-1',
        bookTitle: 'Banking CSP',
        priceAtAlert: 129,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        isActive: true,
      },
      {
        alertId: 'al-3',
        userId: 'u1',
        userEmail: 'u@example.com',
        bookId: 'bk-portal-1',
        bookTitle: 'Banglarbhumi',
        priceAtAlert: 250,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        isActive: false,
      },
    ];

    const drops = computeActivePriceDrops(alerts, SAMPLE_BOOKS);
    expect(drops).toHaveLength(1);
    expect(drops[0].book.id).toBe('bk-psc-1');
    expect(drops[0].savings).toBe(24);
  });

  it('derives recommendations from real orders/profile/browsing and excludes already owned books', () => {
    const orders: OrderRecord[] = [
      {
        orderId: 'BKP-1001',
        userId: 'u1',
        createdAt: '2026-03-01T10:00:00Z',
        customerName: 'User One',
        customerPhone: '9876543210',
        paymentMethod: 'PayU',
        utrReference: 'PAYU-1',
        items: [
          {
            id: 'bk-csp-1',
            title: 'Banking CSP & AEPS Daily Handbook',
            price: 129,
            pages: 85,
          },
        ],
        totalAmount: 129,
        status: 'verified_delivered',
        paymentStatus: 'verified',
      },
    ];

    const res = computePersonalizedRecommendations({
      catalogBooks: SAMPLE_BOOKS,
      orders,
      wishlistIds: new Set<string>(),
      recentlyViewedBooks: [],
      priceAlerts: [],
      preferredCategories: ['Banking & CSP Guides'],
    });

    expect(res.hasPersonalSignals).toBe(true);
    expect(res.topCategory).toBe('Banking & CSP Guides');
    // Already-owned bk-csp-1 is excluded, unowned Banking & CSP book is ranked #1
    expect(res.items.some((i) => i.book.id === 'bk-csp-1')).toBe(false);
    expect(res.items[0].book.id).toBe('bk-csp-2');
    expect(res.items[0].reason).toContain('Banking & CSP Guides');
  });

  it('returns transparent fallback highlights when customer has no prior signals', () => {
    const res = computePersonalizedRecommendations({
      catalogBooks: SAMPLE_BOOKS,
      orders: [],
      wishlistIds: new Set<string>(),
      recentlyViewedBooks: [],
      priceAlerts: [],
    });

    expect(res.hasPersonalSignals).toBe(false);
    expect(res.topCategory).toBeNull();
    expect(res.items.length).toBeGreaterThan(0);
    // Draft book must never appear
    expect(res.items.some((i) => i.book.id === 'bk-draft')).toBe(false);
  });

  it('computes related published books prioritizing same category and excluding target book', () => {
    const related = computeRelatedBooks(SAMPLE_BOOKS[1], SAMPLE_BOOKS, 3);
    expect(related.map((b) => b.id)).toEqual(['bk-csp-2', 'bk-psc-1', 'bk-portal-1']);
  });
});
