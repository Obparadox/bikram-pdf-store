import {doc,increment,setDoc} from 'firebase/firestore';
import {db} from '../firebase';
import {acceptTap,indiaDay,type Action} from './affiliateStats';

export function recordOffer(offerId:string,action:Action){
  if(!navigator.onLine || !/^referral-[a-zA-Z0-9_-]{1,128}$/.test(offerId) ||
     !acceptTap(offerId+':'+action,Date.now()))return;
  const day=indiaDay();
  const add=(key:Action)=>increment(action===key?1:0);
  void setDoc(doc(db,'offer_metrics',day+'_'+offerId),{
    day,offerId,homeOpen:add('homeOpen'),homeClick:add('homeClick'),
    pageOpen:add('pageOpen'),pageClick:add('pageClick')
  },{merge:true}).catch(()=>{ /* Analytics must never block an offer. */ });
}
