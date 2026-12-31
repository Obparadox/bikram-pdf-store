import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {expect,it} from 'vitest';
import {sectionHighlights,storeHighlights} from '../utils/storeHighlights';
import {DEFAULT_HOMEPAGE_BANNERS as defaults} from '../data/defaultHomepageBanners';
import {STORE_SERVICES,type BookItem} from '../data/storeData';
import {loanServices} from '../data/loanServices';
import {missingTemplates} from '../data/referrals';
import {buildDesktopBannerPairs} from '../utils/homepageCatalog';
import {PromoBannerCarousel} from '../components/homepage/PromoBannerCarousel';

const book = {id:'fresh',price:10,title:'New guide',createdAt:'2026-12-20',isPublished:true,pdfUrl:'private-original'} as BookItem;
it('puts the latest public book and print desk first without carrying PDF links',()=>{
  const slides=storeHighlights(defaults,missingTemplates([]),[
    {...book,id:'old',createdAt:'2026-01-01',updatedAt:'2026-12-23'},book,
    {...book,id:'draft',isPublished:false,createdAt:'2026-12-22'}],Date.now(),true,true);
  expect(slides[0].ctaDestination).toBe('book:fresh');
  const pairs=buildDesktopBannerPairs(slides);
  expect(pairs[0].left.title).toBe('New guide');
  expect(pairs[0].right?.ctaDestination).toBe('#printDesk');
  expect(JSON.stringify(slides)).not.toContain('private-original');
  const destinations=slides.map(s=>s.ctaDestination);
  for(const dest of ['#offers','#smartToolsSection',...[...STORE_SERVICES,...loanServices].map(s=>'#service-'+s.id)]){
    expect(destinations.filter(d=>d===dest)).toHaveLength(1);
  }
  expect(slides).toEqual(expect.arrayContaining(defaults));
  for(const item of slides){
    const html=renderToStaticMarkup(<PromoBannerCarousel banners={[item]} previewMode="mobile" onActivateDestination={()=>{}}/>);
    expect(html).toContain(item.ctaLabel);
  }
});
it('does not promote disabled services, hidden tools, draft books or expired offers',()=>{
  const posts=missingTemplates([]).map(p=>({...p,endAt:'2020-01-01'}));
  const slides=storeHighlights(defaults,posts,[{...book,isPublished:false}],Date.now(),false,false);
  expect(slides.slice(0,defaults.length)).toEqual(defaults);
  // Loan Kendra remains available independently of the CSP cards.
  expect(slides.slice(defaults.length).map(s=>s.ctaDestination)).toEqual(loanServices.map(s=>'#service-'+s.id));
});

it('leads with frames and keeps the latest book visible on desktop',()=>{
  const base=storeHighlights(defaults,[],[book],Date.now(),true,true);
  const slides=sectionHighlights(base,{tools:['image','pdf','qr','age','cost','checklist'],free:true,prices:true,categories:true,recent:true,shelves:[['exam','Exam',2]]});
  expect(slides[0].ctaDestination).toBe('page:frames');
  const pairs=buildDesktopBannerPairs(slides);
  expect(pairs[0].left.ctaDestination).toBe('page:frames');
  expect(pairs[0].right?.ctaDestination).toBe('book:fresh');
  for(const key of ['page:frames','page:mock','#study-library','#study-exams','#printDesk','shelf:exam','page:a4','page:passport','page:cards','#studio-tool-pdf','#studio-tool-image','#studio-tool-qr','#studio-tool-age','#studio-tool-cost','#studio-tool-checklist','#freeStudyMaterialsSection','#recentlyViewedSection','#priceTiersSection','#popularCategories']){
    expect(slides.filter(s=>s.ctaDestination===key)).toHaveLength(1);
  }
  const html=renderToStaticMarkup(<PromoBannerCarousel banners={slides} onActivateDestination={()=>{}}/>);
  expect(html).toContain('Try a frame');
  expect(html).toContain('Choose a section');
});
it('omits inactive or empty sections',()=>{
  const slides=sectionHighlights([],{tools:['pdf'],free:false,prices:false,categories:false,recent:false,shelves:[]});
  expect(slides.map(s=>s.ctaDestination)).toEqual(['#daily-quiz','page:mock','#study-library','#study-exams','#catalogSection','#studio-tool-pdf']);
});
