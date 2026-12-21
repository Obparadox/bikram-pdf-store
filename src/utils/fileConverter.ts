import { parsePageRanges } from './smartTools';

const types = { JPG: 'image/jpeg', PNG: 'image/png', WebP: 'image/webp' };
type Raster = keyof typeof types;
export type Format = Raster | 'PDF';
export type Output = { name: string; blob: Blob };

async function encode(canvas: HTMLCanvasElement, format: Raster) {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, types[format], .92));
  if (!blob || blob.type !== types[format]) throw Error('Try another format or a smaller file.');
  return blob;
}

export async function convertFiles(files: File[], pdfInput: boolean, format: Format, pages: string,
  progress: (step: string) => void, signal: AbortSignal) {
  const canvas = document.createElement('canvas');
  const results: Output[] = [];
  let size = 0;
  async function save(name: string, type: Raster) {
    const blob = await encode(canvas, type);
    size += blob.size;
    if (size > 100 * 1024 ** 2) throw Error('Convert fewer files or pages at once.');
    results.push({ name: name + '.' + type.toLowerCase(), blob });
  }
  const stem = (file: File) => file.name.replace(/\.[^.]+$/, '') || 'converted';
  if (!files.length || files.length > 20 || files.reduce((n,f)=>n+f.size,0) > 100 * 1024 ** 2)
    throw Error('Choose up to 20 files and 100 MB total.');
  try {
    if (pdfInput) {
      if (format === 'PDF') throw Error('Choose an image format.');
      const pdfjs = await import('pdfjs-dist');
      pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
      const task = pdfjs.getDocument({data: await files[0].arrayBuffer(), useSystemFonts: true});
      try {
        const pdf = await task.promise;
        const indexes = [...new Set(parsePageRanges(pages, pdf.numPages))];
        if (indexes.length > 20) throw Error('Convert fewer files or pages at once.');
        for (const index of indexes) {
          signal.throwIfAborted();
          progress((results.length + 1) + ' / ' + indexes.length);
          const page = await pdf.getPage(index + 1);
          try {
            const base = page.getViewport({scale: 1});
            const viewport = page.getViewport({scale: Math.min(2, 3200 / Math.max(base.width,base.height))});
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            await page.render({canvas, viewport, background:'#fff'}).promise;
            await save(stem(files[0]) + '-p' + (index + 1), format);
          } finally { page.cleanup(); }
        }
      } finally { await task.destroy(); }
    } else {
      const pdf = format === 'PDF' ? await (await import('pdf-lib')).PDFDocument.create() : null;
      for (const [i,file] of files.entries()) {
        signal.throwIfAborted();
        progress((i+1) + ' / ' + files.length);
        if (!Object.values(types).includes(file.type)) throw Error('Choose JPG, PNG or WebP images.');
        const img = await createImageBitmap(file);
        try {
          if (img.width * img.height > 24000000 || Math.max(img.width,img.height)>16384)
            throw Error('Try another format or a smaller file.');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d')!;
          if (format === 'JPG' || format === 'PDF') {
            ctx.fillStyle = '#fff';
            ctx.fillRect(0,0,img.width,img.height);
          }
          ctx.drawImage(img,0,0);
          if (format === 'PDF' && pdf) {
            const jpg = await encode(canvas,'JPG');
            size += jpg.size;
            if (size > 100 * 1024 ** 2) throw Error('Convert fewer files or pages at once.');
            const embedded = await pdf.embedJpg(await jpg.arrayBuffer());
            const width = img.width / 2, height = img.height / 2;
            pdf.addPage([width,height]).drawImage(embedded,{width,height});
          } else if (format !== 'PDF') {
            await save(stem(file) + (files.length > 1 ? '-' + (i+1) : '-converted'), format);
          }
        } finally { img.close(); }
      }
      if (pdf) results.push({name: stem(files[0]) + '.pdf', blob: new Blob([await pdf.save() as BlobPart],{type:'application/pdf'})});
    }
    return results;
  } finally { canvas.width = canvas.height = 0; }
}
