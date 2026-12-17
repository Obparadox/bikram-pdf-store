// Store canonical Drive viewer links so restricted files open in the buyer's Google account.
export function drivePdfViewUrl(value: string): string {
  try {
    const url = new URL(value.trim());
    if (url.origin !== 'https://drive.google.com' || url.username || url.password) return '';
    const pathId = /^\/file\/d\/([\w-]{10,128})(?:\/(?:view|preview|edit))?\/?$/.exec(url.pathname)?.[1];
    const queryId = /^\/(?:open|uc)$/.test(url.pathname) ? url.searchParams.get('id') : null;
    const fileId = pathId || queryId;
    if (!fileId || !/^[\w-]{10,128}$/.test(fileId)) return '';
    const resourceKey = url.searchParams.get('resourcekey');
    if (resourceKey && !/^[\w-]{1,128}$/.test(resourceKey)) return '';
    return `https://drive.google.com/file/d/${fileId}/view${resourceKey ? `?resourcekey=${resourceKey}` : ''}`;
  } catch {
    return '';
  }
}

/** Drive link that is safe to show inside the site's reader (iframe). Empty for non-Drive links. */
export function drivePdfEmbedUrl(value: string): string {
  const view = drivePdfViewUrl(value || '');
  return view ? view.replace('/view', '/preview') : '';
}

export const MAX_INLINE_BOOK_COVER_LENGTH = 65536;

export function isInlineBookCover(value: string): boolean {
  return value.length <= MAX_INLINE_BOOK_COVER_LENGTH &&
    /^data:image\/(?:jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(value);
}

/** Public link used by the "Open PDF" button (free books only). Drive links open in the Drive viewer. */
export function freePdfOpenUrl(book: { pdfUrl?: string }): string {
  const raw = (book.pdfUrl || '').trim();
  if (!raw) return '';
  const drive = drivePdfViewUrl(raw);
  if (drive) return drive;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : '';
  } catch {
    return '';
  }
}

/** Preserve the form on failure without displaying Firebase account diagnostics. */
export function bookSaveError(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (/permission.denied|insufficient permissions/i.test(message)) {
    return 'Firestore denied the listing save. Keep this form open and check admin access and catalog rules. Reuse the existing Drive link when retrying.';
  }
  return message && !message.trimStart().startsWith('{')
    ? message
    : 'Could not save the book. Keep this form open and retry with the same Drive link.';
}
