import { printEstimate } from './printEstimate';

type PrintJob = {copies:string; ink:string; paper:string; side:string; pages?:string};
export const rates: Record<string, Record<string,string>> = { A4: {'B&W':'3', Colour:'5'} };
export const photoPacks = [
  {copies:3, price:15}, {copies:6, price:25}, {copies:12, price:40},
] as const;

export function photoChat(pack:typeof photoPacks[number]) {
  const message = ['Photo print request', 'Copies: '+pack.copies,
    'Estimated cost: ₹'+pack.price+' (subject to confirmation)', 'I will send the photo next.'].join('\n');
  return 'https://wa.me/919641570914?text='+encodeURIComponent(message);
}

export function quotePrint(job:PrintJob) {
  const {copies,ink,paper,side,pages='1'} = job;
  const duplex = paper !== '4 × 6 photo' && side === 'Double-sided';
  const rate = rates[paper]?.[ink];
  const counts = printEstimate(pages,copies,rate ?? '0','0',duplex);
  if (!counts || Number(copies)>999) return null;
  return {sides:counts.sides,sheets:counts.sheets,rate,total:rate ? counts.total : null};
}

// Keep the print desk independent of payment settings and customer accounts.
export function printChat(job:PrintJob) {
  const {copies,ink,paper,side,pages='1'}=job;
  const sides = paper === '4 × 6 photo' ? 'Single-sided' : side;
  const quote = quotePrint(job);
  const message = ['Print request', 'Copies: '+copies, 'Paper: '+paper, ink+' · '+sides,
    (paper==='4 × 6 photo'?'Photos':'Pages per copy')+': '+pages,
    ...(quote ? ['Sheets: '+quote.sheets,quote.total===null?'Please confirm the price.':'Estimated cost: ₹'+quote.total+' (subject to confirmation)'] : []),
    'I will send the file next.'].join('\n');
  return 'https://wa.me/919641570914?text='+encodeURIComponent(message);
}
