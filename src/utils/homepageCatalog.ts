import { isInlineArtwork } from './bannerArtwork';
import { offerLimits, homeOffers, isReferral, offerUrl } from '../data/referrals';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  HomepageBannerRecord,
  OrderRecord,
  getDiscountPct,
} from '../data/storeData';

export type HomepageNavCategoryIconKey =
  | 'sparkles'
  | 'gift'
  | 'award'
  | 'landmark'
  | 'train'
  | 'shield'
  | 'calculator'
  | 'globe'
  | 'book-a'
  | 'languages'
  | 'laptop'
  | 'graduation-cap'
  | 'library';

export interface HomepageNavCategory {
  id: string;
  label: string;
  shortLabel: string;
  iconKey: HomepageNavCategoryIconKey;
  accentBg: string;
  accentText: string;
  canonicalCategories?: string[];
  keywords?: string[];
  mode: 'for-you' | 'all' | 'filter';
}

export const HOMEPAGE_NAV_CATEGORIES: HomepageNavCategory[] = [
  {
    id: 'for-you',
    label: 'For You',
    shortLabel: 'For You',
    iconKey: 'sparkles',
    accentBg: 'bg-indigo-50 dark:bg-indigo-500/15',
    accentText: 'text-indigo-700 dark:text-indigo-300',
    mode: 'for-you',
  },
  {
    id: 'free-pdfs',
    label: 'Free PDFs',
    shortLabel: 'Free PDFs',
    iconKey: 'gift',
    accentBg: 'bg-emerald-50 dark:bg-emerald-500/15',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    mode: 'filter',
  },
  {
    id: 'competitive-exams',
    label: 'Competitive Exams',
    shortLabel: 'Competitive',
    iconKey: 'award',
    accentBg: 'bg-amber-50 dark:bg-amber-500/15',
    accentText: 'text-amber-700 dark:text-amber-300',
    canonicalCategories: ['Govt Exams'],
    keywords: ['exam', 'exams', 'govt', 'competitive', 'wbcs', 'psc', 'upsc', 'ssc', 'railway', 'railways', 'police', 'defence'],
    mode: 'filter',
  },
  {
    id: 'wbpsc',
    label: 'WBPSC',
    shortLabel: 'WBPSC',
    iconKey: 'landmark',
    accentBg: 'bg-blue-50 dark:bg-blue-500/15',
    accentText: 'text-blue-700 dark:text-blue-300',
    keywords: ['wbpsc','wbcs','clerkship','miscellaneous','পিএসসি'],
    mode: 'filter',
  },
  {
    id: 'ssc',
    label: 'SSC',
    shortLabel: 'SSC',
    iconKey: 'landmark',
    accentBg: 'bg-blue-50 dark:bg-blue-500/15',
    accentText: 'text-blue-700 dark:text-blue-300',
    keywords: ['ssc', 'cgl', 'chsl', 'mts', 'gd'],
    mode: 'filter',
  },
  {
    id: 'railway',
    label: 'Railway',
    shortLabel: 'Railway',
    iconKey: 'train',
    accentBg: 'bg-sky-50 dark:bg-sky-500/15',
    accentText: 'text-sky-700 dark:text-sky-300',
    keywords: ['railway', 'railways', 'rrb', 'ntpc', 'group d', 'alp', 'loco'],
    mode: 'filter',
  },
  {
    id: 'police-defence',
    label: 'Police & Defence',
    shortLabel: 'Police',
    iconKey: 'shield',
    accentBg: 'bg-emerald-50 dark:bg-emerald-500/15',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    keywords: ['police', 'warder', 'wbp', 'kp', 'defence', 'army', 'constable', 'nda', 'cds', 'bsf', 'crpf'],
    mode: 'filter',
  },
  {
    id: 'mathematics',
    label: 'Mathematics',
    shortLabel: 'Maths',
    iconKey: 'calculator',
    accentBg: 'bg-violet-50 dark:bg-violet-500/15',
    accentText: 'text-violet-700 dark:text-violet-300',
    keywords: ['math', 'maths', 'mathematics', 'arithmetic', 'quantitative', 'algebra', 'geometry', 'formula', 'formulas', 'percentage'],
    mode: 'filter',
  },
  {
    id: 'general-knowledge',
    label: 'General Knowledge',
    shortLabel: 'GK & GS',
    iconKey: 'globe',
    accentBg: 'bg-teal-50 dark:bg-teal-500/15',
    accentText: 'text-teal-700 dark:text-teal-300',
    keywords: ['gk', 'gs', 'general knowledge', 'general studies', 'current affairs', 'history', 'geography', 'polity', 'science'],
    mode: 'filter',
  },
  {
    id: 'english',
    label: 'English',
    shortLabel: 'English',
    iconKey: 'book-a',
    accentBg: 'bg-rose-50 dark:bg-rose-500/15',
    accentText: 'text-rose-700 dark:text-rose-300',
    keywords: ['english', 'grammar', 'vocabulary', 'comprehension', 'spoken'],
    mode: 'filter',
  },
  {
    id: 'bengali',
    label: 'Bengali',
    shortLabel: 'Bengali',
    iconKey: 'languages',
    accentBg: 'bg-orange-50 dark:bg-orange-500/15',
    accentText: 'text-orange-700 dark:text-orange-300',
    keywords: ['bengali', 'bangla', 'বাংলা', 'wbcs', 'west bengal', 'wbbse', 'wbchse'],
    mode: 'filter',
  },
  {
    id: 'computer',
    label: 'Computer',
    shortLabel: 'Computer',
    iconKey: 'laptop',
    accentBg: 'bg-cyan-50 dark:bg-cyan-500/15',
    accentText: 'text-cyan-700 dark:text-cyan-300',
    canonicalCategories: ['Computer & Tech', 'Online Services'],
    keywords: ['computer', 'computers', 'ms office', 'office', 'excel', 'ms word', 'keyboard shortcut', 'tech', 'cyber', 'portal', 'digital', 'typing'],
    mode: 'filter',
  },
  {
    id: 'school-education',
    label: 'School & Education',
    shortLabel: 'School',
    iconKey: 'graduation-cap',
    accentBg: 'bg-fuchsia-50 dark:bg-fuchsia-500/15',
    accentText: 'text-fuchsia-700 dark:text-fuchsia-300',
    canonicalCategories: ['Banking & CSP'],
    keywords: ['school', 'class', 'madhyamik', 'hs', 'board', 'student', 'students', 'education', 'ncert', 'notes', 'guide', 'guides', 'iibf', 'banking'],
    mode: 'filter',
  },
  {
    id: 'all-books',
    label: 'All Books',
    shortLabel: 'All Books',
    iconKey: 'library',
    accentBg: 'bg-slate-100 dark:bg-slate-800',
    accentText: 'text-slate-700 dark:text-slate-200',
    mode: 'all',
  },
];

