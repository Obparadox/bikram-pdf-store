import {useEffect,useState} from 'react';
import {Gift} from 'lucide-react';
import type {User} from 'firebase/auth';
import {collection,deleteDoc,doc,increment,onSnapshot,query,serverTimestamp,setDoc,updateDoc,where,writeBatch,type Timestamp} from 'firebase/firestore';
import {db} from '../firebase';
import type {BookItem} from '../data/storeData';
import {drivePdfViewUrl} from '../utils/driveBookFiles';
import {acceptInvite,consumeInvite,goal,inviteFor,rewardLink,rewardTier,waitSeconds,type Tier} from '../utils/reward';

type Reward={uid:string;email:string;book:string;tier:Tier;count:number;updated:Timestamp;link:string;code:string};
const button="inline-block rounded-xl px-4 py-2 font-semibold bg-amber-300 text-indigo-950 cursor-pointer disabled:opacity-60 disabled:cursor-default";
const rewards=()=>collection(db,'pdf_rewards');
const slot=(uid:string,id:string,tier:Tier)=>doc(db,'reward_slots',uid,'books',id+'.'+tier);
const issue='Could not sync reward progress. Check your connection and reopen this book.';
function useRewards(uid?:string){
  const [rows,set]=useState<Reward[]>([]);
  const [error,fail]=useState(false);
  useEffect(()=>onSnapshot(uid?query(rewards(),where('uid','==',uid)):rewards(),
    snap=>{if(!snap.metadata.hasPendingWrites)set(snap.docs.map(d=>({...d.data(),code:d.id} as Reward)))},
    ()=>fail(true)),[uid]);
  return {rows,error};
}
export function LibraryRewards({uid,books,open}:{uid:string;books:BookItem[];open:(id:string)=>void}){
  const {rows,error}=useRewards(uid);
  if(error)return <p role="status">{issue}</p>;
  if(!rows.length)return null;
  return <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950 p-4">
    <h3 className="font-bold">Share &amp; Unlock</h3>
    {rows.filter(r=>r.uid===uid).map(r=>{
      const b=books.find(b=>b.id===r.book);
      return <div key={r.code} className="flex justify-between flex-wrap gap-3 py-2 text-sm">
        <span>{b?.title||'PDF reward'} · {r.count}/5 {r.tier==='share'?'shares':'registrations'}</span>
        {r.link?<a className="underline" target="_blank" rel="noreferrer" href={drivePdfViewUrl(r.link)}>Open free PDF</a>:
          r.count===goal?'Awaiting approval':b&&<button type="button" onClick={()=>open(b.id)} className="underline">{rewardTier(b.price)===r.tier?'Continue':'Promotion changed'}</button>}
      </div>
    })}
  </div>
}

export function PdfReward({book,user,signIn}:{book:BookItem;user?:User|null;signIn?:()=>Promise<User|null>|void}){
  const id=book.id,tier=rewardTier(book.price),uid=user?.uid;
  const [paused,pause]=useState<boolean|null>(null);
  const [code,setCode]=useState<string|null>(null);
  const [reward,setReward]=useState<Reward>();
  const [problem,notify]=useState('');
  const [busy,lock]=useState(false);
  const [now,tick]=useState(Date.now);
  const invite=tier==='signup'?inviteFor(location.href,id):null;
  useEffect(()=>onSnapshot(doc(db,'reward_paused',id),s=>pause(s.exists()),()=>pause(true)),[id]);
  useEffect(()=>{
    if(!uid)return;
    return onSnapshot(slot(uid,id,tier),s=>{if(!s.metadata.hasPendingWrites)setCode(s.data()?.code||'')},()=>notify(issue));
  },[uid,id,tier]);
  useEffect(()=>{
    if(!code)return;
    return onSnapshot(doc(rewards(),code),s=>{
      if(!s.metadata.hasPendingWrites&&s.exists()&&s.data().uid===uid)setReward({...s.data(),code} as Reward);
    },()=>notify(issue));
  },[uid,code]);
  const count=reward?.count||0;
  const seconds=tier==='share'?waitSeconds(count,reward?.updated?.toMillis()||0,now):0;
  useEffect(()=>{
    if(!seconds)return;
    const timer=setTimeout(()=>tick(Date.now()),1000);
    return ()=>clearTimeout(timer);
  },[seconds,now]);
  if(paused===null||paused&&!count&&!reward?.link)return null;
  async function start(){
    lock(true);notify('');
    try{
      if(!uid){
        if(invite)acceptInvite(id,invite);
        try{await signIn?.()}catch{consumeInvite();notify('Sign in to continue.')}
      }else{
        const ref=doc(rewards()),batch=writeBatch(db);
        batch.set(slot(uid,id,tier),{code:ref.id});
        batch.set(ref,{uid,email:user?.email,book:id,tier,created:serverTimestamp(),updated:serverTimestamp(),count:0,link:''});
        await batch.commit();
      }
    }catch{notify(issue)}finally{lock(false)}
  }
  async function share(){
    if(!code||busy||seconds||count>=goal)return;
    const url=rewardLink(location.href,id,tier==='signup'?code:undefined);
    const text=book.title+' · Bikram PDF Store'+(tier==='signup'?' — If you join through this invitation, I may earn this PDF for free.':' — I may earn a free PDF for sharing.');
    lock(true);notify('');
    try{
      if(navigator.share)await navigator.share({title:book.title,text,url});
      else{
        const win=window.open('about:blank','_blank');
        if(!win){notify('Allow pop-ups to open WhatsApp.');return}
        win.opener=null;
        win.location.replace('https://wa.me/?text='+encodeURIComponent(text+'\n'+url));
      }
      if(tier==='share'){
        await updateDoc(doc(rewards(),code),{count:increment(1),updated:serverTimestamp()});
        tick(Date.now());
      }
    }catch(e){if((e as Error).name!=='AbortError')notify('Share could not be counted. Check your connection and try again.')}
    finally{lock(false)}
  }
  return <section className="my-4 rounded-2xl bg-indigo-950 text-white p-4 space-y-3 text-sm">
    <div className="flex items-center gap-2"><Gift size={19} className="text-amber-300"/><strong>Share &amp; Unlock</strong><span className="ml-auto tabular-nums">{count}/5</span></div>
    <progress aria-label="Reward progress" value={count} max={goal} className="block w-full h-2 accent-amber-300"/>
    {reward?.link?<a className={button} target="_blank" rel="noreferrer" href={drivePdfViewUrl(reward.link)}>Open free PDF</a>:
    count===goal?<p role="status">Goal reached! Your free PDF is awaiting shop approval. Check My Library for delivery.</p>:
    paused?<p>Promotion paused. Your progress is saved.</p>:<>
      <p>{tier==='share'?'Get this PDF free after 5 share actions. Use the button below once every 30 seconds. We count share actions, not confirmed deliveries.':'Get this PDF free when 5 new users register with Google through your link. One credit per account.'} Shop approval required.</p>
      {!uid&&invite&&<p className="text-amber-200">Invited by a friend? Register here to give them one credit. Your email stays private from them. Joining does not unlock this book for you.</p>}
      {!uid||code===''?<button type="button" className={button} disabled={busy} onClick={start}>{uid?'Start earning':invite?'Join with Google & credit friend':'Sign in to start'}</button>:
      <button type="button" className={button} disabled={busy||!reward||seconds>0} onClick={share}>{seconds?'Share again in '+seconds+'s':tier==='signup'?'Invite a friend':typeof navigator.share==='function'?'Share this PDF listing':'Share on WhatsApp'}</button>}
    </>}
    {problem&&<p role="alert">{problem}</p>}
  </section>
}

