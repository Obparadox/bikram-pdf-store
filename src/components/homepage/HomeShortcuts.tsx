import { GraduationCap, BookOpen, Gift, Landmark, Printer, Wrench, Download } from 'lucide-react';
import { useTranslate } from '../../language';

export function HomeShortcuts({free,tools,services,onBrowse}:{
  free:boolean;tools:boolean;services:boolean;onBrowse:(id:string)=>void
}) {
  const tr = useTranslate();
  const actions = [
    {label:"Catalogue", Icon:BookOpen, color:"bg-indigo-100 text-indigo-800", category:"all-books"},
    ...(free ? [{label:"Free PDFs", Icon:Download, color:"bg-emerald-100 text-emerald-800", category:"free-pdfs"}] : []),
    {label:"Offers", Icon:Gift, color:"bg-amber-100 text-amber-900", href:"#offers"},
    {label:"Loan services", Icon:Landmark, color:"bg-teal-100 text-teal-800", href:"#loanServices"},
    ...(tools ? [{label:"Smart Tools", Icon:Wrench, color:"bg-sky-100 text-sky-800", href:"#smartToolsSection"}] : []),
    ...(services ? [{label:"CSP Services", Icon:Printer, color:"bg-rose-100 text-rose-800", href:"#servicesSection"}] : [])
  ];
  const style="flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2 py-2 min-w-0 text-center rounded-xl border border-slate-200 bg-white dark:bg-slate-900 dark:border-slate-700 hover:border-indigo-500 hover:shadow-sm cursor-pointer font-semibold text-xs sm:text-sm";
  return <header className="flex flex-col xl:flex-row gap-3 xl:gap-6 xl:items-center">
    <div>
    <h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight">{tr("Exam PDFs & print services")}</h1>
    <a href="./wbpsc-clerkship.html" className="mt-2 inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-800">
      <GraduationCap size={20} aria-hidden="true"/>{tr("WBPSC Clerkship · Free mock test")} →
    </a>
    </div>
    <nav aria-label={tr("Quick links")} className="flex-1 grid grid-cols-3 sm:grid-flow-col sm:grid-cols-none sm:auto-cols-fr gap-1.5 sm:gap-2">
      {actions.map(({Icon,label,color,...action})=>{
        const content=<><span className={'rounded-lg p-1.5 '+color}><Icon size={18} aria-hidden="true"/></span><span className="[overflow-wrap:anywhere]">{tr(label)}</span></>;
        const category = action.category;
        return category
          ? <button type="button" key={label} className={style} onClick={()=>onBrowse(category)}>{content}</button>
          : <a key={label} className={style} href={action.href}>{content}</a>;
      })}
    </nav>
  </header>;
}
