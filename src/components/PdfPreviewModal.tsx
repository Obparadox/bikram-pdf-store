import { drivePdfEmbedUrl, drivePdfViewUrl } from '../utils/driveBookFiles';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Lock,
  MessageCircle,
  RotateCcw,
  ShoppingBag,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { BookItem, PaymentSettings } from '../data/storeData';
import {
  resolveBookPreviewUrl,
  resolveEffectivePaymentOptions,
} from '../utils/storePurchaseControls';

interface PdfPreviewModalProps {
  book: BookItem | null;
  paymentSettings: PaymentSettings;
  /** Optional local preview source (e.g. admin studio preview before upload) */
  overridePreviewBytes?: Uint8Array | null;
  overridePreviewUrl?: string | null;
  isAdminPreview?: boolean;
  onClose: () => void;
  onBuyNow?: (book: BookItem) => void;
}

const MIN_ZOOM = 0.75;
const MAX_ZOOM = 2.0;
const ZOOM_STEP = 0.25;

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  book,
  paymentSettings,
  overridePreviewBytes = null,
  overridePreviewUrl = null,
  isAdminPreview = false,
  onClose,
  onBuyNow,
}) => {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [zoom, setZoom] = useState<number>(1.0);
  const [loadingDoc, setLoadingDoc] = useState<boolean>(false);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  const previewUrl = book ? overridePreviewUrl || resolveBookPreviewUrl(book) : '';
  const driveEmbed = overridePreviewBytes ? '' : drivePdfEmbedUrl(previewUrl);
  const hasSource = Boolean(overridePreviewBytes || previewUrl);

  // Load ONLY the standalone preview PDF (never the full private paid PDF)
  useEffect(() => {
    if (!book || !hasSource || driveEmbed) {
      setPdfDoc(null);
      setNumPages(0);
      setCurrentPage(1);
      setErrorMessage('');
      return;
    }

    let cancelled = false;
    let activeTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const loadPreview = async () => {
      setLoadingDoc(true);
      setErrorMessage('');
      setCurrentPage(1);
      setZoom(1.0);
      try {
        // Drive embeds do not need the local renderer.
        const renderer = await import('pdfjs-dist');
        if (cancelled) return;
        renderer.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
        const loadingTask = overridePreviewBytes
          ? renderer.getDocument({ data: overridePreviewBytes.slice() })
          : renderer.getDocument({ url: previewUrl, withCredentials: false });
        activeTask = loadingTask;
        const docProxy = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy().catch(() => {});
          return;
        }
        setPdfDoc(docProxy);
        setNumPages(docProxy.numPages);
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Could not load the preview PDF. Please try again.';
          setErrorMessage(
            msg.includes('Failed to fetch') || msg.includes('CORS')
              ? 'Preview PDF could not be fetched directly by the browser viewer. Check Firebase Storage CORS/public rules.'
              : msg
          );
          setPdfDoc(null);
          setNumPages(0);
        }
      } finally {
        if (!cancelled) {
          setLoadingDoc(false);
        }
      }
    };

    void loadPreview();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // Ignore cancel error
        }
        renderTaskRef.current = null;
      }
      if (activeTask) {
        activeTask.destroy().catch(() => {});
      }
    };
  }, [book?.id, previewUrl, overridePreviewBytes, hasSource, driveEmbed]);

  // Render active page to canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || currentPage < 1 || currentPage > numPages) {
      return;
    }

    let cancelled = false;

    const renderPage = async () => {
      setRenderingPage(true);
      try {
        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // Ignore cancel error
          }
          renderTaskRef.current = null;
        }

        const page = await pdfDoc.getPage(currentPage);
        if (cancelled || !canvasRef.current) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const containerMaxWidth =
          typeof window !== 'undefined' ? Math.min(760, window.innerWidth - 48) : 720;
        const fitScale = Math.max(0.5, containerMaxWidth / Math.max(1, baseViewport.width));
        const outputScale = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
        const viewport = page.getViewport({ scale: fitScale * zoom });

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        ctx.setTransform(outputScale, 0, 0, outputScale, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, viewport.width, viewport.height);

        const task = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        renderTaskRef.current = task;
        await task.promise;
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (!cancelled && !msg.includes('Rendering cancelled')) {
          setErrorMessage('Could not render this preview page.');
        }
      } finally {
        if (!cancelled) {
          setRenderingPage(false);
        }
      }
    };

    void renderPage();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, numPages, zoom, loadingDoc]);

  const handlePrev = useCallback(() => {
    setCurrentPage((p) => Math.max(1, p - 1));
  }, []);

  const handleNext = useCallback(() => {
    setCurrentPage((p) => Math.min(Math.max(1, numPages), p + 1));
  }, [numPages]);

  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book, onClose, handlePrev, handleNext]);

  if (!book) return null;

  const effectiveOptions = resolveEffectivePaymentOptions(book, paymentSettings);
  const count = driveEmbed ? book.previewPageCount : numPages;
  const totalBookPages = book.totalPages || book.pages;
  const isLastPreviewPage = numPages > 0 && currentPage >= numPages;
  const whatsappUrl = effectiveOptions.whatsappBookingEnabled
    ? effectiveOptions.whatsappUrl
    : '';

  return (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Free Preview of ${book.title}`}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top Banner & Close */}
        <div className="px-4 py-3 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-extrabold uppercase tracking-wider bg-indigo-600 text-white">
                <Eye className="w-3 h-3" />
                Free preview {count ? ' · ' + count + (count === 1 ? ' page' : ' pages') : ''}
              </span>
              {totalBookPages > 0 && (
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Full edition: {totalBookPages} pages
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate mt-1">
              {book.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {driveEmbed ? (
          <div className="flex min-h-0 flex-col">
            <iframe key={driveEmbed} src={driveEmbed} title={book.title + ' sample'}
              referrerPolicy="no-referrer" className="w-full h-[66dvh] min-h-0 bg-slate-800" />
            <a href={drivePdfViewUrl(previewUrl)} target="_blank" rel="noopener noreferrer"
              className="py-2 text-center text-sm underline text-indigo-700 dark:text-indigo-300">
              Open sample in a new tab
            </a>
          </div>
        ) : <>
        {/* Controls Bar: Page Nav + Zoom */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentPage <= 1 || loadingDoc}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>
            <span className="px-2.5 py-1 font-bold text-slate-800 dark:text-slate-200 tabular-nums">
              {numPages > 0 ? `Page ${currentPage} of ${numPages}` : 'Loading...'}
            </span>
            <button
              type="button"
              onClick={handleNext}
              disabled={currentPage >= numPages || loadingDoc}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, Number((z - ZOOM_STEP).toFixed(2))))}
              disabled={zoom <= MIN_ZOOM || loadingDoc}
              title="Zoom Out"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-1.5 font-bold text-slate-700 dark:text-slate-300 tabular-nums min-w-[44px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, Number((z + ZOOM_STEP).toFixed(2))))}
              disabled={zoom >= MAX_ZOOM || loadingDoc}
              title="Zoom In"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1.0)}
              disabled={zoom === 1.0 || loadingDoc}
              title="Reset Zoom"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Canvas Viewport (Context Menu Deterrent Enabled) */}
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="flex-1 overflow-auto bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 flex flex-col items-center select-none"
        >
          {loadingDoc ? (
            <div className="my-auto py-16 flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
              <p className="text-sm font-semibold">Loading sample…</p>
            </div>
          ) : errorMessage ? (
            <div className="my-auto max-w-md text-center bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 rounded-xl p-6">
              <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Preview could not be rendered inline
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">{errorMessage}</p>
            </div>
          ) : !hasSource ? (
            <div className="my-auto max-w-md text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <Lock className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Preview PDF not available yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                A sample has not been attached to this edition yet.
              </p>
            </div>
          ) : (
            <>
              <div className="relative bg-white shadow-lg rounded-lg overflow-hidden border border-slate-200">
                {renderingPage && (
                  <div className="absolute inset-0 bg-white/60 flex items-center justify-center z-10">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                  </div>
                )}
                <canvas ref={canvasRef} className="block max-w-full" />
              </div>

              {/* End-of-Preview Conversion Panel */}
              {!isAdminPreview && isLastPreviewPage && (
                <div className="mt-6 w-full max-w-2xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800/70 rounded-xl p-5 shadow-md text-center">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold mb-2">
                    <Lock className="w-3.5 h-3.5" />
                    End of preview ({numPages} of {totalBookPages} pages shown)
                  </div>
                  <h4 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    Enjoying this book? Purchase the complete PDF to access all pages.
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Unlock all {totalBookPages} pages for{' '}
                    <span className="font-extrabold text-slate-900 dark:text-white">₹{book.price}</span>
                    {book.mrp > book.price && (
                      <span className="line-through text-slate-400 ml-1.5">₹{book.mrp}</span>
                    )}
                    .
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                    {effectiveOptions.buyNowEnabled && onBuyNow && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onBuyNow(book);
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        Buy Now — ₹{book.price}
                      </button>
                    )}

                    {effectiveOptions.whatsappBookingEnabled && whatsappUrl && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Book on WhatsApp
                      </a>
                    )}

                    {effectiveOptions.unavailable && (
                      <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3 py-2 rounded-lg">
                        {effectiveOptions.unavailableMessage}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        </>}
        {/* Compact Persistent Footer Bar */}
        {!isAdminPreview && !effectiveOptions.isFreePdf && (
          <div className="px-4 py-3 sm:px-5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Complete {totalBookPages}-page PDF:{' '}
              <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                ₹{book.price}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {effectiveOptions.buyNowEnabled && onBuyNow && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onBuyNow(book);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Buy Full PDF (₹{book.price})
                </button>
              )}
              {effectiveOptions.whatsappBookingEnabled && whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp Booking
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
