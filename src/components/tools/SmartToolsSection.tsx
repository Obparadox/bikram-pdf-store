import type {Format, Output} from '../../utils/fileConverter';
import { ShareButton } from '../ShareButton';
import { useTranslate } from '../../language';
import { encodePhoto, frame, initialView, paint, type View } from '../../utils/photoEditor';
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
  presetGroups,
} from '../../utils/smartTools';

import { QrCode, Receipt } from 'lucide-react';
import { CostTool, QrTool } from './ShopTools';
import type {SmartToolId as ToolTab} from '../../utils/siteFeatures';

const TABS: { id: ToolTab; label: string; icon: React.ReactNode }[] = [
  { id: 'image', label: 'Photo & Signature', icon: <ImageDown className="w-4 h-4" aria-hidden="true" /> },
  { id: 'pdf', label: 'PDF Tools', icon: <FileText className="w-4 h-4" aria-hidden="true" /> },
  { id: 'qr', label: 'QR generator', icon: <QrCode size={16}/> },
  { id: 'cost', label: 'Print calculator', icon: <Receipt size={16}/> },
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

const PDF_SIZE_SUGGESTIONS = [100, 200, 500, 1024, 2048];

function SizeSuggestions({ sizes, selected, onSelect, disabled }: {
  sizes: number[];
  selected: number;
  onSelect: (size: number) => void;
  disabled: boolean;
}) {
  const tr = useTranslate();
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="Suggested maximum file sizes" role="group">
      <span className={`${labelClass} mb-0`}>{tr("Suggested limits")}</span>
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

function FileConverter({pdf}: {pdf: boolean}) {
  const tr = useTranslate();
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<Format>(pdf ? 'JPG' : 'PNG');
  const [pages, setPages] = useState('1');
  const [limit, setLimit] = useState('');
  const [unit, setUnit] = useState<'KB' | 'MB'>('KB');
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  function reset() { setOutputs([]); setError(''); }
  async function run() {
    reset();
    const controller = new AbortController();
    current.current = controller;
    setProgress('…');
    try {
      const {convertFiles, outputLimit} = await import('../../utils/fileConverter');
      setOutputs(await convertFiles(files,pdf,format,pages,setProgress,controller.signal,outputLimit(limit,unit)));
    } catch (e) {
      setError(e instanceof Error && e.name === 'Error' ? e.message : 'Cannot read this file. Check its format and password protection.');
    } finally { setProgress(''); }
  }
  return <details className="mb-5 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-800 dark:bg-indigo-950/40">
    <summary className="cursor-pointer text-sm font-semibold text-indigo-800 dark:text-indigo-200">
      {tr('File converter')} · {pdf ? 'PDF → JPG, PNG, WebP' : 'JPG, PNG, WebP → JPG, PNG, WebP, PDF'}
    </summary>
    <fieldset disabled={!!progress} className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
      <label className={labelClass}>{pdf ? tr('Choose one PDF') : tr('Choose images')}
        <input type="file" className={inputClass + ' mt-1 file:mr-2 file:font-semibold'} multiple={!pdf}
          accept={pdf ? 'application/pdf' : 'image/jpeg,image/png,image/webp'}
          onChange={e=>{reset(); setFiles(Array.from(e.target.files || []));}}/>
      </label>
      <label className={labelClass}>{tr('Output format')}
        <select className={inputClass + ' mt-1'} value={format} onChange={e=>{reset();setFormat(e.target.value as Format);}}>
          <option>JPG</option><option>PNG</option><option>WebP</option>{!pdf && <option>PDF</option>}
        </select>
      </label>
      {pdf && <label className={labelClass}>{tr('Pages (up to 20)')} · 1-3, 5
        <input className={inputClass + ' mt-1'} maxLength={120} value={pages} onChange={e=>{reset();setPages(e.target.value);}}/>
      </label>}
      <p className="self-center text-xs">{pdf ? tr('One image per selected page. PDF up to 100 MB.') :
        tr('Up to 20 images, 100 MB total. PDF combines them in selection order.')}</p>
      <div className="space-y-2 sm:col-span-2">
        <label htmlFor="converterLimit" className={labelClass}>
          {tr(format === 'PDF' ? 'Maximum combined PDF size' : 'Maximum size per image')}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input id="converterLimit" type="number" step="any" inputMode="decimal" min={unit === 'KB' ? 1 : 1/1024}
            max={unit === 'KB' ? 102400 : 100} className={inputClass + ' max-w-44'} placeholder={tr('No limit')}
            value={limit} onChange={e=>{reset();setLimit(e.target.value);}}/>
          <select aria-label={tr('Size unit')} className={inputClass + ' max-w-24'} value={unit}
            onChange={e=>{reset();setUnit(e.target.value as 'KB'|'MB');}}>
            <option>KB</option><option>MB</option>
          </select>
          {limit && <button type="button" className={secondaryBtn} onClick={()=>{reset();setLimit('');}}>{tr('Reset')}</button>}
        </div>
        <SizeSuggestions sizes={[20,50,...PDF_SIZE_SUGGESTIONS]} selected={Number(limit)*(unit==='MB'?1024:1)}
          disabled={!!progress} onSelect={kb=>{reset();setUnit(kb>=1024?'MB':'KB');setLimit(String(kb>=1024?kb/1024:kb));}}/>
        {limit && <p className="text-xs">{tr('Quality or resolution may decrease. Check readability before submitting.')}</p>}
      </div>
      <button type="button" className={primaryBtn + ' justify-self-start sm:col-span-2'} disabled={!files.length} onClick={run}>
        <span role="status">{progress ? tr('Working...') + ' ' + progress : tr('Convert files')}</span>
      </button>
    </fieldset>
    {error && <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-300">{tr(error)}</p>}
    <div aria-live="polite" className="flex flex-wrap gap-2">
      {outputs.map(({name,blob})=><button type="button" className={secondaryBtn + ' mt-3 max-w-full'} key={name} onClick={()=>downloadBlob(blob,name)}>
        <Download size={16}/><span className="truncate">{tr('Download')} · {name}</span> ({formatBytes(blob.size)})
      </button>)}
    </div>
  </details>;
}

/* ------------------------------ Photo tool ------------------------------ */

const ImageResizerTool: React.FC = () => {
  const tr = useTranslate();
  const [presetId, setPreset] = useState('pan-photo');
  const preset = IMAGE_PRESETS.find(p => p.id === presetId)!;
  const [unit, setUnit] = useState<'px' | 'cm'>('px');
  const [w, setW] = useState(String(preset.width));
  const [h, setH] = useState(String(preset.height));
  const [dpi, setDpi] = useState(preset.dpi ?? 300);
  const [max, setMax] = useState(preset.maxKb);
  const [min, setMin] = useState(preset.minKb ?? 0);
  const [pdf, setPdf] = useState(false);
  const [source, setSource] = useState<{ img: HTMLImageElement; file: File }>();
  const [view, setView] = useState(initialView);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Blob>();
  const preview = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const points = useRef(new Map<number, [number, number]>());
  const px = (n: string) => unit === 'px' ? Number(n) : Math.round(Number(n) * dpi / 2.54);
  const width = px(w), height = px(h);
  const valid = [width, height].every(n => Number.isInteger(n) && n >= 20 && n <= 4000);
  const scale = valid ? Math.min(900 / width, 700 / height) : 1;
  const clear = () => { setResult(undefined); setError(''); };
  const edit = (patch: Partial<View>) => { clear(); setView(v => ({ ...v, ...patch })); };
  const manual = () => { clear(); setPreset('custom'); };
  const choose = (id: string) => {
    if (busy) return;
    const next = IMAGE_PRESETS.find(p => p.id === id)!;
    clear(); setPreset(id); setUnit('px');
    setW(String(next.width)); setH(String(next.height)); setDpi(next.dpi ?? 300);
    setMax(next.maxKb); setMin(next.minKb ?? 0);
    setView(v => ({ ...v, fit: !id.includes('photo'), x: 0, y: 0, zoom: 1 }));
  };
  const open = async (file?: File) => {
    if (!file || busy) return;
    clear(); setSource(undefined); setBusy(true);
    try {
      if (file.size > 20 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw new Error('Choose a JPG, PNG or WebP up to 20 MB.');
      const img = await loadImage(file);
      if (img.naturalWidth * img.naturalHeight > 60000000) throw new Error('Please use an image under 60 megapixels.');
      setSource({ img, file }); setView({ ...initialView, fit: !presetId.includes('photo') });
    } catch (e) { setError(e instanceof Error ? e.message : 'Cannot open file.'); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    if (source && valid && preview.current) paint(preview.current, source.img, view);
  }, [source, view, width, height, valid]);

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pts = points.current, last = pts.get(e.pointerId);
    if (!last || !source || busy) return;
    const other = [...pts].find(([id]) => id !== e.pointerId)?.[1];
    const box = e.currentTarget.getBoundingClientRect();
    const { dx, dy } = frame(width, height, source.img.naturalWidth, source.img.naturalHeight, view);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (other) {
      const dist = (x: number, y: number) => Math.hypot(x - other[0], y - other[1]);
      edit({ zoom: Math.max(1, Math.min(8, view.zoom * dist(e.clientX, e.clientY) / Math.max(1, dist(...last)))) });
    } else edit({ x: dx + (e.clientX - last[0]) / box.width, y: dy + (e.clientY - last[1]) / box.height });
  };
  const prepare = async () => {
    if (!source || !valid) return;
    clear();
    if (!Number.isInteger(dpi) || dpi < 36 || dpi > 1200) return setError('Choose 36–1200 DPI.');
    if (!Number.isInteger(max) || max < 5 || max > 5000) return setError('Choose 5–5000 KB for the maximum.');
    if (!pdf && (!Number.isInteger(min) || min < 0 || min >= max)) return setError('Min KB must be non-negative and below Max KB.');
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      paint(canvas, source.img, view);
      setResult(await encodePhoto(canvas, dpi, min, max, pdf));
    } catch (e) { setError(e instanceof Error ? e.message : 'Export failed.'); }
    finally { setBusy(false); }
  };
  const title = 'text-sm font-bold tracking-tight';
  const pill = (selected: boolean) => selected ? primaryBtn : secondaryBtn;
  const format = pdf ? 'PDF' : 'JPG';
  return <>
    <fieldset disabled={busy} className="grid min-w-0 gap-5 lg:grid-cols-2">
      <div className="min-w-0 space-y-4">
        <h3 className={title}>{tr("1 · Choose a photo, signature or document")}</h3>
        <input className="hidden" ref={input} type="file" accept="image/jpeg,image/png,image/webp"
          onChange={e => { void open(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" onClick={() => input.current?.click()} onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); void open(e.dataTransfer.files[0]); }}
          className="w-full rounded-2xl border-2 border-dashed border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/40 p-5 text-center hover:border-indigo-500">
          <ImageDown className="mx-auto mb-2 text-indigo-600 dark:text-indigo-300" />
          <strong className="block truncate text-sm">{source ? source.file.name : tr("Choose image or drop it here")}</strong>
          <span className="text-xs">{source ? `${source.img.naturalWidth} × ${source.img.naturalHeight} px · ${formatBytes(source.file.size)} · Replace` : tr("JPG, PNG or WebP · Up to 20 MB")}</span>
        </button>
        <h3 className={title}>{tr("2 · Set requirements")}</h3>
        <div className="flex flex-wrap gap-2">
          {['pan-photo', 'pan-signature', 'custom'].map((id, i) =>
            <button type="button" key={id} className={pill(id === presetId)} aria-pressed={id === presetId}
              onClick={() => choose(id)}>{['PAN photo', 'PAN signature', 'Custom'][i]}</button>)}
        </div>
        <label className={labelClass}>{tr("All presets")}
          <select id="imgPreset" className={inputClass + ' mt-1'} value={presetId} onChange={e => choose(e.target.value)}>
            {presetGroups().map(g => <optgroup label={g.group} key={g.group}>
              {g.items.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
            </optgroup>)}
          </select>
        </label>
        <p className="text-xs text-slate-600 dark:text-slate-300">{tr("Check the exact settings on your application form. These presets are editable.")}</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className={labelClass}>{tr("Units")}<select className={inputClass} value={unit} onChange={e => {
            const cm = e.target.value === 'cm';
            const convert = (n: number) => String(cm ? +(n * 2.54 / (dpi || 300)).toFixed(4) : n);
            setW(convert(width)); setH(convert(height)); setUnit(cm ? 'cm' : 'px'); clear();
          }}><option value="px">{tr("Pixels")}</option><option value="cm">{tr("Centimetres")}</option></select></label>
          <label className={labelClass}>{tr("Width (")}{unit})<input className={inputClass} type="number" step="any" value={w} onChange={e => { manual(); setW(e.target.value); }} /></label>
          <label className={labelClass}>{tr("Height (")}{unit})<input className={inputClass} type="number" step="any" value={h} onChange={e => { manual(); setH(e.target.value); }} /></label>
          <label className={labelClass}>DPI<input className={inputClass} type="number" value={dpi || ''} onChange={e => { manual(); setDpi(+e.target.value); }} /></label>
          <label className={labelClass}>{tr("Min KB (JPG)")}<input className={inputClass} disabled={pdf} type="number" placeholder="0" value={pdf ? '' : min || ''} onChange={e => { clear(); setMin(+e.target.value); }} /></label>
          <label className={labelClass}>{tr("Max KB")}<input className={inputClass} type="number" value={max || ''} onChange={e => { clear(); setMax(+e.target.value); }} /></label>
        </div>
        <SizeSuggestions sizes={[20, 30, 50, 100, 200, 500]} selected={max} disabled={busy} onSelect={n => { clear(); setMax(n); if (min >= n) setMin(0); }} />
      </div>
      <div className="min-w-0 space-y-3 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={title}>{tr("3 · Edit and download")}</h3>
          <span className="text-xs tabular-nums">{valid ? `${width} × ${height} px · ${dpi} DPI` : 'Use 20–4000 whole pixels per side'}</span>
        </div>
        <div className="flex min-h-52 justify-center items-center rounded-xl bg-slate-950 p-3 text-slate-300">
          {source && valid ? <canvas ref={preview} width={Math.max(1, Math.round(width * scale))} height={Math.max(1, Math.round(height * scale))}
            aria-label="Live crop preview" className="max-h-72 max-w-full w-auto h-auto touch-none cursor-grab active:cursor-grabbing"
            onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); points.current.set(e.pointerId, [e.clientX, e.clientY]); }}
            onPointerMove={move} onLostPointerCapture={e => points.current.delete(e.pointerId)}
            onPointerCancel={e => points.current.delete(e.pointerId)} onPointerUp={e => points.current.delete(e.pointerId)} />
          : <p className="text-center text-sm">{source ? 'Check your dimensions' : tr("Choose an image to see your crop here")}</p>}
        </div>
        <p className="text-xs">{tr("Drag to reposition · Pinch to zoom · Fit keeps the whole image")}</p>
        <div className="flex flex-wrap gap-2">
          {[false, true].map(fit => <button type="button" key={String(fit)} aria-pressed={view.fit === fit} className={pill(view.fit === fit)}
            onClick={() => edit({ fit, zoom: 1, x: 0, y: 0 })}>{fit ? tr("Fit") : tr("Fill")}</button>)}
          <button type="button" className={secondaryBtn} onClick={() => edit({ turns: (view.turns + 1) % 4, x: 0, y: 0 })}>↻ 90°</button>
          <button type="button" className={secondaryBtn} onClick={() => edit({ ...initialView, fit: !presetId.includes('photo') })}>{tr("Reset")}</button>
        </div>
        {(['zoom', 'brightness', 'contrast'] as const).map((key, i) =>
          <label key={key} className="flex items-center gap-2 text-xs font-semibold">
            <span className="w-20">{['Zoom', 'Brightness', 'Contrast'][i]}</span>
            <input type="range" className="min-w-0 flex-1 accent-indigo-500" min={i ? 30 : 1} max={i ? 200 : 8} step={i ? 1 : 0.01}
              value={view[key]} onChange={e => edit({ [key]: +e.target.value })} />
            <span className="w-12 text-right tabular-nums">{i ? view[key] + '%' : view[key].toFixed(2) + '×'}</span>
          </label>)}
        <div className="flex flex-wrap gap-2 pt-2">
          <select aria-label={tr("Output format")} className={inputClass + ' max-w-24'} value={format} onChange={e => { clear(); setPdf(e.target.value === 'PDF'); }}>
            <option>JPG</option><option>PDF</option>
          </select>
          {result ? <button type="button" className={primaryBtn} onClick={() => downloadBlob(result, `${presetId}-${width}x${height}-${Date.now()}.${format.toLowerCase()}`)}>
            <Download size={16} /> {tr("Download")} {format}</button>
            : <button type="button" className={primaryBtn} disabled={!source || !valid} onClick={prepare}>{busy ? tr("Working…") : 'Prepare ' + format}</button>}
        </div>
        {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-300">{error}</p>}
        {result && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">Ready · {formatBytes(result.size)} · {width} × {height} px · {dpi} DPI</p>}
      </div>
    </fieldset>
    <OfficialLimitsGuide onUse={id => {
      choose(id);
      document.getElementById('imgPreset')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }} />
  </>;
};

/** Quick table of all official limits. "Use" loads the preset into the tool above. */
const OfficialLimitsGuide: React.FC<{ onUse: (id: string) => void }> = ({ onUse }) => {
  const tr = useTranslate();
  return (
  <details className="mt-5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 open:pb-4">
    <summary className="cursor-pointer py-3 text-sm font-bold text-slate-900 dark:text-slate-100 marker:text-indigo-500 focus-visible:outline-indigo-500">
      {tr("Document presets · Quick guide")}
    </summary>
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
                  <th className="py-1 pr-3 font-semibold">{tr("Document")}</th>
                  <th className="py-1 pr-3 font-semibold">{tr("Pixels")}</th>
                  <th className="py-1 pr-3 font-semibold">{tr("File size")}</th>
                  <th className="py-1 font-semibold"><span className="sr-only">{tr("Action")}</span></th>
                </tr>
              </thead>
              <tbody>
                {g.items.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                    <td className="py-1.5 pr-3">{p.label}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{p.width}×{p.height}{p.cm ? ` (${p.cm})` : ''}</td>
                    <td className="py-1.5 pr-3 whitespace-nowrap">{p.minKb ? `${p.minKb}-${p.maxKb} KB` : `up to ${p.maxKb} KB`}</td>
                    <td className="py-1.5 text-right">
                      <button type="button" className="text-indigo-700 dark:text-indigo-300 font-semibold underline" onClick={(event) => {
                        const guide = event.currentTarget.closest('details');
                        if (guide) guide.open = false;
                        onUse(p.id);
                        document.getElementById('imgPreset')?.focus({ preventScroll: true });
                      }}>
                        {tr("Use")}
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
  </details>
  );
};

/* ------------------------------- PDF tool ------------------------------- */

type PdfMode = 'merge' | 'extract' | 'images' | 'compress';

const PdfTool: React.FC = () => {
  const tr = useTranslate();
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
        {tr("Everything happens inside your browser. Your files are never uploaded.")}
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
            {tr(m.label)}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="pdfFiles" className={labelClass}>
          {mode === 'images' ? tr("Choose images") : singleFile ? tr("Choose one PDF") : tr("Choose PDFs (in any order)")}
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
          <label htmlFor="pdfMaxKb" className={labelClass}>{tr("Max size (KB)")}</label>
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
        <span>{busy ? tr("Working...") : mode === 'merge' ? tr("Merge and download") : mode === 'extract' ? tr("Extract and download") : mode === 'compress' ? tr("Compress and download") : tr("Create PDF")}</span>
      </button>
      {error && <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">{error}</p>}
      {progress && <p role="status" className="text-xs text-slate-600 dark:text-slate-400">{progress}</p>}
      {done && <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{done}</p>}
    </div>
  );
};

/* ------------------------------ Age tool -------------------------------- */

const AgeTool: React.FC = () => {
  const tr = useTranslate();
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
          <label htmlFor="ageExam" className={labelClass}>{tr("Exam")}</label>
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
              <label htmlFor="ageMin" className={labelClass}>{tr("Minimum age")}</label>
              <input id="ageMin" type="number" className={inputClass} value={customMin} onChange={(e) => setCustomMin(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="ageMax" className={labelClass}>{tr("Maximum age")}</label>
              <input id="ageMax" type="number" className={inputClass} value={customMax} onChange={(e) => setCustomMax(Number(e.target.value))} />
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ageDob" className={labelClass}>{tr("Date of birth")}</label>
            <input id="ageDob" type="date" className={inputClass} value={dobText} onChange={(e) => setDobText(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ageRef" className={labelClass}>{tr("Age on this date")}</label>
            <input id="ageRef" type="date" className={inputClass} value={refText} onChange={(e) => setRefText(e.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="ageCat" className={labelClass}>{tr("Category")}</label>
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
          <p className="text-xs text-slate-500 dark:text-slate-400">{tr("Choose your date of birth to see the result.")}</p>
        ) : result.status === 'invalid' || !result.age ? (
          <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
            The date of birth must be before the chosen date.
          </p>
        ) : (
          <>
            <p className="text-slate-900 dark:text-white">
              {tr("Age:")} <strong>{result.age.years} {tr("years,")} {result.age.months} {tr("months,")} {result.age.days} {tr("days")}</strong>
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {tr("Allowed range:")} {minAge} {tr("to")} {maxAge} {tr("years")}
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
              {tr("This is only a guide. Use the cut-off date and relaxation rules in the official notification.")}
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
  const tr = useTranslate();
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
          <label htmlFor="chkExam" className={labelClass}>{tr("Exam")}</label>
          <select id="chkExam" className={inputClass} value={examId} onChange={(e) => setExamId(e.target.value)}>
            {EXAM_CHECKLISTS.map((g) => (
              <option key={g.id} value={g.id}>{g.label}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {doneCount} of {rows.length} {tr("ready")}
          </span>
          <button type="button" className={secondaryBtn} onClick={reset}>{tr("Reset")}</button>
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
  enabledTools = ['image', 'pdf', 'age', 'checklist','qr','cost'],
}) => {
  const tr = useTranslate();
  const visibleTabs = TABS.filter((t) => enabledTools.includes(t.id));
  const [selectedTab, setSelectedTab] = useState<ToolTab>(() => {
    const id = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tool');
    return TABS.find(t => t.id === id)?.id ?? 'image';
  });
  // If the selected tool was just switched off, fall back to the first tool that is still on.
  const tab: ToolTab = visibleTabs.some((t) => t.id === selectedTab)
    ? selectedTab
    : (visibleTabs[0]?.id ?? 'image');
  const setTab = setSelectedTab;

  if (visibleTabs.length === 0) return null;

  return (
    <section
      id="smartToolsSection" tabIndex={-1}
      aria-labelledby="smartToolsTitle"
      className="bg-white dark:bg-slate-900 rounded-2xl shadow-xs border border-slate-200/90 dark:border-slate-800 overflow-hidden transition-colors scroll-mt-28"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 id="smartToolsTitle" className="font-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Wrench className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            {tr("Smart Tools for Exam Forms")}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {tr("Free tools that run on your device. Nothing you choose is uploaded.")}
          </p>
        </div>
        {enabledTools.includes('image') && (
          <div className="flex flex-wrap gap-2">
            {([
              { file: 'frame-studio.html', label: 'Frame Studio' },
              { file: 'a4-photo-print.html', label: 'A4 Photo Print' },
              { file: 'passport-photo-print.html', label: 'Passport Photo Print' },
              { file: 'pmjay-card-printer.html', label: 'Farmer ID / PMJAY / e-Ration Card Printer' },
            ] as const).map(({ file, label }) => (
              <div key={file} className="flex flex-wrap items-center gap-1">
              <a
                href={`${import.meta.env.BASE_URL}${file}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${label} (opens in a new tab)`}
                className={secondaryBtn}
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                {tr(label)}
              </a>
              <ShareButton kind="printer" id={file} title={tr(label)}/>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="px-5 sm:px-6 pt-4">
        <div className="flex flex-wrap gap-2 pb-1" role="tablist" aria-label="Smart tools">
          {visibleTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              id={"studio-tool-"+t.id}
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
              <span>{tr(t.label)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-5 sm:px-6 pt-2">
        <ShareButton key={tab} kind="tool" id={tab} title={tr(visibleTabs.find(t=>t.id===tab)!.label)}/>
      </div>
      <div className="p-5 sm:p-6" role="tabpanel">
        {(tab === 'image' || tab === 'pdf') && <FileConverter key={tab} pdf={tab === 'pdf'} />}
        {tab === 'image' && <ImageResizerTool />}
        {tab === 'pdf' && <PdfTool />}
        {tab === 'qr' && <QrTool />}
        {tab === 'cost' && <CostTool />}
        {tab === 'age' && <AgeTool />}
        {tab === 'checklist' && <ChecklistTool />}
      </div>
    </section>
  );
};
