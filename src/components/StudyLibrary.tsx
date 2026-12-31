import { LibraryRewards } from './PdfRewards';
import { useState } from 'react';
import { Library, GraduationCap, Bookmark, Search, X } from 'lucide-react';
import type { BookItem,OrderRecord } from '../data/storeData';
import { collectionsFor, exams, purchasedTitles } from '../utils/library';
import { useTranslate } from '../language';
import { BookCover } from './BookCover';

type Props = {
  books: BookItem[]; free: BookItem[]; saved: BookItem[]; recent: BookItem[];
  uid?: string; orders: OrderRecord[]; onOpen:(id:string)=>void; onDownloads:()=>void;
  onSave:(id:string)=>void; onSignIn:()=>void; onFree:(book:BookItem)=>void; busy:string|null;
};

export function StudyLibrary({books,free,saved,recent,uid,orders,onOpen,onDownloads,onSave,onSignIn,onFree,busy}:Props) {
  const tr = useTranslate();
  const [panel,show] = useState('');
  const [shelf,select] = useState('All');
  const [exam,choose] = useState('All');
  const [query,search] = useState('');
  const [freeOnly,filterFree] = useState(false);
  const [limit,expand] = useState(6);
  const library = panel==='My Library';
  const pill = (active:boolean)=>'rounded-full border px-3 py-2 text-xs font-semibold cursor-pointer '+(active?'bg-indigo-700 text-white border-indigo-700':'border-slate-300 dark:border-slate-600 hover:border-indigo-500');
  const action = 'rounded-lg px-3 py-2 text-xs font-semibold bg-indigo-700 text-white hover:bg-indigo-800 cursor-pointer';
  function reset(){search('');expand(6);filterFree(false);choose('All');select('All');}
  function contents(){
    const byId = new Map(books.map(b=>[b.id,b]));
    const purchases = purchasedTitles(orders,uid);
    const purchased = Array.from(purchases.keys()).flatMap(id=>byId.get(id)??[]);
    const savedIds = new Set(saved.map(b=>b.id));
    const all = [...new Map([...purchased,...saved,...recent,...free].map(b=>[b.id,b])).values()];
    const lists:Record<string,BookItem[]> = {All:all,Purchased:purchased,Saved:saved,'Recently viewed':recent,'Free PDFs':free};
    const groups = new Map(books.map(b=>[b.id,collectionsFor(b)]));
    const source = library ? lists[shelf] : books.filter(b=>groups.get(b.id)?.length);
    const matches = source.filter(b=>{
      const tags = groups.get(b.id) || [];
      return (exam==='All'||tags.includes(exam)) && (!freeOnly||b.accessType==='free') &&
        [b.title,b.author,b.language,b.category,...tags,...(b.tags||[]),...(b.examRelevance||[])].join(' ').toLowerCase().includes(query.trim().toLowerCase());
    });
    return <div id="study-list" className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-editorial text-xl font-bold mr-auto">{tr(panel)}</h2>
        {library && <button type="button" className={action} onClick={uid?onDownloads:onSignIn}>{tr(uid?'My PDF Downloads':'Sign in with Google')}</button>}
        <button type="button" aria-label={tr('Close collections')} onClick={()=>show('')} className="p-2 cursor-pointer"><X size={19}/></button>
      </div>
      {library && uid && <LibraryRewards key={uid} uid={uid} books={books} open={onOpen}/>}
      {library && <div className="flex flex-wrap gap-2">
        {Object.entries(lists).map(([label,list])=><button key={label} type="button" className={pill(shelf===label)}
          aria-pressed={shelf===label} onClick={()=>{reset();select(label);}}>{tr(label)} · {list.length}</button>)}
      </div>}
      {library && purchases.size>purchased.length && <p className="text-sm">{tr("Older purchases are available in My PDF Downloads.")}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 rounded-xl px-3 py-2 border border-slate-300 dark:border-slate-600 flex-1 min-w-[min(100%,14rem)]">
          <Search size={17}/><input type="search" value={query} aria-label={tr("Search this collection")} placeholder={tr("Search this collection")}
            className="min-w-0 w-full bg-transparent text-sm" onChange={e=>{search(e.target.value);expand(6);}}/>
        </label>
        {(!library || shelf!=='Free PDFs') && <label className="text-sm flex gap-2 items-center"><input type="checkbox" checked={freeOnly} onChange={e=>{filterFree(e.target.checked);expand(6);}}/>{tr("Free PDFs")}</label>}
      </div>
      <div className="flex flex-wrap gap-2">
        {['All',...exams.map(e=>e.name)].map(label=>{
          const count = label==='All'?source.length:source.filter(b=>groups.get(b.id)?.includes(label)).length;
          if(library && !count && label!==exam) return null;
          return <button type="button" key={label} className={pill(exam===label)} aria-pressed={exam===label}
            onClick={()=>{choose(label);expand(6);}}>{tr(label==='All'?'All collections':label)} · {count}</button>;
        })}
      </div>
      <p role="status" className="text-xs font-medium">{tr("Matching books")} · {matches.length}</p>
      {!matches.length && <div className="text-sm flex flex-wrap items-center gap-3">
        {tr(library && shelf==='Purchased' && !uid ? 'Sign in to see your purchases.' : 'No books in this selection.')}
        <button type="button" className={pill(false)} onClick={reset}>{tr("Reset filters")}</button>
        <button type="button" className={action} onClick={()=>{show('');document.getElementById('catalogSection')?.scrollIntoView();}}>{tr("Browse Catalogue")}</button>
      </div>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {matches.slice(0,limit).map(b=><article key={b.id} className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3">
          <BookCover book={b} size="xs"/>
          <div className="flex-1 min-w-0">
            <button type="button" className="font-bold text-left text-sm break-words hover:underline cursor-pointer" onClick={()=>onOpen(b.id)}>{b.title}</button>
            <p className="my-1 text-xs text-slate-600 dark:text-slate-300">{[purchases.has(b.id)?tr('Purchased'):b.accessType==='free'?tr('FREE'):'₹'+b.price,b.language,b.pages+' '+tr('pages')].filter(Boolean).join(' · ')}</p>
            <div className="flex items-center flex-wrap gap-2 mt-2">
              {purchases.has(b.id)?<button type="button" className={action} onClick={onDownloads}>{tr("My PDF Downloads")}</button>
                :b.accessType==='free'?<button type="button" className={action} disabled={busy===b.id} onClick={()=>onFree(b)}>{tr(busy===b.id?'Preparing...':'Download Free PDF')}</button>
                :<button type="button" className={action} onClick={()=>onOpen(b.id)}>{tr('View book')}</button>}
              <button type="button" className="p-2 rounded-lg border cursor-pointer" aria-label={tr('Save to Wishlist')+' · '+b.title} aria-pressed={savedIds.has(b.id)} onClick={()=>onSave(b.id)}><Bookmark size={16} fill={savedIds.has(b.id)?'currentColor':'none'}/></button>
            </div>
          </div>
        </article>)}
      </div>
      {limit<matches.length && <button type="button" className={action} onClick={()=>expand(limit+6)}>{tr('Show more books')}</button>}
    </div>;
  }
  return <section className="rounded-2xl border border-indigo-200 bg-white dark:border-indigo-900 dark:bg-slate-900 overflow-hidden">
    <div className="grid grid-cols-2 gap-1 p-1 bg-indigo-50 dark:bg-slate-800">
      {['My Library','Exam collections'].map((label,i)=>{
        const Icon=i?GraduationCap:Library;
        return <button id={i?'study-exams':'study-library'} key={label} type="button" aria-expanded={panel===label} onClick={()=>{reset();show(panel===label?'':label);}}
          className={'scroll-mt-44 flex items-center justify-center gap-2 px-2 py-3 rounded-xl font-semibold text-sm cursor-pointer '+(panel===label?'bg-indigo-700 text-white':'text-indigo-900 dark:text-indigo-100 hover:bg-white dark:hover:bg-slate-700')}>
          <Icon size={20} className="shrink-0"/>{tr(label)}
        </button>;
      })}
    </div>
    {panel && contents()}
  </section>;
}
