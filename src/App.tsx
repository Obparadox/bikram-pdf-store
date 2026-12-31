import { sectionHighlights, studioPages, storeHighlights } from './utils/storeHighlights';
import { ServiceArtwork } from './components/ServiceArtwork';
import { PrintDesk } from './components/PrintDesk';
import { LoanServices } from './components/LoanServices';
import { loanServices } from './data/loanServices';
import { ShareButton } from './components/ShareButton';
import { isReferral } from './data/referrals';
import { ReferralOffers } from './components/homepage/ReferralOffers';
import { useTranslate } from './language';
import { hasVerifiedBookDeliverySource } from './utils/storePurchaseControls';
import { ownedIds, readyListing } from './utils/pdfDelivery';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Mail,
  BellRing,
  CheckCircle2,
  Headset,
  History,
  MessageSquare,
  Phone,
  SearchX,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  BookAssetRecord,
  OrderRecord,
  PENDING_PAYU_STORAGE_KEY,
  PendingPaymentRedirectSession,
  PriceAlertRecord,
  STORE_INFO,
  STORE_SERVICES,
  formatWhatsappNumber,
  generateUniqueOrderId,
} from './data/storeData';
import { DEFAULT_HOMEPAGE_BANNERS } from './data/defaultHomepageBanners';
import {
  PriceRangePreset,
  RatingThreshold,
  SortOption,
  filterAndSortBooks,
} from './utils/catalogFilter';
import {
  computeActivePriceDrops,
  computePersonalizedRecommendations,
  computeRelatedBooks,
} from './utils/customerRecommendations';
import {
  BrowseCategoryCardItem,
  HOMEPAGE_NAV_CATEGORIES,
  countBooksForNavCategories,
  filterActiveScheduledBanners,
  getBestValueBooks,
  getBrowseCategoryCards,
  getExamPrepBooks,
  getFreeBooks,
  getPopularBooks,
  getPaidBooks,
  getPriceTierCollections,
  getRecentlyAddedBooks,
} from './utils/homepageCatalog';
import { useFirebase } from './context/FirebaseContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { Navbar } from './components/Navbar';
import { OfflineBanner } from './components/OfflineBanner';
import { BookCard } from './components/BookCard';
import { BookCover } from './components/BookCover';
import { CategoryNavBar } from './components/homepage/CategoryNavBar';
import { PromoBannerCarousel } from './components/homepage/PromoBannerCarousel';
import { ProductSliderStrip } from './components/homepage/ProductSliderStrip';
import { PriceTierCollections } from './components/homepage/PriceTierCollections';
import { FreeStudyMaterialsSection } from './components/homepage/FreeStudyMaterialsSection';
import { BrowseByCategorySection } from './components/homepage/BrowseByCategorySection';
import { SmartToolsSection } from './components/tools/SmartToolsSection';
import { getEnabledSmartTools } from './utils/siteFeatures';
import type { ManagerTab } from './components/OwnerManagerPanel';

import { StudyLibrary } from './components/StudyLibrary';
import { HomeShortcuts } from './components/homepage/HomeShortcuts';

import { resolveBookPreviewUrl, resolveEffectivePaymentOptions } from './utils/storePurchaseControls';

import {LazyBoundary} from './components/LazyBoundary';
import {DailyQuiz} from './components/DailyQuiz';
import {examPageFor,examPageByNav,EXAM_PAGES,examPageHref} from './data/examPages';
import type {CustomerHubTab} from './components/OrdersModal';
import type {PaymentRedirectInfo} from './components/PaymentSuccessModal';
const BookModal = lazy(() => import('./components/BookModal').then(m=>({default:m.BookModal})));
const PdfPreviewModal = lazy(() => import('./components/PdfPreviewModal').then(m=>({default:m.PdfPreviewModal})));
const CartDrawer = lazy(() => import('./components/CartDrawer').then(m=>({default:m.CartDrawer})));
const WishlistModal = lazy(() => import('./components/WishlistModal').then(m=>({default:m.WishlistModal})));
const CheckoutModal = lazy(() => import('./components/CheckoutModal').then(m=>({default:m.CheckoutModal})));
const PaymentSuccessModal = lazy(() => import('./components/PaymentSuccessModal').then(m=>({default:m.PaymentSuccessModal})));
const OrdersModal = lazy(() => import('./components/OrdersModal').then(m=>({default:m.OrdersModal})));
const OwnerManagerPanel = lazy(() =>
  import('./components/OwnerManagerPanel').then((mod) => ({ default: mod.OwnerManagerPanel }))
);

