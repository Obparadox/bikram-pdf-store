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
  const { saveListingDetails } = useFirebase();
  const [price,setPrice] = useState(String(book.price));
  const [mrp,setMrp] = useState(String(book.mrp));
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const free = book.accessType === 'free';
  const limits = BLUEPRINT_LIMITS.book;

  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await saveListingDetails(book, {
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
      <label className="grid gap-1 sm:col-span-2 font-semibold">Description
        <textarea name="description" defaultValue={book.description} rows={3} required minLength={4}
          maxLength={limits.descriptionMax} className={ADMIN_INPUT_CLASS}/>
      </label>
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
