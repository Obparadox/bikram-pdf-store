import type { BookItem, OrderRecord } from '../data/storeData';

export const exams = [
  {name:'Railway', match:/\b(?:railways?|rrb|rrc|ntpc|alp|rpf|group d|station master)\b|রেলওয়ে|রেলওয়ে|रेलवे/i},
  {name:'SSC', match:/\b(?:ssc|cgl|chsl|mts|cpo|sscgd)\b|এসএসসি|एसएससी/i},
  {name:'WBPSC', match:/\b(?:wbpsc|wbcs|psc|clerkship|miscellaneous services|food si)\b|ক্লার্কশিপ|ডব্লিউবিপিএসসি/i},
  {name:'Banking', match:/\b(?:ibps|sbi|rbi|iibf|nabard|bank(?:ing)? (?:po|clerk|exam|exams|assistant))\b|ব্যাংক পরীক্ষা|बैंक परीक्षा/i},
  {name:'Police', match:/\b(?:police|wbp|constable|bsf|crpf|cisf|capf|sub inspector|rpf)\b|পুলিশ|पुलिस/i},
  {name:'WBSSC', match:/\b(?:wbssc|slst|wbslst)\b/i},
  {name:'GK & GS', match:/\b(?:gk|gs|general (?:knowledge|science|studies|awareness)|current affairs)\b|সাধারণ জ্ঞান|सामान्य ज्ञान/i},
  {name:'Maths & reasoning', match:/\b(?:maths?|mathematics|arithmetic|reasoning|quantitative aptitude)\b|গণিত|রিজনিং|गणित/i},
];

export function collectionsFor(book:BookItem) {
  const explicit = book.examRelevance ?? [];
  const text = [book.title,book.subtitle,book.subcategory,...(book.tags || []),...explicit].join(' ').normalize('NFKC').replace(/[_–—-]/g,' ');
  return exams.filter(e=>explicit.includes(e.name) || e.match.test(text)).map(e=>e.name);
}

export function purchasedTitles(orders:OrderRecord[],uid?:string) {
  const entries = new Map<string,string>();
  for (const o of orders) {
    if (!uid || o.userId!==uid || o.status!=='verified_delivered' || (o.paymentStatus && o.paymentStatus!=='verified')) continue;
    for(const item of o.items) entries.set(item.id,item.title);
  }
  return entries;
}

export function readExamChoices(data:FormData, original:string[] = []) {
  const keep = original.filter(name=>!exams.some(e=>e.name===name));
  return [...keep,...exams.filter(e=>data.getAll('examChoice').includes(e.name)).map(e=>e.name)];
}
