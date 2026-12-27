import { useEffect, useState } from 'react';
import { Download, Eye, GraduationCap, LockKeyhole, MapPin } from 'lucide-react';
import { LanguageSelector, useTranslate } from '../language';
import { FestivalSnow } from './FestivalSnow';
import { VisitorDigits } from './VisitorDigits';
import './storeStrip.css';

const key = 'bikram.storeTextSize';
const sizes = ['90%', '100%', '115%'];
function savedSize() {
  try {
    const saved = localStorage.getItem(key);
    return saved === '0' ? 0 : saved === '2' ? 2 : 1;
  } catch { return 1; }
}

export function StoreStrip({admin, signedIn, open, access, downloads, services, tools}: {
  admin:boolean; signedIn:boolean; open:boolean; access:()=>void; downloads:()=>void;
  services:boolean; tools:boolean;
}) {
  const tr = useTranslate();
  const [size, setSize] = useState(savedSize);
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.fontSize;
    if (size !== 1) root.style.fontSize = sizes[size];
    return () => { root.style.fontSize = previous; };
  }, [size]);
  const action = tr(admin ? 'Admin Access' : signedIn ? 'Account' : 'Sign In');
  return <div className="store-strip print:hidden">
    <div className="store-row">
      <div className="store-identity">
        <span><GraduationCap size={19}/>{tr('Bikram Purkait Digital Store')}</span>
        <span><MapPin size={16}/>{tr('Gumki, Mandirbazar, South 24 Parganas')}</span>
      </div>
      <div className="store-links">
        <a href="#offers">{tr('Offers')}</a>
        <a className="hidden md:block xl:hidden" href="#catalogSection">{tr('Catalogue')}</a>
        {services && <a className="hidden md:block xl:hidden" href="#servicesSection">{tr('CSP Services')}</a>}
        {tools && <a className="hidden md:block xl:hidden" href="#smartToolsSection">{tr('Smart Tools')}</a>}
        <button type="button" title={tr('My PDF Downloads')} aria-label={tr('My PDF Downloads')} onClick={downloads}><Download size={17}/></button>
        <FestivalSnow/>
        <LanguageSelector/>
      </div>
      <div className="store-actions">
        <div role="group" aria-label={tr('Text size')} className="store-size">
          <span>{tr('Text size')}</span>
          {['A−','A','A+'].map((label,i)=>{
            const title=tr(['Smaller text','Default text size','Larger text'][i]);
            return <button key={label} type="button" aria-pressed={size===i} aria-label={title} title={title}
              onClick={()=>{
                setSize(i);
                try { localStorage.setItem(key,String(i)); } catch { /* This visit only */ }
              }}>{label}</button>;
          })}
        </div>
        <div id="visitors" className="store-count" title={tr("Page views including refreshes")}>
          <Eye size={17} aria-hidden="true"/><span>{tr('Visitors')}:</span>
          <VisitorDigits title={tr('Total Visitors')}/>
        </div>
        <button className="store-access" type="button" aria-label={action} title={action}
          aria-expanded={admin ? open : undefined} onClick={access}>
          <LockKeyhole size={15}/><span>{action}</span>
        </button>
      </div>
    </div>
  </div>;
}
