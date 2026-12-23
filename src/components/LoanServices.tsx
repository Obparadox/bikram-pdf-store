import { ArrowUpRight, Phone } from 'lucide-react';
import { loanKendraUrl, loanServices } from '../data/loanServices';
import { useTranslate } from '../language';
import { STORE_INFO, formatWhatsappNumber } from '../data/storeData';
import { LoanArtwork } from './LoanArtwork';
import { ShareButton } from './ShareButton';

export function LoanServices({whatsappNumber = STORE_INFO.whatsappNumber}: {whatsappNumber?:string}) {
  const number = formatWhatsappNumber(whatsappNumber);
  const tr = useTranslate();
  return <section id="loanServices" aria-labelledby="loanHeading"
    className="mx-5 mb-6 scroll-mt-24 rounded-2xl bg-slate-50 p-4 text-slate-900 sm:mx-6 sm:p-5 dark:bg-slate-950 dark:text-white">
    <p className="text-xs font-bold tracking-wide text-indigo-700 dark:text-indigo-300">Spice Money · Loan Kendra</p>
    <h3 id="loanHeading" className="mt-1 font-editorial text-xl font-semibold">{tr('Loan services')}</h3>
    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
      {tr('Choose your loan on the Spice Money page to see current offers and eligibility.')}
    </p>
    <div className="relative my-4 grid grid-cols-[minmax(0,1fr)_3rem] gap-2 sm:gap-4">
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {loanServices.map(({id,title,purpose})=>{
        return <article key={id} id={'service-'+id} tabIndex={-1}
          className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <LoanArtwork id={id}/>
            <ShareButton kind="service" id={id} title={tr(title)}/>
          </div>
          <div>
            <h4 className="font-bold">{tr(title)}</h4>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{tr(purpose)}</p>
          </div>
          <a href={loanKendraUrl} target="_blank" rel="sponsored noopener noreferrer"
            aria-label={tr('Check offer')+' · '+tr(title)+' · Spice Money'}
            className="mt-auto flex min-h-11 items-center justify-center gap-2 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600">
            {tr('Check offer')} <ArrowUpRight size={17} aria-hidden="true"/>
          </a>
        </article>;
      })}
    </div>
    <div className="flex flex-col justify-end">
      <div className="sticky bottom-5 flex flex-col gap-3">
        <a href={STORE_INFO.phoneHref} aria-label={tr('Call Shop')} title={tr('Call Shop')}
          className="grid size-12 place-items-center rounded-2xl bg-blue-800 text-white shadow-md hover:bg-blue-900 focus-visible:ring-4 focus-visible:ring-blue-300">
          <Phone size={24} aria-hidden="true"/>
        </a>
        <a href={`https://wa.me/${number}?text=${encodeURIComponent(tr('Hello Bikram, I would like to know more about your loan services.'))}`}
          aria-label={'WhatsApp · '+tr('Loan services')} title="WhatsApp" target="_blank" rel="noopener noreferrer"
          className="grid size-12 place-items-center rounded-2xl bg-green-600 text-white shadow-md hover:bg-green-700 focus-visible:ring-4 focus-visible:ring-green-300">
          <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M5 22a13 13 0 1 1 5 5l-7 2Z" strokeLinejoin="round"/>
            <path fill="currentColor" stroke="none" d="M10 9q-3 3 0 8t9 7q5 1 5-4l-5-2-2 2q-4-2-5-5l2-2-2-4Z"/>
          </svg>
        </a>
      </div>
    </div>
    </div>
    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
      {tr('Bikram PDF may earn a referral reward. The lender decides approval and terms. Review interest, fees and total repayment before applying.')}
    </p>
  </section>;
}
