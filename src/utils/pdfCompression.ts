import { PDFDocument } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

const RENDER_PRESETS = [
  { dpi: 144, quality: 0.82 },
  { dpi: 108, quality: 0.70 },
  { dpi: 84, quality: 0.58 },
  { dpi: 60, quality: 0.46 },
  { dpi: 42, quality: 0.34 },
] as const;

interface CompressionResult {
  bytes: Uint8Array;
  mode: 'original' | 'optimized' | 'flattened';
}

function jpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not encode a PDF page.'));
    }, 'image/jpeg', quality);
  }).then(async (blob) => new Uint8Array(await blob.arrayBuffer()));
}

async function flattenPdf(
  pdf: Awaited<ReturnType<typeof pdfjs.getDocument>['promise']>,
  dpi: number,
  quality: number,
): Promise<Uint8Array> {
  const output = await PDFDocument.create();
  const canvas = document.createElement('canvas');
  try {
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await pdf.getPage(index);
      try {
        const size = page.getViewport({ scale: 1 });
        const scale = Math.min(dpi / 72, 1800 / Math.max(size.width, size.height));
        const viewport = page.getViewport({ scale });
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        await page.render({ canvas, viewport, background: '#ffffff' }).promise;
        const image = await output.embedJpg(await jpegBytes(canvas, quality));
        output.addPage([size.width, size.height]).drawImage(image, {
          x: 0,
          y: 0,
          width: size.width,
          height: size.height,
        });
      } finally {
        page.cleanup();
      }
    }
    return output.save();
  } finally {
    canvas.width = 1;
    canvas.height = 1;
  }
}

export async function compressPdfToLimit(
  file: File,
  maxBytes: number,
  onProgress: (message: string) => void,
): Promise<CompressionResult> {
  const original = new Uint8Array(await file.arrayBuffer());
  const source = await PDFDocument.load(original, { updateMetadata: false });
  if (source.getPageCount() === 0) throw new Error('This PDF has no pages.');

  let best: CompressionResult = { bytes: original, mode: 'original' };
  if (original.length <= maxBytes) return best;

  onProgress('Optimizing PDF…');
  const optimized = await source.save({ updateFieldAppearances: false });
  if (optimized.length < best.bytes.length) best = { bytes: optimized, mode: 'optimized' };
  if (best.bytes.length <= maxBytes) return best;

  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  const task = pdfjs.getDocument({ data: original.slice(), useSystemFonts: true });
  try {
    const pdf = await task.promise;
    for (const [index, { dpi, quality }] of RENDER_PRESETS.entries()) {
      onProgress(`Compressing pages · pass ${index + 1} of ${RENDER_PRESETS.length}`);
      const flattened = await flattenPdf(pdf, dpi, quality);
      if (flattened.length < best.bytes.length) best = { bytes: flattened, mode: 'flattened' };
      if (best.bytes.length <= maxBytes) return best;
    }
    return best;
  } finally {
    await task.destroy();
  }
}
