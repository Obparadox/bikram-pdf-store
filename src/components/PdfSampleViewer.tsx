import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, Loader2 } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PdfSampleViewerProps {
  bookTitle: string;
  samplePdfUrl?: string;
  sampleThumbnailUrl?: string;
}

function extractGoogleDriveFileId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes('drive.google.com')) return null;
    const pathMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (pathMatch?.[1]) return pathMatch[1];
    const queryId = parsed.searchParams.get('id');
    if (queryId && /^[a-zA-Z0-9_-]+$/.test(queryId)) return queryId;
    return null;
  } catch {
    return null;
  }
}

function isLikelyImageUrl(url: string): boolean {
  return /\.(png|jpe?g|webp|gif|avif)(\?.*)?$/i.test(url.trim());
}

export const PdfSampleViewer: React.FC<PdfSampleViewerProps> = ({
  bookTitle,
  samplePdfUrl = '',
  sampleThumbnailUrl = '',
}) => {
  const cleanThumb = sampleThumbnailUrl.trim();
  const cleanPdf = samplePdfUrl.trim();
  const driveId = cleanPdf ? extractGoogleDriveFileId(cleanPdf) : null;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'canvas' | 'image' | 'iframe' | 'error'>('loading');
  const [numPages, setNumPages] = useState<number | null>(null);
  const [imageSrc, setImageSrc] = useState<string>('');
  const [iframeSrc, setIframeSrc] = useState<string>('');

  useEffect(() => {
    let cancelled = false;

    async function loadPreview() {
      setImageSrc('');
      setIframeSrc('');
      setNumPages(null);

      // Priority 1: Explicit sample thumbnail image URL (or image file passed in samplePdfUrl)
      if (cleanThumb) {
        setImageSrc(cleanThumb);
        setStatus('loading');
        return;
      }

      if (cleanPdf && isLikelyImageUrl(cleanPdf)) {
        setImageSrc(cleanPdf);
        setStatus('loading');
        return;
      }

      // Priority 2: Google Drive PDF link -> try Drive first-page thumbnail, fallback to preview iframe
      if (driveId) {
        setImageSrc(`https://drive.google.com/thumbnail?id=${driveId}&sz=w1000`);
        setIframeSrc(`https://drive.google.com/file/d/${driveId}/preview`);
        setStatus('loading');
        return;
      }

      // Priority 3: Fetch actual PDF and render Page 1 onto canvas via pdfjs-dist
      if (cleanPdf) {
        setStatus('loading');
        try {
          const response = await fetch(cleanPdf, { mode: 'cors' });
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const buffer = await response.arrayBuffer();
          if (cancelled) return;

          const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
          const pdfDoc = await loadingTask.promise;
          if (cancelled) return;

          setNumPages(pdfDoc.numPages);
          const page = await pdfDoc.getPage(1);
          if (cancelled) return;

          const baseViewport = page.getViewport({ scale: 1 });
          const targetWidth = 440;
          const scale = Math.min(2, Math.max(0.8, targetWidth / baseViewport.width));
          const viewport = page.getViewport({ scale });

          const canvas = canvasRef.current;
          if (!canvas) {
            throw new Error('Canvas unavailable');
          }
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('2D context unavailable');
          }

          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);

          await page.render({ canvasContext: ctx, canvas, viewport }).promise;
          if (!cancelled) {
            setStatus('canvas');
          }
        } catch {
          // CORS or non-fetchable remote PDF fallback: embed Page 1 via iframe
          if (!cancelled) {
            const hashUrl = cleanPdf.includes('#')
              ? cleanPdf
              : `${cleanPdf}#page=1&toolbar=0&navpanes=0`;
            setIframeSrc(hashUrl);
            setStatus('iframe');
          }
        }
        return;
      }

      setStatus('error');
    }

    loadPreview();
    return () => {
      cancelled = true;
    };
  }, [cleanThumb, cleanPdf, driveId]);

  const externalTarget = cleanPdf || cleanThumb;

  return (
    <div className="border border-slate-200 bg-slate-50 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <FileText className="w-4 h-4 text-indigo-700 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            PDF Sample Preview
            {numPages ? ` · Page 1 of ${numPages}` : ' · Page 1'}
          </span>
        </div>
        {externalTarget && (
          <a
            href={externalTarget}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 hover:underline inline-flex items-center gap-1"
          >
            <span>Open Full Sample</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        )}
      </div>

      {status === 'loading' && !imageSrc && (
        <div className="py-10 flex flex-col items-center justify-center gap-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-700" aria-hidden="true" />
          <span>Fetching Page 1 sample preview...</span>
        </div>
      )}

      {imageSrc && (status === 'loading' || status === 'image') && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden relative">
          {status === 'loading' && (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-700" aria-hidden="true" />
              <span>Loading sample thumbnail...</span>
            </div>
          )}
          <img
            src={imageSrc}
            alt={`First page sample of ${bookTitle}`}
            referrerPolicy="no-referrer"
            onLoad={() => setStatus('image')}
            onError={() => {
              if (iframeSrc) {
                setStatus('iframe');
              } else if (cleanPdf && cleanPdf !== imageSrc) {
                setIframeSrc(
                  cleanPdf.includes('#')
                    ? cleanPdf
                    : `${cleanPdf}#page=1&toolbar=0&navpanes=0`
                );
                setStatus('iframe');
              } else {
                setStatus('error');
              }
            }}
            className={`w-full max-h-80 object-contain mx-auto bg-slate-100 ${
              status === 'image' ? 'block' : 'hidden'
            }`}
          />
        </div>
      )}

      <div
        className={`bg-white border border-slate-200 rounded-lg overflow-hidden ${
          status === 'canvas' ? 'block' : 'hidden'
        }`}
      >
        <canvas
          ref={canvasRef}
          aria-label={`First page preview of ${bookTitle}`}
          className="w-full h-auto block mx-auto"
        />
      </div>

      {status === 'iframe' && iframeSrc && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <iframe
            src={iframeSrc}
            title={`PDF sample preview for ${bookTitle}`}
            className="w-full h-72 border-0"
            loading="lazy"
          />
        </div>
      )}

      {status === 'error' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 text-center space-y-2.5">
          <p className="text-xs text-slate-600">
            Could not render an inline thumbnail for this sample link.
          </p>
          {externalTarget && (
            <a
              href={externalTarget}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] transition-colors"
            >
              <span>Open Sample in New Tab</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </div>
  );
};
