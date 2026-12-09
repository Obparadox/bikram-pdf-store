import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

export interface RenderedPdfThumbnail {
  file: File;
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg';
  extension: 'webp' | 'jpg';
  width: number;
  height: number;
  byteLength: number;
}

export interface PdfThumbnailRenderOptions {
  targetWidth?: number;
  targetHeight?: number;
  quality?: number;
  fileNamePrefix?: string;
}

export const THUMBNAIL_DEFAULT_WIDTH = 600;
export const THUMBNAIL_DEFAULT_HEIGHT = 800; // Clean 3:4 portrait bookstore ratio
export const MAX_CUSTOM_COVER_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateCustomCoverImageFile(
  file: Pick<File, 'name' | 'type' | 'size'>
): { valid: boolean; error?: string } {
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  const allowedMimes = ['image/png', 'image/jpeg', 'image/webp'];
  const allowedExt =
    name.endsWith('.png') ||
    name.endsWith('.jpg') ||
    name.endsWith('.jpeg') ||
    name.endsWith('.webp');

  const validType =
    allowedMimes.includes(mime) ||
    (allowedExt && (mime === '' || mime === 'application/octet-stream'));

  if (!validType) {
    return {
      valid: false,
      error: 'Custom cover must be a PNG, JPEG, or WebP image.',
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: 'Selected cover image file is empty.',
    };
  }
  if (file.size > MAX_CUSTOM_COVER_BYTES) {
    return {
      valid: false,
      error: 'Custom cover image must be 5 MB or smaller.',
    };
  }
  return { valid: true };
}

/**
 * Pure geometry helper: fits any PDF page dimensions inside a target 3:4 portrait canvas
 * while preserving original aspect ratio with zero cropping of text or diagrams.
 */
export function computeProportionPreservingRect(params: {
  sourceWidth: number;
  sourceHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  paddingPx?: number;
}): { x: number; y: number; drawWidth: number; drawHeight: number; scale: number } {
  const padding = Math.max(0, params.paddingPx ?? 18);
  const safeSrcW = Math.max(1, params.sourceWidth);
  const safeSrcH = Math.max(1, params.sourceHeight);
  const availW = Math.max(1, params.canvasWidth - padding * 2);
  const availH = Math.max(1, params.canvasHeight - padding * 2);

  const scale = Math.min(availW / safeSrcW, availH / safeSrcH);
  const drawWidth = Math.round(safeSrcW * scale);
  const drawHeight = Math.round(safeSrcH * scale);
  const x = Math.round((params.canvasWidth - drawWidth) / 2);
  const y = Math.round((params.canvasHeight - drawHeight) / 2);

  return { x, y, drawWidth, drawHeight, scale };
}

function encodeCanvasToOptimizedBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<{ blob: Blob; mimeType: 'image/webp' | 'image/jpeg'; extension: 'webp' | 'jpg' }> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.size > 0 && webpBlob.type === 'image/webp') {
          resolve({ blob: webpBlob, mimeType: 'image/webp', extension: 'webp' });
          return;
        }
        canvas.toBlob(
          (jpegBlob) => {
            if (!jpegBlob || jpegBlob.size === 0) {
              reject(new Error('Failed to encode first-page PDF thumbnail image.'));
              return;
            }
            resolve({ blob: jpegBlob, mimeType: 'image/jpeg', extension: 'jpg' });
          },
          'image/jpeg',
          Math.min(0.95, Math.max(0.65, quality))
        );
      },
      'image/webp',
      Math.min(0.92, Math.max(0.65, quality))
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read rendered thumbnail preview.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Extracts Page 1 from a validated PDF byte array and renders an optimized 3:4 portrait thumbnail
 * (WebP with JPEG fallback) preserving page proportions so no text or diagrams are cropped.
 */