export function buildBookSearchHaystack(book: BookItem): string {
  const parts: string[] = [
    book.title,
    book.subtitle || '',
    book.author || '',
    book.publisher || '',
    book.category,
    book.subcategory || '',
    book.language || '',
    book.description,
    book.shortDescription || '',
    ...(Array.isArray(book.tags) ? book.tags : []),
    ...(Array.isArray(book.examRelevance) ? book.examRelevance : []),
    ...(Array.isArray(book.importantTopics) ? book.importantTopics : []),
    ...(Array.isArray(book.chapters) ? book.chapters : []),
    ...(Array.isArray(book.targetAudience) ? book.targetAudience : []),
    `${book.pages} pages`,
    book.samplePdfUrl || book.sampleThumbnailUrl ? 'sample preview' : '',
    book.payuUrl ? 'payu instant' : '',
  ];
  return parts.join(' ').toLowerCase();
}

function matchesKeyword(haystack: string, keyword: string): boolean {
  const clean = keyword.trim().toLowerCase();
  if (!clean) return false;
  if (/^[a-z0-9 ]+$/.test(clean)) {
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
  }
  return haystack.includes(clean);
}

export function doesBookMatchNavCategory(book: BookItem, navCategoryId: string): boolean {
  const cleanId = navCategoryId.trim().toLowerCase();
  if (!cleanId || cleanId === 'all-books' || cleanId === 'for-you') {
    return true;
  }
  if (cleanId === 'free-pdfs') {
    return book.accessType === 'free';
  }

  const def = HOMEPAGE_NAV_CATEGORIES.find((item) => item.id === cleanId);
  if (!def) {
    return book.category.toLowerCase() === cleanId;
  }

  if (def.canonicalCategories?.includes(book.category)) {
    return true;
  }

  const haystack = ['wbpsc','ssc','railway','police-defence'].includes(cleanId)
    ? [book.title,book.category,...(book.tags||[]),...(book.examRelevance||[])].join(' ').toLowerCase()
    : buildBookSearchHaystack(book);
  if (def.keywords && def.keywords.length > 0) {
    return def.keywords.some((kw) => matchesKeyword(haystack, kw));
  }

  return false;
}

