import { padJpegToMinSize, setJpegDpi } from './smartTools';

export const initialView = { x: 0, y: 0, zoom: 1, turns: 0, fit: false, brightness: 100, contrast: 100 };
export type View = typeof initialView;
export const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n));

export function frame(w: number, h: number, iw: number, ih: number, view: View) {
  const [rw, rh] = view.turns % 2 ? [ih, iw] : [iw, ih];
  const scale = (view.fit ? Math.min : Math.max)(w / rw, h / rh) * view.zoom;
  const dx = clamp(view.x, Math.abs(rw * scale / w - 1) / 2);
  const dy = clamp(view.y, Math.abs(rh * scale / h - 1) / 2);
  return { scale, dx, dy };
}

// Use identical normalized offsets for the smaller preview and full resolution output.
export function paint(canvas: HTMLCanvasElement, image: HTMLImageElement, view: View) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');
  const { width: w, height: h } = canvas;
  const iw = image.naturalWidth, ih = image.naturalHeight;
  const { scale, dx, dy } = frame(w, h, iw, ih, view);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w * (0.5 + dx), h * (0.5 + dy));
  ctx.rotate(view.turns * Math.PI / 2);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, -iw * scale / 2, -ih * scale / 2, iw * scale, ih * scale);
  ctx.restore();
  if (view.brightness !== 100 || view.contrast !== 100) {
    const pixels = ctx.getImageData(0, 0, w, h);
    const data = pixels.data;
    const lut = Uint8ClampedArray.from({ length: 256 }, (_, v) =>
      (v * view.brightness / 100 - 128) * view.contrast / 100 + 128);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = lut[data[i]];
      data[i + 1] = lut[data[i + 1]];
      data[i + 2] = lut[data[i + 2]];
    }
    ctx.putImageData(pixels, 0, 0);
  }
}

export async function encodePhoto(canvas: HTMLCanvasElement, dpi: number, minKb: number, maxKb: number, pdf: boolean) {
  const make = async (q: number) => {
    const jpg = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', q));
    if (!jpg) throw new Error('JPEG conversion failed. Try smaller dimensions.');
    const bytes = setJpegDpi(new Uint8Array(await jpg.arrayBuffer()), dpi);
    if (!pdf) return new Blob([padJpegToMinSize(bytes, minKb * 1024) as BlobPart], { type: 'image/jpeg' });
    const { PDFDocument } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const pic = await doc.embedJpg(bytes);
    const width = canvas.width * 72 / dpi, height = canvas.height * 72 / dpi;
    doc.addPage([width, height]).drawImage(pic, { width, height, x: 0, y: 0 });
    return new Blob([await doc.save() as BlobPart], { type: 'application/pdf' });
  };
  const limit = maxKb * 1024;
  let low = 0.05, high = 0.98;
  let best = await make(high);
  if (best.size <= limit) return best;
  best = await make(low);
  if (best.size > limit) throw new Error('This size limit is too small. Increase Max KB or reduce the dimensions.');
  for (let i = 0; i < 7; i++) {
    const mid = (low + high) / 2;
    const candidate = await make(mid);
    if (candidate.size <= limit) { best = candidate; low = mid; }
    else high = mid;
  }
  return best;
}
