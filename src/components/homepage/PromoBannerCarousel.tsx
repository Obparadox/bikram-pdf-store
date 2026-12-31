import { useTranslate } from '../../language';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { HomepageBannerRecord } from '../../data/storeData';
import { ServiceArtwork } from '../ServiceArtwork';
import { LoanArtwork } from '../LoanArtwork';
import { loanServices } from '../../data/loanServices';
import { Gift, Printer, BookOpen, Wrench, GraduationCap, Library, Image, Camera, IdCard, QrCode, Calculator, FileText, ListChecks, Receipt, Layers, History, BadgeIndianRupee, type LucideIcon } from 'lucide-react';
import { buildDesktopBannerPairs, offersSlideId } from '../../utils/homepageCatalog';

interface PromoBannerCarouselProps {
  banners: HomepageBannerRecord[];
  onActivateDestination: (destination: string) => void;
  previewMode?: 'responsive' | 'desktop' | 'mobile';
  autoPlayMs?: number;
}

const FALLBACK_GRADIENTS = [
  'from-[#0f172a] via-[#12392f] to-[#268366]',
  'from-[#12392f] via-[#185744] to-[#ac6414]',
  'from-[#042f2e] via-[#0f766e] to-[#0e7490]',
  'from-[#1c1917] via-[#064e3b] to-[#985420]',
];

const symbols:Record<string,LucideIcon>={
  latest:BookOpen, print:Printer, quiz:GraduationCap, mock:GraduationCap, library:Library, exams:GraduationCap,
  free:BookOpen, prices:BadgeIndianRupee, categories:Layers, catalog:Library, recent:History,
  'tool-image':Image, 'tool-pdf':FileText, 'tool-age':Calculator, 'tool-cost':Receipt,
  'tool-qr':QrCode, 'tool-checklist':ListChecks, passport:Camera, a4:Printer, cards:IdCard,
};

function FramePreview(){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const board=new window.Image();
    board.onload=async()=>{
      const {paint,strip,finishes}=await import('../../frames/render');
      if(canvas.current)paint(canvas.current,strip(board,finishes[0]),undefined,.8,'#fff6e1',0,1,0,0);
    };
    board.src=import.meta.env.BASE_URL+'frame-board.webp';
    return ()=>{board.onload=null;};
  },[]);
  return <div className="relative grid w-full h-full place-items-center">
    <div className="absolute w-[75%] h-full -rotate-12 border-4 border-amber-800 bg-amber-100 shadow-xl"/>
    <canvas ref={canvas} className="absolute h-full w-full object-contain rotate-6 drop-shadow-xl"/>
  </div>;
}