export function RewardAdmin({books}:{books:BookItem[]}){
  const {rows,error}=useRewards();
  const [off,setOff]=useState<string[]|null>(null);
  const [info,setInfo]=useState('');
  const [busy,lock]=useState(false);
  useEffect(()=>onSnapshot(collection(db,'reward_paused'),s=>setOff(s.docs.map(d=>d.id)),()=>setInfo(issue)),[]);
  async function save(work:()=>Promise<void>){
    lock(true);
    try{await work();setInfo('Saved.')}catch{setInfo('Could not save. Check admin access and refresh. You cannot approve your own reward.')}
    finally{lock(false)}
  }
  const pending=rows.filter(r=>r.count===goal&&!r.link);
  return <section className="p-5 my-4 rounded-xl border space-y-3 text-sm">
    <h2 className="text-xl font-bold">Share &amp; Unlock</h2>
    <p>{pending.length} awaiting approval · {rows.filter(r=>r.link).length} delivered · {rows.filter(r=>r.count<goal).length} in progress</p>
    <p role="status">{error?issue:info}</p>
    <details><summary className="cursor-pointer">Manage promotions by book</summary>
      {books.filter(b=>b.isPublished&&b.accessType==='paid'&&b.price>0).map(b=>{
        const ref=doc(db,'reward_paused',b.id);
        const paused=off?.includes(b.id);
        return <div key={b.id} className="py-2 flex flex-wrap gap-3 items-center justify-between">
          <span>{b.title} · ₹{b.price} · {b.price<50?'5 shares':'5 registrations'}</span>
          <button type="button" className={button} disabled={busy||!off} onClick={()=>save(()=>paused?deleteDoc(ref):setDoc(ref,{paused:true}))}>{paused?'Resume':'Pause'}</button>
        </div>
      })}
    </details>
    {pending.length>0&&<p>In Drive, grant Viewer access only to the email shown. Keep general access restricted. Paste that file’s link below.</p>}
    {pending.map(r=><form key={r.code} className="border-t py-3 space-y-2" onSubmit={e=>{
      e.preventDefault();
      const link=drivePdfViewUrl(String(new FormData(e.currentTarget).get('url')));
      if(!link){setInfo('Use a valid Google Drive file link.');return}
      void save(()=>updateDoc(doc(rewards(),r.code),{link,updated:serverTimestamp()}));
    }}>
      <strong>{books.find(b=>b.id===r.book)?.title||r.book} · {r.email} · 5 {r.tier==='share'?'shares':'registrations'}</strong>
      <input aria-label="Restricted Drive file link" name="url" required type="url" placeholder="https://drive.google.com/file/d/…" className="w-full p-2 rounded border bg-transparent"/>
      <label className="block"><input type="checkbox" required/> I granted this customer access to the correct PDF.</label>
      <button type="submit" className={button} disabled={busy}>Approve &amp; deliver</button>
    </form>)}
    <details><summary className="cursor-pointer">Reward activity</summary>
      {rows.map(r=><p key={r.code} className="py-1 break-words">{books.find(b=>b.id===r.book)?.title||r.book} · {r.email} · {r.count}/5 {r.tier==='share'?'shares':'registrations'} · {r.link?'Delivered':r.count===goal?'Pending':'In progress'}</p>)}
    </details>
  </section>
}
