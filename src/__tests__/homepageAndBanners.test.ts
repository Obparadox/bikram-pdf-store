import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  HomepageBannerRecord,
  OrderRecord,
  resolveBookPaymentTier,
} from '../data/storeData';
import {
  HOMEPAGE_NAV_CATEGORIES,
  buildDesktopBannerPairs,
  countBooksForNavCategories,
  doesBookMatchNavCategory,
  filterActiveScheduledBanners,
  getBestValueBooks,
  getBrowseCategoryCards,
  getExamPrepBooks,
  getPopularBooks,
  getPriceTierCollections,
  getRecentlyAddedBooks,
  validateHomepageBannerDraft,
} from '../utils/homepageCatalog';
import { filterAndSortBooks } from '../utils/catalogFilter';
import { DEFAULT_HOMEPAGE_BANNERS } from '../data/defaultHomepageBanners';
import { validateBannerImageFile } from '../firebase';
import { HOMEPAGE_BANNER_SECURITY_CASES, verifyDirtyDozenSpecs } from '../../firestore.rules.test';

const SAMPLE_BOOKS: BookItem[] = [
  {
    id: 'book-9-math',
    title: 'Speed Maths Formula Pocket Sheet',
    subtitle: 'Quick Arithmetic Shortcuts',
    author: 'Bikram Study Desk',
    publisher: 'Bikram PDF',
    category: 'Govt Exams',
    subcategory: 'Mathematics',
    language: 'English & Bengali',
    price: 9,
    mrp: 19,
    pages: 24,
    rating: 4.9,
    description: 'Essential arithmetic and algebra formulas for SSC CGL and Railway exams.',
    theme: 'cover-indigo',
    payuUrl: 'https://u.payu.in/example9',
    tags: ['mathematics', 'ssc', 'formulas'],
    examRelevance: ['SSC CGL', 'RRB NTPC'],
    chapters: ['Percentage Tricks', 'Time and Work'],
    isPublished: true,
    createdAt: '2026-10-05T10:00:00.000Z',
    download_count: 140,
  },
  {
    id: 'book-29-police',
    title: 'WBP Constable & Kolkata Police GK Capsule',
    category: 'Govt Exams',
    subcategory: 'Police & Defence',
    language: 'Bengali',
    price: 29,
    mrp: 49,
    pages: 68,
    rating: 4.8,
    description: 'West Bengal Police General Knowledge and Current Affairs capsule in Bengali.',
    theme: 'cover-emerald',
    payuUrl: 'https://u.payu.in/example29',
    tags: ['police', 'bengali', 'gk'],
    examRelevance: ['WBP Constable', 'KP SI'],
    isPublished: true,
    createdAt: '2026-10-12T10:00:00.000Z',
    download_count: 85,
  },
  {
    id: 'book-49-computer',
    title: 'MS Office & Computer Shortcut Handbook',
    category: 'Computer & Tech',
    language: 'English',
    price: 49,
    mrp: 99,
    pages: 112,
    rating: 4.7,
    description: 'Complete MS Word, Excel, and computer fundamentals guide for exams and offices.',
    theme: 'cover-slate',
    payuUrl: 'https://u.payu.in/example49',
    tags: ['computer', 'excel', 'english'],
    isPublished: true,
    createdAt: '2026-10-18T10:00:00.000Z',
    download_count: 42,
  },
  {
    id: 'book-79-banking',
    title: 'IIBF BC/BF Banking & CSP Exam Master Guide',
    category: 'Banking & CSP',
    language: 'English',
    price: 79,
    mrp: 149,
    pages: 180,
    rating: 4.9,
    description: 'Comprehensive banking correspondent exam preparation manual with 500 MCQs.',
    theme: 'cover-emerald',
    payuUrl: 'https://u.payu.in/example79',
    tags: ['banking', 'iibf', 'csp'],
    examRelevance: ['IIBF BC/BF'],
    isPublished: true,
    createdAt: '2026-10-20T10:00:00.000Z',
    download_count: 210,
  },
  {
    id: 'book-129-english',
    title: 'Complete English Grammar & Comprehension Manual',
    category: 'Govt Exams',
    subcategory: 'English',
    language: 'English',
    price: 129,
    mrp: 129,
    pages: 260,
    rating: 4.6,
    description: 'Detailed English grammar rules, vocabulary, and SSC/Railway practice sets.',
    theme: 'cover-rose',
    payuUrl: 'https://u.payu.in/example129',
    tags: ['english', 'grammar', 'railway'],
    isPublished: true,
    createdAt: '2026-10-01T10:00:00.000Z',
    download_count: 30,
  },
  {
    id: 'book-unpublished-9',
    title: 'Internal Draft Notes ₹9',
    category: 'Govt Exams',
    price: 9,
    mrp: 19,
    pages: 15,
    rating: 4.5,
    description: 'Unpublished draft book that must never appear in storefront tiers.',
    theme: 'cover-amber',
    payuUrl: 'https://u.payu.in/exampledraft',
    isPublished: false,
    createdAt: '2026-10-25T10:00:00.000Z',
  },
];

