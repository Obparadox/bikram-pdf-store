import { useState } from 'react';
import QRCode from 'qrcode';
import { useTranslate } from '../../language';

const field='block w-full mt-1 p-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900';
const action='inline-flex items-center rounded-xl bg-indigo-700 text-white px-4 py-3 font-semibold text-sm disabled:opacity-40 cursor-pointer';

export function QrTool(){
  const tr=useTranslate();
  const [value,change]=useState('');
  const [result,setResult]=useState({text:'',image:''});
  const [error,setError]=useState(false);
  const text=value.trim();
  return <div className="grid sm:grid-cols-2 gap-6">
    <form onSubmit={async e=>{
      e.preventDefault();if(!text)return;
      setError(false);
      try{setResult({text,image:await QRCode.toDataURL(text,{width:1024,margin:4,errorCorrectionLevel:'M'})});}
      catch{setError(true);}
    }}>
      <label className="font-semibold text-sm">{tr("Website link or text")}
        <textarea rows={4} maxLength={600} className={field} placeholder="https://" value={value} onChange={e=>{change(e.target.value);setError(false);}}/>
      </label>
      <p className="my-3 text-xs">{tr("Anyone who scans this code can read its contents.")}</p>
      <button disabled={!text} className={action}>{tr("Generate QR code")}</button>
      {error && <p role="alert">{tr("Try a shorter message.")}</p>}
    </form>
    {result.image && text===result.text && <div className="flex flex-col items-center gap-3">
      <img className="w-56 rounded-xl border" width="224" height="224" src={result.image} alt={tr("QR code")}/>
      <a className={action} href={result.image} download="Bikram-QR.png">{tr("Download PNG")}</a>
    </div>}
  </div>;
}

export function printEstimate(pages:string,copies:string,rate:string,extra:string,duplex:boolean){
  if(![pages,copies].every(x=>/^\d{1,5}$/.test(x)&&Number(x)>0) ||
    ![rate,extra].every(x=>/^\d{1,5}(\.\d{1,2})?$/.test(x)))return null;
  const sides=Number(pages)*Number(copies);
  const sheets=(duplex?Math.ceil(Number(pages)/2):Number(pages))*Number(copies);
  const paise=sides*Math.round(Number(rate)*100)+Math.round(Number(extra)*100);
  return Number.isSafeInteger(paise)?{sides,sheets,total:paise/100}:null;
}

export function CostTool(){
  const tr=useTranslate();
  const [values,change]=useState(['1','1','','0']);
  const [duplex,setDuplex]=useState(false);
  const [pages,copies,rate,extra]=values;
  const result=printEstimate(pages,copies,rate,extra,duplex);
  return <div className="grid md:grid-cols-2 gap-5">
    <div className="grid sm:grid-cols-2 gap-3">
      {['Pages per copy','Copies','Rate per printed side (₹)','Extra charges per job (₹)'].map((label,i)=>
        <label key={label} className="font-medium text-sm">{tr(label)}
          <input type="number" inputMode={i<2?'numeric':'decimal'} min={i<2?1:0} step={i<2?1:0.01} className={field}
            value={values[i]} onChange={e=>change(values.map((v,j)=>j===i?e.target.value:v))}/>
        </label>)}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={duplex} onChange={e=>setDuplex(e.target.checked)}/>{tr("Double-sided printing")}</label>
      <button type="button" className="text-indigo-700 dark:text-indigo-300 font-bold text-sm" onClick={()=>{change(['1','1','','0']);setDuplex(false);}}>{tr("Reset")}</button>
    </div>
    <div className="rounded-2xl bg-indigo-950 text-white p-6 space-y-3" role="status">
      <h3 className="font-bold text-lg">{tr("Estimated cost")}</h3>
      {result?<><p className="text-3xl text-amber-300 font-bold">{result.total.toLocaleString('en-IN',{style:'currency',currency:'INR'})}</p>
        <p>{result.sheets} {tr("paper sheets")} · {result.sides} {tr("printed sides")}</p></>:<p>{tr("Enter whole pages, copies and a valid rate.")}</p>}
      <p className="text-xs text-indigo-100">{tr("Each copy starts on a new sheet. Rates are your own estimate.")}</p>
    </div>
  </div>;
}
