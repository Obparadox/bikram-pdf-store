import { placeholder } from '../../utils/pdfDelivery';
import { GoogleAuthProvider, reauthenticateWithPopup } from 'firebase/auth';
import { auth } from '../../firebase';
import { MAX_DRIVE_BYTES, LARGE_PDF_THRESHOLD, DriveAuthError, shareViewer, suggestTitle, uploadPdf, type Upload } from '../../utils/smartDrive';
import { useRef, useState, type FormEvent } from 'react';
import { BLUEPRINT_LIMITS, type BookAssetRecord, type BookItem } from '../../data/storeData';
import { bookSaveError, drivePdfViewUrl, isInlineBookCover } from '../../utils/driveBookFiles';
import { generateStandalonePdfPreview, verifyPdfPageCount } from '../../utils/pdfPreviewGenerator';
import { inspectLargePdf, largePdfSample, renderPdfFirstPageToThumbnail } from '../../utils/pdfThumbnailGenerator';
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
  const [fullLink, setFullLink] = useState(placeholder(book?.pdfUrl) ? '' : book?.accessType === 'free' ? book.pdfUrl || '' : asset?.driveWebViewLink || book?.pdfUrl || '');
  const [previewLink, setPreviewLink] = useState(book?.previewPdfUrl || '');
  const [sharingConfirmed, setSharingConfirmed] = useState(false);

  const session = useRef<{token:string; uid:string} | null>(null);
  const [connected, setConnected] = useState(false);
  const [source,setSource] = useState<File>();
  const [uploaded,setUploaded] = useState<Upload>();
  const [sampleUpload,setSampleUpload] = useState<Upload>();
  const [retry,setRetry] = useState(false);
  const [percent,setPercent] = useState<number>();
  const large = source && source.size > LARGE_PDF_THRESHOLD;
  const [progress,setProgress] = useState('');
  const [title,setTitle] = useState(book?.title || '');
  const [description,setDescription] = useState(book?.description || '');
  const [includeCover,setIncludeCover] = useState(true);

  function disconnect() {
    session.current = null;
    setConnected(false);
  }
  function token() {
    if (!session.current || session.current.uid !== auth.currentUser?.uid) throw new DriveAuthError('Connect your admin Drive first.');
    return session.current.token;
  }
  function failure(err:unknown) {
    if (err instanceof DriveAuthError) disconnect();
    setStatus(err instanceof Error ? err.message : 'Drive unavailable. Retry or paste the link manually.');
  }
  async function connect() {
    const user = auth.currentUser;
    if (!user) return setStatus('Sign in with the admin account first.');
    setBusy(true);
    setStatus('');
    setProgress('Waiting for Google…');
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('https://www.googleapis.com/auth/drive.file');
      provider.setCustomParameters({ login_hint:user.email || '', prompt:'consent' });
      const result = await reauthenticateWithPopup(user, provider);
      const accessToken = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
      if (!accessToken || result.user.uid !== user.uid) throw new Error('Reconnect with the same Google account.');
      session.current = { token:accessToken, uid:user.uid };
      setConnected(true);
      setStatus(source ? 'Drive connected. Click Upload privately to Drive.' : 'Drive connected. Choose a PDF to upload it privately.');
    } catch (err) { failure(err); }
    finally { setBusy(false); setProgress(''); }
  }
  async function sendOriginal(file: File) {
    setProgress('Checking Drive for a previous upload…');
    setRetry(true);
    setPercent(0);
    const item = await uploadPdf(token(),file,access,id,pct => {
      setPercent(pct);
      setProgress('Uploading original · ' + pct + '%');
    });
    setRetry(false);
    setFullLink(item.link);
    setUploaded(item);
    setSharingConfirmed(access === 'paid' && !previewLink);
    setStatus(access === 'paid' ? 'Private original ready. Review the cover, price and optional sample.' : 'Private upload ready. Enable viewer access before publishing.');
  }
  async function run(action:()=>Promise<void>) {
    setBusy(true);
    setStatus('');
    try { await action(); } catch (err) { failure(err); }
    finally { setBusy(false); setProgress(''); }
  }
  async function shareFile(kind:'free'|'sample') {
    let item = kind === 'free' ? uploaded : sampleUpload;
    if (kind === 'sample' && sample && !item) {
      setProgress('Uploading separate sample…');
      item = await uploadPdf(token(),sample,'sample',id,pct => setProgress('Uploading sample · ' + pct + '%'));
      setSampleUpload(item);
    }
    if (!item || item.kind !== kind || (kind === 'sample' && (!uploaded || item.id === uploaded.id))) {
      throw new Error('Select and upload the PDF again.');
    }
    setProgress('Setting viewer access…');
    const url = await shareViewer(token(),item);
    if (kind === 'free') setFullLink(url);
    else setPreviewLink(url);
    setSharingConfirmed(true);
    setStatus(kind === 'free' ? 'Free PDF ready for anyone with the link.' : 'Only the sample is public. Your original stays private.');
  }

  async function preparePdf(file: File) {
    setBusy(true);
    setStatus('');
    setRetry(false);
    setPercent(undefined);
    setProgress(file.size > LARGE_PDF_THRESHOLD ? 'Large PDF Mode · Reading page count and cover…' : 'Checking PDF and generating cover…');
    setSource(undefined);
    setUploaded(undefined);
    setSampleUpload(undefined);
    setFullLink('');
    setPreviewLink('');
    setCover('');
    setIncludeCover(true);
    setSample(undefined);
    setSamplePages(0);
    setPages(0);
    setSharingConfirmed(false);
    try {
      if (!file.size || file.size > MAX_DRIVE_BYTES) throw new Error('Choose a non-empty PDF up to 500 MB.');
      const bytes = file.size <= LARGE_PDF_THRESHOLD ? new Uint8Array(await file.arrayBuffer()) : null;
      const info = bytes ? {count:await verifyPdfPageCount(bytes), cover:''} : await inspectLargePdf(file,access === 'paid');
      const count = info.count;
      if (isInlineBookCover(info.cover)) setCover(info.cover);
      if (count < 1 || count > 20000) throw new Error('Choose a PDF with 1 to 20,000 pages.');
      const name = suggestTitle(file.name);
      if (!title || (source && title === suggestTitle(source.name))) setTitle(name);
      if (!description || (source && description === suggestTitle(source.name) + ' · ' + pages + (pages === 1 ? ' page' : ' pages') + ' · Digital PDF')) setDescription(name + ' · ' + count + (count === 1 ? ' page' : ' pages') + ' · Digital PDF');
      setPages(count);
      setSource(file);
      if (bytes && (access === 'free' || count > 1)) {
        try {
          for (const size of [320, 220, 150]) {
            const image = await renderPdfFirstPageToThumbnail(bytes, { targetWidth:size, targetHeight:Math.round(size*1.33), quality:0.72 });
            if (isInlineBookCover(image.dataUrl)) { setCover(image.dataUrl); break; }
          }
        } catch { setCover(''); }
      }
      if (bytes && access === 'paid' && count > 1) {
        try {
          const preview = await generateStandalonePdfPreview(bytes, { fileNamePrefix:id, createObjectUrl:false });
          setSample(preview.file);
          setSamplePages(preview.previewPageCount);
        } catch { setSample(undefined); }
      }
      if (connected) await sendOriginal(file);
      else setStatus('PDF prepared locally. Connect Drive and click Upload, or paste an existing link.');
    } catch (error) { failure(error); }
    finally { setBusy(false); setProgress(''); }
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
        sampleThumbnailUrl: includeCover ? cover : '',
        thumbnailSource: includeCover && cover ? 'pdf_first_page' : 'none',
        samplePdfUrl: previewUrl,
        previewPdfUrl: previewUrl,
        previewPercentage: previewUrl ? (large ? Math.min(10, Math.ceil(100 * samplePages / pages)) : 10) : 0,
        previewPageCount: previewUrl ? samplePages : 0,
      }, Boolean(book), privateAsset);
      if (book) {
        onCancel();
      } else {
        form.reset();
        setSource(undefined);
        setUploaded(undefined);
        setSampleUpload(undefined);
        setTitle('');
        setDescription('');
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
      setStatus(bookSaveError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="ownerBookForm" onSubmit={save} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-900 dark:text-slate-100">
      <fieldset disabled={busy} className="grid min-w-0 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <label className="grid gap-1">Access
          <select value={access} disabled={Boolean(book)} onChange={(event) => {
            setAccess(event.target.value === 'free' ? 'free' : 'paid');
            if (!book && source && title === suggestTitle(source.name)) { setTitle(''); setDescription(''); }
            setSource(undefined);
            setUploaded(undefined);
            setSampleUpload(undefined);
            setStatus('');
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
        <div className="sm:col-span-2 rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-slate-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-base">Smart PDF upload</strong>
            <button type="button" className="rounded-lg bg-indigo-700 px-4 py-2 text-sm text-white"
              onClick={connected ? () => { disconnect(); setStatus('Drive disconnected.'); } : connect}>
              {connected ? 'Disconnect Drive' : 'Connect Google Drive'}
            </button>
          </div>
          <p className="text-xs leading-relaxed">{connected
            ? 'Selecting a PDF uploads it privately to My Drive → Bikram PDF Store. Publishing is a separate step.'
            : 'Connect first for automatic upload. Without Drive, files stay local and you can paste a link below.'}</p>
          <label className="block cursor-pointer rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-100/50 p-4 text-center"
            onDragOver={e => e.preventDefault()} onDrop={e => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (!busy && file) void preparePdf(file);
            }}>
            <span className="block text-sm font-bold break-all">{source?.name || 'Choose or drop a PDF · up to 500 MB'}</span>
            <input type="file" accept=".pdf,application/pdf" className="mt-2 max-w-full text-xs file:rounded file:border-0 file:bg-indigo-700 file:px-3 file:py-2 file:text-white" onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void preparePdf(file);
            }} />
          </label>
          {large && <p className="text-sm"><strong>Large PDF Mode · {(source.size / 1048576).toFixed(1)} MB</strong> · Keep this tab open to resume interrupted uploads. {access === 'paid' && pages > 1 && 'Generate a sample below only if needed.'}</p>}
          {source && percent !== undefined && !uploaded && <progress aria-label="Drive upload progress" className="w-full accent-indigo-700" max={100} value={percent} />}
          {source && connected && !uploaded && <button type="button" className="rounded bg-indigo-700 text-white px-4 py-2"
            onClick={() => run(() => sendOriginal(source))}>{retry ? 'Retry upload' : 'Upload privately to Drive'}</button>}
          {uploaded && <div className="flex flex-wrap gap-3 items-center text-sm">
            <a target="_blank" rel="noopener noreferrer" className="font-semibold underline" href={fullLink}>Check original in Drive</a>
            <button type="button" className="underline" onClick={async () => {
              try { await navigator.clipboard.writeText(fullLink); setStatus('Drive link copied.'); }
              catch { setStatus('Select the full PDF link below to copy it.'); }
            }}>Copy link</button>
            {access === 'free' && !sharingConfirmed && connected && <button type="button"
              className="rounded bg-emerald-800 text-white px-3 py-2" onClick={() => run(() => shareFile('free'))}>
              Allow anyone with the link to view this free PDF
            </button>}
          </div>}
          <p role="status" className="text-sm break-words">{progress || (busy ? 'Saving…' : status)}</p>
        </div>
        <label className="grid gap-1">Book title
          <input name="title" required minLength={2} maxLength={140} value={title} onChange={e => setTitle(e.target.value)} className={ADMIN_INPUT_CLASS} />
        </label>
        <label className="grid gap-1">Category
          <select name="category" defaultValue={book?.category} className={ADMIN_INPUT_CLASS}>
            {BLUEPRINT_LIMITS.book.categories.map((category) => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label className="grid gap-1 sm:col-span-2">Description
          <textarea name="description" required minLength={4} maxLength={1200} value={description} onChange={e => setDescription(e.target.value)} className={ADMIN_INPUT_CLASS} />
        </label>
        {(pages > 0 || cover) && (
          <div className="flex items-center gap-3 sm:col-span-2">
            {cover && <img src={cover} alt="Generated first-page cover" className="h-24 w-auto rounded border" />}
            <div className="space-y-2 text-sm">
              <strong>{pages} pages{source && ' · ' + (source.size / 1048576).toFixed(2) + ' MB'}</strong>
              {cover ? <label className="block"><input type="checkbox" checked={includeCover}
                onChange={e => setIncludeCover(e.target.checked)} /> Show first page as the public cover</label> :
                <p>{pages === 1 && access === 'paid' ? 'Single-page paid PDF protected with a title cover.' : 'Title cover will be used.'}</p>}
              {source && !large && access === 'paid' && pages > 1 && !sample && <p>Sample generation failed. You can still publish without a preview.</p>}
            </div>
          </div>
        )}
        <label className="grid gap-1 sm:col-span-2">Full PDF Google Drive link
          <input type="url" value={fullLink} required onChange={(event) => {
            setUploaded(undefined);
            setFullLink(event.target.value);
            setSharingConfirmed(false);
          }} className={ADMIN_INPUT_CLASS} />
          <span className="text-sm text-slate-600">{access === 'paid'
            ? 'Keep this file Restricted. Share it with the buyer in Drive after verifying payment.'
            : 'Set the free PDF to Anyone with the link, as Viewer.'}</span>
        </label>
        {access === 'paid' && pages > 1 && (
          <div className="space-y-2 sm:col-span-2">
            {large && !sample && !previewLink && <button type="button" className="rounded border px-3 py-2"
              onClick={() => run(async () => {
                setProgress('Creating a separate sample locally…');
                const result = await largePdfSample(source);
                setSample(result.file);
                setSamplePages(result.count);
                setStatus('Sample ready to review. It stays local until you choose to share it.');
              })}>Generate optional sample · first {Math.min(3, Math.ceil(pages / 10))} page(s)</button>}
            {sample && uploaded && connected && !previewLink && <button type="button"
              className="rounded-lg bg-emerald-800 px-3 py-2 text-sm text-white mr-2"
              onClick={() => run(() => shareFile('sample'))}>Upload and share {samplePages} sample page(s) with anyone via link</button>}
            {sample && <button type="button" onClick={downloadSample} className="rounded border px-3 py-2">Review sample ({samplePages} pages)</button>}
            <label className="grid gap-1">Public sample Drive link (optional)
              <input type="url" value={previewLink} onChange={(event) => {
                setPreviewLink(event.target.value);
                setSharingConfirmed(false);
              }} className={ADMIN_INPUT_CLASS} />
              <span className="text-sm text-slate-600">Review the sample before sharing. The full paid file must stay restricted.</span>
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
        {status && !busy && <p className="text-sm sm:col-span-2">{status}</p>}
      </fieldset>
    </form>
  );
}
