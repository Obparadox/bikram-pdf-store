import { RewardAdmin } from './PdfRewards';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Bell,
  BookOpen,
  BookPlus,
  Check,
  Code2,
  Copy,
  CreditCard,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Gift,
  Headset,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  Mail,
  MessageSquare,
  PackageCheck,
  RefreshCw,
  Settings,
  ShieldCheck,
  ListPlus,
  SlidersHorizontal,
  Star,
  Tag,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  AdminMemberRecord,
  BLUEPRINT_LIMITS,
  BookAccessType,
  BookAssetRecord,
  BookItem,
  BookTheme,
  CspEnquiryRecord,
  CspEnquiryStatus,
  DeliveryProvider,
  DeliveryStatus,
  DownloadLogRecord,
  HomepageBannerRecord,
  OrderRecord,
  OrderStatus,
  PaymentEventRecord,
  PaymentSettings,
  PaymentStatus,
  PaymentTransactionRecord,
  PriceAlertRecord,
  ProductToggleOverride,
  PromoCodeRecord,
  ReviewRecord,
  STORE_INFO,
  SubscriberRecord,
  ThumbnailSource,
  UserProfile,
  buildPayuCheckoutUrl,
  convertCloudShareUrl,
  formatWhatsappNumber,
  normalizeHttpsUrl,
} from '../data/storeData';
import {
  inspectLocalPdfFile,
  uploadBookThumbnail,
  uploadPrivateBookPdf,
  uploadPublicBookPreviewPdf,
  uploadPublicBookSample,
} from '../firebase';
import { buildFixedGoogleSitesHtml, downloadTextFile } from '../utils/exportFixedEmbedHtml';
import {
  DEFAULT_PREVIEW_PERCENTAGE,
  calculatePreviewPageCount,
  generateStandalonePdfPreview,
} from '../utils/pdfPreviewGenerator';
import {
  renderPdfFirstPageToThumbnail,
  validateCustomCoverImageFile,
} from '../utils/pdfThumbnailGenerator';
import {
  evaluateOptionalDeliveryPublishRules,
  resolveBookAccessType,
  resolveEffectivePaymentOptions,
  validateAlternativeDeliveryUrlSyntax,
} from '../utils/storePurchaseControls';
import { PdfPreviewModal } from './PdfPreviewModal';
import { QuickBookEdit } from './admin/QuickBookEdit';
import { DriveBookForm } from './admin/DriveBookForm';
import { drivePdfViewUrl } from '../utils/driveBookFiles';
import { ADMIN_INPUT_CLASS } from './admin/AdminSharedUi';
import { AdminOverviewSection, AdminSalesAnalyticsSection } from './admin/AdminOverviewAnalytics';
import { AdminCatalogDirectory, AdminPdfFilesSection } from './admin/AdminCatalogFilesSection';
import {
  AdminOrdersSection,
  AdminPaymentVerificationSection,
} from './admin/AdminOrdersVerificationSection';
import {
  AdminCspEnquiriesSection,
  AdminCustomersSection,
  AdminPriceAlertsSection,
  AdminPromoSection,
  AdminReviewsSection,
  AdminSubscribersSection,
} from './admin/AdminAudienceSection';
import { AdminBannerManagerSection } from './admin/AdminBannerManagerSection';
import { AdminPaymentControlsSection } from './admin/AdminPaymentControlsSection';
import { AdminSiteSectionsSection } from './admin/AdminSiteSectionsSection';
import { AdminQuickAddBooksSection } from './admin/AdminQuickAddBooksSection';
import type { SiteFeatureSettings } from '../utils/siteFeatures';

export type AdminSectionId =
  | 'overview'
  | 'analytics'
  | 'banners'
  | 'quick-add'
  | 'books'
  | 'files'
  | 'orders'
  | 'verification'
  | 'customers'
  | 'promo'
  | 'reviews'
  | 'alerts'
  | 'subscribers'
  | 'enquiries'
  | 'payment-controls'
  | 'site-sections'
  | 'settings';

export type ManagerTab = AdminSectionId | 'payments';

