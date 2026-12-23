import { useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import { useTranslate } from '../language';
import { printChat } from '../utils/printChat';

export function PrintDesk({expanded = false}: {expanded?: boolean}) {
  const tr = useTranslate();
  const [paper,setPaper] = useState('A4');
  const input = 'mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white';
  return <details id="printDesk" open={expanded} className="group scroll-mt-32 rounded-2xl border border-emerald-200 bg-white text-slate-900 dark:border-emerald-900 dark:bg-slate-900 dark:text-white">
    <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl bg-emerald-800 px-4 py-3 font-semibold text-white">
      <Printer size={22} aria-hidden="true"/>{tr('Send files for printing')}
      <ChevronDown className="ml-auto shrink-0 group-open:rotate-180" aria-hidden="true"/>
    </summary>
    <form className="space-y-4 p-4 sm:p-5" onSubmit={event=>{
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      window.location.assign(printChat({copies:String(values.get('copies')), paper,
        ink:String(values.get('ink')), side:String(values.get('side'))}));
    }}>
      <div className="grid grid-cols-2 gap-3 text-sm font-semibold md:grid-cols-4">
        <label>{tr('Copies')}<input className={input} name="copies" type="number" min="1" max="999" step="1" required inputMode="numeric" defaultValue="1"/></label>
        <label>{tr('Paper size')}<select className={input} name="paper" value={paper} onChange={event=>setPaper(event.target.value)}>
          <option>A4</option><option>A5</option><option>Legal</option><option>4 × 6 photo</option><option value="Ask shop">{tr('Ask shop')}</option>
        </select></label>
        <label>{tr('Print colour')}<select className={input} name="ink">
          <option value="B&W">{tr('Black & white')}</option><option value="Colour">{tr('Colour')}</option>
        </select></label>
        {paper!=='4 × 6 photo' && <label>{tr('Print sides')}<select className={input} name="side">
          <option value="Single-sided">{tr('One side')}</option><option value="Double-sided">{tr('Both sides')}</option>
        </select></label>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="min-h-11 rounded-xl bg-emerald-700 px-5 py-2 font-semibold text-white hover:bg-emerald-800">{tr('Open WhatsApp')} ↗</button>
        <a href="https://wa.me/919641570914" rel="noreferrer" className="text-sm underline">{tr('Direct chat')} · +91 96415 70914</a>
      </div>
      <p className="max-w-3xl text-sm leading-relaxed">{tr('Send the message first. Then tap the paperclip or + in WhatsApp and choose Document to attach your PDF or photo. This site stores no print files.')}</p>
    </form>
  </details>;
}
