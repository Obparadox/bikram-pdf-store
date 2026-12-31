import { ShareButton } from '../ShareButton';
import { OfferArtwork } from './OfferArtwork';
import { OfferDialog } from './OfferDialog';
import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Gift, TicketPercent, ArrowRight, Search } from 'lucide-react';
import type { HomepageBannerRecord } from '../../data/storeData';
import { OfferSlider } from './OfferSlider';
import { offersHub, offerUrl, homeOffers, latestFirst } from '../../data/referrals';
import { useTranslate } from '../../language';
import { activeReferrals } from '../../utils/homepageCatalog';

const linkProps = { target:'_blank', rel:'sponsored nofollow noopener noreferrer' };

export function OfferCard({post, preview=false, initialOpen=false, directory=false}:{post:HomepageBannerRecord;preview?:boolean;initialOpen?:boolean;directory?:boolean}) {
  const tr = useTranslate();
  const [copied,setCopied] = useState('');
  const href = offerUrl(post.ctaDestination);
  const code = post.subtitle.trim();
  const [open,setOpen] = useState(initialOpen);
  const offerId=post.bannerId;
  const track=(event:'Open'|'Click')=>{
    if(preview || !href)return;
    void import('../../utils/recordOffer').then(({recordOffer})=>
      recordOffer(offerId,directory ? (event==='Open'?'pageOpen':'pageClick') : (event==='Open'?'homeOpen':'homeClick'))
    ).catch(()=>{});
  };
  useEffect(()=>{if(open)track('Open');},[open,offerId]);
  useEffect(()=>{
    if (!copied) return;
    const timer = setTimeout(()=>setCopied(''),2500);
    return ()=>clearTimeout(timer);
  },[copied]);
  if (!href && !preview) return null;
  const copyButton = (code && <button type="button" className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-dashed border-indigo-400 px-3 py-2 text-sm" onClick={async()=>{
      try { await navigator.clipboard.writeText(code); setCopied(tr("Copied")); }
      catch { setCopied(tr("Select the code to copy it manually.")); }
    }}>
      <code className="select-all break-all font-bold">{code}</code>
      {copied === tr("Copied") ? <Check size={15}/> : <Copy size={15}/>}
      <span aria-live="polite">{copied || tr("Copy code")}</span>
    </button>);
  const share = !preview && <ShareButton kind="offer" id={post.bannerId} title={post.title}/>;
  const claim = /^view offer$/i.test((post.ctaLabel || "View offer").trim()) ? tr("Claim Now") : tr(post.ctaLabel);
  const visit = (
    <a {...linkProps} onClick={()=>track('Click')} onAuxClick={e=>{if(e.button===1)track('Click');}} aria-label={claim + " · " + post.title} href={preview ? undefined : href} aria-disabled={preview || undefined}
       className="flex-1 inline-flex items-center justify-center text-center gap-1 rounded-lg px-2 py-2.5 text-sm font-semibold text-white bg-indigo-700 hover:bg-indigo-800">
      {claim} <ArrowUpRight size={17} aria-hidden="true"/>
    </a>
  );
  return <article className="min-w-0 snap-start flex flex-col items-start gap-3 rounded-2xl p-3 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white break-words">
    <button type="button" onClick={()=>setOpen(true)} aria-haspopup="dialog" aria-label={tr("View Offer")+' · '+post.title} className="w-full cursor-pointer rounded-xl hover:brightness-110">
      <OfferArtwork title={post.title} url={post.imageUrl}/>
    </button>
    <div className="w-full flex-wrap text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
      <TicketPercent size={14} aria-hidden="true"/>{tr("Affiliate link")}<span className="ml-auto">{share}</span>
    </div>
    <h3 className="font-bold text-base leading-snug max-w-full">{post.title}</h3>
    {post.offerDetails?.reward && <p className="rounded-lg px-2 py-1 bg-emerald-50 text-emerald-900 text-sm font-bold max-w-full">{post.offerDetails.reward}</p>}
    {post.description && <p className="line-clamp-2 text-sm max-w-full text-slate-600 dark:text-slate-300">{post.description}</p>}
    {post.endAt && Number.isFinite(Date.parse(post.endAt)) && <p className="text-xs font-semibold">{tr("Ends")} · {new Date(post.endAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})} IST</p>}
    {copyButton}
    <div className="mt-auto flex w-full flex-wrap gap-2">
      <button type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)}
        className="flex-1 rounded-lg px-2 py-2.5 text-sm font-semibold border border-indigo-400 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-950 cursor-pointer">{tr("View Offer")}</button>
      {visit}
    </div>
    {href && <small className="max-w-full break-all text-slate-500 dark:text-slate-400">{new URL(href).hostname}</small>}
    {open && <OfferDialog post={post} onDismiss={()=>setOpen(false)}>{copyButton}<div className="flex w-full gap-2 items-center">{visit}{share}</div></OfferDialog>}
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
  const [slider,setSlider] = useState(false);
  const offers = activeReferrals(posts,now);
  const sorted = order === 'latest' ? latestFirst(offers) : order==='ending' ?
    offers.filter(p=>p.endAt && Date.parse(p.endAt)<=now+7*86400000).sort((a,b)=>Date.parse(a.endAt!)-Date.parse(b.endAt!)) : offers;
  const shown = fullPage ? sorted.filter(p=>[p.title,p.description,p.subtitle,p.offerDetails?.reward].join(' ').toLowerCase().includes(query.trim().toLowerCase())) : homeOffers(offers);
  const [requested,setRequested] = useState(()=>fullPage && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('offer') : null);
  useEffect(()=>{
    if (requested && offers.some(p=>p.bannerId===requested)) setRequested(null);
  },[requested,offers]);
  const cards = shown.map(post=><OfferCard directory={fullPage} initialOpen={post.bannerId===requested} post={post} key={post.bannerId}/>);
  return <section id="offers" aria-labelledby="offers-heading" data-tone="offers" className={(fullPage?'bg-indigo-50 dark:bg-slate-950':'festive-strip')+' scroll-mt-48 rounded-2xl overflow-hidden border border-indigo-200 dark:border-indigo-900'}>
    <div className="flex flex-wrap items-center gap-4 bg-black/55 text-white px-4 py-3 sm:px-5">
      <span className="grid place-items-center w-12 h-12 rounded-2xl bg-amber-300 text-indigo-950"><Gift size={26} aria-hidden="true"/></span>
      <div className="flex-1 min-w-[min(100%,15rem)]">
        <Heading id="offers-heading" className="font-editorial text-2xl font-semibold">{fullPage ? tr("All offers") : tr("Top & new offers")}</Heading>
        <p className="text-xs mt-1 text-indigo-100"><a {...linkProps} href={offersHub} className="underline underline-offset-2">{tr("View all offers on Bitly")}</a></p>
        <p className="text-xs mt-1 leading-relaxed text-indigo-100">{tr("Bikram PDF may earn a referral reward. Check the provider’s terms before signing up.")}</p>
        <p className="text-xs mt-1 text-indigo-200">{tr("We count offer opens and clicks without customer IDs.")}</p>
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
        <option value="ending">{tr("Ending within 7 days")}</option>
      </select>
      <button type="button" aria-pressed={slider} onClick={()=>setSlider(value=>!value)}
        className="rounded-lg bg-indigo-700 text-white px-4 py-3 text-sm font-semibold">
        {slider ? tr("Grid view") : tr("Slider view")}
      </button>
      <span role="status" className="text-sm font-semibold">{shown.length} / {offers.length}</span>
    </div>}
    {requested && state==='ready' && !offers.some(p=>p.bannerId===requested) && <p role="status" className="p-4">{tr("This offer is unavailable.")}</p>}
    {shown.length > 0 ? (
      fullPage && !slider
        ? <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4">{cards}</div>
        : <OfferSlider key={query+order} count={shown.length}>{cards}</OfferSlider>
    ) : fullPage && <p className="p-5 text-sm" role="status">
      {state === 'loading' ? tr("Loading offers…") : state === 'error' ? tr("Could not load offers. Try the Bitly link above.") : tr("No matching offers.")}
    </p>}
  </section>;
}
