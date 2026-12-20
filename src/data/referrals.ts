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