export function countBooksForNavCategories(books: BookItem[]): Record<string, number> {
  const published = books.filter((b) => b.isPublished !== false);
  const counts: Record<string, number> = {};
  for (const nav of HOMEPAGE_NAV_CATEGORIES) {
    if (nav.mode === 'all' || nav.mode === 'for-you') {
      counts[nav.id] = published.length;
    } else {
      counts[nav.id] = published.filter((b) => doesBookMatchNavCategory(b, nav.id)).length;
    }
  }
  return counts;
}

export interface PriceTierCollection {
  tier: 9 | 29 | 49;
  id: 'tier-9' | 'tier-29' | 'tier-49';
  preset: 'under-9' | 'under-29' | 'under-49';
  title: string;
  subtitle: string;
  maxPrice: number;
  books: BookItem[];
}

/**
 * Returns ONLY published Free PDFs (accessType === 'free').
 * Never includes paid PDFs or unpublished drafts.
 */
export function getFreeBooks(books: BookItem[], limit?: number): BookItem[] {
  const list = books
    .filter((b) => b.isPublished !== false && b.accessType === 'free')
    .sort((a, b) => {
      const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
      const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
      if (Number.isFinite(timeB) && Number.isFinite(timeA) && timeB !== timeA) {
        return timeB - timeA;
      }
      return (b.download_count || 0) - (a.download_count || 0) || a.title.localeCompare(b.title);
    });
  return typeof limit === 'number' && limit > 0 ? list.slice(0, limit) : list;
}

/**
 * Returns ONLY published Paid PDFs (accessType !== 'free' and price > 0).
 */
export function getPaidBooks(books: BookItem[]): BookItem[] {
  return books.filter(
    (b) => b.isPublished !== false && b.accessType !== 'free' && Number.isFinite(b.price) && b.price > 0
  );
}

/**
 * Strictly groups published real PAID catalogue books into exact price-tier collections.
 * Never places Free PDFs (₹0) into paid tiers, and never places a book into a tier whose
 * maxPrice is lower than the book's actual selling price.
 */
export function getPriceTierCollections(books: BookItem[]): PriceTierCollection[] {
  const published = getPaidBooks(books);
  const sortCheapest = (list: BookItem[]) =>
    [...list].sort((a, b) => a.price - b.price || a.title.localeCompare(b.title));

  return [
    {
      tier: 9,
      id: 'tier-9',
      preset: 'under-9',
      title: 'Books up to ₹9',
      subtitle: 'Quick revision sheets, formula digests, and pocket PDF notes priced ₹9 or less.',
      maxPrice: 9,
      books: sortCheapest(published.filter((b) => b.price <= 9)),
    },
    {
      tier: 29,
      id: 'tier-29',
      preset: 'under-29',
      title: 'Books up to ₹29',
      subtitle: 'Focused exam capsules, topic guides, and practice PDFs up to ₹29.',
      maxPrice: 29,
      books: sortCheapest(published.filter((b) => b.price <= 29)),
    },
    {
      tier: 49,
      id: 'tier-49',
      preset: 'under-49',
      title: 'Books up to ₹49',
      subtitle: 'High-value study manuals, checklists, and exam preparation editions up to ₹49.',
      maxPrice: 49,
      books: sortCheapest(published.filter((b) => b.price <= 49)),
    },
  ];
}

