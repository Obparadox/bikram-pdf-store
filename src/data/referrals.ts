import type { HomepageBannerRecord } from './storeData';

export const offersHub = 'https://bit.ly/m/app2024';
export const isReferral = (post: Pick<HomepageBannerRecord,'bannerId'>) => post.bannerId.startsWith('referral-');

export function offerUrl(raw: string) {
  try {
    const url = new URL(raw.trim());
    return /^https:\/\//.test(raw.trim()) && url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

// Admin starter drafts from the owner's Bitly landing page. Check terms before publishing.
export const referralTemplates = [
  ['Google Pay','4mIAdvr','ws65a9i'], ['Meesho','4jxytVW'], ['PhonePe','41Xrlbw'],
  ['Slice Bank','3K9NcXT'], ['Navi UPI','4v3F8u0'], ['BHIM','43C6B9H','PVAoRl'],
  ['Super Money','3KmcwcT'], ['Kotak Mahindra','46KPG6Q'], ['Paytm','47a3HKA'],
  ['Airtel Payments Bank','4dDvjx6'], ['SBM ZET Credit Card','3HxrCvp'],
  ['Novio Credit Card','4yQW88i'], ['Flipkart Axis Bank Credit Card','flipkartaxis'],
  ['Bajaj Finserv UPI','3ToIacn','AADLUL'], ['Pop Club Credit Card','3QtaiIQ'],
  ['CRED','newoncred'], ['MobiKwik','newonmobikwik'], ['Bajaj EMI','4hqH8Iv'], ['Tide','4sCWFIG','SK1500'],
].map(([title,path,code=''])=>({title,code,url:'https://bit.ly/'+path+'?r=lp&m=Mncdf89Wfzq'}));

export function missingTemplates(posts: HomepageBannerRecord[]): HomepageBannerRecord[] {
  return referralTemplates.map(({title,url,code},index):HomepageBannerRecord=>({
    bannerId:'referral-bitly-'+new URL(url).pathname.slice(1),
    title,subtitle:code,description:'',imageUrl:'',imagePath:'',
    ctaLabel:'View offer',ctaDestination:url,desktopPosition:'auto',
    sortOrder:index+1,isActive:true
  })).filter(item=>!posts.some(p=>p.bannerId===item.bannerId ||
    offerUrl(p.ctaDestination)===item.ctaDestination ||
    (isReferral(p) && p.title.trim().toLowerCase()===item.title.toLowerCase())));
}

// Input is already filtered and sorted by admin priority. Treat the initial import as one release.
export function latestFirst(posts: HomepageBannerRecord[]) {
  const date = (p:HomepageBannerRecord) => Date.parse(p.startAt ||
    (p.bannerId.startsWith('referral-bitly-') ? '' : p.createdAt || '')) || 0;
  return [...posts].sort((a,b)=>date(b)-date(a));
}

export function homeOffers(posts: HomepageBannerRecord[]) {
  const top = posts.slice(0,3);
  return [...top,...latestFirst(posts.slice(3)).slice(0,2)];
}

export const offerLimits = {reward:100,cost:100,payout:140,steps:2000,terms:2000};
export const emptyDetails = {reward:'',cost:'',payout:'',steps:'',terms:''};
