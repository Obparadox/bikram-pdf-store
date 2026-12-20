import { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Gift, TicketPercent } from 'lucide-react';
import type { HomepageBannerRecord } from '../../data/storeData';
import { isReferral, offersHub, offerUrl } from '../../data/referrals';
import { useTranslate } from '../../language';
import { filterActiveScheduledBanners } from '../../utils/homepageCatalog';

const linkProps = { target:'_blank', rel:'sponsored nofollow noopener noreferrer' };

export function OfferCard({post, preview=false}:{post:HomepageBannerRecord;preview?:boolean}) {
  const tr = useTranslate();
  const [copied,setCopied] = useState('');
  const href = offerUrl(post.ctaDestination);
  const code = post.subtitle.trim();
  useEffect(()=>{
    if (!copied) return;
    const timer = setTimeout(()=>setCopied(''),2500);
    return ()=>clearTimeout(timer);
  },[copied]);
  if (!href && !preview) return null;
  return <article className="min-w-0 flex flex-col items-start gap-3 rounded-xl p-4 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white break-words">
    {offerUrl(post.imageUrl) && <img loading="lazy" alt="" referrerPolicy="no-referrer" src={offerUrl(post.imageUrl)} className="w-full h-32 rounded-lg object-contain" />}
    <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
      <TicketPercent size={16} aria-hidden="true"/>{tr("Affiliate link")}
    </div>
    <h3 className="font-bold text-lg max-w-full">{post.title}</h3>
    {post.description && <p className="text-sm max-w-full text-slate-600 dark:text-slate-300">{post.description}</p>}
    {code && <button type="button" className="inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-dashed border-indigo-400 px-3 py-2 text-sm" onClick={async()=>{
      try { await navigator.clipboard.writeText(code); setCopied(tr("Copied")); }
      catch { setCopied(tr("Select the code to copy it manually.")); }
    }}>
      <code className="select-all break-all font-bold">{code}</code>
      {copied ? <Check size={15}/> : <Copy size={15}/>}
      <span aria-live="polite">{copied || tr("Copy code")}</span>
    </button>}
    <a {...linkProps} href={preview ? undefined : href} aria-disabled={preview || undefined}
       className="mt-auto max-w-full inline-flex items-center gap-2 font-semibold text-indigo-700 dark:text-indigo-300 hover:underline">
      {tr(post.ctaLabel)} <ArrowUpRight size={17} aria-hidden="true"/>
    </a>
    {href && <small className="max-w-full break-all text-slate-500 dark:text-slate-400">{new URL(href).hostname}</small>}
  </article>;
}

export function ReferralOffers({posts}:{posts:HomepageBannerRecord[]}) {
  const tr = useTranslate();
  const [now,setNow] = useState(Date.now);
  useEffect(()=>{
    const timer = setInterval(()=>setNow(Date.now()),30000);
    return ()=>clearInterval(timer);
  },[]);
  const offers = filterActiveScheduledBanners(posts.filter(isReferral),now).filter(p=>offerUrl(p.ctaDestination));
  return <section id="offers" aria-labelledby="offers-heading" className="scroll-mt-48 rounded-2xl overflow-hidden border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-slate-950">
    <div className="flex flex-wrap items-center gap-4 bg-indigo-950 text-white p-5 sm:p-7">
      <span className="grid place-items-center w-12 h-12 rounded-2xl bg-amber-300 text-indigo-950"><Gift size={26} aria-hidden="true"/></span>
      <div className="flex-1 min-w-[min(100%,15rem)]">
        <h2 id="offers-heading" className="font-editorial text-2xl font-semibold">{tr("Offers & Referrals")}</h2>
        <p className="text-sm mt-1 text-indigo-100">{tr("Explore apps like Google Pay, Meesho and PhonePe.")}</p>
        <p className="text-xs mt-2 leading-relaxed text-indigo-100">{tr("Bikram PDF may earn a referral reward. Check the provider’s terms before signing up.")}</p>
      </div>
      <a {...linkProps} href={offersHub} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-300 hover:bg-amber-200 text-indigo-950 font-bold px-5 py-3 text-sm">
        {tr("View all offers on Bitly")} <ArrowUpRight size={18} aria-hidden="true"/>
      </a>
    </div>
    {offers.length > 0 && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
      {offers.map(post=><OfferCard post={post} key={post.bannerId}/>)}
    </div>}
  </section>;
}
