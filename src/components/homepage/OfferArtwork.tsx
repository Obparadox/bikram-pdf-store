import { isInlineArtwork } from '../../utils/bannerArtwork';
import { useId, useState } from 'react';
import { Banknote, Building2, CreditCard, IndianRupee, ShoppingBag, Smartphone, Sparkles } from 'lucide-react';
import { offerUrl } from '../../data/referrals';

const palettes = [
  ['#0f3f72','#007eac','#9aebfa'], ['#6d185d','#d43670','#ffd5ac'],
  ['#34106e','#7d40d7','#e1cbff'], ['#073846','#068878','#97f6cc'],
  ['#803219','#e56a28','#ffe1a4'], ['#122e64','#3a5cd0','#bcdbff'],
  ['#283550','#415565','#cdecd8']
];

export function OfferArtwork({title,url}:{title:string;url:string}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const [failed,setFailed] = useState('');
  const src = isInlineArtwork(url) ? url : offerUrl(url);
  if (src && failed !== src) return <img loading="lazy" alt="" referrerPolicy="no-referrer"
    src={src} onError={()=>setFailed(src)} className="w-full aspect-[5/2] rounded-xl object-contain bg-slate-50"/>;
  const index = [...title].reduce((n,c)=>(31*n+c.charCodeAt(0))%997,0);
  const [a,b,c] = palettes[index % palettes.length];
  const Icon = /meesho|shopping/i.test(title) ? ShoppingBag : /card|emi/i.test(title) ? CreditCard :
    /bank|kotak|tide/i.test(title) ? Building2 : /\bAI\b/i.test(title) ? Sparkles : /pay|upi|bhim|phone/i.test(title) ? Smartphone : Banknote;
  return <svg aria-hidden="true" className="w-full rounded-xl" viewBox="0 0 300 120" fill="none">
    <defs>
      <linearGradient id={id+'bg'} x1="0" y1="0" x2="1" y2="1"><stop stopColor={a}/><stop offset="1" stopColor={b}/></linearGradient>
      <linearGradient id={id+'gold'} x2="0" y2="1"><stop stopColor="#fff1a6"/><stop offset="1" stopColor="#ffb931"/></linearGradient>
    </defs>
    <rect width="300" height="120" fill={'url(#'+id+'bg)'}/>
    <circle cx="20" cy="140" r="100" fill={c} opacity=".12"/>
    <circle cx="273" cy="-13" r="78" fill={c} opacity=".14"/>
    <path d="M-5 72 Q68 14 140 76 T310 39 M-5 82 Q68 24 140 86 T310 49" stroke={c} opacity=".3"/>
    <g transform={'rotate('+(index%2 ? 10 : -10)+' 148 60)'}>
      <rect x="109" y="24" width="81" height="81" rx="21" fill={a} opacity=".7"/>
      <rect x="109" y="19" width="81" height="81" rx="21" fill="white"/>
      <Icon x={124} y={34} size={51} color={b} strokeWidth={1.8}/>
    </g>
    <g transform="translate(197 82) rotate(12)">
      <circle cy="3" r="26" fill="#ad5f16"/><circle r="26" fill={'url(#'+id+'gold)'}/>
      <circle r="21" stroke="#d9941b" strokeWidth="1.5"/><IndianRupee x={-13} y={-13} size={26} color="#854409" strokeWidth={2.6}/>
    </g>
    <Sparkles x={65} y={25} size={26} color={c}/><Sparkles x={234} y={25} size={18} color="white"/>
    <circle cx="89" cy="87" r="5" fill={c}/><circle cx="34" cy="45" r="3" fill="white"/>
  </svg>;
}
