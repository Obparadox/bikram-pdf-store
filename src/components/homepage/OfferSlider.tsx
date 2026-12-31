import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useTranslate } from '../../language';

export function nextPosition(current:number, direction:number, last:number) {
  if (last <= 0) return 0;
  return (current + direction + last + 1) % (last + 1);
}

function geometry(track: HTMLDivElement) {
  const cards = track.children;
  const stride = cards.length > 1
    ? cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left : 0;
  const last = stride > 0 ? Math.round((track.scrollWidth - track.clientWidth) / stride) : 0;
  const current = stride > 0 ? Math.max(0,Math.min(last,Math.round(track.scrollLeft / stride))) : 0;
  return {stride, last, current};
}

export function OfferSlider({children,count}:{children:ReactNode;count:number}) {
  const tr = useTranslate();
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const [position,setPosition] = useState({current:0,last:Math.max(0,count-1)});
  const [paused,setPaused] = useState(false);
  const [hover,setHover] = useState(false);
  const [visible,setVisible] = useState(false);
  const [reduce,setReduce] = useState(false);
  const sync = useCallback(()=>{
    if (!track.current) return;
    const {current,last} = geometry(track.current);
    setPosition(old=>old.current===current && old.last===last ? old : {current,last});
  },[]);
  useEffect(()=>{
    const el=track.current!;
    const resize=new ResizeObserver(sync);
    resize.observe(el);
    const view=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting));
    view.observe(el);
    sync();
    return ()=>{resize.disconnect();view.disconnect();};
  },[count,sync]);
  useEffect(()=>{
    const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>{setReduce(mq.matches);if(mq.matches)setPaused(true);};
    update();
    mq.addEventListener('change',update);
    return ()=>mq.removeEventListener('change',update);
  },[]);
  const move=useCallback((direction:number)=>{
    const el=track.current;
    if (!el) return;
    const {current,last,stride}=geometry(el);
    const target=nextPosition(current,direction,last);
    el.scrollTo({left:stride*target,behavior:reduce?'instant':'smooth'});
  },[reduce]);
  useEffect(()=>{
    if (!visible || paused || hover || !position.last) return;
    const timer=window.setInterval(()=>{
      if (!document.hidden && !document.querySelector('dialog[open]')) move(1);
    },5500);
    return ()=>window.clearInterval(timer);
  },[visible,paused,hover,position.last,move]);
  const step=(direction:number)=>{setPaused(true);move(direction);};
  const control="w-10 h-10 inline-grid place-items-center rounded-full bg-white text-indigo-900 border border-indigo-200 hover:bg-indigo-100 cursor-pointer dark:bg-slate-800 dark:text-white dark:border-slate-600";
  return <div role="group" aria-roledescription={tr("Carousel")} aria-label={tr("Offers")} className="px-4 pb-3 pt-3">
    {position.last>0 && <div className="flex items-center justify-between gap-3 mb-3">
      <div className="flex flex-1 gap-3 items-center max-w-48">
        <span className="text-sm tabular-nums font-semibold text-white bg-black/50 px-2 rounded-full">{position.current+1}–{position.current+count-position.last} / {count}</span>
        <div aria-hidden="true" className="flex-1 h-1.5 bg-indigo-200 dark:bg-slate-700 rounded-full">
          <div className="h-full bg-indigo-600 dark:bg-amber-300 rounded-full motion-safe:transition-transform"
            style={{width:(count-position.last)*100/count+'%',transform:'translateX('+position.current*100/(count-position.last)+'%)'}}/>
        </div>
      </div>
      <div className="flex gap-2">
        <button className={control} type="button" aria-controls={id} aria-label={tr("Previous offer")} onClick={()=>step(-1)}><ChevronLeft size={20}/></button>
        <button className={control} type="button" aria-controls={id} aria-label={paused?tr("Play offers"):tr("Pause offers")} onClick={()=>setPaused(v=>!v)}>
          {paused?<Play size={16}/>:<Pause size={16}/>}
        </button>
        <button className={control} type="button" aria-controls={id} aria-label={tr("Next offer")} onClick={()=>step(1)}><ChevronRight size={20}/></button>
      </div>
    </div>}
    <div ref={track} id={id} tabIndex={0} aria-label={tr("Offers")} role="group"
      onScroll={sync} onFocusCapture={()=>setPaused(true)} onPointerDown={()=>setPaused(true)}
      onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
      onKeyDown={event=>{
        if(event.target!==event.currentTarget || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
        event.preventDefault();step(event.key==='ArrowRight'?1:-1);
      }}
      className="grid grid-flow-col auto-cols-[100%] sm:auto-cols-[calc((100%-0.75rem)/2)] lg:auto-cols-[calc((100%-1.5rem)/3)] xl:auto-cols-[calc((100%-2.25rem)/4)] gap-3 overflow-x-auto snap-x snap-mandatory overscroll-x-contain [scrollbar-width:none] rounded-xl">
      {children}
    </div>
  </div>;
}
