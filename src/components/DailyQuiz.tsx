import {useEffect,useState} from 'react';
import bank from '../practice/questions.json';
import {useTranslate} from '../language';

type Question=[string,string[],number,string,string];
export const indiaDay=(now=Date.now())=>Math.floor((now+19800000)/86400000);
export function dailySet(day:number){
  return Array.from({length:5},(_,i)=>bank[((day*5+i)*37)%bank.length] as Question);
}
const valid=(answers:unknown):answers is number[]=>Array.isArray(answers)&&answers.length===5&&answers.every(a=>Number.isInteger(a)&&a>=0&&a<4);
export function DailyQuiz(){
  const [day,setDay]=useState(()=>indiaDay());
  useEffect(()=>{
    const timer=setInterval(()=>setDay(indiaDay()),30000);
    return ()=>clearInterval(timer);
  },[]);
  return <Round key={day} day={day}/>;
}
function Round({day}:{day:number}){
  const tr=useTranslate();
  const key='bikram.quiz.v1';
  const questions=dailySet(day);
  const [saved,setSaved]=useState(true);
  const [result,setResult]=useState<number[]|null>(()=>{
    try{
      const last=JSON.parse(localStorage.getItem(key)||'null');
      if(last?.day===day&&valid(last.answers))return last.answers;
    }catch{}
    return null;
  });
  const [answers,setAnswers]=useState<number[]>([]);
  const [step,setStep]=useState(0);
  const [prompt,choices]=questions[step];
  const score=result?.filter((a,i)=>a===questions[i][2]).length;
  function submit(){
    if(!valid(answers))return;
    setResult(answers);
    try{localStorage.setItem(key,JSON.stringify({day,answers}))}catch{setSaved(false)}
  }
  return <section id="daily-quiz" className="scroll-mt-40 rounded-2xl bg-indigo-950 text-white p-5 sm:p-7 grid md:grid-cols-[1fr_2fr] gap-5">
    <div>
      <p className="uppercase tracking-widest text-xs font-bold text-amber-300">{tr('Daily quiz')} · {new Date(day*86400000).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'})}</p>
      <h2 className="font-editorial text-2xl font-semibold mt-2">{tr('5 questions, 1 minute')}</h2>
      <p className="text-sm text-indigo-100 mt-2">WBPSC Clerkship · {tr(saved?'Score saved on this device only':'Storage unavailable')}</p>
      <a className="inline-block mt-4 text-amber-300 underline" href="./wbpsc-clerkship.html">{tr('WBPSC Clerkship · Free mock test')}</a>
    </div>
    {result?<div><h3 role="status" className="text-3xl font-bold">{score} / 5</h3>
      <details className="mt-3"><summary className="cursor-pointer">{tr('Review answers')}</summary>
      {questions.map(([q,opts,correct,why],i)=><div className="py-3 border-b border-white/20" key={i}>
        <p>{i+1}. {q}</p><p className="text-amber-200">{result[i]===correct?'✓':'✗ '+opts[result[i]]+' →'} {opts[correct]}</p>
        <p className="text-sm">{why}</p></div>)}</details>
    </div>:<div><fieldset key={step}><legend aria-live="polite" className="font-semibold">{step+1}/5 · {prompt}</legend>
      <div className="grid sm:grid-cols-2 gap-2 my-3">{choices.map((choice,i)=>
        <button type="button" key={i} aria-pressed={answers[step]===i} onClick={()=>{const next=[...answers];next[step]=i;setAnswers(next)}}
          className="rounded-xl border border-white/40 p-3 text-left hover:border-amber-300 aria-pressed:bg-amber-300 aria-pressed:text-indigo-950">{choice}</button>)}</div>
      </fieldset>
      <div className="flex justify-between"><button type="button" disabled={!step} className="disabled:opacity-40" onClick={()=>setStep(step-1)}>{tr('Previous')}</button>
      <button type="button" disabled={answers[step]===undefined} className="px-5 py-2 rounded-xl bg-white text-indigo-950 font-bold disabled:opacity-50" onClick={()=>step<4?setStep(step+1):submit()}>{tr(step===4?'Check answers':'Next')}</button></div>
    </div>}
  </section>
}
