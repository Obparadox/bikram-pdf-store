import { drivePdfViewUrl } from '../../utils/driveBookFiles';
import React, { useMemo, useRef, useState } from 'react';
import {
  Database,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileCheck2,
  FileWarning,
  Lock,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  BookAssetRecord,
  BookItem,
  DownloadLogRecord,
  convertCloudShareUrl,
  normalizeHttpsUrl,
} from '../../data/storeData';
import { inspectLocalPdfFile, uploadPrivateBookPdf } from '../../firebase';
import { buildSafeCsv, paginateItems } from '../../utils/adminAnalytics';
import { downloadTextFile } from '../../utils/exportFixedEmbedHtml';
import {
  AdminEmptyState,
  AdminPaginationBar,
  AdminSearchInput,
  formatInr,
  formatShortDateTime,
} from './AdminSharedUi';

interface AdminCatalogTableProps {
  books: BookItem[];
  bookAssets: Record<string, BookAssetRecord>;
  isCatalogSeeded: boolean;
  onEditBook: (book: BookItem) => void;
  onTogglePublished?: (book: BookItem) => Promise<void>;
  onDeleteBook?: (bookId: string) => Promise<void>;
  onSeedCatalog: () => Promise<number>;
  onNotify: (msg: string) => void;
}

export const AdminCatalogDirectory: React.FC<AdminCatalogTableProps> = ({
  books,
  bookAssets,
  isCatalogSeeded,
  onEditBook,
  onTogglePublished,
  onDeleteBook,
  onSeedCatalog,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'published' | 'hidden'>('all');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      if (categoryFilter !== 'All' && b.category !== categoryFilter) return false;
      const isPub = b.isPublished !== false;
      if (visibilityFilter === 'published' && !isPub) return false;
      if (visibilityFilter === 'hidden' && isPub) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q)
      );
    });
  }, [books, search, categoryFilter, visibilityFilter]);

  const paginated = useMemo(() => paginateItems(filtered, page, 10), [filtered, page]);

  const handleExportBooksCsv = () => {
    const csv = buildSafeCsv(
      [
        'BookID',
        'Title',
        'Category',
        'PriceINR',
        'MrpINR',
        'Pages',
        'Rating',
        'Published',
        'HasDigitalAsset',
        'DownloadCount',
      ],
      filtered.map((b) => [
        b.id,
        b.title,
        b.category,
        b.price,
        b.mrp,
        b.pages,
        b.rating,
        b.isPublished !== false ? 'Yes' : 'No',
        Boolean(bookAssets[b.id]?.storagePath || bookAssets[b.id]?.pdfUrl || bookAssets[b.id]?.driveWebViewLink || b.pdfUrl) ? 'Yes' : 'No',
        b.download_count ?? 0,
      ])
    );
    downloadTextFile('bikram-pdf-books-catalog.csv', csv, 'text/csv');
    onNotify('Books catalog CSV exported.');
  };

  return (
    <div className="border-t border-slate-200 pt-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Published &amp; Draft Catalog ({books.length})
          </h3>
          <p className="text-xs text-slate-500">
            Search, toggle storefront visibility, or select any book to load it into the editor above.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isCatalogSeeded && (
            <button
              type="button"
              onClick={async () => {
                try {
                  const count = await onSeedCatalog();
                  onNotify(count > 0 ? `Published ${count} starter books.` : 'Already seeded.');
                } catch {
                  onNotify('Could not seed starter books.');
                }
              }}
              className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Seed Starter Books</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportBooksCsv}
            className="min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Books CSV</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search books by title, category, or ID..."
          label="Search books catalog"
        />

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
        >
          <option value="All">All Categories</option>
          {BLUEPRINT_LIMITS.book.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by publish status"
          value={visibilityFilter}
          onChange={(e) => {
            setVisibilityFilter(e.target.value as 'all' | 'published' | 'hidden');
            setPage(1);
          }}
          className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published Only</option>
          <option value="hidden">Unpublished / Draft</option>
        </select>
      </div>

      {paginated.items.length === 0 ? (
        <AdminEmptyState
          title="No books matched your filter"
          description="Try clearing the search term or category filter, or create a new book above."
        />
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Book Edition</th>
                <th className="py-2.5 px-3 font-semibold text-right">Price / MRP</th>
                <th className="py-2.5 px-3 font-semibold text-right">Downloads</th>
                <th className="py-2.5 px-3 font-semibold">Digital Asset</th>
                <th className="py-2.5 px-3 font-semibold">Visibility</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.items.map((book) => {
                const asset = bookAssets[book.id];
                const hasPrivate = Boolean(asset?.storagePath || asset?.pdfUrl || asset?.driveWebViewLink || book.pdfUrl?.trim());
                const isPublished = book.isPublished !== false;
                const isBusy = busyId === book.id;

                return (
                  <tr key={book.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{book.title}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {book.id} &middot; {book.category} &middot; {book.pages} pp.
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums whitespace-nowrap">
                      {book.accessType === 'free' ? (
                        <div>
                          <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px] uppercase tracking-wider">
                            FREE
                          </span>
                          <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                            &#8377;0
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="font-bold text-slate-900">{formatInr(book.price)}</div>
                          <div className="text-[11px] text-slate-400 line-through">
                            {formatInr(book.mrp)}
                          </div>
                        </>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {book.download_count ?? 0}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="space-y-0.5">
                        <span
                          className={`font-semibold inline-flex items-center gap-1 ${
                            hasPrivate ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {hasPrivate ? (
                            <FileCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <FileWarning className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {asset?.firebaseStoragePath || asset?.storagePath
                              ? 'Private Storage'
                              : hasPrivate
                              ? 'Linked URL'
                              : 'Missing PDF'}
                          </span>
                        </span>
                        {asset?.driveUploadStatus === 'verified' && asset.driveFileId && (
                          <div className="text-[10px] font-medium text-indigo-700">
                            Drive Archived
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-semibold ${
                          isPublished ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {isPublished ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditBook(book)}
                          className="min-h-[30px] px-2.5 py-1 rounded-md border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 font-semibold inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                        {onTogglePublished && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(book.id);
                              try {
                                await onTogglePublished(book);
                                onNotify(
                                  `${book.title} is now ${isPublished ? 'hidden (draft)' : 'published'}.`
                                );
                              } catch {
                                onNotify('Could not update publish status.');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            title={isPublished ? 'Unpublish from storefront' : 'Publish to storefront'}
                            className="min-h-[30px] px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold inline-flex items-center gap-1"
                          >
                            {isPublished ? (
                              <EyeOff className="w-3 h-3" aria-hidden="true" />
                            ) : (
                              <Eye className="w-3 h-3" aria-hidden="true" />
                            )}
                            <span>{isPublished ? 'Hide' : 'Publish'}</span>
                          </button>
                        )}
                        {onDeleteBook && (
                          confirmDeleteId === book.id ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={async () => {
                                setBusyId(book.id);
                                try {
                                  await onDeleteBook(book.id);
                                  onNotify(`Deleted "${book.title}".`);
                                  setConfirmDeleteId(null);
                                } catch {
                                  onNotify('Could not delete book.');
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="min-h-[30px] px-2.5 py-1 rounded-md bg-rose-600 text-white hover:bg-rose-700 font-semibold"
                            >
                              Confirm Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Delete ${book.title}`}
                              onClick={() => setConfirmDeleteId(book.id)}
                              className="min-h-[30px] px-2 py-1 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminPaginationBar pagination={paginated} onPageChange={setPage} />
    </div>
  );
};

interface AdminPdfFilesProps {
  books: BookItem[];
  bookAssets: Record<string, BookAssetRecord>;
  downloadLogs: DownloadLogRecord[];
  onSaveBookAsset?: (asset: BookAssetRecord) => Promise<void>;
  onMigrateLegacyAssets?: () => Promise<{ migratedCount: number; skippedCount: number }>;
  onEditBook: (book: BookItem) => void;
  onNotify: (msg: string) => void;
}

export const AdminPdfFilesSection: React.FC<AdminPdfFilesProps> = ({
  books,
  bookAssets,
  downloadLogs,
  onSaveBookAsset,
  onMigrateLegacyAssets,
  onEditBook,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [assetFilter, setAssetFilter] = useState<'all' | 'secured' | 'legacy' | 'missing'>('all');
  const [page, setPage] = useState(1);
  const [logPage, setLogPage] = useState(1);
  const [migrating, setMigrating] = useState(false);
  const [updatingCapBookId, setUpdatingCapBookId] = useState<string | null>(null);
  const [capDrafts, setCapDrafts] = useState<Record<string, string>>({});
  const [activeAttachBookId, setActiveAttachBookId] = useState<string | null>(null);
  const [attachPdfUrlDraft, setAttachPdfUrlDraft] = useState('');
  const [attachStoragePathDraft, setAttachStoragePathDraft] = useState('');
  const [attachMaxDownloadsDraft, setAttachMaxDownloadsDraft] = useState('5');
  const [uploadingBookId, setUploadingBookId] = useState<string | null>(null);
  const [savingAssetBookId, setSavingAssetBookId] = useState<string | null>(null);
  const [localPdfInfo, setLocalPdfInfo] = useState<{
    fileName: string;
    fileSizeKb: number;
    pageCount: number;
  } | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const inlineFileInputRef = useRef<HTMLInputElement | null>(null);

  const openInlineAttachDrawer = (book: BookItem) => {
    if (activeAttachBookId === book.id) {
      setActiveAttachBookId(null);
      setLocalPdfInfo(null);
      setAttachError(null);
      return;
    }
    const existing = bookAssets[book.id];
    setActiveAttachBookId(book.id);
    setAttachPdfUrlDraft(existing?.pdfUrl || book.pdfUrl || '');
    setAttachStoragePathDraft(existing?.firebaseStoragePath || existing?.storagePath || '');
    setAttachMaxDownloadsDraft(
      String(existing?.maxDownloads ?? BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads)
    );
    setLocalPdfInfo(null);
    setAttachError(null);
  };

  const handleInlineFileUpload = async (book: BookItem, file: File | null) => {
    if (!file || uploadingBookId) return;
    setUploadingBookId(book.id);
    setAttachError(null);
    try {
      const info = await inspectLocalPdfFile(file);
      setLocalPdfInfo({
        fileName: info.fileName,
        fileSizeKb: info.fileSizeKb,
        pageCount: info.pageCount,
      });
      const res = await uploadPrivateBookPdf(book.id, file);
      setAttachStoragePathDraft(res.storagePath);
      if (onSaveBookAsset) {
        const prev = bookAssets[book.id];
        await onSaveBookAsset({
          ...(prev || {}),
          bookId: book.id,
          pdfUrl: normalizeHttpsUrl(attachPdfUrlDraft),
          storagePath: res.storagePath,
          maxDownloads: Math.min(
            BLUEPRINT_LIMITS.bookAsset.maxDownloadsCap,
            Math.max(1, Math.round(Number(attachMaxDownloadsDraft) || 5))
          ),
        });
        onNotify(`Uploaded & linked private PDF (${info.pageCount} pp) for "${book.title}".`);
      } else {
        onNotify(`Uploaded private PDF (${res.storagePath}).`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Storage upload failed.';
      setAttachError(msg);
      onNotify(msg);
    } finally {
      setUploadingBookId(null);
    }
  };

  const handleSaveInlineAsset = async (book: BookItem) => {
    if (!onSaveBookAsset) {
      onEditBook(book);
      return;
    }
    const normalizedUrl = normalizeHttpsUrl(attachPdfUrlDraft);
    const cleanStoragePath = attachStoragePathDraft.trim();
    if (!normalizedUrl && !cleanStoragePath) {
      setAttachError(
        'Please paste a valid HTTPS / Google Drive / Dropbox PDF link or upload a PDF file first.'
      );
      return;
    }
    setSavingAssetBookId(book.id);
    setAttachError(null);
    try {
      const prev = bookAssets[book.id];
      const maxDownloads = Math.min(
        BLUEPRINT_LIMITS.bookAsset.maxDownloadsCap,
        Math.max(1, Math.round(Number(attachMaxDownloadsDraft) || 5))
      );
      await onSaveBookAsset({
        ...(prev || {}),
        bookId: book.id,
        pdfUrl: normalizedUrl,
        storagePath: cleanStoragePath,
        maxDownloads,
      });
      setAttachPdfUrlDraft(normalizedUrl);
      onNotify(`Saved private PDF asset for "${book.title}".`);
      setActiveAttachBookId(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save private PDF asset.';
      setAttachError(msg);
      onNotify(msg);
    } finally {
      setSavingAssetBookId(null);
    }
  };

  const bookMap = useMemo(() => {
    const map = new Map<string, BookItem>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const legacyPendingCount = useMemo(
    () => books.filter((b) => Boolean(b.pdfUrl?.trim()) && !bookAssets[b.id] && !(b.accessType === 'free' && drivePdfViewUrl(b.pdfUrl || ''))).length,
    [books, bookAssets]
  );

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter((b) => {
      const asset = bookAssets[b.id];
      const hasPrivateAsset = Boolean(asset?.storagePath || asset?.pdfUrl || asset?.driveWebViewLink);
      const hasLegacyUrl = Boolean(b.pdfUrl?.trim()) && !(b.accessType === 'free' && drivePdfViewUrl(b.pdfUrl || ''));
      if (assetFilter === 'secured' && !hasPrivateAsset) return false;
      if (assetFilter === 'legacy' && (!hasLegacyUrl || hasPrivateAsset)) return false;
      if (assetFilter === 'missing' && (hasPrivateAsset || hasLegacyUrl)) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.id.toLowerCase().includes(q) ||
        (asset?.storagePath || '').toLowerCase().includes(q)
      );
    });
  }, [books, bookAssets, search, assetFilter]);

  const pagedAssets = useMemo(() => paginateItems(filteredBooks, page, 10), [filteredBooks, page]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return downloadLogs;
    return downloadLogs.filter((l) => {
      const bookTitle = bookMap.get(l.bookId)?.title.toLowerCase() || '';
      return (
        l.orderId.toLowerCase().includes(q) ||
        l.bookId.toLowerCase().includes(q) ||
        l.userId.toLowerCase().includes(q) ||
        bookTitle.includes(q)
      );
    });
  }, [downloadLogs, search, bookMap]);

  const pagedLogs = useMemo(() => paginateItems(filteredLogs, logPage, 10), [filteredLogs, logPage]);

  const handleSaveCap = async (book: BookItem) => {
    if (!onSaveBookAsset) return;
    const asset = bookAssets[book.id];
    const nextCap = Math.min(
      BLUEPRINT_LIMITS.bookAsset.maxDownloadsCap,
      Math.max(
        1,
        Math.round(
          Number(capDrafts[book.id] ?? asset?.maxDownloads ?? BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads)
        )
      )
    );
    setUpdatingCapBookId(book.id);
    try {
      await onSaveBookAsset({
        bookId: book.id,
        pdfUrl: asset?.pdfUrl || book.pdfUrl || '',
        storagePath: asset?.storagePath || '',
        maxDownloads: nextCap,
      });
      onNotify(`Download cap updated to ${nextCap} for "${book.title}".`);
    } catch {
      onNotify('Could not update download limit.');
    } finally {
      setUpdatingCapBookId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <AdminSearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
              setLogPage(1);
            }}
            placeholder="Search PDFs, Storage paths, Order IDs, or Book IDs..."
          />
          <select
            aria-label="Filter by PDF storage posture"
            value={assetFilter}
            onChange={(e) => {
              setAssetFilter(e.target.value as 'all' | 'secured' | 'legacy' | 'missing');
              setPage(1);
            }}
            className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
          >
            <option value="all">All Books ({books.length})</option>
            <option value="secured">Secured in book_assets</option>
            <option value="legacy">Legacy public pdfUrl ({legacyPendingCount})</option>
            <option value="missing">Missing Private PDF</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onMigrateLegacyAssets && legacyPendingCount > 0 && (
            <button
              type="button"
              disabled={migrating}
              onClick={async () => {
                setMigrating(true);
                try {
                  const res = await onMigrateLegacyAssets();
                  onNotify(
                    `Migrated ${res.migratedCount} legacy PDF link(s) to private book_assets (${res.skippedCount} skipped).`
                  );
                } catch {
                  onNotify('Legacy migration failed. Verify admin permissions.');
                } finally {
                  setMigrating(false);
                }
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{migrating ? 'Migrating...' : `Migrate ${legacyPendingCount} Legacy PDF(s)`}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const csv = buildSafeCsv(
                ['LogID', 'OrderID', 'BookID', 'BookTitle', 'UserID', 'IssuedAt', 'ExpiresAt'],
                filteredLogs.map((l) => [
                  l.logId,
                  l.orderId,
                  l.bookId,
                  bookMap.get(l.bookId)?.title || l.bookId,
                  l.userId,
                  l.issuedAt,
                  l.expiresAt,
                ])
              );
              downloadTextFile('bikram-pdf-download-logs.csv', csv, 'text/csv');
              onNotify('Download activity logs CSV exported.');
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Download Logs CSV</span>
          </button>
        </div>
      </div>

      {/* Private PDF & Sample Matrix */}
      <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
            <tr>
              <th className="py-2.5 px-4 font-semibold">Book Edition</th>
              <th className="py-2.5 px-3 font-semibold">Private Paid File</th>
              <th className="py-2.5 px-3 font-semibold">Public Sample</th>
              <th className="py-2.5 px-3 font-semibold text-right">Downloads</th>
              <th className="py-2.5 px-3 font-semibold">Cap / Order</th>
              <th className="py-2.5 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pagedAssets.items.map((book) => {
              const asset = bookAssets[book.id];
              const capVal =
                capDrafts[book.id] ??
                String(asset?.maxDownloads ?? BLUEPRINT_LIMITS.bookAsset.defaultMaxDownloads);
              const hasPrivateStorage = Boolean(asset?.storagePath);
              const hasPrivateUrl = Boolean(asset?.pdfUrl);
              const driveUrl = drivePdfViewUrl(asset?.driveWebViewLink || (book.accessType === 'free' ? book.pdfUrl || '' : ''));
              const hasSample = Boolean(book.samplePdfUrl || book.sampleThumbnailUrl);

              const isAttachOpen = activeAttachBookId === book.id;

              return (
                <React.Fragment key={book.id}>
                  <tr className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{book.title}</div>
                      <div className="text-[11px] font-mono text-slate-500">{book.id}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="space-y-1">
                        {driveUrl ? (
                          <a href={driveUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-700 underline">Google Drive PDF</a>
                        ) : hasPrivateStorage || asset?.firebaseStoragePath ? (
                          <div className="space-y-0.5">
                            <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              <span>Private Storage Bucket</span>
                            </span>
                            <div className="font-mono text-[11px] text-slate-500 max-w-[220px] truncate">
                              {asset?.firebaseStoragePath || asset?.storagePath}
                            </div>
                          </div>
                        ) : hasPrivateUrl ? (
                          <span className="text-indigo-700 font-semibold">Private HTTPS Link</span>
                        ) : book.pdfUrl?.trim() ? (
                          <span className="text-amber-700 font-semibold">Legacy URL (Migrate)</span>
                        ) : (
                          <span className="text-rose-700 font-semibold">Not Uploaded</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {book.accessType === 'free' ? (
                        <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                          Free Full PDF
                        </span>
                      ) : book.previewPdfUrl ? (
                        <div className="space-y-0.5">
                          <span className="text-emerald-700 font-semibold">
                            {book.previewPercentage ?? 10}% Preview
                            {book.previewPageCount ? ` (${book.previewPageCount}p)` : ''}
                          </span>
                          {book.sampleThumbnailUrl && (
                            <div className="text-[10px] text-slate-500">+ Thumbnail</div>
                          )}
                        </div>
                      ) : hasSample ? (
                        <span className="text-emerald-700 font-medium">
                          {book.samplePdfUrl && book.sampleThumbnailUrl
                            ? 'PDF + Thumb'
                            : book.samplePdfUrl
                            ? 'Sample PDF'
                            : 'Thumbnail'}
                        </span>
                      ) : (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900">
                      {book.download_count ?? 0}
                    </td>
                    <td className="py-2.5 px-3">
                      {onSaveBookAsset ? (
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            max={BLUEPRINT_LIMITS.bookAsset.maxDownloadsCap}
                            aria-label={`Max downloads for ${book.title}`}
                            value={capVal}
                            onChange={(e) =>
                              setCapDrafts((prev) => ({ ...prev, [book.id]: e.target.value }))
                            }
                            className="w-14 min-h-[30px] px-2 py-0.5 text-xs font-mono tabular-nums rounded border border-slate-300 bg-white"
                          />
                          <button
                            type="button"
                            disabled={updatingCapBookId === book.id}
                            onClick={() => handleSaveCap(book)}
                            className="min-h-[30px] px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold"
                          >
                            {updatingCapBookId === book.id ? '...' : 'Set'}
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono tabular-nums">{capVal}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openInlineAttachDrawer(book)}
                          className="min-h-[30px] px-2.5 py-1 rounded-md border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 font-semibold inline-flex items-center gap-1"
                        >
                          <Upload className="w-3 h-3" aria-hidden="true" />
                          <span>{isAttachOpen ? 'Close' : 'Upload / Attach PDF'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditBook(book)}
                          className="min-h-[30px] px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold"
                        >
                          Full Editor
                        </button>
                      </div>
                    </td>
                  </tr>
                  {isAttachOpen && (
                    <tr className="bg-indigo-50/40">
                      <td colSpan={6} className="p-4">
                        <div className="rounded-xl border border-indigo-200 bg-white p-3.5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-slate-900">
                                Attach Private Paid PDF for &ldquo;{book.title}&rdquo; ({book.id})
                              </div>
                              <p className="text-[11px] text-slate-500">
                                Option A: Select a local PDF file to upload to Firebase Storage. Option
                                B: Paste a Google Drive, Dropbox, or Direct HTTPS PDF link.
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                ref={inlineFileInputRef}
                                type="file"
                                accept=".pdf,application/pdf"
                                disabled={Boolean(uploadingBookId)}
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  void handleInlineFileUpload(book, f);
                                  e.target.value = '';
                                }}
                              />
                              <button
                                type="button"
                                disabled={Boolean(uploadingBookId)}
                                onClick={() => inlineFileInputRef.current?.click()}
                                className="min-h-[32px] px-3 py-1 rounded-lg bg-indigo-700 text-white hover:bg-indigo-800 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                              >
                                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {uploadingBookId === book.id
                                    ? 'Inspecting & Uploading...'
                                    : 'Option A: Choose Local PDF File'}
                                </span>
                              </button>
                            </div>
                          </div>

                          {localPdfInfo && (
                            <div className="text-[11px] text-indigo-800 bg-indigo-50 border border-indigo-100 rounded-lg px-2.5 py-1.5 font-medium">
                              Detected Local PDF: <span className="font-mono">{localPdfInfo.fileName}</span>{' '}
                              &middot; {localPdfInfo.pageCount} pages &middot; {localPdfInfo.fileSizeKb} KB
                            </div>
                          )}

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            <div className="md:col-span-2 space-y-1">
                              <div className="flex items-center justify-between">
                                <label className="text-[11px] font-semibold text-slate-700">
                                  Option B: Google Drive / Dropbox / Direct HTTPS PDF Link
                                </label>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const res = convertCloudShareUrl(attachPdfUrlDraft);
                                    if (res.directUrl) {
                                      setAttachPdfUrlDraft(res.directUrl);
                                      onNotify(
                                        res.wasConverted
                                          ? 'Converted cloud share link to direct download URL.'
                                          : 'Link is already a direct HTTPS URL.'
                                      );
                                    }
                                  }}
                                  className="text-[11px] font-semibold text-indigo-700 hover:underline"
                                >
                                  Convert Drive / Dropbox Link
                                </button>
                              </div>
                              <input
                                type="text"
                                value={attachPdfUrlDraft}
                                onChange={(e) => setAttachPdfUrlDraft(e.target.value)}
                                placeholder="https://drive.google.com/file/d/.../view or https://..."
                                className="w-full min-h-[34px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-900"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-semibold text-slate-700 block">
                                Private Storage Path (Optional)
                              </label>
                              <input
                                type="text"
                                value={attachStoragePathDraft}
                                onChange={(e) => setAttachStoragePathDraft(e.target.value)}
                                placeholder="private_pdfs/book-id/file.pdf"
                                className="w-full min-h-[34px] px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300 bg-white text-slate-900"
                              />
                            </div>
                          </div>

                          {attachError && (
                            <div className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                              {attachError}
                            </div>
                          )}

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setActiveAttachBookId(null)}
                              className="min-h-[32px] px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={savingAssetBookId === book.id}
                              onClick={() => handleSaveInlineAsset(book)}
                              className="min-h-[32px] px-3.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold disabled:opacity-60"
                            >
                              {savingAssetBookId === book.id
                                ? 'Saving...'
                                : 'Save Private PDF Asset'}
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <AdminPaginationBar pagination={pagedAssets} onPageChange={setPage} />

      {/* Download Activity Audit Logs */}
      <div className="space-y-2.5 pt-2 border-t border-slate-200">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Protected Download Issuance Logs ({filteredLogs.length})
          </h3>
          <p className="text-xs text-slate-500">
            Every short-lived signed URL minted for verified buyers is recorded in <code className="font-mono">download_logs</code>.
          </p>
        </div>

        {pagedLogs.items.length === 0 ? (
          <AdminEmptyState
            title="No download logs recorded yet"
            description="Signed PDF delivery requests issued by Cloud Functions will appear here with timestamps and expiration tracking."
          />
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Order ID</th>
                  <th className="py-2.5 px-3 font-semibold">Book</th>
                  <th className="py-2.5 px-3 font-semibold">User UID</th>
                  <th className="py-2.5 px-3 font-semibold">Issued</th>
                  <th className="py-2.5 px-4 font-semibold">Expires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedLogs.items.map((log) => (
                  <tr key={log.logId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                      {log.orderId}
                    </td>
                    <td className="py-2.5 px-3 text-slate-800">
                      {bookMap.get(log.bookId)?.title || log.bookId}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                      {log.userId}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-slate-600">
                      {formatShortDateTime(log.issuedAt)}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums text-slate-500">
                      {formatShortDateTime(log.expiresAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <AdminPaginationBar pagination={pagedLogs} onPageChange={setLogPage} />
      </div>
    </div>
  );
};
