export type BookTheme =
  | 'cover-indigo'
  | 'cover-emerald'
  | 'cover-amber'
  | 'cover-slate'
  | 'cover-rose';

export type OrderStatus = 'pending_verification' | 'verified_delivered' | 'cancelled';

export type PaymentStatus = 'unpaid' | 'submitted' | 'verified' | 'failed' | 'refunded';

export type DeliveryProvider =
  | 'firebase'
  | 'verified_https'
  | 'manual_authorized'
  | 'none';

export type DeliveryStatus = 'verified' | 'pending' | 'disabled' | 'missing';

export type ThumbnailSource =
  | 'pdf_first_page'
  | 'custom_cover'
  | 'generated_cover'
  | 'none';

export type ProductToggleOverride = 'inherit' | 'on' | 'off';

export type BookAccessType = 'paid' | 'free';

export interface BookItem {
  id: string;
  title: string;
  category: string;
  accessType?: BookAccessType;
  paymentTier?: BookPaymentTier;
  price: number;
  mrp: number;
  rating: number;
  pages: number;
  totalPages?: number;
  previewPercentage?: number;
  previewPageCount?: number;
  previewPdfUrl?: string;
  previewStoragePath?: string;
  previewFileSizeBytes?: number;
  freeDownloadConfirmedByAdmin?: boolean;
  theme: BookTheme;
  payuUrl: string;
  pdfUrl?: string;
  hasDigitalFile?: boolean;
  firebaseDeliveryEnabled?: boolean;
  deliveryProvider?: DeliveryProvider;
  deliveryStatus?: DeliveryStatus;
  samplePdfUrl?: string;
  sampleThumbnailUrl?: string;
  sampleStoragePath?: string;
  thumbnailSource?: ThumbnailSource;
  thumbnailStoragePath?: string;
  customCoverStoragePath?: string;
  pdfFirstPageThumbnailUrl?: string;
  buyNowOverride?: ProductToggleOverride;
  whatsappBookingOverride?: ProductToggleOverride;
  whatsappBookingMessage?: string;
  description: string;
  subtitle?: string;
  author?: string;
  publisher?: string;
  language?: string;
  subcategory?: string;
  tags?: string[];
  shortDescription?: string;
  learningOutcomes?: string[];
  targetAudience?: string[];
  examRelevance?: string[];
  importantTopics?: string[];
  chapters?: string[];
  seoTitle?: string;
  seoDescription?: string;
  seoSlug?: string;
  fileHashSha256?: string;
  fileSizeBytes?: number;
  isPublished?: boolean;
  download_count?: number;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type ProviderUploadStatus = 'pending' | 'uploading' | 'verified' | 'failed';

export type DualSyncStatus =
  | 'pending'
  | 'validating'
  | 'uploading_drive'
  | 'drive_verified'
  | 'uploading_firebase'
  | 'firebase_verified'
  | 'completed'
  | 'retry_required'
  | 'failed';

export interface BookAssetRecord {
  bookId: string;
  pdfUrl: string;
  storagePath: string;
  maxDownloads: number;
  fileHashSha256?: string;
  firebaseDeliveryEnabled?: boolean;
  deliveryProvider?: DeliveryProvider;
  deliveryStatus?: DeliveryStatus;
  alternativeDeliveryUrl?: string;
  alternativeUrlVerified?: boolean;
  alternativeUrlVerifiedAt?: string;
  driveFileId?: string;
  driveFolderId?: string;
  driveWebViewLink?: string;
  driveUploadStatus?: ProviderUploadStatus;
  driveUploadedAt?: string;
  firebaseStoragePath?: string;
  firebaseUploadStatus?: ProviderUploadStatus;
  firebaseUploadedAt?: string;
  originalSha256?: string;
  fileSize?: number;
  mimeType?: string;
  syncStatus?: DualSyncStatus;
  lastSyncError?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export type StudioProcessingStatus =
  | 'uploaded'
  | 'validating'
  | 'extracting'
  | 'analysing'
  | 'generating_cover'
  | 'draft_ready'
  | 'failed'
  | 'published';

export type StudioSourceType =
  | 'local_upload'
  | 'google_drive'
  | 'dropbox'
  | 'onedrive'
  | 'direct_https';

export interface ProductStudioDraftRecord {
  draftId: string;
  bookId: string;
  operationId?: string;
  status: StudioProcessingStatus;
  syncStatus?: DualSyncStatus;
  sourceType: StudioSourceType;
  sourceUrl?: string;
  firebaseDeliveryEnabled?: boolean;
  deliveryProvider?: DeliveryProvider;
  deliveryStatus?: DeliveryStatus;
  alternativeDeliveryUrl?: string;
  alternativeUrlVerified?: boolean;
  privateStoragePath?: string;
  firebaseStoragePath?: string;
  firebaseUploadStatus?: ProviderUploadStatus;
  firebaseUploadedAt?: string;
  driveFileId?: string;
  driveFolderId?: string;
  driveWebViewLink?: string;
  driveUploadStatus?: ProviderUploadStatus;
  driveUploadedAt?: string;
  driveCoverFileId?: string;
  sampleStoragePath?: string;
  sampleThumbnailUrl?: string;
  accessType?: BookAccessType;
  totalPages?: number;
  previewPercentage?: number;
  previewPageCount?: number;
  previewPdfUrl?: string;
  previewStoragePath?: string;
  previewFileSizeBytes?: number;
  freeDownloadConfirmedByAdmin?: boolean;
  thumbnailSource?: ThumbnailSource;
  thumbnailStoragePath?: string;
  customCoverStoragePath?: string;
  pdfFirstPageThumbnailUrl?: string;
  buyNowOverride?: ProductToggleOverride;
  whatsappBookingOverride?: ProductToggleOverride;
  whatsappBookingMessage?: string;
  fileName: string;
  mimeType?: string;
  pageCount: number;
  fileSizeBytes: number;
  fileHashSha256: string;
  title: string;
  subtitle?: string;
  author?: string;
  publisher?: string;
  language?: string;
  category: string;
  subcategory?: string;
  tags?: string[];
  shortDescription?: string;
  description: string;
  learningOutcomes?: string[];
  targetAudience?: string[];
  examRelevance?: string[];
  importantTopics?: string[];
  chapters?: string[];
  seoTitle?: string;
  seoDescription?: string;
  seoSlug?: string;
  price?: number;
  mrp?: number;
  paymentTier?: BookPaymentTier;
  theme?: BookTheme;
  errorMessage?: string;
  lastSyncError?: string;
  publishedBookId?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminMemberRecord {
  uid: string;
  email: string;
  grantedAt: string;
}

export interface StoreService {
  id: string;
  title: string;
  provider: string;
  categoryNote: string;
  description: string;
}

export interface PaymentSettings {
  upiId: string;
  merchantName: string;
  defaultPayuUrl: string;
  whatsappNumber: string;
  buyNowEnabled?: boolean;
  whatsappBookingEnabled?: boolean;
  whatsappBusinessNumber?: string;
  defaultWhatsappMessage?: string;
}

export interface OrderLineItem {
  id: string;
  title: string;
  price: number;
  pages: number;
}

export interface OrderRecord {
  orderId: string;
  userId?: string;
  createdAt: string;
  updatedAt?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  paymentMethod: 'PayU' | 'UPI' | 'WhatsApp';
  paymentStatus?: PaymentStatus;
  gatewayTxnId?: string;
  idempotencyKey?: string;
  paymentVerifiedAt?: string;
  utrReference: string;
  items: OrderLineItem[];
  subtotalAmount?: number;
  discountCode?: string;
  discountAmount?: number;
  totalAmount: number;
  status: OrderStatus;
  pdfDeliveryLink?: string;
  downloadCount?: number;
  maxDownloads?: number;
  adminNote?: string;
}

export type PaymentEventType =
  | 'order_created'
  | 'utr_submitted'
  | 'payu_initiated'
  | 'payu_webhook_verified'
  | 'payu_webhook_failed'
  | 'payu_duplicate_blocked'
  | 'admin_payment_verified'
  | 'admin_payment_failed'
  | 'order_cancelled'
  | 'order_refunded'
  | 'pdf_link_issued'
  | 'pdf_download_denied'
  | 'order_email_sent'
  | 'order_email_skipped';

export interface PaymentEventRecord {
  eventId: string;
  orderId: string;
  userId: string;
  eventType: PaymentEventType;
  actorRole: 'customer' | 'admin' | 'gateway' | 'system';
  message: string;
  createdAt: string;
}

export interface PaymentTransactionRecord {
  txId: string;
  orderId: string;
  userId: string;
  gateway: 'PayU' | 'UPI' | 'WhatsApp';
  amount: number;
  status: 'verified' | 'failed' | 'refunded';
  hashVerified: boolean;
  rawReference?: string;
  verifiedAt: string;
}

export interface DownloadLogRecord {
  logId: string;
  orderId: string;
  bookId: string;
  userId: string;
  issuedAt: string;
  expiresAt: string;
}

export interface FreeDownloadLogRecord {
  logId: string;
  bookId: string;
  bookTitle: string;
  userId?: string;
  requesterKey: string;
  deliveryMode?: 'firebase_signed_url' | 'verified_https' | 'legacy_url';
  downloadedAt: string;
  downloadedAtMs?: number;
}

export interface PromoCodeRecord {
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number;
  description: string;
  isActive: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PendingPaymentRedirectSession {
  orderId: string;
  customerName: string;
  customerPhone: string;
  items: Array<{
    id: string;
    title: string;
    price: number;
    pages: number;
    category?: string;
  }>;
  subtotalAmount: number;
  discountCode: string;
  discountAmount: number;
  totalAmount: number;
  createdAt: string;
}

export interface SubscriberRecord {
  userId?: string;
  email: string;
  subscribedAt: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  city?: string;
  photoURL: string;
  role: 'customer' | 'admin';
  wishlistIds: string[];
  cartIds?: string[];
  recentlyViewedIds?: string[];
  preferredCategories?: string[];
  emailOrderUpdates?: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PriceAlertRecord {
  alertId: string;
  userId: string;
  userEmail: string;
  bookId: string;
  bookTitle: string;
  priceAtAlert: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewRecord {
  reviewId: string;
  bookId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  isVisible: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CspEnquiryStatus = 'new' | 'in_progress' | 'resolved' | 'closed';

export interface CspEnquiryRecord {
  enquiryId: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  serviceId: string;
  serviceTitle: string;
  notes: string;
  status: CspEnquiryStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export type BannerDesktopPosition = 'first' | 'second' | 'auto';

export interface OfferDetails {
  reward: string;
  cost: string;
  payout: string;
  steps: string;
  terms: string;
}

export interface HomepageBannerRecord {
  offerDetails?: OfferDetails;
  bannerId: string;
  title: string;
  subtitle: string;
  description: string;
  imagePath: string;
  imageUrl: string;
  ctaLabel: string;
  ctaDestination: string;
  isActive: boolean;
  sortOrder: number;
  desktopPosition: BannerDesktopPosition;
  startAt?: string | null;
  endAt?: string | null;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type BookPaymentTier =
  | 'free'
  | 'paid'
  | 'under_9'
  | 'under_29'
  | 'under_49'
  | 'standard'
  | 9
  | 29
  | 49;

export function resolveBookPaymentTier(price: number): BookPaymentTier {
  const numeric = Number(price);
  if (!Number.isFinite(numeric) || numeric <= 0) return 'standard';
  if (numeric <= 9) return 9;
  if (numeric <= 29) return 29;
  if (numeric <= 49) return 49;
  return 'standard';
}

/**
 * Synchronized with firebase-blueprint.json & firestore.rules
 */
export const BLUEPRINT_LIMITS = {
  book: {
    idMax: 64,
    idPattern: /^[a-zA-Z0-9_\-]+$/,
    titleMin: 2,
    titleMax: 140,
    payuUrlMax: 500,
    payuUrlPattern: /^(|https:\/\/.*)$/,
    pdfUrlMax: 500,
    pdfUrlPattern: /^(|https:\/\/.*)$/,
    samplePdfUrlMax: 500,
    samplePdfUrlPattern: /^(|https:\/\/.*)$/,
    sampleThumbnailUrlMax: 500,
    sampleThumbnailUrlPattern: /^(|https:\/\/.*)$/,
    sampleStoragePathMax: 260,
    sampleStoragePathPattern: /^(|public_samples\/[a-zA-Z0-9_.\-\/]{3,240})$/,
    accessTypes: ['paid', 'free'] as const,
    previewPercentageMax: 10,
    previewPdfUrlMax: 500,
    previewPdfUrlPattern: /^(|https:\/\/.*)$/,
    previewStoragePathMax: 260,
    previewStoragePathPattern: /^(|public_samples\/[a-zA-Z0-9_.\-\/]{3,240})$/,
    deliveryProviders: ['firebase', 'verified_https', 'manual_authorized', 'none'] as const,
    deliveryStatuses: ['verified', 'pending', 'disabled', 'missing'] as const,
    thumbnailSources: ['pdf_first_page', 'custom_cover', 'generated_cover', 'none'] as const,
    toggleOverrides: ['inherit', 'on', 'off'] as const,
    whatsappBookingMessageMax: 600,
    whatsappMessageMax: 600,
    descriptionMin: 4,
    descriptionMax: 1200,
    subtitleMax: 180,
    authorMax: 120,
    publisherMax: 120,
    languageMax: 40,
    subcategoryMax: 80,
    shortDescriptionMax: 300,
    seoTitleMax: 160,
    seoDescriptionMax: 320,
    seoSlugMax: 100,
    seoSlugPattern: /^(|[a-z0-9\-]+)$/,
    fileHashPattern: /^(|[a-f0-9]{64})$/,
    maxPdfBytes: 50 * 1024 * 1024,
    maxPreviewPdfBytes: 15 * 1024 * 1024,
    categories: ['Govt Exams', 'Banking & CSP', 'Online Services', 'Computer & Tech'] as const,
    themes: ['cover-indigo', 'cover-emerald', 'cover-amber', 'cover-slate', 'cover-rose'] as const,
  },
  bookAsset: {
    pdfUrlMax: 500,
    pdfUrlPattern: /^(|https:\/\/.*)$/,
    storagePathMax: 260,
    storagePathPattern: /^(|private_pdfs\/[a-zA-Z0-9_.\-\/]{3,240})$/,
    driveIdPattern: /^(|[a-zA-Z0-9_\-]{5,128})$/,
    driveWebViewPattern: /^(|https:\/\/(drive|docs)\.google\.com\/.*)$/,
    providerUploadStatuses: ['pending', 'uploading', 'verified', 'failed'] as const,
    dualSyncStatuses: [
      'pending',
      'validating',
      'uploading_drive',
      'drive_verified',
      'uploading_firebase',
      'firebase_verified',
      'completed',
      'retry_required',
      'failed',
    ] as const,
    defaultMaxDownloads: 5,
    maxDownloadsCap: 50,
  },
  productStudioDraft: {
    draftIdMin: 4,
    draftIdMax: 64,
    fileNameMax: 140,
    operationIdPattern: /^(|[a-zA-Z0-9_\-]{4,80})$/,
    statuses: [
      'uploaded',
      'validating',
      'extracting',
      'analysing',
      'generating_cover',
      'draft_ready',
      'failed',
      'published',
    ] as const,
    sourceTypes: [
      'local_upload',
      'google_drive',
      'dropbox',
      'onedrive',
      'direct_https',
    ] as const,
  },
  payment: {
    upiIdMax: 120,
    upiIdPattern: /^(|[a-zA-Z0-9.\-_]{2,80}@[a-zA-Z0-9.\-_]{2,40})$/,
    merchantNameMin: 2,
    merchantNameMax: 120,
    defaultPayuUrlMax: 500,
    defaultPayuUrlPattern: /^(|https:\/\/.*)$/,
    whatsappMin: 10,
    whatsappMax: 16,
    whatsappPattern: /^[0-9]{10,16}$/,
    defaultWhatsappMessageMax: 600,
  },
  order: {
    orderIdPattern: /^BP-[0-9]{6,10}$/,
    customerNameMin: 2,
    customerNameMax: 80,
    customerPhoneMin: 10,
    customerPhoneMax: 16,
    customerPhonePattern: /^[0-9+\-\s]{10,16}$/,
    utrMin: 2,
    utrMax: 80,
    idempotencyKeyPattern: /^[a-zA-Z0-9_\-]{8,64}$/,
    maxItems: 20,
    pdfDeliveryLinkMax: 500,
    pdfDeliveryLinkPattern: /^(|https:\/\/.*)$/,
    adminNoteMax: 300,
    defaultMaxDownloads: 5,
    maxAllowedDownloads: 100,
  },
  subscriber: {
    emailMin: 5,
    emailMax: 160,
    emailPattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  user: {
    displayNameMin: 1,
    displayNameMax: 100,
    phoneMax: 16,
    phonePattern: /^(|[0-9+\-\s]{10,16})$/,
    cityMax: 80,
    wishlistMax: 50,
    cartMax: 20,
    recentlyViewedMax: 12,
    preferredCategoriesMax: 6,
  },
  priceAlert: {
    alertIdMax: 128,
    bookTitleMax: 140,
    emailMax: 160,
  },
  promo: {
    codeMin: 2,
    codeMax: 32,
    codePattern: /^[A-Z0-9_\-]+$/,
    descriptionMax: 140,
    maxPercent: 90,
  },
  review: {
    reviewIdMax: 128,
    userNameMin: 1,
    userNameMax: 80,
    commentMin: 3,
    commentMax: 600,
  },
  cspEnquiry: {
    idMin: 6,
    idMax: 64,
    idPattern: /^[a-zA-Z0-9_\-]+$/,
    customerNameMin: 2,
    customerNameMax: 80,
    customerPhonePattern: /^[0-9+\-\s]{10,16}$/,
    serviceTitleMax: 140,
    notesMin: 3,
    notesMax: 600,
    adminNoteMax: 300,
    statuses: ['new', 'in_progress', 'resolved', 'closed'] as const,
  },
  homepageBanner: {
    idMin: 3,
    idMax: 64,
    idPattern: /^[a-zA-Z0-9_\-]+$/,
    titleMin: 2,
    titleMax: 90,
    subtitleMax: 140,
    descriptionMax: 240,
    imagePathMax: 260,
    imagePathPattern: /^(|public_banners\/[a-zA-Z0-9_.\-\/]{3,240})$/,
    imageUrlMax: 600,
    imageUrlPattern: /^(|https:\/\/.*)$/,
    ctaLabelMin: 2,
    ctaLabelMax: 40,
    ctaDestinationMin: 1,
    ctaDestinationMax: 300,
    ctaDestinationPattern: /^(#[a-zA-Z0-9_\-:]+|category:[a-zA-Z0-9\s&_\-]+|nav:[a-z0-9\-]+|tier:(9|29|49)|https:\/\/.*)$/,
    desktopPositions: ['first', 'second', 'auto'] as const,
    maxSortOrder: 999,
    maxImageBytes: 5 * 1024 * 1024,
  },
};

export const PENDING_PAYU_STORAGE_KEY = 'bikram_pdf_pending_payu_v2';

export const DEFAULT_PROMO_CODES: PromoCodeRecord[] = [
  {
    code: 'WELCOME10',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 49,
    maxDiscountAmount: 50,
    description: '10% off on orders ₹49+ (up to ₹50 discount)',
    isActive: true,
  },
  {
    code: 'FLAT20',
    discountType: 'flat',
    discountValue: 20,
    minOrderAmount: 99,
    maxDiscountAmount: 0,
    description: 'Flat ₹20 instant discount on orders ₹99+',
    isActive: true,
  },
];

export const STORE_INFO = {
  brandName: 'Bikram PDF',
  fullStoreName: 'Bikram Purkait Digital Store',
  address: 'Shop No 0054, Purkait Bhavan, Gumki, South 24 Parganas, West Bengal 743336',
  phoneDisplay: '+91 96415 70914',
  phoneHref: 'tel:+919641570914',
  whatsappNumber: '919641570914',
  certification: 'IIBF BC/BF Advance Certified',
  subscribersStorageKey: 'bikram_pdf_subscribers_v1',
};

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  upiId: '',
  merchantName: 'Bikram Purkait Digital Store',
  defaultPayuUrl: 'https://payu.in/pay/E69F46C896BD4162663E88E7D422A44B',
  whatsappNumber: '919641570914',
  buyNowEnabled: true,
  whatsappBookingEnabled: true,
  whatsappBusinessNumber: '919641570914',
  defaultWhatsappMessage: [
    'Hello Bikram PDF,',
    'I want to book this digital product:',
    '',
    'Product: [Product Name]',
    'Product ID: [Product ID]',
    'Price: ₹[Price]',
    '',
    'Please share the booking and payment instructions.',
  ].join('\n'),
};

export const THEME_BACKGROUNDS: Record<BookTheme, string> = {
  'cover-indigo': 'from-[#1e1b4b] via-[#312e81] to-[#4338ca]',
  'cover-emerald': 'from-[#064e3b] via-[#065f46] to-[#059669]',
  'cover-amber': 'from-[#78350f] via-[#92400e] to-[#d97706]',
  'cover-slate': 'from-[#0f172a] via-[#1e293b] to-[#334155]',
  'cover-rose': 'from-[#881337] via-[#9f1239] to-[#e11d48]',
};

export const DEFAULT_BOOKS: BookItem[] = [
  {
    id: 'book-1',
    title: 'SSC & Govt Exam Quick Maths Notes',
    category: 'Govt Exams',
    price: 79,
    mrp: 149,
    rating: 4.9,
    pages: 112,
    theme: 'cover-indigo',
    payuUrl: '',
    description:
      'Concise shortcut formulas, percentage tricks, and solved practice sets for SSC and state-level competitive exams.',
    isPublished: true,
  },
  {
    id: 'book-2',
    title: 'IIBF BC/BF & CSP Operations Guide',
    category: 'Banking & CSP',
    price: 99,
    mrp: 199,
    rating: 4.8,
    pages: 88,
    theme: 'cover-emerald',
    payuUrl: '',
    description:
      'Practical handbook covering AEPS cash withdrawal and deposit rules, KYC compliance, and BC/BF exam key points.',
    isPublished: true,
  },
  {
    id: 'book-3',
    title: 'PAN, Voter ID & Online Portal Checklist',
    category: 'Online Services',
    price: 49,
    mrp: 99,
    rating: 4.7,
    pages: 46,
    theme: 'cover-amber',
    payuUrl: '',
    description:
      'Step-by-step document checklists and troubleshooting tips for NSDL PAN, Voter ID updates, and utility bill portals.',
    isPublished: true,
  },
  {
    id: 'book-4',
    title: 'Essential Computer & Office Shortcuts',
    category: 'Computer & Tech',
    price: 59,
    mrp: 119,
    rating: 4.8,
    pages: 64,
    theme: 'cover-slate',
    payuUrl: '',
    description:
      'Everyday keyboard shortcuts, PDF tools, and form-filling workflows for students and cyber cafe operators.',
    isPublished: true,
  },
];

export const STORE_SERVICES: StoreService[] = [
  {
    id: 'svc-pan',
    title: 'PAN Card Number & Reprint Assistance',
    provider: 'NSDL CSP',
    categoryNote: 'Online Portal Help',
    description:
      'Help with finding existing PAN details, new NSDL PAN applications, corrections, and physical PAN reprint orders.',
  },
  {
    id: 'svc-voter',
    title: 'Voter ID Assistance & Reprint Help',
    provider: 'EPIC Support',
    categoryNote: 'Document Support',
    description:
      'Assistance with lost Voter ID tracking, e-EPIC PDF download support, and name or address corrections.',
  },
  {
    id: 'svc-pvc',
    title: 'PVC Card Printing & Lamination',
    provider: 'Ration & ID',
    categoryNote: 'In-Shop Printing',
    description:
      'Durable PVC card printing and lamination for Ration Cards, ID cards, and everyday official documents.',
  },
  {
    id: 'svc-csp',
    title: 'Banking CSP, Recharge & Bill Pay',
    provider: 'Spice Money',
    categoryNote: 'PayU & Cash Accepted',
    description:
      'AEPS cash withdrawal and deposit, Axis Bank CSP services, mobile and DTH recharges, and utility bill payments.',
  },
];

export function resolveBookMrp(book: Pick<BookItem, 'price' | 'mrp'>): number {
  const price = Math.max(1, Number(book.price || 1));
  return book.mrp && book.mrp > price ? book.mrp : Math.round(price * 1.8);
}

export function formatWhatsappNumber(raw: string, fallback = STORE_INFO.whatsappNumber): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return fallback;
  return digits.length === 10 ? `91${digits}` : digits;
}

export function sanitizeBookForPublicCache(book: BookItem): BookItem {
  const {
    pdfUrl: _omittedPdfUrl,
    createdBy: _omittedCreatedBy,
    fileHashSha256: _omittedFileHash,
    ...publicFields
  } = book;
  return publicFields;
}

export function generateUniqueOrderId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      const num = 10000000 + (buf[0] % 90000000);
      return `BP-${num}`;
    }
  } catch {
    // Fallback below if Web Crypto is unavailable
  }
  return `BP-${Math.floor(10000000 + Math.random() * 90000000)}`;
}

export function resolveAuthoritativeOrderPricing(params: {
  requestedItems: OrderLineItem[];
  catalogBooks: BookItem[];
  promo?: PromoCodeRecord | null;
}): {
  items: OrderLineItem[];
  subtotalAmount: number;
  discountCode: string;
  discountAmount: number;
  totalAmount: number;
} {
  const catalogById = new Map<string, BookItem>();
  for (const book of params.catalogBooks) {
    catalogById.set(book.id, book);
  }

  const seenIds = new Set<string>();
  const canonicalItems: OrderLineItem[] = [];

  for (const item of params.requestedItems.slice(0, BLUEPRINT_LIMITS.order.maxItems)) {
    const cleanId = String(item.id || '').trim().slice(0, BLUEPRINT_LIMITS.book.idMax);
    if (
      cleanId.length < 2 ||
      !BLUEPRINT_LIMITS.book.idPattern.test(cleanId) ||
      seenIds.has(cleanId)
    ) {
      continue;
    }
    seenIds.add(cleanId);

    if (cleanId.startsWith('custom-')) {
      const encodedMatch = cleanId.match(/^custom-([0-9]{1,6})(?:-.+)?$/);
      const customPrice = encodedMatch
        ? Math.min(100000, Math.max(1, Number(encodedMatch[1])))
        : Math.min(100000, Math.max(1, Math.round(Number(item.price) || 1)));
      canonicalItems.push({
        id: cleanId,
        title:
          String(item.title || '')
            .trim()
            .slice(0, BLUEPRINT_LIMITS.book.titleMax) || 'Custom Digital Order',
        price: customPrice,
        pages: Math.min(20000, Math.max(1, Math.round(Number(item.pages) || 1))),
      });
      continue;
    }

    const catalogMatch = catalogById.get(cleanId);
    if (catalogMatch) {
      if (catalogMatch.isPublished === false || catalogMatch.accessType === 'free') {
        continue;
      }
      canonicalItems.push({
        id: catalogMatch.id,
        title: catalogMatch.title.trim().slice(0, BLUEPRINT_LIMITS.book.titleMax),
        price: Math.min(100000, Math.max(1, Math.round(Number(catalogMatch.price) || 1))),
        pages: Math.min(20000, Math.max(1, Math.round(Number(catalogMatch.pages) || 1))),
      });
    } else {
      canonicalItems.push({
        id: cleanId,
        title: String(item.title || cleanId).trim().slice(0, BLUEPRINT_LIMITS.book.titleMax),
        price: Math.min(100000, Math.max(1, Math.round(Number(item.price) || 1))),
        pages: Math.min(20000, Math.max(1, Math.round(Number(item.pages) || 1))),
      });
    }
  }

  if (canonicalItems.length === 0) {
    return {
      items: [],
      subtotalAmount: 0,
      discountCode: '',
      discountAmount: 0,
      totalAmount: 0,
    };
  }

  const subtotalAmount = Math.min(
    500000,
    Math.max(
      1,
      canonicalItems.reduce((sum, item) => sum + item.price, 0)
    )
  );

  if (params.promo) {
    const promoResult = calculatePromoDiscount(params.promo, subtotalAmount);
    if (promoResult.valid) {
      return {
        items: canonicalItems,
        subtotalAmount,
        discountCode: params.promo.code,
        discountAmount: promoResult.discountAmount,
        totalAmount: promoResult.finalAmount,
      };
    }
  }

  return {
    items: canonicalItems,
    subtotalAmount,
    discountCode: '',
    discountAmount: 0,
    totalAmount: subtotalAmount,
  };
}

export function getDiscountPct(price: number, mrp: number): number {
  if (!mrp || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

export function buildUpiUri(params: {
  upiId: string;
  merchantName: string;
  amount: number;
  note: string;
  tr?: string;
}): string {
  const pa = encodeURIComponent(params.upiId.trim());
  const pn = encodeURIComponent(params.merchantName.trim() || STORE_INFO.fullStoreName);
  const am = params.amount.toFixed(2);
  const tn = encodeURIComponent(params.note);
  const trPart = params.tr?.trim() ? `&tr=${encodeURIComponent(params.tr.trim())}` : '';
  return `upi://pay?pa=${pa}&pn=${pn}&am=${am}&cu=INR&tn=${tn}${trPart}`;
}

export type CloudUrlProvider =
  | 'google_drive'
  | 'dropbox'
  | 'onedrive'
  | 'direct_https'
  | 'empty';

/**
 * Converts Google Drive, Dropbox, and OneDrive share links into direct HTTPS download links.
 */
export function convertCloudShareUrl(rawUrl: string): {
  url: string;
  directUrl: string;
  provider: CloudUrlProvider;
  converted: boolean;
  wasConverted: boolean;
} {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return {
      url: '',
      directUrl: '',
      provider: 'empty',
      converted: false,
      wasConverted: false,
    };
  }

  // Google Drive: https://drive.google.com/file/d/{FILE_ID}/view?usp=sharing
  const driveFileMatch = trimmed.match(
    /https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})/i
  );
  if (driveFileMatch && driveFileMatch[1]) {
    const directDriveUrl = `https://drive.google.com/uc?export=download&id=${driveFileMatch[1]}`.slice(
      0,
      500
    );
    const isConverted = trimmed !== directDriveUrl;
    return {
      url: directDriveUrl,
      directUrl: directDriveUrl,
      provider: 'google_drive',
      converted: isConverted,
      wasConverted: isConverted,
    };
  }

  // Google Drive: https://drive.google.com/open?id={FILE_ID} or uc?id={FILE_ID}
  const driveIdParamMatch = trimmed.match(
    /https?:\/\/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]{10,})/i
  );
  if (driveIdParamMatch && driveIdParamMatch[1]) {
    const directDriveUrl = `https://drive.google.com/uc?export=download&id=${driveIdParamMatch[1]}`.slice(
      0,
      500
    );
    const isConverted = trimmed !== directDriveUrl;
    return {
      url: directDriveUrl,
      directUrl: directDriveUrl,
      provider: 'google_drive',
      converted: isConverted,
      wasConverted: isConverted,
    };
  }

