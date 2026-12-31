import {EXAM_PAGES} from '../src/data/examPages';
import { loanServices } from '../src/data/loanServices';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createCanvas } from '@napi-rs/canvas';
import config from '../firebase-applet-config.json' with {type:'json'};
import type { Plugin } from 'vite';

type Page = {file:string; title:string; summary:string; badge:string; key?:string; target?:string; exams?:string[]};
const root='https://obparadox.github.io/bikram-pdf-store/';
const brand='Bikram PDF Store';
const base:Page[]=[
  {file:'index.html',title:'Free exam PDFs for WBPSC, SSC, Railway and Police',summary:'Browse Railway, SSC and West Bengal exam books, free PDF notes, passport photo tools and digital services in Gumki, West Bengal.',badge:'Study library'},
  {file:'offers.html',title:'Offers and referrals',summary:'Compare app offers, referral codes, eligibility and claim steps. Bikram PDF may earn a referral reward.',badge:'Offers'},
  {file:'a4-photo-print.html',title:'A4 photo printing',summary:'Arrange multiple photos on A4 with cut borders and save a printable PDF.',badge:'Print studio'},
  {file:'passport-photo-print.html',title:'Passport photo studio',summary:'Prepare passport photos and arrange multiple copies on one print sheet.',badge:'Print studio'},
  {file:'pmjay-card-printer.html',title:'Farmer ID, PMJAY and e-Ration card printer',summary:'Prepare a printable A4 sheet from card PDFs on your device.',badge:'Print studio'},
];
export const utilityPages:Page[] = [
  ['tool','qr','QR code generator','Turn a link or text into a downloadable QR code on your device.'],
  ['tool','cost','Printing cost calculator','Estimate paper sheets and printing charges for single or double-sided jobs.'],
  ['tool','image','Photo and signature resizer','Resize exam photos and signatures for online applications.'],
  ['tool','pdf','PDF tools','Merge PDFs, extract pages or compress documents on your device.'],
  ['tool','age','Exam age calculator','Calculate your age on a selected exam cutoff date.'],
  ['tool','checklist','Exam document checklist','Prepare your documents for exam applications.'],
  ...loanServices.map(({ id, title }) => ['service', id, title, 'Check current options on Spice Money Loan Kendra. Bikram PDF may earn a referral reward.']),
  ['service','print','Send files for printing','Choose print settings and send a PDF or photo to Bikram Digital Store through WhatsApp.'],
  ['service','svc-pan','PAN card assistance','Enquire about PAN applications, corrections and reprints.'],
  ['service','svc-voter','Voter ID assistance','Contact the shop for voter ID and reprint help.'],
  ['service','svc-pvc','PVC printing and lamination','Enquire about card printing and lamination.'],
  ['service','svc-csp','Banking and CSP services','Enquire about local CSP, recharge and bill services.'],
].map(([kind,id,title,summary])=>({key:kind+':'+id,file:kind+'-'+id+'.html',title,summary,target:'?'+kind+'='+id,badge:kind==='tool'?'Free smart tool':'Shop services'}));

const examTitle:Record<string,RegExp>={
  wbpsc:/\b(wbpsc|wbcs|clerkship|miscellaneous)\b/i,
  ssc:/\b(ssc|cgl|chsl|mts|gd)\b/i,
  railway:/\b(rrb|railways?|ntpc|group d|alp|loco)\b/i,
  police:/\b(police|wbp|kp|constable|warder)\b/i
};
interface PublicRow {name:string;fields:Record<string,{stringValue?:string;booleanValue?:boolean;timestampValue?:string;nullValue?:null}>}
export function listing(kind:'book'|'offer',doc:PublicRow, now=Date.now()):Page|null {
  const id=doc.name.split('/').pop()||'';
  const f=doc.fields;
  const title=f.title?.stringValue?.trim().replace(/\s+/g,' ').slice(0,140);
  const offer=kind==='offer';
  if(!title || !/^[A-Za-z0-9_-]{1,160}$/.test(id) || !f[offer?'isActive':'isPublished']?.booleanValue) return null;
  if(offer){
    if(!id.startsWith('referral-'))return null;
    for(const key of ['startAt','endAt']){
      const v=f[key];if(!v || 'nullValue' in v || v.stringValue==='')continue;
      const time=Date.parse(v.timestampValue||v.stringValue||'');
      if(!Number.isFinite(time) || (key==='startAt'?time>now:time<=now))return null;
    }
  }
  const exams=!offer && f.accessType?.stringValue==='free'
    ? EXAM_PAGES.filter(e=>examTitle[e.slug]?.test(title)).map(e=>e.slug) : [];
  return {...(exams.length?{exams}:{}),key:kind+':'+id,file:kind+'-'+id+'.html',title,
    badge:offer?'Referral offer':'PDF book',
    summary:offer?'Check '+title+' eligibility and current terms before claiming. Bikram PDF may earn a referral reward.':
      'Explore '+title+' in the Bikram PDF catalogue. Check the edition, page count and current availability.',
    target:(offer?'offers.html':'')+'?'+kind+'='+id};
}

// Anonymous, public-only queries. Never request PDF locations, contact data or order records.
async function published(kind:'book'|'offer'){
  const offer=kind==='offer', flag=offer?'isActive':'isPublished';
  const endpoint='https://firestore.googleapis.com/v1/projects/'+config.projectId+'/databases/'+config.firestoreDatabaseId+'/documents:runQuery';
  const query={from:[{collectionId:offer?'homepage_banners':'books'}],
    select:{fields:['title',flag,...(offer?['startAt','endAt']:['accessType'])].map(fieldPath=>({fieldPath}))},
    where:{fieldFilter:{field:{fieldPath:flag},op:'EQUAL',value:{booleanValue:true}}},limit:500};
  try {
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({structuredQuery:query}),signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error(String(res.status));
    const rows=await res.json() as {document?:PublicRow}[];
    return rows.flatMap(r=>r.document?[listing(kind,r.document)]:[]).filter((p):p is Page=>!!p);
  } catch { console.warn('Public '+kind+' metadata unavailable. Using regular store links.');return []; }
}