describe('Flipkart-inspired homepage taxonomy, strict price tiers, and curated shelves', () => {
  it('exposes all 14 homepage category navigation items including Free PDFs and matches books accurately', () => {
    expect(HOMEPAGE_NAV_CATEGORIES).toHaveLength(14);
    expect(HOMEPAGE_NAV_CATEGORIES.map((c) => c.id)).toEqual([
      'for-you',
      'free-pdfs',
      'competitive-exams',
      'wbpsc',
      'ssc',
      'railway',
      'police-defence',
      'mathematics',
      'general-knowledge',
      'english',
      'bengali',
      'computer',
      'school-education',
      'all-books',
    ]);

    expect(doesBookMatchNavCategory(SAMPLE_BOOKS[0], 'mathematics')).toBe(true);
    expect(doesBookMatchNavCategory(SAMPLE_BOOKS[0], 'ssc')).toBe(true);
    expect(doesBookMatchNavCategory(SAMPLE_BOOKS[1], 'police-defence')).toBe(true);
    expect(doesBookMatchNavCategory(SAMPLE_BOOKS[1], 'bengali')).toBe(true);
    expect(doesBookMatchNavCategory(SAMPLE_BOOKS[2], 'computer')).toBe(true);
    expect(doesBookMatchNavCategory(SAMPLE_BOOKS[2], 'police-defence')).toBe(false);

    const counts = countBooksForNavCategories(SAMPLE_BOOKS);
    // Excludes unpublished book (5 published books total)
    expect(counts['all-books']).toBe(5);
    expect(counts['for-you']).toBe(5);
    expect(counts['mathematics']).toBe(1);
    expect(counts['police-defence']).toBe(1);
    expect(counts['computer']).toBe(1);
  });

  it('strictly enforces Under ₹9, Under ₹29, and Under ₹49 tiers with zero misclassified books', () => {
    const tiers = getPriceTierCollections(SAMPLE_BOOKS);
    expect(tiers.map((t) => t.tier)).toEqual([9, 29, 49]);

    const tier9 = tiers.find((t) => t.tier === 9)!;
    const tier29 = tiers.find((t) => t.tier === 29)!;
    const tier49 = tiers.find((t) => t.tier === 49)!;

    // Never includes unpublished books or books exceeding tier maxPrice
    expect(tier9.books.map((b) => b.id)).toEqual(['book-9-math']);
    expect(tier9.books.every((b) => b.price <= 9 && b.isPublished !== false)).toBe(true);

    expect(tier29.books.map((b) => b.id)).toEqual(['book-9-math', 'book-29-police']);
    expect(tier29.books.every((b) => b.price <= 29)).toBe(true);

    expect(tier49.books.map((b) => b.id)).toEqual([
      'book-9-math',
      'book-29-police',
      'book-49-computer',
    ]);
    expect(tier49.books.every((b) => b.price <= 49)).toBe(true);
    expect(tier49.books.some((b) => b.id === 'book-79-banking')).toBe(false);
    expect(tier49.books.some((b) => b.id === 'book-129-english')).toBe(false);

    expect(resolveBookPaymentTier(9)).toBe(9);
    expect(resolveBookPaymentTier(29)).toBe(29);
    expect(resolveBookPaymentTier(49)).toBe(49);
    expect(resolveBookPaymentTier(79)).toBe('standard');
  });

  it('supports expanded multi-token search across chapters, examRelevance, language, and tier presets', () => {
    const published = SAMPLE_BOOKS.filter((b) => b.isPublished !== false);

    // Chapter match + examRelevance match
    const mathHits = filterAndSortBooks(published, {
      activeCategory: 'All',
      searchQuery: 'percentage ntpc',
      sortBy: 'featured',
    });
    expect(mathHits.map((b) => b.id)).toEqual(['book-9-math']);

    // Language + navCategoryId filter
    const bengaliPoliceHits = filterAndSortBooks(published, {
      activeCategory: 'All',
      navCategoryId: 'police-defence',
      searchQuery: 'bengali',
      sortBy: 'featured',
    });
    expect(bengaliPoliceHits.map((b) => b.id)).toEqual(['book-29-police']);

    // Strict price presets under-9 / under-29 / under-49
    expect(
      filterAndSortBooks(published, {
        activeCategory: 'All',
        searchQuery: '',
        sortBy: 'price-asc',
        pricePreset: 'under-9',
      }).map((b) => b.id)
    ).toEqual(['book-9-math']);

    expect(
      filterAndSortBooks(published, {
        activeCategory: 'All',
        searchQuery: '',
        sortBy: 'price-asc',
        pricePreset: 'under-29',
      }).map((b) => b.id)
    ).toEqual(['book-9-math', 'book-29-police']);

    expect(
      filterAndSortBooks(published, {
        activeCategory: 'All',
        searchQuery: '',
        sortBy: 'price-asc',
        pricePreset: 'under-49',
      }).map((b) => b.id)
    ).toEqual(['book-9-math', 'book-29-police', 'book-49-computer']);
  });

  it('computes popular, exam prep, recently added, best value, and category browse cards from real data', () => {
    const verifiedOrders: OrderRecord[] = [
      {
        orderId: 'BP-100001',
        userId: 'u-1',
        customerName: 'A',
        customerEmail: 'a@example.com',
        customerPhone: '9876543210',
        items: [{ id: 'book-29-police', title: 'WBP', price: 29, pages: 68 }],
        totalAmount: 29,
        paymentMethod: 'UPI',
        utrReference: '123456789012',
        status: 'verified_delivered',
        paymentStatus: 'verified',
        createdAt: '2026-10-15T10:00:00.000Z',
      },
    ];

    const popular = getPopularBooks(SAMPLE_BOOKS, verifiedOrders);
    expect(popular.every((b) => b.isPublished !== false)).toBe(true);
    expect(popular[0].id).toBe('book-79-banking'); // highest download_count * 2 + rating score

    const examPrep = getExamPrepBooks(SAMPLE_BOOKS);
    expect(examPrep.some((b) => b.id === 'book-9-math')).toBe(true);
    expect(examPrep.some((b) => b.id === 'book-79-banking')).toBe(true);

    const recent = getRecentlyAddedBooks(SAMPLE_BOOKS);
    expect(recent[0].id).toBe('book-79-banking');

    const bestValue = getBestValueBooks(SAMPLE_BOOKS);
    expect(bestValue[0].id).toBe('book-9-math'); // 53% off (9 vs 19)

    const categoryCards = getBrowseCategoryCards(SAMPLE_BOOKS);
    const govtCard = categoryCards.find((c) => c.label === 'Govt Exams');
    expect(govtCard).toBeDefined();
    expect(govtCard?.bookCount).toBe(3);
    expect(govtCard?.lowestPrice).toBe(9);
  });
});

