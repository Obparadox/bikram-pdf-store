import type { HomepageBannerRecord } from '../data/storeData';
import {isReferral} from '../data/referrals';

export type Action='homeOpen'|'homeClick'|'pageOpen'|'pageClick';
export type Statistic=Record<Action,number> & {day:string;offerId:string};
export const indiaDay=(now=Date.now())=>String(Math.floor((now+19800000)/86400000));
export const dateLabel=(day:string)=>new Date(Number(day)*86400000).toISOString().slice(0,10);

const recent=new Map<string,number>();
export function acceptTap(key:string,now:number){
  const last=recent.get(key);
  if(last!==undefined && now-last>=0 && now-last<30000)return false;
  recent.set(key,now);
  return true;
}

export function summarise(posts:HomepageBannerRecord[],data:Statistic[]){
  const rows=new Map<string,{id:string;name:string;opens:number;home:number;directory:number;clicks:number}>();
  const entry=(id:string,name:string)=>({id,name,opens:0,home:0,directory:0,clicks:0});
  for(const p of posts.filter(isReferral))rows.set(p.bannerId,entry(p.bannerId,p.title));
  for(const d of data){
    const row=rows.get(d.offerId)??entry(d.offerId,d.offerId);
    row.opens+=d.homeOpen+d.pageOpen;
    row.home+=d.homeClick;
    row.directory+=d.pageClick;
    row.clicks=row.home+row.directory;
    rows.set(d.offerId,row);
  }
  return [...rows.values()].sort((a,b)=>b.clicks-a.clicks||b.opens-a.opens||a.name.localeCompare(b.name));
}

export function dailyCsv(posts:HomepageBannerRecord[],data:Statistic[]){
  const titles=new Map(posts.map(p=>[p.bannerId,p.title]));
  const quote=(text:string)=>'"'+(/^\s*[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""').replace(/[\n\r]/g,' ')+'"';
  return ['Date (IST),Offer ID,Offer,Home opens,Home clicks,Directory opens,Directory clicks',...data.map(d=>
    [dateLabel(d.day),quote(d.offerId),quote(titles.get(d.offerId)||''),d.homeOpen,d.homeClick,d.pageOpen,d.pageClick].join(','))].join('\r\n');
}
