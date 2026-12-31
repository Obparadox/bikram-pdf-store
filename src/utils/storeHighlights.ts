import { STORE_SERVICES, type BookItem, type HomepageBannerRecord } from '../data/storeData';
import { loanServices } from '../data/loanServices';
import { isInlineBookCover } from './driveBookFiles';
import { withOffersSlide } from './homepageCatalog';

const shopCopy:Record<string,[string,string]> = {
  'svc-pan':['PAN card assistance','Applications, corrections and reprints'],
  'svc-voter':['Voter ID assistance','Find your voter ID or request a reprint'],
  'svc-pvc':['PVC printing & lamination','Print and protect your cards'],
  'svc-csp':['Banking & bill payments','Cash services, recharges and bill payments'],
};

function slide(id:string,title:string,subtitle:string,ctaLabel:string,ctaDestination:string): HomepageBannerRecord {
  return {bannerId:'store:'+id,title,subtitle,ctaLabel,ctaDestination,description:'',imageUrl:'',imagePath:'',
    desktopPosition:'auto',isActive:true,sortOrder:0};
}

export function storeHighlights(base:HomepageBannerRecord[],posts:HomepageBannerRecord[],books:BookItem[],
  now:number,services:boolean,tools:boolean) {
  const newest = books.filter(b=>b.isPublished===true && b.createdAt && Number.isFinite(Date.parse(b.createdAt)))
    .sort((a,b)=>Date.parse(b.createdAt!)-Date.parse(a.createdAt!) || a.id.localeCompare(b.id))[0];
  const highlights:HomepageBannerRecord[]=[];
  if(newest){
    const cover = newest.sampleThumbnailUrl || '';
    const price = newest.accessType==='free' || newest.price===0 ? 'Free' : '₹'+newest.price;
    highlights.push({...slide('latest',newest.title,price,'View book','book:'+newest.id),
      desktopPosition:'first',imageUrl:isInlineBookCover(cover) || /^https:\/\//i.test(cover) ? cover : ''});
  }
  if(services) highlights.push({...slide('print','Send files for printing','Select your print options and see the cost','Open print form','#printDesk'),
    desktopPosition:newest?'second':'first'});
  highlights.push(...withOffersSlide(base,posts,now));
  if(services){
    for(const {id,title,categoryNote} of STORE_SERVICES){
      const [heading,copy]=shopCopy[id] || [title,categoryNote];
      highlights.push(slide(id,heading,copy,'View service','#service-'+id));
    }
  }
  for(const {id,title,purpose} of loanServices){
    highlights.push(slide(id,title,purpose,'View service','#service-'+id));
  }
  if(tools) highlights.push(slide('tools','Smart Tools','Free tools for everyday tasks','Open tools','#smartToolsSection'));
  return highlights;
}

import type { SmartToolId } from './siteFeatures';

export const studioPages = {
  frames:'frame-studio.html', mock:'wbpsc-clerkship.html', passport:'passport-photo-print.html',
  a4:'a4-photo-print.html', cards:'pmjay-card-printer.html'
} as const;

const toolsCopy:Record<SmartToolId,[string,string]>={
  image:['Photo & Signature','Resize a photo for your application'],
  pdf:['PDF Tools','Merge, split or convert PDFs'],
  qr:['QR generator','Turn a link into a QR code'],
  cost:['Print calculator','Estimate your printing cost'],
  age:['Age Calculator','Check your age on the cut-off date'],
  checklist:['Document Checklist','Get your documents ready'],
};

interface Sections {
  tools:SmartToolId[];
  free:boolean;
  prices:boolean;
  categories:boolean;
  recent:boolean;
  shelves:[string,string,number][];
}

export function sectionHighlights(existing:HomepageBannerRecord[], sections:Sections) {
  const slides=[...existing];
  const add=(id:string,title:string,subtitle:string,cta:string,dest:string)=>{
    if (!slides.some(s=>s.ctaDestination===dest)) slides.push(slide(id,title,subtitle,cta,dest));
  };
  if(sections.tools.includes('image')){
    const frame=slide('frames','Frame Studio','Try your photo in 31 frame styles','Try a frame','page:frames');
    const lead=slides.find(s=>s.bannerId==='store:latest') ?? slides.find(s=>s.bannerId==='store:print');
    if(lead) slides[slides.indexOf(lead)]={...lead,desktopPosition:'second'};
    slides.unshift({...frame,desktopPosition:'first'});
  }
  add('quiz','Daily quiz','5 questions, 1 minute','Start practice','#daily-quiz');
  add('mock','WBPSC Clerkship · Free mock test','100 questions · 90 minutes','Start practice','page:mock');
  add('library','My Library','Find your saved and purchased books','Open library','#study-library');
  add('exams','Exam collections','Find Useful Competitive Exam PDFs','Explore Books','#study-exams');
  if(sections.free) add('free','Free Study Materials','Free PDFs','Explore Books','#freeStudyMaterialsSection');
  if(sections.prices) add('prices','Shop by Affordable Price Tiers','Browse available paid PDFs by budget.','Explore Books','#priceTiersSection');
  if(sections.categories) add('categories','Browse by Category','Find your next subject','Explore Books','#popularCategories');
  add('catalog','Catalogue','Explore the PDF catalogue','Explore Books','#catalogSection');
  for(const [id,label] of sections.shelves) add('shelf-'+id,label,'Book collections','Explore Books','shelf:'+id);
  if(sections.recent) add('recent','Recently viewed','Pick up where you left off','Explore Books','#recentlyViewedSection');
  for(const tool of sections.tools){
    const [title,copy]=toolsCopy[tool];
    add('tool-'+tool,title,copy,'Open tool','#studio-tool-'+tool);
  }
  if(sections.tools.includes('image')){
    add('passport','Passport Photo Print','Arrange copies on a 4 × 6 sheet','Open tool','page:passport');
    add('a4','A4 Photo Print','Arrange photos on one A4 sheet','Open tool','page:a4');
    add('cards','Card printer','Farmer ID / PMJAY / e-Ration Card Printer','Open tool','page:cards');
  }
  return slides;
}
