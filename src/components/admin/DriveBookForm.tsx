import { placeholder } from '../../utils/pdfDelivery';
import { useState, type FormEvent } from 'react';
import { BLUEPRINT_LIMITS, type BookAssetRecord, type BookItem } from '../../data/storeData';
import { drivePdfViewUrl, isInlineBookCover } from '../../utils/driveBookFiles';
import { generateStandalonePdfPreview, verifyPdfPageCount } from '../../utils/pdfPreviewGenerator';
import { renderPdfFirstPageToThumbnail } from '../../utils/pdfThumbnailGenerator';
import { ADMIN_INPUT_CLASS } from './AdminSharedUi';

interface Props {
  book?: BookItem | null;
  asset?: BookAssetRecord;
  onSaveBook: (entry: BookItem, isEdit: boolean, asset?: BookAssetRecord) => Promise<void>;
  onCancel: () => void;
}

function newBookId() {
  return `book-${crypto.randomUUID()}`;
}

export function DriveBookForm({ book, asset, onSaveBook, onCancel }: Props) {
  const [id, setId] = useState(() => book?.id || newBookId());
  const [access, setAccess] = useState(book?.accessType || 'paid');
  const [pages, setPages] = useState(book?.pages || 0);
  const [cover, setCover] = useState(book?.sampleThumbnailUrl || '');
  const [sample, setSample] = useState<File>();
  const [samplePages, setSamplePages] = useState(book?.previewPageCount || 0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [fullLink, setFullLink] = useState(placeholder(book?.pdfUrl) ? '' : asset?.driveWebViewLink || book?.pdfUrl || '');
  const [previewLink, setPreviewLink] = useState(book?.previewPdfUrl || '');
  const [sharingConfirmed, setSharingConfirmed] = useState(false);

  async function preparePdf(file: File) {
    setBusy(true);
    setStatus('');
    try {
      if (file.size > BLUEPRINT_LIMITS.book.maxPdfBytes) throw new Error('Choose a PDF under 50 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const count = await verifyPdfPageCount(bytes);
      if (count < 1 || count > 20000) throw new Error('Choose a PDF with 1 to 20,000 pages.');
      const rendered = access === 'free' || count > 1
        ? await renderPdfFirstPageToThumbnail(bytes, { targetWidth: 260, targetHeight: 346, quality: 0.58 })
        : undefined;
      const preview = access === 'paid' && count > 1
        ? await generateStandalonePdfPreview(bytes, { fileNamePrefix: id, createObjectUrl: false })
        : undefined;
      const inlineCover = rendered && isInlineBookCover(rendered.dataUrl) ? rendered.dataUrl : '';
      setPages(count);
      setCover(inlineCover);
      setSample(preview?.file);
      setSamplePages(preview?.previewPageCount || 0);
      setPreviewLink('');
      if (access === 'paid' && count === 1) setStatus('A one-page paid book uses a title cover and has no public preview.');
      else if (!inlineCover) setStatus('The generated image exceeds the cover size limit. This book will use a title cover.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not read this PDF.');
    } finally {
      setBusy(false);
    }
  }

  function downloadSample() {
    if (!sample) return;
    const url = URL.createObjectURL(sample);
    const link = document.createElement('a');
    link.href = url;
    link.download = sample.name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const publish = (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') !== 'draft';
    const title = String(data.get('title') || '').trim();
    const description = String(data.get('description') || '').trim();
    const category = String(data.get('category'));
    const price = access === 'paid' ? Number(data.get('price')) : 0;
    if (placeholder(fullLink) || placeholder(previewLink)) {
      setStatus('Replace YOUR_FILE_ID with a real Drive file link.');
      return;
    }
    const deliveryUrl = drivePdfViewUrl(fullLink);
    const previewUrl = access === 'paid' ? drivePdfViewUrl(previewLink) : '';
    if (title.length < 2 || description.length < 4 || !pages || !deliveryUrl) {
      setStatus('Enter a title, description and full PDF Drive link, and select the local PDF to count its pages.');
      return;
    }
    if (access === 'paid' && (!Number.isInteger(price) || price < 1 || price > 100000)) {
      setStatus('Enter a whole-rupee price between ₹1 and ₹100,000.');
      return;
    }
    if (access === 'paid' && previewLink.trim() && (!previewUrl || pages < 2 ||
      new URL(previewUrl).pathname === new URL(deliveryUrl).pathname)) {
      setStatus('Use a separate Drive file for the preview of a multi-page paid book.');
      return;
    }
    if (publish && !sharingConfirmed) {
      setStatus('Confirm the Drive sharing settings before publishing.');
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      const privateAsset: BookAssetRecord | undefined = access === 'paid' ? {
          bookId: id,
          pdfUrl: '',
          storagePath: '',
          driveWebViewLink: deliveryUrl,
          maxDownloads: asset?.maxDownloads || BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads,
          firebaseDeliveryEnabled: false,
          deliveryProvider: 'manual_authorized',
          deliveryStatus: 'verified',
      } : undefined;
      await onSaveBook({
        ...book,
        id, title, description, category, accessType: access, pages, totalPages: pages, price,
        mrp: access === 'paid' ? Math.max(price, book?.mrp || price) : 0,
        rating: book?.rating ?? 4.8,
        theme: book?.theme ?? 'cover-indigo',
        payuUrl: access === 'paid' ? book?.payuUrl || '' : '',
        isPublished: publish,
        pdfUrl: access === 'free' ? deliveryUrl : '',
        firebaseDeliveryEnabled: false,
        hasDigitalFile: true,
        deliveryProvider: access === 'paid' ? 'manual_authorized' : 'verified_https',
        deliveryStatus: 'verified',
        sampleThumbnailUrl: cover,
        thumbnailSource: cover ? 'pdf_first_page' : 'none',
        samplePdfUrl: previewUrl,
        previewPdfUrl: previewUrl,
        previewPercentage: previewUrl ? 10 : 0,
        previewPageCount: previewUrl ? samplePages : 0,
      }, Boolean(book), privateAsset);
      if (book) {
        onCancel();
      } else {
        form.reset();
        setId(newBookId());
        setAccess('paid');
        setPages(0);
        setCover('');
        setSample(undefined);
        setSamplePages(0);
        setFullLink('');
        setPreviewLink('');
        setSharingConfirmed(false);
        setStatus(publish ? 'Book published.' : 'Draft saved.');
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not save the book.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="ownerBookForm" onSubmit={save} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1">Book title
          <input name="title" required minLength={2} maxLength={140} defaultValue={book?.title} className={ADMIN_INPUT_CLASS} />
        </label>
        <label className="grid gap-1">Category
          <select name="category" defaultValue={book?.category} className={ADMIN_INPUT_CLASS}>
            {BLUEPRINT_LIMITS.book.categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="grid gap-1 sm:col-span-2">Description
          <textarea name="description" required minLength={4} maxLength={1200} defaultValue={book?.description} className={ADMIN_INPUT_CLASS} />
        </label>
        <label className="grid gap-1">Access
          <select value={access} disabled={Boolean(book)} onChange={(event) => {
            setAccess(event.target.value === 'free' ? 'free' : 'paid');
            setPages(0);
            setCover('');
            setSample(undefined);
            setSamplePages(0);
            setFullLink('');
            setPreviewLink('');
            setSharingConfirmed(false);
          }} className={ADMIN_INPUT_CLASS}>
            <option value="paid">Paid PDF</option><option value="free">Free PDF</option>
          </select>
        </label>
        {access === 'paid' && (
          <label className="grid gap-1">Price in ₹
            <input name="price" type="number" min={1} max={100000} required defaultValue={book?.price} className={ADMIN_INPUT_CLASS} />
          </label>
        )}
        <label className="grid gap-1 sm:col-span-2">Local PDF for cover and page count
          <input type="file" accept=".pdf,application/pdf" onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void preparePdf(file);
          }} className={ADMIN_INPUT_CLASS} />
        </label>
        {(pages > 0 || cover) && (
          <div className="flex items-center gap-3 sm:col-span-2">
            {cover && <img src={cover} alt="Generated first-page cover" className="h-24 w-auto rounded border" />}
            <span>{pages} pages</span>
          </div>
        )}
        <label className="grid gap-1 sm:col-span-2">Full PDF Google Drive link
          <input type="url" value={fullLink} required onChange={(event) => {
            setFullLink(event.target.value);
            setSharingConfirmed(false);
          }} className={ADMIN_INPUT_CLASS} />
          <span className="text-sm text-slate-600">{access === 'paid'
            ? 'Keep this file Restricted. Share it with the buyer in Drive after verifying payment.'
            : 'Set the free PDF to Anyone with the link, as Viewer.'}</span>
        </label>
        {access === 'paid' && pages > 1 && (
          <div className="space-y-2 sm:col-span-2">
            {sample && <button type="button" onClick={downloadSample} className="rounded border px-3 py-2">Download 10% sample ({samplePages} pages)</button>}
            <label className="grid gap-1">Public sample Drive link (optional)
              <input type="url" value={previewLink} onChange={(event) => {
                setPreviewLink(event.target.value);
                setSharingConfirmed(false);
              }} className={ADMIN_INPUT_CLASS} />
              <span className="text-sm text-slate-600">Upload the generated sample separately and set it to Anyone with the link, as Viewer.</span>
            </label>
          </div>
        )}
        <label className="flex items-start gap-2 sm:col-span-2">
          <input type="checkbox" checked={sharingConfirmed} onChange={(event) => setSharingConfirmed(event.target.checked)} className="mt-1" />
          <span>I confirmed the full PDF and any separate sample have the sharing settings shown above.</span>
        </label>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" value="publish" className="rounded bg-indigo-900 px-4 py-2 text-white">{book ? 'Update and publish' : 'Publish book'}</button>
          <button type="submit" value="draft" className="rounded border px-4 py-2">Save as draft</button>
          {book && <button type="button" onClick={onCancel} className="rounded border px-4 py-2">Cancel</button>}
        </div>
        <p role="status" className="text-sm text-slate-800 sm:col-span-2">{busy ? 'Working…' : status}</p>
      </fieldset>
    </form>
  );
}
