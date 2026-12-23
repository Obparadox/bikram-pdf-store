import { ArrowUpRight, Coins, Store, Wallet } from 'lucide-react';
import { loanKendraUrl, loanServices } from '../data/loanServices';
import { useTranslate } from '../language';
import { ShareButton } from './ShareButton';

const styles = {
  'svc-personal-loan': [Wallet, 'bg-indigo-100 text-indigo-800'],
  'svc-vyapar-loan': [Store, 'bg-teal-100 text-teal-800'],
  'svc-gold-loan': [Coins, 'bg-amber-100 text-amber-800'],
} as const;

export function LoanServices() {
  const tr = useTranslate();
  return <section id="loanServices" aria-labelledby="loanHeading"
    className="mx-5 mb-6 scroll-mt-24 rounded-2xl bg-slate-50 p-4 text-slate-900 sm:mx-6 sm:p-5 dark:bg-slate-950 dark:text-white">
    <p className="text-xs font-bold tracking-wide text-indigo-700 dark:text-indigo-300">Spice Money · Loan Kendra</p>
    <h3 id="loanHeading" className="mt-1 font-editorial text-xl font-semibold">{tr('Loan services')}</h3>
    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
      {tr('Choose your loan on the Spice Money page to see current offers and eligibility.')}
    </p>
    <div className="my-4 grid gap-3 md:grid-cols-3">
      {loanServices.map(({id,title,purpose})=>{
        const [Icon,color] = styles[id];
        return <article key={id} id={'service-'+id} tabIndex={-1}
          className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={'rounded-xl p-2.5 '+color}><Icon size={24} aria-hidden="true"/></span>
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
    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
      {tr('Bikram PDF may earn a referral reward. The lender decides approval and terms. Review interest, fees and total repayment before applying.')}
    </p>
  </section>;
}