export default function App() {
  const tr = useTranslate();
  const {
    user,
    userProfile,
    isAdmin,
    isBootstrappedAdmin,
    isAppCheckEnabled,
    isCatalogSeeded,
    books: inventory,
    bookAssets,
    adminMembers,
    paymentSettings,
    orders: allOrders,
    paymentEvents,
    paymentTransactions,
    downloadLogs,
    customers,
    allReviews,
    priceAlerts,
    cspEnquiries,
    subscribers,
    userSubscribedEmail,
    wishlistIds,
    cartIds,
    recentlyViewedBooks: recentHistory,
    reviewStatsByBookId,
    recordBookView,
    clearRecentlyViewed,
    priceAlertBookIds,
    promoCodes,
    homepageBanners,
    homepageBannersRulesPending,
    saveHomepageBanner,
    deleteHomepageBanner,
    reorderHomepageBanners,
    authReady,
    catalogLoading,
    signIn,
    logout,
    updateUserProfile,
    toggleWishlist,
    removeWishlistItems,
    addToCart,
    addManyToCart,
    removeFromCart,
    clearCart,
    togglePriceAlert,
    togglePriceAlertStatus,
    deletePriceAlert,
    validatePromoCode,
    savePromoCode,
    deletePromoCode,
    seedDefaultPromoCodes,
    saveBook,
    toggleBookPublished,
    saveBookAsset,
    deleteBook,
    seedDefaultBooks,
    migrateLegacyBookAssets,
    incrementBookDownloadCount,
    requestProtectedDownloadUrl,
    requestFreeBookDownload,
    savePaymentSettings,
    createOrder,
    updateOrderFulfillment,
    cancelOwnOrder,
    grantAdminAccess,
    revokeAdminAccess,
    subscribeNewsletter,
    unsubscribeNewsletter,
    removeSubscriber,
    activeBookReviews,
    activeBookReviewsLoading,
    setActiveReviewBookId,
    submitReview,
    moderateReview,
    deleteReview,
    submitCspEnquiry,
    siteFeatures,
    saveSiteFeatures,
    updateCspEnquiry,
    deleteCspEnquiry,
    refreshAdminOverview,
  } = useFirebase();

  const books = useMemo(() => inventory.filter(readyListing).sort((a, b) =>
    Number(hasVerifiedBookDeliverySource(b)) - Number(hasVerifiedBookDeliverySource(a))), [inventory]);
  const availableBooks = useMemo(() => books.filter(hasVerifiedBookDeliverySource), [books]);
  const orders = useMemo(() => allOrders.filter(order => user?.uid && order.userId === user.uid), [allOrders, user]);
  const recentlyViewedBooks = useMemo(() => {
    const byId = new Map(books.map(book => [book.id, book]));
    return recentHistory.map(book => byId.get(book.id)).filter((b): b is BookItem => Boolean(b));
  }, [recentHistory, books]);
  const isOnline = useOnlineStatus();

  const [newsletterEmail, setNewsletterEmail] = useState<string>('');
  const [editingAlerts, setEditingAlerts] = useState(false);
  const [newsletterBusy, setNewsletterBusy] = useState<boolean>(false);
  const [newsletterStatus, setNewsletterStatus] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);
  const [quickBuyEnabled, setQuickBuyEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('bikram_pdf_quick_buy_v2') === 'true';
    } catch {
      return false;
    }
  });
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('bikram_pdf_theme_v2');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      document.documentElement.classList.toggle('dark', isDarkMode);
      window.localStorage.setItem('bikram_pdf_theme_v2', isDarkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage access errors in restricted frames
    }
  }, [isDarkMode]);

  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [activeNavCategoryId, setActiveNavCategoryId] = useState<string>('for-you');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [pricePreset, setPricePreset] = useState<PriceRangePreset>('all');
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');
  const [minRating, setMinRating] = useState<RatingThreshold>('all');
  const [onlyWithSample, setOnlyWithSample] = useState<boolean>(false);
  const [filtersExpanded, setFiltersExpanded] = useState<boolean>(false);

  const [isManagerOpen, setIsManagerOpen] = useState<boolean>(false);
  const [managerTab, setManagerTab] = useState<ManagerTab>('overview');
  const [editingBook, setEditingBook] = useState<BookItem | null>(null);
  const [previewBookId, setPreviewBookId] = useState<string | null>(null);
  const [pdfPreviewModalBook, setPdfPreviewModalBook] = useState<BookItem | null>(null);
  const [downloadingFreeBookId, setDownloadingFreeBookId] = useState<string | null>(null);
  const [checkoutItems, setCheckoutItems] = useState<BookItem[] | null>(null);
  const [checkoutFromCart, setCheckoutFromCart] = useState<boolean>(false);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState<boolean>(false);
  const [isOrdersOpen, setIsOrdersOpen] = useState<boolean>(false);
  const [ordersModalInitialTab, setOrdersModalInitialTab] = useState<CustomerHubTab>('orders');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [paymentRedirectInfo, setPaymentRedirectInfo] = useState<PaymentRedirectInfo | null>(null);
  const [redirectOrderSaved, setRedirectOrderSaved] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [enquiryServiceId, setEnquiryServiceId] = useState<string | null>(null);
  const [enquiryName, setEnquiryName] = useState<string>('');
  const [enquiryPhone, setEnquiryPhone] = useState<string>('');
  const [enquiryNotes, setEnquiryNotes] = useState<string>('');
  const [enquiryBusy, setEnquiryBusy] = useState<boolean>(false);
  const [enquirySubmittedId, setEnquirySubmittedId] = useState<string | null>(null);
  const syncingRedirectOrderIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isAdmin && isManagerOpen) {
      setIsManagerOpen(false);
      setEditingBook(null);
    }
  }, [isAdmin, isManagerOpen]);

  useEffect(() => {
    setActiveReviewBookId(previewBookId);
  }, [previewBookId, setActiveReviewBookId]);

  useEffect(() => {
    if (user?.email && !newsletterEmail) {
      setNewsletterEmail(user.email);
    }
  }, [user, newsletterEmail]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
  };

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const handleOpenEnquiryModal = (serviceId: string) => {
    setEnquiryServiceId(serviceId);
    setEnquirySubmittedId(null);
    setEnquiryName((prev) => prev || userProfile?.displayName || user?.displayName || '');
    setEnquiryPhone((prev) => prev || userProfile?.phone || '');
  };

  useEffect(() => {
    if (!enquiryServiceId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEnquiryServiceId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enquiryServiceId]);

  const handleCspEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryServiceId || enquiryBusy) return;
    const service = STORE_SERVICES.find((s) => s.id === enquiryServiceId) || STORE_SERVICES[0];
    const cleanName = enquiryName.trim();
    const cleanPhone = enquiryPhone.trim();
    const cleanNotes = enquiryNotes.trim();

    if (cleanName.length < 2) {
      showToast('Please enter your name.');
      return;
    }
    if (cleanPhone.replace(/\D/g, '').length < 10) {
      showToast('Please enter a valid 10-digit phone or WhatsApp number.');
      return;
    }
    if (cleanNotes.length < BLUEPRINT_LIMITS.cspEnquiry.notesMin) {
      showToast('Please describe what CSP or printing service you need.');
      return;
    }

    setEnquiryBusy(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await handleSignIn();
      }
      const created = await submitCspEnquiry(
        {
          serviceId: service.id,
          serviceTitle: service.title,
          customerName: cleanName,
          customerPhone: cleanPhone,
          notes: cleanNotes,
        },
        activeUser
      );
      setEnquirySubmittedId(created.enquiryId);
      setEnquiryNotes('');
      showToast(`Service enquiry ${created.enquiryId} submitted!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed')) {
        showToast('Could not submit service enquiry. Please try again.');
      }
    } finally {
      setEnquiryBusy(false);
    }
  };

  // Handle payment gateway redirect (?payment=success|pending|failed) without trusting URL strings for PDF unlocks
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const paymentParam = (params.get('payment') || '').toLowerCase();
    const statusParam = (params.get('status') || '').toLowerCase();
    const paymentStatusParam = (params.get('payment_status') || '').toLowerCase();
    const payuStatusParam = (params.get('payu_status') || '').toLowerCase();
    const mihpayid = params.get('mihpayid') || params.get('payment_id') || params.get('payu_id') || '';
    const txnidParam = params.get('txnid') || '';
    const reasonParam = params.get('reason') || params.get('error_Message') || '';

    const combinedStatus = paymentParam || statusParam || paymentStatusParam || payuStatusParam;
    const isExplicitFailed =
      combinedStatus === 'failed' ||
      combinedStatus === 'failure' ||
      combinedStatus === 'cancelled' ||
      combinedStatus === 'usercancelled' ||
      combinedStatus === 'dropped' ||
      combinedStatus === 'bounced';
    const isExplicitPending =
      combinedStatus === 'pending' ||
      combinedStatus === 'in progress' ||
      combinedStatus === 'initiated';
    const isExplicitSuccess =
      paymentParam === 'success' ||
      statusParam === 'success' ||
      paymentStatusParam === 'success' ||
      payuStatusParam === 'success';
    const isGatewayIdRedirect = Boolean(mihpayid);

    if (!isExplicitFailed && !isExplicitPending && !isExplicitSuccess && !isGatewayIdRedirect) {
      return;
    }
    if (catalogLoading && isOnline) return;

    const redirectState: PaymentRedirectInfo['redirectState'] = isExplicitFailed
      ? 'failed'
      : isExplicitPending
      ? 'pending'
      : 'success';

    let session: PendingPaymentRedirectSession | null = null;
    try {
      const raw = window.localStorage.getItem(PENDING_PAYU_STORAGE_KEY);
      if (raw) {
        session = JSON.parse(raw) as PendingPaymentRedirectSession;
        window.localStorage.removeItem(PENDING_PAYU_STORAGE_KEY);
      }
    } catch {
      session = null;
    }

    const urlBookId = params.get('bookId') || '';
    const urlOrderId = params.get('orderId') || '';
    const urlAmount = Number(params.get('amount') || 0);

    let resolvedItems = (session?.items || []).map((item) => {
      const latestBook = books.find((b) => b.id === item.id);
      return {
        id: item.id,
        title: latestBook?.title || item.title,
        price: latestBook?.price ?? item.price,
        pages: latestBook?.pages || item.pages,
      };
    });

    if (resolvedItems.length === 0 && urlBookId) {
      const matched = books.find((b) => b.id === urlBookId);
      if (matched) {
        resolvedItems = [
          {
            id: matched.id,
            title: matched.title,
            price: matched.price,
            pages: matched.pages,
          },
        ];
      }
    }

    const resolvedOrderId =
      (urlOrderId && BLUEPRINT_LIMITS.order.orderIdPattern.test(urlOrderId) ? urlOrderId : '') ||
      session?.orderId ||
      generateUniqueOrderId();

    const resolvedAmount =
      session?.totalAmount ||
      (urlAmount > 0 ? urlAmount : resolvedItems.reduce((s, i) => s + i.price, 0));

    setRedirectOrderSaved(false);
    setPaymentRedirectInfo({
      redirectState,
      rawStatus: combinedStatus,
      reason: reasonParam,
      txnid: mihpayid || txnidParam || '',
      orderId: resolvedOrderId,
      amountPaid: resolvedAmount,
      discountCode: session?.discountCode || '',
      discountAmount: session?.discountAmount || 0,
      session,
      items: resolvedItems,
    });

    try {
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch {
      // Ignore history replaceState restriction
    }
  }, [books, catalogLoading, isOnline]);

  // Handle shareable custom-amount payment links (?customAmount=149&note=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const rawAmount = params.get('customAmount') || params.get('payAmount') || '';
    const numericAmount = Math.round(Number(rawAmount));
    if (!rawAmount || Number.isNaN(numericAmount) || numericAmount < 1 || numericAmount > 500000) {
      return;
    }

    const note = (params.get('note') || 'Custom Digital Order')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.book.titleMax);

    const customItem: BookItem = {
      id: `custom-${numericAmount}`,
      title: note || `Custom Payment (₹${numericAmount})`,
      category: 'Online Services',
      price: numericAmount,
      mrp: numericAmount,
      rating: 5,
      pages: 1,
      theme: 'cover-indigo',
      payuUrl: '',
      description: 'Custom payment link generated from Bikram Purkait Digital Store.',
      isPublished: true,
    };

    setCheckoutFromCart(false);
    setCheckoutItems([customItem]);

    try {
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch {
      // Ignore history replaceState restriction
    }
  }, []);

  const categories = useMemo(() => {
    return ['All', ...Array.from(new Set(books.map((b) => b.category)))];
  }, [books]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: books.length };
    for (const book of books) {
      counts[book.category] = (counts[book.category] || 0) + 1;
    }
    return counts;
  }, [books]);

  const parsedMinPrice = minPriceInput.trim() === '' ? null : Number(minPriceInput);
  const parsedMaxPrice = maxPriceInput.trim() === '' ? null : Number(maxPriceInput);

  const filteredBooks = useMemo(() => {
    return filterAndSortBooks(
      books,
      {
        activeCategory,
        navCategoryId: activeNavCategoryId,
        searchQuery,
        sortBy,
        pricePreset,
        minPrice: parsedMinPrice,
        maxPrice: parsedMaxPrice,
        minRating,
        onlyWithSample,
      },
      reviewStatsByBookId
    );
  }, [
    books,
    activeCategory,
    activeNavCategoryId,
    searchQuery,
    sortBy,
    pricePreset,
    parsedMinPrice,
    parsedMaxPrice,
    minRating,
    onlyWithSample,
    reviewStatsByBookId,
  ]);

  // The catalogue above the section changes height as Firestore and images load.
  useEffect(() => {
    if (window.location.hash !== '#offers') return;
    const section = document.getElementById('offers');
    const main = section?.closest('main');
    if (!section || !main) return;
    const align = () => {
      if (window.location.hash === '#offers') section.scrollIntoView({behavior:'instant',block:'start'});
    };
    const observer = new ResizeObserver(align);
    const events = ['wheel','touchstart','pointerdown','keydown','hashchange'];
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      events.forEach(event => window.removeEventListener(event,stop));
    };
    const timer = window.setTimeout(stop,15000);
    events.forEach(event => window.addEventListener(event,stop,{passive:true}));
    observer.observe(main);
    align();
    return stop;
  }, []);

  const [promoTime,setPromoTime] = useState(Date.now);
  useEffect(()=>{
    const timer = window.setInterval(()=>setPromoTime(Date.now()),30000);
    return ()=>window.clearInterval(timer);
  },[]);
  const enabledSmartTools = getEnabledSmartTools(siteFeatures);
  const primaryBanners = useMemo(() => {
    const activeFromDb = filterActiveScheduledBanners(homepageBanners.filter(item => !isReferral(item)),promoTime);

    const prices = [...new Set(getPaidBooks(availableBooks).map(book => book.price))].sort((a, b) => a - b);
    const defaults = DEFAULT_HOMEPAGE_BANNERS.map(banner => {
      if (banner.bannerId === 'default-study-more' && prices.length) {
        return { ...banner, subtitle: `Paid PDFs from ₹${prices[0]}` };
      }
      if (banner.bannerId === 'default-value-offers' && prices.length) {
        return { ...banner, subtitle: prices.slice(0, 4).map(price => `₹${price}`).join(' · ') };
      }
      return banner;
    });
    return storeHighlights(activeFromDb.length ? activeFromDb : defaults, homepageBanners, availableBooks,
      promoTime, siteFeatures.cspServices, enabledSmartTools.length > 0);
  }, [homepageBanners, availableBooks,promoTime,siteFeatures.cspServices,enabledSmartTools.length]);

  const [shelf, setShelf] = useState('picks');
  const [bookLimit, setBookLimit] = useState(6);
  useEffect(() => setBookLimit(6), [activeCategory,activeNavCategoryId,searchQuery,sortBy,pricePreset,parsedMinPrice,parsedMaxPrice,minRating,onlyWithSample]);
  const navCategoryCounts = useMemo(() => countBooksForNavCategories(books), [books]);
  const freeBooks = useMemo(() => getFreeBooks(books), [books]);
  const priceTierCollections = useMemo(() => getPriceTierCollections(availableBooks).filter(tier => tier.books.length > 0), [availableBooks]);
  const popularBooks = useMemo(
    () => getPopularBooks(books, allOrders, reviewStatsByBookId, 8),
    [books, allOrders, reviewStatsByBookId]
  );
  const examPrepBooks = useMemo(() => getExamPrepBooks(books, 8), [books]);
  const recentlyAddedBooks = useMemo(() => getRecentlyAddedBooks(books, 8), [books]);
  const bestValueBooks = useMemo(() => getBestValueBooks(books, 8), [books]);
  const shelfOptions: [string,string,number][] = [
    ['picks','For You',books.length], ['popular','Popular Books',popularBooks.length],
    ['exam','Competitive Exam Preparation',examPrepBooks.length], ['new','Recently Added PDFs',recentlyAddedBooks.length],
    ['value','Best Value Collections',bestValueBooks.length]
  ];
  const shelves = shelfOptions.filter(([, ,count]) => count > 0);
  const activeShelf = shelves.some(([id])=>id===shelf) ? shelf : 'picks';
  const browseCategoryCards = useMemo(() => getBrowseCategoryCards(books).filter(card => card.bookCount > 0), [books]);
  const activeHomepageBanners = sectionHighlights(primaryBanners,{
    tools:enabledSmartTools, shelves,
    free:siteFeatures.freeStudyMaterials && freeBooks.some(b=>b.isPublished!==false && b.accessType==='free'),
    prices:siteFeatures.priceTiers && priceTierCollections.length>0,
    categories:siteFeatures.browseCategories && browseCategoryCards.length>0,
    recent:recentlyViewedBooks.length>0
  });

  const activeNavCategoryMeta = useMemo(
    () => HOMEPAGE_NAV_CATEGORIES.find((c) => c.id === activeNavCategoryId) || null,
    [activeNavCategoryId]
  );

  const activeAdvancedFilterCount = useMemo(() => {
    let count = 0;
    if (pricePreset !== 'all') count += 1;
    if (minRating !== 'all') count += 1;
    if (onlyWithSample) count += 1;
    if (activeNavCategoryId !== 'for-you' && activeNavCategoryId !== 'all-books') count += 1;
    return count;
  }, [pricePreset, minRating, onlyWithSample, activeNavCategoryId]);

  const scrollToElement = (elementId: string) => {
    window.setTimeout(() => {
      document.getElementById(elementId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const resetCatalogFilters = () => {
    setActiveCategory('All');
    setActiveNavCategoryId('all-books');
    setSearchQuery('');
    setPricePreset('all');
    setMinPriceInput('');
    setMaxPriceInput('');
    setMinRating('all');
    setOnlyWithSample(false);
  };

  const handleSelectNavCategory = (navId: string) => {
    resetCatalogFilters();
    setActiveNavCategoryId(navId);
    setActiveCategory('All');
    if (navId === 'for-you') {
      setPricePreset('all');
      setShelf('picks');
      scrollToElement('bookShelves');
      return;
    }
    if (navId === 'free-pdfs') {
      setPricePreset('all');
      scrollToElement(siteFeatures.freeStudyMaterials ? 'freeStudyMaterialsSection' : 'catalogSection');
      return;
    }
    if (navId === 'all-books') {
      setPricePreset('all');
      scrollToElement('catalogSection');
      return;
    }
    setPricePreset('all');
    scrollToElement('catalogSection');
  };

  const handleSelectPriceTierFilter = (preset: PriceRangePreset) => {
    setActiveCategory('All');
    setActiveNavCategoryId('all-books');
    setPricePreset(preset);
    setFiltersExpanded(true);
    scrollToElement('catalogSection');
  };

  const handleSelectCategoryCard = (card: BrowseCategoryCardItem) => {
    setPricePreset('all');
    if (card.filterType === 'canonical') {
      setActiveCategory(card.filterValue);
      setActiveNavCategoryId('all-books');
    } else {
      setActiveCategory('All');
      setActiveNavCategoryId(card.filterValue);
    }
    scrollToElement('catalogSection');
  };

  const handleActivateBannerDestination = (destination: string) => {
    const clean = (destination || '').trim();
    if (!clean) {
      scrollToElement('catalogSection');
      return;
    }
    if (clean==='#daily-quiz'){scrollToElement('daily-quiz');return}
    if (clean.startsWith('page:')) {
      const key=clean.slice(5);
      if (Object.hasOwn(studioPages,key)) window.location.assign(import.meta.env.BASE_URL+studioPages[key as keyof typeof studioPages]);
      return;
    }
    if (clean.startsWith('shelf:')) {
      const id=clean.slice(6);
      if(shelves.some(([key])=>key===id)) {
        setShelf(id);
        scrollToElement('bookShelves');
      }
      return;
    }
    if (clean.startsWith('#studio-tool-') || clean==='#study-library' || clean==='#study-exams') {
      const button=document.getElementById(clean.slice(1));
      if(button instanceof HTMLButtonElement){
        if(button.getAttribute('aria-expanded')!=='true') button.click();
        button.focus({preventScroll:true});
        scrollToElement(clean.startsWith('#studio-tool-')?'smartToolsSection':'study-library');
      }
      return;
    }
    if (clean.startsWith('book:')) {
      const id = clean.slice(5);
      if (availableBooks.some(book=>book.id===id && book.isPublished===true)) handleOpenBookPreview(id);
      return;
    }
    if (clean === '#printDesk') {
      const desk = document.getElementById('printDesk');
      if (desk instanceof HTMLDetailsElement) {
        desk.open = true;
        desk.querySelector('summary')?.focus({preventScroll:true});
        scrollToElement('printDesk');
      }
      return;
    }
    if (clean.startsWith('#service-')) {
      const card = document.getElementById(clean.slice(1));
      card?.focus({preventScroll:true});
      card?.scrollIntoView({block:'center'});
      return;
    }
    if (clean.startsWith('tier:')) {
      const tierVal = clean.slice(5);
      if (tierVal === '9') {
        handleSelectPriceTierFilter('under-9');
      } else if (tierVal === '29') {
        handleSelectPriceTierFilter('under-29');
      } else if (tierVal === '49') {
        handleSelectPriceTierFilter('under-49');
      } else {
        scrollToElement('priceTiersSection');
      }
      return;
    }
    if (clean.startsWith('nav:')) {
      handleSelectNavCategory(clean.slice(4));
      return;
    }
    if (clean.startsWith('category:')) {
      const targetCat = clean.slice(9).trim();
      setActiveCategory(targetCat || 'All');
      setActiveNavCategoryId('all-books');
      setPricePreset('all');
      scrollToElement('catalogSection');
      return;
    }
    if (clean.startsWith('#')) {
      const targetId = clean.slice(1);
      if (targetId === 'catalogSection') {
        resetCatalogFilters();
      }
      scrollToElement(targetId);
      return;
    }
    if (/^https:\/\//i.test(clean)) {
      window.location.href = clean;
    }
  };

  const allKnownBooks = useMemo(() => {
    const byId = new Map<string, BookItem>();
    for (const book of recentlyViewedBooks) {
      byId.set(book.id, book);
    }
    for (const book of books) {
      byId.set(book.id, book);
    }
    return byId;
  }, [books, recentlyViewedBooks]);

  const ownedBookIds = useMemo(() => ownedIds(orders), [orders]);
  const openLibrary = () => {
    setPreviewBookId(null);
    setIsCartOpen(false);
    setOrdersModalInitialTab('downloads');
    setIsOrdersOpen(true);
  };

  const activePriceAlertMap = useMemo(() => {
    const map = new Map<string, PriceAlertRecord>();
    for (const alert of priceAlerts) {
      if (alert.isActive) {
        map.set(alert.bookId, alert);
      }
    }
    return map;
  }, [priceAlerts]);

  const activePriceDrops = useMemo(
    () => computeActivePriceDrops(priceAlerts, books),
    [priceAlerts, books]
  );

  const personalizedRecommendations = useMemo(
    () =>
      computePersonalizedRecommendations({
        catalogBooks: books,
        orders,
        wishlistIds,
        recentlyViewedBooks,
        priceAlerts,
        preferredCategories: userProfile?.preferredCategories,
        reviewStatsByBookId,
        maxResults: 6,
      }),
    [
      books,
      orders,
      wishlistIds,
      recentlyViewedBooks,
      priceAlerts,
      userProfile?.preferredCategories,
      reviewStatsByBookId,
    ]
  );

  const cartItems = useMemo(() => {
    return cartIds.filter(id => !ownedBookIds.has(id))
      .map((id) => allKnownBooks.get(id))
      .filter((b): b is BookItem => Boolean(b));
  }, [cartIds, allKnownBooks, ownedBookIds]);

  const wishlistItems = useMemo(() => {
    return Array.from(wishlistIds)
      .map((id) => allKnownBooks.get(id))
      .filter((b): b is BookItem => Boolean(b));
  }, [allKnownBooks, wishlistIds]);

  const previewBook = useMemo(() => {
    if (!previewBookId) return null;
    return allKnownBooks.get(previewBookId) ?? null;
  }, [allKnownBooks, previewBookId]);

  const relatedPreviewBooks = useMemo(
    () => computeRelatedBooks(previewBook, books, 3),
    [previewBook, books]
  );

  const openPdfPreview = (book: BookItem) => {
    if (resolveBookPreviewUrl(book)) setPdfPreviewModalBook(book);
  };

  const handleOpenBookPreview = (id: string) => {
    setPreviewBookId(id);
    const target = allKnownBooks.get(id);
    if (target) {
      recordBookView(target);
    }
  };

  useEffect(()=>{
    if(!previewBookId&&!isCartOpen&&!isWishlistOpen)return;
    const escape=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||e.defaultPrevented||pdfPreviewModalBook||checkoutItems?.length||isOrdersOpen||paymentRedirectInfo)return;
      if(previewBookId)setPreviewBookId(null);
      else if(isCartOpen)setIsCartOpen(false);
      else setIsWishlistOpen(false);
    };
    window.addEventListener('keydown',escape);
    return ()=>window.removeEventListener('keydown',escape);
  },[previewBookId,isCartOpen,isWishlistOpen,pdfPreviewModalBook,checkoutItems,isOrdersOpen,paymentRedirectInfo]);

  const printVisit = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('service') === 'print';
  const sharedItemHandled = useRef(false);
  useEffect(() => {
    if (sharedItemHandled.current || catalogLoading) return;
    const params = new URLSearchParams(window.location.search);
    const exam=examPageFor(params.get('exam'));
    if(exam){
      sharedItemHandled.current=true;
      handleSelectNavCategory(exam.navId);
      return;
    }
    const bookId = params.get('book');
    if (bookId && books.some(b => b.id === bookId && b.isPublished !== false)) {
      sharedItemHandled.current = true;
      setPreviewBookId(bookId);
      return;
    }
    const service = [...STORE_SERVICES, ...loanServices].find(s => s.id === params.get('service'));
    const target = service ? document.getElementById('service-' + service.id)
      : enabledSmartTools.some(id => id === params.get('tool')) ? document.getElementById('smartToolsSection') : null;
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      sharedItemHandled.current = true;
      target.scrollIntoView({block:service ? 'center' : 'start'});
      target.focus({preventScroll:true});
    });
    return () => cancelAnimationFrame(frame);
  }, [books, catalogLoading, enabledSmartTools, siteFeatures.cspServices]);

  const hasStorePaymentFallback = Boolean(
    paymentSettings.upiId.trim() || paymentSettings.defaultPayuUrl.trim()
  );

  const handleSignIn = async () => {
    try {
      const signedInUser = await signIn();
      showToast(`Signed in as ${signedInUser.displayName || signedInUser.email}`);
      return signedInUser;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed')) {
        showToast('Sign-in failed. Please try again.');
      }
      throw err;
    }
  };

  const handleSignOut = async () => {
    await logout();
    setIsManagerOpen(false);
    setEditingBook(null);
    showToast('Signed out.');
  };

  const handleAddToCart = async (id: string) => {
    if (ownedBookIds.has(id)) return openLibrary();
    const targetBook = books.find((b) => b.id === id);
    if (!targetBook) return showToast('This edition is no longer listed.');
    const eff = resolveEffectivePaymentOptions(targetBook, paymentSettings);
    if (!eff.buyNowEnabled) return showToast(eff.buyNowBlockedReason || 'Online Buy Now is currently disabled for this edition.');
    if (quickBuyEnabled) return handleBuySingleBook(targetBook);
    try {
      const added = await addToCart(id);
      showToast(added ? 'Added to PDF Cart.' : 'Already in PDF Cart.');
    } catch {
      showToast('Could not update cart.');
    }
  };

  const handleToggleQuickBuy = () => {
    setQuickBuyEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('bikram_pdf_quick_buy_v2', String(next));
      } catch {
        // Ignore storage write errors
      }
      showToast(
        next
          ? 'Quick Buy ON: Single items bypass the cart straight to checkout.'
          : 'Quick Buy OFF: Standard cart mode enabled.'
      );
      return next;
    });
  };

  const handleToggleWish = async (id: string) => {
    try {
      const added = await toggleWishlist(id);
      showToast(added ? 'Saved to wishlist.' : 'Removed from wishlist.');
    } catch {
      showToast('Could not update wishlist.');
    }
  };

  const handleTogglePriceAlert = async (book: BookItem) => {
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await handleSignIn();
      }
      const saved = await togglePriceAlert(book, activeUser);
      showToast(
        saved
          ? `Price drop alert saved for ${book.title}.`
          : 'Price drop alert removed.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed')) {
        showToast('Could not save price drop alert.');
      }
    }
  };

  const handleMoveWishlistToCart = async (book: BookItem) => {
    try {
      const added = await addToCart(book.id);
      await removeWishlistItems([book.id]);
      showToast(added ? 'Moved to PDF Cart.' : 'Already in cart — removed from wishlist.');
    } catch {
      showToast('Could not update cart or wishlist.');
    }
  };

  const handleMoveAllWishlistToCart = async () => {
    if (wishlistItems.length === 0) return;
    const idsToMove = wishlistItems.map((b) => b.id);
    try {
      await addManyToCart(idsToMove);
      await removeWishlistItems(idsToMove);
      setIsWishlistOpen(false);
      setIsCartOpen(true);
      showToast(`Moved ${idsToMove.length} ${idsToMove.length === 1 ? 'book' : 'books'} to PDF Cart.`);
    } catch {
      showToast('Could not move wishlist items.');
    }
  };

  const handleSaveBook = async (entry: BookItem, isEdit: boolean, asset?: BookAssetRecord) => {
    await saveBook(entry, isEdit, asset);
    if (isEdit) {
      setEditingBook(null);
      showToast('Book updated in cloud.');
    } else {
      showToast(entry.isPublished ? 'New PDF book published.' : 'Book draft saved.');
    }
  };

  const handleDeleteBook = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteBook(id);
      await removeFromCart(id);
      if (editingBook?.id === id) {
        setEditingBook(null);
      }
      showToast('Book removed from catalog.');
    } catch {
      showToast('Could not remove book. Please verify admin permissions.');
    }
  };

  const handleOpenOwnerPayments = () => {
    if (!isAdmin) return;
    setManagerTab('settings');
    setIsManagerOpen(true);
    window.setTimeout(() => {
      document.getElementById('ownerPanel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleDownloadFreePdf = async (book: BookItem) => {
    if (downloadingFreeBookId === book.id) return;
    setDownloadingFreeBookId(book.id);
    try {
      const result = await requestFreeBookDownload(book);
      if (!result.downloadUrl) {
        throw new Error('Free PDF file is not available yet.');
      }
      const link = document.createElement('a');
      link.href = result.downloadUrl;
      link.download = result.fileName || `${book.id}.pdf`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Opening download for ${book.title}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not download this Free PDF right now.';
      showToast(msg);
    } finally {
      setDownloadingFreeBookId((prev) => (prev === book.id ? null : prev));
    }
  };

  const handleBuySingleBook = (book: BookItem) => {
    if (ownedBookIds.has(book.id)) return openLibrary();
    const eff = resolveEffectivePaymentOptions(book, paymentSettings);
    if (eff.isFreePdf) {
      void handleDownloadFreePdf(book);
      return;
    }
    if (!eff.buyNowEnabled) {
      showToast(eff.buyNowBlockedReason || 'Online Buy Now checkout is currently paused.');
      return;
    }
    setCheckoutFromCart(false);
    setCheckoutItems([book]);
  };

  const handleCheckoutCart = () => {
    if (cartItems.length === 0) return;
    if (paymentSettings.buyNowEnabled === false) {
      showToast('Online Buy Now checkout is currently paused by the store administrator.');
      return;
    }
    const eligibleItems = cartItems.filter(
      (b) => resolveEffectivePaymentOptions(b, paymentSettings).buyNowEnabled
    );
    if (eligibleItems.length === 0) {
      showToast('None of the items in your cart currently have online Buy Now enabled.');
      return;
    }
    setIsCartOpen(false);
    setCheckoutFromCart(true);
    setCheckoutItems(eligibleItems);
  };

  const handleOrderConfirmed = async (
    order: OrderRecord & { checkoutMode?: 'hosted_payu' | 'standard' }
  ): Promise<OrderRecord> => {
    const savedOrder = await createOrder(order);
    if (checkoutFromCart) {
      await clearCart();
    }
    return savedOrder;
  };

  const handleSyncRedirectOrder = async () => {
    if (!paymentRedirectInfo || redirectOrderSaved) return;
    if (syncingRedirectOrderIdRef.current === paymentRedirectInfo.orderId) return;
    if (paymentRedirectInfo.items.length === 0) {
      showToast('No items found to sync for this order.');
      return;
    }

    syncingRedirectOrderIdRef.current = paymentRedirectInfo.orderId;
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await handleSignIn();
      }
      if (!activeUser.emailVerified) {
        showToast('Please use a verified Google account.');
        return;
      }

      const session = paymentRedirectInfo.session;
      const order: OrderRecord = {
        orderId: paymentRedirectInfo.orderId,
        userId: activeUser.uid,
        createdAt: new Date().toISOString(),
        customerName:
          session?.customerName?.trim() ||
          activeUser.displayName?.trim() ||
          'Customer',
        customerPhone:
          session?.customerPhone?.trim() || STORE_INFO.whatsappNumber.slice(-10),
        customerEmail: activeUser.email || '',
        paymentMethod: 'PayU',
        utrReference: (paymentRedirectInfo.txnid || 'PayU Redirect').slice(
          0,
          BLUEPRINT_LIMITS.order.utrMax
        ),
        items: paymentRedirectInfo.items.map((i) => ({
          id: i.id,
          title: i.title,
          price: i.price,
          pages: i.pages,
        })),
        subtotalAmount:
          session?.subtotalAmount ||
          paymentRedirectInfo.items.reduce((s, i) => s + i.price, 0),
        discountCode: paymentRedirectInfo.discountCode || '',
        discountAmount: paymentRedirectInfo.discountAmount || 0,
        totalAmount: Math.max(1, paymentRedirectInfo.amountPaid || 1),
        status: 'pending_verification',
        pdfDeliveryLink: '',
        adminNote: '',
      };

      await createOrder(order);
      setRedirectOrderSaved(true);
      showToast(`Order ${order.orderId} saved to your account!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed')) {
        showToast('Could not save order to account.');
      }
    } finally {
      syncingRedirectOrderIdRef.current = null;
    }
  };

  // Auto-sync redirected PayU order if customer is already signed in (for non-failed external payu.in link redirects)
  useEffect(() => {
    if (
      authReady &&
      user?.emailVerified &&
      paymentRedirectInfo &&
      paymentRedirectInfo.redirectState !== 'failed' &&
      !redirectOrderSaved &&
      paymentRedirectInfo.items.length > 0 &&
      !orders.some((o) => o.orderId === paymentRedirectInfo.orderId)
    ) {
      handleSyncRedirectOrder().catch(() => {});
    }
  }, [authReady, user, paymentRedirectInfo, redirectOrderSaved, orders]);

  const matchedRedirectOrder = useMemo(() => {
    if (!paymentRedirectInfo) return null;
    return orders.find((o) => o.orderId === paymentRedirectInfo.orderId) || null;
  }, [orders, paymentRedirectInfo]);

  const copyrightRequest = encodeURIComponent(
    'Copyright request\nTitle: \nPage link: \nMy connection to the work: \nRequested change: '
  );

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterBusy) return;

    const cleanEmail = newsletterEmail.trim().toLowerCase();
    if (
      cleanEmail.length < BLUEPRINT_LIMITS.subscriber.emailMin ||
      cleanEmail.length > BLUEPRINT_LIMITS.subscriber.emailMax ||
      !BLUEPRINT_LIMITS.subscriber.emailPattern.test(cleanEmail)
    ) {
      setNewsletterStatus({
        type: 'error',
        text: 'Please enter a valid email address.',
      });
      return;
    }

    if (userSubscribedEmail === cleanEmail) {
      setNewsletterStatus({
        type: 'info',
        text: `${cleanEmail} is already subscribed for new PDF alerts.`,
      });
      showToast('Already subscribed.');
      return;
    }

    setNewsletterBusy(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await handleSignIn();
      }
      await subscribeNewsletter(cleanEmail, activeUser);
      setEditingAlerts(false);
      setNewsletterStatus({
        type: 'success',
        text: `Subscribed ${cleanEmail} — you will receive new PDF release alerts.`,
      });
      showToast('Subscribed to PDF release alerts.');
    } catch {
      setNewsletterStatus({
        type: 'error',
        text: 'Sign in with Google to verify and activate PDF release email alerts.',
      });
    } finally {
      setNewsletterBusy(false);
    }
  };

  return (
    <div id="top" className="text-slate-900 dark:text-slate-100 min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-slate-950 transition-colors">
      <Navbar
        showCspLink={siteFeatures.cspServices}
        showSmartToolsLink={enabledSmartTools.length > 0}
        categories={categories}
        categoryCounts={categoryCounts}
        activeCategory={activeCategory}
        onSelectCategory={(cat) => {
          setActiveCategory(cat);
          setActiveNavCategoryId('all-books');
        }}
        cartCount={cartItems.length}
        wishlistCount={wishlistItems.length}
        ordersCount={orders.length}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onOpenOrders={() => {
          setOrdersModalInitialTab('orders');
          setIsOrdersOpen(true);
        }}
        onOpenDownloads={() => {
          setOrdersModalInitialTab('downloads');
          setIsOrdersOpen(true);
        }}
        onOpenAlerts={() => {
          setOrdersModalInitialTab('alerts');
          setIsOrdersOpen(true);
        }}
        onOpenProfile={() => {
          setOrdersModalInitialTab('profile');
          setIsOrdersOpen(true);
        }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        isManagerOpen={isManagerOpen}
        onToggleManager={() => {
          setManagerTab('overview');
          if (!isManagerOpen) requestAnimationFrame(() => document.getElementById('admin-start')?.scrollIntoView());
          setIsManagerOpen((prev) => !prev);
        }}
        isMobileMenuOpen={isMobileMenuOpen}
        onSetMobileMenuOpen={setIsMobileMenuOpen}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        user={user}
        isAdmin={isAdmin}
        onSignIn={() => {
          handleSignIn().catch(() => {});
        }}
        onSignOut={handleSignOut}
      />

      <OfflineBanner
        recentlyViewedCount={recentlyViewedBooks.length}
        wishlistCount={wishlistItems.length}
        onOpenWishlist={() => setIsWishlistOpen(true)}
        onJumpToRecentlyViewed={() => {
          scrollToElement('recentlyViewedSection');
        }}
      />

      {/* Horizontal Category Navigation Bar Directly Below Existing Header */}
      <CategoryNavBar
        activeNavCategoryId={activeNavCategoryId}
        navCounts={navCategoryCounts}
        onSelectNavCategory={handleSelectNavCategory}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col gap-5 sm:gap-6">
        {printVisit && <PrintDesk expanded/>}
        {/* Dual Side-by-Side Desktop / Single Swipeable Mobile Promotional Banner Carousel */}
        {siteFeatures.promoBanners && (
          <PromoBannerCarousel
            banners={activeHomepageBanners}
            onActivateDestination={handleActivateBannerDestination}
          />
        )}

        <ReferralOffers posts={homepageBanners} />
        <HomeShortcuts free={siteFeatures.freeStudyMaterials} frames={enabledSmartTools.includes('image')} tools={enabledSmartTools.length>0} services={siteFeatures.cspServices} onBrowse={handleSelectNavCategory}
          search={searchQuery} onSearch={q=>{resetCatalogFilters();setSearchQuery(q)}}
          onOpenBook={handleOpenBookPreview} covers={freeBooks.slice(0,3)} onExam={handleSelectNavCategory}
          stats={books.length ? {books:books.length,free:freeBooks.length,categories:Object.entries(navCategoryCounts).filter(([id,n])=>n>0&&!['for-you','all-books','free-pdfs'].includes(id)).length}:undefined}/>
        <DailyQuiz/>
        {siteFeatures.cspServices && !printVisit && <PrintDesk/>}
        <StudyLibrary key={user?.uid || 'guest'} uid={user?.uid} books={books} orders={orders}
          saved={wishlistItems} recent={recentlyViewedBooks} free={freeBooks}
          onOpen={handleOpenBookPreview} onDownloads={openLibrary} onFree={handleDownloadFreePdf}
          onSignIn={()=>void handleSignIn().catch(()=>{})} onSave={handleToggleWish} busy={downloadingFreeBookId}/>
        {/* Live Search Quick Banner when typing in top header search */}
        {searchQuery.trim() && (
          <div className="order-first bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-indigo-950 dark:text-indigo-100">
              {tr("Showing")} <strong className="tabular-nums">{filteredBooks.length}</strong>{' '}
              {filteredBooks.length === 1 ? tr("result") : tr("results")} {tr("for")}{' '}
              <strong>&ldquo;{searchQuery.trim()}&rdquo;</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollToElement('catalogSection')}
                className="min-h-[30px] px-3 py-1 rounded-lg bg-[#1e1b4b] dark:bg-indigo-600 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{tr("Jump to Results")}</span>
                <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="min-h-[30px] px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-indigo-900 dark:text-indigo-200 font-semibold cursor-pointer"
              >
                {tr("Clear")}
              </button>
            </div>
          </div>
        )}

        {/* Owner Management Panel (Visible only to authenticated Admin, lazy-loaded) */}
        {isAdmin && isManagerOpen && <div id="admin-start" className="scroll-mt-40 -mb-5"/>}
        {isAdmin && isManagerOpen && (
          <Suspense
            fallback={
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 animate-pulse">
                <div className="h-5 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                  <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                  <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                  <div className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl" />
                </div>
              </div>
            }
          >
            <OwnerManagerPanel
              books={inventory}
              bookAssets={bookAssets}
              adminMembers={adminMembers}
              editingBook={editingBook}
              paymentSettings={paymentSettings}
              orders={allOrders}
              paymentEvents={paymentEvents}
              paymentTransactions={paymentTransactions}
              downloadLogs={downloadLogs}
              customers={customers}
              allReviews={allReviews}
              priceAlerts={priceAlerts}
              cspEnquiries={cspEnquiries}
              subscribers={subscribers}
              promoCodes={promoCodes}
              homepageBanners={homepageBanners}
              homepageBannersRulesPending={homepageBannersRulesPending}
              isCatalogSeeded={isCatalogSeeded}
              isBootstrappedAdmin={isBootstrappedAdmin}
              isAppCheckEnabled={isAppCheckEnabled}
              initialTab={managerTab}
              onSelectEditBook={(item) => setEditingBook(item)}
              onSaveBook={handleSaveBook}
              onToggleBookPublished={toggleBookPublished}
              onDeleteBook={handleDeleteBook}
              onSaveBookAsset={saveBookAsset}
              onMigrateLegacyAssets={migrateLegacyBookAssets}
              onSeedCatalog={seedDefaultBooks}
              onSavePaymentSettings={savePaymentSettings}
              siteFeatures={siteFeatures}
              onSaveSiteFeatures={saveSiteFeatures}
              onSavePromoCode={savePromoCode}
              onDeletePromoCode={deletePromoCode}
              onSeedPromoCodes={seedDefaultPromoCodes}
              onUpdateOrder={updateOrderFulfillment}
              onModerateReview={moderateReview}
              onDeleteReview={deleteReview}
              onTogglePriceAlertStatus={togglePriceAlertStatus}
              onDeletePriceAlert={deletePriceAlert}
              onRemoveSubscriber={removeSubscriber}
              onUpdateCspEnquiry={updateCspEnquiry}
              onDeleteCspEnquiry={deleteCspEnquiry}
              onGrantAdminAccess={grantAdminAccess}
              onRevokeAdminAccess={revokeAdminAccess}
              onRefreshAdminOverview={refreshAdminOverview}
              onSaveHomepageBanner={saveHomepageBanner}
              onDeleteHomepageBanner={deleteHomepageBanner}
              onReorderHomepageBanners={reorderHomepageBanners}
              onCancelEdit={() => setEditingBook(null)}
              onClosePanel={() => {
                setIsManagerOpen(false);
                setEditingBook(null);
              }}
              onNotify={showToast}
            />
          </Suspense>
        )}

        {/* Active Price-Drop Alert Notification Banner */}
        {activePriceDrops.length > 0 && (
          <section
            aria-label="Active Price Drop Alerts"
            className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm text-emerald-950 dark:text-emerald-100">
              <BellRing className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                <strong>Price Drop Alert:</strong>{' '}
                <span className="font-semibold">{activePriceDrops[0].book.title}</span> is now{' '}
                <strong className="tabular-nums">&#8377;{activePriceDrops[0].book.price}</strong>{' '}
                (down &#8377;{activePriceDrops[0].savings})
                {activePriceDrops.length > 1
                  ? ` + ${activePriceDrops.length - 1} more watched`
                  : ''}
                .
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleOpenBookPreview(activePriceDrops[0].book.id)}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 transition-colors"
              >
                {tr("View Book")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrdersModalInitialTab('alerts');
                  setIsOrdersOpen(true);
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
              >
                All Alerts ({activePriceDrops.length})
              </button>
            </div>
          </section>
        )}

        {books.length > 0 && <section id="bookShelves" aria-label={tr("Book collections")} className="scroll-mt-44 space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {shelves.map(([id,label])=><button type="button" key={id} aria-pressed={activeShelf===id} onClick={()=>setShelf(id)}
              className={'shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold cursor-pointer '+(activeShelf===id
                ? 'bg-indigo-700 border-indigo-700 text-white'
                : 'bg-white border-slate-200 hover:border-indigo-400 dark:bg-slate-900 dark:border-slate-700')}>{tr(label)}</button>)}
          </div>
        {activeShelf === "picks" && (
          <ProductSliderStrip
            id="recommendedSection"
            title={tr("Recommended for You")}
            subtitle="Discover useful books and digital study materials."
            tone="recommended"
            paymentSettings={paymentSettings}
            items={
              personalizedRecommendations.items.length > 0
                ? personalizedRecommendations.items.map(({ book, reason }) => ({
                    book,
                    highlightNote: reason,
                  }))
                : books.slice(0, 8).map((book) => ({
                    book,
                    highlightNote: `${book.category} · ${book.pages} pages`,
                  }))
            }
            viewAllLabel="View All"
            onViewAll={() => {
              resetCatalogFilters();
              scrollToElement('catalogSection');
            }}
            wishlistIds={wishlistIds}
            reviewStatsByBookId={reviewStatsByBookId}
            downloadingFreeBookId={downloadingFreeBookId}
            onToggleWish={handleToggleWish}
            onPreviewBook={handleOpenBookPreview}
            onOpenPdfPreview={openPdfPreview}
            onDownloadFreePdf={(b) => {
              void handleDownloadFreePdf(b);
            }}
            ownedBookIds={ownedBookIds}
            onBuyNow={handleBuySingleBook}
          />
        )}

        {activeShelf === "popular" && (
          <ProductSliderStrip
            id="popularBooksSection"
            title={tr("Popular Books")}
            subtitle="Most downloaded and highest-rated digital PDFs chosen by Bikram PDF readers."
            tone="neutral"
            paymentSettings={paymentSettings}
            items={popularBooks.map((book) => ({
              book,
              highlightNote:
                book.download_count && book.download_count > 0
                  ? `${book.download_count} verified downloads`
                  : `${book.pages} pages · ${book.category}`,
            }))}
            viewAllLabel="View All"
            onViewAll={() => {
              setSortBy('rating');
              setActiveCategory('All');
              setActiveNavCategoryId('all-books');
              setPricePreset('all');
              scrollToElement('catalogSection');
            }}
            wishlistIds={wishlistIds}
            reviewStatsByBookId={reviewStatsByBookId}
            downloadingFreeBookId={downloadingFreeBookId}
            onToggleWish={handleToggleWish}
            onPreviewBook={handleOpenBookPreview}
            onOpenPdfPreview={openPdfPreview}
            onDownloadFreePdf={(b) => {
              void handleDownloadFreePdf(b);
            }}
            ownedBookIds={ownedBookIds}
            onBuyNow={handleBuySingleBook}
          />
        )}

        {activeShelf === "exam" && (
          <ProductSliderStrip
            id="examPrepSection"
            title={tr("Competitive Exam Preparation")}
            subtitle="Quick revision guides and solved notes for competitive exams."
            tone="exam"
            paymentSettings={paymentSettings}
            items={examPrepBooks.map((book) => ({
              book,
              highlightNote:
                Array.isArray(book.examRelevance) && book.examRelevance.length > 0
                  ? book.examRelevance.slice(0, 2).join(' · ')
                  : `${book.category} · ${book.pages} pages`,
            }))}
            viewAllLabel="Explore Exams"
            onViewAll={() => handleSelectNavCategory('competitive-exams')}
            wishlistIds={wishlistIds}
            reviewStatsByBookId={reviewStatsByBookId}
            downloadingFreeBookId={downloadingFreeBookId}
            onToggleWish={handleToggleWish}
            onPreviewBook={handleOpenBookPreview}
            onOpenPdfPreview={openPdfPreview}
            onDownloadFreePdf={(b) => {
              void handleDownloadFreePdf(b);
            }}
            ownedBookIds={ownedBookIds}
            onBuyNow={handleBuySingleBook}
          />
        )}

        {activeShelf === "new" && (
          <ProductSliderStrip
            id="recentlyAddedSection"
            title={tr("Recently Added PDFs")}
            subtitle="Newest study materials and digital handbooks published to the Bikram PDF library."
            tone="neutral"
            paymentSettings={paymentSettings}
            items={recentlyAddedBooks.map((book) => ({
              book,
              highlightNote: `${book.category} · ${book.pages} pages`,
            }))}
            viewAllLabel="View All"
            onViewAll={() => {
              setSortBy('featured');
              resetCatalogFilters();
              scrollToElement('catalogSection');
            }}
            wishlistIds={wishlistIds}
            reviewStatsByBookId={reviewStatsByBookId}
            downloadingFreeBookId={downloadingFreeBookId}
            onToggleWish={handleToggleWish}
            onPreviewBook={handleOpenBookPreview}
            onOpenPdfPreview={openPdfPreview}
            onDownloadFreePdf={(b) => {
              void handleDownloadFreePdf(b);
            }}
            ownedBookIds={ownedBookIds}
            onBuyNow={handleBuySingleBook}
          />
        )}

        {activeShelf === "value" && (
          <ProductSliderStrip
            id="bestValueSection"
            title={tr("Best Value Collections")}
            subtitle="Top savings on complete study handbooks with verified discounts."
            tone="neutral"
            paymentSettings={paymentSettings}
            items={bestValueBooks.map((book) => ({
              book,
              highlightNote: `${book.pages} pages · Delivery after verification`,
            }))}
            viewAllLabel="Sort Lowest Price"
            onViewAll={() => {
              setSortBy('price-asc');
              setActiveCategory('All');
              setActiveNavCategoryId('all-books');
              setPricePreset('all');
              scrollToElement('catalogSection');
            }}
            wishlistIds={wishlistIds}
            reviewStatsByBookId={reviewStatsByBookId}
            downloadingFreeBookId={downloadingFreeBookId}
            onToggleWish={handleToggleWish}
            onPreviewBook={handleOpenBookPreview}
            onOpenPdfPreview={openPdfPreview}
            onDownloadFreePdf={(b) => {
              void handleDownloadFreePdf(b);
            }}
            ownedBookIds={ownedBookIds}
            onBuyNow={handleBuySingleBook}
          />
        )}

        </section>}

        {/* Three Price-Based Collections (Strictly Paid Real Price Matching: ₹9, ₹29, ₹49) */}
        {siteFeatures.priceTiers && priceTierCollections.length > 0 && (
          <PriceTierCollections
            collections={priceTierCollections}
            ownedBookIds={ownedBookIds}
            paymentSettings={paymentSettings}
            wishlistIds={wishlistIds}
            reviewStatsByBookId={reviewStatsByBookId}
            downloadingFreeBookId={downloadingFreeBookId}
            onToggleWish={handleToggleWish}
            onPreviewBook={handleOpenBookPreview}
            onOpenPdfPreview={openPdfPreview}
            onDownloadFreePdf={(b) => {
              void handleDownloadFreePdf(b);
            }}
            onBuyNow={handleBuySingleBook}
            onViewAllTier={handleSelectPriceTierFilter}
            onBrowseAllBooks={() => {
              resetCatalogFilters();
              scrollToElement('catalogSection');
            }}
          />
        )}

        {/* Free Study Materials Section & Dedicated Free PDFs Collection */}
        {siteFeatures.freeStudyMaterials && (
          <FreeStudyMaterialsSection
            freeBooks={freeBooks}
            isCollectionView={activeNavCategoryId === 'free-pdfs'}
            downloadingBookId={downloadingFreeBookId}
            onDownloadFreePdf={(b) => {
              void handleDownloadFreePdf(b);
            }}
            onOpenDetails={(b) => handleOpenBookPreview(b.id)}
            onViewAllFreePdfs={() => {
              setActiveNavCategoryId('free-pdfs');
              setActiveCategory('All');
              setPricePreset('all');
              scrollToElement(siteFeatures.freeStudyMaterials ? 'freeStudyMaterialsSection' : 'catalogSection');
            }}
            onExitCollectionView={() => {
              setActiveNavCategoryId('all-books');
              scrollToElement('catalogSection');
            }}
          />
        )}

        {/* Browse by Category Grid (anchored as #popularCategories for existing header navigation) */}
        {siteFeatures.browseCategories && (
          <BrowseByCategorySection
            cards={browseCategoryCards}
            onSelectCategoryCard={handleSelectCategoryCard}
          />
        )}

        {/* Book Catalogue Section */}
        <section
          id="catalogSection"
          style={{order: searchQuery.trim() ? -1 : undefined}}
          className="bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200/90 dark:border-slate-800 overflow-hidden transition-colors"
        >
          {/* Catalogue Header & Controls */}
          <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div>
              <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
                {activeNavCategoryId !== 'for-you' && activeNavCategoryId !== 'all-books' && activeNavCategoryMeta
                  ? tr(activeNavCategoryMeta.label)
                  : activeCategory === 'All'
                  ? tr("Full Digital PDF Catalogue")
                  : tr(activeCategory)}
              </h2>
              {examPageByNav(activeNavCategoryId) && <p className="text-sm mt-1 max-w-xl">{tr(examPageByNav(activeNavCategoryId)!.summary)}</p>}
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {availableBooks.length} {tr("available ·")} {books.length - availableBooks.length} {tr("pending. Paid PDFs appear in My PDF Downloads after verification and delivery.")}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-3">
              <button
                type="button"
                aria-expanded={filtersExpanded}
                onClick={() => setFiltersExpanded((prev) => !prev)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  filtersExpanded || activeAdvancedFilterCount > 0
                    ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">
                  {tr("Filters")}{activeAdvancedFilterCount > 0 ? ` (${activeAdvancedFilterCount})` : ''}
                </span>
              </button>

              {paymentSettings.buyNowEnabled !== false && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={quickBuyEnabled}
                  onClick={handleToggleQuickBuy}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                    quickBuyEnabled
                      ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <Zap
                    className={`w-3.5 h-3.5 shrink-0 ${
                      quickBuyEnabled ? 'fill-current text-indigo-700 dark:text-indigo-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{tr("Quick Buy")}</span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                      quickBuyEnabled ? 'bg-indigo-700' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                        quickBuyEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </button>
              )}

              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {filteredBooks.length} {filteredBooks.length === 1 ? tr("edition") : tr("editions")}
              </span>

              <div className="flex items-center gap-2">
                <label htmlFor="sortBooksSelect" className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {tr("Sort:")}
                </label>
                <select
                  id="sortBooksSelect"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="featured">{tr("Featured")}</option>
                  <option value="price-asc">{tr("Price: Low to High")}</option>
                  <option value="price-desc">{tr("Price: High to Low")}</option>
                  <option value="rating">{tr("Top Rated")}</option>
                </select>
              </div>
            </div>
          </div>

          {/* Integrated Category Filter Toolbar */}
          <div className="px-5 sm:px-6 py-3 bg-slate-50/70 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
            <div
              role="tablist"
              aria-label="Filter books by category"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full"
            >
              {categories.map((cat) => {
                const isActive =
                  cat === activeCategory &&
                  (activeNavCategoryId === 'all-books' || activeNavCategoryId === 'for-you');
                const count = categoryCounts[cat] ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveCategory(cat);
                      setActiveNavCategoryId('all-books');
                    }}
                    className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors tabular-nums cursor-pointer ${
                      isActive
                        ? 'bg-[#1e1b4b] dark:bg-indigo-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {cat === 'All' ? tr("All Books") : tr(cat)} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeNavCategoryId !== 'for-you' &&
                activeNavCategoryId !== 'all-books' &&
                activeNavCategoryMeta && (
                  <button
                    type="button"
                    onClick={() => setActiveNavCategoryId('all-books')}
                    className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 hover:bg-amber-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>{tr("Topic:")} {tr(activeNavCategoryMeta.label)}</span>
                    <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}

              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span className="truncate max-w-[180px]">Search: &ldquo;{searchQuery.trim()}&rdquo;</span>
                  <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Expandable Price, Rating & Sample Filters */}
          {filtersExpanded && (
            <div className="px-5 sm:px-6 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200/80 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center text-xs">
              <div className="md:col-span-7 flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-200 mr-1">{tr("Price:")}</span>
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'under-9', label: 'Under ₹9' },
                    { id: 'under-29', label: 'Under ₹29' },
                    { id: 'under-49', label: 'Under ₹49' },
                    { id: 'under-79', label: 'Under ₹79' },
                    { id: '80-149', label: '₹80–₹149' },
                    { id: '150-plus', label: '₹150+' },
                    { id: 'custom', label: 'Custom' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPricePreset(preset.id)}
                    className={`min-h-[32px] px-2.5 py-1 rounded-lg font-semibold transition-colors tabular-nums cursor-pointer ${
                      pricePreset === preset.id
                        ? 'bg-[#1e1b4b] dark:bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {tr(preset.label)}
                  </button>
                ))}
                {pricePreset === 'custom' && (
                  <div className="flex items-center gap-1.5 ml-1">
                    <input
                      type="number"
                      min={0}
                      placeholder={tr("Min ₹")}
                      aria-label="Minimum price"
                      value={minPriceInput}
                      onChange={(e) => setMinPriceInput(e.target.value)}
                      className="w-20 min-h-[32px] px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                    />
                    <span className="text-slate-400">–</span>
                    <input
                      type="number"
                      min={0}
                      placeholder={tr("Max ₹")}
                      aria-label="Maximum price"
                      value={maxPriceInput}
                      onChange={(e) => setMaxPriceInput(e.target.value)}
                      className="w-20 min-h-[32px] px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
                    />
                  </div>
                )}
              </div>

              <div className="md:col-span-5 flex flex-wrap items-center justify-between md:justify-end gap-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{tr("Rating:")}</span>
                  {(
                    [
                      { id: 'all', label: 'Any' },
                      { id: '4.0', label: '4.0★+' },
                      { id: '4.5', label: '4.5★+' },
                    ] as const
                  ).map((rt) => (
                    <button
                      key={rt.id}
                      type="button"
                      onClick={() => setMinRating(rt.id)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg font-semibold transition-colors tabular-nums ${
                        minRating === rt.id
                          ? 'bg-[#1e1b4b] dark:bg-indigo-600 text-white'
                          : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {rt.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyWithSample}
                    onChange={(e) => setOnlyWithSample(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
                  />
                  <span>{tr("With Sample")}</span>
                </label>

                {(activeAdvancedFilterCount > 0 || activeCategory !== 'All' || searchQuery.trim()) && (
                  <button
                    type="button"
                    onClick={resetCatalogFilters}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                  >
                    {tr("Reset")}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Catalogue Grid / Skeleton / Empty State */}
          <div className="p-5 sm:p-6">
            {catalogLoading && books.length === 0 ? (
              <div
                aria-label="Loading PDF books"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4 animate-pulse bg-white dark:bg-slate-900"
                  >
                    <div className="h-48 w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
                    <div className="space-y-2">
                      <div className="h-3 w-1/2 bg-slate-200 dark:bg-slate-800 rounded" />
                      <div className="h-4 w-5/6 bg-slate-200 dark:bg-slate-800 rounded" />
                      <div className="h-3 w-2/3 bg-slate-100 dark:bg-slate-800 rounded" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2">
                      <div className="h-11 bg-slate-100 dark:bg-slate-800 rounded-lg" />
                      <div className="h-11 bg-slate-200 dark:bg-slate-800 rounded-lg" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredBooks.length === 0 ? (
              <div className="py-14 text-center space-y-3 max-w-md mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                  <SearchX className="w-6 h-6" aria-hidden="true" />
                </div>
                <p className="text-base font-semibold text-slate-900 dark:text-white">{tr("No PDF books found")}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  No editions matched your current search or filter settings. Clear the filters to browse the full catalogue.
                </p>
                <button
                  type="button"
                  onClick={resetCatalogFilters}
                  className="min-h-[42px] px-5 py-2 rounded-lg text-xs font-semibold bg-[#1e1b4b] dark:bg-indigo-600 text-white hover:bg-[#312e81] dark:hover:bg-indigo-500 transition-colors"
                >
                  {tr("Show All Books")}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredBooks.slice(0, isAdmin && isManagerOpen ? undefined : bookLimit).map((book) => {
                  const alert = activePriceAlertMap.get(book.id);
                  return (
                    <BookCard
                      key={book.id}
                      book={book}
                      paymentSettings={paymentSettings}
                      isWished={wishlistIds.has(book.id)}
                      isInCart={cartIds.includes(book.id)}
                      isManagerOpen={isManagerOpen && isAdmin}
                      hasStorePaymentFallback={hasStorePaymentFallback}
                      quickBuyEnabled={quickBuyEnabled}
                      reviewSummary={reviewStatsByBookId[book.id]}
                      priceDropAlert={alert ? { priceAtAlert: alert.priceAtAlert } : undefined}
                      isOwned={ownedBookIds.has(book.id)}
                      downloadingFreeBookId={downloadingFreeBookId}
                      onToggleWish={handleToggleWish}
                      onAddToCart={handleAddToCart}
                      onPreviewBook={handleOpenBookPreview}
                      onOpenPdfPreview={openPdfPreview}
                      onDownloadFreePdf={(b) => {
                        void handleDownloadFreePdf(b);
                      }}
                      onBuyNow={handleBuySingleBook}
                      onEditBook={(item) => {
                        if (!isAdmin) return;
                        setManagerTab('books');
                        setIsManagerOpen(true);
                        setEditingBook(item);
                        window.setTimeout(() => {
                          document
                            .getElementById('ownerPanel')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 50);
                      }}
                      onDeleteBook={handleDeleteBook}
                    />
                  );
                })}
                {!(isAdmin && isManagerOpen) && filteredBooks.length > bookLimit &&
                  <button type="button" onClick={()=>setBookLimit(limit=>limit+6)}
                    className="col-span-full justify-self-center rounded-full px-6 py-3 bg-indigo-700 hover:bg-indigo-800 text-sm text-white font-semibold cursor-pointer">
                    {tr("Show more books")} · {bookLimit} / {filteredBooks.length}
                  </button>}
              </div>
            )}
          </div>
        </section>

        {/* Cross-Device Recently Viewed Shelf (when available) */}
        {recentlyViewedBooks.length > 0 && (
          <section
            id="recentlyViewedSection"
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200/90 dark:border-slate-800 overflow-hidden transition-colors"
          >
            <div className="px-5 sm:px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-700 dark:text-indigo-400 shrink-0" aria-hidden="true" />
                <h2 className="font-editorial text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
                  {tr("Recently Viewed (")}{recentlyViewedBooks.length})
                </h2>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                  {user?.emailVerified
                    ? 'Synced across your devices & offline cache'
                    : 'Saved locally for offline browsing'}
                </span>
                {!isOnline && (
                  <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-semibold">
                    <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Offline</span>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void clearRecentlyViewed();
                    showToast('Recently viewed history cleared.');
                  }}
                  className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-400 inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{tr("Clear")}</span>
                </button>
              </div>
            </div>

            <div className="p-4 sm:p-5 flex gap-3.5 overflow-x-auto no-scrollbar">
              {recentlyViewedBooks.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => handleOpenBookPreview(book.id)}
                  className="w-56 shrink-0 text-left border border-slate-200 dark:border-slate-800 rounded-xl p-3 hover:border-indigo-300 dark:hover:border-indigo-600 hover:shadow-xs transition-all bg-slate-50/40 dark:bg-slate-800/50 hover:bg-white dark:hover:bg-slate-800 flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <BookCover book={book} size="xs" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                        {book.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tr(book.category)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-700 tabular-nums">
                    <span className="font-bold text-slate-900 dark:text-white">&#8377;{book.price}</span>
                    <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      {tr("View Details")}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Digital, Printing & Banking CSP Services Section */}
        {siteFeatures.cspServices && (
          <section
            id="servicesSection"
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200/90 dark:border-slate-800 overflow-clip transition-colors"
          >
            <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
                  {tr("Digital, PVC Printing & Banking CSP Services")}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Shop No 0054, Purkait Bhavan, Gumki &middot; Call or WhatsApp {STORE_INFO.phoneDisplay}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{STORE_INFO.certification}</span>
              </span>
            </div>

            <div className="px-5 pt-4 sm:px-6">
              <a href="#loanServices" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:underline dark:text-indigo-300">
                {tr('Loan services')} · Spice Money <ArrowRight size={16} aria-hidden="true"/>
              </a>
            </div>
            <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {STORE_SERVICES.map((svc) => {
                const waText = encodeURIComponent(
                  `Hello Bikram, I would like to enquire about: ${svc.title}`
                );
                const waNum = formatWhatsappNumber(paymentSettings.whatsappNumber);
                return (
                  <article
                    key={svc.id} id={"service-" + svc.id} tabIndex={-1}
                    className="focus:ring-2 focus:ring-indigo-500 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-xs transition-all bg-slate-50/40 dark:bg-slate-800/50"
                  >
                    <div className="space-y-2">
                      <ServiceArtwork id={svc.id}/>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-semibold text-indigo-800 dark:text-indigo-300">{svc.provider}</span>
                        <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                          &middot;
                        </span>
                        <span className="font-medium text-emerald-700 dark:text-emerald-400">{svc.categoryNote}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{svc.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{svc.description}</p>
                    </div>

                    <div className="space-y-2 pt-1">
                      <ShareButton kind="service" id={svc.id} title={svc.title}/>
                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={STORE_INFO.phoneHref}
                          className="min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{tr("Call Shop")}</span>
                        </a>
                        <a
                          href={`https://wa.me/${waNum}?text=${waText}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleOpenEnquiryModal(svc.id)}
                        className="w-full min-h-[38px] flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold bg-[#1e1b4b] dark:bg-indigo-600 hover:bg-[#312e81] dark:hover:bg-indigo-500 text-white transition-colors"
                      >
                        <Headset className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{tr("Enquire Online")}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="px-5 sm:px-6 pb-5">
              {enabledSmartTools.length > 0 && (
              <a
                href="#smartToolsSection"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/40 px-4 py-3 text-xs hover:bg-indigo-100/70 dark:hover:bg-indigo-950/70 transition-colors"
              >
                <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                  Free Smart Tools: photo &amp; signature resizer, PDF merge, age calculator and document checklist
                </span>
                <span className="font-bold text-indigo-700 dark:text-indigo-300">{tr("Open tools →")}</span>
              </a>
              )}
            </div>

            {user && !isAdmin && cspEnquiries.length > 0 && (
              <div className="px-5 sm:px-6 pb-5 pt-1">
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/70 dark:bg-slate-800/60 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Your Recent CSP Service Requests ({cspEnquiries.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOrdersModalInitialTab('alerts');
                        setIsOrdersOpen(true);
                      }}
                      className="font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                    >
                      View all in Customer Hub
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {cspEnquiries.slice(0, 4).map((enq) => (
                      <div
                        key={enq.enquiryId}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2.5 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {enq.serviceTitle}
                          </span>
                          <span className="font-semibold text-indigo-700 dark:text-indigo-300 uppercase text-[10px] shrink-0">
                            {enq.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{enq.enquiryId}</div>
                        {enq.adminNote && (
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                            Desk Update: {enq.adminNote}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        <LoanServices />

        {/* Smart Tools Section */}
        <SmartToolsSection enabledTools={enabledSmartTools} />
      </main>

      {/* Editorial Navy Footer with Newsletter Release Alerts */}
      <footer className="bg-[#0f172a] text-slate-300 mt-10">
        <div className="max-w-7xl mx-auto pl-4 sm:pl-8 pr-[max(5rem,calc(4rem+env(safe-area-inset-right)))] py-8 space-y-6 [overflow-wrap:anywhere]">
          {/* Newsletter Subscription Section */}
          <div className="rounded-2xl border border-indigo-400/25 bg-indigo-400/10 p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 max-w-xl min-w-0">
              <h2 className="font-editorial text-lg font-semibold text-white">
                {tr("Get New PDF Release Alerts")}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {tr("Get email updates about new exam notes, banking guides and checklists.")}
              </p>
            </div>

            <div className="w-full lg:w-[420px] lg:shrink-0 min-w-0 space-y-2">
              {(!userSubscribedEmail || editingAlerts) && <form
                onSubmit={handleNewsletterSubmit}
                noValidate
                className="flex flex-col sm:flex-row gap-2"
              >
                <label htmlFor="footerNewsletterEmail" className="sr-only">
                  Email address for new PDF release notifications
                </label>
                <input
                  id="footerNewsletterEmail"
                  type="email"
                  required
                  maxLength={BLUEPRINT_LIMITS.subscriber.emailMax}
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    if (newsletterStatus) setNewsletterStatus(null);
                  }}
                  placeholder={tr("Enter your email address")}
                  className="flex-1 min-w-0 w-full min-h-[44px] px-3.5 py-2 text-sm rounded-lg bg-white text-slate-900 placeholder:text-slate-500 border border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <button
                  type="submit"
                  disabled={newsletterBusy}
                  className="min-h-[44px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 sm:whitespace-nowrap shrink-0 transition-colors"
                >
                  {newsletterBusy ? '…' : editingAlerts ? tr("Save email") : user ? tr("Subscribe") : tr("Verify & Subscribe")}
                </button>
              </form>}

              {userSubscribedEmail && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-300">
                  <span className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 size={18} className="shrink-0" aria-hidden="true"/>
                    <span>{tr("PDF alerts active")}<br/>{userSubscribedEmail}</span>
                  </span>
                  <button type="button" className="text-white hover:underline py-2" disabled={newsletterBusy}
                    onClick={() => {
                      setNewsletterEmail(userSubscribedEmail);
                      setNewsletterStatus(null);
                      setEditingAlerts(!editingAlerts);
                    }}>
                    {editingAlerts ? tr("Cancel") : tr("Change email")}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setNewsletterBusy(true);
                        await unsubscribeNewsletter();
                        setEditingAlerts(false);
                        setNewsletterStatus({
                          type: 'info',
                          text: 'Unsubscribed from PDF release alerts.',
                        });
                        showToast('Unsubscribed.');
                      } catch {
                        showToast('Could not unsubscribe right now.');
                      } finally {
                        setNewsletterBusy(false);
                      }
                    }}
                    disabled={newsletterBusy} className="text-slate-300 underline hover:text-white py-2"
                  >
                    {tr("Unsubscribe")}
                  </button>
                </div>
              )}

              {newsletterStatus && (
                <p
                  role="status"
                  aria-live="polite"
                  className={`text-xs font-medium ${
                    newsletterStatus.type === 'error'
                      ? 'text-rose-300'
                      : newsletterStatus.type === 'success'
                      ? 'text-emerald-300'
                      : 'text-indigo-200'
                  }`}
                >
                  {newsletterStatus.text}
                </p>
              )}
            </div>
          </div>

          <section aria-label={tr("Customer information")} className="grid items-start gap-3 md:grid-cols-3 text-sm leading-relaxed">
            <details className="rounded-xl border border-slate-700 bg-slate-800/50 p-3">
              <summary className="cursor-pointer font-semibold text-white">{tr("Privacy")}</summary>
              <p className="mt-2">Sign-in connects your account to orders, downloads and saved books. Recent views can be cached on this device. Use Clear in Recently Viewed to remove that list. Email alerts can be stopped with Unsubscribe.</p>
            </details>
            <details className="rounded-xl border border-slate-700 bg-slate-800/50 p-3">
              <summary className="cursor-pointer font-semibold text-white">{tr("Payments and refund help")}</summary>
              <p className="mt-2">For duplicate payments or missing PDFs, check My PDF Downloads and contact {STORE_INFO.phoneDisplay} with your order reference. Ask support about refund eligibility before buying. Never share a PIN or OTP.</p>
            </details>
            <details className="rounded-xl border border-slate-700 bg-slate-800/50 p-3">
              <summary className="cursor-pointer font-semibold text-white">{tr("Purchase terms")}</summary>
              <p className="mt-2">Book orders are for digital PDFs. Check the title, page count, price and any available sample before payment. Printing is a separate service. Keep your order reference for download support.</p>
            </details>
          </section>

          {/* Store Details Bottom Row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
            <div>
              <div className="font-semibold text-white">{STORE_INFO.fullStoreName}</div>
              <p className="text-slate-400 mt-0.5">{STORE_INFO.address}</p>
            </div>
            <div className="sm:text-right space-y-1">
              <div className="text-white font-medium tabular-nums">
                <a className="inline-flex items-center gap-2 hover:underline" href={STORE_INFO.phoneHref}><Phone size={15}/> {tr("Support")} · {STORE_INFO.phoneDisplay}</a>
              </div>
              <div className="text-slate-400 flex flex-wrap sm:justify-end items-center gap-3">
                <span>PayU · UPI QR</span>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsManagerOpen(true);
                      window.setTimeout(() => {
                        document
                          .getElementById('ownerPanel')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 50);
                    }}
                    className="text-amber-300 font-semibold hover:underline"
                  >
                    Admin Console
                  </button>
                ) : (
                  !user && (
                    <button
                      type="button"
                      onClick={() => {
                        handleSignIn().catch(() => {});
                      }}
                      className="text-indigo-300 hover:text-white hover:underline"
                    >
                      Owner / Customer Login
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
          <section id="copyright" aria-labelledby="copyright-heading"
            className="rounded-2xl bg-slate-800/60 border border-slate-700 p-4 sm:p-6 text-sm leading-relaxed">
            <h2 id="copyright-heading" className="flex items-center gap-2 font-semibold text-white">
              <ShieldCheck size={20} aria-hidden="true" className="shrink-0 text-indigo-300"/>
              {tr("Copyright & content removal")}
            </h2>
            <p className="mt-2">{tr("Study materials are provided for educational purposes only. Credit goes to the original creators. Copyright belongs to the respective rights holders.")}</p>
            <p className="mt-2">{tr("If you own the rights or represent the owner, contact us to request removal or a credit correction. Include the title, page link and your connection to the work.")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 px-4 py-3 text-white font-semibold"
                href={`https://wa.me/${STORE_INFO.whatsappNumber}?text=${copyrightRequest}`}
                target="_blank" rel="noopener noreferrer">
                <MessageSquare size={16} aria-hidden="true" className="shrink-0"/>
                {tr("Request removal")} · WhatsApp
              </a>
              <a className="inline-flex min-w-0 items-center gap-2 rounded-lg border border-slate-500 px-4 py-3 text-white hover:bg-slate-700"
                href={`mailto:ownbikram@gmail.com?subject=Copyright%20request&body=${copyrightRequest}`}>
                <Mail size={16} aria-hidden="true" className="shrink-0"/>
                <span>ownbikram@gmail.com</span>
              </a>
            </div>
          </section>
          <div className="border-t border-slate-700 pt-5 text-center text-xs text-slate-400">
            <p>© {new Date().getFullYear()} {STORE_INFO.fullStoreName}</p>
            <p className="mt-2 text-sm text-white">Made with ❤️ by Bikram Purkait</p>
          </div>
        </div>
        <nav aria-label={tr('Exam PDFs')} className="mx-auto max-w-7xl flex flex-wrap gap-4 px-6 pb-6 text-sm text-amber-200">
          {EXAM_PAGES.map(e=><a className="underline" key={e.slug} href={examPageHref(e.slug)}>{e.name} PDFs</a>)}
        </nav>
      </footer>

      {Boolean(previewBook) && <LazyBoundary onClose={()=>setPreviewBookId(null)}><Suspense fallback={<div role="status" className="fixed top-5 left-5 z-[200] bg-white text-black p-3 rounded-xl">Loading…</div>}>
      <BookModal
        book={previewBook}
        paymentSettings={paymentSettings}
        user={user}
        isAdmin={isAdmin}
        quickBuyEnabled={quickBuyEnabled}
        isWished={previewBook ? wishlistIds.has(previewBook.id) : false}
        isInCart={previewBook ? cartIds.includes(previewBook.id) : false}
        isPriceAlertActive={previewBook ? priceAlertBookIds.has(previewBook.id) : false}
        priceDropAlert={
          previewBook && activePriceAlertMap.get(previewBook.id)
            ? { priceAtAlert: activePriceAlertMap.get(previewBook.id)!.priceAtAlert }
            : undefined
        }
        isOwned={previewBook ? ownedBookIds.has(previewBook.id) : false}
        reviewSummary={previewBook ? reviewStatsByBookId[previewBook.id] : undefined}
        relatedBooks={relatedPreviewBooks}
        reviews={activeBookReviews}
        reviewsLoading={activeBookReviewsLoading}
        downloadingFreeBookId={downloadingFreeBookId}
        onClose={() => setPreviewBookId(null)}
        onAddToCart={handleAddToCart}
        onProceedToBuy={handleBuySingleBook}
        onOpenPdfPreview={openPdfPreview}
        onDownloadFreePdf={(b) => {
          void handleDownloadFreePdf(b);
        }}
        onToggleWish={handleToggleWish}
        onTogglePriceAlert={handleTogglePriceAlert}
        onSelectBook={(bookId) => handleOpenBookPreview(bookId)}
        onOpenOrders={() => {
          setOrdersModalInitialTab('downloads');
          setIsOrdersOpen(true);
        }}
        onSignIn={handleSignIn}
        onSubmitReview={submitReview}
        onDeleteReview={deleteReview}
        onNotify={showToast}
      />
      </Suspense></LazyBoundary>}

      {Boolean(pdfPreviewModalBook) && <LazyBoundary onClose={()=>setPdfPreviewModalBook(null)}><Suspense fallback={<div role="status" className="fixed top-5 left-5 z-[200] bg-white text-black p-3 rounded-xl">Loading…</div>}>
      <PdfPreviewModal
        book={pdfPreviewModalBook}
        paymentSettings={paymentSettings}
        onClose={() => setPdfPreviewModalBook(null)}
        onBuyNow={handleBuySingleBook}
      />
      </Suspense></LazyBoundary>}

      {Boolean(isCartOpen) && <LazyBoundary onClose={()=>setIsCartOpen(false)}><Suspense fallback={<div role="status" className="fixed top-5 left-5 z-[200] bg-white text-black p-3 rounded-xl">Loading…</div>}>
      <CartDrawer
        isOpen={isCartOpen}
        items={cartItems}
        isSignedIn={Boolean(user?.emailVerified)}
        buyNowEnabled={paymentSettings.buyNowEnabled !== false}
        onClose={() => setIsCartOpen(false)}
        onRemoveItem={(id) => {
          void removeFromCart(id);
        }}
        onClearCart={() => {
          void clearCart();
          showToast('Cart cleared.');
        }}
        onCheckoutAll={handleCheckoutCart}
      />
      </Suspense></LazyBoundary>}

      {Boolean(isWishlistOpen) && <LazyBoundary onClose={()=>setIsWishlistOpen(false)}><Suspense fallback={<div role="status" className="fixed top-5 left-5 z-[200] bg-white text-black p-3 rounded-xl">Loading…</div>}>
      <WishlistModal
        isOpen={isWishlistOpen}
        items={wishlistItems}
        cartIds={cartIds}
        onClose={() => setIsWishlistOpen(false)}
        onPreviewBook={handleOpenBookPreview}
        onMoveToCart={handleMoveWishlistToCart}
        onRemoveFromWishlist={handleToggleWish}
        onMoveAllToCart={handleMoveAllWishlistToCart}
      />
      </Suspense></LazyBoundary>}

      {Boolean(checkoutItems?.length) && <LazyBoundary onClose={()=>setCheckoutItems(null)}><Suspense fallback={<div role="status" className="fixed top-5 left-5 z-[200] bg-white text-black p-3 rounded-xl">Loading…</div>}>
      <CheckoutModal
        isOpen={Boolean(checkoutItems && checkoutItems.length > 0)}
        items={checkoutItems ?? []}
        paymentSettings={paymentSettings}
        user={user}
        userProfile={userProfile}
        isAdmin={isAdmin}
        isQuickBuy={quickBuyEnabled && !checkoutFromCart}
        onClose={() => setCheckoutItems(null)}
        onSignIn={handleSignIn}
        onValidatePromo={validatePromoCode}
        onOrderConfirmed={handleOrderConfirmed}
        onOpenOwnerPayments={handleOpenOwnerPayments}
        onNotify={showToast}
      />
      </Suspense></LazyBoundary>}

      {Boolean(paymentRedirectInfo) && <LazyBoundary onClose={()=>setPaymentRedirectInfo(null)}><Suspense fallback={<div role="status" className="fixed top-5 left-5 z-[200] bg-white text-black p-3 rounded-xl">Loading…</div>}>
      <PaymentSuccessModal
        isOpen={Boolean(paymentRedirectInfo)}
        redirectInfo={paymentRedirectInfo}
        matchedOrder={matchedRedirectOrder}
        user={user}
        whatsappNumber={paymentSettings.whatsappNumber}
        orderSaved={
          redirectOrderSaved ||
          Boolean(
            paymentRedirectInfo &&
              orders.some((o) => o.orderId === paymentRedirectInfo.orderId)
          )
        }
        onSyncOrder={handleSyncRedirectOrder}
        onRequestProtectedDownload={requestProtectedDownloadUrl}
        onTrackBookDownload={(bookId) => incrementBookDownloadCount(bookId)}
        onRetryPayment={() => {
          const sourceItems = matchedRedirectOrder?.items?.length
            ? matchedRedirectOrder.items
            : paymentRedirectInfo?.items || [];
          const retryBooks = sourceItems
            .map((item) => allKnownBooks.get(item.id))
            .filter((b): b is BookItem => Boolean(b));
          if (retryBooks.length > 0) {
            setCheckoutFromCart(false);
            setCheckoutItems(retryBooks);
          } else {
            setIsOrdersOpen(true);
          }
        }}
        onClose={() => setPaymentRedirectInfo(null)}
        onNotify={showToast}
      />
      </Suspense></LazyBoundary>}

      {Boolean(isOrdersOpen) && <LazyBoundary onClose={()=>setIsOrdersOpen(false)}><Suspense fallback={<div role="status" className="fixed top-5 left-5 z-[200] bg-white text-black p-3 rounded-xl">Loading…</div>}>
      <OrdersModal
        isOpen={isOrdersOpen}
        initialTab={ordersModalInitialTab}
        user={user}
        userProfile={userProfile}
        orders={orders}
        books={books}
        downloadLogs={downloadLogs}
        priceAlerts={priceAlerts}
        cspEnquiries={cspEnquiries}
        userSubscribedEmail={userSubscribedEmail}
        paymentEvents={paymentEvents}
        whatsappNumber={paymentSettings.whatsappNumber}
        onClose={() => setIsOrdersOpen(false)}
        onSignIn={() => {
          handleSignIn().catch(() => {});
        }}
        onCancelOrder={async (orderId) => {
          try {
            await cancelOwnOrder(orderId);
            showToast(`Order ${orderId} cancelled.`);
          } catch {
            showToast('Could not cancel order right now.');
          }
        }}
        onSaveProfile={updateUserProfile}
        onRequestProtectedDownload={requestProtectedDownloadUrl}
        onTrackBookDownload={(bookId) => incrementBookDownloadCount(bookId)}
        onDeletePriceAlert={deletePriceAlert}
        onSubscribeNewsletter={async (email) => {
          await subscribeNewsletter(email, user ?? undefined);
        }}
        onUnsubscribeNewsletter={unsubscribeNewsletter}
        onPreviewBook={(bookId) => handleOpenBookPreview(bookId)}
        onBuyBook={(book) => handleBuySingleBook(book)}
        onNotify={showToast}
      />
      </Suspense></LazyBoundary>}

      {/* CSP Service Enquiry Modal */}
      {enquiryServiceId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cspEnquiryModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEnquiryServiceId(null);
          }}
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50/80">
              <div>
                <h3 id="cspEnquiryModalTitle" className="text-base font-bold text-slate-900">
                  CSP &amp; Printing Service Enquiry
                </h3>
                <p className="text-xs text-slate-500">
                  Submit your request directly to Bikram&apos;s CSP desk
                </p>
              </div>
              <button
                type="button"
                aria-label="Close enquiry dialog"
                onClick={() => setEnquiryServiceId(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg text-slate-500 hover:bg-slate-200/70 inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {enquirySubmittedId ? (
              <div className="p-6 text-center space-y-4">
                <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <div className="text-sm font-bold text-slate-900">
                    Enquiry Logged Successfully
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Reference ID: <strong className="font-mono">{enquirySubmittedId}</strong>. Our Gumki CSP team will call or message you shortly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnquiryServiceId(null)}
                  className="min-h-[40px] px-5 py-2 rounded-lg text-xs font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleCspEnquirySubmit} className="p-5 space-y-3.5 text-xs">
                <div>
                  <label htmlFor="cspEnqService" className="block font-semibold text-slate-700 mb-1">
                    Service Category *
                  </label>
                  <select
                    id="cspEnqService"
                    value={enquiryServiceId}
                    onChange={(e) => setEnquiryServiceId(e.target.value)}
                    className="w-full min-h-[40px] px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                  >
                    {STORE_SERVICES.map((svc) => (
                      <option key={svc.id} value={svc.id}>
                        {svc.title} ({svc.provider})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cspEnqName" className="block font-semibold text-slate-700 mb-1">
                    {tr("Full Name *")}
                  </label>
                  <input
                    id="cspEnqName"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.cspEnquiry.customerNameMax}
                    value={enquiryName}
                    onChange={(e) => setEnquiryName(e.target.value)}
                    placeholder="Your name"
                    className="w-full min-h-[40px] px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="cspEnqPhone" className="block font-semibold text-slate-700 mb-1">
                    Mobile / WhatsApp Number *
                  </label>
                  <input
                    id="cspEnqPhone"
                    type="tel"
                    required
                    maxLength={20}
                    value={enquiryPhone}
                    onChange={(e) => setEnquiryPhone(e.target.value)}
                    placeholder={tr("10-digit mobile number")}
                    className="w-full min-h-[40px] px-3 py-1.5 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 tabular-nums"
                  />
                </div>

                <div>
                  <label htmlFor="cspEnqNotes" className="block font-semibold text-slate-700 mb-1">
                    Service Details / Document Needed *
                  </label>
                  <textarea
                    id="cspEnqNotes"
                    rows={3}
                    required
                    maxLength={BLUEPRINT_LIMITS.cspEnquiry.notesMax}
                    value={enquiryNotes}
                    onChange={(e) => setEnquiryNotes(e.target.value)}
                    placeholder="Describe your PAN correction, PVC card print, or Banking CSP query..."
                    className="w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={enquiryBusy}
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#1e1b4b] hover:bg-[#312e81] text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {enquiryBusy
                      ? 'Submitting...'
                      : user
                      ? 'Submit Enquiry'
                      : 'Sign In & Submit Enquiry'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs sm:text-sm font-medium px-4 py-2.5 rounded-xl shadow-lg text-center break-words"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