export function getPopularBooks(
  books: BookItem[],
  orders: OrderRecord[] = [],
  reviewStatsByBookId?: Record<string, { count: number; avgRating: number }>,
  limit = 8
): BookItem[] {
  const published = books.filter((b) => b.isPublished !== false);
  const verifiedSalesByBook = new Map<string, number>();

  for (const order of orders) {
    const isVerified =
      order.status === 'verified_delivered' &&
      (!order.paymentStatus || order.paymentStatus === 'verified');
    if (!isVerified) continue;
    for (const item of order.items) {
      verifiedSalesByBook.set(item.id, (verifiedSalesByBook.get(item.id) || 0) + 1);
    }
  }

  return [...published]
    .sort((a, b) => {
      const scoreA =
        (verifiedSalesByBook.get(a.id) || 0) * 10 +
        (a.download_count || 0) * 2 +
        (reviewStatsByBookId?.[a.id]?.avgRating ?? 0) * 4 +
        (reviewStatsByBookId?.[a.id]?.count ?? 0) * 2;
      const scoreB =
        (verifiedSalesByBook.get(b.id) || 0) * 10 +
        (b.download_count || 0) * 2 +
        (reviewStatsByBookId?.[b.id]?.avgRating ?? 0) * 4 +
        (reviewStatsByBookId?.[b.id]?.count ?? 0) * 2;
      return scoreB - scoreA || a.price - b.price;
    })
    .slice(0, limit);
}

export function getExamPrepBooks(books: BookItem[], limit = 8): BookItem[] {
  const published = books.filter((b) => b.isPublished !== false);
  return published
    .filter((book) => {
      if (book.category === 'Govt Exams') return true;
      if (Array.isArray(book.examRelevance) && book.examRelevance.length > 0) return true;
      const haystack = buildBookSearchHaystack(book);
      return ['ssc', 'railway', 'railways', 'wbcs', 'psc', 'police', 'exam', 'exams', 'iibf', 'banking'].some((kw) =>
        matchesKeyword(haystack, kw)
      );
    })
    .slice(0, limit);
}

export function getRecentlyAddedBooks(books: BookItem[], limit = 8): BookItem[] {
  const published = books.filter((b) => b.isPublished !== false);
  return [...published]
    .sort((a, b) => {
      const timeA = a.createdAt ? Date.parse(a.createdAt) : 0;
      const timeB = b.createdAt ? Date.parse(b.createdAt) : 0;
      if (Number.isFinite(timeB) && Number.isFinite(timeA) && timeB !== timeA) {
        return timeB - timeA;
      }
      return (b.id || '').localeCompare(a.id || '');
    })
    .slice(0, limit);
}

export function getBestValueBooks(books: BookItem[], limit = 8): BookItem[] {
  const published = getPaidBooks(books);
  return [...published]
    .sort((a, b) => {
      const discA = getDiscountPct(a.price, a.mrp);
      const discB = getDiscountPct(b.price, b.mrp);
      return discB - discA || a.price - b.price;
    })
    .slice(0, limit);
}

export interface BrowseCategoryCardItem {
  id: string;
  label: string;
  description: string;
  bookCount: number;
  lowestPrice: number | null;
  filterType: 'canonical' | 'nav';
  filterValue: string;
}