const BannerPanel: React.FC<{
  banner: HomepageBannerRecord;
  index: number;
  onActivate: (destination: string) => void;
  compact?: boolean;
}> = ({ banner, index, onActivate, compact = false }) => {
  const tr = useTranslate();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [banner.imageUrl]);

  const gradientClass = FALLBACK_GRADIENTS[index % FALLBACK_GRADIENTS.length];
  const latest = banner.bannerId==='store:latest';
  const feature = banner.bannerId.startsWith('store:') ? banner.bannerId.slice(6) : '';
  const loan = loanServices.find(item=>item.id===feature);
  const Icon = symbols[feature] ?? (feature.startsWith('shelf-') ? BookOpen : Wrench);
  const hasImage = Boolean(banner.imageUrl && !imgFailed);

  return (
    <article
      className={`group relative w-full overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-gradient-to-br ${gradientClass} shadow-sm ${
        compact
          ? 'aspect-[16/9] min-h-[190px]'
          : 'min-h-[210px] sm:min-h-[235px]'
      }`}
    >
      {hasImage && !latest && (
        <img
          src={banner.imageUrl}
          alt={banner.title}
          loading={index < 2 ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      )}

      {/* High-contrast directional scrim for guaranteed >= 4.5:1 text legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/72 to-slate-950/15"
      />

      {banner.bannerId===offersSlideId && <div aria-hidden="true" className="absolute right-[4%] top-[14%] w-[22%] sm:w-[26%] rotate-12">
        <div className="rounded-[25%] shadow-xl shadow-indigo-950/40 bg-gradient-to-br from-amber-100 to-amber-400 text-indigo-950 p-[18%]">
          <Gift className="w-full h-auto" strokeWidth={1.6}/>
        </div>
        <Sparkles className="absolute w-1/4 h-auto -left-1/4 top-2 text-amber-200"/>
      </div>}

      {feature && banner.bannerId!==offersSlideId && (
        <div aria-hidden="true" className="pointer-events-none absolute right-[5%] top-[12%] grid h-[52%] w-[27%] place-items-center drop-shadow-lg">
          {feature==='frames' ? <FramePreview/> : latest && hasImage ? <img src={banner.imageUrl} alt="" referrerPolicy="no-referrer"
            className="absolute h-full w-full rotate-6 object-contain" onError={()=>setImgFailed(true)}/>
            : loan ? <div className="rounded-2xl bg-white/95 p-1 sm:p-3 [&_svg]:max-w-full"><LoanArtwork id={loan.id}/></div>
            : feature.startsWith('svc-') ? <div className="w-full -rotate-3 [&_div]:mb-0 [&_svg]:h-auto [&_svg]:min-h-16"><ServiceArtwork id={feature}/></div>
            : <div className="w-4/5 rotate-6 rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-300 p-[14%] text-indigo-950"><Icon className="h-auto w-full" strokeWidth={1.5}/></div>}
        </div>
      )}

      {/* Subtle top-right ambient edge frame */}
      <div
        aria-hidden="true"
        className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-2xl pointer-events-none"
      />

      <div className={`relative z-10 h-full p-4 sm:p-5 lg:p-6 flex flex-col justify-between ${feature?'max-w-[70%]':'max-w-[85%] sm:max-w-[77%]'}`}>
        <div className="space-y-1.5 sm:space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{latest ? tr('New arrival') : loan ? 'Spice Money' : 'Bikram PDF Store'}</span>
          </div>

          <h2 className="font-editorial text-xl sm:text-2xl lg:text-[1.7rem] font-semibold text-white leading-[1.16] tracking-tight drop-shadow-xs line-clamp-2">
            {tr(banner.title)}
          </h2>

          {banner.subtitle && (
            <p className="text-xs sm:text-sm font-semibold text-sky-200 leading-snug line-clamp-2">
              {tr(banner.subtitle)}
            </p>
          )}

          {banner.description && (
            <p className="hidden sm:block text-xs text-slate-200/90 leading-relaxed line-clamp-2 max-w-md">
              {tr(banner.description)}
            </p>
          )}
        </div>

        <div className="pt-3">
          <button
            type="button"
            onClick={() => onActivate(banner.ctaDestination || '#catalogSection')}
            className="max-w-[calc(100%-1rem)] min-h-[38px] sm:min-h-[40px] px-4 sm:px-5 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-amber-200 text-slate-950 hover:bg-amber-300 hover:text-slate-950 inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <span>{tr(banner.ctaLabel || "Explore Books")}</span>
            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
};

export const PromoBannerCarousel: React.FC<PromoBannerCarouselProps> = ({
  banners,
  onActivateDestination,
  previewMode = 'responsive',
  autoPlayMs = 5500,
}) => {
  const tr = useTranslate();
  const desktopPairs = useMemo(() => buildDesktopBannerPairs(banners), [banners]);
  const [desktopIndex, setDesktopIndex] = useState(0);
  const [mobileIndex, setMobileIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const touchStartXRef = useRef<number | null>(null);
  const touchDeltaXRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (desktopIndex >= desktopPairs.length) {
      setDesktopIndex(0);
    }
  }, [desktopIndex, desktopPairs.length]);

  useEffect(() => {
    if (mobileIndex >= banners.length) {
      setMobileIndex(0);
    }
  }, [mobileIndex, banners.length]);

  const nextDesktop = useCallback(() => {
    if (desktopPairs.length <= 1) return;
    setDesktopIndex((prev) => (prev + 1) % desktopPairs.length);
  }, [desktopPairs.length]);

  const prevDesktop = useCallback(() => {
    if (desktopPairs.length <= 1) return;
    setDesktopIndex((prev) => (prev - 1 + desktopPairs.length) % desktopPairs.length);
  }, [desktopPairs.length]);

  const nextMobile = useCallback(() => {
    if (banners.length <= 1) return;
    setMobileIndex((prev) => (prev + 1) % banners.length);
  }, [banners.length]);

  const prevMobile = useCallback(() => {
    if (banners.length <= 1) return;
    setMobileIndex((prev) => (prev - 1 + banners.length) % banners.length);
  }, [banners.length]);

  useEffect(() => {
    if (isPaused || prefersReducedMotion || autoPlayMs <= 0) return;
    const timer = window.setInterval(() => {
      nextDesktop();
      nextMobile();
    }, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, autoPlayMs, nextDesktop, nextMobile]);

  if (banners.length === 0) return null;

  const activeDesktopPair = desktopPairs[desktopIndex] || desktopPairs[0];
  const activeMobileBanner = banners[mobileIndex] || banners[0];

  const showDesktop = previewMode === 'desktop' || previewMode === 'responsive';
  const showMobile = previewMode === 'mobile' || previewMode === 'responsive';

  return (
    <section
      aria-label="Promotional Offers"
      aria-roledescription="carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      className="relative"
    >
      {/* Desktop Two-Side Banner Layout */}
      {showDesktop && activeDesktopPair && (
        <div className={previewMode === 'responsive' ? 'hidden lg:block' : 'block'}>
          <div className="relative">
            <div
              className={`grid gap-4 ${
                activeDesktopPair.right ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <BannerPanel
                banner={activeDesktopPair.left}
                index={desktopIndex * 2}
                onActivate={onActivateDestination}
                compact={previewMode === 'desktop'}
              />
              {activeDesktopPair.right && (
                <BannerPanel
                  banner={activeDesktopPair.right}
                  index={desktopIndex * 2 + 1}
                  onActivate={onActivateDestination}
                  compact={previewMode === 'desktop'}
                />
              )}
            </div>

            {desktopPairs.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevDesktop}
                  aria-label="Previous promotional banners"
                  className="absolute right-16 bottom-3 z-20 w-10 h-10 rounded-full bg-white/95 dark:bg-slate-900/90 text-slate-900 dark:text-white border border-slate-200/80 dark:border-slate-700 shadow-md hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={nextDesktop}
                  aria-label="Next promotional banners"
                  className="absolute right-3 bottom-3 z-20 w-10 h-10 rounded-full bg-white/95 dark:bg-slate-900/90 text-slate-900 dark:text-white border border-slate-200/80 dark:border-slate-700 shadow-md hover:bg-white dark:hover:bg-slate-800 flex items-center justify-center transition-all cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {banners.length <= 12 && desktopPairs.length > 1 && (
            <div
              className="flex flex-wrap items-center justify-center gap-2 pt-3"
              role="tablist"
              aria-label="Desktop banner slides"
            >
              {desktopPairs.map((_, idx) => {
                const isCurrent = idx === desktopIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Show banner pair ${idx + 1}`}
                    onClick={() => setDesktopIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      isCurrent
                        ? 'w-7 bg-[#12392f] dark:bg-indigo-400'
                        : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Mobile / Tablet Single-Slide Swipeable Carousel */}
      {showMobile && activeMobileBanner && (
        <div
          className={previewMode === 'responsive' ? 'lg:hidden' : 'block max-w-md mx-auto'}
          onTouchCancel={() => {touchStartXRef.current=null;setIsPaused(false);}}
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
            touchDeltaXRef.current = 0;
            setIsPaused(true);
          }}
          onTouchMove={(e) => {
            if (touchStartXRef.current === null) return;
            touchDeltaXRef.current = (e.touches[0]?.clientX ?? 0) - touchStartXRef.current;
          }}
          onTouchEnd={() => {
            if (touchStartXRef.current !== null) {
              if (touchDeltaXRef.current <= -40) {
                nextMobile();
              } else if (touchDeltaXRef.current >= 40) {
                prevMobile();
              }
            }
            touchStartXRef.current = null;
            touchDeltaXRef.current = 0;
            setIsPaused(false);
          }}
        >
          <div className="relative">
            <BannerPanel
              banner={activeMobileBanner}
              index={mobileIndex}
              onActivate={onActivateDestination}
              compact={previewMode === 'mobile'}
            />

            {banners.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevMobile}
                  aria-label="Previous banner"
                  className="absolute right-12 bottom-2 z-20 w-8 h-8 rounded-full bg-white/90 dark:bg-slate-900/85 text-slate-900 dark:text-white shadow-sm flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={nextMobile}
                  aria-label="Next banner"
                  className="absolute right-2 bottom-2 z-20 w-8 h-8 rounded-full bg-white/90 dark:bg-slate-900/85 text-slate-900 dark:text-white shadow-sm flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {banners.length <= 12 && banners.length > 1 && (
            <div
              className="flex flex-wrap items-center justify-center gap-1.5 pt-2.5"
              role="tablist"
              aria-label="Mobile banner slides"
            >
              {banners.map((item, idx) => {
                const isCurrent = idx === mobileIndex;
                return (
                  <button
                    key={item.bannerId}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    aria-label={`Show banner ${idx + 1}: ${item.title}`}
                    onClick={() => setMobileIndex(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      isCurrent
                        ? 'w-6 bg-[#12392f] dark:bg-indigo-400'
                        : 'w-1.5 bg-slate-300 dark:bg-slate-700'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
      {banners.length>12 && <div className="mt-2 flex items-center justify-center gap-3 text-xs font-semibold">
        <span className="hidden lg:inline tabular-nums">{desktopIndex+1} / {desktopPairs.length}</span>
        <span className="lg:hidden tabular-nums">{mobileIndex+1} / {banners.length}</span>
        <select className="max-w-[75%] min-h-9 rounded-xl px-3 border border-slate-300 bg-white dark:bg-slate-900 dark:border-slate-700 cursor-pointer"
          value="" aria-label={tr("Choose a section")} onChange={event=>{
            const index=banners.findIndex(b=>b.bannerId===event.target.value);
            if(index<0)return;
            setMobileIndex(index);
            const pair=desktopPairs.findIndex(p=>p.left.bannerId===event.target.value || p.right?.bannerId===event.target.value);
            if(pair>=0)setDesktopIndex(pair);
          }}>
          <option disabled value="">{tr("Choose a section")}</option>
          {banners.map(b=><option key={b.bannerId} value={b.bannerId}>{tr(b.title)}</option>)}
        </select>
      </div>}
    </section>
  );
};
