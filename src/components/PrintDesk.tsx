import { useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import { useTranslate } from '../language';
import { rates, printChat, quotePrint, photoPacks, photoChat } from '../utils/printChat';

export function PrintDesk({expanded = false}: {expanded?: boolean}) {
  const tr = useTranslate();
  const [choice,setChoice] = useState('B&W');
  const [pages,setPages] = useState('1');
  const [copies,setCopies] = useState('1');
  const [side,setSide] = useState('Single-sided');
  const [customInk,setCustomInk] = useState('B&W');
  const pack = photoPacks.find(p=>choice==='pack-'+p.copies);
  const standard = Object.hasOwn(rates.A4,choice);
  const photo = choice==='4 × 6 photo';
  const job = {pages,copies,side,ink:standard?choice:customInk,paper:standard?'A4':choice};
  const quote = pack ? null : quotePrint(job);
  const total = pack?.price ?? quote?.total;
  const input = 'mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white';
  return <details id="printDesk" open={expanded} className="group scroll-mt-32 rounded-2xl border border-emerald-200 bg-white text-slate-900 dark:border-emerald-900 dark:bg-slate-900 dark:text-white">
    <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl bg-emerald-800 px-4 py-3 font-semibold text-white">
      <Printer size={22} aria-hidden="true"/>{tr('Send files for printing')}
      <ChevronDown className="ml-auto shrink-0 group-open:rotate-180" aria-hidden="true"/>
    </summary>
    <form className="space-y-4 p-4 sm:p-5" onSubmit={event=>{
      event.preventDefault();
      if (pack) window.location.assign(photoChat(pack));
      else if (quote) window.location.assign(printChat(job));
    }}>
      <div className="grid grid-cols-2 gap-3 text-sm font-semibold lg:grid-cols-6">
        <label className="col-span-2 min-w-0 lg:col-span-3">{tr('What do you need?')}
          <select name="requirement" className={input} value={choice} onChange={e=>setChoice(e.target.value)}>
            <optgroup label={tr('A4 prints')}>
              {Object.entries(rates.A4).map(([ink,rate])=><option key={ink} value={ink}>A4 · {tr(ink==='B&W'?'Black & white':'Colour')} · ₹{rate} {tr('per page')}</option>)}
            </optgroup>
            <optgroup label={tr('Photo packs')}>
              {photoPacks.map(p=><option key={p.copies} value={'pack-'+p.copies}>{tr('Photo copies')} · {p.copies} · ₹{p.price}</option>)}
            </optgroup>
            <optgroup label={tr('Other sizes')}>
              <option>A5</option><option>Legal</option><option>4 × 6 photo</option><option value="Ask shop">{tr('Ask shop')}</option>
            </optgroup>
          </select>
        </label>
        {!pack && <>
          <label>{tr(photo?'Photos':'Pages per copy')}<input className={input} name="pages" type="number" min="1" max="99999" step="1" required inputMode="numeric" value={pages} onChange={e=>setPages(e.target.value)}/></label>
          <label>{tr('Copies')}<input className={input} name="copies" type="number" min="1" max="999" step="1" required inputMode="numeric" value={copies} onChange={e=>setCopies(e.target.value)}/></label>
          {!photo && <label>{tr('Print sides')}<select className={input} name="side" value={side} onChange={e=>setSide(e.target.value)}>
            <option value="Single-sided">{tr('One side')}</option><option value="Double-sided">{tr('Both sides')}</option>
          </select></label>}
          {!standard && <label>{tr('Print colour')}<select className={input} name="ink" value={customInk} onChange={e=>setCustomInk(e.target.value)}>
            <option value="B&W">{tr('Black & white')}</option><option value="Colour">{tr('Colour')}</option>
          </select></label>}
        </>}
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">{tr('Send the message first. Then tap the paperclip or + in WhatsApp and choose Document to attach your PDF or photo. This site stores no print files.')}</p>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <a href="https://wa.me/919641570914" rel="noreferrer" className="underline">{tr('Direct chat')} · +91 96415 70914</a>
        <span className="text-xs">{tr('The shop will confirm the final price before printing.')}</span>
      </div>
      <div className="flex flex-col gap-3 rounded-xl bg-emerald-50 p-4 text-emerald-950 sm:flex-row sm:items-center dark:bg-emerald-950 dark:text-emerald-100">
        <div role="status" aria-live="polite" aria-atomic="true" className="flex flex-1 flex-wrap items-center justify-between gap-2">
          <div><strong>{tr('Estimated cost')}</strong>
            <p className="text-sm">{pack ? <>{tr('Photo copies')} · {pack.copies}</> : quote ? <>
              {pages} × {copies}{quote.rate && <> × ₹{quote.rate}</>} · {quote.sheets} {tr('paper sheets')}
            </> : tr('Enter valid pages and copies.')}</p>
          </div>
          <output className="text-3xl font-bold tabular-nums">{total!=null?'₹'+total.toLocaleString('en-IN'):quote?tr('Ask shop'):'—'}</output>
        </div>
        <button disabled={!pack && !quote} type="submit" className="min-h-11 rounded-xl bg-emerald-700 px-5 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">{tr('Open WhatsApp')} ↗</button>
      </div>
    </form>
  </details>;
}
