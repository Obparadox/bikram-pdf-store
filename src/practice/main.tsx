import {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Clock3, GraduationCap, LayoutGrid, ArrowRight, BookOpen, Flag} from 'lucide-react';
import data from './questions.json';
import './practice.css';

const questions = data as [string,string[],number,string,string][];
const tests = [
  {name:'Full mock',start:0,count:100,min:90},
  {name:'English',start:0,count:30,min:18},
  {name:'General knowledge',start:30,count:30,min:15},
  {name:'Arithmetic',start:70,count:30,min:30},
];
const sections = [['English',0],['GK',30],['Maths',70]] as const;
type Attempt = {mode:number,end:number,index:number,seen:number[],flags:number[],answers:Record<number,number>,done:boolean};
const key='bikram.wbpsc.v1';
function restore():Attempt|null {
  try {
    const a = JSON.parse(localStorage.getItem(key) || 'null');
    if(a && tests[a.mode] && Number.isFinite(a.end) && questions[a.index] && a.answers && Array.isArray(a.flags) && Array.isArray(a.seen))
      return {...a,done:a.done || Date.now()>=a.end};
  } catch {}
  return null;
}
function App(){
  const [attempt,set] = useState(restore);
  const [now,time] = useState(Date.now);
  const [filter,choose] = useState('All');
  const [offline,warn] = useState(false);
  const confirm = useRef<HTMLDialogElement>(null);
  const palette = useRef<HTMLDialogElement>(null);
  const end = attempt?.done ? undefined : attempt?.end;
  useEffect(()=>{
    document.getElementById('notes')!.hidden=!!attempt;
    try {
      if(attempt) localStorage.setItem(key,JSON.stringify(attempt));
      else localStorage.removeItem(key);
    } catch {warn(true)}
  },[attempt]);
  useEffect(()=>{
    if(!end)return;
    function tick(){
      time(Date.now());
      if(Date.now()>=end!)set(a=>a && {...a,done:true});
    }
    const id=setInterval(tick,500);
    document.addEventListener('visibilitychange',tick);
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',tick)};
  },[end]);
  function start(mode:number){
    const {min,start}=tests[mode];
    time(Date.now());
    set({mode,index:start,end:Date.now()+min*60000,seen:[start],flags:[],answers:{},done:false});
    choose('All');
    window.scrollTo(0,0);
  }
  const a=attempt;
  const brand=<header><GraduationCap/> WBPSC Clerkship <small>Part I</small><a href="./">Bikram PDF Store ↗</a></header>;
  const warning=offline && <p role="alert">Device storage unavailable. Keep this tab open.</p>;
  if(!a)return <>{brand}<main>{warning}
    <section className="hero"><small>FREE PRACTICE • বাংলা + ENGLISH</small>
    <h1>WBPSC Clerkship</h1>
    <p>100 questions　•　90 minutes　•　+1 / −0.25</p>
    <button onClick={()=>start(0)}>Start full mock <ArrowRight size={18}/></button></section>
    <h2>Section tests</h2>
    <div className="cards">{tests.slice(1).map(({name,min,count},i)=>
      <button key={name} onClick={()=>start(i+1)}>{name}<span>{count} questions · {min} min →</span></button>)}</div>
    <p>These drills reuse questions from the full mock. For a fresh score, take the full mock first. This is an unofficial practice set based on previous papers.</p>
    <p lang="bn">উত্তর এই ব্রাউজারে সেভ হবে। পাতা বন্ধ করলেও সময় চলবে। সময় শেষ হলে পরীক্ষা নিজে থেকেই জমা হবে।</p>
    <h2><BookOpen/> Revision desk</h2></main></>;
  const {index:i,answers,flags,seen,mode}=a;
  const test=tests[mode];
  const ids=Array.from({length:test.count},(_,j)=>j+test.start);
  const status=(j:number)=> answers[j]==null?'Skipped':answers[j]===questions[j][2]?'Correct':'Wrong';
  const count=(s:string)=>ids.filter(j=>status(j)===s).length;
  const skipped=count('Skipped'), answered=ids.length-skipped, correct=count('Correct'),wrong=count('Wrong');
  const marked=(j:number)=>flags.includes(j);
  if(a.done)return <>{brand}<main>{warning}
    <section className="hero"><small>{test.name} • RESULT</small>
    <h1>{correct-wrong/4} / {ids.length}</h1>
    <p>{correct} correct · {wrong} wrong · {skipped} skipped · {answered?Math.round(100*correct/answered)+'%':'—'} accuracy</p>
    <button onClick={()=>{set(null);window.scrollTo(0,0)}}>Back to tests</button> <button onClick={()=>start(mode)}>Retake</button></section>
    <details><summary>Topic breakdown</summary>
    <table><thead><tr><th>Topic</th><th>Right</th><th>Wrong</th><th>Skip</th></tr></thead>
    <tbody>{Array.from(new Set(ids.map(j=>questions[j][4]))).map(t=><tr key={t}><td>{t}</td>
      {['Correct','Wrong','Skipped'].map(s=><td key={s}>{ids.filter(j=>questions[j][4]===t && status(j)===s).length}</td>)}</tr>)}</tbody></table></details>
    <h2>Review answers</h2>
    <nav>{['All','Wrong','Skipped','Correct','Marked'].map(s=><button key={s} aria-pressed={filter===s} onClick={()=>choose(s)}>{s} {s==='Marked'?flags.length:s==='All'?ids.length:count(s)}</button>)}</nav>
    {ids.filter(j=>filter==='All'||status(j)===filter||(filter==='Marked'&&marked(j))).map(j=>{
      const [q,o,k,h,t]=questions[j];
      return <article key={j}><strong className={status(j)}>{status(j)}</strong> · {t}
        <h3>{j-test.start+1}. {q}</h3>Your answer • {o[answers[j]]??'—'}
        <p className="Correct">Correct answer • {o[k]}</p>{h}</article>;
    })}</main></>;
  const left=Math.max(0,Math.ceil((a.end-now)/1000));
  const [question,options]=questions[i];
  const update=(change:Partial<Attempt>)=>{
    set(Date.now()>=a.end?{...a,done:true}:{...a,...change});
  }
  function go(j:number,nextFlags=flags){
    palette.current?.close();
    if(j>=test.start+test.count){
      update({flags:nextFlags});
      confirm.current?.showModal();
    }else{
      update({index:j,flags:nextFlags,seen:seen.includes(j)?seen:[...seen,j]});
      window.scrollTo(0,0);
    }
  }
  const state=(j:number)=>marked(j)?answers[j]!=null?'Both':'Marked':answers[j]!=null?'Answered':seen.includes(j)?'Unanswered':'Unseen';
  const grid=<><h3>Question palette</h3>
    <div className="legend">{['Answered','Unanswered','Unseen','Marked','Both'].map(s=>
      <span key={s}><b className={s}>{ids.filter(j=>state(j)===s).length}</b> {s==='Both'?'Answered + marked':s}</span>)}</div>
    <div className="numbers">{ids.map(j=><button key={j} className={state(j)} aria-label={'Question '+(j-test.start+1)+' '+state(j)} aria-current={j===i} onClick={()=>go(j)}>{j-test.start+1}</button>)}</div></>;
  return <><header><strong>{test.name}</strong><span className={left<300?'Wrong':''}><Clock3 size={18}/> {Math.floor(left/60)}:{String(left%60).padStart(2,'0')}</span>
    <button className="primary" onClick={()=>confirm.current?.showModal()}>Submit</button></header>
    <div className="room"><div>{warning}
    <nav>{!mode && sections.map(([name,n],k)=><button key={n} aria-pressed={i>=n && i<(sections[k+1]?.[1]??100)} onClick={()=>go(n)}>{name}</button>)}
      <button className="mobile" aria-label="Open question palette" onClick={()=>palette.current?.showModal()}><LayoutGrid size={18}/> {answered}/{ids.length}</button></nav>
    <article><div className="line"><strong>Question {i-test.start+1} of {test.count}</strong><small>+1　−0.25</small></div>
      <progress value={answered} max={ids.length}/>
      <h2>{question}</h2>
      {options.map((option,k)=><button key={i+'-'+k} className="option" aria-pressed={answers[i]===k} onClick={()=>update({answers:{...answers,[i]:k}})}><b>{'ABCD'[k]}</b>{option}</button>)}
      <button onClick={()=>{const copy={...answers};delete copy[i];update({answers:copy})}}>Clear response</button>
    </article>
    <footer><button disabled={i===test.start} onClick={()=>go(i-1)}>Previous</button>
      <button className="flag" onClick={()=>go(i+1,marked(i)?flags.filter(j=>j!==i):[...flags,i])}><Flag size={15}/>{marked(i)?'Unmark':'Mark for review'} & next</button>
      <button className="primary" onClick={()=>go(i+1)}>{i===ids.at(-1)?'Finish':'Save & next'}</button></footer></div>
    <aside>{grid}</aside></div>
    <dialog ref={palette}><button onClick={()=>palette.current?.close()}>Close</button>{grid}</dialog>
    <dialog ref={confirm}><h2>Submit test?</h2><p>{answered} answered · {skipped} skipped · {flags.length} marked</p>
    <p>Selected answers count even when marked for review.</p>
    <button onClick={()=>confirm.current?.close()}>Continue test</button> <button className="primary" onClick={()=>{set({...a,done:true});window.scrollTo(0,0)}}>Submit test</button></dialog></>;
}
createRoot(document.getElementById('root')!).render(<App/>);