export function getBrowseCategoryCards(books: BookItem[]): BrowseCategoryCardItem[] {
  const published = books.filter((b) => b.isPublished !== false);
  const canonicalDescriptions: Record<string, string> = {
    'Govt Exams': 'Revision guides and practice for competitive exams',
    'Banking & CSP': 'IIBF BC/BF prep, AEPS rules & CSP operations handbooks',
    'Online Services': 'PAN, Voter ID, Ration & portal troubleshooting checklists',
    'Computer & Tech': 'Office shortcuts, PDF tools & digital workflow guides',
  };

  const uniqueCategories = Array.from(new Set(published.map((b) => b.category)));
  const cards: BrowseCategoryCardItem[] = uniqueCategories.map((cat) => {
    const matching = published.filter((b) => b.category === cat);
    const lowest = matching.length > 0 ? Math.min(...matching.map((b) => b.price)) : null;
    return {
      id: `cat-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      label: cat,
      description:
        canonicalDescriptions[cat] || `Curated digital PDF guides and study resources in ${cat}`,
      bookCount: matching.length,
      lowestPrice: lowest,
      filterType: 'canonical',
      filterValue: cat,
    };
  });

  // Add populated subject collections from nav taxonomy if they exist and aren't duplicated
  const extraSubjects: Array<{ id: string; label: string; description: string }> = [
    {
      id: 'mathematics',
      label: 'Mathematics & Tricks',
      description: 'Shortcut formulas, arithmetic sets, and exam speed maths',
    },
    {
      id: 'ssc',
      label: 'SSC Preparation',
      description: 'Focused notes & solved sets for SSC CGL, CHSL, MTS & GD',
    },
  ];

  for (const extra of extraSubjects) {
    const matching = published.filter((b) => doesBookMatchNavCategory(b, extra.id));
    if (matching.length > 0 && !cards.some((c) => c.label.toLowerCase() === extra.label.toLowerCase())) {
      cards.push({
        id: `nav-${extra.id}`,
        label: extra.label,
        description: extra.description,
        bookCount: matching.length,
        lowestPrice: Math.min(...matching.map((b) => b.price)),
        filterType: 'nav',
        filterValue: extra.id,
      });
    }
  }

  return cards;
}

/**
 * Filters homepage banners to those currently active and within optional [startAt, endAt] schedule,
 * then sorts by sortOrder ascending.
 */
export function filterActiveScheduledBanners(
  banners: HomepageBannerRecord[],
  nowMs: number = Date.now()
): HomepageBannerRecord[] {
  return banners
    .filter((banner) => {
      if (!banner.isActive) return false;
      if (banner.startAt) {
        const startMs = Date.parse(banner.startAt);
        if (Number.isFinite(startMs) && nowMs < startMs) {
          return false;
        }
      }
      if (banner.endAt) {
        const endMs = Date.parse(banner.endAt);
        if (Number.isFinite(endMs) && nowMs > endMs) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.bannerId.localeCompare(b.bannerId));
}

export interface DesktopBannerSlidePair {
  left: HomepageBannerRecord;
  right: HomepageBannerRecord | null;
}

/**
 * Arranges active banners into desktop two-up pairs while respecting desktopPosition hints
 * ('first' preferred on the left panel, 'second' preferred on the right panel, 'auto' fills remaining slots).
 */
export function buildDesktopBannerPairs(
  activeBanners: HomepageBannerRecord[]
): DesktopBannerSlidePair[] {
  if (activeBanners.length === 0) return [];
  if (activeBanners.length === 1) {
    return [{ left: activeBanners[0], right: null }];
  }

  const firstSlotQueue = activeBanners.filter((b) => b.desktopPosition === 'first');
  const secondSlotQueue = activeBanners.filter((b) => b.desktopPosition === 'second');
  const autoQueue = activeBanners.filter(
    (b) => b.desktopPosition !== 'first' && b.desktopPosition !== 'second'
  );

  const pairs: DesktopBannerSlidePair[] = [];
  const used = new Set<string>();

  const popNext = (queue: HomepageBannerRecord[]): HomepageBannerRecord | null => {
    while (queue.length > 0) {
      const next = queue.shift()!;
      if (!used.has(next.bannerId)) {
        used.add(next.bannerId);
        return next;
      }
    }
    return null;
  };

  while (used.size < activeBanners.length) {
    const left =
      popNext(firstSlotQueue) ?? popNext(autoQueue) ?? popNext(secondSlotQueue);
    if (!left) break;

    const right =
      popNext(secondSlotQueue) ?? popNext(autoQueue) ?? popNext(firstSlotQueue);

    pairs.push({
      left,
      right: right ?? (activeBanners.find((b) => b.bannerId !== left.bannerId) || null),
    });
  }

  return pairs;
}

export interface BannerValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateHomepageBannerDraft(
  input: Partial<HomepageBannerRecord>
): BannerValidationResult {
  const errors: string[] = [];
  const limits = BLUEPRINT_LIMITS.homepageBanner;
  if (input.offerDetails) {
    for (const field of Object.keys(offerLimits) as (keyof typeof offerLimits)[]) {
      const value = input.offerDetails[field];
      if (typeof value !== 'string' || value.length > offerLimits[field]) errors.push('Check offer field: ' + field);
    }
  }

  const title = String(input.title || '').trim();
  const subtitle = String(input.subtitle || '').trim();
  const description = String(input.description || '').trim();
  const ctaLabel = String(input.ctaLabel || '').trim();
  const ctaDestination = String(input.ctaDestination || '').trim();
  const imageUrl = String(input.imageUrl || '').trim();
  const imagePath = String(input.imagePath || '').trim();
  const sortOrder = Number(input.sortOrder ?? 0);

  if (title.length < limits.titleMin || title.length > limits.titleMax) {
    errors.push(`Headline must be between ${limits.titleMin} and ${limits.titleMax} characters.`);
  }
  if (subtitle.length > limits.subtitleMax) {
    errors.push(`Subheading cannot exceed ${limits.subtitleMax} characters.`);
  }
  if (description.length > limits.descriptionMax) {
    errors.push(`Description cannot exceed ${limits.descriptionMax} characters.`);
  }
  if (ctaLabel.length < limits.ctaLabelMin || ctaLabel.length > limits.ctaLabelMax) {
    errors.push(`CTA button text must be ${limits.ctaLabelMin}–${limits.ctaLabelMax} characters.`);
  }
  if (
    ctaDestination.length < limits.ctaDestinationMin ||
    ctaDestination.length > limits.ctaDestinationMax ||
    !limits.ctaDestinationPattern.test(ctaDestination)
  ) {
    errors.push(
      'CTA destination must be an internal target (#catalogSection, tier:9, nav:ssc, category:Govt Exams) or https:// URL.'
    );
  }
  if (isInlineArtwork(imageUrl)) {
    if (imagePath) errors.push('Choose the image again to clear the previous storage path.');
  } else if (imageUrl && (imageUrl.length > limits.imageUrlMax || !limits.imageUrlPattern.test(imageUrl))) {
    errors.push('Choose an image or enter an HTTPS image URL up to 600 characters.');
  }
  if (imagePath && !limits.imagePathPattern.test(imagePath)) {
    errors.push('Banner Storage path must reside inside public_banners/.');
  }
  if (!Number.isFinite(sortOrder) || sortOrder < 0 || sortOrder > limits.maxSortOrder) {
    errors.push(`Display order must be a number between 0 and ${limits.maxSortOrder}.`);
  }
  if (input.startAt && input.endAt) {
    const startMs = Date.parse(input.startAt);
    const endMs = Date.parse(input.endAt);
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) {
      errors.push('End date/time must be after the start date/time.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function activeReferrals(posts: HomepageBannerRecord[], now:number) {
  const seen = new Set<string>();
  return filterActiveScheduledBanners(posts.filter(isReferral),now).filter(p=>{
    const href = offerUrl(p.ctaDestination);
    if (!href || seen.has(href)) return false;
    seen.add(href);
    return true;
  });
}

export const offersSlideId = 'store:featured-offers';

export function withOffersSlide(banners:HomepageBannerRecord[],posts:HomepageBannerRecord[],now:number) {
  const picks = homeOffers(activeReferrals(posts,now));
  if (!picks.length || banners.some(b=>b.ctaDestination==='#offers')) return banners;
  const slide: HomepageBannerRecord = {
    bannerId:offersSlideId, title:'Top & new offers',
    subtitle:picks.slice(0,3).map(p=>p.title).join(' · '),
    description:'Bikram PDF may earn a referral reward. Check the provider’s terms before signing up.',
    imagePath:'',imageUrl:'',ctaLabel:'Browse offers',ctaDestination:'#offers',
    isActive:true,sortOrder:0,desktopPosition:'second'
  };
  const result = [...banners];
  result.splice(banners[0]?.desktopPosition==='second' ? 0 : 1,0,slide);
  return result;
}
