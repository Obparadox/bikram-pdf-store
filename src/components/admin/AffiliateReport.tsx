import {useState} from 'react';
import {collection,getDocsFromServer,query,where} from 'firebase/firestore';
import {db} from '../../firebase';
import {activeReferrals} from '../../utils/homepageCatalog';
import {dailyCsv,dateLabel,indiaDay,summarise,type Statistic} from '../../utils/affiliateStats';
import type {HomepageBannerRecord} from '../../data/storeData';
import {publicLink} from '../ShareButton';

export function AffiliateReport({posts}:{posts:HomepageBannerRecord[]}){
  const [range,setRange]=useState(7);
  const [result,setResult]=useState<{from:string;to:string;data:Statistic[]}>();
  const [busy,setBusy]=useState(false);
  const [status,notify]=useState('');
  const active=activeReferrals(posts,Date.now());
  const rows=summarise(posts,result?.data??[]);
  const counts=rows.reduce((s,r)=>[s[0]+r.opens,s[1]+r.home,s[2]+r.directory],[0,0,0]);
  async function load(){
    const to=indiaDay(),from=String(Number(to)-range+1);
    setBusy(true);notify('');setResult(undefined);
    try{
      const snapshot=await getDocsFromServer(query(collection(db,'offer_metrics'),where('day','>=',from),where('day','<=',to)));
      setResult({from,to,data:snapshot.docs.map(d=>d.data() as Statistic)});
    }catch{notify('Could not load counters. Check your connection and admin access, then retry.');}
    finally{setBusy(false);}
  }
  function download(){
    if(!result)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob(['\uFEFF',dailyCsv(posts,result.data)],{type:'text/csv;charset=utf-8'}));
    a.download='affiliate-'+dateLabel(result.from)+'-to-'+dateLabel(result.to)+'.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  async function copy(p:HomepageBannerRecord){
    const url=publicLink({kind:'offer',id:p.bannerId},location.href);
    const message=[p.title,p.description,p.subtitle&&'Referral code: '+p.subtitle,
      'Check eligibility and current terms before signing up. Bikram PDF may earn a referral reward.',url].filter(Boolean).join('\n');
    try{await navigator.clipboard.writeText(message);notify('Promotion copied for '+p.title+'. Review before sharing.');}
    catch{window.prompt('Copy promotion',message);}
  }
  const button='bg-indigo-700 text-white rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer';
  return <section className="rounded-2xl border border-indigo-200 dark:border-indigo-800 p-4 text-sm space-y-3 bg-indigo-50/50 dark:bg-slate-900">
    <div className="flex items-center flex-wrap gap-2">
      <h4 className="font-bold text-lg mr-auto">Affiliate analytics</h4>
      <select aria-label="Reporting period" className="rounded-lg bg-white dark:bg-slate-800 p-2 border" value={range} disabled={busy}
        onChange={e=>{setRange(Number(e.target.value));setResult(undefined);notify('');}}>
        {[1,7,30].map(n=><option value={n} key={n}>{n===1?'Today':'Last '+n+' days'}</option>)}
      </select>
      <button className={button} type="button" disabled={busy} onClick={load}>{busy?'Loading…':result?'Refresh report':'Load report'}</button>
      {result && <button className={button} type="button" disabled={!result.data.length} onClick={download}>Daily CSV</button>}
    </div>
    <p className="text-xs">IST · {active.length} live offers. Counts begin at launch. Opens include shared links. Customers can click directly without opening details. These are interactions, not unique visitors, confirmed referrals or earnings.</p>
    <p role="status">{status}</p>
    {result && <>
      <p className="text-xs">{dateLabel(result.from)} – {dateLabel(result.to)} · {result.data.length?'Ranked by provider clicks':'No events recorded in this period'}</p>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {['Detail opens','Provider clicks','Homepage clicks','Directory clicks'].map((label,i)=>
          <div className="rounded-xl bg-white dark:bg-slate-800 p-3" key={label}><div className="text-xs">{label}</div>
            <strong className="text-xl">{[counts[0],counts[1]+counts[2],counts[1],counts[2]][i]}</strong></div>)}
      </div>
      <div className="overflow-auto max-h-96"><table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-indigo-950 text-white"><tr>{['Offer','Opens','Home clicks','Directory clicks','Total clicks','Promotion'].map(t=><th className="p-2" key={t}>{t}</th>)}</tr></thead>
        <tbody>{rows.map(r=>{
          const live=active.find(p=>p.bannerId===r.id);
          return <tr key={r.id} className="border-b border-slate-300 dark:border-slate-700"><th className="p-2">{r.name}</th>
            {[r.opens,r.home,r.directory,r.clicks].map((n,i)=><td className="p-2 tabular-nums" key={i}>{n}</td>)}
            <td className="py-1">{live?<button type="button" className={button} onClick={()=>copy(live)}>Copy promo</button>:'Inactive'}</td></tr>;
        })}</tbody>
      </table></div>
      <p className="text-xs">Repeat taps on the same action in this tab are ignored for 30 seconds. Each counter stops at 500 per offer per day. Offline activity may be missing.</p>
    </>}
  </section>;
}
