import { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { useTranslate } from '../language';

type Item = { kind: 'offer' | 'book' | 'service' | 'tool'; id: string }
  | { kind: 'printer'; id: 'a4-photo-print.html' | 'passport-photo-print.html' | 'pmjay-card-printer.html' };

export function publicLink(item: Item, current: string) {
  const url = new URL(item.kind === 'printer' ? item.id : item.kind === 'offer' ? './offers.html' : './', current);
  if (item.kind !== 'printer') url.searchParams.set(item.kind, item.id);
  return url.href;
}

export function ShareButton(props: Item & { title: string }) {
  const tr = useTranslate();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2400);
    return () => clearTimeout(timer);
  }, [copied]);
  return <button type="button" aria-label={tr("Share") + ' · ' + props.title}
    className="inline-flex self-start items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 dark:hover:bg-indigo-900 cursor-pointer"
    onClick={async event => {
      event.stopPropagation();
      const url = publicLink(props, window.location.href);
      if (navigator.share) {
        try { await navigator.share({ title: props.title, text: props.title, url }); return; }
        catch (error) { if ((error as Error)?.name === 'AbortError') return; }
      }
      try { await navigator.clipboard.writeText(url); setCopied(true); }
      catch { window.prompt(tr("Copy link"), url); }
    }}>
    {copied ? <Check size={15}/> : <Share2 size={15}/>}
    <span aria-live="polite">{copied ? tr("Copied") : tr("Share")}</span>
  </button>;
}