describe('Homepage Promotional Banner Carousel & Admin Banner Manager logic', () => {
  const NOW = Date.parse('2026-11-01T12:00:00.000Z');

  const TEST_BANNERS: HomepageBannerRecord[] = [
    {
      bannerId: 'b-active-2',
      title: 'Second Slot Banner',
      subtitle: 'Curated Notes',
      description: 'Second banner slot.',
      imagePath: '',
      ctaLabel: 'Browse',
      ctaDestination: '#catalogSection',
      imageUrl: 'https://example.com/2.jpg',
      isActive: true,
      sortOrder: 2,
      desktopPosition: 'second',
    },
    {
      bannerId: 'b-active-1',
      title: 'First Slot Banner',
      subtitle: 'Budget Tier',
      description: 'First banner slot.',
      imagePath: '',
      ctaLabel: 'Shop Under ₹29',
      ctaDestination: 'tier:29',
      imageUrl: 'https://example.com/1.jpg',
      isActive: true,
      sortOrder: 1,
      desktopPosition: 'first',
      startAt: '2026-10-01T00:00:00.000Z',
      endAt: '2026-12-01T00:00:00.000Z',
    },
    {
      bannerId: 'b-inactive',
      title: 'Disabled Banner',
      subtitle: 'Hidden',
      description: 'Disabled banner.',
      imagePath: '',
      ctaLabel: 'Hidden',
      ctaDestination: '#catalogSection',
      imageUrl: 'https://example.com/3.jpg',
      isActive: false,
      sortOrder: 0,
      desktopPosition: 'auto',
    },
    {
      bannerId: 'b-future',
      title: 'Future Scheduled Banner',
      subtitle: 'Upcoming',
      description: 'Starts later.',
      imagePath: '',
      ctaLabel: 'Soon',
      ctaDestination: '#catalogSection',
      imageUrl: 'https://example.com/4.jpg',
      isActive: true,
      sortOrder: 0,
      desktopPosition: 'auto',
      startAt: '2026-12-15T00:00:00.000Z',
    },
    {
      bannerId: 'b-expired',
      title: 'Expired Banner',
      subtitle: 'Past',
      description: 'Already ended.',
      imagePath: '',
      ctaLabel: 'Ended',
      ctaDestination: '#catalogSection',
      imageUrl: 'https://example.com/5.jpg',
      isActive: true,
      sortOrder: 0,
      desktopPosition: 'auto',
      endAt: '2026-10-15T00:00:00.000Z',
    },
  ];

  it('filters inactive, future, and expired banners and sorts remaining by sortOrder', () => {
    const active = filterActiveScheduledBanners(TEST_BANNERS, NOW);
    expect(active.map((b) => b.bannerId)).toEqual(['b-active-1', 'b-active-2']);
  });

  it('pairs active banners into desktop two-up slides respecting first/second positions', () => {
    const active = filterActiveScheduledBanners(TEST_BANNERS, NOW);
    const pairs = buildDesktopBannerPairs(active);
    expect(pairs).toHaveLength(1);
    expect(pairs[0].left.bannerId).toBe('b-active-1');
    expect(pairs[0].right?.bannerId).toBe('b-active-2');

    // Built-in defaults produce 2 desktop pairs (4 banners)
    const defaultPairs = buildDesktopBannerPairs(DEFAULT_HOMEPAGE_BANNERS);
    expect(DEFAULT_HOMEPAGE_BANNERS).toHaveLength(4);
    expect(defaultPairs).toHaveLength(2);
    expect(defaultPairs[0].left.bannerId).not.toBe(defaultPairs[0].right?.bannerId);
  });

  it('validates banner drafts and rejects invalid URLs, XSS destinations, or inverted schedules', () => {
    const validResult = validateHomepageBannerDraft({
      title: 'Study Smarter Under ₹29',
      subtitle: 'Budget Editions',
      description: 'Curated exam notes.',
      ctaLabel: 'Shop ₹29 Tier',
      ctaDestination: 'tier:29',
      imageUrl: 'https://cdn.example.com/banner.webp',
      imagePath: 'public_banners/banner-1/art.webp',
      sortOrder: 0,
      startAt: '2026-11-01T00:00:00.000Z',
      endAt: '2026-12-01T00:00:00.000Z',
    });
    expect(validResult.valid).toBe(true);
    expect(validResult.errors).toHaveLength(0);

    const invalidResult = validateHomepageBannerDraft({
      title: 'Hi',
      ctaLabel: 'X',
      ctaDestination: 'javascript:alert(1)',
      imageUrl: 'http://insecure.example/img.jpg',
      imagePath: 'private_pdfs/secret.pdf',
      sortOrder: -5,
      startAt: '2026-12-01T00:00:00.000Z',
      endAt: '2026-11-01T00:00:00.000Z',
    });
    expect(invalidResult.valid).toBe(false);
    expect(invalidResult.errors.length).toBeGreaterThanOrEqual(5);
  });

  it('validates banner artwork image files (MIME, non-empty, <= 5 MB)', () => {
    expect(
      validateBannerImageFile({ name: 'promo.webp', type: 'image/webp', size: 250_000 }).valid
    ).toBe(true);
    expect(
      validateBannerImageFile({ name: 'promo.jpg', type: 'image/jpeg', size: 1_200_000 }).valid
    ).toBe(true);
    expect(
      validateBannerImageFile({ name: 'promo.png', type: 'image/png', size: 5 * 1024 * 1024 }).valid
    ).toBe(true);
    expect(
      validateBannerImageFile({ name: 'doc.pdf', type: 'application/pdf', size: 100_000 }).valid
    ).toBe(false);
    expect(
      validateBannerImageFile({ name: 'empty.png', type: 'image/png', size: 0 }).valid
    ).toBe(false);
    expect(
      validateBannerImageFile({ name: 'huge.png', type: 'image/png', size: 5 * 1024 * 1024 + 1 })
        .valid
    ).toBe(false);
  });
});