export async function renderPdfFirstPageToThumbnail(
  pdfBytes: Uint8Array,
  options: PdfThumbnailRenderOptions = {}
): Promise<RenderedPdfThumbnail> {
  if (typeof document === 'undefined') {
    throw new Error('Browser canvas environment is required to render PDF thumbnails.');
  }
  if (!pdfBytes || pdfBytes.byteLength < 5) {
    throw new Error('Valid PDF bytes are required to extract Page 1 thumbnail.');
  }

  const targetWidth = options.targetWidth ?? THUMBNAIL_DEFAULT_WIDTH;
  const targetHeight = options.targetHeight ?? THUMBNAIL_DEFAULT_HEIGHT;
  const quality = options.quality ?? 0.86;

  // Always pass a clean copy because pdf.js may transfer the underlying buffer to its worker
  const copy = new Uint8Array(pdfBytes.byteLength);
  copy.set(pdfBytes);

  const loadingTask = pdfjsLib.getDocument({
    data: copy,
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  try {
    if (pdfDoc.numPages < 1) {
      throw new Error('PDF contains zero readable pages.');
    }

    const page = await pdfDoc.getPage(1);
    const baseViewport = page.getViewport({ scale: 1 });
    const rect = computeProportionPreservingRect({
      sourceWidth: baseViewport.width,
      sourceHeight: baseViewport.height,
      canvasWidth: targetWidth,
      canvasHeight: targetHeight,
      paddingPx: 14,
    });

    // Render Page 1 at 2x target scale for sharp text clarity, then draw smoothly onto 3:4 card canvas
    const renderScale = Math.max(1, rect.scale * 2);
    const renderViewport = page.getViewport({ scale: renderScale });

    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = Math.max(1, Math.round(renderViewport.width));
    pageCanvas.height = Math.max(1, Math.round(renderViewport.height));
    const pageCtx = pageCanvas.getContext('2d');
    if (!pageCtx) {
      throw new Error('Canvas 2D context unavailable for PDF Page 1 rendering.');
    }

    pageCtx.fillStyle = '#ffffff';
    pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

    await page.render({
      canvasContext: pageCtx,
      viewport: renderViewport,
      canvas: pageCanvas,
    }).promise;

    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = targetWidth;
    finalCanvas.height = targetHeight;
    const finalCtx = finalCanvas.getContext('2d');
    if (!finalCtx) {
      throw new Error('Canvas 2D context unavailable for final thumbnail composition.');
    }

    // Clean warm paper backdrop so non-3:4 pages (e.g. A4, Landscape) never crop text or look broken
    finalCtx.fillStyle = '#f8fafc';
    finalCtx.fillRect(0, 0, targetWidth, targetHeight);

    finalCtx.save();
    finalCtx.shadowColor = 'rgba(15, 23, 42, 0.14)';
    finalCtx.shadowBlur = 16;
    finalCtx.shadowOffsetY = 4;
    finalCtx.fillStyle = '#ffffff';
    finalCtx.fillRect(rect.x, rect.y, rect.drawWidth, rect.drawHeight);
    finalCtx.restore();

    finalCtx.imageSmoothingEnabled = true;
    finalCtx.imageSmoothingQuality = 'high';
    finalCtx.drawImage(pageCanvas, rect.x, rect.y, rect.drawWidth, rect.drawHeight);

    finalCtx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
    finalCtx.lineWidth = 1;
    finalCtx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.drawWidth - 1, rect.drawHeight - 1);

    const { blob, mimeType, extension } = await encodeCanvasToOptimizedBlob(finalCanvas, quality);
    const dataUrl = await blobToDataUrl(blob);
    const safePrefix = (options.fileNamePrefix || 'first-page')
      .replace(/[^a-zA-Z0-9_\-]/g, '-')
      .slice(0, 48);
    const file = new File([blob], `${safePrefix}.${extension}`, { type: mimeType });

    return {
      file,
      dataUrl,
      mimeType,
      extension,
      width: targetWidth,
      height: targetHeight,
      byteLength: blob.size,
    };
  } finally {
    const docWithLifecycle = pdfDoc as unknown as {
      destroy?: () => Promise<void>;
      cleanup?: () => Promise<void>;
    };
    if (typeof docWithLifecycle.destroy === 'function') {
      await docWithLifecycle.destroy().catch(() => {});
    } else if (typeof docWithLifecycle.cleanup === 'function') {
      await docWithLifecycle.cleanup().catch(() => {});
    }
  }
}