  // Dropbox share URL: ?dl=0 -> ?dl=1
  if (/https?:\/\/(?:www\.)?dropbox\.com\//i.test(trimmed)) {
    let dropboxDirect = trimmed;
    if (/[?&]dl=0\b/.test(dropboxDirect)) {
      dropboxDirect = dropboxDirect.replace(/([?&])dl=0\b/, '$1dl=1');
    } else if (!/[?&]dl=1\b/.test(dropboxDirect)) {
      dropboxDirect += (dropboxDirect.includes('?') ? '&' : '?') + 'dl=1';
    }
    const cleanDropbox = dropboxDirect.slice(0, 500);
    const isConverted = cleanDropbox !== trimmed;
    return {
      url: cleanDropbox,
      directUrl: cleanDropbox,
      provider: 'dropbox',
      converted: isConverted,
      wasConverted: isConverted,
    };
  }

  // OneDrive / 1drv.ms
  if (/https?:\/\/(?:1drv\.ms|onedrive\.live\.com)\//i.test(trimmed)) {
    const cleanOneDrive = trimmed.slice(0, 500);
    return {
      url: cleanOneDrive,
      directUrl: cleanOneDrive,
      provider: 'onedrive',
      converted: false,
      wasConverted: false,
    };
  }

  const normalized = (
    /^https?:\/\//i.test(trimmed)
      ? trimmed.replace(/^http:\/\//i, 'https://')
      : `https://${trimmed.replace(/^\/+/, '')}`
  ).slice(0, 500);
  const isConverted = normalized !== trimmed;
  return {
    url: normalized,
    directUrl: normalized,
    provider: 'direct_https',
    converted: isConverted,
    wasConverted: isConverted,
  };
}

export function normalizeHttpsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const cloudConverted = convertCloudShareUrl(trimmed);
  if (cloudConverted.provider === 'google_drive' || cloudConverted.provider === 'dropbox') {
    return cloudConverted.url;
  }
  if (/^https:\/\//i.test(trimmed)) {
    return `https://${trimmed.slice(8)}`;
  }
  if (/^http:\/\//i.test(trimmed)) {
    return `https://${trimmed.slice(7)}`;
  }
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

export function buildPayuCheckoutUrl(params: {
  baseUrl: string;
  amount: number;
  orderId?: string;
  customerName?: string;
  customerPhone?: string;
  productInfo?: string;
}): string {
  const raw = params.baseUrl.trim();
  if (!raw) return '';

  const normalizedBase = normalizeHttpsUrl(raw);
  const formattedAmount = Number.isInteger(params.amount)
    ? String(params.amount)
    : params.amount.toFixed(2);

  const hasTemplateTokens = /\{(amount|orderId|name|phone|product)\}/i.test(normalizedBase);
  const replaced = hasTemplateTokens
    ? normalizedBase
        .replace(/\{amount\}/gi, encodeURIComponent(formattedAmount))
        .replace(/\{orderId\}/gi, encodeURIComponent(params.orderId || ''))
        .replace(/\{name\}/gi, encodeURIComponent((params.customerName || '').trim()))
        .replace(/\{phone\}/gi, encodeURIComponent((params.customerPhone || '').trim()))
        .replace(/\{product\}/gi, encodeURIComponent((params.productInfo || 'Digital PDF Order').trim()))
    : normalizedBase;

  try {
    const url = new URL(replaced);
    return url.toString();
  } catch {
    return replaced;
  }
}

export function formatOrderStatus(status: OrderStatus): string {
  if (status === 'verified_delivered') return 'Verified & PDF Delivered';
  if (status === 'cancelled') return 'Cancelled';
  return 'Pending Verification';
}

export function isOrderPaymentVerified(order: Pick<OrderRecord, 'status' | 'paymentStatus'>): boolean {
  if (order.status === 'cancelled') return false;
  if (order.paymentStatus) {
    return order.paymentStatus === 'verified' && order.status === 'verified_delivered';
  }
  return order.status === 'verified_delivered';
}

export function evaluateOrderDownloadEligibility(input: {
  requesterUid: string | null | undefined;
  emailVerified: boolean;
  isAdmin: boolean;
  order:
    | Pick<
        OrderRecord,
        'userId' | 'paymentStatus' | 'status' | 'downloadCount' | 'maxDownloads' | 'items'
      >
    | null
    | undefined;
  requestedBookId?: string;
}): {
  allowed: boolean;
  code:
    | 'ok'
    | 'unauthenticated'
    | 'email_unverified'
    | 'forbidden_owner'
    | 'payment_unverified'
    | 'item_not_in_order'
    | 'quota_exceeded';
  reason?: string;
  targetBookId: string;
} {
  const uid = String(input.requesterUid || '').trim();
  if (!uid) {
    return {
      allowed: false,
      code: 'unauthenticated',
      reason: 'Please sign in with your verified Google account to download.',
      targetBookId: '',
    };
  }
  if (!input.order) {
    return {
      allowed: false,
      code: 'forbidden_owner',
      reason: 'Order not found in your account.',
      targetBookId: '',
    };
  }
  const items = Array.isArray(input.order.items) ? input.order.items : [];
  const requestedId = String(input.requestedBookId || '').trim();
  const targetBookId = requestedId || items[0]?.id || '';

  if (!input.emailVerified && !input.isAdmin) {
    return {
      allowed: false,
      code: 'email_unverified',
      reason: 'Please sign in with your verified Google account to download.',
      targetBookId,
    };
  }

  if (input.order.userId && input.order.userId !== uid && !input.isAdmin) {
    return {
      allowed: false,
      code: 'forbidden_owner',
      reason: 'You are not authorized to access downloads for this order.',
      targetBookId,
    };
  }

  if (!isOrderPaymentVerified(input.order)) {
    return {
      allowed: false,
      code: 'payment_unverified',
      reason: 'Payment verification is still pending for this order.',
      targetBookId,
    };
  }

  if (!targetBookId || !items.some((item) => item.id === targetBookId)) {
    return {
      allowed: false,
      code: 'item_not_in_order',
      reason: 'Requested book does not belong to this order.',
      targetBookId,
    };
  }

  const maxDownloads = Number(
    input.order.maxDownloads ?? BLUEPRINT_LIMITS.order.defaultMaxDownloads
  );
  const currentDownloads = Number(input.order.downloadCount ?? 0);
  if (!input.isAdmin && currentDownloads >= maxDownloads) {
    return {
      allowed: false,
      code: 'quota_exceeded',
      reason: `Download limit (${maxDownloads}) reached for this order. Contact support to reset.`,
      targetBookId,
    };
  }

  return {
    allowed: true,
    code: 'ok',
    targetBookId,
  };
}

export function calculatePromoDiscount(
  promo: PromoCodeRecord,
  subtotal: number
): {
  valid: boolean;
  discountAmount: number;
  finalAmount: number;
  message: string;
} {
  const cleanSubtotal = Math.max(0, Math.round(subtotal));
  if (!promo.isActive) {
    return {
      valid: false,
      discountAmount: 0,
      finalAmount: cleanSubtotal,
      message: `Promo code ${promo.code} is currently inactive.`,
    };
  }
  if (cleanSubtotal < promo.minOrderAmount) {
    return {
      valid: false,
      discountAmount: 0,
      finalAmount: cleanSubtotal,
      message: `Minimum order of ₹${promo.minOrderAmount} required for ${promo.code}.`,
    };
  }

  let rawDiscount = 0;
  if (promo.discountType === 'percent') {
    rawDiscount = Math.round((cleanSubtotal * promo.discountValue) / 100);
    if (promo.maxDiscountAmount > 0) {
      rawDiscount = Math.min(rawDiscount, promo.maxDiscountAmount);
    }
  } else {
    rawDiscount = Math.round(promo.discountValue);
  }

  const discountAmount = Math.max(0, Math.min(rawDiscount, Math.max(0, cleanSubtotal - 1)));
  const finalAmount = Math.max(1, cleanSubtotal - discountAmount);

  return {
    valid: true,
    discountAmount,
    finalAmount,
    message:
      promo.description.trim() ||
      `Code ${promo.code} applied — you saved ₹${discountAmount}!`,
  };
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Generates and downloads a valid minimal PDF 1.4 purchase pass / summary
 * when an item does not have an external hosted PDF URL attached yet.
 */
export function downloadPurchasePassPdf(params: {
  orderId: string;
  txnid?: string;
  bookTitle: string;
  pages?: number;
  amountPaid: number;
  customerName?: string;
}): void {
  const lines = [
    STORE_INFO.fullStoreName,
    'Verified Digital Order & Direct Download Pass',
    '------------------------------------------------------------',
    `Order Reference : ${params.orderId}`,
    params.txnid ? `Transaction ID  : ${params.txnid}` : '',
    params.customerName ? `Customer        : ${params.customerName}` : '',
    `Book Title      : ${params.bookTitle}`,
    params.pages ? `Edition Length  : ${params.pages} Pages (Digital PDF)` : '',
    `Amount Paid     : Rs. ${params.amountPaid}`,
    `Issued At       : ${new Date().toLocaleString('en-IN')}`,
    '------------------------------------------------------------',
    'Support & Full PDF Re-send:',
    `Phone / WhatsApp: ${STORE_INFO.phoneDisplay}`,
    `Address: ${STORE_INFO.address}`,
  ].filter(Boolean);

  const textOps = lines
    .map((line, idx) => {
      const y = 740 - idx * 22;
      const fontSize = idx === 0 ? 15 : idx === 1 ? 11 : 10;
      return `BT /F1 ${fontSize} Tf 50 ${y} Td (${escapePdfText(line)}) Tj ET`;
    })
    .join('\n');

  const objects: string[] = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${textOps.length} >>\nstream\n${textOps}\nendstream\nendobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeSlug = params.bookTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  link.href = url;
  link.download = `${safeSlug || 'bikram-pdf-order'}-${params.orderId}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
