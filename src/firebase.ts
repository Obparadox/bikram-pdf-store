import { initializeApp } from 'firebase/app';
import {
  AppCheck,
  ReCaptchaV3Provider,
  getToken as getAppCheckToken,
  initializeAppCheck,
} from 'firebase/app-check';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Firestore,
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getMetadata,
  getStorage,
  ref,
  uploadBytes,
} from 'firebase/storage';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function createFirestoreInstance(): Firestore {
  const rawDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
  const databaseId =
    typeof rawDatabaseId === 'string' && rawDatabaseId.trim()
      ? rawDatabaseId.trim()
      : undefined;

  const isBrowser = typeof window !== 'undefined';
  // Force HTTP long-polling in browsers so proxies, VPNs, firewalls, and embedded
  // iframes cannot stall streaming WebChannel connections for 10+ seconds.
  const baseSettings = isBrowser
    ? {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: {
          timeoutSeconds: 20,
        },
      }
    : {};

  // Use in-memory cache inside embedded iframes to prevent IndexedDB multi-tab
  // lease lock delays across reloads; keep multi-tab persistence for top-level/PWA tabs.
  if (isBrowser && !isRunningInIframe()) {
    try {
      const persistentSettings = {
        ...baseSettings,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      };
      return databaseId
        ? initializeFirestore(app, persistentSettings, databaseId)
        : initializeFirestore(app, persistentSettings);
    } catch {
      // Fall through to memory cache
    }
  }

  try {
    const memorySettings = {
      ...baseSettings,
      localCache: memoryLocalCache(),
    };
    return databaseId
      ? initializeFirestore(app, memorySettings, databaseId)
      : initializeFirestore(app, memorySettings);
  } catch {
    return databaseId ? getFirestore(app, databaseId) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const storage = getStorage(app);
storage.maxUploadRetryTime = 7000;
storage.maxOperationRetryTime = 7000;
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'adssub00@gmail.com';

let appCheckInstance: AppCheck | null = null;

function initFirebaseAppCheck(): AppCheck | null {
  if (typeof window === 'undefined') return null;

  const debugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN;
  if (import.meta.env.DEV && typeof debugToken === 'string' && debugToken.trim()) {
    (
      globalThis as unknown as { FIREBASE_APPCHECK_DEBUG_TOKEN?: string | boolean }
    ).FIREBASE_APPCHECK_DEBUG_TOKEN =
      debugToken === 'true' ? true : debugToken.trim();
  }

  const siteKey = (
    import.meta.env.VITE_RECAPTCHA_SITE_KEY ||
    firebaseConfig.recaptchaSiteKey ||
    ''
  ).trim();

  if (!siteKey) {
    return null;
  }

  try {
    return initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn('Firebase App Check initialization skipped:', err);
    return null;
  }
}

appCheckInstance = initFirebaseAppCheck();

export function isAppCheckActive(): boolean {
  return Boolean(appCheckInstance);
}

export async function getAppCheckTokenHeader(): Promise<string | null> {
  if (!appCheckInstance) return null;
  try {
    const res = await getAppCheckToken(appCheckInstance, false);
    return res.token || null;
  } catch {
    return null;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function mapFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('popup-closed-by-user') || raw.includes('cancelled-popup-request')) {
    return 'Google sign-in popup was closed before completing login.';
  }
  if (raw.includes('popup-blocked')) {
    return 'Browser blocked the Google sign-in popup. Please allow popups and try again.';
  }
  if (raw.includes('network-request-failed')) {
    return 'Network error while signing in. Please check your internet connection.';
  }
  if (raw.includes('user-disabled')) {
    return 'This Google account has been disabled in Firebase Authentication.';
  }
  return 'Could not complete Google sign-in. Please try again.';
}

export async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') {
    return;
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client is currently offline; using cached data.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    return credential.user;
  } catch (err) {
    const friendly = mapFirebaseAuthError(err);
    const wrapped = new Error(friendly);
    (wrapped as Error & { cause?: unknown }).cause = err;
    throw wrapped;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function sanitizeStorageFileName(rawName: string, fallbackExt: string): string {
  const clean = rawName
    .trim()
    .replace(/[^a-zA-Z0-9_.\-]/g, '_')
    .slice(-80);
  if (clean && clean.length >= 3) return clean;
  return `file_${Date.now()}.${fallbackExt}`;
}

function isPdfFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  return (
    mime === 'application/pdf' ||
    mime === 'application/x-pdf' ||
    (name.endsWith('.pdf') && (mime === '' || mime === 'application/octet-stream'))
  );
}

function isThumbnailImageFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (['image/png', 'image/jpeg', 'image/webp'].includes(mime)) return true;
  return (
    (name.endsWith('.png') ||
      name.endsWith('.jpg') ||
      name.endsWith('.jpeg') ||
      name.endsWith('.webp')) &&
    (mime === '' || mime === 'application/octet-stream')
  );
}

