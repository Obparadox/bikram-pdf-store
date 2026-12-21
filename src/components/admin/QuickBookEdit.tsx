import { ExamChoices } from './ExamChoices';
import { readExamChoices } from '../../utils/library';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { drivePdfViewUrl } from '../../utils/driveBookFiles';
import { useState, type FormEvent } from 'react';
import { BLUEPRINT_LIMITS, type BookItem } from '../../data/storeData';
import { useFirebase } from '../../context/FirebaseContext';
import { ADMIN_INPUT_CLASS } from './AdminSharedUi';

interface Props {
  book: BookItem;
  onClose: () => void;
  onFullEdit?: () => void;
  onNotify: (message:string) => void;
}

export function QuickBookEdit({book,onClose,onFullEdit,onNotify}: Props) {
  const { saveListingDetails,bookAssets } = useFirebase();
  const [price,setPrice] = useState(String(book.price));
  const [mrp,setMrp] = useState(String(book.mrp));
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const free = book.accessType === 'free';
  const limits = BLUEPRINT_LIMITS.book;

  const [sample,setSample] = useState('');
  const maxPages = Math.min(3,Math.ceil(book.pages/10));
  const [count,setCount] = useState(maxPages);
  const original = drivePdfViewUrl(bookAssets?.[book.id]?.driveWebViewLink || '');
  async function attach() {
    if (busy) return;
    setError('');
    const url = drivePdfViewUrl(sample);
    if (!url || !original || url.split('/')[5] === original.split('/')[5])
      return setError('Use a separate sample Drive link.');
    if (!Number.isInteger(count) || count<1 || count>maxPages) return setError('Check sample length.');
    setBusy(true);
    try {
      await runTransaction(db,async tx=>{
        const ref = doc(db,'books',book.id);
        const current = (await tx.get(ref)).data();
        const asset = (await tx.get(doc(db,'book_assets',book.id))).data();
        if (!current || current.accessType !== 'paid' || current.pages !== book.pages ||
            current.samplePdfUrl || current.previewPdfUrl || drivePdfViewUrl(asset?.driveWebViewLink || '') !== original)
          throw new Error('Listing changed. Reopen Quick Edit.');
        tx.update(ref,{previewPdfUrl:url,samplePdfUrl:url,previewPageCount:count,
          previewPercentage:Math.min(10,Math.ceil(100*count/book.pages)),updatedAt:serverTimestamp()});
      });
      onNotify('Sample attached. The original and listing details are unchanged.');
      setSample('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not attach sample.'); }
    finally { setBusy(false); }
  }

  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await saveListingDetails(book, {
        examRelevance: readExamChoices(values,book.examRelevance),
        title: String(values.get('title') || ''),
        category: String(values.get('category') || ''),
        description: String(values.get('description') || ''),
        price: Number(price), mrp: Number(mrp)
      });
      onNotify('Listing saved. The PDF and sharing settings are unchanged.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the listing.');
    } finally { setBusy(false); }
  }

  return <form id="ownerBookForm" onSubmit={save}
    className="scroll-mt-44 rounded-xl border border-indigo-200 bg-white p-4 text-sm text-slate-900 dark:border-indigo-800 dark:bg-slate-900 dark:text-slate-100">
    <fieldset disabled={busy} className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <h4 className="font-bold text-base">Quick Edit</h4>
        <p className="text-xs mt-1">Edit listing details without connecting Google Drive. The file, access and visibility stay the same.</p>
      </div>
      {free ? <p className="sm:col-span-2 font-semibold">Free PDF · ₹0</p> : <>
        <label className="grid gap-1 font-semibold">Selling price (₹)
          <input type="number" inputMode="numeric" required min={1} max={100000} step={1}
            value={price} onChange={e=>setPrice(e.target.value)}
            onBlur={()=>{ if (+price > +mrp && +price <= 100000) setMrp(price); }}
            className={ADMIN_INPUT_CLASS} />
        </label>
        <label className="grid gap-1 font-semibold">MRP (₹)
          <input type="number" inputMode="numeric" required min={Math.max(1,+price)} max={100000} step={1}
            value={mrp} onChange={e=>setMrp(e.target.value)} className={ADMIN_INPUT_CLASS} />
        </label>
        {book.payuUrl && +price !== book.price && <p className="sm:col-span-2 text-sm" role="status">
          Check the amount on this book’s PayU link. Quick Edit changes the store price only.
        </p>}
      </>}
      <label className="grid gap-1 font-semibold">Book title
        <input name="title" defaultValue={book.title} required minLength={2} maxLength={limits.titleMax} className={ADMIN_INPUT_CLASS}/>
      </label>
      <label className="grid gap-1 font-semibold">Category
        <select name="category" defaultValue={book.category} className={ADMIN_INPUT_CLASS}>
          {limits.categories.map(item=><option key={item}>{item}</option>)}
        </select>
      </label>
      <ExamChoices selected={book?.examRelevance}/>
      <label className="grid gap-1 sm:col-span-2 font-semibold">Description
        <textarea name="description" defaultValue={book.description} rows={3} required minLength={4}
          maxLength={limits.descriptionMax} className={ADMIN_INPUT_CLASS}/>
      </label>
      {!free && original && book.pages>1 && !book.previewPdfUrl && !book.samplePdfUrl &&
        <details className="sm:col-span-2 border rounded-lg p-3">
          <summary className="font-semibold cursor-pointer">Attach an existing sample</summary>
          <p className="my-2">Use a separate public PDF containing only the first {maxPages} page(s) or fewer. Check the sample before attaching it. This saves only the preview.</p>
          <label className="grid gap-1">Sample Drive link
            <input value={sample} onChange={e=>setSample(e.target.value)} className={ADMIN_INPUT_CLASS}/>
          </label>
          <label className="grid gap-1 my-2">Sample pages
            <select value={count} onChange={e=>setCount(Number(e.target.value))} className={ADMIN_INPUT_CLASS}>
              {Array.from({length:maxPages},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
            </select>
          </label>
          <button type="button" disabled={!sample} onClick={attach} className="rounded-lg bg-indigo-700 text-white p-2 disabled:opacity-50">Attach sample to listing</button>
        </details>}
      {error && <p role="alert" className="sm:col-span-2 text-red-700 dark:text-red-300">{error}</p>}
      <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
        <button type="submit" className="rounded-lg bg-indigo-700 px-4 py-3 text-white font-semibold">{busy ? 'Saving…' : 'Save changes'}</button>
        <button type="button" className="rounded-lg border px-4 py-3" onClick={onClose}>Cancel</button>
        {onFullEdit && <button type="button" onClick={onFullEdit} className="underline sm:ml-auto py-2">
          Full editor · PDF and access
        </button>}
      </div>
    </fieldset>
  </form>;
}
