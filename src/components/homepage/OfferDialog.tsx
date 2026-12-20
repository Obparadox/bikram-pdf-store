import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { HomepageBannerRecord } from '../../data/storeData';
import { useTranslate } from '../../language';
import { OfferArtwork } from './OfferArtwork';

export function lines(text='') {
  return text.split(/\r?\n/).map(row=>row.trim().replace(/^(?:[-*•]|\d+[.)])\s+/,'')).filter(Boolean);
}

export function OfferDialog({post,children,onDismiss}:{post:HomepageBannerRecord;children:ReactNode;onDismiss:()=>void}) {
  const tr = useTranslate();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog = ref.current!;
    const previous = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return ()=>{dialog.close(); document.body.style.overflow = previous;};
  },[]);
  const d = post.offerDetails;
  const steps = lines(d?.steps);
  const terms = lines(d?.terms);
  if (!steps.length) {
    steps.push(tr("Open the offer and check eligibility on the provider’s page."));
    if (post.subtitle) steps.push(tr("If prompted, enter the referral code shown here."));
    steps.push(tr("Follow the provider’s instructions and check when any reward will be credited."));
  }
  if (!terms.length) terms.push(tr("Check eligibility, fees and renewal terms before paying. Rewards are not guaranteed."));
  return <dialog ref={ref} aria-labelledby="offer-title" onClose={onDismiss}
    onClick={e=>{if(e.target===e.currentTarget) ref.current?.close();}}
    className="m-auto p-0 w-[min(94vw,34rem)] max-h-[90dvh] overflow-y-auto rounded-2xl bg-white text-slate-900 dark:bg-slate-900 dark:text-white backdrop:bg-slate-950/75 shadow-2xl">
    <div className="break-words">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white dark:bg-slate-900 px-5 py-3 border-b border-slate-200 dark:border-slate-700">
        <div className="min-w-0"><p className="text-xs font-bold text-indigo-700 dark:text-indigo-300">{tr("Affiliate link")}</p>
          <h2 id="offer-title" className="font-editorial font-semibold text-xl">{post.title}</h2>
        </div>
        <button type="button" aria-label={tr("Close offer")} className="rounded-full p-2 bg-slate-100 dark:bg-slate-800" onClick={()=>ref.current?.close()}><X size={20}/></button>
      </header>
      <div className="p-5 space-y-4 text-sm leading-relaxed">
        <OfferArtwork title={post.title} url={post.imageUrl}/>
        {post.description && <p>{post.description}</p>}
        <dl className="p-4 space-y-2 bg-emerald-50 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100 rounded-xl">
          {[[tr("Reward"),d?.reward || tr("No reward amount confirmed")],[tr("Upfront cost"),d?.cost],[tr("Payout timing"),d?.payout]].map(([label,value])=>value &&
            <div key={label} className="flex flex-wrap justify-between gap-x-4"><dt>{label}</dt><dd className="font-bold max-w-full">{value}</dd></div>)}
        </dl>
        <section><h3 className="font-bold text-base mb-2">{tr("How to claim")}</h3>
          <ol className="list-decimal pl-5 space-y-1 marker:font-bold">{steps.map((line,i)=><li key={i}>{line}</li>)}</ol>
        </section>
        <section className="rounded-xl p-4 bg-amber-50 dark:bg-amber-950 text-amber-950 dark:text-amber-100">
          <h3 className="font-bold text-base mb-2">{tr("Important terms")}</h3>
          <ul className="list-disc pl-5 space-y-1">{terms.map((line,i)=><li key={i}>{line}</li>)}</ul>
        </section>
        <p className="text-xs">{tr("Bikram PDF may earn a referral reward. Check the provider’s terms before signing up.")}</p>
        <div className="flex flex-col items-start gap-2">{children}</div>
      </div>
    </div>
  </dialog>;
}
