import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Snowflake } from 'lucide-react';
import { useTranslate } from '../language';
import './festivalSnow.css';

const start = Date.parse('2026-12-25T00:00:00+05:30');
const end = Date.parse('2027-01-06T00:00:00+05:30');
const key = 'bikram.snow.2026';

export function inSeason(now: number) {
  return now >= start && now < end;
}

function Flakes() {
  return <div className="festival-snow" aria-hidden="true">
    {Array.from({length: 32}, (_, i) => {
      const size = 9 + (i * 7) % 12;
      const duration = 11 + (i * 5) % 9;
      return <span key={i} style={{
        left: (i * 38.197 % 100) + '%',
        opacity: 0.32 + (i % 4) * 0.09,
        animationDuration: duration + 's',
        animationDelay: -(i * 0.618 % 1) * duration + 's'
      }}>
        {i % 3 === 1 ? <i/> : <Snowflake size={size} strokeWidth={1.6}/>}
      </span>;
    })}
  </div>;
}

export function FestivalSnow() {
  const tr = useTranslate();
  const [available, setAvailable] = useState(false);
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    if (!inSeason(Date.now()) || new URLSearchParams(location.search).get('service') === 'print') return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setAvailable(inSeason(Date.now()) && !motion.matches);
      try { setEnabled(localStorage.getItem(key) !== 'off'); } catch { /* Session only */ }
    };
    sync();
    const timer = window.setTimeout(sync, end - Date.now());
    motion.addEventListener('change', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', sync);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener('change', sync);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  if (!available) return null;
  const label = tr(enabled ? 'Turn off snow' : 'Turn on snow');
  return <>
    <button type="button" className="shrink-0 p-2 rounded-full hover:bg-slate-700 cursor-pointer print:hidden"
      title={label} aria-label={label} onClick={() => {
        setEnabled(!enabled);
        try { localStorage.setItem(key, enabled ? 'off' : 'on'); } catch { /* Session only */ }
      }}>
      <Snowflake size={18} className={enabled ? 'text-sky-200' : 'text-slate-400'}/>
    </button>
    {enabled && createPortal(<Flakes/>, document.body)}
  </>;
}
