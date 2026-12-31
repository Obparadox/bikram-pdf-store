export const goal=5;
export type Tier='signup'|'share';
export function rewardTier(price:number):Tier{return price<50?'share':'signup'}
export function inviteFor(url:string,book:string){
  const params=new URL(url).searchParams;
  const code=params.get('invite');
  return params.get('book')===book && code && /^[a-zA-Z0-9]{20}$/.test(code)?code:null;
}
export function rewardLink(current:string,book:string,code?:string){
  const url=new URL('./',current);
  url.searchParams.set('book',book);
  if(code)url.searchParams.set('invite',code);
  return url.href;
}
export function waitSeconds(count:number,updated:number,now:number){
  return count?Math.max(0,Math.ceil((updated+30000-now)/1000)):0;
}
// Only the explicit invite sign-in button opts into crediting a registration.
let consent:{book:string;code:string;until:number}|undefined;
export function acceptInvite(book:string,code:string){
  consent={book,code,until:Date.now()+300000};
}
export function consumeInvite(){
  const invite=consent;
  consent=undefined;
  return invite && Date.now()<invite.until?invite:null;
}