interface OwnerManagerPanelProps {
  books: BookItem[];
  bookAssets?: Record<string, BookAssetRecord>;
  adminMembers?: AdminMemberRecord[];
  editingBook: BookItem | null;
  paymentSettings: PaymentSettings;
  orders: OrderRecord[];
  paymentEvents?: PaymentEventRecord[];
  paymentTransactions?: PaymentTransactionRecord[];
  downloadLogs?: DownloadLogRecord[];
  customers?: UserProfile[];
  allReviews?: ReviewRecord[];
  priceAlerts?: PriceAlertRecord[];
  cspEnquiries?: CspEnquiryRecord[];
  subscribers: SubscriberRecord[];
  promoCodes: PromoCodeRecord[];
  homepageBanners?: HomepageBannerRecord[];
  homepageBannersRulesPending?: boolean;
  isCatalogSeeded: boolean;
  isBootstrappedAdmin?: boolean;
  isAppCheckEnabled?: boolean;
  initialTab?: ManagerTab;
  onSelectEditBook?: (book: BookItem) => void;
  onSaveBook: (entry: BookItem, isEdit: boolean, asset?: BookAssetRecord) => Promise<void>;
  onToggleBookPublished?: (book: BookItem) => Promise<void>;
  onDeleteBook?: (bookId: string) => Promise<void>;
  onSaveBookAsset?: (asset: BookAssetRecord) => Promise<void>;
  onMigrateLegacyAssets?: () => Promise<{ migratedCount: number; skippedCount: number }>;
  onSeedCatalog: () => Promise<number>;
  onSavePaymentSettings: (settings: PaymentSettings) => Promise<void>;
  siteFeatures: SiteFeatureSettings;
  onSaveSiteFeatures: (features: SiteFeatureSettings) => Promise<void>;
  onSavePromoCode: (promo: PromoCodeRecord, isEdit: boolean) => Promise<void>;
  onDeletePromoCode: (code: string) => Promise<void>;
  onSeedPromoCodes: () => Promise<number>;
  onUpdateOrder: (
    orderId: string,
    payload: {
      status: OrderStatus;
      pdfDeliveryLink: string;
      adminNote: string;
      paymentStatus?: PaymentStatus;
      maxDownloads?: number;
    }
  ) => Promise<void>;
  onModerateReview?: (reviewId: string, isVisible: boolean) => Promise<void>;
  onDeleteReview?: (reviewId: string) => Promise<void>;
  onTogglePriceAlertStatus?: (alertId: string, isActive: boolean) => Promise<void>;
  onDeletePriceAlert?: (alertId: string) => Promise<void>;
  onRemoveSubscriber?: (subscriberId: string) => Promise<void>;
  onUpdateCspEnquiry?: (
    enquiryId: string,
    payload: { status: CspEnquiryStatus; adminNote: string }
  ) => Promise<void>;
  onDeleteCspEnquiry?: (enquiryId: string) => Promise<void>;
  onGrantAdminAccess?: (uid: string, email: string) => Promise<void>;
  onRevokeAdminAccess?: (uid: string) => Promise<void>;
  onRefreshAdminOverview?: () => Promise<void>;
  onSaveHomepageBanner?: (banner: HomepageBannerRecord, isEdit: boolean) => Promise<void>;
  onDeleteHomepageBanner?: (bannerId: string) => Promise<void>;
  onReorderHomepageBanners?: (orderedIds: string[]) => Promise<void>;
  onCancelEdit: () => void;
  onClosePanel: () => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES = BLUEPRINT_LIMITS.book.categories;
const THEMES: { value: BookTheme; label: string }[] = [
  { value: 'cover-indigo', label: 'Deep Indigo' },
  { value: 'cover-emerald', label: 'Emerald Green' },
  { value: 'cover-amber', label: 'Amber Gold' },
  { value: 'cover-slate', label: 'Dark Slate' },
  { value: 'cover-rose', label: 'Crimson Rose' },
];

function normalizeTab(tab: ManagerTab | undefined): AdminSectionId {
  if (!tab || tab === 'payments') {
    return tab === 'payments' ? 'settings' : 'overview';
  }
  return tab;
}

interface NavItemConfig {
  id: AdminSectionId;
  group: 'Core & Analytics' | 'Catalogue & Orders' | 'Audience & Support' | 'Configuration';
  label: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  badge?: number;
  badgeTone?: 'amber' | 'indigo' | 'neutral';
}

export const OwnerManagerPanel: React.FC<OwnerManagerPanelProps> = ({
  books,
  bookAssets = {},
  adminMembers = [],
  editingBook,
  paymentSettings,
  orders,
  paymentEvents = [],
  paymentTransactions = [],
  downloadLogs = [],
  customers = [],
  allReviews = [],
  priceAlerts = [],
  cspEnquiries = [],
  subscribers,
  promoCodes,
  homepageBanners = [],
  homepageBannersRulesPending = false,
  isCatalogSeeded,
  isBootstrappedAdmin = true,
  isAppCheckEnabled = false,
  initialTab = 'overview',
  onSelectEditBook,
  onSaveBook,
  onToggleBookPublished,
  onDeleteBook,
  onSaveBookAsset,
  onMigrateLegacyAssets,
  onSeedCatalog,
  onSavePaymentSettings,
  siteFeatures,
  onSaveSiteFeatures,
  onSavePromoCode,
  onDeletePromoCode,
  onSeedPromoCodes,
  onUpdateOrder,
  onModerateReview,
  onDeleteReview,
  onTogglePriceAlertStatus,
  onDeletePriceAlert,
  onRemoveSubscriber,
  onUpdateCspEnquiry,
  onDeleteCspEnquiry,
  onGrantAdminAccess,
  onRevokeAdminAccess,
  onRefreshAdminOverview,
  onSaveHomepageBanner,
  onDeleteHomepageBanner,
  onReorderHomepageBanners,
  onCancelEdit,
  onClosePanel,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<AdminSectionId>(() => normalizeTab(initialTab));
  const [localEditingBook, setLocalEditingBook] = useState<BookItem | null>(editingBook);

  const resolvedEditingBook = localEditingBook ?? editingBook;
  const [fullEditorId, setFullEditorId] = useState('');
  useEffect(() => { if (!resolvedEditingBook) setFullEditorId(''); }, [resolvedEditingBook]);

  // Book editor state
  const [draftBookId, setDraftBookId] = useState<string>(() => `book-${Date.now()}`);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [price, setPrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [pages, setPages] = useState('');
  const [rating, setRating] = useState('4.8');
  const [payuUrl, setPayuUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [privateStoragePath, setPrivateStoragePath] = useState('');
  const [firebaseDeliveryEnabled, setFirebaseDeliveryEnabled] = useState(true);
  const [alternativeDeliveryMode, setAlternativeDeliveryMode] = useState<
    'none' | 'verified_https' | 'manual_authorized'
  >('none');
  const [alternativeUrlVerified, setAlternativeUrlVerified] = useState(false);
  const [alternativeUrlError, setAlternativeUrlError] = useState('');
  const [verifyingAltUrl, setVerifyingAltUrl] = useState(false);
  const [assetMaxDownloads, setAssetMaxDownloads] = useState('5');
  const [samplePdfUrl, setSamplePdfUrl] = useState('');
  const [sampleThumbnailUrl, setSampleThumbnailUrl] = useState('');
  const [sampleStoragePath, setSampleStoragePath] = useState('');
  const [thumbnailSource, setThumbnailSource] = useState<ThumbnailSource>('none');
  const [thumbnailStoragePath, setThumbnailStoragePath] = useState('');
  const [customCoverStoragePath, setCustomCoverStoragePath] = useState('');
  const [pdfFirstPageThumbnailUrl, setPdfFirstPageThumbnailUrl] = useState('');
  const [thumbnailError, setThumbnailError] = useState('');
  const [localPdfBytes, setLocalPdfBytes] = useState<Uint8Array | null>(null);
  const [accessType, setAccessType] = useState<BookAccessType>('paid');
  const [originalAccessType, setOriginalAccessType] = useState<BookAccessType>('paid');
  const [conversionConfirmed, setConversionConfirmed] = useState(false);
  const [previewPercentage, setPreviewPercentage] = useState<number>(DEFAULT_PREVIEW_PERCENTAGE);
  const [previewPageCount, setPreviewPageCount] = useState<number>(0);
  const [previewPdfUrl, setPreviewPdfUrl] = useState('');
  const [previewStoragePath, setPreviewStoragePath] = useState('');
  const [previewFileSizeBytes, setPreviewFileSizeBytes] = useState(0);
  const [previewLocalBytes, setPreviewLocalBytes] = useState<Uint8Array | null>(null);
  const [previewSinglePageWarning, setPreviewSinglePageWarning] = useState('');
  const [previewError, setPreviewError] = useState('');
  const [generatingPreview, setGeneratingPreview] = useState(false);
  const [isPreviewPdfModalOpen, setIsPreviewPdfModalOpen] = useState(false);
  const [isFirstPageLightboxOpen, setIsFirstPageLightboxOpen] = useState(false);
  const [buyNowOverride, setBuyNowOverride] = useState<ProductToggleOverride>('inherit');
  const [whatsappBookingOverride, setWhatsappBookingOverride] =
    useState<ProductToggleOverride>('inherit');
  const [whatsappBookingMessage, setWhatsappBookingMessage] = useState('');
  const [theme, setTheme] = useState<BookTheme>('cover-indigo');
  const [description, setDescription] = useState('');
  const [isPublishedDraft, setIsPublishedDraft] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<
    'private_pdf' | 'sample_pdf' | 'thumbnail' | 'pdf_thumb_only' | null
  >(null);
  const [selectedPdfMeta, setSelectedPdfMeta] = useState<{
    fileName: string;
    fileSizeKb: number;
    pageCount: number;
  } | null>(null);

  const privatePdfInputRef = useRef<HTMLInputElement | null>(null);
  const pdfThumbOnlyInputRef = useRef<HTMLInputElement | null>(null);
  const samplePdfInputRef = useRef<HTMLInputElement | null>(null);
  const thumbnailInputRef = useRef<HTMLInputElement | null>(null);

  // Store settings & export state
  const [upiId, setUpiId] = useState(paymentSettings.upiId);
  const [merchantName, setMerchantName] = useState(paymentSettings.merchantName);
  const [defaultPayuUrl, setDefaultPayuUrl] = useState(paymentSettings.defaultPayuUrl);
  const [whatsappNumber, setWhatsappNumber] = useState(paymentSettings.whatsappNumber);
  const [copiedRedirectUrl, setCopiedRedirectUrl] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [customPayuAmount, setCustomPayuAmount] = useState('149');
  const [customPayuNote, setCustomPayuNote] = useState('Custom PDF Bundle');
  const [copiedCustomPayu, setCopiedCustomPayu] = useState(false);

  // Delegated admin state
  const [delegateUid, setDelegateUid] = useState('');
  const [delegateEmail, setDelegateEmail] = useState('');
  const [refreshingSync, setRefreshingSync] = useState(false);

  useEffect(() => {
    setActiveTab(normalizeTab(initialTab));
  }, [initialTab]);

  useEffect(() => {
    setLocalEditingBook(editingBook);
    if (editingBook) {
      setActiveTab('books');
    }
  }, [editingBook]);

  useEffect(() => {
    setUpiId(paymentSettings.upiId);
    setMerchantName(paymentSettings.merchantName);
    setDefaultPayuUrl(paymentSettings.defaultPayuUrl);
    setWhatsappNumber(paymentSettings.whatsappNumber);
  }, [paymentSettings]);

  useEffect(() => {
    if (resolvedEditingBook) {
      const privateAsset = bookAssets[resolvedEditingBook.id];
      const resolvedPrivatePath =
        privateAsset?.firebaseStoragePath || privateAsset?.storagePath || '';
      const resolvedAltUrl =
        privateAsset?.alternativeDeliveryUrl ||
        privateAsset?.pdfUrl ||
        resolvedEditingBook.pdfUrl ||
        '';
      const resolvedFbEnabled =
        typeof resolvedEditingBook.firebaseDeliveryEnabled === 'boolean'
          ? resolvedEditingBook.firebaseDeliveryEnabled
          : typeof privateAsset?.firebaseDeliveryEnabled === 'boolean'
          ? privateAsset.firebaseDeliveryEnabled
          : Boolean(resolvedPrivatePath || !resolvedAltUrl);

      setDraftBookId(resolvedEditingBook.id);
      setTitle(resolvedEditingBook.title);
      setCategory(resolvedEditingBook.category);
      setPrice(String(resolvedEditingBook.price));
      setMrp(String(resolvedEditingBook.mrp || ''));
      setPages(String(resolvedEditingBook.pages));
      setRating(String(resolvedEditingBook.rating || 4.8));
      setPayuUrl(resolvedEditingBook.payuUrl || '');
      setPdfUrl(resolvedAltUrl);
      setPrivateStoragePath(resolvedPrivatePath);
      setFirebaseDeliveryEnabled(resolvedFbEnabled);

      const provider = resolvedEditingBook.deliveryProvider || privateAsset?.deliveryProvider;
      if (!resolvedFbEnabled) {
        if (provider === 'manual_authorized') {
          setAlternativeDeliveryMode('manual_authorized');
          setAlternativeUrlVerified(false);
        } else if (provider === 'verified_https' || resolvedAltUrl) {
          setAlternativeDeliveryMode('verified_https');
          setAlternativeUrlVerified(
            resolvedEditingBook.deliveryStatus === 'verified' ||
              privateAsset?.deliveryStatus === 'verified' ||
              Boolean(privateAsset?.alternativeUrlVerifiedAt)
          );
        } else {
          setAlternativeDeliveryMode('none');
          setAlternativeUrlVerified(false);
        }
      } else {
        setAlternativeDeliveryMode('none');
        setAlternativeUrlVerified(false);
      }
      setAlternativeUrlError('');

      setAssetMaxDownloads(
        String(privateAsset?.maxDownloads || BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads)
      );
      setSamplePdfUrl(resolvedEditingBook.samplePdfUrl || '');
      setSampleThumbnailUrl(resolvedEditingBook.sampleThumbnailUrl || '');
      setSampleStoragePath(resolvedEditingBook.sampleStoragePath || '');
      setThumbnailSource(
        resolvedEditingBook.thumbnailSource ||
          (resolvedEditingBook.sampleThumbnailUrl ? 'custom_cover' : 'none')
      );
      setThumbnailStoragePath(resolvedEditingBook.thumbnailStoragePath || '');
      setCustomCoverStoragePath(resolvedEditingBook.customCoverStoragePath || '');
      setPdfFirstPageThumbnailUrl(resolvedEditingBook.pdfFirstPageThumbnailUrl || '');
      setThumbnailError('');
      setLocalPdfBytes(null);
      const resolvedAccess = resolveBookAccessType(resolvedEditingBook);
      setAccessType(resolvedAccess);
      setOriginalAccessType(resolvedAccess);
      setConversionConfirmed(resolvedAccess === 'free');
      setPreviewPercentage(resolvedEditingBook.previewPercentage || DEFAULT_PREVIEW_PERCENTAGE);
      setPreviewPageCount(resolvedEditingBook.previewPageCount || 0);
      setPreviewPdfUrl(resolvedEditingBook.previewPdfUrl || '');
      setPreviewStoragePath(resolvedEditingBook.previewStoragePath || '');
      setPreviewFileSizeBytes(resolvedEditingBook.previewFileSizeBytes || 0);
      setPreviewLocalBytes(null);
      setPreviewSinglePageWarning('');
      setPreviewError('');
      setIsPreviewPdfModalOpen(false);
      setIsFirstPageLightboxOpen(false);
      setBuyNowOverride(resolvedEditingBook.buyNowOverride || 'inherit');
      setWhatsappBookingOverride(resolvedEditingBook.whatsappBookingOverride || 'inherit');
      setWhatsappBookingMessage(resolvedEditingBook.whatsappBookingMessage || '');
      setTheme(resolvedEditingBook.theme || 'cover-indigo');
      setDescription(resolvedEditingBook.description);
      setIsPublishedDraft(resolvedEditingBook.isPublished !== false);
    } else {
      resetBookFields();
    }
  }, [resolvedEditingBook, bookAssets]);

  function resetBookFields() {
    setDraftBookId(`book-${Date.now()}`);
    setTitle('');
    setCategory(CATEGORIES[0]);
    setPrice('');
    setMrp('');
    setPages('');
    setRating('4.8');
    setPayuUrl('');
    setPdfUrl('');
    setPrivateStoragePath('');
    setFirebaseDeliveryEnabled(true);
    setAlternativeDeliveryMode('none');
    setAlternativeUrlVerified(false);
    setAlternativeUrlError('');
    setAssetMaxDownloads(String(BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads));
    setSamplePdfUrl('');
    setSampleThumbnailUrl('');
    setSampleStoragePath('');
    setThumbnailSource('none');
    setThumbnailStoragePath('');
    setCustomCoverStoragePath('');
    setPdfFirstPageThumbnailUrl('');
    setThumbnailError('');
    setLocalPdfBytes(null);
    setAccessType('paid');
    setOriginalAccessType('paid');
    setConversionConfirmed(false);
    setPreviewPercentage(DEFAULT_PREVIEW_PERCENTAGE);
    setPreviewPageCount(0);
    setPreviewPdfUrl('');
    setPreviewStoragePath('');
    setPreviewFileSizeBytes(0);
    setPreviewLocalBytes(null);
    setPreviewSinglePageWarning('');
    setPreviewError('');
    setGeneratingPreview(false);
    setIsPreviewPdfModalOpen(false);
    setIsFirstPageLightboxOpen(false);
    setBuyNowOverride('inherit');
    setWhatsappBookingOverride('inherit');
    setWhatsappBookingMessage('');
    setTheme('cover-indigo');
    setDescription('');
    setIsPublishedDraft(true);
    setSelectedPdfMeta(null);
  }

  const handleSelectBookForEdit = (book: BookItem) => {
    setFullEditorId(activeTab === 'files' ? book.id : '');
    setLocalEditingBook(book);
    onSelectEditBook?.(book);
    setActiveTab('books');
    window.setTimeout(() => {
      document.getElementById('ownerBookForm')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const generateAndUploadFirstPageThumbnail = async (
    bytes: Uint8Array,
    targetId: string,
    forceReplaceActiveCover: boolean
  ) => {
    setThumbnailError('');
    try {
      const rendered = await renderPdfFirstPageToThumbnail(bytes, {
        fileNamePrefix: `${targetId}-first-page`,
      });
      let publicUrl = rendered.dataUrl;
      let storedPath = '';
      try {
        const uploaded = await uploadBookThumbnail(targetId, rendered.file, 'first_page');
        publicUrl = uploaded.downloadUrl;
        storedPath = uploaded.storagePath;
      } catch (storageErr) {
        const storageMsg =
          storageErr instanceof Error
            ? storageErr.message
            : 'Firebase Storage public thumbnail upload unavailable.';
        setThumbnailError(
          `Page 1 rendered locally, but public Storage upload failed (${storageMsg}). You can retry or upload a custom cover.`
        );
      }

      if (storedPath) {
        setThumbnailStoragePath(storedPath);
        setSampleStoragePath(storedPath);
      }
      if (publicUrl.startsWith('https://')) {
        setPdfFirstPageThumbnailUrl(publicUrl);
      }
      // Preserve an admin's manually uploaded custom cover unless explicitly regenerating/restoring
      if (forceReplaceActiveCover || thumbnailSource !== 'custom_cover') {
        if (publicUrl.startsWith('https://')) {
          setSampleThumbnailUrl(publicUrl);
          setThumbnailSource('pdf_first_page');
        }
      }
      return { ok: publicUrl.startsWith('https://'), publicUrl, storedPath };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not extract Page 1 thumbnail from this PDF. Upload a custom cover instead.';
      setThumbnailError(msg);
      return { ok: false, publicUrl: '', storedPath: '' };
    }
  };

  const generateAndUploadBookPreviewPdf = async (
    bytes: Uint8Array,
    targetId: string,
    pct: number = previewPercentage
  ): Promise<boolean> => {
    setGeneratingPreview(true);
    setPreviewError('');
    setPreviewSinglePageWarning('');
    try {
      const generated = await generateStandalonePdfPreview(bytes, {
        previewPercentage: pct,
        fileNamePrefix: `${targetId}-preview`,
        createObjectUrl: false,
      });
      setPreviewLocalBytes(generated.bytes);
      setPreviewPageCount(generated.previewPageCount);
      setPreviewPercentage(generated.previewPercentage);
      setPreviewFileSizeBytes(generated.fileSizeBytes);
      if (generated.isSinglePageWarning && generated.warning) {
        setPreviewSinglePageWarning(generated.warning);
      }

      let uploadedUrl = '';
      let uploadedPath = '';
      try {
        const res = await uploadPublicBookPreviewPdf(targetId, generated.file, {
          previewPageCount: generated.previewPageCount,
          totalPages: generated.totalPages,
          previewPercentage: generated.previewPercentage,
        });
        uploadedUrl = res.downloadUrl;
        uploadedPath = res.storagePath;
      } catch (storageErr) {
        const msg =
          storageErr instanceof Error
            ? storageErr.message
            : 'Public preview Storage upload unavailable.';
        setPreviewError(
          `Standalone ${generated.previewPercentage}% preview (${generated.previewPageCount} of ${generated.totalPages} pages) generated locally, but Firebase public_samples upload failed (${msg}). Retry before publishing Paid PDF.`
        );
      }

      if (uploadedPath) {
        setPreviewStoragePath(uploadedPath);
      }
      if (uploadedUrl) {
        setPreviewPdfUrl(uploadedUrl);
        if (!samplePdfUrl.trim()) {
          setSamplePdfUrl(uploadedUrl);
        }
      }
      return Boolean(uploadedUrl);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not generate standalone 10% preview PDF from this file.';
      setPreviewError(msg);
      return false;
    } finally {
      setGeneratingPreview(false);
    }
  };

  const handleStorageUpload = async (
    kind: 'private_pdf' | 'sample_pdf' | 'thumbnail' | 'pdf_thumb_only',
    file: File | null
  ) => {
    if (!file || uploadingField) return;
    setUploadingField(kind);
    try {
      if (kind === 'private_pdf') {
        const localInfo = await inspectLocalPdfFile(file);
        const bytes = new Uint8Array(await file.arrayBuffer());
        setLocalPdfBytes(bytes);
        setSelectedPdfMeta({
          fileName: localInfo.fileName,
          fileSizeKb: localInfo.fileSizeKb,
          pageCount: localInfo.pageCount,
        });
        if (!pages.trim() || Number(pages) <= 0) {
          setPages(String(localInfo.pageCount));
        }
        if (!title.trim() && localInfo.suggestedTitle) {
          setTitle(localInfo.suggestedTitle);
        }

        const res = await uploadPrivateBookPdf(draftBookId, file);
        setPrivateStoragePath(res.storagePath);
        setFirebaseDeliveryEnabled(true);

        const thumbRes = await generateAndUploadFirstPageThumbnail(bytes, draftBookId, false);
        let previewOk = false;
        if (accessType === 'paid') {
          previewOk = await generateAndUploadBookPreviewPdf(bytes, draftBookId, previewPercentage);
        }
        onNotify(
          thumbRes.ok && (accessType === 'free' || previewOk)
            ? `Private PDF uploaded (${res.storagePath} · ${localInfo.pageCount} pp), Page 1 cover${
                accessType === 'paid' ? ` & ${previewPercentage}% preview PDF` : ''
              } generated automatically.`
            : `Private PDF uploaded (${res.storagePath} · ${localInfo.pageCount} pp). Review thumbnail/preview and save book.`
        );
      } else if (kind === 'pdf_thumb_only') {
        const localInfo = await inspectLocalPdfFile(file);
        const bytes = new Uint8Array(await file.arrayBuffer());
        setLocalPdfBytes(bytes);
        setSelectedPdfMeta({
          fileName: localInfo.fileName,
          fileSizeKb: localInfo.fileSizeKb,
          pageCount: localInfo.pageCount,
        });
        if (!pages.trim() || Number(pages) <= 0) {
          setPages(String(localInfo.pageCount));
        }
        if (!title.trim() && localInfo.suggestedTitle) {
          setTitle(localInfo.suggestedTitle);
        }
        const thumbRes = await generateAndUploadFirstPageThumbnail(bytes, draftBookId, true);
        if (accessType === 'paid') {
          await generateAndUploadBookPreviewPdf(bytes, draftBookId, previewPercentage);
        }
        if (thumbRes.ok) {
          onNotify(
            `Page 1 thumbnail${
              accessType === 'paid' ? ` & ${previewPercentage}% preview` : ''
            } generated from ${localInfo.fileName} without uploading the full PDF to Firebase Storage.`
          );
        }
      } else if (kind === 'sample_pdf') {
        const res = await uploadPublicBookSample(draftBookId, file, 'sample_pdf');
        setSamplePdfUrl(res.downloadUrl);
        if (!sampleStoragePath) setSampleStoragePath(res.storagePath);
        onNotify('Public sample PDF uploaded.');
      } else {
        const imgCheck = validateCustomCoverImageFile(file);
        if (!imgCheck.valid) {
          setThumbnailError(imgCheck.error || 'Invalid cover image.');
          onNotify(imgCheck.error || 'Invalid cover image.');
          return;
        }
        setThumbnailError('');
        const res = await uploadBookThumbnail(draftBookId, file, 'custom_cover');
        setSampleThumbnailUrl(res.downloadUrl);
        setCustomCoverStoragePath(res.storagePath);
        setSampleStoragePath(res.storagePath);
        setThumbnailSource('custom_cover');
        onNotify('Custom cover uploaded and set as active product thumbnail.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Storage upload failed.';
      onNotify(msg);
    } finally {
      setUploadingField(null);
    }
  };

  const handleRegenerateFirstPageThumbnail = async () => {
    if (!localPdfBytes || uploadingField) {
      onNotify('Select a local PDF first to regenerate the Page 1 thumbnail.');
      return;
    }
    setUploadingField('pdf_thumb_only');
    try {
      const res = await generateAndUploadFirstPageThumbnail(localPdfBytes, draftBookId, true);
      if (res.ok) {
        onNotify('Regenerated Page 1 PDF cover thumbnail.');
      }
    } finally {
      setUploadingField(null);
    }
  };

  const handleRestorePdfFirstPageCover = () => {
    if (!pdfFirstPageThumbnailUrl) {
      onNotify('No extracted PDF first-page thumbnail is stored for this product yet.');
      return;
    }
    setSampleThumbnailUrl(pdfFirstPageThumbnailUrl);
    if (thumbnailStoragePath) {
      setSampleStoragePath(thumbnailStoragePath);
    }
    setThumbnailSource('pdf_first_page');
    setThumbnailError('');
    onNotify('Restored automatic PDF Page 1 thumbnail as the product cover.');
  };

  const handleVerifyAlternativeDeliveryUrl = async () => {
    if (verifyingAltUrl) return;
    setVerifyingAltUrl(true);
    setAlternativeUrlError('');
    try {
      const syntax = validateAlternativeDeliveryUrlSyntax(pdfUrl);
      if (!syntax.valid) {
        setAlternativeUrlVerified(false);
        setAlternativeUrlError(syntax.error || 'Invalid HTTPS URL.');
        onNotify(syntax.error || 'Invalid HTTPS URL.');
        return;
      }
      setPdfUrl(syntax.normalizedUrl);
      setAlternativeUrlVerified(true);
      setAlternativeUrlError('');
      onNotify('Alternative HTTPS delivery URL validated and marked ready.');
    } finally {
      setVerifyingAltUrl(false);
    }
  };

  const isConvertingPaidToFree =
    accessType === 'free' && (!resolvedEditingBook || originalAccessType === 'paid');
  const isConvertingFreeToPaid =
    Boolean(resolvedEditingBook) && originalAccessType === 'free' && accessType === 'paid';

  const bookPublishRules = useMemo(
    () =>
      evaluateOptionalDeliveryPublishRules({
        accessType,
        title,
        category,
        description,
        price: accessType === 'free' ? 0 : Number(price) || 0,
        firebaseDeliveryEnabled,
        firebaseStoragePath: privateStoragePath,
        firebaseUploadVerified: Boolean(
          /^private_pdfs\/[a-zA-Z0-9_.\-\/]{3,240}$/.test(privateStoragePath.trim())
        ),
        alternativeDeliveryMode,
        alternativeDeliveryUrl: pdfUrl,
        alternativeUrlVerified,
        globalBuyNowEnabled: paymentSettings.buyNowEnabled !== false,
        globalWhatsAppEnabled: paymentSettings.whatsappBookingEnabled !== false,
        buyNowOverride,
        whatsappBookingOverride,
        previewRequired: accessType === 'paid' && Boolean(localPdfBytes),
        previewGenerated: Boolean(previewPdfUrl || previewStoragePath),
        previewError: previewError || undefined,
        convertingPaidToFree: isConvertingPaidToFree,
        freeDistributionConfirmed: conversionConfirmed,
      }),
    [
      accessType,
      title,
      category,
      description,
      price,
      firebaseDeliveryEnabled,
      privateStoragePath,
      alternativeDeliveryMode,
      pdfUrl,
      alternativeUrlVerified,
      paymentSettings.buyNowEnabled,
      paymentSettings.whatsappBookingEnabled,
      buyNowOverride,
      whatsappBookingOverride,
      localPdfBytes,
      previewPdfUrl,
      previewStoragePath,
      previewError,
      isConvertingPaidToFree,
      conversionConfirmed,
    ]
  );

  const previewEffectiveOptions = useMemo(
    () =>
      resolveEffectivePaymentOptions(
        {
          id: draftBookId,
          title: title || 'Product',
          category,
          accessType,
          price: accessType === 'free' ? 0 : Number(price) || 0,
          mrp: accessType === 'free' ? 0 : Number(mrp) || 0,
          rating: Number(rating) || 4.8,
          pages: Number(pages) || 1,
          totalPages: Number(pages) || 1,
          previewPercentage: accessType === 'paid' ? previewPercentage : undefined,
          previewPageCount: accessType === 'paid' ? previewPageCount : undefined,
          previewPdfUrl: accessType === 'paid' ? previewPdfUrl : undefined,
          theme,
          payuUrl,
          pdfUrl: '',
          description,
          firebaseDeliveryEnabled,
          deliveryProvider: bookPublishRules.deliveryProvider,
          deliveryStatus: bookPublishRules.deliveryStatus,
          buyNowOverride,
          whatsappBookingOverride,
          whatsappBookingMessage: whatsappBookingMessage.trim() || undefined,
        },
        paymentSettings
      ),
    [
      draftBookId,
      title,
      category,
      accessType,
      price,
      mrp,
      rating,
      pages,
      previewPercentage,
      previewPageCount,
      previewPdfUrl,
      theme,
      payuUrl,
      description,
      firebaseDeliveryEnabled,
      bookPublishRules.deliveryProvider,
      bookPublishRules.deliveryStatus,
      buyNowOverride,
      whatsappBookingOverride,
      whatsappBookingMessage,
      paymentSettings,
    ]
  );

  const submitBookRecord = async (forceSaveAsDraft: boolean) => {
    const targetBookId = resolvedEditingBook ? resolvedEditingBook.id : draftBookId;
    const cleanTitle = title.trim();
    const cleanPayu = normalizeHttpsUrl(payuUrl);
    const cleanAltUrl =
      !firebaseDeliveryEnabled && alternativeDeliveryMode === 'verified_https'
        ? normalizeHttpsUrl(pdfUrl)
        : '';
    const cleanPrivatePath = firebaseDeliveryEnabled ? privateStoragePath.trim() : '';
    const cleanSamplePdf = normalizeHttpsUrl(samplePdfUrl);
    const cleanSampleThumb = normalizeHttpsUrl(sampleThumbnailUrl);
    const cleanPdfFirstPageThumb = normalizeHttpsUrl(pdfFirstPageThumbnailUrl);
    const cleanSampleStoragePath = sampleStoragePath.trim();
    const cleanDesc = description.trim();
    const willPublish = !forceSaveAsDraft && isPublishedDraft;

    if (cleanTitle.length < BLUEPRINT_LIMITS.book.titleMin) {
      onNotify('Book title must be at least 2 characters.');
      return;
    }
    if (!BLUEPRINT_LIMITS.book.payuUrlPattern.test(cleanPayu)) {
      onNotify('Custom payment link must start with https:// or be left blank.');
      return;
    }
    if (cleanAltUrl) {
      const syntax = validateAlternativeDeliveryUrlSyntax(cleanAltUrl);
      if (!syntax.valid) {
        onNotify(syntax.error || 'Alternative HTTPS URL is invalid.');
        return;
      }
    }
    if (!BLUEPRINT_LIMITS.book.samplePdfUrlPattern.test(cleanSamplePdf)) {
      onNotify('Sample PDF URL must start with https:// or be left blank.');
      return;
    }
    if (!BLUEPRINT_LIMITS.book.sampleThumbnailUrlPattern.test(cleanSampleThumb)) {
      onNotify('Sample thumbnail URL must start with https:// or be left blank.');
      return;
    }
    if (cleanDesc.length < BLUEPRINT_LIMITS.book.descriptionMin) {
      onNotify('Description must be at least 4 characters.');
      return;
    }

    if (isConvertingFreeToPaid && !conversionConfirmed) {
      onNotify(
        'Please confirm the Free → Paid conversion checkbox and set a valid price (₹1+) before saving.'
      );
      return;
    }

    if (willPublish && !bookPublishRules.canPublishToStorefront) {
      onNotify(
        bookPublishRules.blockers[0] ||
          'Configure a verified delivery source or save this product as a Draft.'
      );
      return;
    }

    const isFreeProduct = accessType === 'free';
    const numPrice = isFreeProduct ? 0 : Math.max(1, Math.round(Number(price) || 0));
    const numMrp = Math.round(Number(mrp) || 0);
    const resolvedTotalPages = Math.max(1, Math.round(Number(pages) || 1));
    const resolvedDeliveryProvider: DeliveryProvider = bookPublishRules.deliveryProvider;
    const resolvedDeliveryStatus: DeliveryStatus = bookPublishRules.deliveryStatus;
    const hasVerifiedAsset = bookPublishRules.hasValidDeliverySource;
    const resolvedThumbSource: ThumbnailSource = cleanSampleThumb
      ? thumbnailSource === 'none'
        ? 'custom_cover'
        : thumbnailSource
      : 'none';
    const cleanPreviewPdf = isFreeProduct ? '' : normalizeHttpsUrl(previewPdfUrl);

    const entry: BookItem = {
      ...(resolvedEditingBook
        ? {
            subtitle: resolvedEditingBook.subtitle,
            author: resolvedEditingBook.author,
            publisher: resolvedEditingBook.publisher,
            language: resolvedEditingBook.language,
            subcategory: resolvedEditingBook.subcategory,
            tags: resolvedEditingBook.tags,
            shortDescription: resolvedEditingBook.shortDescription,
            learningOutcomes: resolvedEditingBook.learningOutcomes,
            targetAudience: resolvedEditingBook.targetAudience,
            examRelevance: resolvedEditingBook.examRelevance,
            importantTopics: resolvedEditingBook.importantTopics,
            chapters: resolvedEditingBook.chapters,
            seoTitle: resolvedEditingBook.seoTitle,
            seoDescription: resolvedEditingBook.seoDescription,
            seoSlug: resolvedEditingBook.seoSlug,
            fileHashSha256: resolvedEditingBook.fileHashSha256,
            fileSizeBytes: resolvedEditingBook.fileSizeBytes,
          }
        : {}),
      id: targetBookId,
      title: cleanTitle.slice(0, BLUEPRINT_LIMITS.book.titleMax),
      category,
      accessType,
      paymentTier: isFreeProduct ? 'free' : 'paid',
      freeDownloadConfirmedByAdmin: isFreeProduct ? conversionConfirmed : undefined,
      price: numPrice,
      mrp: isFreeProduct ? 0 : numMrp > numPrice ? numMrp : Math.round(numPrice * 1.8),
      rating: Math.min(5, Math.max(1, Number(rating) || 4.8)),
      pages: resolvedTotalPages,
      totalPages: resolvedTotalPages,
      previewPercentage: isFreeProduct ? undefined : previewPercentage,
      previewPageCount:
        isFreeProduct
          ? undefined
          : previewPageCount > 0
          ? previewPageCount
          : calculatePreviewPageCount(resolvedTotalPages, previewPercentage).previewPageCount,
      previewPdfUrl: cleanPreviewPdf.slice(0, BLUEPRINT_LIMITS.book.samplePdfUrlMax) || undefined,
      previewStoragePath: isFreeProduct
        ? undefined
        : previewStoragePath.trim().slice(0, 260) || undefined,
      previewFileSizeBytes:
        isFreeProduct ? undefined : previewFileSizeBytes > 0 ? previewFileSizeBytes : undefined,
      theme,
      payuUrl: isFreeProduct ? '' : cleanPayu.slice(0, BLUEPRINT_LIMITS.book.payuUrlMax),
      pdfUrl: isFreeProduct && conversionConfirmed && alternativeUrlVerified ? cleanAltUrl : '',
      hasDigitalFile: hasVerifiedAsset,
      firebaseDeliveryEnabled,
      deliveryProvider: resolvedDeliveryProvider,
      deliveryStatus: resolvedDeliveryStatus,
      buyNowOverride: isFreeProduct ? 'off' : buyNowOverride,
      whatsappBookingOverride: isFreeProduct ? 'off' : whatsappBookingOverride,
      whatsappBookingMessage: isFreeProduct
        ? undefined
        : whatsappBookingMessage.trim().slice(0, 600) || undefined,
      samplePdfUrl: isFreeProduct
        ? ''
        : (cleanSamplePdf || cleanPreviewPdf).slice(0, BLUEPRINT_LIMITS.book.samplePdfUrlMax),
      sampleThumbnailUrl: cleanSampleThumb.slice(0, BLUEPRINT_LIMITS.book.sampleThumbnailUrlMax),
      sampleStoragePath: cleanSampleStoragePath.slice(0, BLUEPRINT_LIMITS.book.sampleStoragePathMax),
      thumbnailSource: resolvedThumbSource,
      thumbnailStoragePath: thumbnailStoragePath.trim().slice(0, 260) || undefined,
      customCoverStoragePath: customCoverStoragePath.trim().slice(0, 260) || undefined,
      pdfFirstPageThumbnailUrl: cleanPdfFirstPageThumb.slice(0, 500) || undefined,
      description: cleanDesc.slice(0, BLUEPRINT_LIMITS.book.descriptionMax),
      isPublished: willPublish,
      download_count: resolvedEditingBook?.download_count ?? 0,
    };

    setIsSaving(true);
    try {
      const existingAsset = bookAssets[targetBookId];
      await onSaveBook(entry, Boolean(resolvedEditingBook), {
          ...(existingAsset || {}),
          bookId: targetBookId,
          pdfUrl: cleanAltUrl.slice(0, BLUEPRINT_LIMITS.bookAsset.pdfUrlMax),
          storagePath: cleanPrivatePath.slice(0, BLUEPRINT_LIMITS.bookAsset.storagePathMax),
          firebaseStoragePath: cleanPrivatePath.slice(0, BLUEPRINT_LIMITS.bookAsset.storagePathMax) || undefined,
          firebaseDeliveryEnabled,
          deliveryProvider: resolvedDeliveryProvider,
          deliveryStatus: resolvedDeliveryStatus,
          alternativeDeliveryUrl: cleanAltUrl.slice(0, BLUEPRINT_LIMITS.bookAsset.pdfUrlMax) || undefined,
          alternativeUrlVerified:
            resolvedDeliveryProvider === 'verified_https' && alternativeUrlVerified,
          alternativeUrlVerifiedAt:
            resolvedDeliveryProvider === 'verified_https' && alternativeUrlVerified
              ? new Date().toISOString()
              : existingAsset?.alternativeUrlVerifiedAt,
          maxDownloads: Math.min(
            BLUEPRINT_LIMITS.bookAsset.maxDownloadsCap,
            Math.max(
              1,
              Math.round(Number(assetMaxDownloads) || BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads)
            )
          ),
      });
      if (forceSaveAsDraft) {
        onNotify(`Saved "${cleanTitle}" as a private Draft (not visible on public storefront).`);
      }
      if (resolvedEditingBook) {
        setLocalEditingBook(null);
      } else {
        resetBookFields();
      }
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not save book. Please verify your admin permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitBookRecord(false);
  };

  const handlePaymentsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUpi = upiId.trim();
    const cleanPayu = normalizeHttpsUrl(defaultPayuUrl);
    const cleanWa = whatsappNumber.replace(/\D/g, '');

    if (!BLUEPRINT_LIMITS.payment.upiIdPattern.test(cleanUpi)) {
      onNotify('Please enter a valid UPI ID (e.g. 9641570914@ybl) or leave empty.');
      return;
    }
    if (!BLUEPRINT_LIMITS.payment.defaultPayuUrlPattern.test(cleanPayu)) {
      onNotify('Default PayU link must start with https:// or be left blank.');
      return;
    }
    if (!BLUEPRINT_LIMITS.payment.whatsappPattern.test(cleanWa)) {
      onNotify('WhatsApp number must be 10–16 digits including country code.');
      return;
    }

    setIsSaving(true);
    try {
      await onSavePaymentSettings({
        ...paymentSettings,
        upiId: cleanUpi,
        merchantName: merchantName.trim() || STORE_INFO.fullStoreName,
        defaultPayuUrl: cleanPayu,
        whatsappNumber: cleanWa,
      });
      onNotify('Payment settings saved to Firebase.');
    } catch {
      onNotify('Could not save payment settings. Please check your admin permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyEmbedHtml = async () => {
    const html = buildFixedGoogleSitesHtml(books, paymentSettings);
    try {
      await navigator.clipboard.writeText(html);
      setCopiedEmbed(true);
      onNotify('Mobile-fixed Google Sites HTML copied to clipboard.');
      window.setTimeout(() => setCopiedEmbed(false), 2500);
    } catch {
      downloadTextFile('index.html', html, 'text/html');
      onNotify('Hostable index.html downloaded.');
    }
  };

  const pendingOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status === 'pending_verification' &&
          o.paymentStatus !== 'failed' &&
          o.paymentStatus !== 'refunded'
      ).length,
    [orders]
  );

  const openEnquiriesCount = useMemo(
    () => cspEnquiries.filter((e) => e.status === 'new' || e.status === 'in_progress').length,
    [cspEnquiries]
  );

  const navItems: NavItemConfig[] = useMemo(
    () => [
      {
        id: 'overview',
        group: 'Core & Analytics',
        label: 'Overview',
        title: 'Store Overview',
        description: 'Live revenue snapshot, pending verifications, open CSP enquiries, and store health.',
        icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'analytics',
        group: 'Core & Analytics',
        label: 'Sales Analytics',
        title: 'Verified Sales Analytics',
        description:
          'Date-filtered revenue breakdown computed strictly from verified PayU & UPI payments.',
        icon: <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'banners',
        group: 'Core & Analytics',
        label: 'Banners & Offers',
        title: 'Homepage Banners & Referral Offers',
        description:
          'Add, edit, upload artwork, schedule, reorder, and preview desktop side-by-side & mobile homepage banners.',
        icon: <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: homepageBanners.length > 0 ? homepageBanners.length : undefined,
        badgeTone: 'indigo',
      },
      {
        id: 'quick-add',
        group: 'Catalogue & Orders',
        label: 'Quick Add Books',
        title: 'Quick Add Books (Drive link)',
        description:
          'Add one or many PDF books in seconds by pasting a title, a Google Drive link, a price and the page count. No file upload needed.',
        icon: <ListPlus className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'books',
        group: 'Catalogue & Orders',
        label: 'Books & Catalogue',
        title: resolvedEditingBook ? `Edit Book · ${resolvedEditingBook.title}` : 'Books & Catalogue',
        description: 'Publish new PDF editions, upload cover thumbnails, manage prices, and toggle storefront visibility.',
        icon: <BookPlus className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: books.length,
        badgeTone: 'neutral',
      },
      {
        id: 'files',
        group: 'Catalogue & Orders',
        label: 'PDF File Management',
        title: 'Private PDF Assets & Download Logs',
        description: 'Attach Google Drive PDFs, inspect file sources, and review download logs.',
        icon: <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'orders',
        group: 'Catalogue & Orders',
        label: 'Orders',
        title: 'Customer Orders & Fulfillment',
        description: 'Search, filter, update PDF delivery links, adjust download caps, and inspect audit trails.',
        icon: <PackageCheck className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: orders.length,
        badgeTone: 'neutral',
      },
      {
        id: 'verification',
        group: 'Catalogue & Orders',
        label: 'Payment Verification',
        title: 'Payment Verification & Gateway Ledger',
        description:
          'Verify manual UPI UTR submissions and PayU link payments, then approve orders to deliver PDFs.',
        icon: <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: pendingOrdersCount > 0 ? pendingOrdersCount : undefined,
        badgeTone: 'amber',
      },
      {
        id: 'customers',
        group: 'Audience & Support',
        label: 'Customers',
        title: 'Customer Accounts & Verified Spend',
        description: 'Registered buyers synced from Firestore with real verified order counts and admin role controls.',
        icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: customers.length,
        badgeTone: 'neutral',
      },
      {
        id: 'promo',
        group: 'Audience & Support',
        label: 'Promo Codes',
        title: 'Promo Codes & Discounts',
        description: 'Create percentage or flat discount codes with live verified redemption and savings metrics.',
        icon: <Tag className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: promoCodes.length,
        badgeTone: 'neutral',
      },
      {
        id: 'reviews',
        group: 'Audience & Support',
        label: 'Reviews',
        title: 'Reader Reviews Moderation',
        description: 'Filter customer ratings by stars or visibility, hide inappropriate posts, or clean up entries.',
        icon: <Star className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: allReviews.length,
        badgeTone: 'neutral',
      },
      {
        id: 'alerts',
        group: 'Audience & Support',
        label: 'Price Alerts',
        title: 'Customer Price-Drop Watchers',
        description: 'Track readers watching book editions for price drops and toggle or remove alert subscriptions.',
        icon: <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: priceAlerts.length,
        badgeTone: 'neutral',
      },
      {
        id: 'subscribers',
        group: 'Audience & Support',
        label: 'Newsletter Subscribers',
        title: 'Release Alert Subscribers',
        description: 'Filter verified email subscribers by signup date, copy filtered lists, and export CSV.',
        icon: <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: subscribers.length,
        badgeTone: 'neutral',
      },
      {
        id: 'enquiries',
        group: 'Audience & Support',
        label: 'CSP Service Enquiries',
        title: 'CSP & Printing Service Enquiries',
        description: 'Respond to PAN, Voter ID, PVC Printing, and Banking CSP requests via Call, WhatsApp, or status updates.',
        icon: <Headset className="w-4 h-4 shrink-0" aria-hidden="true" />,
        badge: openEnquiriesCount > 0 ? openEnquiriesCount : undefined,
        badgeTone: 'indigo',
      },
      {
        id: 'payment-controls',
        group: 'Configuration',
        label: 'Payment & Booking',
        title: 'Store Payment & Booking Controls',
        description:
          'Toggle global Buy Now & WhatsApp Booking switches, customize the pre-filled WhatsApp template, and configure product-level overrides.',
        icon: <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'site-sections',
        group: 'Configuration',
        label: 'Site Sections',
        title: 'Site Sections On / Off',
        description:
          'Switch homepage sections and Smart Tools (such as the Document Checklist) on or off without changing any code.',
        icon: <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        id: 'settings',
        group: 'Configuration',
        label: 'Store Settings',
        title: 'Store Payment, Export & Admin Settings',
        description: 'Configure UPI/PayU/WhatsApp details, generate custom checkout links, export Google Sites HTML, and manage admins.',
        icon: <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
    [
      resolvedEditingBook,
      books.length,
      homepageBanners.length,
      orders.length,
      pendingOrdersCount,
      customers.length,
      promoCodes.length,
      allReviews.length,
      priceAlerts.length,
      subscribers.length,
      openEnquiriesCount,
    ]
  );

  const activeNav = useMemo(
    () => navItems.find((item) => item.id === activeTab) || navItems[0],
    [navItems, activeTab]
  );

  const groups: NavItemConfig['group'][] = [
    'Core & Analytics',
    'Catalogue & Orders',
    'Audience & Support',
    'Configuration',
  ];

  return (
    <section
      id="ownerPanel"
      aria-label="Admin Management System"
      className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden"
    >
      {/* Top Bar */}
      <div className="bg-slate-50/90 border-b border-slate-200 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#1e1b4b] text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-editorial text-base sm:text-lg font-semibold text-slate-900 truncate">
              Admin Management Console
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              {STORE_INFO.fullStoreName} &middot; 16 Live Firestore Sections
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onRefreshAdminOverview && !isBootstrappedAdmin && (
            <button
              type="button"
              disabled={refreshingSync}
              onClick={async () => {
                setRefreshingSync(true);
                try {
                  await onRefreshAdminOverview();
                  onNotify('Synced latest storewide admin overview.');
                } catch {
                  onNotify('Could not refresh overview right now.');
                } finally {
                  setRefreshingSync(false);
                }
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshingSync ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Sync Overview</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              downloadTextFile(
                'pdf-books-catalog.json',
                JSON.stringify(books, null, 2),
                'application/json'
              );
              onNotify('Catalog JSON exported.');
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={handleCopyEmbedHtml}
            className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] inline-flex items-center gap-1.5 transition-colors"
          >
            {copiedEmbed ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedEmbed ? 'Copied HTML' : 'Google Sites HTML'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadTextFile(
                'index.html',
                buildFixedGoogleSitesHtml(books, paymentSettings),
                'text/html'
              );
              onNotify('Hostable index.html downloaded.');
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 text-white hover:bg-emerald-800 inline-flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download HTML</span>
          </button>
          <button
            type="button"
            onClick={onClosePanel}
            aria-label="Close admin console"
            className="min-h-[36px] min-w-[36px] px-2 py-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 inline-flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="flex flex-col lg:flex-row">
        {/* Mobile & Tablet Horizontal Navigation */}
        <div className="lg:hidden border-b border-slate-200 bg-slate-50/70 px-4 py-2.5">
          <div
            role="tablist"
            aria-label="Admin sections"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
          >
            {navItems.map((item) => {
              const selected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(item.id)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                    selected
                      ? 'bg-[#1e1b4b] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        selected
                          ? 'bg-white/20 text-white'
                          : item.badgeTone === 'amber'
                          ? 'bg-amber-100 text-amber-800'
                          : item.badgeTone === 'indigo'
                          ? 'bg-indigo-100 text-indigo-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Sidebar Navigation */}
        <aside
          aria-label="Admin sidebar navigation"
          className="hidden lg:block w-64 shrink-0 border-r border-slate-200 bg-slate-50/60 p-3.5 space-y-4"
        >
          {groups.map((group) => (
            <div key={group} className="space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group}
              </div>
              {navItems
                .filter((item) => item.group === group)
                .map((item) => {
                  const selected = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      aria-current={selected ? 'page' : undefined}
                      className={`w-full min-h-[38px] px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between gap-2 text-left transition-colors ${
                        selected
                          ? 'bg-[#1e1b4b] text-white shadow-xs'
                          : 'text-slate-700 hover:bg-white hover:text-slate-950'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        {item.icon}
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span
                          className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded shrink-0 ${
                            selected
                              ? 'bg-white/20 text-white'
                              : item.badgeTone === 'amber'
                              ? 'bg-amber-100 text-amber-800'
                              : item.badgeTone === 'indigo'
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-slate-200/70 text-slate-700'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
        </aside>

        {/* Active Section Viewport */}
        <div className="flex-1 min-w-0 p-4 sm:p-6 space-y-5">
          {!isBootstrappedAdmin && (
            <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                Use Quick Edit in Books & Catalogue to update prices and details without Google Drive. Only the primary owner can add or remove admins.
              </p>
            </div>
          )}

          {/* Section Contextual Title Header */}
          <div className="border-b border-slate-100 pb-3.5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
                Admin / {activeNav.group}
              </div>
              <h3 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                {activeNav.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{activeNav.description}</p>
            </div>
          </div>

          {/* 1. Overview */}
          {activeTab === 'overview' && (
            <AdminOverviewSection
              books={books}
              bookAssets={bookAssets}
              orders={orders}
              customers={customers}
              allReviews={allReviews}
              priceAlerts={priceAlerts}
              subscribers={subscribers}
              promoCodes={promoCodes}
              cspEnquiries={cspEnquiries}
              downloadLogs={downloadLogs}
              isAppCheckEnabled={isAppCheckEnabled}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'analytics' && <RewardAdmin books={books}/>}
          {/* 2. Sales Analytics */}
          {activeTab === 'analytics' && (
            <AdminSalesAnalyticsSection
              orders={orders}
              books={books}
              promoCodes={promoCodes}
              onNotify={onNotify}
            />
          )}

          {/* 2B. Homepage Promotional Banners */}
          {activeTab === 'banners' && (
            <AdminBannerManagerSection
              banners={homepageBanners}
              rulesPending={homepageBannersRulesPending}
              onSaveBanner={
                onSaveHomepageBanner ??
                (async () => {
                  onNotify('Banner manager handler not connected.');
                })
              }
              onDeleteBanner={
                onDeleteHomepageBanner ??
                (async () => {
                  onNotify('Banner delete handler not connected.');
                })
              }
              onReorderBanners={
                onReorderHomepageBanners ??
                (async () => {
                  onNotify('Banner reorder handler not connected.');
                })
              }
              onNotify={onNotify}
            />
          )}

          {/* 3. Books & Catalogue */}
          {activeTab === 'quick-add' && (
            <AdminQuickAddBooksSection
              books={books}
              onSaveBook={onSaveBook}
              onSaveBookAsset={onSaveBookAsset}
              onNotify={onNotify}
            />
          )}

          {activeTab === 'books' && (
            <div className="space-y-6">
              <label className="block text-sm font-semibold">
                Edit existing book
                <select className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-3 text-slate-900 dark:bg-slate-900 dark:text-white"
                  value={resolvedEditingBook?.id || ''}
                  onChange={event => {
                    const selected = books.find(item => item.id === event.target.value);
                    if (selected) handleSelectBookForEdit(selected);
                    else { setLocalEditingBook(null); onCancelEdit(); }
                  }}>
                  <option value="">＋ Add a new book</option>
                  {books.map(item => <option key={item.id} value={item.id}>
                    {item.title} · {item.accessType === 'free' ? 'Free' : '₹' + item.price}{item.isPublished === false ? ' · Draft' : ''}
                  </option>)}
                </select>
              </label>
              {resolvedEditingBook && fullEditorId !== resolvedEditingBook.id ? (
                <QuickBookEdit
                  key={resolvedEditingBook.id}
                  book={resolvedEditingBook}
                  onNotify={onNotify}
                  onClose={() => { setLocalEditingBook(null); onCancelEdit(); }}
                  onFullEdit={!isBootstrappedAdmin && resolvedEditingBook.hasDigitalFile &&
                    resolvedEditingBook.accessType !== 'free' && !bookAssets[resolvedEditingBook.id]
                    ? undefined : () => setFullEditorId(resolvedEditingBook.id)}
                />
              ) : !resolvedEditingBook ||
              (!resolvedEditingBook.hasDigitalFile && !resolvedEditingBook.pdfUrl && !bookAssets[resolvedEditingBook.id]) ||
              (resolvedEditingBook.firebaseDeliveryEnabled === false &&
                (drivePdfViewUrl(resolvedEditingBook.pdfUrl || '') ||
                  drivePdfViewUrl(bookAssets[resolvedEditingBook.id]?.driveWebViewLink || ''))) ? (
                <DriveBookForm
                  key={resolvedEditingBook?.id || 'new-drive-book'}
                  book={resolvedEditingBook}
                  asset={resolvedEditingBook ? bookAssets[resolvedEditingBook.id] : undefined}
                  onSaveBook={onSaveBook}
                  onCancel={() => {
                    setLocalEditingBook(null);
                    onCancelEdit();
                  }}
                />
              ) : (
              <form
                id="ownerBookForm"
                onSubmit={handleBookSubmit}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-50/70 border border-slate-200 rounded-xl p-4 sm:p-5"
              >
                <div className="lg:col-span-2">
                  <label htmlFor="bookTitle" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Book Title *
                  </label>
                  <input
                    id="bookTitle"
                    type="text"
                    required
                    maxLength={BLUEPRINT_LIMITS.book.titleMax}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., SSC Maths Formula Handbook"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="bookCategory" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Category *
                  </label>
                  <select
                    id="bookCategory"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className={ADMIN_INPUT_CLASS}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="bookTheme" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Cover Theme
                  </label>
                  <select
                    id="bookTheme"
                    value={theme}
                    onChange={(e) => setTheme(e.target.value as BookTheme)}
                    className={ADMIN_INPUT_CLASS}
                  >
                    {THEMES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Product Access Type (Paid PDF vs Free PDF) + Paid↔Free Conversion Confirmation */}
                <div className="sm:col-span-2 lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Product Access Type (Paid PDF vs Free PDF)
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Existing books default to Paid. Switching Paid &harr; Free requires explicit administrator confirmation.
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
                      <button
                        type="button"
                        onClick={() => {
                          if (accessType === 'paid') return;
                          setAccessType('paid');
                          setConversionConfirmed(originalAccessType === 'paid');
                          if (price === '0') setPrice('');
                          if (mrp === '0') setMrp('');
                          if (localPdfBytes && !previewPdfUrl && !generatingPreview) {
                            void generateAndUploadBookPreviewPdf(
                              localPdfBytes,
                              draftBookId,
                              previewPercentage
                            );
                          }
                        }}
                        className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 ${
                          accessType === 'paid'
                            ? 'bg-[#1e1b4b] text-white'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Paid PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (accessType === 'free') return;
                          setAccessType('free');
                          setConversionConfirmed(
                            Boolean(resolvedEditingBook && originalAccessType === 'free')
                          );
                          setPrice('0');
                          setMrp('0');
                        }}
                        className={`min-h-[32px] px-3 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 ${
                          accessType === 'free'
                            ? 'bg-emerald-700 text-white'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Free PDF (₹0)</span>
                      </button>
                    </div>
                  </div>

                  {isConvertingPaidToFree && (
                    <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-950 space-y-1.5">
                      <div className="font-bold">
                        {resolvedEditingBook
                          ? 'Confirm Paid → Free Conversion'
                          : 'Confirm Free Study Material Publication'}
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        Price will be locked to <strong>₹0 (FREE)</strong>. Visitors will be able to download the complete PDF without PayU/UPI payment (protected by rate limiting and download logs).
                      </p>
                      <label className="inline-flex items-start gap-2 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={conversionConfirmed}
                          onChange={(e) => setConversionConfirmed(e.target.checked)}
                          className="w-4 h-4 accent-emerald-700 rounded mt-0.5"
                        />
                        <span>
                          I explicitly authorize distributing this complete PDF for FREE (₹0) on Bikram PDF.
                        </span>
                      </label>
                    </div>
                  )}

                  {isConvertingFreeToPaid && (
                    <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-950 space-y-1.5">
                      <div className="font-bold">Confirm Free &rarr; Paid Conversion</div>
                      <p className="text-[11px] leading-relaxed">
                        Converting this Free PDF to Paid requires setting a Selling Price (&ge; ₹1), keeping the full file private, and generating a standalone 10% preview PDF.
                      </p>
                      <label className="inline-flex items-start gap-2 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={conversionConfirmed}
                          onChange={(e) => setConversionConfirmed(e.target.checked)}
                          className="w-4 h-4 accent-amber-700 rounded mt-0.5"
                        />
                        <span>
                          I confirm converting this product from Free to Paid (full download will require verified payment).
                        </span>
                      </label>
                    </div>
                  )}

                  {accessType === 'paid' && (
                    <div className="p-3 rounded-lg border border-indigo-200 bg-indigo-50/60 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-indigo-950">
                            Automatic First {previewPercentage}% Paid PDF Preview
                          </div>
                          <p className="text-[11px] text-indigo-800">
                            Standalone preview PDF contains only pages 1–
                            {previewPageCount ||
                              calculatePreviewPageCount(
                                Math.max(1, Number(pages) || 1),
                                previewPercentage
                              ).previewPageCount}{' '}
                            of {Math.max(1, Number(pages) || 1)} under{' '}
                            <code>public_samples/{draftBookId}/previews/preview.pdf</code>.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Preview percentage"
                            value={previewPercentage}
                            onChange={(e) => {
                              const nextPct = Math.min(10, Math.max(1, Number(e.target.value) || 10));
                              setPreviewPercentage(nextPct);
                              if (localPdfBytes) {
                                void generateAndUploadBookPreviewPdf(
                                  localPdfBytes,
                                  draftBookId,
                                  nextPct
                                );
                              }
                            }}
                            className="rounded-md border border-indigo-300 bg-white px-2 py-1 text-xs font-semibold"
                          >
                            {[10, 8, 5, 3, 2, 1].map((pct) => (
                              <option key={pct} value={pct}>
                                {pct}%
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!localPdfBytes || generatingPreview}
                            onClick={() =>
                              localPdfBytes &&
                              void generateAndUploadBookPreviewPdf(
                                localPdfBytes,
                                draftBookId,
                                previewPercentage
                              )
                            }
                            className="min-h-[30px] px-2.5 py-1 rounded-md border border-indigo-300 bg-white text-indigo-800 hover:bg-indigo-50 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3 h-3 ${generatingPreview ? 'animate-spin' : ''}`}
                            />
                            <span>{generatingPreview ? 'Generating...' : 'Regenerate Preview'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!previewLocalBytes && !previewPdfUrl}
                            onClick={() => setIsPreviewPdfModalOpen(true)}
                            className="min-h-[30px] px-2.5 py-1 rounded-md bg-indigo-700 text-white hover:bg-indigo-800 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview {previewPercentage}% PDF</span>
                          </button>
                        </div>
                      </div>
                      {previewSinglePageWarning && (
                        <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded p-2">
                          {previewSinglePageWarning}
                        </p>
                      )}
                      {previewError && (
                        <p className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded p-2">
                          {previewError}
                        </p>
                      )}
                      {previewStoragePath && !previewError && (
                        <p className="text-[11px] font-mono text-emerald-700">
                          Verified Preview: {previewStoragePath} ({previewPageCount} pages)
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="bookPrice" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Selling Price (&#8377;) *{' '}
                    {accessType === 'free' ? (
                      <span className="text-emerald-700 font-bold">(FREE ₹0)</span>
                    ) : (
                      <span className="text-slate-400 font-normal">(₹9 / ₹29 / ₹49+)</span>
                    )}
                  </label>
                  <input
                    id="bookPrice"
                    type="number"
                    min={accessType === 'free' ? 0 : 1}
                    max={accessType === 'free' ? 0 : 100000}
                    step="1"
                    required
                    disabled={accessType === 'free'}
                    value={accessType === 'free' ? '0' : price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder={accessType === 'free' ? '0 (FREE)' : '49'}
                    className={`${ADMIN_INPUT_CLASS} tabular-nums disabled:opacity-70`}
                  />
                </div>

                <div>
                  <label htmlFor="bookMrp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    MRP (&#8377;)
                  </label>
                  <input
                    id="bookMrp"
                    type="number"
                    min={accessType === 'free' ? 0 : 1}
                    max={accessType === 'free' ? 0 : 100000}
                    step="1"
                    disabled={accessType === 'free'}
                    value={accessType === 'free' ? '0' : mrp}
                    onChange={(e) => setMrp(e.target.value)}
                    placeholder={accessType === 'free' ? '0 (FREE)' : '149'}
                    className={`${ADMIN_INPUT_CLASS} tabular-nums disabled:opacity-70`}
                  />
                </div>

                <div>
                  <label htmlFor="bookPages" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Pages *
                  </label>
                  <input
                    id="bookPages"
                    type="number"
                    min="1"
                    max="20000"
                    step="1"
                    required
                    value={pages}
                    onChange={(e) => setPages(e.target.value)}
                    placeholder="112"
                    className={`${ADMIN_INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div>
                  <label htmlFor="bookRating" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Rating (1–5)
                  </label>
                  <input
                    id="bookRating"
                    type="number"
                    min="1"
                    max="5"
                    step="0.1"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                    className={`${ADMIN_INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="bookPayuUrl" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Book-Specific Custom Payment / PayU Link (https://)
                  </label>
                  <input
                    id="bookPayuUrl"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.book.payuUrlMax}
                    value={payuUrl}
                    onChange={(e) => setPayuUrl(e.target.value)}
                    placeholder="https://payu.in/pay/..."
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>

                {/* Feature 1: Optional Firebase PDF Delivery & Alternative Delivery */}
                <div className="sm:col-span-2 lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                        <span>Firebase PDF Delivery (Optional)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Turn ON to store paid PDFs in private Firebase Storage, or OFF to use an approved backend-verified HTTPS source, manual fulfillment, or save as Draft.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={firebaseDeliveryEnabled}
                      onClick={() => {
                        setFirebaseDeliveryEnabled((prev) => !prev);
                        setAlternativeUrlError('');
                      }}
                      className={`min-h-[34px] px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        firebaseDeliveryEnabled
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-slate-100 border-slate-300 text-slate-700'
                      }`}
                    >
                      Enable Firebase PDF Upload: {firebaseDeliveryEnabled ? 'ON' : 'OFF'}
                    </button>
                  </div>

                  {firebaseDeliveryEnabled ? (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Private Paid PDF Upload (<code>private_pdfs/{draftBookId}/original.pdf</code>)
                        </span>
                        <div>
                          <input
                            ref={privatePdfInputRef}
                            type="file"
                            accept=".pdf,application/pdf"
                            disabled={Boolean(uploadingField)}
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0] || null;
                              void handleStorageUpload('private_pdf', f);
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            disabled={Boolean(uploadingField)}
                            onClick={() => privatePdfInputRef.current?.click()}
                            className="min-h-[32px] px-3 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                          >
                            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {uploadingField === 'private_pdf'
                                ? 'Uploading & Extracting Page 1...'
                                : privateStoragePath
                                ? 'Replace Private PDF'
                                : 'Upload Private PDF'}
                            </span>
                          </button>
                        </div>
                      </div>
                      {selectedPdfMeta && (
                        <p className="text-[11px] text-indigo-700 font-medium">
                          Selected PDF: <span className="font-mono">{selectedPdfMeta.fileName}</span> (
                          {selectedPdfMeta.pageCount} pages &middot; {selectedPdfMeta.fileSizeKb} KB)
                        </p>
                      )}
                      {privateStoragePath ? (
                        <p className="text-[11px] font-mono text-emerald-700 break-all">
                          Verified Private Storage Object: {privateStoragePath} (Protected signed-URL delivery)
                        </p>
                      ) : (
                        <p className="text-[11px] text-amber-800">
                          Firebase PDF Upload is ON: upload a private PDF before publishing Buy Now, or switch Firebase PDF Upload OFF.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        {(
                          [
                            {
                              id: 'verified_https',
                              label: 'Verified HTTPS Source',
                              hint: 'Backend-verified HTTPS PDF link (no Drive webViewLink)',
                            },
                            {
                              id: 'manual_authorized',
                              label: 'Manual Authorized Delivery',
                              hint: 'Admin fulfills after verifying payment',
                            },
                            {
                              id: 'none',
                              label: 'No Delivery Source Yet',
                              hint: 'Save as Draft or WhatsApp-booking only',
                            },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setAlternativeDeliveryMode(opt.id);
                              setAlternativeUrlError('');
                              if (opt.id !== 'verified_https') {
                                setAlternativeUrlVerified(false);
                              }
                            }}
                            className={`text-left p-2.5 rounded-lg border transition-colors ${
                              alternativeDeliveryMode === opt.id
                                ? 'border-indigo-600 bg-indigo-50/70'
                                : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                            }`}
                          >
                            <div className="text-xs font-bold text-slate-900">{opt.label}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{opt.hint}</div>
                          </button>
                        ))}
                      </div>

                      {alternativeDeliveryMode === 'verified_https' && (
                        <div className="space-y-2">
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              id="bookPdfUrl"
                              type="url"
                              maxLength={BLUEPRINT_LIMITS.bookAsset.pdfUrlMax}
                              value={pdfUrl}
                              onChange={(e) => {
                                setPdfUrl(e.target.value);
                                setAlternativeUrlVerified(false);
                                setAlternativeUrlError('');
                              }}
                              placeholder="https://cdn.example.com/private-ebooks/guide.pdf"
                              className={ADMIN_INPUT_CLASS}
                            />
                            <button
                              type="button"
                              disabled={verifyingAltUrl || !pdfUrl.trim()}
                              onClick={() => void handleVerifyAlternativeDeliveryUrl()}
                              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1e1b4b] text-white text-xs font-semibold hover:bg-[#312e81] disabled:opacity-60 shrink-0"
                            >
                              {verifyingAltUrl
                                ? 'Verifying...'
                                : alternativeUrlVerified
                                ? 'Verified ✓'
                                : 'Verify URL on Backend'}
                            </button>
                          </div>
                          {alternativeUrlVerified && (
                            <p className="text-[11px] font-semibold text-emerald-700">
                              Alternative HTTPS delivery URL verified on backend and kept private in <code>book_assets</code>.
                            </p>
                          )}
                          {alternativeUrlError && (
                            <p className="text-[11px] font-semibold text-rose-700">
                              {alternativeUrlError}
                            </p>
                          )}
                          <p className="text-[11px] text-slate-500">
                            Security policy: Google Drive <code>webViewLink</code> / viewer URLs are rejected for customer downloads.
                          </p>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                        <span className="text-[11px] text-slate-600">
                          Need an automatic Page 1 cover thumbnail without uploading the paid PDF to Firebase?
                        </span>
                        <div>
                          <input
                            ref={pdfThumbOnlyInputRef}
                            type="file"
                            accept=".pdf,application/pdf"
                            disabled={Boolean(uploadingField)}
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0] || null;
                              void handleStorageUpload('pdf_thumb_only', f);
                              e.target.value = '';
                            }}
                          />
                          <button
                            type="button"
                            disabled={Boolean(uploadingField)}
                            onClick={() => pdfThumbOnlyInputRef.current?.click()}
                            className="min-h-[30px] px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold inline-flex items-center gap-1.5"
                          >
                            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {uploadingField === 'pdf_thumb_only'
                                ? 'Rendering Page 1...'
                                : 'Extract Page 1 Thumbnail from Local PDF'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Feature 3: Automatic First-Page PDF Thumbnail & Cover Controls */}
                <div className="sm:col-span-2 lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                        <span>Product Cover Thumbnail (Automatic Page 1 PDF Extraction)</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Page 1 is automatically rendered at 3:4 portrait proportions (no cropping) when a PDF is loaded. You can replace it with a custom cover or restore Page 1 anytime.
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      Source:{' '}
                      {thumbnailSource === 'pdf_first_page'
                        ? 'PDF Page 1 (Auto)'
                        : thumbnailSource === 'custom_cover'
                        ? 'Custom Cover'
                        : 'Typographic Fallback'}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <div className="w-28 aspect-[3/4] rounded-lg border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                      {sampleThumbnailUrl ? (
                        <img
                          src={sampleThumbnailUrl}
                          alt="Product cover thumbnail preview"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <div className="text-[10px] text-slate-400 text-center px-2">
                          Fallback Cover
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2.5 w-full">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={thumbnailInputRef}
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                          disabled={Boolean(uploadingField)}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            void handleStorageUpload('thumbnail', f);
                            e.target.value = '';
                          }}
                        />
                        <button
                          type="button"
                          disabled={Boolean(uploadingField)}
                          onClick={() => thumbnailInputRef.current?.click()}
                          className="min-h-[32px] px-3 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {uploadingField === 'thumbnail'
                              ? 'Uploading Cover...'
                              : 'Replace Thumbnail / Upload Custom Cover'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={!localPdfBytes || Boolean(uploadingField)}
                          onClick={() => void handleRegenerateFirstPageThumbnail()}
                          className="min-h-[32px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold disabled:opacity-50"
                        >
                          Regenerate from PDF
                        </button>
                        <button
                          type="button"
                          disabled={!pdfFirstPageThumbnailUrl || thumbnailSource === 'pdf_first_page'}
                          onClick={handleRestorePdfFirstPageCover}
                          className="min-h-[32px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold disabled:opacity-50"
                        >
                          Restore PDF First Page
                        </button>
                        {sampleThumbnailUrl && (
                          <button
                            type="button"
                            onClick={() => setIsFirstPageLightboxOpen(true)}
                            className="min-h-[32px] px-3 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview First Page</span>
                          </button>
                        )}
                      </div>

                      <input
                        id="bookSampleThumbUrl"
                        type="text"
                        maxLength={BLUEPRINT_LIMITS.book.sampleThumbnailUrlMax}
                        value={sampleThumbnailUrl}
                        onChange={(e) => {
                          setSampleThumbnailUrl(e.target.value);
                          setThumbnailSource(e.target.value.trim() ? 'custom_cover' : 'none');
                        }}
                        placeholder="https://... (Auto-populated on PDF upload or custom PNG/JPG/WebP URL)"
                        className={ADMIN_INPUT_CLASS}
                      />

                      {thumbnailError && (
                        <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50 text-[11px] text-amber-900">
                          {thumbnailError}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Public Sample PDF Preview */}
                <div className="sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="bookSamplePdfUrl" className="text-xs font-semibold text-slate-700">
                      Public Sample PDF URL (Optional Pre-Purchase Preview)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={samplePdfInputRef}
                        type="file"
                        accept=".pdf,application/pdf"
                        disabled={Boolean(uploadingField)}
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          void handleStorageUpload('sample_pdf', f);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        disabled={Boolean(uploadingField)}
                        onClick={() => samplePdfInputRef.current?.click()}
                        className="min-h-[28px] px-2.5 py-1 rounded-md border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-60"
                      >
                        <Upload className="w-3 h-3" aria-hidden="true" />
                        <span>
                          {uploadingField === 'sample_pdf' ? 'Uploading...' : 'Select Sample PDF'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const converted = convertCloudShareUrl(samplePdfUrl);
                          if (converted.directUrl && converted.wasConverted) {
                            setSamplePdfUrl(converted.directUrl);
                            onNotify('Converted sample share link to direct URL.');
                          }
                        }}
                        className="min-h-[28px] px-2 py-1 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-[11px] font-semibold"
                      >
                        Convert Link
                      </button>
                    </div>
                  </div>
                  <input
                    id="bookSamplePdfUrl"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.book.samplePdfUrlMax}
                    value={samplePdfUrl}
                    onChange={(e) => setSamplePdfUrl(e.target.value)}
                    placeholder="https://... (Public Sample PDF)"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <label htmlFor="bookMaxDownloads" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Max Downloads / Order
                  </label>
                  <input
                    id="bookMaxDownloads"
                    type="number"
                    min="1"
                    max={BLUEPRINT_LIMITS.bookAsset.maxDownloadsCap}
                    value={assetMaxDownloads}
                    onChange={(e) => setAssetMaxDownloads(e.target.value)}
                    className={`${ADMIN_INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <label htmlFor="bookBuyNowOverride" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Buy Now Override
                  </label>
                  <select
                    id="bookBuyNowOverride"
                    value={buyNowOverride}
                    onChange={(e) => setBuyNowOverride(e.target.value as ProductToggleOverride)}
                    className={ADMIN_INPUT_CLASS}
                  >
                    <option value="inherit">Inherit Global ({paymentSettings.buyNowEnabled !== false ? 'ON' : 'OFF'})</option>
                    <option value="on">Enabled (if Global ON)</option>
                    <option value="off">Disabled for this book</option>
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <label htmlFor="bookWhatsappOverride" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    WhatsApp Booking Override
                  </label>
                  <select
                    id="bookWhatsappOverride"
                    value={whatsappBookingOverride}
                    onChange={(e) => setWhatsappBookingOverride(e.target.value as ProductToggleOverride)}
                    className={ADMIN_INPUT_CLASS}
                  >
                    <option value="inherit">Inherit Global ({paymentSettings.whatsappBookingEnabled !== false ? 'ON' : 'OFF'})</option>
                    <option value="on">Enabled (if Global ON)</option>
                    <option value="off">Disabled for this book</option>
                  </select>
                </div>

                <div className="sm:col-span-2 lg:col-span-3">
                  <label htmlFor="bookWhatsappMsg" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Custom WhatsApp Booking Message (Optional — overrides global template)
                  </label>
                  <input
                    id="bookWhatsappMsg"
                    type="text"
                    maxLength={800}
                    value={whatsappBookingMessage}
                    onChange={(e) => setWhatsappBookingMessage(e.target.value)}
                    placeholder="Leave blank to use Store Payment & Booking Controls template ([Product Name], [Product ID], [Price])"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-4">
                  <label htmlFor="bookDesc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Short Description *
                  </label>
                  <textarea
                    id="bookDesc"
                    rows={2}
                    required
                    maxLength={BLUEPRINT_LIMITS.book.descriptionMax}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What topics or chapters are inside this PDF?"
                    className="w-full px-3.5 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {/* Publish Readiness & Effective Storefront Preview */}
                <div className="sm:col-span-2 lg:col-span-4 rounded-xl border border-slate-200 bg-white p-3.5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <span>
                        Delivery Provider:{' '}
                        <strong className="font-mono text-slate-900">{bookPublishRules.deliveryProvider}</strong>
                      </span>
                      <span>
                        Status:{' '}
                        <strong
                          className={
                            bookPublishRules.hasValidDeliverySource
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }
                        >
                          {bookPublishRules.deliveryStatus}
                        </strong>
                      </span>
                      <span>
                        Customer Buttons:{' '}
                        <strong className="text-slate-900">
                          {accessType === 'free'
                            ? 'Download Free PDF (₹0 · No Payment)'
                            : previewEffectiveOptions.bothDisabled
                            ? 'Currently unavailable for purchase'
                            : [
                                previewEffectiveOptions.buyNowEnabled ? 'Buy Now' : null,
                                previewEffectiveOptions.whatsappBookingEnabled
                                  ? 'Book on WhatsApp'
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(' + ')}
                        </strong>
                      </span>
                    </div>
                  </div>
                  {bookPublishRules.blockers.length > 0 && (
                    <div className="text-[11px] text-rose-700 font-medium">
                      Publish requirement: {bookPublishRules.blockers[0]}
                    </div>
                  )}
                  {bookPublishRules.warnings.map((warn, idx) => (
                    <div key={idx} className="text-[11px] text-amber-800">
                      Notice: {warn}
                    </div>
                  ))}
                </div>

                <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPublishedDraft}
                      onChange={(e) => setIsPublishedDraft(e.target.checked)}
                      className="w-4 h-4 accent-indigo-700 rounded"
                    />
                    <span>Published &amp; visible on public storefront</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2">
                    {resolvedEditingBook && (
                      <button
                        type="button"
                        onClick={() => {
                          setLocalEditingBook(null);
                          onCancelEdit();
                        }}
                        className="min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                      >
                        Cancel Edit
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isSaving || Boolean(uploadingField) || !bookPublishRules.canSaveDraft}
                      onClick={() => void submitBookRecord(true)}
                      className="min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                    >
                      Save as Draft
                    </button>
                    <button
                      type="submit"
                      disabled={
                        isSaving ||
                        Boolean(uploadingField) ||
                        (isPublishedDraft && !bookPublishRules.canPublishToStorefront)
                      }
                      title={
                        isPublishedDraft && !bookPublishRules.canPublishToStorefront
                          ? bookPublishRules.blockers[0]
                          : undefined
                      }
                      className="min-h-[40px] px-5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] disabled:opacity-50 transition-colors"
                    >
                      {isSaving
                        ? 'Saving...'
                        : resolvedEditingBook
                        ? 'Update PDF Book'
                        : isPublishedDraft
                        ? 'Publish PDF Book'
                        : 'Save Draft Book'}
                    </button>
                  </div>
                </div>
              </form>
              )}

              <AdminCatalogDirectory
                books={books}
                bookAssets={bookAssets}
                isCatalogSeeded={isCatalogSeeded}
                onEditBook={handleSelectBookForEdit}
                onTogglePublished={onToggleBookPublished}
                onDeleteBook={onDeleteBook}
                onSeedCatalog={onSeedCatalog}
                onNotify={onNotify}
              />
            </div>
          )}

          {/* 4. PDF File Management */}
          {activeTab === 'files' && (
            <AdminPdfFilesSection
              books={books}
              bookAssets={bookAssets}
              downloadLogs={downloadLogs}
              onSaveBook={onSaveBook}
              onSaveBookAsset={onSaveBookAsset}
              onMigrateLegacyAssets={onMigrateLegacyAssets}
              onEditBook={handleSelectBookForEdit}
              onNotify={onNotify}
            />
          )}

          {/* 5. Orders */}
          {activeTab === 'orders' && (
            <AdminOrdersSection
              orders={orders}
              bookAssets={bookAssets}
              paymentEvents={paymentEvents}
              onUpdateOrder={onUpdateOrder}
              onNotify={onNotify}
            />
          )}

          {/* 6. Payment Verification */}
          {activeTab === 'verification' && (
            <AdminPaymentVerificationSection
              orders={orders}
              bookAssets={bookAssets}
              paymentTransactions={paymentTransactions}
              paymentEvents={paymentEvents}
              onUpdateOrder={onUpdateOrder}
              onNotify={onNotify}
            />
          )}

          {/* 7. Customers */}
          {activeTab === 'customers' && (
            <AdminCustomersSection
              customers={customers}
              orders={orders}
              isBootstrappedAdmin={isBootstrappedAdmin}
              onGrantAdminAccess={onGrantAdminAccess}
              onRevokeAdminAccess={onRevokeAdminAccess}
              onNotify={onNotify}
            />
          )}

          {/* 8. Promo Codes */}
          {activeTab === 'promo' && (
            <AdminPromoSection
              promoCodes={promoCodes}
              orders={orders}
              onSavePromoCode={onSavePromoCode}
              onDeletePromoCode={onDeletePromoCode}
              onSeedPromoCodes={onSeedPromoCodes}
              onNotify={onNotify}
            />
          )}

          {/* 9. Reviews */}
          {activeTab === 'reviews' && (
            <AdminReviewsSection
              reviews={allReviews}
              books={books}
              onModerateReview={onModerateReview}
              onDeleteReview={onDeleteReview}
              onNotify={onNotify}
            />
          )}

          {/* 10. Price Alerts */}
          {activeTab === 'alerts' && (
            <AdminPriceAlertsSection
              priceAlerts={priceAlerts}
              books={books}
              onTogglePriceAlertStatus={onTogglePriceAlertStatus}
              onDeletePriceAlert={onDeletePriceAlert}
              onNotify={onNotify}
            />
          )}

          {/* 11. Newsletter Subscribers */}
          {activeTab === 'subscribers' && (
            <AdminSubscribersSection
              subscribers={subscribers}
              onRemoveSubscriber={onRemoveSubscriber}
              onNotify={onNotify}
            />
          )}

          {/* 12. CSP Service Enquiries */}
          {activeTab === 'enquiries' && (
            <AdminCspEnquiriesSection
              enquiries={cspEnquiries}
              onUpdateCspEnquiry={onUpdateCspEnquiry}
              onDeleteCspEnquiry={onDeleteCspEnquiry}
              onNotify={onNotify}
            />
          )}

          {/* 12B. Store Payment & Booking Controls */}
          {activeTab === 'payment-controls' && (
            <AdminPaymentControlsSection
              paymentSettings={paymentSettings}
              books={books}
              onSavePaymentSettings={onSavePaymentSettings}
              onSaveBook={onSaveBook}
              onNotify={(msg) => onNotify(msg)}
            />
          )}

          {/* 12C. Site Sections On / Off */}
          {activeTab === 'site-sections' && (
            <AdminSiteSectionsSection
              siteFeatures={siteFeatures}
              onSaveSiteFeatures={onSaveSiteFeatures}
              onNotify={onNotify}
            />
          )}

          {/* 13. Store Settings, PayU Tools, Google Sites Export & Security */}
          {activeTab === 'settings' && (
            <div className="space-y-7">
              <form onSubmit={handlePaymentsSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="storeUpiId" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Store UPI ID (Enables Live UPI QR Code &amp; App Pay)
                  </label>
                  <input
                    id="storeUpiId"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.payment.upiIdMax}
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g., 9641570914@ybl or merchant@okaxis"
                    className={ADMIN_INPUT_CLASS}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Generates exact-amount UPI QR codes for single books and cart checkouts.
                  </p>
                </div>

                <div>
                  <label htmlFor="storeMerchantName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Merchant / Payee Display Name
                  </label>
                  <input
                    id="storeMerchantName"
                    type="text"
                    maxLength={BLUEPRINT_LIMITS.payment.merchantNameMax}
                    value={merchantName}
                    onChange={(e) => setMerchantName(e.target.value)}
                    placeholder="Bikram Purkait Digital Store"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="storeDefaultPayu" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Default PayU Store Link (https://)
                  </label>
                  <input
                    id="storeDefaultPayu"
                    type="url"
                    maxLength={BLUEPRINT_LIMITS.payment.defaultPayuUrlMax}
                    value={defaultPayuUrl}
                    onChange={(e) => setDefaultPayuUrl(e.target.value)}
                    placeholder="https://payu.in/pay/..."
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="storeWaNumber" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    WhatsApp Support &amp; Delivery Number (with country code)
                  </label>
                  <input
                    id="storeWaNumber"
                    type="tel"
                    maxLength={BLUEPRINT_LIMITS.payment.whatsappMax}
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="919641570914"
                    className={`${ADMIN_INPUT_CLASS} tabular-nums`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="min-h-[40px] px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
                  >
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                    <span>{isSaving ? 'Saving...' : 'Save Payment Settings'}</span>
                  </button>
                </div>
              </form>

              {/* PayU Link Generator & Redirect URL */}
              <div className="border-t border-slate-200 pt-5 space-y-4">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    PayU Payment Link &amp; WhatsApp Share Generator
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Generate an exact-amount checkout link for custom PDF bundles or CSP printing orders.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="genPayuAmount" className="block text-xs font-semibold text-slate-700 mb-1">
                      Amount (&#8377;)
                    </label>
                    <input
                      id="genPayuAmount"
                      type="number"
                      min="1"
                      max="500000"
                      value={customPayuAmount}
                      onChange={(e) => setCustomPayuAmount(e.target.value)}
                      className={`${ADMIN_INPUT_CLASS} tabular-nums`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="genPayuNote" className="block text-xs font-semibold text-slate-700 mb-1">
                      Product / Service Note
                    </label>
                    <input
                      id="genPayuNote"
                      type="text"
                      maxLength={100}
                      value={customPayuNote}
                      onChange={(e) => setCustomPayuNote(e.target.value)}
                      placeholder="e.g., SSC Maths + CSP Guide"
                      className={ADMIN_INPUT_CLASS}
                    />
                  </div>
                </div>

                {(() => {
                  const numericAmount = Math.max(1, Math.round(Number(customPayuAmount) || 0));
                  const cleanNote = (customPayuNote || 'Custom Digital Order').trim().slice(0, 100);
                  const customCheckoutLink =
                    typeof window !== 'undefined'
                      ? `${window.location.origin}/?customAmount=${numericAmount}&note=${encodeURIComponent(cleanNote)}`
                      : '';
                  const generatedGatewayLink = buildPayuCheckoutUrl({
                    baseUrl: defaultPayuUrl,
                    amount: numericAmount,
                    orderId: `BP-${String(numericAmount).padStart(6, '0').slice(-6)}`,
                    productInfo: cleanNote,
                  });
                  const shareTargetUrl = customCheckoutLink || generatedGatewayLink;
                  const cleanWa = formatWhatsappNumber(whatsappNumber);
                  const waShareMsg = encodeURIComponent(
                    `Hello! Please pay ₹${numericAmount} for ${cleanNote} using this instant checkout link (PayU / UPI QR):\n${shareTargetUrl}`
                  );

                  return (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                      <div className="text-xs font-mono text-slate-700 break-all bg-white border border-slate-200 rounded-lg px-3 py-2">
                        {shareTargetUrl || 'Configure Default PayU URL to generate share links.'}
                      </div>
                      {shareTargetUrl && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(shareTargetUrl);
                                setCopiedCustomPayu(true);
                                onNotify(`Custom ₹${numericAmount} payment link copied.`);
                                window.setTimeout(() => setCopiedCustomPayu(false), 2000);
                              } catch {
                                onNotify('Unable to copy link.');
                              }
                            }}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] inline-flex items-center gap-1.5"
                          >
                            {copiedCustomPayu ? (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span className="tabular-nums">
                              {copiedCustomPayu ? 'Copied' : `Copy Link (₹${numericAmount})`}
                            </span>
                          </button>
                          <a
                            href={shareTargetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Open Checkout</span>
                          </a>
                          <a
                            href={`https://wa.me/${cleanWa}?text=${waShareMsg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white inline-flex items-center gap-1.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Share via WhatsApp</span>
                          </a>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Redirect URL Helper */}
                {(() => {
                  const redirectUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/?payment=success`;
                  return (
                    <div className="flex flex-wrap items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <span className="text-xs font-semibold text-slate-700 shrink-0">
                        PayU Success Redirect (surl):
                      </span>
                      <code className="flex-1 text-xs font-mono text-slate-800 break-all">
                        {redirectUrl}
                      </code>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(redirectUrl);
                            setCopiedRedirectUrl(true);
                            onNotify('PayU Success Redirect URL copied.');
                            window.setTimeout(() => setCopiedRedirectUrl(false), 2000);
                          } catch {
                            onNotify('Unable to copy redirect URL.');
                          }
                        }}
                        className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] inline-flex items-center gap-1.5 shrink-0"
                      >
                        {copiedRedirectUrl ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{copiedRedirectUrl ? 'Copied' : 'Copy URL'}</span>
                      </button>
                    </div>
                  );
                })()}
              </div>

              {/* Google Sites Export Card */}
              <div className="border-t border-slate-200 pt-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-xl">
                  <h4 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                    <Code2 className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                    <span>Google Sites &amp; Standalone HTML Export</span>
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Generate a self-contained, mobile-responsive HTML storefront synced with your current {books.length} books and UPI/PayU configuration.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyEmbedHtml}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Copy Google Sites Embed HTML</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadTextFile(
                        'index.html',
                        buildFixedGoogleSitesHtml(books, paymentSettings),
                        'text/html'
                      );
                      onNotify('Hostable index.html downloaded.');
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download index.html</span>
                  </button>
                </div>
              </div>

              {/* Security Posture & Delegated Admins */}
              <div className="border-t border-slate-200 pt-5 space-y-4">
                <h4 className="text-sm font-bold text-slate-900">
                  Security Posture &amp; Delegated Store Administrators
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-1">
                    <div className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span>App Check (reCAPTCHA v3)</span>
                    </div>
                    <div className={isAppCheckEnabled ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                      {isAppCheckEnabled ? 'Active in Browser' : 'Pending Site Key (VITE_RECAPTCHA_SITE_KEY)'}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-1">
                    <div className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                      <Database className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                      <span>Store Data Engine</span>
                    </div>
                    <div className="text-emerald-700 font-semibold">
                      Direct Firestore &amp; PayU Links (Active)
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-1">
                    <div className="font-semibold text-slate-900 inline-flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-indigo-700" aria-hidden="true" />
                      <span>Private Asset Separation</span>
                    </div>
                    <div className="text-slate-700 font-medium tabular-nums">
                      {Object.keys(bookAssets).length} private asset record(s) secured
                    </div>
                  </div>
                </div>

                {isBootstrappedAdmin && (
                  <>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!onGrantAdminAccess || isSaving) return;
                        setIsSaving(true);
                        try {
                          await onGrantAdminAccess(delegateUid, delegateEmail);
                          onNotify(`Admin access granted to ${delegateEmail.trim()}.`);
                          setDelegateUid('');
                          setDelegateEmail('');
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'Could not add delegated admin.');
                        } finally {
                          setIsSaving(false);
                        }
                      }}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 bg-slate-50/80 border border-slate-200 rounded-xl p-4 items-end"
                    >
                      <div>
                        <label htmlFor="adminUidInput" className="block text-xs font-semibold text-slate-700 mb-1">
                          Team Member Firebase UID *
                        </label>
                        <input
                          id="adminUidInput"
                          type="text"
                          required
                          value={delegateUid}
                          onChange={(e) => setDelegateUid(e.target.value)}
                          placeholder="User Firebase UID"
                          className={`${ADMIN_INPUT_CLASS} font-mono text-xs`}
                        />
                      </div>
                      <div>
                        <label htmlFor="adminEmailInput" className="block text-xs font-semibold text-slate-700 mb-1">
                          Google Account Email *
                        </label>
                        <input
                          id="adminEmailInput"
                          type="email"
                          required
                          value={delegateEmail}
                          onChange={(e) => setDelegateEmail(e.target.value)}
                          placeholder="teammate@gmail.com"
                          className={ADMIN_INPUT_CLASS}
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isSaving || !onGrantAdminAccess}
                        className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] disabled:opacity-60 inline-flex items-center justify-center gap-1.5"
                      >
                        <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isSaving ? 'Granting...' : 'Grant Delegated Admin'}</span>
                      </button>
                    </form>

                    <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
                      <div className="px-4 py-3 flex items-center justify-between gap-3 text-xs bg-indigo-50/40">
                        <div>
                          <div className="font-bold text-slate-900">adssub00@gmail.com</div>
                          <div className="text-slate-500">Bootstrapped Primary Store Owner</div>
                        </div>
                        <span className="font-semibold text-indigo-800 bg-indigo-100 px-2.5 py-1 rounded-md">
                          Primary Owner
                        </span>
                      </div>
                      {adminMembers.length === 0 ? (
                        <div className="px-4 py-4 text-center text-xs text-slate-500">
                          No delegated admins added yet. You can also promote signed-in users directly from Section 7 (Customers).
                        </div>
                      ) : (
                        adminMembers.map((member) => (
                          <div
                            key={member.uid}
                            className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <div className="font-semibold text-slate-900">{member.email}</div>
                              <div className="font-mono text-[11px] text-slate-500">{member.uid}</div>
                            </div>
                            {onRevokeAdminAccess && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await onRevokeAdminAccess(member.uid);
                                    onNotify(`Revoked admin access for ${member.email}.`);
                                  } catch {
                                    onNotify('Could not revoke admin access.');
                                  }
                                }}
                                className="min-h-[34px] px-3 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold"
                              >
                                Revoke Access
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Admin 10% Standalone Preview Modal */}
      {isPreviewPdfModalOpen && (
        <PdfPreviewModal
          book={{
            id: draftBookId,
            title: title || 'Draft PDF Preview',
            category,
            accessType: 'paid',
            price: Math.max(1, Number(price) || 1),
            mrp: Math.max(1, Number(mrp) || Number(price) || 1),
            rating: Number(rating) || 4.8,
            pages: Math.max(1, Number(pages) || 1),
            totalPages: Math.max(1, Number(pages) || 1),
            previewPercentage,
            previewPageCount:
              previewPageCount ||
              calculatePreviewPageCount(Math.max(1, Number(pages) || 1), previewPercentage).previewPageCount,
            previewPdfUrl,
            theme,
            payuUrl,
            pdfUrl: '',
            description,
          }}
          paymentSettings={paymentSettings}
          overridePreviewBytes={previewLocalBytes}
          overridePreviewUrl={previewPdfUrl || undefined}
          isAdminPreview
          onClose={() => setIsPreviewPdfModalOpen(false)}
        />
      )}

      {/* First-Page Thumbnail Lightbox */}
      {isFirstPageLightboxOpen && sampleThumbnailUrl && (
        <div
          className="fixed inset-0 z-[120] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsFirstPageLightboxOpen(false)}
        >
          <div
            className="relative bg-white rounded-2xl border border-slate-200 max-w-lg w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <div className="text-xs font-bold text-slate-900">
                Cover / First-Page Thumbnail Preview
              </div>
              <button
                type="button"
                onClick={() => setIsFirstPageLightboxOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close first page preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center">
              <img
                src={sampleThumbnailUrl}
                alt="First page full preview"
                className="max-h-[70vh] w-auto object-contain rounded-lg shadow"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