async function withStorageTimeout<T>(promise: Promise<T>, timeoutMs = 8000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new Error(
          'STORAGE_BUCKET_TIMEOUT: Firebase Storage bucket did not respond within 8 seconds.'
        )
      );
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Inspects a local PDF file in the browser to extract page count, file size (KB),
 * and a clean suggested title even before or without cloud storage upload.
 */
export async function inspectLocalPdfFile(file: File): Promise<{
  fileName: string;
  pageCount: number;
  fileSizeKb: number;
  suggestedTitle: string;
}> {
  const fileName = (file.name || 'document.pdf').trim();
  const fileSizeKb = Math.max(1, Math.round(file.size / 1024));
  const cleanBaseName = fileName
    .replace(/\.pdf$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const suggestedTitle = cleanBaseName.slice(0, 140);

  let pageCount = 1;
  try {
    const buffer = await file.arrayBuffer();
    const textSlice = new TextDecoder('latin1').decode(
      buffer.slice(0, Math.min(buffer.byteLength, 2 * 1024 * 1024))
    );
    const matches = textSlice.match(/\/Type\s*\/Page\b(?!s)/g);
    if (matches && matches.length > 0) {
      pageCount = matches.length;
    } else {
      const countMatch = textSlice.match(/\/Count\s+(\d+)/);
      if (countMatch && countMatch[1]) {
        const parsed = parseInt(countMatch[1], 10);
        if (Number.isFinite(parsed) && parsed > 0 && parsed <= 20000) {
          pageCount = parsed;
        }
      }
    }
  } catch {
    // Ignore local parsing fallback error
  }

  return {
    fileName,
    pageCount,
    fileSizeKb,
    suggestedTitle,
  };
}

/**
 * Admin helper: uploads a private full PDF into Firebase Storage (`private_pdfs/{bookId}/...`).
 * Does NOT generate a permanent public URL; stores only the protected object path.
 */
export async function uploadPrivateBookPdf(
  bookId: string,
  file: File,
  options: { stableOriginalName?: boolean; originalSha256?: string } = {}
): Promise<{
  storagePath: string;
  byteLength: number;
  contentType: string;
  originalSha256?: string;
}> {
  const cleanBookId = bookId.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 64);
  if (!cleanBookId || cleanBookId.length < 2) {
    throw new Error('Save or specify a valid book ID before uploading a private PDF.');
  }
  if (!isPdfFile(file)) {
    throw new Error('Only PDF files (.pdf) are allowed in Private Paid PDF storage.');
  }
  if (file.size <= 0 || file.size > 50 * 1024 * 1024) {
    throw new Error('Private PDF must be non-empty and 50 MB or smaller.');
  }

  const safeName = sanitizeStorageFileName(file.name, 'pdf');
  const storagePath = options.stableOriginalName
    ? `private_pdfs/${cleanBookId}/original.pdf`
    : `private_pdfs/${cleanBookId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  try {
    await withStorageTimeout(
      uploadBytes(storageRef, file, {
        contentType: 'application/pdf',
        cacheControl: 'private, max-age=0, no-store',
        customMetadata: {
          bookId: cleanBookId,
          visibility: 'private',
          ...(options.originalSha256 ? { originalSha256: options.originalSha256.toLowerCase() } : {}),
        },
      })
    );

    const meta = await withStorageTimeout(getMetadata(storageRef));
    if (meta.contentType !== 'application/pdf') {
      throw new Error(`Firebase Storage verification failed: unexpected MIME ${meta.contentType || 'unknown'}.`);
    }
    if (Number(meta.size || 0) !== file.size) {
      throw new Error(
        `Firebase Storage verification failed: uploaded size ${meta.size || 0} != expected ${file.size}.`
      );
    }
    const storedSha = meta.customMetadata?.originalSha256?.trim().toLowerCase();
    if (
      options.originalSha256 &&
      storedSha &&
      storedSha !== options.originalSha256.trim().toLowerCase()
    ) {
      throw new Error('Firebase Storage verification failed: SHA-256 metadata mismatch.');
    }

    return {
      storagePath,
      byteLength: Number(meta.size || file.size),
      contentType: meta.contentType || 'application/pdf',
      originalSha256: storedSha || options.originalSha256,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      rawMsg.includes('STORAGE_BUCKET_TIMEOUT') ||
      rawMsg.includes('storage/retry-limit-exceeded') ||
      rawMsg.includes('storage/unknown') ||
      rawMsg.includes('storage/unauthorized') ||
      rawMsg.includes('storage/bucket-not-found')
    ) {
      throw new Error(
        'Firebase Storage bucket upload failed or timed out on this project tier. Verify Firebase Storage is enabled or retry upload.'
      );
    }
    throw err;
  }
}

/**
 * Admin helper: uploads a standalone first-10% paid PDF preview binary into Firebase Storage:
 * `public_samples/{bookId}/previews/preview.pdf`.
 * Never uploads the full paid PDF here; callers must pass the output of generateStandalonePdfPreview().
 */
export async function uploadPublicBookPreviewPdf(
  bookId: string,
  file: File,
  metadata?: { previewPageCount?: number; totalPages?: number; previewPercentage?: number }
): Promise<{ storagePath: string; downloadUrl: string; byteLength: number }> {
  const cleanBookId = bookId.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 64);
  if (!cleanBookId || cleanBookId.length < 2) {
    throw new Error('Save or specify a valid book ID before uploading a 10% preview PDF.');
  }
  if (!isPdfFile(file)) {
    throw new Error('Preview file must be a valid PDF (.pdf).');
  }
  if (file.size <= 0 || file.size > 15 * 1024 * 1024) {
    throw new Error('Standalone preview PDF must be non-empty and 15 MB or smaller.');
  }

  const storagePath = `public_samples/${cleanBookId}/previews/preview.pdf`;
  const storageRef = ref(storage, storagePath);

  try {
    await withStorageTimeout(
      uploadBytes(storageRef, file, {
        contentType: 'application/pdf',
        cacheControl: 'public, max-age=86400',
        customMetadata: {
          bookId: cleanBookId,
          kind: 'preview_10pct_pdf',
          ...(metadata?.previewPageCount
            ? { previewPageCount: String(metadata.previewPageCount) }
            : {}),
          ...(metadata?.totalPages ? { totalPages: String(metadata.totalPages) } : {}),
          ...(metadata?.previewPercentage
            ? { previewPercentage: String(metadata.previewPercentage) }
            : {}),
        },
      }),
      12000
    );
    const meta = await withStorageTimeout(getMetadata(storageRef));
    const downloadUrl = await withStorageTimeout(getDownloadURL(storageRef));
    return {
      storagePath,
      downloadUrl,
      byteLength: Number(meta.size || file.size),
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      rawMsg.includes('STORAGE_BUCKET_TIMEOUT') ||
      rawMsg.includes('storage/retry-limit-exceeded') ||
      rawMsg.includes('storage/unknown') ||
      rawMsg.includes('storage/unauthorized') ||
      rawMsg.includes('storage/bucket-not-found')
    ) {
      throw new Error(
        'Firebase Storage preview upload timed out or Storage rules for public_samples/{bookId}/previews/ are pending deployment.'
      );
    }
    throw err;
  }
}

/**
 * Admin helper: uploads a public sample PDF or Page 1 thumbnail into `public_samples/{bookId}/...`.
 */
export async function uploadPublicBookSample(
  bookId: string,
  file: File,
  kind: 'sample_pdf' | 'thumbnail'
): Promise<{ storagePath: string; downloadUrl: string }> {
  const cleanBookId = bookId.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 64);
  if (!cleanBookId || cleanBookId.length < 2) {
    throw new Error('Save or specify a valid book ID before uploading a public sample.');
  }

  if (kind === 'sample_pdf' && !isPdfFile(file)) {
    throw new Error('Sample preview file must be a PDF (.pdf).');
  }
  if (kind === 'thumbnail' && !isThumbnailImageFile(file)) {
    throw new Error('Thumbnail image must be PNG, JPEG, or WebP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Public sample asset must be 10 MB or smaller.');
  }

  const fallbackExt = kind === 'sample_pdf' ? 'pdf' : 'png';
  const safeName = sanitizeStorageFileName(file.name, fallbackExt);
  const storagePath = `public_samples/${cleanBookId}/${kind}_${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const resolvedContentType =
    file.type || (kind === 'sample_pdf' ? 'application/pdf' : 'image/png');

  try {
    await withStorageTimeout(
      uploadBytes(storageRef, file, {
        contentType: resolvedContentType,
        customMetadata: {
          bookId: cleanBookId,
          kind,
        },
      })
    );
    const downloadUrl = await withStorageTimeout(getDownloadURL(storageRef));
    return { storagePath, downloadUrl };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      rawMsg.includes('STORAGE_BUCKET_TIMEOUT') ||
      rawMsg.includes('storage/retry-limit-exceeded') ||
      rawMsg.includes('storage/unknown') ||
      rawMsg.includes('storage/unauthorized') ||
      rawMsg.includes('storage/bucket-not-found')
    ) {
      throw new Error(
        'Direct Firebase Storage upload is unavailable on this project tier. Paste a Google Drive, Dropbox, or direct HTTPS URL in the field below and click "Convert Link".'
      );
    }
    throw err;
  }
}

