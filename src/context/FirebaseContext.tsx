import { consumeInvite } from '../utils/reward';
import { listingPatch, priceTier, ListingError, type ListingDetails } from '../utils/catalogEdit';
import { orderAddress, downloadAddress, placeholder } from '../utils/pdfDelivery';
import { drivePdfViewUrl, isInlineBookCover } from '../utils/driveBookFiles';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  increment,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref } from 'firebase/storage';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isAppCheckActive,
  signInWithGoogle,
  signOutUser,
  storage,
} from '../firebase';
import {
  fetchDocWithOfflineFallback,
  isFirestoreOfflineError,
  resolveDocExistenceOfflineSafe,
} from '../utils/firestoreOffline';
import {
  AdminMemberRecord,
  BLUEPRINT_LIMITS,
  BookAssetRecord,
  BookItem,
  CspEnquiryRecord,
  CspEnquiryStatus,
  DEFAULT_BOOKS,
  DEFAULT_PAYMENT_SETTINGS,
  DownloadLogRecord,
  HomepageBannerRecord,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PaymentEventRecord,
  PaymentSettings,
  PaymentStatus,
  PaymentTransactionRecord,
  PriceAlertRecord,
  PromoCodeRecord,
  ReviewRecord,
  SubscriberRecord,
  UserProfile,
  calculatePromoDiscount,
  evaluateOrderDownloadEligibility,
  normalizeHttpsUrl,
  resolveAuthoritativeOrderPricing,
  sanitizeBookForPublicCache,
} from '../data/storeData';
import {
  DEFAULT_SITE_FEATURES,
  SITE_FEATURE_KEYS,
  SiteFeatureSettings,
  normalizeSiteFeatures,
} from '../utils/siteFeatures';
import {
  DEFAULT_WHATSAPP_BOOKING_TEMPLATE,
  resolveBookAccessType,
  resolveEffectivePaymentOptions,
  validateAlternativeDeliveryUrlSyntax,
} from '../utils/storePurchaseControls';

export interface PromoValidationResult {
  valid: boolean;
  promo?: PromoCodeRecord;
  discountAmount: number;
  finalAmount: number;
  message: string;
}

interface FirebaseContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isBootstrappedAdmin: boolean;
  isAppCheckEnabled: boolean;
  isCatalogSeeded: boolean;
  catalogLoading: boolean;
  books: BookItem[];
  bookAssets: Record<string, BookAssetRecord>;
  adminMembers: AdminMemberRecord[];
  paymentSettings: PaymentSettings;
  siteFeatures: SiteFeatureSettings;
  orders: OrderRecord[];
  paymentEvents: PaymentEventRecord[];
  paymentTransactions: PaymentTransactionRecord[];
  downloadLogs: DownloadLogRecord[];
  customers: UserProfile[];
  allReviews: ReviewRecord[];
  cspEnquiries: CspEnquiryRecord[];
  subscribers: SubscriberRecord[];
  priceAlerts: PriceAlertRecord[];
  priceAlertBookIds: Set<string>;
  promoCodes: PromoCodeRecord[];
  homepageBanners: HomepageBannerRecord[];
  homepageBannersRulesPending: boolean;
  saveHomepageBanner: (banner: HomepageBannerRecord, isEdit: boolean) => Promise<void>;
  deleteHomepageBanner: (bannerId: string) => Promise<void>;
  reorderHomepageBanners: (orderedBannerIds: string[]) => Promise<void>;
  userSubscribedEmail: string | null;
  wishlistIds: Set<string>;
  cartIds: string[];
  recentlyViewedBooks: BookItem[];
  reviewStatsByBookId: Record<string, { count: number; avgRating: number }>;
  recordBookView: (book: BookItem) => void;
  clearRecentlyViewed: () => Promise<void>;
  signIn: () => Promise<User>;
  logout: () => Promise<void>;
  updateUserProfile: (payload: {
    displayName: string;
    phone: string;
    city: string;
    preferredCategories?: string[];
    emailOrderUpdates?: boolean;
  }) => Promise<void>;
  toggleWishlist: (bookId: string) => Promise<boolean>;
  removeWishlistItems: (bookIds: string[]) => Promise<void>;
  addToCart: (bookId: string) => Promise<boolean>;
  addManyToCart: (bookIds: string[]) => Promise<void>;
  removeFromCart: (bookId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  togglePriceAlert: (book: BookItem, activeUser?: User) => Promise<boolean>;
  togglePriceAlertStatus: (alertId: string, isActive: boolean) => Promise<void>;
  deletePriceAlert: (alertId: string) => Promise<void>;
  validatePromoCode: (
    rawCode: string,
    subtotal: number,
    items?: OrderLineItem[]
  ) => Promise<PromoValidationResult>;
  savePromoCode: (promo: PromoCodeRecord, isEdit: boolean) => Promise<void>;
  deletePromoCode: (code: string) => Promise<void>;
  seedDefaultPromoCodes: () => Promise<number>;
  saveListingDetails: (book: BookItem, changes: ListingDetails) => Promise<void>;
  saveBook: (entry: BookItem, isEdit: boolean, asset?: BookAssetRecord) => Promise<void>;
  toggleBookPublished: (book: BookItem) => Promise<void>;
  saveBookAsset: (asset: BookAssetRecord) => Promise<void>;
  deleteBook: (bookId: string) => Promise<void>;
  seedDefaultBooks: () => Promise<number>;
  migrateLegacyBookAssets: () => Promise<{ migratedCount: number; skippedCount: number }>;
  incrementBookDownloadCount: (bookId: string, activeUser?: User) => Promise<void>;
  requestProtectedDownloadUrl: (
    orderId: string,
    bookId?: string
  ) => Promise<{ downloadUrl: string; expiresAt?: string; source: 'signed_url' | 'order_link' }>;
  requestFreeBookDownload: (
    book: BookItem
  ) => Promise<{ downloadUrl: string; fileName: string; remainingInWindow?: number }>;
  savePaymentSettings: (settings: PaymentSettings) => Promise<void>;
  saveSiteFeatures: (features: SiteFeatureSettings) => Promise<void>;
  createOrder: (
    order: OrderRecord & { checkoutMode?: 'hosted_payu' | 'standard' }
  ) => Promise<OrderRecord>;
  updateOrderFulfillment: (
    orderId: string,
    payload: {
      status: OrderStatus;
      pdfDeliveryLink: string;
      adminNote: string;
      paymentStatus?: PaymentStatus;
      maxDownloads?: number;
    }
  ) => Promise<void>;
  cancelOwnOrder: (orderId: string) => Promise<void>;
  grantAdminAccess: (uid: string, email: string) => Promise<void>;
  revokeAdminAccess: (uid: string) => Promise<void>;
  subscribeNewsletter: (email: string, activeUser?: User) => Promise<void>;
  unsubscribeNewsletter: () => Promise<void>;
  removeSubscriber: (subscriberId: string) => Promise<void>;
  activeBookReviews: ReviewRecord[];
  activeBookReviewsLoading: boolean;
  setActiveReviewBookId: (bookId: string | null) => void;
  submitReview: (
    bookId: string,
    rating: number,
    comment: string,
    activeUser?: User
  ) => Promise<void>;
  moderateReview: (reviewId: string, isVisible: boolean) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  submitCspEnquiry: (
    payload: {
      serviceId: string;
      serviceTitle: string;
      customerName: string;
      customerPhone: string;
      notes: string;
    },
    activeUser?: User
  ) => Promise<CspEnquiryRecord>;
  updateCspEnquiry: (
    enquiryId: string,
    payload: {
      status: CspEnquiryStatus;
      adminNote: string;
    }
  ) => Promise<void>;
  deleteCspEnquiry: (enquiryId: string) => Promise<void>;
  refreshAdminOverview: () => Promise<void>;
}

const OFFLINE_CATALOG_CACHE_KEY = 'bikram_pdf_cached_catalog_v2';
const LOCAL_WISHLIST_KEY = 'bikram_pdf_local_wishlist_v2';
const CLOUD_WISHLIST_CACHE_PREFIX = 'bikram_pdf_cloud_wishlist_v2_';
const LOCAL_CART_KEY = 'bikram_pdf_cart_ids_v2';
const CLOUD_CART_CACHE_PREFIX = 'bikram_pdf_cloud_cart_v2_';
const RECENTLY_VIEWED_BOOKS_KEY = 'bikram_pdf_recently_viewed_v2';
const CLOUD_RECENT_CACHE_PREFIX = 'bikram_pdf_cloud_recent_v2_';
const MAX_RECENTLY_VIEWED = BLUEPRINT_LIMITS.user.recentlyViewedMax;

function readCachedJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeCachedJson(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function toIsoDate(value: unknown): string {
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function reportListenerError(
  error: unknown,
  operationType: OperationType,
  path: string
): void {
  if (isFirestoreOfflineError(error)) {
    console.warn(`Firestore temporarily offline during ${operationType} on ${path}; continuing with cached data.`);
    return;
  }
  handleFirestoreError(error, operationType, path);
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);

  const [firestoreBooks, setFirestoreBooks] = useState<BookItem[]>([]);
  const [bookAssets, setBookAssets] = useState<Record<string, BookAssetRecord>>({});
  const [adminMembers, setAdminMembers] = useState<AdminMemberRecord[]>([]);
  const [cachedBooks, setCachedBooks] = useState<BookItem[]>(() => {
    const stored = readCachedJson<BookItem[]>(OFFLINE_CATALOG_CACHE_KEY, []);
    return Array.isArray(stored) ? stored.map(sanitizeBookForPublicCache) : [];
  });
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(DEFAULT_PAYMENT_SETTINGS);
  const [siteFeatures, setSiteFeatures] = useState<SiteFeatureSettings>(DEFAULT_SITE_FEATURES);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [paymentEvents, setPaymentEvents] = useState<PaymentEventRecord[]>([]);
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransactionRecord[]>([]);
  const [downloadLogs, setDownloadLogs] = useState<DownloadLogRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [allReviews, setAllReviews] = useState<ReviewRecord[]>([]);
  const [cspEnquiries, setCspEnquiries] = useState<CspEnquiryRecord[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);
  const [priceAlerts, setPriceAlerts] = useState<PriceAlertRecord[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCodeRecord[]>([]);
  const [homepageBanners, setHomepageBanners] = useState<HomepageBannerRecord[]>([]);
  const [homepageBannersRulesPending, setHomepageBannersRulesPending] = useState<boolean>(false);
  const [activeReviewBookId, setActiveReviewBookId] = useState<string | null>(null);
  const [activeBookReviews, setActiveBookReviews] = useState<ReviewRecord[]>([]);
  const [activeBookReviewsLoading, setActiveBookReviewsLoading] = useState<boolean>(false);
  const [userSubscribedEmail, setUserSubscribedEmail] = useState<string | null>(null);
  const [cloudWishlistIds, setCloudWishlistIds] = useState<string[]>([]);
  const [localWishlistIds, setLocalWishlistIds] = useState<string[]>(() => {
    const stored = readCachedJson<unknown[]>(LOCAL_WISHLIST_KEY, []);
    return Array.isArray(stored)
      ? stored.filter((id): id is string => typeof id === 'string')
      : [];
  });
  const [cloudCartIds, setCloudCartIds] = useState<string[]>([]);
  const [localCartIds, setLocalCartIds] = useState<string[]>(() => {
    const stored = readCachedJson<unknown[]>(LOCAL_CART_KEY, []);
    return Array.isArray(stored)
      ? stored.filter((id): id is string => typeof id === 'string').slice(0, BLUEPRINT_LIMITS.user.cartMax)
      : [];
  });
  const [localRecentlyViewedBooks, setLocalRecentlyViewedBooks] = useState<BookItem[]>(() => {
    const stored = readCachedJson<BookItem[]>(RECENTLY_VIEWED_BOOKS_KEY, []);
    return Array.isArray(stored)
      ? stored.slice(0, MAX_RECENTLY_VIEWED).map(sanitizeBookForPublicCache)
      : [];
  });
  const [cloudRecentlyViewedIds, setCloudRecentlyViewedIds] = useState<string[]>([]);
  const [reviewStatsByBookId, setReviewStatsByBookId] = useState<
    Record<string, { count: number; avgRating: number }>
  >({});

  const isBootstrappedAdmin = Boolean(
    user && user.emailVerified && user.email === BOOTSTRAPPED_ADMIN_EMAIL
  );
  const isAdmin = isBootstrappedAdmin || hasAdminDoc;
  const isAppCheckEnabled = isAppCheckActive();

  useEffect(() => {
    writeCachedJson(LOCAL_WISHLIST_KEY, localWishlistIds);
  }, [localWishlistIds]);

  useEffect(() => {
    writeCachedJson(LOCAL_CART_KEY, localCartIds);
  }, [localCartIds]);

  const recordBookView = useCallback(
    (book: BookItem) => {
      const safeBook = sanitizeBookForPublicCache(book);
      setLocalRecentlyViewedBooks((prev) => {
        const filtered = prev.filter((item) => item.id !== safeBook.id);
        const next = [safeBook, ...filtered].slice(0, MAX_RECENTLY_VIEWED);
        writeCachedJson(RECENTLY_VIEWED_BOOKS_KEY, next);
        return next;
      });

      if (user && user.emailVerified && !safeBook.id.startsWith('custom-')) {
        const nextCloudIds = Array.from(
          new Set([safeBook.id, ...cloudRecentlyViewedIds])
        ).slice(0, MAX_RECENTLY_VIEWED);
        setCloudRecentlyViewedIds(nextCloudIds);
        writeCachedJson(`${CLOUD_RECENT_CACHE_PREFIX}${user.uid}`, nextCloudIds);
        if (typeof navigator === 'undefined' || navigator.onLine) {
          updateDoc(doc(db, 'users', user.uid), {
            recentlyViewedIds: nextCloudIds,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
    },
    [user, cloudRecentlyViewedIds]
  );

  const clearRecentlyViewed = useCallback(async () => {
    setLocalRecentlyViewedBooks([]);
    writeCachedJson(RECENTLY_VIEWED_BOOKS_KEY, []);
    if (user && user.emailVerified) {
      setCloudRecentlyViewedIds([]);
      writeCachedJson(`${CLOUD_RECENT_CACHE_PREFIX}${user.uid}`, []);
      if (typeof navigator === 'undefined' || navigator.onLine) {
        await updateDoc(doc(db, 'users', user.uid), {
          recentlyViewedIds: [],
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
  }, [user]);

  // Listen to Firebase Auth state and sync user profile + admin check
  useEffect(() => {
    let activeSyncVersion = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let onlineHandler: (() => void) | null = null;

    const clearPendingRetries = () => {
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (onlineHandler && typeof window !== 'undefined') {
        window.removeEventListener('online', onlineHandler);
        onlineHandler = null;
      }
    };

    const syncVerifiedProfile = async (
      nextUser: User,
      syncVersion: number,
      cachedWish: string[],
      cachedCart: string[],
      cachedRecent: string[],
      allowRetry = true
    ) => {
      const isStale = () => syncVersion !== activeSyncVersion;

      try {
        const adminRef = doc(db, 'admins', nextUser.uid);
        const adminRes = await fetchDocWithOfflineFallback(
          () => getDoc(adminRef),
          () => getDocFromCache(adminRef)
        );
        if (!isStale()) {
          setHasAdminDoc(Boolean(adminRes.snapshot?.exists()));
        }
      } catch {
        if (!isStale()) {
          setHasAdminDoc(false);
        }
      }

      const userPath = `users/${nextUser.uid}`;
      const cleanName = (nextUser.displayName || 'Customer').trim().slice(0, 100) || 'Customer';
      const cleanEmail = (nextUser.email || '').trim().slice(0, 160);
      const cleanPhoto = (nextUser.photoURL || '').trim().slice(0, 500);

      try {
        const userRef = doc(db, 'users', nextUser.uid);
        const userRes = await fetchDocWithOfflineFallback(
          () => getDoc(userRef),
          () => getDocFromCache(userRef)
        );
        if (isStale()) return;

        if (!userRes.snapshot) {
          // Firestore is temporarily offline & user doc isn't cached yet:
          // populate non-blocking optimistic profile state and schedule a single reconnect sync.
          const isOwnerEmail =
            cleanEmail.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
          setUserProfile((prev) =>
            prev ?? {
              uid: nextUser.uid,
              displayName: cleanName,
              email: cleanEmail,
              phone: '',
              city: '',
              photoURL: cleanPhoto,
              role: isOwnerEmail ? 'admin' : 'customer',
              wishlistIds: cachedWish,
              cartIds: cachedCart,
              recentlyViewedIds: cachedRecent,
              preferredCategories: [],
              emailOrderUpdates: true,
              createdAt: '',
              updatedAt: '',
            }
          );

          if (allowRetry) {
            const scheduleSync = () => {
              if (isStale()) return;
              clearPendingRetries();
              void syncVerifiedProfile(
                nextUser,
                syncVersion,
                cachedWish,
                cachedCart,
                cachedRecent,
                false
              );
            };
            if (typeof window !== 'undefined') {
              onlineHandler = scheduleSync;
              window.addEventListener('online', onlineHandler, { once: true });
            }
            if (typeof navigator === 'undefined' || navigator.onLine) {
              retryTimer = setTimeout(scheduleSync, 3000);
            }
          }
          return;
        }

        const userSnap = userRes.snapshot;
        const guestWish = readCachedJson<unknown[]>(LOCAL_WISHLIST_KEY, []).filter(
          (id): id is string => typeof id === 'string'
        );
        const guestCart = readCachedJson<unknown[]>(LOCAL_CART_KEY, []).filter(
          (id): id is string => typeof id === 'string'
        );
        const guestRecent = readCachedJson<BookItem[]>(RECENTLY_VIEWED_BOOKS_KEY, [])
          .map((b) => (typeof b?.id === 'string' ? b.id : ''))
          .filter((id) => Boolean(id) && !id.startsWith('custom-'));

        const invite = consumeInvite();
        if (!userSnap.exists()) {
          const mergedWish = Array.from(new Set(guestWish)).slice(
            0,
            BLUEPRINT_LIMITS.user.wishlistMax
          );
          const mergedCart = Array.from(new Set(guestCart)).slice(
            0,
            BLUEPRINT_LIMITS.user.cartMax
          );
          const mergedRecent = Array.from(new Set(guestRecent)).slice(0, MAX_RECENTLY_VIEWED);
          const profile = {
            uid: nextUser.uid,
            displayName: cleanName,
            email: cleanEmail,
            phone: '',
            city: '',
            photoURL: cleanPhoto,
            role: 'customer',
            wishlistIds: mergedWish,
            cartIds: mergedCart,
            recentlyViewedIds: mergedRecent,
            preferredCategories: [],
            emailOrderUpdates: true,
            lastLoginAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (invite && nextUser.metadata.creationTime === nextUser.metadata.lastSignInTime) {
            const batch = writeBatch(db);
            batch.set(userRef, profile);
            batch.set(doc(db,'reward_joins',nextUser.uid), {
              book:invite.book, code:invite.code, created:serverTimestamp()
            });
            batch.update(doc(db,'pdf_rewards',invite.code), {count:increment(1),updated:serverTimestamp()});
            try {
              await batch.commit();
            } catch {
              // A closed, invalid or expired invitation must never prevent registration.
              await setDoc(userRef,profile);
            }
          } else {
            await setDoc(userRef,profile);
          }
          if (guestWish.length > 0) {
            setLocalWishlistIds([]);
          }
          if (guestCart.length > 0) {
            setLocalCartIds([]);
          }
        } else {
          const existingData = userSnap.data();
          const existingName =
            typeof existingData.displayName === 'string' && existingData.displayName.trim()
              ? existingData.displayName.trim().slice(0, 100)
              : cleanName;
          const existingWish = Array.isArray(existingData.wishlistIds)
            ? existingData.wishlistIds.filter((id): id is string => typeof id === 'string')
            : [];
          const mergedWish = Array.from(new Set([...existingWish, ...guestWish])).slice(
            0,
            BLUEPRINT_LIMITS.user.wishlistMax
          );
          const existingCart = Array.isArray(existingData.cartIds)
            ? existingData.cartIds.filter((id): id is string => typeof id === 'string')
            : [];
          const mergedCart = Array.from(new Set([...existingCart, ...guestCart])).slice(
            0,
            BLUEPRINT_LIMITS.user.cartMax
          );
          const existingRecent = Array.isArray(existingData.recentlyViewedIds)
            ? existingData.recentlyViewedIds.filter((id): id is string => typeof id === 'string')
            : [];
          const mergedRecent = Array.from(new Set([...guestRecent, ...existingRecent])).slice(
            0,
            MAX_RECENTLY_VIEWED
          );

          await updateDoc(userRef, {
            displayName: existingName,
            email: cleanEmail,
            photoURL: cleanPhoto,
            wishlistIds: mergedWish,
            cartIds: mergedCart,
            recentlyViewedIds: mergedRecent,
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (guestWish.length > 0) {
            setLocalWishlistIds([]);
          }
          if (guestCart.length > 0) {
            setLocalCartIds([]);
          }
        }
      } catch (err) {
        if (isFirestoreOfflineError(err)) {
          console.warn('Firestore offline during profile sync; will sync when reconnected:', userPath);
        } else {
          console.error('Failed to sync user profile:', err, userPath);
        }
      }
    };

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      activeSyncVersion += 1;
      const syncVersion = activeSyncVersion;
      clearPendingRetries();
      setUser(nextUser);
      setHasAdminDoc(false);

      if (!nextUser) {
        setUserProfile(null);
        setCloudWishlistIds([]);
        setCloudCartIds([]);
        setCloudRecentlyViewedIds([]);
        setUserSubscribedEmail(null);
        setOrders([]);
        setPaymentEvents([]);
        setPaymentTransactions([]);
        setDownloadLogs([]);
        setCustomers([]);
        setAllReviews([]);
        setCspEnquiries([]);
        setSubscribers([]);
        setPromoCodes([]);
        setBookAssets({});
        setAdminMembers([]);
        setAuthReady(true);
        return;
      }

      if (nextUser.emailVerified) {
        const cachedWish = readCachedJson<unknown[]>(
          `${CLOUD_WISHLIST_CACHE_PREFIX}${nextUser.uid}`,
          []
        ).filter((id): id is string => typeof id === 'string');
        if (cachedWish.length > 0) {
          setCloudWishlistIds(cachedWish);
        }
        const cachedCart = readCachedJson<unknown[]>(
          `${CLOUD_CART_CACHE_PREFIX}${nextUser.uid}`,
          []
        )
          .filter((id): id is string => typeof id === 'string')
          .slice(0, BLUEPRINT_LIMITS.user.cartMax);
        if (cachedCart.length > 0) {
          setCloudCartIds(cachedCart);
        }
        const cachedRecent = readCachedJson<unknown[]>(
          `${CLOUD_RECENT_CACHE_PREFIX}${nextUser.uid}`,
          []
        )
          .filter((id): id is string => typeof id === 'string')
          .slice(0, MAX_RECENTLY_VIEWED);
        if (cachedRecent.length > 0) {
          setCloudRecentlyViewedIds(cachedRecent);
        }

        // Release authReady immediately so listeners & storefront never stall on offline getDoc,
        // while syncing user profile in parallel.
        setAuthReady(true);
        await syncVerifiedProfile(nextUser, syncVersion, cachedWish, cachedCart, cachedRecent);
        return;
      }

      setAuthReady(true);
    });

    return () => {
      activeSyncVersion += 1;
      clearPendingRetries();
      unsubscribe();
    };
  }, []);

  // Listen to signed-in user's full profile, wishlist, persistent cart & personal newsletter subscription
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const userPath = `users/${user.uid}`;
    const unsubUser = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const list = Array.isArray(data.wishlistIds)
            ? data.wishlistIds.filter((id): id is string => typeof id === 'string')
            : [];
          const syncedCart = Array.isArray(data.cartIds)
            ? data.cartIds.filter((id): id is string => typeof id === 'string').slice(0, BLUEPRINT_LIMITS.user.cartMax)
            : [];
          const syncedRecent = Array.isArray(data.recentlyViewedIds)
            ? data.recentlyViewedIds
                .filter((id): id is string => typeof id === 'string')
                .slice(0, MAX_RECENTLY_VIEWED)
            : [];
          const syncedPreferredCats = Array.isArray(data.preferredCategories)
            ? data.preferredCategories
                .filter((cat): cat is string => typeof cat === 'string')
                .slice(0, BLUEPRINT_LIMITS.user.preferredCategoriesMax)
            : [];
          const emailUpdatesOptIn =
            typeof data.emailOrderUpdates === 'boolean' ? data.emailOrderUpdates : true;

          setCloudWishlistIds(list);
          setCloudCartIds(syncedCart);
          setCloudRecentlyViewedIds(syncedRecent);
          writeCachedJson(`${CLOUD_WISHLIST_CACHE_PREFIX}${user.uid}`, list);
          writeCachedJson(`${CLOUD_CART_CACHE_PREFIX}${user.uid}`, syncedCart);
          writeCachedJson(`${CLOUD_RECENT_CACHE_PREFIX}${user.uid}`, syncedRecent);
          setUserProfile({
            uid: String(data.uid || user.uid),
            displayName: String(data.displayName || user.displayName || 'Customer'),
            email: String(data.email || user.email || ''),
            phone: typeof data.phone === 'string' ? data.phone : '',
            city: typeof data.city === 'string' ? data.city : '',
            photoURL: String(data.photoURL || user.photoURL || ''),
            role: data.role === 'admin' ? 'admin' : 'customer',
            wishlistIds: list,
            cartIds: syncedCart,
            recentlyViewedIds: syncedRecent,
            preferredCategories: syncedPreferredCats,
            emailOrderUpdates: emailUpdatesOptIn,
            lastLoginAt: data.lastLoginAt ? toIsoDate(data.lastLoginAt) : undefined,
            createdAt: toIsoDate(data.createdAt),
            updatedAt: toIsoDate(data.updatedAt),
          });
        }
      },
      (err) => reportListenerError(err, OperationType.GET, userPath)
    );

    const subPath = `subscribers/${user.uid}`;
    const unsubOwnSub = onSnapshot(
      doc(db, 'subscribers', user.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setUserSubscribedEmail(typeof data.email === 'string' ? data.email : null);
        } else {
          setUserSubscribedEmail(null);
        }
      },
      (err) => reportListenerError(err, OperationType.GET, subPath)
    );

    return () => {
      unsubUser();
      unsubOwnSub();
    };
  }, [authReady, user]);

  // Listen to Books catalog (published books for shoppers, all books for bootstrapped admin)
  useEffect(() => {
    const booksPath = 'books';
    const booksQuery = isBootstrappedAdmin
      ? collection(db, 'books')
      : query(collection(db, 'books'), where('isPublished', '==', true));

    const unsubscribe = onSnapshot(
      booksQuery,
      { includeMetadataChanges: true },
      (snapshot) => {
        const loaded: BookItem[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const resolvedAccessType = d.accessType === 'free' ? 'free' : 'paid';
          const resolvedPrice =
            resolvedAccessType === 'free' ? 0 : Math.max(1, Number(d.price ?? 1));
          const resolvedMrp =
            resolvedAccessType === 'free' ? 0 : Number(d.mrp ?? resolvedPrice ?? 1);
          return {
            id: typeof d.id === 'string' ? d.id : docSnap.id,
            title: String(d.title || ''),
            category: String(d.category || 'Govt Exams'),
            accessType: resolvedAccessType,
            ...(typeof d.paymentTier === 'string' && d.paymentTier
              ? { paymentTier: d.paymentTier as BookItem['paymentTier'] }
              : {}),
            price: resolvedPrice,
            mrp: resolvedMrp,
            rating: Number(d.rating || 4.8),
            pages: Number(d.pages || 1),
            ...(typeof d.totalPages === 'number' && d.totalPages > 0
              ? { totalPages: d.totalPages }
              : {}),
            ...(typeof d.previewPercentage === 'number'
              ? { previewPercentage: d.previewPercentage }
              : {}),
            ...(typeof d.previewPageCount === 'number'
              ? { previewPageCount: d.previewPageCount }
              : {}),
            ...(typeof d.previewPdfUrl === 'string' && d.previewPdfUrl
              ? { previewPdfUrl: d.previewPdfUrl }
              : {}),
            ...(typeof d.previewStoragePath === 'string' && d.previewStoragePath
              ? { previewStoragePath: d.previewStoragePath }
              : {}),
            ...(typeof d.previewFileSizeBytes === 'number'
              ? { previewFileSizeBytes: d.previewFileSizeBytes }
              : {}),
            ...(typeof d.freeDownloadConfirmedByAdmin === 'boolean'
              ? { freeDownloadConfirmedByAdmin: d.freeDownloadConfirmedByAdmin }
              : {}),
            theme: d.theme || 'cover-indigo',
            payuUrl: String(d.payuUrl || ''),
            pdfUrl: typeof d.pdfUrl === 'string' ? d.pdfUrl : '',
            hasDigitalFile: Boolean(d.hasDigitalFile || (typeof d.pdfUrl === 'string' && d.pdfUrl)),
            samplePdfUrl: typeof d.samplePdfUrl === 'string' ? d.samplePdfUrl : '',
            sampleThumbnailUrl: typeof d.sampleThumbnailUrl === 'string' ? d.sampleThumbnailUrl : '',
            sampleStoragePath: typeof d.sampleStoragePath === 'string' ? d.sampleStoragePath : '',
            description: String(d.description || ''),
            ...(typeof d.subtitle === 'string' && d.subtitle ? { subtitle: d.subtitle } : {}),
            ...(typeof d.author === 'string' && d.author ? { author: d.author } : {}),
            ...(typeof d.publisher === 'string' && d.publisher ? { publisher: d.publisher } : {}),
            ...(typeof d.language === 'string' && d.language ? { language: d.language } : {}),
            ...(typeof d.subcategory === 'string' && d.subcategory ? { subcategory: d.subcategory } : {}),
            ...(Array.isArray(d.tags) ? { tags: d.tags.filter((t): t is string => typeof t === 'string') } : {}),
            ...(typeof d.shortDescription === 'string' && d.shortDescription ? { shortDescription: d.shortDescription } : {}),
            ...(Array.isArray(d.learningOutcomes) ? { learningOutcomes: d.learningOutcomes.filter((t): t is string => typeof t === 'string') } : {}),
            ...(Array.isArray(d.targetAudience) ? { targetAudience: d.targetAudience.filter((t): t is string => typeof t === 'string') } : {}),
            ...(Array.isArray(d.examRelevance) ? { examRelevance: d.examRelevance.filter((t): t is string => typeof t === 'string') } : {}),
            ...(Array.isArray(d.importantTopics) ? { importantTopics: d.importantTopics.filter((t): t is string => typeof t === 'string') } : {}),
            ...(Array.isArray(d.chapters) ? { chapters: d.chapters.filter((t): t is string => typeof t === 'string') } : {}),
            ...(typeof d.seoTitle === 'string' && d.seoTitle ? { seoTitle: d.seoTitle } : {}),
            ...(typeof d.seoDescription === 'string' && d.seoDescription ? { seoDescription: d.seoDescription } : {}),
            ...(typeof d.seoSlug === 'string' && d.seoSlug ? { seoSlug: d.seoSlug } : {}),
            ...(typeof d.fileHashSha256 === 'string' && d.fileHashSha256 ? { fileHashSha256: d.fileHashSha256 } : {}),
            ...(typeof d.fileSizeBytes === 'number' ? { fileSizeBytes: d.fileSizeBytes } : {}),
            ...(typeof d.firebaseDeliveryEnabled === 'boolean'
              ? { firebaseDeliveryEnabled: d.firebaseDeliveryEnabled }
              : {}),
            ...(typeof d.deliveryProvider === 'string' && d.deliveryProvider
              ? { deliveryProvider: d.deliveryProvider as BookItem['deliveryProvider'] }
              : {}),
            ...(typeof d.deliveryStatus === 'string' && d.deliveryStatus
              ? { deliveryStatus: d.deliveryStatus as BookItem['deliveryStatus'] }
              : {}),
            ...(typeof d.thumbnailSource === 'string' && d.thumbnailSource
              ? { thumbnailSource: d.thumbnailSource as BookItem['thumbnailSource'] }
              : {}),
            ...(typeof d.thumbnailStoragePath === 'string' && d.thumbnailStoragePath
              ? { thumbnailStoragePath: d.thumbnailStoragePath }
              : {}),
            ...(typeof d.customCoverStoragePath === 'string' && d.customCoverStoragePath
              ? { customCoverStoragePath: d.customCoverStoragePath }
              : {}),
            ...(typeof d.pdfFirstPageThumbnailUrl === 'string' && d.pdfFirstPageThumbnailUrl
              ? { pdfFirstPageThumbnailUrl: d.pdfFirstPageThumbnailUrl }
              : {}),
            ...(typeof d.buyNowOverride === 'string' && d.buyNowOverride
              ? { buyNowOverride: d.buyNowOverride as BookItem['buyNowOverride'] }
              : {}),
            ...(typeof d.whatsappBookingOverride === 'string' && d.whatsappBookingOverride
              ? { whatsappBookingOverride: d.whatsappBookingOverride as BookItem['whatsappBookingOverride'] }
              : {}),
            ...(typeof d.whatsappBookingMessage === 'string' && d.whatsappBookingMessage
              ? { whatsappBookingMessage: d.whatsappBookingMessage }
              : {}),
            isPublished: Boolean(d.isPublished ?? true),
            download_count: typeof d.download_count === 'number' ? d.download_count : 0,
            createdBy: typeof d.createdBy === 'string' ? d.createdBy : undefined,
            createdAt: toIsoDate(d.createdAt),
            updatedAt: toIsoDate(d.updatedAt),
          };
        });
        loaded.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        if (!loaded.length && snapshot.metadata.fromCache) return;
        setFirestoreBooks(loaded);
        if (loaded.length > 0 || !snapshot.metadata.fromCache) {
          const publicCached = loaded
            .filter((b) => b.isPublished !== false)
            .map(sanitizeBookForPublicCache);
          setCachedBooks(publicCached);
          writeCachedJson(OFFLINE_CATALOG_CACHE_KEY, publicCached);
        }
        setCatalogLoaded(true);
      },
      (err) => {
        setCatalogLoaded(true);
        setFirestoreBooks(cachedBooks);
        reportListenerError(err, OperationType.LIST, booksPath);
      }
    );

    return () => unsubscribe();
  }, [isBootstrappedAdmin]);

  // Listen to public storefront payment config
  useEffect(() => {
    const configPath = 'store_config/payment';
    const unsubscribe = onSnapshot(
      doc(db, 'store_config', 'payment'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const rawWa = String(d.whatsappNumber || '').trim();
          const resolvedWa =
            !rawWa || rawWa === '917584826139' || rawWa === '7584826139'
              ? DEFAULT_PAYMENT_SETTINGS.whatsappNumber
              : rawWa;
          const rawBizWa = String(d.whatsappBusinessNumber || '').replace(/\D/g, '').trim();
          const resolvedBizWa = rawBizWa.length >= 10 ? rawBizWa : resolvedWa;
          setPaymentSettings({
            upiId: String(d.upiId || ''),
            merchantName: String(d.merchantName || DEFAULT_PAYMENT_SETTINGS.merchantName),
            defaultPayuUrl:
              String(d.defaultPayuUrl || '').trim() || DEFAULT_PAYMENT_SETTINGS.defaultPayuUrl,
            whatsappNumber: resolvedWa,
            buyNowEnabled: typeof d.buyNowEnabled === 'boolean' ? d.buyNowEnabled : true,
            whatsappBookingEnabled:
              typeof d.whatsappBookingEnabled === 'boolean' ? d.whatsappBookingEnabled : true,
            whatsappBusinessNumber: resolvedBizWa,
            defaultWhatsappMessage:
              typeof d.defaultWhatsappMessage === 'string' && d.defaultWhatsappMessage.trim()
                ? d.defaultWhatsappMessage
                : DEFAULT_WHATSAPP_BOOKING_TEMPLATE,
          });
        } else {
          setPaymentSettings({ ...DEFAULT_PAYMENT_SETTINGS });
        }
      },
      (err) => reportListenerError(err, OperationType.GET, configPath)
    );

    return () => unsubscribe();
  }, []);

  // Listen to admin on/off switches for homepage sections and Smart Tools.
  // If this cannot be read (offline, or rules not published yet), every section stays visible.
  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'store_config', 'features'),
      (snap) => {
        setSiteFeatures(snap.exists() ? normalizeSiteFeatures(snap.data()) : DEFAULT_SITE_FEATURES);
      },
      (err) => {
        console.warn('Site section switches could not be loaded; showing all sections.', err);
        setSiteFeatures(DEFAULT_SITE_FEATURES);
      }
    );
    return () => unsubscribe();
  }, []);

  // Listen to User's saved Price Drop Alerts
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setPriceAlerts([]);
      return;
    }

    const alertsPath = 'price_alerts';
    const alertsQuery = isBootstrappedAdmin
      ? collection(db, 'price_alerts')
      : query(collection(db, 'price_alerts'), where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(
      alertsQuery,
      (snapshot) => {
        const list: PriceAlertRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            alertId: String(d.alertId || docSnap.id),
            userId: String(d.userId || ''),
            userEmail: String(d.userEmail || ''),
            bookId: String(d.bookId || ''),
            bookTitle: String(d.bookTitle || ''),
            priceAtAlert: Number(d.priceAtAlert || 1),
            isActive: Boolean(d.isActive ?? true),
            createdAt: toIsoDate(d.createdAt),
            updatedAt: toIsoDate(d.updatedAt),
          };
        });
        setPriceAlerts(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, alertsPath)
    );

    return () => unsubscribe();
  }, [authReady, user, isBootstrappedAdmin]);

  // Listen to Orders (admin gets all orders, customer gets own orders)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setOrders([]);
      return;
    }

    const ordersPath = 'orders';
    const ordersQuery = isBootstrappedAdmin
      ? collection(db, 'orders')
      : query(collection(db, 'orders'), where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const list: OrderRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            orderId: String(d.orderId || docSnap.id),
            userId: typeof d.userId === 'string' ? d.userId : undefined,
            customerName: String(d.customerName || ''),
            customerPhone: String(d.customerPhone || ''),
            customerEmail: typeof d.customerEmail === 'string' ? d.customerEmail : '',
            paymentMethod: (d.paymentMethod || 'UPI') as OrderRecord['paymentMethod'],
            paymentStatus: typeof d.paymentStatus === 'string' ? (d.paymentStatus as PaymentStatus) : undefined,
            gatewayTxnId: typeof d.gatewayTxnId === 'string' ? d.gatewayTxnId : '',
            paymentVerifiedAt: d.paymentVerifiedAt ? toIsoDate(d.paymentVerifiedAt) : undefined,
            utrReference: String(d.utrReference || ''),
            items: Array.isArray(d.items) ? d.items : [],
            subtotalAmount:
              typeof d.subtotalAmount === 'number'
                ? d.subtotalAmount
                : Number(d.totalAmount || 0),
            discountCode: typeof d.discountCode === 'string' ? d.discountCode : '',
            discountAmount:
              typeof d.discountAmount === 'number' ? d.discountAmount : 0,
            totalAmount: Number(d.totalAmount || 0),
            status: (d.status || 'pending_verification') as OrderStatus,
            pdfDeliveryLink: typeof d.pdfDeliveryLink === 'string' ? d.pdfDeliveryLink : '',
            downloadCount: typeof d.downloadCount === 'number' ? d.downloadCount : 0,
            maxDownloads: typeof d.maxDownloads === 'number' ? d.maxDownloads : BLUEPRINT_LIMITS.order.defaultMaxDownloads,
            adminNote: typeof d.adminNote === 'string' ? d.adminNote : '',
            createdAt: toIsoDate(d.createdAt),
            updatedAt: toIsoDate(d.updatedAt),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setOrders(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, ordersPath)
    );

    return () => unsubscribe();
  }, [authReady, user, isBootstrappedAdmin]);

  // Listen to Payment & Delivery Lifecycle Events (customer sees own events, bootstrapped admin sees all)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setPaymentEvents([]);
      return;
    }

    const eventsPath = 'payment_events';
    const eventsQuery = isBootstrappedAdmin
      ? collection(db, 'payment_events')
      : query(collection(db, 'payment_events'), where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(
      eventsQuery,
      (snapshot) => {
        const list: PaymentEventRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            eventId: String(d.eventId || docSnap.id),
            orderId: String(d.orderId || ''),
            userId: String(d.userId || ''),
            eventType: String(d.eventType || 'order_created') as PaymentEventRecord['eventType'],
            actorRole: (d.actorRole || 'system') as PaymentEventRecord['actorRole'],
            message: String(d.message || ''),
            createdAt: toIsoDate(d.createdAt),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setPaymentEvents(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, eventsPath)
    );

    return () => unsubscribe();
  }, [authReady, user, isBootstrappedAdmin]);

  // Listen to Private Book Assets, Delegated Admins & Cloud Overview
  useEffect(() => {
    if (!authReady || !isBootstrappedAdmin) {
      setBookAssets({});
      setAdminMembers([]);
      return;
    }

    const unsubAssets = onSnapshot(
      collection(db, 'book_assets'),
      (snapshot) => {
        const nextMap: Record<string, BookAssetRecord> = {};
        for (const docSnap of snapshot.docs) {
          const d = docSnap.data();
          const bookId = String(d.bookId || docSnap.id);
          nextMap[bookId] = {
            bookId,
            pdfUrl: String(d.pdfUrl || ''),
            storagePath: String(d.storagePath || d.firebaseStoragePath || ''),
            maxDownloads: Number(d.maxDownloads || BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads),
            ...(typeof d.fileHashSha256 === 'string' && d.fileHashSha256
              ? { fileHashSha256: d.fileHashSha256 }
              : {}),
            ...(typeof d.driveFileId === 'string' && d.driveFileId
              ? { driveFileId: d.driveFileId }
              : {}),
            ...(typeof d.driveFolderId === 'string' && d.driveFolderId
              ? { driveFolderId: d.driveFolderId }
              : {}),
            ...(typeof d.driveWebViewLink === 'string' && d.driveWebViewLink
              ? { driveWebViewLink: d.driveWebViewLink }
              : {}),
            ...(typeof d.driveUploadStatus === 'string'
              ? { driveUploadStatus: d.driveUploadStatus as BookAssetRecord['driveUploadStatus'] }
              : {}),
            ...(typeof d.driveUploadedAt === 'string' && d.driveUploadedAt
              ? { driveUploadedAt: d.driveUploadedAt }
              : {}),
            ...(typeof d.firebaseStoragePath === 'string' && d.firebaseStoragePath
              ? { firebaseStoragePath: d.firebaseStoragePath }
              : {}),
            ...(typeof d.firebaseUploadStatus === 'string'
              ? {
                  firebaseUploadStatus:
                    d.firebaseUploadStatus as BookAssetRecord['firebaseUploadStatus'],
                }
              : {}),
            ...(typeof d.firebaseUploadedAt === 'string' && d.firebaseUploadedAt
              ? { firebaseUploadedAt: d.firebaseUploadedAt }
              : {}),
            ...(typeof d.originalSha256 === 'string' && d.originalSha256
              ? { originalSha256: d.originalSha256 }
              : {}),
            ...(typeof d.fileSize === 'number' ? { fileSize: d.fileSize } : {}),
            ...(typeof d.mimeType === 'string' && d.mimeType ? { mimeType: d.mimeType } : {}),
            ...(typeof d.syncStatus === 'string'
              ? { syncStatus: d.syncStatus as BookAssetRecord['syncStatus'] }
              : {}),
            ...(typeof d.lastSyncError === 'string' && d.lastSyncError
              ? { lastSyncError: d.lastSyncError }
              : {}),
            ...(typeof d.firebaseDeliveryEnabled === 'boolean'
              ? { firebaseDeliveryEnabled: d.firebaseDeliveryEnabled }
              : {}),
            ...(typeof d.deliveryProvider === 'string' && d.deliveryProvider
              ? { deliveryProvider: d.deliveryProvider as BookAssetRecord['deliveryProvider'] }
              : {}),
            ...(typeof d.deliveryStatus === 'string' && d.deliveryStatus
              ? { deliveryStatus: d.deliveryStatus as BookAssetRecord['deliveryStatus'] }
              : {}),
            ...(typeof d.alternativeDeliveryUrl === 'string' && d.alternativeDeliveryUrl
              ? { alternativeDeliveryUrl: d.alternativeDeliveryUrl }
              : {}),
            ...(typeof d.alternativeUrlVerified === 'boolean'
              ? { alternativeUrlVerified: d.alternativeUrlVerified }
              : {}),
            ...(typeof d.alternativeUrlVerifiedAt === 'string' && d.alternativeUrlVerifiedAt
              ? { alternativeUrlVerifiedAt: d.alternativeUrlVerifiedAt }
              : {}),
            updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
            updatedAt: toIsoDate(d.updatedAt),
          };
        }
        setBookAssets(nextMap);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'book_assets')
    );

    const unsubAdmins = onSnapshot(
      collection(db, 'admins'),
      (snapshot) => {
        const list: AdminMemberRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: String(d.uid || docSnap.id),
            email: String(d.email || ''),
            grantedAt: toIsoDate(d.grantedAt),
          };
        });
        list.sort((a, b) => a.email.localeCompare(b.email));
        setAdminMembers(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'admins')
    );

    return () => {
      unsubAssets();
      unsubAdmins();
    };
  }, [authReady, isBootstrappedAdmin]);

  // Listen to all Subscribers when bootstrapped admin is signed in
  useEffect(() => {
    if (!authReady || !isBootstrappedAdmin) {
      setSubscribers([]);
      return;
    }

    const subsPath = 'subscribers';
    const unsubscribe = onSnapshot(
      collection(db, 'subscribers'),
      (snapshot) => {
        const list: SubscriberRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            userId: typeof d.userId === 'string' ? d.userId : docSnap.id,
            email: String(d.email || ''),
            subscribedAt: toIsoDate(d.subscribedAt),
          };
        });
        list.sort((a, b) => b.subscribedAt.localeCompare(a.subscribedAt));
        setSubscribers(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, subsPath)
    );

    return () => unsubscribe();
  }, [authReady, isBootstrappedAdmin]);

  // Listen to all Promo Codes when bootstrapped admin is signed in
  useEffect(() => {
    if (!authReady || !isBootstrappedAdmin) {
      setPromoCodes([]);
      return;
    }

    const promoPath = 'promo_codes';
    const unsubscribe = onSnapshot(
      collection(db, 'promo_codes'),
      (snapshot) => {
        const list: PromoCodeRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            code: String(d.code || docSnap.id),
            discountType: d.discountType === 'percent' ? 'percent' : 'flat',
            discountValue: Number(d.discountValue || 1),
            minOrderAmount: Number(d.minOrderAmount || 0),
            maxDiscountAmount: Number(d.maxDiscountAmount || 0),
            description: String(d.description || ''),
            isActive: Boolean(d.isActive ?? true),
            createdBy: typeof d.createdBy === 'string' ? d.createdBy : undefined,
            createdAt: toIsoDate(d.createdAt),
            updatedAt: toIsoDate(d.updatedAt),
          };
        });
        list.sort((a, b) => a.code.localeCompare(b.code));
        setPromoCodes(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, promoPath)
    );

    return () => unsubscribe();
  }, [authReady, isBootstrappedAdmin]);

  // Listen to Homepage Promotional Banners (bootstrapped admin sees all, public sees active banners)
  useEffect(() => {
    const bannersQuery = isBootstrappedAdmin
      ? collection(db, 'homepage_banners')
      : query(collection(db, 'homepage_banners'), where('isActive', '==', true));

    const unsubscribe = onSnapshot(
      bannersQuery,
      (snapshot) => {
        setHomepageBannersRulesPending(false);
        const list: HomepageBannerRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          const desktopPos =
            d.desktopPosition === 'first' || d.desktopPosition === 'second'
              ? d.desktopPosition
              : 'auto';
          return {
            bannerId: String(d.bannerId || docSnap.id),
            ...(d.offerDetails ? {offerDetails:d.offerDetails} : {}),
            title: String(d.title || ''),
            subtitle: String(d.subtitle || ''),
            description: String(d.description || ''),
            imagePath: typeof d.imagePath === 'string' ? d.imagePath : '',
            imageUrl: typeof d.imageUrl === 'string' ? d.imageUrl : '',
            ctaLabel: String(d.ctaLabel || 'Explore Books'),
            ctaDestination: String(d.ctaDestination || '#catalogSection'),
            isActive: Boolean(d.isActive ?? true),
            sortOrder: Number.isFinite(Number(d.sortOrder)) ? Number(d.sortOrder) : 0,
            desktopPosition: desktopPos,
            startAt: d.startAt ? toIsoDate(d.startAt) : null,
            endAt: d.endAt ? toIsoDate(d.endAt) : null,
            createdBy: typeof d.createdBy === 'string' ? d.createdBy : undefined,
            createdAt: d.createdAt ? toIsoDate(d.createdAt) : undefined,
            updatedAt: d.updatedAt ? toIsoDate(d.updatedAt) : undefined,
          };
        });
        list.sort((a, b) => a.sortOrder - b.sortOrder || a.bannerId.localeCompare(b.bannerId));
        setHomepageBanners(list);
      },
      (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
          setHomepageBannersRulesPending(true);
          setHomepageBanners([]);
          console.warn(
            'Firestore rules for /homepage_banners are pending deployment; displaying built-in Bikram PDF default banners.'
          );
          return;
        }
        if (isFirestoreOfflineError(err)) {
          console.warn('Firestore offline while loading homepage_banners; using default banners.');
          return;
        }
        handleFirestoreError(err, OperationType.LIST, 'homepage_banners');
      }
    );

    return () => unsubscribe();
  }, [isBootstrappedAdmin]);

  // Listen to Customer CSP Service Enquiries (user sees own, bootstrapped admin sees all)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCspEnquiries([]);
      return;
    }

    const enquiriesPath = 'csp_enquiries';
    const enquiriesQuery = isBootstrappedAdmin
      ? collection(db, 'csp_enquiries')
      : query(collection(db, 'csp_enquiries'), where('userId', '==', user.uid));

    const unsubscribe = onSnapshot(
      enquiriesQuery,
      (snapshot) => {
        const list: CspEnquiryRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            enquiryId: String(d.enquiryId || docSnap.id),
            userId: String(d.userId || ''),
            customerName: String(d.customerName || ''),
            customerPhone: String(d.customerPhone || ''),
            customerEmail: String(d.customerEmail || ''),
            serviceId: String(d.serviceId || ''),
            serviceTitle: String(d.serviceTitle || ''),
            notes: String(d.notes || ''),
            status: (d.status || 'new') as CspEnquiryStatus,
            adminNote: String(d.adminNote || ''),
            createdAt: toIsoDate(d.createdAt),
            updatedAt: toIsoDate(d.updatedAt),
          };
        });
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setCspEnquiries(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, enquiriesPath)
    );

    return () => unsubscribe();
  }, [authReady, user, isBootstrappedAdmin]);

  // Listen to Storewide Admin Telemetry for Bootstrapped Admin
  useEffect(() => {
    if (!authReady || !isBootstrappedAdmin) {
      setCustomers([]);
      setAllReviews([]);
      setDownloadLogs([]);
      setPaymentTransactions([]);
      return;
    }

    const unsubUsers = onSnapshot(
      collection(db, 'users'),
      (snapshot) => {
        const list: UserProfile[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: String(d.uid || docSnap.id),
            displayName: String(d.displayName || 'Customer'),
            email: String(d.email || ''),
            phone: typeof d.phone === 'string' ? d.phone : '',
            city: typeof d.city === 'string' ? d.city : '',
            photoURL: String(d.photoURL || ''),
            role: d.role === 'admin' ? 'admin' : 'customer',
            wishlistIds: Array.isArray(d.wishlistIds) ? d.wishlistIds : [],
            cartIds: Array.isArray(d.cartIds) ? d.cartIds : [],
            lastLoginAt: d.lastLoginAt ? toIsoDate(d.lastLoginAt) : undefined,
            createdAt: toIsoDate(d.createdAt),
            updatedAt: toIsoDate(d.updatedAt),
          };
        });
        list.sort((a, b) => (b.lastLoginAt || b.updatedAt).localeCompare(a.lastLoginAt || a.updatedAt));
        setCustomers(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'users')
    );

    const unsubReviews = onSnapshot(
      collection(db, 'reviews'),
      (snapshot) => {
        const list: ReviewRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            reviewId: String(d.reviewId || docSnap.id),
            bookId: String(d.bookId || ''),
            userId: String(d.userId || ''),
            userName: String(d.userName || 'Customer'),
            rating: Math.min(5, Math.max(1, Number(d.rating || 5))),
            comment: String(d.comment || ''),
            isVisible: Boolean(d.isVisible ?? true),
            createdAt: toIsoDate(d.createdAt),
            updatedAt: toIsoDate(d.updatedAt),
          };
        });
        list.sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
        setAllReviews(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'reviews')
    );

    const unsubDownloads = onSnapshot(
      collection(db, 'download_logs'),
      (snapshot) => {
        const list: DownloadLogRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            logId: String(d.logId || docSnap.id),
            orderId: String(d.orderId || ''),
            bookId: String(d.bookId || ''),
            userId: String(d.userId || ''),
            issuedAt: toIsoDate(d.issuedAt),
            expiresAt: toIsoDate(d.expiresAt),
          };
        });
        list.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
        setDownloadLogs(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'download_logs')
    );

    const unsubTxs = onSnapshot(
      collection(db, 'payment_transactions'),
      (snapshot) => {
        const list: PaymentTransactionRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            txId: String(d.txId || docSnap.id),
            orderId: String(d.orderId || ''),
            userId: String(d.userId || ''),
            gateway: (d.gateway || 'PayU') as PaymentTransactionRecord['gateway'],
            amount: Number(d.amount || 0),
            status: (d.status || 'verified') as PaymentTransactionRecord['status'],
            hashVerified: Boolean(d.hashVerified),
            rawReference: typeof d.rawReference === 'string' ? d.rawReference : '',
            verifiedAt: toIsoDate(d.verifiedAt),
          };
        });
        list.sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt));
        setPaymentTransactions(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'payment_transactions')
    );

    return () => {
      unsubUsers();
      unsubReviews();
      unsubDownloads();
      unsubTxs();
    };
  }, [authReady, isBootstrappedAdmin]);

  // Listen to Customer's Own Protected Download History (non-bootstrapped-admin verified users)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified || isBootstrappedAdmin) {
      return;
    }

    const customerDlQuery = query(
      collection(db, 'download_logs'),
      where('userId', '==', user.uid)
    );
    const unsubCustomerDl = onSnapshot(
      customerDlQuery,
      (snapshot) => {
        const list: DownloadLogRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            logId: String(d.logId || docSnap.id),
            orderId: String(d.orderId || ''),
            bookId: String(d.bookId || ''),
            userId: String(d.userId || ''),
            issuedAt: toIsoDate(d.issuedAt),
            expiresAt: toIsoDate(d.expiresAt),
          };
        });
        list.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
        setDownloadLogs(list);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'download_logs')
    );

    return () => unsubCustomerDl();
  }, [authReady, user, isBootstrappedAdmin]);

  // Listen to public visible reviews storewide to display authentic counts & averages on catalog cards
  useEffect(() => {
    const visibleReviewsQuery = query(
      collection(db, 'reviews'),
      where('isVisible', '==', true)
    );
    const unsubscribe = onSnapshot(
      visibleReviewsQuery,
      (snapshot) => {
        const totals = new Map<string, { sum: number; count: number }>();
        for (const docSnap of snapshot.docs) {
          const d = docSnap.data();
          const bId = String(d.bookId || '');
          if (!bId) continue;
          const r = Math.min(5, Math.max(1, Number(d.rating || 5)));
          const prev = totals.get(bId) || { sum: 0, count: 0 };
          totals.set(bId, { sum: prev.sum + r, count: prev.count + 1 });
        }
        const summaryMap: Record<string, { count: number; avgRating: number }> = {};
        for (const [bId, stat] of totals.entries()) {
          summaryMap[bId] = {
            count: stat.count,
            avgRating: Number((stat.sum / stat.count).toFixed(1)),
          };
        }
        setReviewStatsByBookId(summaryMap);
      },
      (err) => reportListenerError(err, OperationType.LIST, 'reviews')
    );

    return () => unsubscribe();
  }, []);

  // Storefront & Admin data streams are synced directly via Firestore listeners above.

  // Listen to public visible Reviews for the currently opened BookModal
  useEffect(() => {
    if (!activeReviewBookId) {
      setActiveBookReviews([]);
      setActiveBookReviewsLoading(false);
      return;
    }

    const cleanBookId = activeReviewBookId
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '-')
      .slice(0, BLUEPRINT_LIMITS.book.idMax);

    setActiveBookReviewsLoading(true);
    const reviewsPath = 'reviews';
    const reviewsQuery = query(
      collection(db, 'reviews'),
      where('bookId', '==', cleanBookId),
      where('isVisible', '==', true)
    );

    const unsubscribe = onSnapshot(
      reviewsQuery,
      (snapshot) => {
        const list: ReviewRecord[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            reviewId: String(d.reviewId || docSnap.id),
            bookId: String(d.bookId || cleanBookId),
            userId: String(d.userId || ''),
            userName: String(d.userName || 'Customer'),
            rating: Math.min(5, Math.max(1, Number(d.rating || 5))),
            comment: String(d.comment || ''),
            isVisible: Boolean(d.isVisible ?? true),
            createdAt: toIsoDate(d.createdAt),
            updatedAt: toIsoDate(d.updatedAt),
          };
        });
        list.sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));
        setActiveBookReviews(list);
        setActiveBookReviewsLoading(false);
      },
      (err) => {
        setActiveBookReviewsLoading(false);
        reportListenerError(err, OperationType.LIST, reviewsPath);
      }
    );

    return () => unsubscribe();
  }, [activeReviewBookId]);

  const isCatalogSeeded = firestoreBooks.length > 0;
  const books = useMemo(() => {
    return catalogLoaded ? firestoreBooks : cachedBooks;
  }, [catalogLoaded, firestoreBooks, cachedBooks]);

  const wishlistIds = useMemo(() => {
    const ids = user && user.emailVerified ? cloudWishlistIds : localWishlistIds;
    return new Set(ids);
  }, [user, cloudWishlistIds, localWishlistIds]);

  const cartIds = useMemo(() => {
    return user && user.emailVerified ? cloudCartIds : localCartIds;
  }, [user, cloudCartIds, localCartIds]);

  const recentlyViewedBooks = useMemo(() => {
    const catalogById = new Map<string, BookItem>();
    for (const b of localRecentlyViewedBooks) {
      catalogById.set(b.id, b);
    }
    for (const b of books) {
      catalogById.set(b.id, sanitizeBookForPublicCache(b));
    }

    if (user && user.emailVerified && cloudRecentlyViewedIds.length > 0) {
      const merged: BookItem[] = [];
      const seen = new Set<string>();
      for (const id of cloudRecentlyViewedIds) {
        const found = catalogById.get(id);
        if (found && !seen.has(found.id)) {
          seen.add(found.id);
          merged.push(found);
        }
      }
      for (const localBook of localRecentlyViewedBooks) {
        if (!seen.has(localBook.id)) {
          seen.add(localBook.id);
          merged.push(catalogById.get(localBook.id) || localBook);
        }
      }
      return merged.slice(0, MAX_RECENTLY_VIEWED);
    }

    return localRecentlyViewedBooks
      .map((b) => catalogById.get(b.id) || b)
      .slice(0, MAX_RECENTLY_VIEWED);
  }, [user, cloudRecentlyViewedIds, localRecentlyViewedBooks, books]);

  const persistCloudCart = async (nextList: string[]): Promise<void> => {
    if (!user || !user.emailVerified) return;
    const bounded = Array.from(new Set(nextList)).slice(0, BLUEPRINT_LIMITS.user.cartMax);
    setCloudCartIds(bounded);
    writeCachedJson(`${CLOUD_CART_CACHE_PREFIX}${user.uid}`, bounded);

    const userPath = `users/${user.uid}`;
    const writePromise = updateDoc(doc(db, 'users', user.uid), {
      cartIds: bounded,
      updatedAt: serverTimestamp(),
    });

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      writePromise.catch(() => {});
      return;
    }

    try {
      await writePromise;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  };

  const addToCart = async (bookId: string): Promise<boolean> => {
    const cleanId = bookId.trim().slice(0, BLUEPRINT_LIMITS.book.idMax);
    if (!cleanId) return false;

    if (!user || !user.emailVerified) {
      if (localCartIds.includes(cleanId)) return false;
      const next = [...localCartIds, cleanId].slice(0, BLUEPRINT_LIMITS.user.cartMax);
      setLocalCartIds(next);
      return true;
    }

    if (cloudCartIds.includes(cleanId)) return false;
    const next = [...cloudCartIds, cleanId].slice(0, BLUEPRINT_LIMITS.user.cartMax);
    await persistCloudCart(next);
    return true;
  };

  const addManyToCart = async (bookIds: string[]): Promise<void> => {
    if (bookIds.length === 0) return;
    if (!user || !user.emailVerified) {
      setLocalCartIds((prev) =>
        Array.from(new Set([...prev, ...bookIds])).slice(0, BLUEPRINT_LIMITS.user.cartMax)
      );
      return;
    }
    const next = Array.from(new Set([...cloudCartIds, ...bookIds])).slice(
      0,
      BLUEPRINT_LIMITS.user.cartMax
    );
    await persistCloudCart(next);
  };

  const removeFromCart = async (bookId: string): Promise<void> => {
    const cleanId = bookId.trim().slice(0, BLUEPRINT_LIMITS.book.idMax);
    if (!user || !user.emailVerified) {
      setLocalCartIds((prev) => prev.filter((id) => id !== cleanId));
      return;
    }
    await persistCloudCart(cloudCartIds.filter((id) => id !== cleanId));
  };

  const clearCart = async (): Promise<void> => {
    if (!user || !user.emailVerified) {
      setLocalCartIds([]);
      return;
    }
    await persistCloudCart([]);
  };

  const signIn = async () => {
    return signInWithGoogle();
  };

  const logout = async () => {
    await signOutUser();
  };

  const updateUserProfile = async (payload: {
    displayName: string;
    phone: string;
    city: string;
    preferredCategories?: string[];
    emailOrderUpdates?: boolean;
  }) => {
    if (!user || !user.emailVerified) {
      throw new Error('Please sign in with Google to update your profile.');
    }

    const cleanName = payload.displayName.trim().slice(0, BLUEPRINT_LIMITS.user.displayNameMax);
    const cleanPhone = payload.phone.trim().slice(0, BLUEPRINT_LIMITS.user.phoneMax);
    const cleanCity = payload.city.trim().slice(0, BLUEPRINT_LIMITS.user.cityMax);
    const cleanPreferredCats = Array.isArray(payload.preferredCategories)
      ? Array.from(
          new Set(
            payload.preferredCategories
              .map((c) => c.trim().slice(0, 60))
              .filter(Boolean)
          )
        ).slice(0, BLUEPRINT_LIMITS.user.preferredCategoriesMax)
      : undefined;
    const cleanEmailOrderUpdates =
      typeof payload.emailOrderUpdates === 'boolean' ? payload.emailOrderUpdates : undefined;

    if (cleanName.length < BLUEPRINT_LIMITS.user.displayNameMin) {
      throw new Error('Display name cannot be empty.');
    }
    if (!BLUEPRINT_LIMITS.user.phonePattern.test(cleanPhone)) {
      throw new Error('Mobile number must be 10–16 digits or left blank.');
    }

    const userPath = `users/${user.uid}`;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: cleanName,
        phone: cleanPhone,
        city: cleanCity,
        ...(cleanPreferredCats !== undefined ? { preferredCategories: cleanPreferredCats } : {}),
        ...(cleanEmailOrderUpdates !== undefined ? { emailOrderUpdates: cleanEmailOrderUpdates } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  };

  const toggleWishlist = async (bookId: string): Promise<boolean> => {
    const cleanId = bookId.trim().slice(0, BLUEPRINT_LIMITS.book.idMax);
    if (!user || !user.emailVerified) {
      let added = false;
      setLocalWishlistIds((prev) => {
        if (prev.includes(cleanId)) {
          added = false;
          return prev.filter((id) => id !== cleanId);
        }
        added = true;
        return [...prev.slice(0, BLUEPRINT_LIMITS.user.wishlistMax - 1), cleanId];
      });
      return added;
    }

    const exists = cloudWishlistIds.includes(cleanId);
    const nextList = exists
      ? cloudWishlistIds.filter((id) => id !== cleanId)
      : [...cloudWishlistIds.slice(0, BLUEPRINT_LIMITS.user.wishlistMax - 1), cleanId];

    setCloudWishlistIds(nextList);
    writeCachedJson(`${CLOUD_WISHLIST_CACHE_PREFIX}${user.uid}`, nextList);

    const userPath = `users/${user.uid}`;
    const writePromise = updateDoc(doc(db, 'users', user.uid), {
      wishlistIds: nextList,
      updatedAt: serverTimestamp(),
    });

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      writePromise.catch(() => {});
      return !exists;
    }

    try {
      await writePromise;
      return !exists;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  };

  const removeWishlistItems = async (bookIds: string[]): Promise<void> => {
    if (bookIds.length === 0) return;
    const removeSet = new Set(bookIds);

    if (!user || !user.emailVerified) {
      setLocalWishlistIds((prev) => prev.filter((id) => !removeSet.has(id)));
      return;
    }

    const nextList = cloudWishlistIds.filter((id) => !removeSet.has(id));
    setCloudWishlistIds(nextList);
    writeCachedJson(`${CLOUD_WISHLIST_CACHE_PREFIX}${user.uid}`, nextList);

    const userPath = `users/${user.uid}`;
    const writePromise = updateDoc(doc(db, 'users', user.uid), {
      wishlistIds: nextList,
      updatedAt: serverTimestamp(),
    });

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      writePromise.catch(() => {});
      return;
    }

    try {
      await writePromise;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  };

  const priceAlertBookIds = useMemo(() => {
    if (!user) return new Set<string>();
    return new Set(
      priceAlerts
        .filter((a) => a.userId === user.uid && a.isActive)
        .map((a) => a.bookId)
    );
  }, [priceAlerts, user]);

  const togglePriceAlert = async (book: BookItem, activeUser?: User): Promise<boolean> => {
    const resolvedUser = activeUser ?? user;
    if (!resolvedUser || !resolvedUser.emailVerified) {
      throw new Error('Please sign in with Google to save price drop alerts.');
    }

    const cleanBookId = book.id.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, BLUEPRINT_LIMITS.book.idMax);
    const alertId = `${resolvedUser.uid}_${cleanBookId}`.slice(0, BLUEPRINT_LIMITS.priceAlert.alertIdMax);
    const alertRef = doc(db, 'price_alerts', alertId);
    const alertPath = `price_alerts/${alertId}`;

    const alreadyActive = priceAlerts.some(
      (a) => a.alertId === alertId && a.isActive
    );

    try {
      if (alreadyActive) {
        await deleteDoc(alertRef);
        return false;
      }
      await setDoc(alertRef, {
        alertId,
        userId: resolvedUser.uid,
        userEmail: (resolvedUser.email || '').trim().slice(0, BLUEPRINT_LIMITS.priceAlert.emailMax),
        bookId: cleanBookId,
        bookTitle: book.title.trim().slice(0, BLUEPRINT_LIMITS.priceAlert.bookTitleMax),
        priceAtAlert: Math.min(100000, Math.max(1, Number(book.price) || 1)),
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, alertPath);
    }
  };

  const togglePriceAlertStatus = async (alertId: string, isActive: boolean) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required.');
    }
    const cleanId = alertId.trim().slice(0, BLUEPRINT_LIMITS.priceAlert.alertIdMax);
    const alertPath = `price_alerts/${cleanId}`;
    try {
      await updateDoc(doc(db, 'price_alerts', cleanId), {
        isActive: Boolean(isActive),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, alertPath);
    }
  };

  const deletePriceAlert = async (alertId: string) => {
    if (!user || !user.emailVerified) {
      throw new Error('Authentication required.');
    }
    const cleanId = alertId.trim().slice(0, BLUEPRINT_LIMITS.priceAlert.alertIdMax);
    const alertPath = `price_alerts/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'price_alerts', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, alertPath);
    }
  };

  const validatePromoCode = async (
    rawCode: string,
    subtotal: number,
    _items?: OrderLineItem[]
  ): Promise<PromoValidationResult> => {
    const cleanSubtotal = Math.max(1, Math.round(subtotal));
    const cleanCode = rawCode.trim().toUpperCase().slice(0, BLUEPRINT_LIMITS.promo.codeMax);

    if (
      cleanCode.length < BLUEPRINT_LIMITS.promo.codeMin ||
      !BLUEPRINT_LIMITS.promo.codePattern.test(cleanCode)
    ) {
      return {
        valid: false,
        discountAmount: 0,
        finalAmount: cleanSubtotal,
        message: 'Enter a valid promo code using letters, numbers, _ or -.',
      };
    }

    const promoPath = `promo_codes/${cleanCode}`;
    const promoRef = doc(db, 'promo_codes', cleanCode);
    try {
      const res = await fetchDocWithOfflineFallback(
        () => getDoc(promoRef),
        () => getDocFromCache(promoRef)
      );
      if (!res.snapshot) {
        return {
          valid: false,
          discountAmount: 0,
          finalAmount: cleanSubtotal,
          message: 'Unable to verify promo code right now (Firestore offline). Please try again.',
        };
      }
      const snap = res.snapshot;
      if (!snap.exists()) {
        return {
          valid: false,
          discountAmount: 0,
          finalAmount: cleanSubtotal,
          message: `Promo code "${cleanCode}" was not found.`,
        };
      }
      const d = snap.data();
      const promo: PromoCodeRecord = {
        code: String(d.code || snap.id),
        discountType: d.discountType === 'percent' ? 'percent' : 'flat',
        discountValue: Number(d.discountValue || 1),
        minOrderAmount: Number(d.minOrderAmount || 0),
        maxDiscountAmount: Number(d.maxDiscountAmount || 0),
        description: String(d.description || ''),
        isActive: Boolean(d.isActive ?? true),
      };
      const calc = calculatePromoDiscount(promo, cleanSubtotal);
      return {
        valid: calc.valid,
        promo: calc.valid ? promo : undefined,
        discountAmount: calc.discountAmount,
        finalAmount: calc.finalAmount,
        message: calc.message,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('permission') || msg.includes('insufficient')) {
        return {
          valid: false,
          discountAmount: 0,
          finalAmount: cleanSubtotal,
          message: `Promo code "${cleanCode}" is currently inactive or unavailable.`,
        };
      }
      handleFirestoreError(err, OperationType.GET, promoPath);
    }
  };

  const savePromoCode = async (promo: PromoCodeRecord, isEdit: boolean) => {
    if (!user || !user.emailVerified) {
      throw new Error('Please sign in with a verified admin account.');
    }

    const cleanCode = promo.code
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_\-]/g, '')
      .slice(0, BLUEPRINT_LIMITS.promo.codeMax);
    if (cleanCode.length < BLUEPRINT_LIMITS.promo.codeMin) {
      throw new Error('Promo code must be at least 2 characters.');
    }

    const discountType = promo.discountType === 'percent' ? 'percent' : 'flat';
    const rawVal = Math.round(Number(promo.discountValue) || 1);
    const discountValue =
      discountType === 'percent'
        ? Math.min(BLUEPRINT_LIMITS.promo.maxPercent, Math.max(1, rawVal))
        : Math.min(100000, Math.max(1, rawVal));
    const minOrderAmount = Math.min(100000, Math.max(0, Math.round(Number(promo.minOrderAmount) || 0)));
    const maxDiscountAmount = Math.min(
      100000,
      Math.max(0, Math.round(Number(promo.maxDiscountAmount) || 0))
    );
    const description = promo.description.trim().slice(0, BLUEPRINT_LIMITS.promo.descriptionMax);
    const isActive = Boolean(promo.isActive);

    const promoPath = `promo_codes/${cleanCode}`;
    try {
      if (isEdit && promoCodes.some((p) => p.code === cleanCode)) {
        await updateDoc(doc(db, 'promo_codes', cleanCode), {
          discountType,
          discountValue,
          minOrderAmount,
          maxDiscountAmount,
          description,
          isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'promo_codes', cleanCode), {
          code: cleanCode,
          discountType,
          discountValue,
          minOrderAmount,
          maxDiscountAmount,
          description,
          isActive,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, promoPath);
    }
  };

  const deletePromoCode = async (code: string) => {
    const cleanCode = code.trim().toUpperCase().slice(0, BLUEPRINT_LIMITS.promo.codeMax);
    const promoPath = `promo_codes/${cleanCode}`;
    try {
      await deleteDoc(doc(db, 'promo_codes', cleanCode));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, promoPath);
    }
  };

  const seedDefaultPromoCodes = async (): Promise<number> => {
    if (!user || !user.emailVerified) {
      throw new Error('Admin sign-in required to seed promo codes.');
    }
    const { DEFAULT_PROMO_CODES } = await import('../data/storeData');
    let count = 0;
    for (const promo of DEFAULT_PROMO_CODES) {
      if (promoCodes.some((existingPromo) => existingPromo.code === promo.code)) continue;
      await savePromoCode(promo, false);
      count += 1;
    }
    return count;
  };

  const saveListingDetails = async (book: BookItem, changes: ListingDetails) => {
    if (!user?.emailVerified || !isAdmin) throw new ListingError('Sign in with a verified store admin account.');
    const ref = doc(db, 'books', book.id);
    try {
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) throw new ListingError('This listing no longer exists. Refresh the catalogue.');
        const patch = listingPatch(book, changes, snapshot.data());
        if (Object.keys(patch).length) transaction.update(ref, { ...patch, updatedAt: serverTimestamp() });
      });
    } catch (err) {
      if (err instanceof ListingError) throw err;
      if ((err as {code?:string})?.code === 'permission-denied')
        throw new ListingError('Save denied. Check your store admin access and sign in again.');
      throw new ListingError('Could not save. Check your connection and retry.');
    }
  };

  const saveBook = async (entry: BookItem, isEdit: boolean, asset?: BookAssetRecord) => {
    if (!user || !user.emailVerified) {
      throw new Error('Please sign in with a verified admin account.');
    }

    const cleanId = entry.id.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, BLUEPRINT_LIMITS.book.idMax);
    const cleanTitle = entry.title.trim().slice(0, BLUEPRINT_LIMITS.book.titleMax);
    const rawPayu = normalizeHttpsUrl(entry.payuUrl || '').slice(0, BLUEPRINT_LIMITS.book.payuUrlMax);
    const cleanPayu = BLUEPRINT_LIMITS.book.payuUrlPattern.test(rawPayu) ? rawPayu : '';
    const rawPdfUrl = (drivePdfViewUrl(entry.pdfUrl || '') || normalizeHttpsUrl(entry.pdfUrl || '')).slice(0, BLUEPRINT_LIMITS.book.pdfUrlMax);
    const cleanPdfUrl = BLUEPRINT_LIMITS.book.pdfUrlPattern.test(rawPdfUrl) ? rawPdfUrl : '';
    const rawSamplePdfUrl = (drivePdfViewUrl(entry.samplePdfUrl || '') || normalizeHttpsUrl(entry.samplePdfUrl || '')).slice(
      0,
      BLUEPRINT_LIMITS.book.samplePdfUrlMax
    );
    const cleanSamplePdfUrl = BLUEPRINT_LIMITS.book.samplePdfUrlPattern.test(rawSamplePdfUrl)
      ? rawSamplePdfUrl
      : '';
    const rawSampleThumbUrl = normalizeHttpsUrl(entry.sampleThumbnailUrl || '').slice(
      0,
      BLUEPRINT_LIMITS.book.sampleThumbnailUrlMax
    );
    const inlineCover = entry.sampleThumbnailUrl || '';
    const cleanSampleThumbUrl = isInlineBookCover(inlineCover)
      ? inlineCover
      : BLUEPRINT_LIMITS.book.sampleThumbnailUrlPattern.test(rawSampleThumbUrl) ? rawSampleThumbUrl : '';
    const rawSampleStoragePath = String(entry.sampleStoragePath || '').slice(
      0,
      BLUEPRINT_LIMITS.book.sampleStoragePathMax
    );
    const cleanSampleStoragePath = BLUEPRINT_LIMITS.book.sampleStoragePathPattern.test(
      rawSampleStoragePath
    )
      ? rawSampleStoragePath
      : '';
    const cleanDesc = entry.description.trim().slice(0, BLUEPRINT_LIMITS.book.descriptionMax);
    const resolvedAccessType = resolveBookAccessType(entry);
    if ([entry.pdfUrl, asset?.driveWebViewLink, asset?.pdfUrl, asset?.alternativeDeliveryUrl,
         entry.previewPdfUrl, entry.samplePdfUrl].some(url => placeholder(url || ''))) {
      throw new Error('Replace the sample YOUR_FILE_ID with a real PDF link.');
    }
    if (resolvedAccessType === 'free' && entry.isPublished !== false && !cleanPdfUrl && !cleanSampleStoragePath) {
      throw new Error('Add a public PDF link before publishing this free edition.');
    }
    const numPrice =
      resolvedAccessType === 'free'
        ? 0
        : Math.min(100000, Math.max(1, Math.round(Number(entry.price) || 1)));
    const rawMrp = Math.round(Number(entry.mrp) || 0);
    const numMrp =
      resolvedAccessType === 'free'
        ? 0
        : Math.min(100000, Math.max(1, rawMrp > numPrice ? rawMrp : Math.round(numPrice * 1.8)));
    const resolvedPaymentTier = priceTier(numPrice);
    const numRating = Math.min(5, Math.max(1, Number(entry.rating) || 4.8));
    const numPages = Math.min(20000, Math.max(1, Math.round(Number(entry.pages) || 1)));
    const existingAsset = bookAssets[cleanId];
    const hasDigitalFile = Boolean(
      entry.hasDigitalFile ||
        cleanPdfUrl ||
        existingAsset?.pdfUrl ||
        existingAsset?.storagePath
    );

    const sanitizeOptionalString = (val: string | undefined, maxLen: number) =>
      typeof val === 'string' && val.trim() ? val.trim().slice(0, maxLen) : undefined;
    const sanitizeOptionalList = (val: string[] | undefined, maxItems: number, maxLen: number) =>
      Array.isArray(val) && val.length > 0
        ? Array.from(
            new Set(
              val
                .filter((s): s is string => typeof s === 'string')
                .map((s) => s.trim().slice(0, maxLen))
                .filter(Boolean)
            )
          ).slice(0, maxItems)
        : undefined;

    const cleanSubtitle = sanitizeOptionalString(entry.subtitle, BLUEPRINT_LIMITS.book.subtitleMax);
    const cleanAuthor = sanitizeOptionalString(entry.author, BLUEPRINT_LIMITS.book.authorMax);
    const cleanPublisher = sanitizeOptionalString(entry.publisher, BLUEPRINT_LIMITS.book.publisherMax);
    const cleanLanguage = sanitizeOptionalString(entry.language, BLUEPRINT_LIMITS.book.languageMax);
    const cleanSubcategory = sanitizeOptionalString(entry.subcategory, BLUEPRINT_LIMITS.book.subcategoryMax);
    const cleanShortDescription = sanitizeOptionalString(
      entry.shortDescription,
      BLUEPRINT_LIMITS.book.shortDescriptionMax
    );
    const cleanTags = sanitizeOptionalList(entry.tags, 10, 40);
    const cleanOutcomes = sanitizeOptionalList(entry.learningOutcomes, 8, 160);
    const cleanAudience = sanitizeOptionalList(entry.targetAudience, 8, 120);
    const cleanExams = sanitizeOptionalList(entry.examRelevance, 8, 80);
    const cleanTopics = sanitizeOptionalList(entry.importantTopics, 15, 100);
    const cleanChapters = sanitizeOptionalList(entry.chapters, 30, 120);
    const cleanSeoTitle = sanitizeOptionalString(entry.seoTitle, BLUEPRINT_LIMITS.book.seoTitleMax);
    const cleanSeoDesc = sanitizeOptionalString(entry.seoDescription, BLUEPRINT_LIMITS.book.seoDescriptionMax);
    const rawSlug = sanitizeOptionalString(entry.seoSlug, BLUEPRINT_LIMITS.book.seoSlugMax)
      ?.toLowerCase()
      .replace(/[^a-z0-9\-]+/g, '-')
      .replace(/^-+|-+$/g, '') || undefined;
    const rawHash = sanitizeOptionalString(entry.fileHashSha256, 64)?.toLowerCase();
    const cleanHash =
      rawHash && BLUEPRINT_LIMITS.book.fileHashPattern.test(rawHash) ? rawHash : undefined;
    const cleanFileSize =
      typeof entry.fileSizeBytes === 'number' && entry.fileSizeBytes >= 0
        ? Math.min(BLUEPRINT_LIMITS.book.maxPdfBytes, Math.round(entry.fileSizeBytes))
        : undefined;

    const validDeliveryProviders = ['firebase', 'verified_https', 'manual_authorized', 'none'];
    const validDeliveryStatuses = ['verified', 'pending', 'disabled', 'missing'];
    const validThumbnailSources = ['pdf_first_page', 'custom_cover', 'generated_cover', 'none'];
    const validOverrides = ['inherit', 'on', 'off'];

    const cleanDeliveryProvider =
      typeof entry.deliveryProvider === 'string' && validDeliveryProviders.includes(entry.deliveryProvider)
        ? entry.deliveryProvider
        : undefined;
    const cleanDeliveryStatus =
      typeof entry.deliveryStatus === 'string' && validDeliveryStatuses.includes(entry.deliveryStatus)
        ? entry.deliveryStatus
        : undefined;
    const cleanThumbnailSource =
      typeof entry.thumbnailSource === 'string' && validThumbnailSources.includes(entry.thumbnailSource)
        ? entry.thumbnailSource
        : undefined;
    const rawThumbStoragePath = String(entry.thumbnailStoragePath || '').trim().slice(0, 260);
    const cleanThumbStoragePath =
      rawThumbStoragePath && BLUEPRINT_LIMITS.book.sampleStoragePathPattern.test(rawThumbStoragePath)
        ? rawThumbStoragePath
        : undefined;
    const rawCustomCoverPath = String(entry.customCoverStoragePath || '').trim().slice(0, 260);
    const cleanCustomCoverPath =
      rawCustomCoverPath && BLUEPRINT_LIMITS.book.sampleStoragePathPattern.test(rawCustomCoverPath)
        ? rawCustomCoverPath
        : undefined;
    const rawFirstPageUrl = normalizeHttpsUrl(entry.pdfFirstPageThumbnailUrl || '').slice(
      0,
      BLUEPRINT_LIMITS.book.sampleThumbnailUrlMax
    );
    const cleanFirstPageUrl =
      rawFirstPageUrl && BLUEPRINT_LIMITS.book.sampleThumbnailUrlPattern.test(rawFirstPageUrl)
        ? rawFirstPageUrl
        : undefined;
    const rawPreviewPdfUrl = (drivePdfViewUrl(entry.previewPdfUrl || '') || normalizeHttpsUrl(entry.previewPdfUrl || '')).slice(
      0,
      BLUEPRINT_LIMITS.book.previewPdfUrlMax
    );
    const cleanPreviewPdfUrl =
      resolvedAccessType === 'paid' &&
      rawPreviewPdfUrl &&
      BLUEPRINT_LIMITS.book.previewPdfUrlPattern.test(rawPreviewPdfUrl)
        ? rawPreviewPdfUrl
        : undefined;
    const rawPreviewStoragePath = String(entry.previewStoragePath || '').trim().slice(
      0,
      BLUEPRINT_LIMITS.book.previewStoragePathMax
    );
    const cleanPreviewStoragePath =
      resolvedAccessType === 'paid' &&
      rawPreviewStoragePath &&
      BLUEPRINT_LIMITS.book.previewStoragePathPattern.test(rawPreviewStoragePath)
        ? rawPreviewStoragePath
        : undefined;
    const cleanPreviewPercentage =
      resolvedAccessType === 'paid' && typeof entry.previewPercentage === 'number'
        ? Math.min(10, Math.max(0, Math.round(entry.previewPercentage)))
        : undefined;
    const cleanPreviewPageCount =
      resolvedAccessType === 'paid' && typeof entry.previewPageCount === 'number'
        ? Math.min(2000, Math.max(0, Math.round(entry.previewPageCount)))
        : undefined;
    const cleanPreviewFileSize =
      resolvedAccessType === 'paid' && typeof entry.previewFileSizeBytes === 'number'
        ? Math.min(
            BLUEPRINT_LIMITS.book.maxPreviewPdfBytes,
            Math.max(0, Math.round(entry.previewFileSizeBytes))
          )
        : undefined;
    const cleanBuyNowOverride =
      typeof entry.buyNowOverride === 'string' && validOverrides.includes(entry.buyNowOverride)
        ? entry.buyNowOverride
        : undefined;
    const cleanWhatsappOverride =
      typeof entry.whatsappBookingOverride === 'string' &&
      validOverrides.includes(entry.whatsappBookingOverride)
        ? entry.whatsappBookingOverride
        : undefined;
    const cleanWhatsappMsg =
      typeof entry.whatsappBookingMessage === 'string'
        ? entry.whatsappBookingMessage.trim().slice(0, BLUEPRINT_LIMITS.book.whatsappMessageMax)
        : undefined;

    const optionalFields: Record<string, unknown> = {
      accessType: resolvedAccessType,
      paymentTier: resolvedPaymentTier,
      totalPages: Math.min(20000, Math.max(1, Math.round(Number(entry.totalPages || numPages)))),
      ...(cleanPreviewPercentage !== undefined ? { previewPercentage: cleanPreviewPercentage } : {}),
      ...(cleanPreviewPageCount !== undefined ? { previewPageCount: cleanPreviewPageCount } : {}),
      ...(entry.previewPdfUrl !== undefined ? { previewPdfUrl: cleanPreviewPdfUrl || '' } : {}),
      ...(cleanPreviewStoragePath ? { previewStoragePath: cleanPreviewStoragePath } : {}),
      ...(cleanPreviewFileSize !== undefined ? { previewFileSizeBytes: cleanPreviewFileSize } : {}),
      ...(typeof entry.freeDownloadConfirmedByAdmin === 'boolean'
        ? { freeDownloadConfirmedByAdmin: entry.freeDownloadConfirmedByAdmin }
        : {}),
      ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
      ...(cleanAuthor ? { author: cleanAuthor } : {}),
      ...(cleanPublisher ? { publisher: cleanPublisher } : {}),
      ...(cleanLanguage ? { language: cleanLanguage } : {}),
      ...(cleanSubcategory ? { subcategory: cleanSubcategory } : {}),
      ...(cleanTags ? { tags: cleanTags } : {}),
      ...(cleanShortDescription ? { shortDescription: cleanShortDescription } : {}),
      ...(cleanOutcomes ? { learningOutcomes: cleanOutcomes } : {}),
      ...(cleanAudience ? { targetAudience: cleanAudience } : {}),
      ...(Array.isArray(entry.examRelevance) ? { examRelevance: cleanExams ?? [] } : {}),
      ...(cleanTopics ? { importantTopics: cleanTopics } : {}),
      ...(cleanChapters ? { chapters: cleanChapters } : {}),
      ...(cleanSeoTitle ? { seoTitle: cleanSeoTitle } : {}),
      ...(cleanSeoDesc ? { seoDescription: cleanSeoDesc } : {}),
      ...(rawSlug ? { seoSlug: rawSlug } : {}),
      ...(cleanHash ? { fileHashSha256: cleanHash } : {}),
      ...(cleanFileSize !== undefined ? { fileSizeBytes: cleanFileSize } : {}),
      ...(typeof entry.firebaseDeliveryEnabled === 'boolean'
        ? { firebaseDeliveryEnabled: entry.firebaseDeliveryEnabled }
        : {}),
      ...(cleanDeliveryProvider ? { deliveryProvider: cleanDeliveryProvider } : {}),
      ...(cleanDeliveryStatus ? { deliveryStatus: cleanDeliveryStatus } : {}),
      ...(cleanThumbnailSource ? { thumbnailSource: cleanThumbnailSource } : {}),
      ...(cleanThumbStoragePath ? { thumbnailStoragePath: cleanThumbStoragePath } : {}),
      ...(cleanCustomCoverPath ? { customCoverStoragePath: cleanCustomCoverPath } : {}),
      ...(cleanFirstPageUrl ? { pdfFirstPageThumbnailUrl: cleanFirstPageUrl } : {}),
      ...(cleanBuyNowOverride ? { buyNowOverride: cleanBuyNowOverride } : {}),
      ...(cleanWhatsappOverride ? { whatsappBookingOverride: cleanWhatsappOverride } : {}),
      ...(cleanWhatsappMsg !== undefined ? { whatsappBookingMessage: cleanWhatsappMsg } : {}),
    };

    const bookPath = `books/${cleanId}`;
    try {
      const batch = writeBatch(db);
      const bookRef = doc(db, 'books', cleanId);
      if (asset) {
        if (asset.bookId !== cleanId) throw new Error('PDF asset belongs to a different book.');
        await saveBookAsset(asset, batch);
      }
      if (isEdit && firestoreBooks.some((b) => b.id === cleanId)) {
        batch.update(bookRef, {
          title: cleanTitle,
          category: entry.category,
          price: numPrice,
          mrp: numMrp,
          rating: numRating,
          pages: numPages,
          theme: entry.theme,
          payuUrl: cleanPayu,
          pdfUrl: cleanPdfUrl,
          hasDigitalFile,
          samplePdfUrl: cleanSamplePdfUrl,
          sampleThumbnailUrl: cleanSampleThumbUrl,
          sampleStoragePath: cleanSampleStoragePath,
          description: cleanDesc,
          ...optionalFields,
          isPublished: entry.isPublished ?? true,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(bookRef, {
          id: cleanId,
          title: cleanTitle,
          category: entry.category,
          price: numPrice,
          mrp: numMrp,
          rating: numRating,
          pages: numPages,
          theme: entry.theme,
          payuUrl: cleanPayu,
          pdfUrl: cleanPdfUrl,
          hasDigitalFile,
          samplePdfUrl: cleanSamplePdfUrl,
          sampleThumbnailUrl: cleanSampleThumbUrl,
          sampleStoragePath: cleanSampleStoragePath,
          description: cleanDesc,
          ...optionalFields,
          isPublished: entry.isPublished ?? true,
          download_count: Math.max(0, Math.round(Number(entry.download_count) || 0)),
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, bookPath);
    }
  };

  const saveBookAsset = async (asset: BookAssetRecord, batch?: WriteBatch) => {
    if (!user || !user.emailVerified) {
      throw new Error('Please sign in with a verified admin account.');
    }

    const cleanId = asset.bookId
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '-')
      .slice(0, BLUEPRINT_LIMITS.book.idMax);
    const rawPdfUrl = (downloadAddress(asset.pdfUrl || '') || normalizeHttpsUrl(asset.pdfUrl || '')).slice(0, BLUEPRINT_LIMITS.bookAsset.pdfUrlMax);
    const cleanPdfUrl = BLUEPRINT_LIMITS.bookAsset.pdfUrlPattern.test(rawPdfUrl) ? rawPdfUrl : '';
    const rawStoragePath = (asset.storagePath || '').trim().slice(0, BLUEPRINT_LIMITS.bookAsset.storagePathMax);
    const cleanStoragePath = BLUEPRINT_LIMITS.bookAsset.storagePathPattern.test(rawStoragePath)
      ? rawStoragePath
      : '';
    const maxDownloads = Math.min(
      BLUEPRINT_LIMITS.bookAsset.maxDownloadsCap,
      Math.max(1, Math.round(Number(asset.maxDownloads) || BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads))
    );
    const rawHash =
      typeof (asset.originalSha256 || asset.fileHashSha256) === 'string'
        ? String(asset.originalSha256 || asset.fileHashSha256).trim().toLowerCase()
        : '';
    const cleanHash = rawHash && BLUEPRINT_LIMITS.book.fileHashPattern.test(rawHash) ? rawHash : '';
    const rawFirebasePath = (asset.firebaseStoragePath || cleanStoragePath || '')
      .trim()
      .slice(0, BLUEPRINT_LIMITS.bookAsset.storagePathMax);
    const cleanFirebasePath = BLUEPRINT_LIMITS.bookAsset.storagePathPattern.test(rawFirebasePath)
      ? rawFirebasePath
      : '';
    const cleanDriveFileId =
      typeof asset.driveFileId === 'string' &&
      BLUEPRINT_LIMITS.bookAsset.driveIdPattern.test(asset.driveFileId.trim())
        ? asset.driveFileId.trim()
        : '';
    const cleanDriveFolderId =
      typeof asset.driveFolderId === 'string' &&
      BLUEPRINT_LIMITS.bookAsset.driveIdPattern.test(asset.driveFolderId.trim())
        ? asset.driveFolderId.trim()
        : '';
    const cleanDriveWebViewLink =
      typeof asset.driveWebViewLink === 'string' &&
      BLUEPRINT_LIMITS.bookAsset.driveWebViewPattern.test(asset.driveWebViewLink.trim())
        ? asset.driveWebViewLink.trim().slice(0, 500)
        : '';

    const rawAltUrl = (downloadAddress(asset.alternativeDeliveryUrl || '') || normalizeHttpsUrl(asset.alternativeDeliveryUrl || '')).slice(
      0,
      BLUEPRINT_LIMITS.bookAsset.pdfUrlMax
    );
    const altSyntax = rawAltUrl ? validateAlternativeDeliveryUrlSyntax(rawAltUrl) : { valid: false };
    const cleanAltUrl =
      rawAltUrl && altSyntax.valid && BLUEPRINT_LIMITS.bookAsset.pdfUrlPattern.test(rawAltUrl)
        ? rawAltUrl
        : '';

    const assetPath = `book_assets/${cleanId}`;
    try {
      const assetRef = doc(db, 'book_assets', cleanId);
      const data = {
        bookId: cleanId,
        pdfUrl: cleanPdfUrl,
        storagePath: cleanStoragePath || cleanFirebasePath,
        maxDownloads,
        ...(cleanHash ? { fileHashSha256: cleanHash, originalSha256: cleanHash } : {}),
        ...(cleanDriveFileId ? { driveFileId: cleanDriveFileId } : {}),
        ...(cleanDriveFolderId ? { driveFolderId: cleanDriveFolderId } : {}),
        ...(cleanDriveWebViewLink ? { driveWebViewLink: cleanDriveWebViewLink } : {}),
        ...(asset.driveUploadStatus ? { driveUploadStatus: asset.driveUploadStatus } : {}),
        ...(asset.driveUploadedAt ? { driveUploadedAt: asset.driveUploadedAt.slice(0, 64) } : {}),
        ...(cleanFirebasePath ? { firebaseStoragePath: cleanFirebasePath } : {}),
        ...(asset.firebaseUploadStatus ? { firebaseUploadStatus: asset.firebaseUploadStatus } : {}),
        ...(asset.firebaseUploadedAt
          ? { firebaseUploadedAt: asset.firebaseUploadedAt.slice(0, 64) }
          : {}),
        ...(typeof asset.fileSize === 'number' && asset.fileSize >= 0
          ? { fileSize: Math.min(BLUEPRINT_LIMITS.book.maxPdfBytes, Math.round(asset.fileSize)) }
          : {}),
        ...(asset.mimeType ? { mimeType: 'application/pdf' } : {}),
        ...(asset.syncStatus ? { syncStatus: asset.syncStatus } : {}),
        ...(asset.lastSyncError ? { lastSyncError: asset.lastSyncError.slice(0, 300) } : {}),
        ...(typeof asset.firebaseDeliveryEnabled === 'boolean'
          ? { firebaseDeliveryEnabled: asset.firebaseDeliveryEnabled }
          : {}),
        ...(asset.deliveryProvider ? { deliveryProvider: asset.deliveryProvider } : {}),
        ...(asset.deliveryStatus ? { deliveryStatus: asset.deliveryStatus } : {}),
        ...(cleanAltUrl ? { alternativeDeliveryUrl: cleanAltUrl } : {}),
        ...(typeof asset.alternativeUrlVerified === 'boolean'
          ? { alternativeUrlVerified: Boolean(cleanAltUrl && asset.alternativeUrlVerified) }
          : {}),
        ...(asset.alternativeUrlVerifiedAt
          ? { alternativeUrlVerifiedAt: asset.alternativeUrlVerifiedAt.slice(0, 64) }
          : {}),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (batch) {
        batch.set(assetRef, data);
        return;
      }
      await setDoc(assetRef, data);

      if (firestoreBooks.some((b) => b.id === cleanId)) {
        const hasVerifiedSource = Boolean(
          cleanStoragePath ||
            cleanFirebasePath ||
            (cleanAltUrl && asset.alternativeUrlVerified) ||
            (asset.deliveryProvider === 'manual_authorized' && asset.firebaseDeliveryEnabled === false) ||
            cleanDriveWebViewLink || cleanPdfUrl
        );
        await updateDoc(doc(db, 'books', cleanId), {
          hasDigitalFile: hasVerifiedSource,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, assetPath);
    }
  };

  const migrateLegacyBookAssets = async (): Promise<{
    migratedCount: number;
    skippedCount: number;
  }> => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required for migration.');
    }

    let migratedCount = 0;
    let skippedCount = 0;
    for (const book of firestoreBooks) {
      if (book.accessType === 'free' && drivePdfViewUrl(book.pdfUrl || '')) continue;
      const legacyUrl = normalizeHttpsUrl(book.pdfUrl || '').slice(
        0,
        BLUEPRINT_LIMITS.bookAsset.pdfUrlMax
      );
      if (!legacyUrl || !BLUEPRINT_LIMITS.bookAsset.pdfUrlPattern.test(legacyUrl)) {
        skippedCount += 1;
        continue;
      }

      const assetRef = doc(db, 'book_assets', book.id);
      const { exists } = await resolveDocExistenceOfflineSafe({
        knownExists: Boolean(bookAssets[book.id]),
        fetchServer: () => getDoc(assetRef),
        fetchCache: () => getDocFromCache(assetRef),
      });
      if (!exists) {
        await setDoc(assetRef, {
          bookId: book.id,
          pdfUrl: legacyUrl,
          storagePath: '',
          maxDownloads: BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'books', book.id), {
          hasDigitalFile: true,
          updatedAt: serverTimestamp(),
        });
        migratedCount += 1;
      } else {
        skippedCount += 1;
      }
    }
    return { migratedCount, skippedCount };
  };

  const incrementBookDownloadCount = async (bookId: string, activeUser?: User) => {
    const resolvedUser = activeUser ?? user;
    if (!resolvedUser || !resolvedUser.emailVerified) {
      return;
    }

    const cleanId = bookId
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '-')
      .slice(0, BLUEPRINT_LIMITS.book.idMax);
    if (!cleanId || cleanId.startsWith('custom-')) {
      return;
    }
    if (!firestoreBooks.some((b) => b.id === cleanId)) {
      return;
    }

    try {
      await updateDoc(doc(db, 'books', cleanId), {
        download_count: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn(`Could not increment download_count for book ${cleanId}:`, err);
    }
  };

  const deleteBook = async (bookId: string) => {
    const bookPath = `books/${bookId}`;
    try {
      await deleteDoc(doc(db, 'books', bookId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, bookPath);
    }
  };

  const toggleBookPublished = async (book: BookItem) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required.');
    }
    const nextPublished = !(book.isPublished ?? true);
    await saveBook({ ...book, isPublished: nextPublished }, true);
  };

  const seedDefaultBooks = async (): Promise<number> => {
    if (!user || !user.emailVerified) {
      throw new Error('Admin sign-in required to seed catalog.');
    }
    let count = 0;
    for (const book of DEFAULT_BOOKS) {
      if (firestoreBooks.some((existingBook) => existingBook.id === book.id)) continue;
      await saveBook({ ...book, isPublished: true }, false);
      count += 1;
    }
    return count;
  };

  const savePaymentSettings = async (settings: PaymentSettings) => {
    if (!user || !user.emailVerified) {
      throw new Error('Please sign in with an admin account.');
    }
    const cleanUpi = settings.upiId.trim().slice(0, BLUEPRINT_LIMITS.payment.upiIdMax);
    const cleanMerchant =
      settings.merchantName.trim().slice(0, BLUEPRINT_LIMITS.payment.merchantNameMax) ||
      DEFAULT_PAYMENT_SETTINGS.merchantName;
    const cleanPayu = normalizeHttpsUrl(settings.defaultPayuUrl).slice(
      0,
      BLUEPRINT_LIMITS.payment.defaultPayuUrlMax
    );
    const cleanWa =
      settings.whatsappNumber.replace(/\D/g, '').slice(0, BLUEPRINT_LIMITS.payment.whatsappMax) ||
      DEFAULT_PAYMENT_SETTINGS.whatsappNumber;
    const rawBizWa = (settings.whatsappBusinessNumber || settings.whatsappNumber || '')
      .replace(/\D/g, '')
      .slice(0, BLUEPRINT_LIMITS.payment.whatsappMax);
    const cleanBizWa = rawBizWa.length >= 10 ? rawBizWa : cleanWa;
    const cleanDefaultMsg =
      (settings.defaultWhatsappMessage || DEFAULT_WHATSAPP_BOOKING_TEMPLATE)
        .trim()
        .slice(0, BLUEPRINT_LIMITS.payment.defaultWhatsappMessageMax) ||
      DEFAULT_WHATSAPP_BOOKING_TEMPLATE;

    const configPath = 'store_config/payment';
    try {
      await setDoc(doc(db, 'store_config', 'payment'), {
        upiId: cleanUpi,
        merchantName: cleanMerchant,
        defaultPayuUrl: cleanPayu,
        whatsappNumber: cleanWa,
        buyNowEnabled: settings.buyNowEnabled !== false,
        whatsappBookingEnabled: settings.whatsappBookingEnabled !== false,
        whatsappBusinessNumber: cleanBizWa,
        defaultWhatsappMessage: cleanDefaultMsg,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, configPath);
    }
  };

  const saveSiteFeatures = async (features: SiteFeatureSettings) => {
    if (!user || !user.emailVerified) {
      throw new Error('Please sign in with an admin account.');
    }
    const clean: Record<string, boolean> = {};
    for (const key of SITE_FEATURE_KEYS) {
      clean[key] = features[key] !== false;
    }
    const configPath = 'store_config/features';
    try {
      await setDoc(doc(db, 'store_config', 'features'), {
        ...clean,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, configPath);
    }
  };

  const requestProtectedDownloadUrl = async (
    orderId: string,
    bookId?: string
  ): Promise<{ downloadUrl: string; expiresAt?: string; source: 'signed_url' | 'order_link' }> => {
    if (!user || !user.emailVerified) {
      throw new Error('Please sign in with your verified Google account to download.');
    }

    const matchingOrder = orders.find((o) => o.orderId === orderId) || null;
    const eligibility = evaluateOrderDownloadEligibility({
      requesterUid: user.uid,
      emailVerified: Boolean(user.emailVerified),
      isAdmin,
      order: matchingOrder,
      requestedBookId: bookId,
    });
    if (!eligibility.allowed || !matchingOrder) {
      throw new Error(eligibility.reason || 'Order is not eligible for PDF download.');
    }

    const cleanUrl = orderAddress(matchingOrder.pdfDeliveryLink || '', matchingOrder.items.length);
    if (!cleanUrl) {
      throw new Error('Delivery link missing. Contact support with order ' + orderId + ' for the complete order link.');
    }

    return {
      downloadUrl: cleanUrl,
      source: 'order_link',
    };
  };

  const requestFreeBookDownload = async (
    book: BookItem
  ): Promise<{ downloadUrl: string; fileName: string; remainingInWindow?: number }> => {
    if (book.isPublished === false) {
      throw new Error('This PDF is not published for public download.');
    }
    if (resolveBookAccessType(book) !== 'free') {
      throw new Error('Paid PDFs require verified purchase before downloading.');
    }

    const sourceUrl = book.pdfUrl || '';
    let downloadUrl = downloadAddress(sourceUrl);

    if (!downloadUrl) {
      const storagePath = (book.sampleStoragePath || '').trim();
      if (storagePath) {
        try {
          downloadUrl = await getDownloadURL(ref(storage, storagePath));
        } catch {
          // Handled below with actionable message
        }
      }
    }

    if (!downloadUrl) {
      throw new Error(
        'No free PDF download link is configured for this edition yet. Ask the store owner to attach a direct PDF link.'
      );
    }

    if (user && user.emailVerified) {
      incrementBookDownloadCount(book.id).catch(() => {});
    }

    const safeFileName = `${book.id.replace(/[^a-zA-Z0-9_\-]/g, '_') || 'bikram-pdf'}.pdf`;
    return {
      downloadUrl,
      fileName: safeFileName,
    };
  };

  const createOrder = async (
    order: OrderRecord & { checkoutMode?: 'hosted_payu' | 'standard' }
  ): Promise<OrderRecord> => {
    if (!user || !user.emailVerified) {
      throw new Error('Please sign in with Google to confirm your order.');
    }

    const catalogSource = firestoreBooks.length > 0 ? firestoreBooks : books;
    for (const item of order.items) {
      const catalogBook = catalogSource.find((b) => b.id === item.id);
      if (catalogBook && catalogBook.hasDigitalFile === false && !catalogBook.pdfUrl) {
        throw new Error('This PDF is pending. Please remove it before checkout.');
      }
      if (catalogBook && resolveBookAccessType(catalogBook) === 'free') {
        throw new Error(
          `"${catalogBook.title}" is a Free PDF and cannot be purchased through paid checkout. Use Download Free PDF instead.`
        );
      }
    }

    if (order.paymentMethod === 'WhatsApp') {
      if (paymentSettings.whatsappBookingEnabled === false) {
        throw new Error('WhatsApp Booking is currently disabled by the store administrator.');
      }
    } else {
      if (paymentSettings.buyNowEnabled === false) {
        throw new Error(
          'Online Buy Now checkout is currently paused by the store administrator.'
        );
      }
      for (const item of order.items) {
        const catalogBook = catalogSource.find((b) => b.id === item.id);
        if (catalogBook) {
          const eff = resolveEffectivePaymentOptions(catalogBook, paymentSettings);
          if (!eff.buyNowEnabled) {
            throw new Error(
              eff.buyNowBlockedReason ||
                `Online Buy Now is not currently enabled for "${catalogBook.title}".`
            );
          }
        }
      }
    }

    if (order.idempotencyKey) {
      const existingIdempotent = orders.find((o) => o.idempotencyKey === order.idempotencyKey);
      if (existingIdempotent) {
        return existingIdempotent;
      }
    }

    const cleanUtrReference = order.utrReference
      .trim()
      .slice(0, BLUEPRINT_LIMITS.order.utrMax);

    if (
      order.checkoutMode !== 'hosted_payu' &&
      order.paymentMethod !== 'WhatsApp' &&
      cleanUtrReference.length >= 6
    ) {
      const duplicateOrder = orders.find(
        (o) =>
          o.utrReference === cleanUtrReference &&
          o.status !== 'cancelled' &&
          o.paymentStatus !== 'failed'
      );
      if (duplicateOrder) {
        throw new Error(
          `Payment reference "${cleanUtrReference}" was already used on order ${duplicateOrder.orderId}.`
        );
      }
    }

    const authoritativeCatalog = firestoreBooks.length > 0 ? firestoreBooks : books;
    const basePricing = resolveAuthoritativeOrderPricing({
      requestedItems: order.items,
      catalogBooks: authoritativeCatalog,
      promo: null,
    });

    const rawPromoCode = (order.discountCode || '')
      .trim()
      .toUpperCase()
      .slice(0, BLUEPRINT_LIMITS.promo.codeMax);
    let appliedPromo: PromoCodeRecord | null = null;
    if (
      rawPromoCode.length >= BLUEPRINT_LIMITS.promo.codeMin &&
      BLUEPRINT_LIMITS.promo.codePattern.test(rawPromoCode)
    ) {
      const validation = await validatePromoCode(
        rawPromoCode,
        basePricing.subtotalAmount,
        basePricing.items
      );
      if (validation.valid && validation.promo) {
        appliedPromo = validation.promo;
      }
    }

    const canonicalPricing = resolveAuthoritativeOrderPricing({
      requestedItems: order.items,
      catalogBooks: authoritativeCatalog,
      promo: appliedPromo,
    });

    const cleanCustomerName = order.customerName
      .trim()
      .slice(0, BLUEPRINT_LIMITS.order.customerNameMax);
    const cleanCustomerPhone = order.customerPhone
      .trim()
      .slice(0, BLUEPRINT_LIMITS.order.customerPhoneMax);
    const cleanCustomerEmail = (user.email || '').trim().slice(0, 160);
    const cleanIdempotencyKey =
      order.idempotencyKey && BLUEPRINT_LIMITS.order.idempotencyKeyPattern.test(order.idempotencyKey)
        ? order.idempotencyKey
        : '';
    const initialPaymentStatus: PaymentStatus =
      order.paymentMethod === 'WhatsApp' || order.checkoutMode === 'hosted_payu'
        ? 'unpaid'
        : 'submitted';

    const orderPath = `orders/${order.orderId}`;
    try {
      await setDoc(doc(db, 'orders', order.orderId), {
        orderId: order.orderId,
        userId: user.uid,
        customerName: cleanCustomerName,
        customerPhone: cleanCustomerPhone,
        customerEmail: cleanCustomerEmail,
        paymentMethod: order.paymentMethod,
        paymentStatus: initialPaymentStatus,
        gatewayTxnId: '',
        ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
        utrReference: cleanUtrReference,
        items: canonicalPricing.items,
        subtotalAmount: canonicalPricing.subtotalAmount,
        discountCode: canonicalPricing.discountCode,
        discountAmount: canonicalPricing.discountAmount,
        totalAmount: canonicalPricing.totalAmount,
        status: 'pending_verification',
        pdfDeliveryLink: '',
        downloadCount: 0,
        maxDownloads: BLUEPRINT_LIMITS.order.defaultMaxDownloads,
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        ...order,
        userId: user.uid,
        customerName: cleanCustomerName,
        customerPhone: cleanCustomerPhone,
        customerEmail: cleanCustomerEmail,
        paymentStatus: initialPaymentStatus,
        gatewayTxnId: '',
        ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
        utrReference: cleanUtrReference,
        items: canonicalPricing.items,
        subtotalAmount: canonicalPricing.subtotalAmount,
        discountCode: canonicalPricing.discountCode,
        discountAmount: canonicalPricing.discountAmount,
        totalAmount: canonicalPricing.totalAmount,
        status: 'pending_verification',
        pdfDeliveryLink: '',
        downloadCount: 0,
        maxDownloads: BLUEPRINT_LIMITS.order.defaultMaxDownloads,
        adminNote: '',
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, orderPath);
    }
  };

  const updateOrderFulfillment = async (
    orderId: string,
    payload: {
      status: OrderStatus;
      pdfDeliveryLink: string;
      adminNote: string;
      paymentStatus?: PaymentStatus;
      maxDownloads?: number;
    }
  ) => {
    const cleanNote = payload.adminNote
      .trim()
      .slice(0, BLUEPRINT_LIMITS.order.adminNoteMax);
    const resolvedPaymentStatus: PaymentStatus =
      payload.paymentStatus ||
      (payload.status === 'verified_delivered'
        ? 'verified'
        : payload.status === 'cancelled'
        ? 'refunded'
        : 'submitted');

    const targetOrder = orders.find((order) => order.orderId === orderId);
    let cleanLink = '';
    if (payload.status === 'verified_delivered') {
      if (!targetOrder?.items.length || resolvedPaymentStatus !== 'verified') {
        throw new Error('Verify payment and reload the order before delivery.');
      }
      const count = targetOrder.items.length;
      const asset = bookAssets[targetOrder.items[0].id];
      const explicit = payload.pdfDeliveryLink.trim();
      // A single order URL must cover every item. Never substitute the first book of a bundle.
      const automatic = count === 1 && !asset?.driveWebViewLink && asset?.alternativeUrlVerified &&
        asset.deliveryStatus === 'verified' ? asset.alternativeDeliveryUrl || asset.pdfUrl : '';
      cleanLink = orderAddress(explicit || automatic || '', count);
      if (!cleanLink) throw new Error(count > 1
        ? 'Share one folder containing all purchased PDFs with the buyer and paste its HTTPS folder link.'
        : 'Share the PDF with the buyer and paste the real delivery URL before marking it delivered.');
    }

    const orderPath = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: payload.status,
        paymentStatus: resolvedPaymentStatus,
        ...(resolvedPaymentStatus === 'verified' ? { paymentVerifiedAt: serverTimestamp() } : {}),
        pdfDeliveryLink: cleanLink,
        ...(typeof payload.maxDownloads === 'number'
          ? {
              maxDownloads: Math.min(
                BLUEPRINT_LIMITS.order.maxAllowedDownloads,
                Math.max(1, Math.round(payload.maxDownloads))
              ),
            }
          : {}),
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, orderPath);
    }
  };

  const cancelOwnOrder = async (orderId: string) => {
    const orderPath = `orders/${orderId}`;
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, orderPath);
    }
  };

  const grantAdminAccess = async (uid: string, email: string) => {
    if (!isBootstrappedAdmin) {
      throw new Error('Only the primary store owner can grant admin privileges.');
    }
    const cleanUid = uid.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!BLUEPRINT_LIMITS.book.idPattern.test(cleanUid) || cleanUid.length < 2) {
      throw new Error('Enter a valid Firebase Auth UID.');
    }
    if (!BLUEPRINT_LIMITS.subscriber.emailPattern.test(cleanEmail)) {
      throw new Error('Enter a valid email address.');
    }

    const adminPath = `admins/${cleanUid}`;
    try {
      await setDoc(doc(db, 'admins', cleanUid), {
        uid: cleanUid,
        email: cleanEmail,
        grantedAt: serverTimestamp(),
      });
      const userRef = doc(db, 'users', cleanUid);
      const userRes = await fetchDocWithOfflineFallback(
        () => getDoc(userRef),
        () => getDocFromCache(userRef)
      );
      if (userRes.snapshot?.exists()) {
        await updateDoc(userRef, {
          role: 'admin',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, adminPath);
    }
  };

  const revokeAdminAccess = async (uid: string) => {
    if (!isBootstrappedAdmin) {
      throw new Error('Only the primary store owner can revoke admin privileges.');
    }
    const cleanUid = uid.trim();
    if (!cleanUid) return;

    const adminPath = `admins/${cleanUid}`;
    try {
      await deleteDoc(doc(db, 'admins', cleanUid));
      const userRef = doc(db, 'users', cleanUid);
      const userRes = await fetchDocWithOfflineFallback(
        () => getDoc(userRef),
        () => getDocFromCache(userRef)
      );
      if (userRes.snapshot?.exists()) {
        await updateDoc(userRef, {
          role: 'customer',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, adminPath);
    }
  };

  const subscribeNewsletter = async (email: string, activeUser?: User) => {
    const resolvedUser = activeUser ?? user;
    if (!resolvedUser || !resolvedUser.emailVerified) {
      throw new Error('Google verification required to subscribe.');
    }

    const cleanEmail = email.trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.subscriber.emailMax);
    const subPath = `subscribers/${resolvedUser.uid}`;
    try {
      await setDoc(doc(db, 'subscribers', resolvedUser.uid), {
        userId: resolvedUser.uid,
        email: cleanEmail,
        subscribedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, subPath);
    }
  };

  const unsubscribeNewsletter = async () => {
    if (!user || !user.emailVerified) return;
    const subPath = `subscribers/${user.uid}`;
    try {
      await deleteDoc(doc(db, 'subscribers', user.uid));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, subPath);
    }
  };

  const removeSubscriber = async (subscriberId: string) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required.');
    }
    const cleanId = subscriberId.trim().slice(0, 128);
    const subPath = `subscribers/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'subscribers', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, subPath);
    }
  };

  const submitReview = async (
    bookId: string,
    rating: number,
    comment: string,
    activeUser?: User
  ) => {
    const resolvedUser = activeUser ?? user;
    if (!resolvedUser || !resolvedUser.emailVerified) {
      throw new Error('Please sign in with a verified Google account to submit a review.');
    }

    const cleanBookId = bookId
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '-')
      .slice(0, BLUEPRINT_LIMITS.book.idMax);
    const reviewId = `${resolvedUser.uid}_${cleanBookId}`.slice(
      0,
      BLUEPRINT_LIMITS.review.reviewIdMax
    );
    const cleanUserName =
      (resolvedUser.displayName || resolvedUser.email?.split('@')[0] || 'Customer')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.review.userNameMax) || 'Customer';
    const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    const cleanComment = comment.trim().slice(0, BLUEPRINT_LIMITS.review.commentMax);
    if (cleanComment.length < BLUEPRINT_LIMITS.review.commentMin) {
      throw new Error(`Review must be at least ${BLUEPRINT_LIMITS.review.commentMin} characters.`);
    }

    const reviewRef = doc(db, 'reviews', reviewId);
    const reviewPath = `reviews/${reviewId}`;
    const knownReviewExists = allReviews.some((r) => r.reviewId === reviewId);
    try {
      const { exists } = await resolveDocExistenceOfflineSafe({
        knownExists: knownReviewExists,
        fetchServer: () => getDoc(reviewRef),
        fetchCache: () => getDocFromCache(reviewRef),
      });
      if (exists) {
        await updateDoc(reviewRef, {
          userName: cleanUserName,
          rating: cleanRating,
          comment: cleanComment,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(reviewRef, {
          reviewId,
          bookId: cleanBookId,
          userId: resolvedUser.uid,
          userName: cleanUserName,
          rating: cleanRating,
          comment: cleanComment,
          isVisible: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, reviewPath);
    }
  };

  const moderateReview = async (reviewId: string, isVisible: boolean) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required.');
    }
    const cleanReviewId = reviewId.trim().slice(0, BLUEPRINT_LIMITS.review.reviewIdMax);
    const reviewPath = `reviews/${cleanReviewId}`;
    try {
      await updateDoc(doc(db, 'reviews', cleanReviewId), {
        isVisible: Boolean(isVisible),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, reviewPath);
    }
  };

  const deleteReview = async (reviewId: string) => {
    const cleanReviewId = reviewId.trim().slice(0, BLUEPRINT_LIMITS.review.reviewIdMax);
    const reviewPath = `reviews/${cleanReviewId}`;
    try {
      await deleteDoc(doc(db, 'reviews', cleanReviewId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, reviewPath);
    }
  };

  const submitCspEnquiry = async (
    payload: {
      serviceId: string;
      serviceTitle: string;
      customerName: string;
      customerPhone: string;
      notes: string;
    },
    activeUser?: User
  ): Promise<CspEnquiryRecord> => {
    const resolvedUser = activeUser ?? user;
    if (!resolvedUser || !resolvedUser.emailVerified) {
      throw new Error('Please sign in with Google to submit a CSP service enquiry.');
    }

    const cleanName = payload.customerName
      .trim()
      .slice(0, BLUEPRINT_LIMITS.cspEnquiry.customerNameMax);
    const cleanPhone = payload.customerPhone.trim().slice(0, 16);
    const cleanServiceId = payload.serviceId
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '-')
      .slice(0, 64);
    const cleanServiceTitle = payload.serviceTitle
      .trim()
      .slice(0, BLUEPRINT_LIMITS.cspEnquiry.serviceTitleMax);
    const cleanNotes = payload.notes.trim().slice(0, BLUEPRINT_LIMITS.cspEnquiry.notesMax);
    const cleanEmail = (resolvedUser.email || '').trim().slice(0, 160);

    if (cleanName.length < BLUEPRINT_LIMITS.cspEnquiry.customerNameMin) {
      throw new Error('Please enter your full name.');
    }
    if (!BLUEPRINT_LIMITS.cspEnquiry.customerPhonePattern.test(cleanPhone)) {
      throw new Error('Please enter a valid 10–16 digit mobile / WhatsApp number.');
    }
    if (cleanNotes.length < BLUEPRINT_LIMITS.cspEnquiry.notesMin) {
      throw new Error('Please describe the assistance you need (at least 3 characters).');
    }

    const randomDigits = Math.floor(10000000 + Math.random() * 90000000);
    const enquiryId = `CSP-${randomDigits}`;
    const enquiryPath = `csp_enquiries/${enquiryId}`;

    try {
      await setDoc(doc(db, 'csp_enquiries', enquiryId), {
        enquiryId,
        userId: resolvedUser.uid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: cleanEmail,
        serviceId: cleanServiceId,
        serviceTitle: cleanServiceTitle,
        notes: cleanNotes,
        status: 'new',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const nowIso = new Date().toISOString();
      return {
        enquiryId,
        userId: resolvedUser.uid,
        customerName: cleanName,
        customerPhone: cleanPhone,
        customerEmail: cleanEmail,
        serviceId: cleanServiceId,
        serviceTitle: cleanServiceTitle,
        notes: cleanNotes,
        status: 'new',
        adminNote: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, enquiryPath);
    }
  };

  const updateCspEnquiry = async (
    enquiryId: string,
    payload: { status: CspEnquiryStatus; adminNote: string }
  ) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required.');
    }
    const cleanId = enquiryId.trim().slice(0, BLUEPRINT_LIMITS.cspEnquiry.idMax);
    const cleanNote = payload.adminNote.trim().slice(0, BLUEPRINT_LIMITS.cspEnquiry.adminNoteMax);
    const enquiryPath = `csp_enquiries/${cleanId}`;
    try {
      await updateDoc(doc(db, 'csp_enquiries', cleanId), {
        status: payload.status,
        adminNote: cleanNote,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, enquiryPath);
    }
  };

  const deleteCspEnquiry = async (enquiryId: string) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required.');
    }
    const cleanId = enquiryId.trim().slice(0, BLUEPRINT_LIMITS.cspEnquiry.idMax);
    const enquiryPath = `csp_enquiries/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'csp_enquiries', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, enquiryPath);
    }
  };

  const saveHomepageBanner = async (banner: HomepageBannerRecord, isEdit: boolean) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required to manage homepage banners.');
    }

    const limits = BLUEPRINT_LIMITS.homepageBanner;
    const cleanId = banner.bannerId
      .trim()
      .replace(/[^a-zA-Z0-9_\-]/g, '-')
      .slice(0, limits.idMax);
    if (cleanId.length < limits.idMin || !limits.idPattern.test(cleanId)) {
      throw new Error('Banner ID must be 3–64 alphanumeric, hyphen, or underscore characters.');
    }

    const cleanTitle = banner.title.trim().slice(0, limits.titleMax);
    const cleanSubtitle = (banner.subtitle || '').trim().slice(0, limits.subtitleMax);
    const cleanDescription = (banner.description || '').trim().slice(0, limits.descriptionMax);
    const rawImageUrl = (banner.imageUrl || '').trim();
    const inline = isInlineBookCover(rawImageUrl);
    const cleanImagePath = inline ? '' : (banner.imagePath || '').trim().slice(0, limits.imagePathMax);
    const cleanImageUrl = inline ? rawImageUrl : rawImageUrl ? normalizeHttpsUrl(rawImageUrl) : '';
    if (!inline && rawImageUrl && (!cleanImageUrl || cleanImageUrl.length > limits.imageUrlMax)) {
      throw new Error('Choose an image or enter an HTTPS image URL up to 600 characters.');
    }
    const cleanCtaLabel = banner.ctaLabel.trim().slice(0, limits.ctaLabelMax);
    const cleanCtaDestination = banner.ctaDestination.trim().slice(0, limits.ctaDestinationMax);
    const cleanSortOrder = Math.min(
      limits.maxSortOrder,
      Math.max(0, Math.round(Number(banner.sortOrder) || 0))
    );
    const cleanDesktopPosition =
      banner.desktopPosition === 'first' || banner.desktopPosition === 'second'
        ? banner.desktopPosition
        : 'auto';

    if (cleanTitle.length < limits.titleMin) {
      throw new Error('Headline must be at least 2 characters.');
    }
    if (cleanCtaLabel.length < limits.ctaLabelMin) {
      throw new Error('CTA button text must be at least 2 characters.');
    }
    if (!limits.ctaDestinationPattern.test(cleanCtaDestination)) {
      throw new Error('CTA destination must be a valid storefront anchor, filter, or https:// URL.');
    }

    const parseOptionalTimestamp = (val?: string | null): Timestamp | null => {
      if (!val || !val.trim()) return null;
      const ms = Date.parse(val);
      if (!Number.isFinite(ms)) return null;
      return Timestamp.fromMillis(ms);
    };

    const startTs = parseOptionalTimestamp(banner.startAt);
    const endTs = parseOptionalTimestamp(banner.endAt);
    if (startTs && endTs && endTs.toMillis() <= startTs.toMillis()) {
      throw new Error('Schedule end time must be after the start time.');
    }

    const bannerPath = `homepage_banners/${cleanId}`;
    const bannerRef = doc(db, 'homepage_banners', cleanId);

    try {
      if (isEdit) {
        await updateDoc(bannerRef, {
          title: cleanTitle,
          subtitle: cleanSubtitle,
          description: cleanDescription,
          imagePath: cleanImagePath,
          imageUrl: cleanImageUrl,
          ctaLabel: cleanCtaLabel,
          ctaDestination: cleanCtaDestination,
          ...(cleanId.startsWith('referral-') && banner.offerDetails ? {offerDetails:banner.offerDetails} : {}),
          isActive: Boolean(banner.isActive),
          sortOrder: cleanSortOrder,
          desktopPosition: cleanDesktopPosition,
          startAt: startTs,
          endAt: endTs,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(bannerRef, {
          bannerId: cleanId,
          title: cleanTitle,
          subtitle: cleanSubtitle,
          description: cleanDescription,
          imagePath: cleanImagePath,
          imageUrl: cleanImageUrl,
          ctaLabel: cleanCtaLabel,
          ctaDestination: cleanCtaDestination,
          ...(cleanId.startsWith('referral-') && banner.offerDetails ? {offerDetails:banner.offerDetails} : {}),
          isActive: Boolean(banner.isActive),
          sortOrder: cleanSortOrder,
          desktopPosition: cleanDesktopPosition,
          startAt: startTs,
          endAt: endTs,
          createdBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, bannerPath);
    }
  };

  const deleteHomepageBanner = async (bannerId: string) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required.');
    }
    const cleanId = bannerId.trim().slice(0, BLUEPRINT_LIMITS.homepageBanner.idMax);
    const bannerPath = `homepage_banners/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'homepage_banners', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, bannerPath);
    }
  };

  const reorderHomepageBanners = async (orderedBannerIds: string[]) => {
    if (!user || !user.emailVerified || !isAdmin) {
      throw new Error('Admin privileges required.');
    }
    try {
      await Promise.all(
        orderedBannerIds.map((id, idx) =>
          updateDoc(doc(db, 'homepage_banners', id), {
            sortOrder: idx + 1,
            updatedAt: serverTimestamp(),
          })
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'homepage_banners');
    }
  };

  const refreshAdminOverview = async () => {
    // Live Firestore listeners automatically keep admin overview synchronized.
  };

  return (
    <FirebaseContext.Provider
      value={{
        user,
        userProfile,
        authReady,
        isAdmin,
        isBootstrappedAdmin,
        isAppCheckEnabled,
        isCatalogSeeded,
        catalogLoading: !catalogLoaded,
        books,
        bookAssets,
        adminMembers,
        paymentSettings,
        siteFeatures,
        orders,
        paymentEvents,
        paymentTransactions,
        downloadLogs,
        customers,
        allReviews,
        cspEnquiries,
        subscribers,
        priceAlerts,
        priceAlertBookIds,
        promoCodes,
        homepageBanners,
        homepageBannersRulesPending,
        saveHomepageBanner,
        deleteHomepageBanner,
        reorderHomepageBanners,
        userSubscribedEmail,
        wishlistIds,
        cartIds,
        recentlyViewedBooks,
        reviewStatsByBookId,
        recordBookView,
        clearRecentlyViewed,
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
        saveListingDetails,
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
        saveSiteFeatures,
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
        updateCspEnquiry,
        deleteCspEnquiry,
        refreshAdminOverview,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
