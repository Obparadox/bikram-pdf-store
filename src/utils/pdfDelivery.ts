import type { BookItem, OrderRecord } from '../data/storeData';
import { hasVerifiedBookDeliverySource } from './storePurchaseControls';
import { drivePdfViewUrl, freePdfOpenUrl } from './driveBookFiles';

export function placeholder(value = '') {
  return /(?:^|[/=?&])YOUR_FILE_ID(?:$|[/?&#])/i.test(value.trim());
}

export function readyListing(book: BookItem) {
  if (book.isPublished === false || placeholder(book.pdfUrl)) return false;
  if (book.accessType !== 'free') return true;
  if (!hasVerifiedBookDeliverySource(book) || book.deliveryStatus === 'pending') return false;
  if (book.pdfUrl && /drive\.google\.com/i.test(book.pdfUrl)) return Boolean(drivePdfViewUrl(book.pdfUrl));
  return Boolean(freePdfOpenUrl(book) || book.sampleStoragePath);
}

export function downloadAddress(raw: string) {
  if (placeholder(raw)) return '';
  const view = drivePdfViewUrl(raw);
  if (!view) return freePdfOpenUrl({pdfUrl: raw});
  const url = new URL(view);
  const target = new URL('https://drive.google.com/uc?export=download');
  target.searchParams.set('id', url.pathname.split('/')[3]);
  const key = url.searchParams.get('resourcekey');
  if (key) target.searchParams.set('resourcekey', key);
  return target.href;
}

export function orderAddress(raw: string, count: number) {
  if (!raw.trim() || placeholder(raw) || raw.length > 500) return '';
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 500) return '';
    if (url.hostname === 'drive.google.com') {
      if (/^\/drive\/(?:u\/\d+\/)?folders\/[\w-]{10,}\/?$/.test(url.pathname)) return url.href;
      return count === 1 ? drivePdfViewUrl(raw) : '';
    }
    return url.href;
  } catch { return ''; }
}

export function ownedIds(orders: OrderRecord[]) {
  return new Set(orders.filter(o => (o.status === 'verified_delivered' && (!o.paymentStatus || o.paymentStatus === 'verified')) ||
    (o.status === 'pending_verification' && o.paymentStatus === 'verified')).flatMap(o => o.items.map(i => i.id)));
}
