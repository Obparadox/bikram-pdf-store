import { drivePdfViewUrl } from '../../utils/driveBookFiles';
import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardPaste, Loader2, PlusCircle, XCircle } from 'lucide-react';
import type { BookAccessType, BookAssetRecord, BookItem } from '../../data/storeData';
import {
  QUICK_ADD_CATEGORIES,
  buildQuickAddRecords,
  flagDuplicateRows,
  makeQuickBookId,
  parseQuickAddText,
  pickTheme,
} from '../../utils/quickAddBooks';
import { ADMIN_INPUT_CLASS } from './AdminSharedUi';

interface AdminQuickAddBooksSectionProps {
  books: BookItem[];
  onSaveBook: (entry: BookItem, isEdit: boolean, asset?: BookAssetRecord) => Promise<void>;
  onSaveBookAsset?: (asset: BookAssetRecord) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const EXAMPLE = `SSC Maths Formula Handbook | https://drive.google.com/file/d/YOUR_FILE_ID/view?usp=sharing | 49 | 112
Reasoning Tricks PDF | https://drive.google.com/file/d/YOUR_FILE_ID/view | 29 | 80 | Govt Exams
GK Quick Notes | https://drive.google.com/file/d/YOUR_FILE_ID/view | free | 40`;

export const AdminQuickAddBooksSection: React.FC<AdminQuickAddBooksSectionProps> = ({
  books,
  onSaveBook,
  onNotify,
}) => {
  const [text, setText] = useState('');
  const [accessType, setAccessType] = useState<BookAccessType>('paid');
  const [price, setPrice] = useState('29');
  const [pages, setPages] = useState('50');
  const [category, setCategory] = useState<string>(QUICK_ADD_CATEGORIES[0]);
  const [publish, setPublish] = useState(true);
  const [freeConfirmed, setFreeConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState('');

  const rows = useMemo(() => {
    const parsed = parseQuickAddText(text, {
      accessType,
      price: Math.max(0, Math.round(Number(price) || 0)),
      category,
      pages: Math.max(1, Math.round(Number(pages) || 1)),
    });
    return flagDuplicateRows(
      parsed,
      books.map((b) => b.title)
    );
  }, [text, accessType, price, pages, category, books]);

  const validRows = rows.filter((r) => r.errors.length === 0);
  const hasFree = validRows.some((r) => r.accessType === 'free');
  const needsFreeConfirm = hasFree && !freeConfirmed;

  const handleAdd = async () => {
    if (saving || validRows.length === 0 || needsFreeConfirm) return;
    setSaving(true);
    setSummary('');
    const now = Date.now();
    const failed: string[] = [];
    let added = 0;

    for (let i = 0; i < validRows.length; i += 1) {
      const row = validRows[i];
      const id = makeQuickBookId(i, now);
      const { book, asset } = buildQuickAddRecords(row, { id, theme: pickTheme(books.length + i), publish });
      try {
        await onSaveBook(book, false, asset);
        added += 1;
      } catch {
        failed.push(row.title);
      }
    }

    // Keep only the lines that failed or were invalid, so nothing is added twice.
    const keepLines = new Set<number>(rows.filter((r) => r.errors.length > 0).map((r) => r.line));
    validRows.filter((r) => failed.includes(r.title)).forEach((r) => keepLines.add(r.line));
    const remaining = text
      .split(/\r?\n/)
      .filter((_, idx) => keepLines.has(idx + 1))
      .join('\n');
    setText(remaining);

    const message =
      failed.length === 0
        ? `Added ${added} book${added === 1 ? '' : 's'}${publish ? ' and published' : ' as drafts'}.`
        : `Added ${added}, but ${failed.length} failed: ${failed.slice(0, 3).join(', ')}. Check your admin permissions and try again.`;
    setSummary(message);
    onNotify(message, failed.length > 0);
    setSaving(false);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs text-indigo-950 space-y-1.5">
        <p className="font-bold">How it works (no Firebase Storage, no upload)</p>
        <ol className="list-decimal pl-4 space-y-0.5">
          <li>Replace YOUR_FILE_ID with the real Drive link. Allow public viewing for free PDFs only. Keep paid PDFs restricted and share with the buyer after verification.</li>
          <li>Paste one line per book: <code className="font-mono">Title | Drive link | price | pages</code>. The order does not matter.</li>
          <li>Open each file to check the title and page count before publishing.</li>
          <li>Check the table below, then click <strong>Add books</strong>.</li>
        </ol>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <label htmlFor="qaAccess" className="block text-xs font-semibold text-slate-700 mb-1">Default type</label>
          <select id="qaAccess" className={ADMIN_INPUT_CLASS} value={accessType} onChange={(e) => setAccessType(e.target.value as BookAccessType)}>
            <option value="paid">Paid PDF</option>
            <option value="free">Free PDF</option>
          </select>
        </div>
        <div>
          <label htmlFor="qaPrice" className="block text-xs font-semibold text-slate-700 mb-1">Default price (₹)</label>
          <input id="qaPrice" type="number" className={ADMIN_INPUT_CLASS} value={price} onChange={(e) => setPrice(e.target.value)} disabled={accessType === 'free'} />
        </div>
        <div>
          <label htmlFor="qaPages" className="block text-xs font-semibold text-slate-700 mb-1">Default pages</label>
          <input id="qaPages" type="number" className={ADMIN_INPUT_CLASS} value={pages} onChange={(e) => setPages(e.target.value)} />
        </div>
        <div>
          <label htmlFor="qaCategory" className="block text-xs font-semibold text-slate-700 mb-1">Default category</label>
          <select id="qaCategory" className={ADMIN_INPUT_CLASS} value={category} onChange={(e) => setCategory(e.target.value)}>
            {QUICK_ADD_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="qaText" className="text-xs font-semibold text-slate-700">Books (one per line)</label>
          <button
            type="button"
            onClick={() => setText(EXAMPLE)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
          >
            <ClipboardPaste className="w-3.5 h-3.5" aria-hidden="true" />
            Insert template
          </button>
        </div>
        <textarea
          id="qaText"
          rows={6}
          className={`${ADMIN_INPUT_CLASS} font-mono text-xs`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Title | https://drive.google.com/file/d/.../view | 49 | 112"
        />
        <p className="text-[11px] text-slate-500 mt-1">
          Words you can use: <code className="font-mono">free</code> or <code className="font-mono">paid</code>, a category name (Govt Exams, Banking, Online Services, Computer), <code className="font-mono">30 pages</code>. Lines starting with # are ignored.
        </p>
      </div>

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">#</th>
                <th className="text-left px-3 py-2">Title</th>
                <th className="text-left px-3 py-2">Type / price</th>
                <th className="text-left px-3 py-2">Pages</th>
                <th className="text-left px-3 py-2">Category</th>
                <th className="text-left px-3 py-2">Check</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.line} className="border-t border-slate-100 align-top">
                  <td className="px-3 py-2 text-slate-500">{r.line}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900">{r.title || '—'}
                    {r.deliveryUrl && !r.errors.length && <a className="block mt-1 underline text-indigo-700"
                      target="_blank" rel="noopener noreferrer" href={drivePdfViewUrl(r.deliveryUrl) || r.deliveryUrl}>Check PDF</a>}
                  </td>
                  <td className="px-3 py-2">{r.accessType === 'free' ? 'Free' : `₹${r.price}`}</td>
                  <td className="px-3 py-2">{r.pages}</td>
                  <td className="px-3 py-2">{r.category}</td>
                  <td className="px-3 py-2">
                    {r.errors.length > 0 ? (
                      <span className="inline-flex items-start gap-1 text-rose-700">
                        <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{r.errors.join(' ')}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-start gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          Ready{r.isDrive ? ' (Drive link converted)' : ''}
                          {r.warnings.length > 0 && <span className="block text-amber-700">{r.warnings.join(' ')}</span>}
                        </span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input type="checkbox" className="rounded" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
          <span>Publish on the storefront right away (untick to save as private drafts)</span>
        </label>
        {hasFree && (
          <label className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            <input type="checkbox" className="rounded mt-0.5" checked={freeConfirmed} onChange={(e) => setFreeConfirmed(e.target.checked)} />
            <span>I confirm I am allowed to give the Free PDFs in this list to customers for free.</span>
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleAdd}
          disabled={saving || validRows.length === 0 || needsFreeConfirm}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <PlusCircle className="w-4 h-4" aria-hidden="true" />}
          <span>{saving ? 'Adding...' : `Add ${validRows.length} book${validRows.length === 1 ? '' : 's'}`}</span>
        </button>
        {rows.length > validRows.length && (
          <span className="text-xs font-semibold text-rose-700">
            {rows.length - validRows.length} line(s) need fixing and will be skipped.
          </span>
        )}
        {summary && <span role="status" className="text-xs font-semibold text-emerald-700">{summary}</span>}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] text-amber-900 flex gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          Drive links can be forwarded by a buyer. For low-priced PDFs this is usually fine. Paid links stay private to the
          admin and reach the customer only on their verified order. The cover is a themed title card; you can still open
          Books &amp; Catalogue to add a custom cover URL.
        </p>
      </div>
    </div>
  );
};
