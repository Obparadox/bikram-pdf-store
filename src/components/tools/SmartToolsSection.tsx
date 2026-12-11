import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  CheckCircle2,
  Download,
  FileText,
  ImageDown,
  ListChecks,
  Loader2,
  Printer,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react';
import {
  AgeCategory,
  CATEGORY_LABELS,
  COMMON_CHECKLIST_ITEMS,
  EXAM_AGE_RULES,
  EXAM_CHECKLISTS,
  IMAGE_PRESETS,
  checkAgeEligibility,
  formatBytes,
  parseIsoDate,
  parsePageRanges,
  toIsoDate,
  describeLimits,
  padJpegToMinSize,
  presetGroups,
  setJpegDpi,
} from '../../utils/smartTools';

type ToolTab = 'image' | 'pdf' | 'age' | 'checklist';

const TABS: { id: ToolTab; label: string; icon: React.ReactNode }[] = [
  { id: 'image', label: 'Photo & Signature', icon: <ImageDown className="w-4 h-4" aria-hidden="true" /> },
  { id: 'pdf', label: 'PDF Tools', icon: <FileText className="w-4 h-4" aria-hidden="true" /> },
  { id: 'age', label: 'Age Calculator', icon: <Calculator className="w-4 h-4" aria-hidden="true" /> },
  { id: 'checklist', label: 'Document Checklist', icon: <ListChecks className="w-4 h-4" aria-hidden="true" /> },
];

const inputClass =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 px-3 py-2 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-500';
const labelClass = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';
const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold bg-[#1e1b4b] dark:bg-indigo-600 text-white hover:bg-[#312e81] dark:hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors';
const secondaryBtn =
  'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors';

const IMAGE_SIZE_SUGGESTIONS = [20, 50, 100, 200];
const PDF_SIZE_SUGGESTIONS = [100, 200, 500, 1024, 2048];

function SizeSuggestions({ sizes, selected, onSelect, disabled }: {
  sizes: number[];
  selected: number;
  onSelect: (size: number) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Suggested maximum file sizes" role="group">
      <span className={`${labelClass} mb-0`}>Suggested limits</span>
      {sizes.map((size) => (
        <button
          key={size}
          type="button"
          aria-pressed={size === selected}
          disabled={disabled}
          onClick={() => onSelect(size)}
          className={`rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
            size === selected
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-200'
          }`}
        >
          {size < 1024 ? `${size} KB` : `${size / 1024} MB`}
        </button>
      ))}
    </div>
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This file could not be read as an image.'));
    };
    img.src = url;
  });
}

/** Re-draws any image as a JPEG blob (used for image to PDF). */
async function fileToJpegBytes(file: File): Promise<Uint8Array> {
  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser cannot process images.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  const blob = await canvasToBlob(canvas, 0.9);
  if (!blob) throw new Error('Image conversion failed.');
  return new Uint8Array(await blob.arrayBuffer());
}

/* ------------------------------ Photo tool ------------------------------ */

