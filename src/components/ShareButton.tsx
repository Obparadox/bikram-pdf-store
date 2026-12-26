import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Mail, MessageCircle, Send, Share2, X } from 'lucide-react';
import { useTranslate } from '../language';

type Item = { kind: 'offer' | 'book' | 'service' | 'tool'; id: string }
  | { kind: 'printer'; id: 'a4-photo-print.html' | 'passport-photo-print.html' | 'pmjay-card-printer.html' | 'frame-studio.html' };

export function publicLink(item: Item, current: string) {
  const pages: string[] = import.meta.env.VITE_STORE_PAGES || [];
  if (item.kind!=='printer' && pages.includes(item.kind+':'+item.id))
    return new URL('./'+item.kind+'-'+item.id+'.html',current).href;
  const url = new URL(item.kind === 'printer' ? item.id : item.kind === 'offer' ? './offers.html' : './', current);
  if (item.kind !== 'printer') url.searchParams.set(item.kind, item.id);
  return url.href;
}

export function shareLinks(title: string, url: string) {
  const message = encodeURIComponent(title + '\n' + url);
  return {
    whatsapp: 'https://wa.me/?text=' + message,
    telegram: 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(title),
    email: 'mailto:?subject=' + encodeURIComponent(title.replace(/[\r\n]+/g,' ')) + '&body=' + message,
  };
}

function ShareDialog({ title, url, dismiss }: { title: string; url: string; dismiss: () => void }) {
  const tr = useTranslate();
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState('');
  const links = shareLinks(title, url);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const action = 'flex items-center gap-3 p-3 rounded-xl bg-slate-100 hover:bg-indigo-100 dark:bg-slate-800 dark:hover:bg-indigo-900 cursor-pointer';
  return <dialog ref={dialog} aria-label={tr("Share") + ' · ' + title}
    className="m-auto w-[min(92vw,24rem)] max-h-[90dvh] overflow-auto rounded-2xl bg-white text-slate-900 dark:bg-slate-900 dark:text-white backdrop:bg-slate-950/65 shadow-xl text-left normal-case tracking-normal"
    onClose={e=>{e.stopPropagation(); if (!e.currentTarget.open) dismiss();}}
    onKeyDown={e=>e.stopPropagation()}
    onClick={e=>{e.stopPropagation(); if(e.target===e.currentTarget) dialog.current?.close();}}>
    <div className="p-5 text-sm font-semibold">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">{tr("Share")}</h2>
        <button type="button" className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700" aria-label={tr("Close sharing")} onClick={()=>dialog.current?.close()}><X size={20}/></button>
      </div>
      <p className="mb-4 break-words text-slate-600 dark:text-slate-300">{title}</p>
      <div className="grid gap-2">
        <a className={action} href={links.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle className="text-emerald-600" size={20}/>WhatsApp</a>
        <a className={action} href={links.telegram} target="_blank" rel="noopener noreferrer"><Send className="text-sky-500" size={20}/>Telegram</a>
        <a className={action} href={links.email}><Mail size={20}/>{tr("Email")}</a>
        <button type="button" className={action} onClick={async()=>{
          try { await navigator.clipboard.writeText(url); setStatus(tr("Copied")); }
          catch { window.prompt(tr("Copy link"), url); }
        }}>{status===tr("Copied") ? <Check size={20}/> : <Copy size={20}/>}{tr("Copy link")}</button>
        {typeof navigator !== 'undefined' && typeof navigator.share === 'function' &&
          <button type="button" className={action} onClick={async()=>{
            setStatus('');
            try { await navigator.share({title, text:title, url}); dialog.current?.close(); }
            catch (error) { if ((error as Error)?.name !== 'AbortError') setStatus(tr("Choose a sharing option above.")); }
          }}><Share2 size={20}/>{tr("More apps")}</button>}
      </div>
      <p role="status" className="mt-2 text-indigo-700 dark:text-indigo-300">{status}</p>
    </div>
  </dialog>;
}

export function ShareButton(props: Item & { title: string }) {
  const tr = useTranslate();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" aria-haspopup="dialog" aria-label={tr("Share") + ' · ' + props.title}
      className="inline-flex self-start items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 dark:hover:bg-indigo-900 cursor-pointer"
      onClick={event => {event.stopPropagation(); setOpen(true);}}>
      <Share2 size={15}/>{tr("Share")}
    </button>
    {open && <ShareDialog title={props.title} url={publicLink(props,window.location.href)} dismiss={()=>setOpen(false)}/>}
  </>;
}
