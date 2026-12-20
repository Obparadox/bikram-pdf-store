import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Gift, TicketPercent, ArrowRight, Search } from 'lucide-react';
import type { HomepageBannerRecord } from '../../data/storeData';
import { isReferral, offersHub, offerUrl, homeOffers, latestFirst } from '../../data/referrals';
import { useTranslate } from '../../language';
import { filterActiveScheduledBanners } from '../../utils/homepageCatalog';

const linkProps = { target:'_blank', rel:'sponsored nofollow noopener noreferrer' };

export function OfferCard({post, preview=false}:{post:HomepageBannerRecord;preview?:boolean}) {
  const tr = useTranslate();
  const [copied,setCopied] = useState('');
  const href = offerUrl(post.ctaDestination);
  const code = post.subtitle.trim();
  const accent = ['bg-blue-100 text-blue-900','bg-fuchsia-100 text-fuchsia-900','bg-emerald-100 text-emerald-900','bg-amber-100 text-amber-900','bg-indigo-100 text-indigo-900'][post.title.charCodeAt(0)%5];
  const initials = post.title.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
  useEffect(()=>{
    if (!copied) return;
    const timer = setTimeout(()=>setCopied(''),2500);
    return ()=>clearTimeout(timer);
  },[copied]);
  if (!href && !preview) return null;
  return <article className="min-w-0 snap-start flex flex-col items-start gap-3 rounded-xl p-4 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white break-words">
    {offerUrl(post.imageUrl) && <img loading="lazy" alt="" referrerPolicy="no-referrer" src={offerUrl(post.imageUrl)} className="w-full h-32 rounded-lg object-contain" />}
    <div className="flex gap-2 items-center w-full">
      <span aria-hidden="true" className={'shrink-0 w-10 h-10 rounded-xl grid place-items-center font-bold '+accent}>{initials}</span>
      <div className="min-w-0">
        <h3 className="font-bold text-base leading-snug">{post.title}</h3>
        <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
          <TicketPercent size={13} aria-hidden="true"/>{tr("Affiliate link")}
        </div>
      </div>
    </div>
    {post.description && <p className="text-sm max-w-full text-slate-600 dark:text-slate-300">{post.description}</p>}
    {code && <button type="button" className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-dashed border-indigo-400 px-3 py-2 text-sm" onClick={async()=>{
      try { await navigator.clipboard.writeText(code); setCopied(tr("Copied")); }
      catch { setCopied(tr("Select the code to copy it manually.")); }
    }}>
      <code className="select-all break-all font-bold">{code}</code>
      {copied === tr("Copied") ? <Check size={15}/> : <Copy size={15}/>}
      <span aria-live="polite">{copied || tr("Copy code")}</span>
    </button>}
    <a {...linkProps} aria-label={tr(post.ctaLabel) + " · " + post.title} href={preview ? undefined : href} aria-disabled={preview || undefined}
       className="mt-auto max-w-full inline-flex items-center gap-2 font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">
      {tr(post.ctaLabel)} <ArrowUpRight size={17} aria-hidden="true"/>
    </a>
    {href && <small className="max-w-full break-all text-slate-500 dark:text-slate-400">{new URL(href).hostname}</small>}
  </article>;
}

export function ReferralOffers({posts,fullPage=false,state='ready'}:{
  posts:HomepageBannerRecord[]; fullPage?:boolean; state?:'loading'|'ready'|'error'
}) {
  const [query,setQuery] = useState('');
  const [order,setOrder] = useState('priority');
  const Heading = fullPage ? 'h1' : 'h2';
  const tr = useTranslate();
  const [now,setNow] = useState(Date.now);
  useEffect(()=>{
    const timer = setInterval(()=>setNow(Date.now()),30000);
    return ()=>clearInterval(timer);
  },[]);
  const seen = new Set<string>();
  const offers = filterActiveScheduledBanners(posts.filter(isReferral),now).filter(p=>{
    const href = offerUrl(p.ctaDestination);
    if (!href || seen.has(href)) return false;
    seen.add(href);
    return true;
  });
  const sorted = order === 'latest' ? latestFirst(offers) : offers;
  const shown = fullPage ? sorted.filter(p=>[p.title,p.description,p.subtitle].join(' ').toLowerCase().includes(query.trim().toLowerCase())) : homeOffers(offers);
  return <section id="offers" aria-labelledby="offers-heading" className="scroll-mt-48 rounded-2xl overflow-hidden border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-slate-950">
    <div className="flex flex-wrap items-center gap-4 bg-indigo-950 text-white p-5 sm:p-7">
      <span className="grid place-items-center w-12 h-12 rounded-2xl bg-amber-300 text-indigo-950"><Gift size={26} aria-hidden="true"/></span>
      <div className="flex-1 min-w-[min(100%,15rem)]">
        <Heading id="offers-heading" className="font-editorial text-2xl font-semibold">{fullPage ? tr("All offers") : tr("Top & new offers")}</Heading>
        <p className="text-sm mt-1 text-indigo-100"><a {...linkProps} href={offersHub} className="underline underline-offset-2">{tr("View all offers on Bitly")}</a></p>
        <p className="text-xs mt-2 leading-relaxed text-indigo-100">{tr("Bikram PDF may earn a referral reward. Check the provider’s terms before signing up.")}</p>
      </div>
      {!fullPage && <a href="./offers.html" className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-indigo-950 font-bold px-5 py-3 text-sm">
        {tr("View all offers")} <ArrowRight size={18} aria-hidden="true"/>
      </a>}
    </div>
    {fullPage && <div className="flex flex-wrap gap-3 px-4 pt-4 items-center">
      <label className="flex flex-1 min-w-[min(100%,14rem)] items-center gap-2 rounded-lg px-3 bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700">
        <Search size={17} aria-hidden="true"/>
        <input type="search" aria-label={tr("Search apps or codes")} placeholder={tr("Search apps or codes")} value={query} onChange={e=>setQuery(e.target.value)} className="w-full min-w-0 py-3 bg-transparent text-sm"/>
      </label>
      <select aria-label={tr("Sort offers")} value={order} onChange={e=>setOrder(e.target.value)} className="rounded-lg p-3 text-sm bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700">
        <option value="priority">{tr("Featured first")}</option>
        <option value="latest">{tr("Newest first")}</option>
      </select>
      <span role="status" className="text-sm font-semibold">{shown.length} / {offers.length}</span>
    </div>}
    {shown.length > 0 ? <div className={fullPage
      ? "grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4"
      : "grid grid-flow-col auto-cols-[82%] sm:auto-cols-[42%] lg:auto-cols-[28%] xl:grid-flow-row xl:grid-cols-5 gap-3 p-4 overflow-x-auto snap-x snap-mandatory scroll-px-4"}>
      {shown.map(post=><OfferCard post={post} key={post.bannerId}/>)}
    </div> : fullPage && <p className="p-5 text-sm" role="status">
      {state === 'loading' ? tr("Loading offers…") : state === 'error' ? tr("Could not load offers. Try the Bitly link above.") : tr("No matching offers.")}
    </p>}
  </section>;
}