function card(p:Page){
  const canvas=createCanvas(1200,630), ctx=canvas.getContext('2d');
  const bg=ctx.createLinearGradient(0,0,1200,630);
  bg.addColorStop(0,'#111a3d');bg.addColorStop(1,p.badge==='Referral offer'?'#86296b':'#2847a4');
  ctx.fillStyle=bg;ctx.fillRect(0,0,1200,630);
  ctx.strokeStyle='#ffffff18';ctx.lineWidth=3;
  for(let r=80;r<700;r+=46){ctx.beginPath();ctx.arc(1160,90,r,0,Math.PI*2);ctx.stroke();}
  ctx.fillStyle='#ffc95b';ctx.fillRect(70,70,9,42);ctx.font='bold 34px sans-serif';ctx.fillText(brand,100,103);
  ctx.fillStyle='#b5f5e6';ctx.font='bold 27px sans-serif';ctx.fillText(p.badge.toUpperCase(),73,196);
  ctx.fillStyle='white';ctx.font='bold 65px sans-serif';
  const lines:string[]=[];let line='';
  for(const word of p.title.split(' ')){
    if(line && ctx.measureText(line+' '+word).width>1050){lines.push(line);line='';}
    line=(line+' '+word).trim();
  }
  lines.push(line);
  lines.slice(0,3).forEach((l,i)=>ctx.fillText(l+(i===2&&lines.length>3?'…':''),70,289+81*i,1050));
  ctx.fillStyle='#d9e5ff';ctx.font='28px sans-serif';ctx.fillText('obparadox.github.io/bikram-pdf-store',73,561);
  return canvas.toBuffer('image/jpeg',88);
}

const esc=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function writePages(dir:string,extras:Page[]){
  const exams=EXAM_PAGES.map<Page>(e=>({file:'exam-'+e.slug+'.html',title:e.title,summary:e.summary,badge:e.name,target:'?exam='+e.slug,key:'exam:'+e.slug}));
  const pages=[...base,...exams,...utilityPages,...extras];
  const html=(file:string)=>fs.readFileSync(path.join(dir,file),'utf8');
  const home=html('index.html'), directory=html('offers.html');
  const urls:string[]=[];
  fs.mkdirSync(path.join(dir,'cards'),{recursive:true});
  for(const p of pages){
    const url=root+(p.file==='index.html'?'':p.file);
    urls.push(url);
    const bytes=card(p),image='cards/'+createHash('sha256').update(bytes).digest('hex').slice(0,16)+'.jpg';
    fs.writeFileSync(path.join(dir,image),bytes);
    const title=esc(p.title+' | '+brand),desc=esc(p.summary);
    const source=p.target?(p.target.startsWith('offers')?directory:home):html(p.file);
    const structured=JSON.stringify({'@context':'https://schema.org','@type':p.file==='index.html'?'WebSite':p.key?.startsWith('book:')?'Book':'WebPage',
      url,name:p.title,description:p.summary,image:root+image}).replaceAll('<','\\u003c');
    const tags=`<title>${title}</title>
<script type="application/ld+json">${structured}</script>
<link rel="canonical" href="${url}">
<meta name="description" content="${desc}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${brand}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${root+image}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${title}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}"><meta name="twitter:image" content="${root+image}">`;
    const links=pages.filter(x=>x.target&&(p.file==='offers.html'?x.key?.startsWith('offer:'):!x.key?.startsWith('offer:')));
    const exam=p.key?.startsWith('exam:')?p.key.slice(5):'';
    const examLinks=exam?extras.filter(b=>b.exams?.includes(exam)).map(b=>'<p><a href="./'+b.file+'">'+esc(b.title)+'</a></p>').join(''):'';
    const fallback=p.target?`<h1>${esc(p.title)}</h1><p>${desc}</p>${examLinks}<a href="./${p.target}">Open in store</a>`:
      `<noscript><h1>${title}</h1><p>${desc}</p>${links.map(x=>'<p><a href="./'+x.file+'">'+esc(x.title)+'</a></p>').join('')}</noscript>`;
    const output=source.replace(/<link rel="canonical"[^>]*>/g,'').replace(/<meta\s+(?:name="(?:description|twitter:card)"|property="og:[^"]+")[^>]*>/g,'')
      .replace(/<title>.*?<\/title>/,()=>tags+(p.target?'<script>history.replaceState(null,"","./'+p.target+'")</script>':''))
      .replace('<div id="root"></div>',()=>'<div id="root">'+fallback+'</div>');
    fs.writeFileSync(path.join(dir,p.file),output.replace('</title>', '</title><script defer src="./shop-contacts.js"></script>'));
  }
  fs.writeFileSync(path.join(dir,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(url=>'<url><loc>'+url+'</loc></url>').join('\n')+'</urlset>');
  console.log('Generated public metadata for '+urls.length+' pages.');
}

export async function storePages():Promise<Plugin>{
  const items=process.env.GITHUB_ACTIONS==='true'?(await Promise.all([published('book'),published('offer')])).flat():[];
  return {name:'store-public-pages',apply:'build',
    config:()=>({define:{'import.meta.env.VITE_STORE_PAGES':JSON.stringify([...utilityPages,...items].map(p=>p.key))}}),
    writeBundle:{order:'post',sequential:true,handler(options){writePages(options.dir||'dist',items);}}};
}