/**
 * Admin helper: uploads a Page 1 PDF thumbnail or custom product cover into Firebase Storage:
 * - First page: public_samples/{bookId}/thumbnails/first-page.{webp|jpg}
 * - Custom cover: public_samples/{bookId}/covers/custom-cover.{webp|jpg|png}
 * Keeps paid PDFs strictly isolated under `private_pdfs/`.
 */
export async function uploadBookThumbnail(
  bookId: string,
  file: File,
  variant: 'first_page' | 'custom_cover'
): Promise<{ storagePath: string; downloadUrl: string; mimeType: string }> {
  const cleanBookId = bookId.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 64);
  if (!cleanBookId || cleanBookId.length < 2) {
    throw new Error('Save or specify a valid book ID before uploading a product thumbnail.');
  }
  if (!isThumbnailImageFile(file)) {
    throw new Error('Product cover/thumbnail must be a PNG, JPEG, or WebP image.');
  }
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error('Product cover/thumbnail image must be non-empty and 5 MB or smaller.');
  }

  const mime = (file.type || '').toLowerCase();
  const ext =
    mime === 'image/webp' || file.name.toLowerCase().endsWith('.webp')
      ? 'webp'
      : mime === 'image/png' || file.name.toLowerCase().endsWith('.png')
      ? 'png'
      : 'jpg';
  const resolvedContentType =
    mime && ['image/webp', 'image/png', 'image/jpeg'].includes(mime)
      ? mime
      : ext === 'webp'
      ? 'image/webp'
      : ext === 'png'
      ? 'image/png'
      : 'image/jpeg';

  const storagePath =
    variant === 'first_page'
      ? `public_samples/${cleanBookId}/thumbnails/first-page.${ext}`
      : `public_samples/${cleanBookId}/covers/custom-cover.${ext}`;

  const storageRef = ref(storage, storagePath);

  try {
    await withStorageTimeout(
      uploadBytes(storageRef, file, {
        contentType: resolvedContentType,
        cacheControl: 'public, max-age=604800',
        customMetadata: {
          bookId: cleanBookId,
          variant,
        },
      })
    );
    const downloadUrl = await withStorageTimeout(getDownloadURL(storageRef));
    return { storagePath, downloadUrl, mimeType: resolvedContentType };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      rawMsg.includes('STORAGE_BUCKET_TIMEOUT') ||
      rawMsg.includes('storage/retry-limit-exceeded') ||
      rawMsg.includes('storage/unknown') ||
      rawMsg.includes('storage/unauthorized') ||
      rawMsg.includes('storage/bucket-not-found')
    ) {
      throw new Error(
        'Firebase Storage thumbnail upload timed out or Storage rules are pending deployment. Preview kept locally — deploy updated storage.rules or paste an HTTPS thumbnail URL.'
      );
    }
    throw err;
  }
}

