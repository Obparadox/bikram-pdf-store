import { useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import { useTranslate } from '../language';
import { rates, printChat, quotePrint, photoPacks, photoChat } from '../utils/printChat';

export function PrintDesk({expanded = false}: {expanded?: boolean}) {
  const tr = useTranslate();
  const [paper,setPaper] = useState('A4');
  const [pages,setPages] = useState('1');
  const [copies,setCopies] = useState('1');
  const [ink,setInk] = useState('B&W');
  const [side,setSide] = useState('Single-sided');
  const [packMode,setPackMode] = useState(false);
  const [pack,setPack] = useState<typeof photoPacks[number]>(photoPacks[0]);
  const photo = paper === '4 × 6 photo';
  const job = {pages,copies,ink,side,paper};
  const quote = quotePrint(job);
  const choice = 'rounded-xl border border-slate-300 p-2 text-center hover:border-emerald-600 aria-pressed:border-emerald-700 aria-pressed:bg-emerald-700 aria-pressed:text-white';
  const input = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white';
  return <details id="printDesk" open={expanded} className="group scroll-mt-32 rounded-2xl border border-emerald-200 bg-white text-slate-900 dark:border-emerald-900 dark:bg-slate-900 dark:text-white">
    <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl bg-emerald-800 px-4 py-3 font-semibold text-white">
      <Printer size={22} aria-hidden="true"/>{tr('Send files for printing')}
      <ChevronDown className="ml-auto shrink-0 group-open:rotate-180" aria-hidden="true"/>
    </summary>
    <form className="space-y-4 p-4 sm:p-5" onSubmit={event=>{
      event.preventDefault();
      if (packMode) window.location.assign(photoChat(pack));
      else if (quote) window.location.assign(printChat(job));
    }}>
      <fieldset className="min-w-0">
        <legend className="mb-2 font-semibold">{tr('A4 prints')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(rates.A4).map(([type,rate])=>
            <button key={type} type="button" aria-pressed={!packMode && paper==='A4' && ink===type}
              onClick={()=>{setPackMode(false);setPaper('A4');setInk(type);}}
              className={choice}>
              <span className="block text-sm">{tr(type==='B&W'?'Black & white':'Colour')}</span>
              <strong className="text-lg">₹{rate}</strong> <span className="text-xs">{tr('per page')}</span>
            </button>)}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className="mb-2 font-semibold">{tr('Photo packs')} · {tr('Choose copies of one photo')}</legend>
        <div className="grid grid-cols-3 gap-2">
          {photoPacks.map(item=><button key={item.copies} type="button" className={choice}
            aria-pressed={packMode && item===pack} onClick={()=>{setPackMode(true);setPack(item);}}>
            <span className="block text-sm">{item.copies} {tr('Copies')}</span>
            <strong className="text-lg">₹{item.price}</strong>
          </button>)}
        </div>
      </fieldset>
      {!packMode && <div className="grid grid-cols-2 gap-3 text-sm font-semibold md:grid-cols-4">
        <label>{tr(photo?'Photos':'Pages per copy')}<input className={input} name="pages" type="number" min="1" max="99999" step="1" required inputMode="numeric" value={pages} onChange={e=>setPages(e.target.value)}/></label>
        <label>{tr('Copies')}<input className={input} name="copies" type="number" min="1" max="999" step="1" required inputMode="numeric" value={copies} onChange={e=>setCopies(e.target.value)}/></label>
        <label>{tr('Paper size')}<select className={input} name="paper" value={paper} onChange={event=>setPaper(event.target.value)}>
          <option>A4</option><option>A5</option><option>Legal</option><option>4 × 6 photo</option><option value="Ask shop">{tr('Ask shop')}</option>
        </select></label>
        {paper!=='A4' && <label>{tr('Print colour')}<select className={input} name="ink" value={ink} onChange={e=>setInk(e.target.value)}>
          <option value="B&W">{tr('Black & white')}</option><option value="Colour">{tr('Colour')}</option>
        </select></label>}
        {!photo && <label>{tr('Print sides')}<select className={input} name="side" value={side} onChange={e=>setSide(e.target.value)}>
          <option value="Single-sided">{tr('One side')}</option><option value="Double-sided">{tr('Both sides')}</option>
        </select></label>}
      </div>}
      <div role="status" aria-live="polite" aria-atomic="true" className="rounded-xl bg-emerald-50 px-4 py-3 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <strong>{tr('Estimated cost')}</strong>
          <span className="text-xl font-bold tabular-nums">{packMode?'₹'+pack.price:!quote?'—':quote.total===null?tr('Ask shop'):'₹'+quote.total.toLocaleString('en-IN')}</span>
        </div>
        <p className="text-sm">{packMode ? <>{pack.copies} {tr('Copies')}</> : quote ? <>
          {quote.sheets} {tr('paper sheets')} · {quote.sides} {tr('printed sides')}
          {quote.rate && <> × ₹{quote.rate}</>}
        </> : tr('Enter valid pages and copies.')}</p>
        {(packMode || quote) && <p className="mt-1 text-xs">{tr('The shop will confirm the final price before printing.')}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="min-h-11 rounded-xl bg-emerald-700 px-5 py-2 font-semibold text-white hover:bg-emerald-800">{tr('Open WhatsApp')} ↗</button>
        <a href="https://wa.me/919641570914" rel="noreferrer" className="text-sm underline">{tr('Direct chat')} · +91 96415 70914</a>
      </div>
      <p className="max-w-3xl text-sm leading-relaxed">{tr('Send the message first. Then tap the paperclip or + in WhatsApp and choose Document to attach your PDF or photo. This site stores no print files.')}</p>
    </form>
  </details>;
}