const ImageResizerTool: React.FC = () => {
  const [presetId, setPresetId] = useState('photo');
  const preset = IMAGE_PRESETS.find((p) => p.id === presetId) ?? IMAGE_PRESETS[0];
  const [width, setWidth] = useState(preset.width);
  const [height, setHeight] = useState(preset.height);
  const [maxKb, setMaxKb] = useState(preset.maxKb);
  const [minKb, setMinKb] = useState(preset.minKb ?? 0);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState('');

  useEffect(() => {
    return () => {
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [resultUrl]);

  const clearResult = () => {
    setResultBlob(null);
    setResultUrl('');
    setError('');
  };

  const updateMaximum = (value: number) => {
    setMaxKb(value);
    clearResult();
  };

  const choosePreset = (id: string) => {
    clearResult();
    const next = IMAGE_PRESETS.find((p) => p.id === id);
    setPresetId(id);
    if (next) {
      setWidth(next.width);
      setHeight(next.height);
      setMaxKb(next.maxKb);
      setMinKb(next.minKb ?? 0);
    }
  };

  const handleResize = async () => {
    clearResult();
    if (!file) {
      setError('Please choose a photo or signature image first.');
      return;
    }
    if (![width, height].every((value) => Number.isInteger(value) && value >= 20 && value <= 4000)) {
      setError('Width and height must be between 20 and 4000 pixels.');
      return;
    }
    if (!Number.isInteger(maxKb) || maxKb < 5 || maxKb > 5000) {
      setError('Maximum size must be between 5 KB and 5000 KB.');
      return;
    }
    if (!Number.isInteger(minKb) || minKb < 0 || minKb >= maxKb) {
      setError('Minimum size must be 0 or more, and smaller than the maximum.');
      return;
    }

    setBusy(true);
    try {
      const img = await loadImage(file);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Your browser cannot process images.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      // "Cover" fit: fills the box and crops the extra edges, so the picture is not stretched.
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);

      const limit = maxKb * 1024;
      let low = 0.05;
      let high = 0.95;
      let best: Blob | null = null;
      const top = await canvasToBlob(canvas, high);
      if (top && top.size <= limit) {
        best = top;
      } else {
        for (let i = 0; i < 9; i += 1) {
          const mid = (low + high) / 2;
          const blob = await canvasToBlob(canvas, mid);
          if (!blob) break;
          if (blob.size <= limit) {
            best = blob;
            low = mid;
          } else {
            high = mid;
          }
        }
      }

      if (!best) {
        const lowest = await canvasToBlob(canvas, 0.05);
        if (lowest && lowest.size <= limit) best = lowest;
      }
      if (!best) {
        setError(
          `Could not reach ${maxKb} KB at ${width}×${height}. Try a larger KB limit or a smaller pixel size.`
        );
        return;
      }
      // Forms that check DPI or a minimum size: write the DPI and pad small files with invisible comment bytes.
      let bytes: Uint8Array = new Uint8Array(await best.arrayBuffer());
      if (preset.dpi && presetId !== 'custom') bytes = setJpegDpi(bytes, preset.dpi);
      if (minKb > 0) bytes = padJpegToMinSize(bytes, minKb * 1024 + 256);
      if (bytes.length > limit) {
        setError(`The file is ${formatBytes(bytes.length)}, above ${maxKb} KB. Try a larger KB limit.`);
        return;
      }
      const finalBlob = new Blob([bytes as BlobPart], { type: 'image/jpeg' });
      setResultBlob(finalBlob);
      setResultUrl(URL.createObjectURL(finalBlob));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="space-y-3">
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Resize your photo or signature to the size your exam form asks for. Your file stays on your
          device and is never uploaded.
        </p>
        <div>
          <label htmlFor="imgPreset" className={labelClass}>Type</label>
          <select id="imgPreset" className={inputClass} value={presetId} disabled={busy} onChange={(e) => choosePreset(e.target.value)}>
            {presetGroups().map((g) => (
              <optgroup key={g.group} label={g.group}>
                {g.items.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        {presetId !== 'custom' && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 text-xs text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-emerald-800 dark:text-emerald-300">Official limits for this document</p>
            <p className="mt-1">{describeLimits(preset)}, JPG</p>
            {preset.note && <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">{preset.note}</p>}
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label htmlFor="imgW" className={labelClass}>Width (px)</label>
            <input id="imgW" type="number" className={inputClass} value={width} disabled={busy} onChange={(e) => {
              setWidth(Number(e.target.value));
              clearResult();
            }} />
          </div>
          <div>
            <label htmlFor="imgH" className={labelClass}>Height (px)</label>
            <input id="imgH" type="number" className={inputClass} value={height} disabled={busy} onChange={(e) => {
              setHeight(Number(e.target.value));
              clearResult();
            }} />
          </div>
          <div>
            <label htmlFor="imgMinKb" className={labelClass}>Min size (KB)</label>
            <input id="imgMinKb" type="number" className={inputClass} value={minKb} disabled={busy} onChange={(e) => {
              setMinKb(Number(e.target.value));
              clearResult();
            }} />
          </div>
          <div>
            <label htmlFor="imgKb" className={labelClass}>Max size (KB)</label>
            <input id="imgKb" type="number" className={inputClass} value={maxKb} disabled={busy} onChange={(e) => updateMaximum(Number(e.target.value))} />
          </div>
        </div>
        <SizeSuggestions sizes={IMAGE_SIZE_SUGGESTIONS} selected={maxKb} onSelect={updateMaximum} disabled={busy} />
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Check your form for its exact file-size limit and pixel dimensions.
        </p>
        <div>
          <label htmlFor="imgFile" className={labelClass}>Choose image</label>
          <input
            id="imgFile"
            type="file"
            disabled={busy}
            accept="image/*"
            className="block w-full text-xs text-slate-700 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 dark:file:bg-slate-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-indigo-800 dark:file:text-indigo-200"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              clearResult();
            }}
          />
          {file && <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Original size {formatBytes(file.size)}</p>}
        </div>
        <button type="button" className={primaryBtn} onClick={handleResize} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ImageDown className="w-4 h-4" aria-hidden="true" />}
          <span>{busy ? 'Working...' : 'Resize image'}</span>
        </button>
        {error && (
          <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">{error}</p>
        )}
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 flex flex-col items-center justify-center gap-3 min-h-[180px] bg-slate-50/60 dark:bg-slate-800/40">
        {resultUrl && resultBlob ? (
          <>
            <img src={resultUrl} alt="Resized result" className="max-h-48 rounded-md border border-slate-200 dark:border-slate-700" />
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {width}×{height} px · <strong>{formatBytes(resultBlob.size)}</strong> · JPG
            </p>
            <ul className="text-[11px] space-y-0.5 text-slate-700 dark:text-slate-300" aria-label="Limit checks">
              <li>{resultBlob.size <= maxKb * 1024 ? '✅' : '❌'} At most {maxKb} KB</li>
              {minKb > 0 && <li>{resultBlob.size >= minKb * 1024 ? '✅' : '❌'} At least {minKb} KB</li>}
              <li>✅ Exactly {width}×{height} px</li>
              {preset.dpi && presetId !== 'custom' && <li>✅ {preset.dpi} DPI written in the file</li>}
            </ul>
            <button type="button" className={primaryBtn} onClick={() => downloadBlob(resultBlob, `resized-${presetId}.jpg`)}>
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download JPG</span>
            </button>
          </>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center">Your resized image will appear here.</p>
        )}
      </div>
    </div>
    <OfficialLimitsGuide
      onUse={(id) => {
        choosePreset(id);
        document.getElementById('imgPreset')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }}
    />
    </>
  );
};

/** Quick table of all official limits. "Use" loads the preset into the tool above. */
const OfficialLimitsGuide: React.FC<{ onUse: (id: string) => void }> = ({ onUse }) => (
  <div className="mt-6 border-t border-slate-200 dark:border-slate-800 pt-4">
    <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">Official document limits (quick guide)</h4>
    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
      Collected from exam notices and trusted summaries. Notices change every year, so confirm on your own form before you upload.
    </p>
    <div className="mt-3 space-y-4">
      {presetGroups().filter((g) => g.group !== 'General').map((g) => (
        <div key={g.group}>
          <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-300">{g.group}</p>
          <div className="mt-1 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">{g.group} document limits</caption>
              <thead>
                <tr className="text-slate-500 dark:text-slate-400">
                  <th className="py-1 pr-3 font-semibold">Document</th>
                  <th className="py-1 pr-3 font-semibold">Pixels</th>
                  <th className="py-1 pr-3 font-semibold">File size</th>
                  <th className="py-1 font-semibold"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {g.items.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                    <td className="py-1.5 pr-3">{p.label}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{p.width}×{p.height}{p.cm ? ` (${p.cm})` : ''}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{p.minKb ? `${p.minKb}-${p.maxKb} KB` : `up to ${p.maxKb} KB`}</td>
                    <td className="py-1.5 text-right">
                      <button type="button" className="text-indigo-700 dark:text-indigo-300 font-semibold underline" onClick={() => onUse(p.id)}>
                        Use
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  </div>
);

/* ------------------------------- PDF tool ------------------------------- */

type PdfMode = 'merge' | 'extract' | 'images' | 'compress';

const PdfTool: React.FC = () => {
  const [mode, setMode] = useState<PdfMode>('merge');
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState('');
  const [pdfMaxKb, setPdfMaxKb] = useState(500);
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const accept = mode === 'images' ? 'image/*' : 'application/pdf';
  const singleFile = mode === 'extract' || mode === 'compress';

  const changeMode = (next: PdfMode) => {
    setMode(next);
    setFiles([]);
    setError('');
    setDone('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const picked = Array.from(list);
    setFiles((prev) => (singleFile ? picked.slice(0, 1) : [...prev, ...picked]));
    setError('');
    setDone('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const move = (index: number, dir: -1 | 1) => {
    setFiles((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const run = async () => {
    setError('');
    setDone('');
    if (files.length === 0) {
      setError('Please choose at least one file.');
      return;
    }
    if (mode === 'merge' && files.length < 2) {
      setError('Choose two or more PDFs to merge.');
      return;
    }
    if (mode === 'compress' && (!Number.isInteger(pdfMaxKb) || pdfMaxKb < 5 || pdfMaxKb > 50000)) {
      setError('Enter a maximum size between 5 KB and 50,000 KB.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'compress') {
        const { compressPdfToLimit } = await import('../../utils/pdfCompression');
        const limit = pdfMaxKb * 1024;
        const input = files[0];
        const result = await compressPdfToLimit(input, limit, setProgress);
        if (result.mode === 'original' && result.bytes.length > limit) {
          setError(`Could not reach ${pdfMaxKb} KB. Try a larger limit or extract the pages you need.`);
          return;
        }
        const name = result.mode === 'original' ? input.name : `${input.name.replace(/\.pdf$/i, '')}-compressed.pdf`;
        downloadBlob(new Blob([result.bytes as BlobPart], { type: 'application/pdf' }), name);
        const sizes = `${formatBytes(input.size)} → ${formatBytes(result.bytes.length)}`;
        const detail = result.mode === 'flattened' ? ' Pages were converted to images.' : '';
        if (result.bytes.length > limit) {
          setError(`Downloaded ${sizes}. It still exceeds the ${pdfMaxKb} KB target.${detail}`);
        } else if (result.mode === 'original') {
          setDone(`Already within the limit at ${formatBytes(input.size)}. The original was downloaded.`);
        } else {
          setDone(`Compressed ${sizes}. Your download has started.${detail}`);
        }
        return;
      }

      const { PDFDocument } = await import('pdf-lib');
      if (mode === 'merge') {
        const out = await PDFDocument.create();
        for (const f of files) {
          const src = await PDFDocument.load(await f.arrayBuffer());
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((p) => out.addPage(p));
        }
        const bytes = await out.save();
        downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), 'merged.pdf');
        setDone(`Merged ${files.length} PDFs. Your download has started.`);
      } else if (mode === 'extract') {
        const src = await PDFDocument.load(await files[0].arrayBuffer());
        const indexes = parsePageRanges(pages, src.getPageCount());
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, indexes);
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), 'extracted-pages.pdf');
        setDone(`Created a PDF with ${indexes.length} page(s). Your download has started.`);
      } else {
        const out = await PDFDocument.create();
        for (const f of files) {
          const image = await out.embedJpg(await fileToJpegBytes(f));
          const page = out.addPage([image.width, image.height]);
          page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
        }
        const bytes = await out.save();
        downloadBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), 'images.pdf');
        setDone(`Created a PDF from ${files.length} image(s). Your download has started.`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(
        message && !/encrypt|parse|Failed to load/i.test(message)
          ? message
          : 'This PDF could not be read. It may be password protected or damaged.'
      );
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const modes: { id: PdfMode; label: string }[] = [
    { id: 'merge', label: 'Merge PDFs' },
    { id: 'extract', label: 'Extract pages' },
    { id: 'images', label: 'Images to PDF' },
    { id: 'compress', label: 'Compress PDF' },
  ];

  return (
    <div className="space-y-4">
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Everything happens inside your browser. Your files are never uploaded.
      </p>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="PDF tool type">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={mode === m.id}
            disabled={busy}
            onClick={() => changeMode(m.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
              mode === m.id
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="pdfFiles" className={labelClass}>
          {mode === 'images' ? 'Choose images' : singleFile ? 'Choose one PDF' : 'Choose PDFs (in any order)'}
        </label>
        <input
          ref={inputRef}
          id="pdfFiles"
          type="file"
          accept={accept}
          multiple={!singleFile}
          disabled={busy}
          className="block w-full text-xs text-slate-700 dark:text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 dark:file:bg-slate-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-indigo-800 dark:file:text-indigo-200"
          onChange={(e) => addFiles(e.target.files)}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((f, i) => (
            <li
              key={`${f.name}-${i}`}
              className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs bg-white dark:bg-slate-800"
            >
              <span className="flex-1 truncate text-slate-800 dark:text-slate-200">{i + 1}. {f.name}</span>
              <span className="text-slate-500 dark:text-slate-400 shrink-0">{formatBytes(f.size)}</span>
              {!singleFile && (
                <>
                  <button type="button" disabled={busy} aria-label={`Move ${f.name} up`} onClick={() => move(i, -1)} className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white">
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button type="button" disabled={busy} aria-label={`Move ${f.name} down`} onClick={() => move(i, 1)} className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white">
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
              <button type="button" disabled={busy} aria-label={`Remove ${f.name}`} onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))} className="p-1 text-rose-600 hover:text-rose-800">
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {mode === 'compress' && (
        <div className="space-y-2">
          <label htmlFor="pdfMaxKb" className={labelClass}>Max size (KB)</label>
          <input id="pdfMaxKb" type="number" min={5} max={50000} value={pdfMaxKb} disabled={busy}
            className={`${inputClass} max-w-40`}
            onChange={(e) => {
              setPdfMaxKb(Number(e.target.value));
              setError('');
              setDone('');
            }} />
          <SizeSuggestions sizes={PDF_SIZE_SUGGESTIONS} selected={pdfMaxKb} onSelect={(size) => {
            setPdfMaxKb(size);
            setError('');
            setDone('');
          }} disabled={busy} />
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Check your form’s upload limit. Stronger compression can reduce clarity and turn searchable text into images.
          </p>
        </div>
      )}

      {mode === 'extract' && (
        <div>
          <label htmlFor="pdfPages" className={labelClass}>Pages to keep (example: 1-3, 5, 8-10)</label>
          <input id="pdfPages" className={inputClass} value={pages} onChange={(e) => setPages(e.target.value)} placeholder="1-3, 5" />
        </div>
      )}

      <button type="button" className={primaryBtn} onClick={run} disabled={busy}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
        <span>{busy ? 'Working...' : mode === 'merge' ? 'Merge and download' : mode === 'extract' ? 'Extract and download' : mode === 'compress' ? 'Compress and download' : 'Create PDF'}</span>
      </button>
      {error && <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">{error}</p>}
      {progress && <p role="status" className="text-xs text-slate-600 dark:text-slate-400">{progress}</p>}
      {done && <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{done}</p>}
    </div>
  );
};

/* ------------------------------ Age tool -------------------------------- */

const AgeTool: React.FC = () => {
  const [examId, setExamId] = useState('bsf-ro-rm');
  const exam = EXAM_AGE_RULES.find((e) => e.id === examId) ?? EXAM_AGE_RULES[0];
  const [customMin, setCustomMin] = useState(18);
  const [customMax, setCustomMax] = useState(30);
  const [dobText, setDobText] = useState('');
  const [refText, setRefText] = useState(() => toIsoDate(new Date()));
  const [category, setCategory] = useState<AgeCategory>('general');
  const [pwbd, setPwbd] = useState(false);

  const minAge = examId === 'custom' ? customMin : exam.min;
  const maxAge = examId === 'custom' ? customMax : exam.max;

  const result = useMemo(() => {
    const dob = parseIsoDate(dobText);
    const ref = parseIsoDate(refText);
    if (!dob || !ref) return null;
    return checkAgeEligibility({ dob, ref, minAge, maxAge, category, pwbd });
  }, [dobText, refText, minAge, maxAge, category, pwbd]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="space-y-3">
        <div>
          <label htmlFor="ageExam" className={labelClass}>Exam</label>
          <select id="ageExam" className={inputClass} value={examId} onChange={(e) => setExamId(e.target.value)}>
            {EXAM_AGE_RULES.map((e) => (
              <option key={e.id} value={e.id}>{e.label}</option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{exam.note}</p>
        </div>
        {examId === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ageMin" className={labelClass}>Minimum age</label>
              <input id="ageMin" type="number" className={inputClass} value={customMin} onChange={(e) => setCustomMin(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="ageMax" className={labelClass}>Maximum age</label>
              <input id="ageMax" type="number" className={inputClass} value={customMax} onChange={(e) => setCustomMax(Number(e.target.value))} />
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ageDob" className={labelClass}>Date of birth</label>
            <input id="ageDob" type="date" className={inputClass} value={dobText} onChange={(e) => setDobText(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ageRef" className={labelClass}>Age on this date</label>
            <input id="ageRef" type="date" className={inputClass} value={refText} onChange={(e) => setRefText(e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="ageCat" className={labelClass}>Category</label>
          <select id="ageCat" className={inputClass} value={category} onChange={(e) => setCategory(e.target.value as AgeCategory)}>
            {(Object.keys(CATEGORY_LABELS) as AgeCategory[]).map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={pwbd} onChange={(e) => setPwbd(e.target.checked)} className="rounded" />
          <span>Person with benchmark disability (extra 10 years)</span>
        </label>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 bg-slate-50/60 dark:bg-slate-800/40 text-sm space-y-2 min-h-[160px]">
        {!result ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Choose your date of birth to see the result.</p>
        ) : result.status === 'invalid' || !result.age ? (
          <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
            The date of birth must be before the chosen date.
          </p>
        ) : (
          <>
            <p className="text-slate-900 dark:text-white">
              Age: <strong>{result.age.years} years, {result.age.months} months, {result.age.days} days</strong>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Allowed range: {minAge} to {maxAge} years
              {result.relaxation > 0 ? ` (+${result.relaxation} relaxation = up to ${result.effectiveMax})` : ''}
            </p>
            <p
              role="status"
              className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                result.status === 'eligible' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {result.status === 'eligible' ? <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> : <XCircle className="w-4 h-4" aria-hidden="true" />}
              {result.status === 'eligible' && 'Within the age limit'}
              {result.status === 'too_young' && 'Below the minimum age'}
              {result.status === 'too_old' && 'Above the maximum age'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              This is only a guide. Use the cut-off date and relaxation rules in the official notification.
            </p>
          </>
        )}
      </div>
    </div>
  );
};

/* ---------------------------- Checklist tool ---------------------------- */

const CHECKLIST_STORAGE_KEY = 'bikram_doc_checklist_v1';

const ChecklistTool: React.FC = () => {
  const [examId, setExamId] = useState(EXAM_CHECKLISTS[0].id);
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (raw) setChecked(JSON.parse(raw) as Record<string, boolean>);
    } catch {
      /* storage can be blocked; the checklist still works for this visit */
    }
  }, []);

  const toggle = (key: string) => {
    setChecked((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const reset = () => {
    setChecked({});
    try {
      window.localStorage.removeItem(CHECKLIST_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  };

  const group = EXAM_CHECKLISTS.find((g) => g.id === examId) ?? EXAM_CHECKLISTS[0];
  const rows = [
    ...COMMON_CHECKLIST_ITEMS.map((text) => ({ key: `common:${text}`, text })),
    ...group.items.map((text) => ({ key: `${group.id}:${text}`, text })),
  ];
  const doneCount = rows.filter((r) => checked[r.key]).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 justify-between">
        <div className="min-w-[200px]">
          <label htmlFor="chkExam" className={labelClass}>Exam</label>
          <select id="chkExam" className={inputClass} value={examId} onChange={(e) => setExamId(e.target.value)}>
            {EXAM_CHECKLISTS.map((g) => (
              <option key={g.id} value={g.id}>{g.label}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {doneCount} of {rows.length} ready
          </span>
          <button type="button" className={secondaryBtn} onClick={reset}>Reset</button>
        </div>
      </div>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {rows.map((row) => (
          <li key={row.key}>
            <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs bg-white dark:bg-slate-800 cursor-pointer">
              <input type="checkbox" className="mt-0.5 rounded" checked={!!checked[row.key]} onChange={() => toggle(row.key)} />
              <span className={checked[row.key] ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}>{row.text}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Requirements change every year. Always confirm the list in the official notification. Your ticks are saved on this device only.
      </p>
    </div>
  );
};

/* ------------------------------- Section -------------------------------- */

interface SmartToolsSectionProps {
  /** Tools the admin has switched on. Empty list hides the whole section. */
  enabledTools?: ToolTab[];
}

export const SmartToolsSection: React.FC<SmartToolsSectionProps> = ({
  enabledTools = ['image', 'pdf', 'age', 'checklist'],
}) => {
  const visibleTabs = TABS.filter((t) => enabledTools.includes(t.id));
  const [selectedTab, setSelectedTab] = useState<ToolTab>('image');
  // If the selected tool was just switched off, fall back to the first tool that is still on.
  const tab: ToolTab = visibleTabs.some((t) => t.id === selectedTab)
    ? selectedTab
    : (visibleTabs[0]?.id ?? 'image');
  const setTab = setSelectedTab;

  if (visibleTabs.length === 0) return null;

  return (
    <section
      id="smartToolsSection"
      aria-labelledby="smartToolsTitle"
      className="bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200/90 dark:border-slate-800 overflow-hidden transition-colors scroll-mt-28"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 id="smartToolsTitle" className="font-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Wrench className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            Smart Tools for Exam Forms
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Free tools that run on your device. Nothing you choose is uploaded.
          </p>
        </div>
        {enabledTools.includes('image') && (
          <div className="flex flex-wrap gap-2">
            {[
              { file: 'a4-photo-print.html', label: 'A4 Photo Print' },
              { file: 'passport-photo-print.html', label: 'Passport Photo Print' },
              { file: 'pmjay-card-printer.html', label: 'PMJAY Card Printer' },
            ].map(({ file, label }) => (
              <a
                key={file}
                href={`${import.meta.env.BASE_URL}${file}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${label} (opens in a new tab)`}
                className={secondaryBtn}
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                {label}
              </a>
            ))}
          </div>
        )}
      </div>

      <div className="px-5 sm:px-6 pt-4">
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Smart tools">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                tab === t.id
                  ? 'bg-[#1e1b4b] dark:bg-indigo-600 text-white border-transparent'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 sm:p-6" role="tabpanel">
        {tab === 'image' && <ImageResizerTool />}
        {tab === 'pdf' && <PdfTool />}
        {tab === 'age' && <AgeTool />}
        {tab === 'checklist' && <ChecklistTool />}
      </div>
    </section>
  );
};