describe('Homepage Banner Firestore/Storage rules & blueprint alignment', () => {
  it('registers HomepageBanner entity and security rules matching BLUEPRINT_LIMITS', () => {
    expect(HOMEPAGE_BANNER_SECURITY_CASES).toHaveLength(4);
    expect(verifyDirtyDozenSpecs()).toBe(true);

    expect(BLUEPRINT_LIMITS.homepageBanner.ctaDestinationPattern.test('tier:29')).toBe(true);
    expect(BLUEPRINT_LIMITS.homepageBanner.ctaDestinationPattern.test('nav:ssc')).toBe(true);
    expect(BLUEPRINT_LIMITS.homepageBanner.ctaDestinationPattern.test('#catalogSection')).toBe(true);
    expect(BLUEPRINT_LIMITS.homepageBanner.ctaDestinationPattern.test('javascript:alert(1)')).toBe(
      false
    );

    const rootDir = path.resolve(__dirname, '../..');
    const rulesText = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');
    const storageRulesText = fs.readFileSync(path.join(rootDir, 'storage.rules'), 'utf8');
    const blueprintText = fs.readFileSync(path.join(rootDir, 'firebase-blueprint.json'), 'utf8');

    expect(rulesText).toContain('match /homepage_banners/{bannerId}');
    expect(rulesText).toContain('function isValidHomepageBanner(data, bannerId)');
    expect(rulesText).toContain('function isBannerWithinSchedule(data)');
    expect(rulesText).toContain('allow create: if isValidId(bannerId)');
    expect(rulesText).toContain('allow delete: if isValidId(bannerId) && resource != null && isAdmin();');

    expect(storageRulesText).toContain('match /public_banners/{bannerId}/{fileName}');
    expect(blueprintText).toContain('"HomepageBanner"');
    expect(blueprintText).toContain('"/homepage_banners/{bannerId}"');
  });
});
