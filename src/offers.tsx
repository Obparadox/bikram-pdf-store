import { FestivalSnow } from "./components/FestivalSnow";
import { createRoot } from 'react-dom/client';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageSelector, useTranslate } from './language';
import { ReferralOffers } from './components/homepage/ReferralOffers';
import type { HomepageBannerRecord } from './data/storeData';
import './index.css';

try {
  const saved = localStorage.getItem('bikram_pdf_theme_v2');
  document.documentElement.classList.toggle('dark',saved === 'dark' || (!saved && matchMedia('(prefers-color-scheme: dark)').matches));
} catch { /* Use the default palette. */ }

function OffersPage() {
  const tr = useTranslate();
  const [posts,setPosts] = useState<HomepageBannerRecord[]>([]);
  const [state,setState] = useState<'loading'|'ready'|'error'>('loading');
  useEffect(()=>onSnapshot(query(collection(db,'homepage_banners'),where('isActive','==',true)),snapshot=>{
    setPosts(snapshot.docs.map(doc=>{
      const d = doc.data();
      const date = (field:string) => typeof d[field] === 'string' ? d[field] : d[field]?.toDate?.().toISOString() || null;
      return {...d,bannerId:doc.id,createdAt:date('createdAt'),startAt:date('startAt'),endAt:date('endAt')} as HomepageBannerRecord;
    }));
    setState('ready');
  },()=>setState('error')),[]);
  return <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
    <header className="bg-slate-900 text-white">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <a href="./#offers" className="inline-flex items-center gap-2 font-semibold hover:underline">
          <ArrowLeft size={18}/> Bikram PDF · {tr("Back to store")}
        </a>
        <div className="flex items-center gap-2"><FestivalSnow/><LanguageSelector/></div>
      </div>
    </header>
    <main className="max-w-7xl mx-auto px-4 py-6 sm:py-10">
      <ReferralOffers posts={posts} fullPage state={state}/>
    </main>
  </div>;
}

createRoot(document.getElementById('root')!).render(<ErrorBoundary><OffersPage/></ErrorBoundary>);