export function validateBannerImageFile(file: Pick<File, 'name' | 'type' | 'size'>): {
  valid: boolean;
  error?: string;
} {
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  const allowedMimes = ['image/png', 'image/jpeg', 'image/webp'];
  const hasAllowedExt =
    name.endsWith('.png') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.webp');
  const validType =
    allowedMimes.includes(mime) ||
    (hasAllowedExt && (mime === '' || mime === 'application/octet-stream'));

  if (!validType) {
    return {
      valid: false,
      error: 'Banner image must be PNG, JPEG, or WebP format.',
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: 'Selected image file is empty.',
    };
  }
  if (file.size > 5 * 1024 * 1024) {
    return {
      valid: false,
      error: 'Banner image must be 5 MB or smaller for fast homepage loading.',
    };
  }
  return { valid: true };
}

/**
 * Admin helper: uploads a promotional banner image into `public_banners/{bannerId}/...`.
 */
export async function uploadHomepageBannerImage(
  bannerId: string,
  file: File
): Promise<{ storagePath: string; downloadUrl: string }> {
  const cleanBannerId = bannerId.trim().replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 64);
  if (!cleanBannerId || cleanBannerId.length < 3) {
    throw new Error('Specify a valid banner ID before uploading artwork.');
  }

  const check = validateBannerImageFile(file);
  if (!check.valid) {
    throw new Error(check.error || 'Invalid banner image file.');
  }

  const safeName = sanitizeStorageFileName(file.name, 'webp');
  const storagePath = `public_banners/${cleanBannerId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const resolvedContentType = file.type || 'image/jpeg';

  try {
    await withStorageTimeout(
      uploadBytes(storageRef, file, {
        contentType: resolvedContentType,
        cacheControl: 'public, max-age=604800',
        customMetadata: {
          bannerId: cleanBannerId,
          kind: 'homepage_banner',
        },
      })
    );
    const downloadUrl = await withStorageTimeout(getDownloadURL(storageRef));
    return { storagePath, downloadUrl };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (
      rawMsg.includes('STORAGE_BUCKET_TIMEOUT') ||
      rawMsg.includes('storage/retry-limit-exceeded') ||
      rawMsg.includes('storage/unknown') ||
      rawMsg.includes('storage/unauthorized') ||
      rawMsg.includes('storage/bucket-not-found')
    ) {
      throw new Error(
        'Firebase Storage banner upload is unavailable or rules are pending deployment. You can paste a direct HTTPS image URL instead.'
      );
    }
    throw err;
  }
}

testConnection();
