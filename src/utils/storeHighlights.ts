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
    for(const {id,title,purpose} of loanServices){
      highlights.push(slide(id,title,purpose,'View service','#service-'+id));
    }
  }
  if(tools) highlights.push(slide('tools','Smart Tools','Free tools for everyday tasks','Open tools','#smartToolsSection'));
  return highlights;
}
