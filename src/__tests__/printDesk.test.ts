import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrintDesk } from '../components/PrintDesk';
import {expect,it} from 'vitest';
import {printChat, photoChat, photoPacks, quotePrint} from '../utils/printChat';
import {readFileSync} from 'node:fs';

it('drafts print settings only to the confirmed WhatsApp shop',()=>{
  const url=new URL(printChat({copies:'3',paper:'A4',ink:'B&W',side:'Double-sided'}));
  expect(url.origin+url.pathname).toBe('https://wa.me/919641570914');
  expect(url.searchParams.get('text')).toContain('Copies: 3\nPaper: A4\nB&W · Double-sided');
});
it('keeps photo prints single sided and does not collect files',()=>{
  const url=new URL(printChat({copies:'2',paper:'4 × 6 photo',ink:'Colour',side:'Double-sided'}));
  expect(url.searchParams.get('text')).toContain('Colour · Single-sided');
  const html=readFileSync('public/service-print.html','utf8');
  expect(html).not.toMatch(/type="file"|localStorage|firebase|fetch\(/);
  expect(html).toContain('https://wa.me/919641570914');
});

it('opens the inline print desk for QR visitors and leaves it collapsed by default',()=>{
  const qr=renderToStaticMarkup(createElement(PrintDesk,{expanded:true}));
  expect(qr).toMatch(/<details[^>]* open=""/);
  expect(qr).toContain('Open WhatsApp');
  expect(qr).not.toContain('type="file"');
  expect(renderToStaticMarkup(createElement(PrintDesk,{}))).not.toMatch(/<details[^>]* open=/);
});
it('uses the shop number on both floating links and hides the controls in print',()=>{
  const js=readFileSync('public/shop-contacts.js','utf8');
  expect(js).toContain('tel:+919641570914');
  expect(js).toContain('https://wa.me/919641570914');
  expect(js).toContain('@media print');
  expect(js).toContain('position:fixed');
});


it('counts odd double-sided sets separately and asks for pricing on custom paper',()=>{
  const job={pages:'5',copies:'3',paper:'Ask shop',ink:'B&W',side:'Double-sided'};
  expect(quotePrint(job)).toMatchObject({sides:15,sheets:9,total:null});
  expect(new URL(printChat(job)).searchParams.get('text')).toContain('Sheets: 9\nPlease confirm the price.');
  for(const pages of ['0','-4','1.5',''])expect(quotePrint({...job,pages})).toBeNull();
  expect(quotePrint({...job,copies:'1000'})).toBeNull();
});
it('counts photos as single-sided prints regardless of previous duplex selection',()=>{
  expect(quotePrint({paper:'4 × 6 photo',pages:'2',copies:'3',ink:'Colour',side:'Double-sided'}))
    .toMatchObject({sides:6,sheets:6});
});

it('prices A4 per printed side and includes the exact estimate in chat',()=>{
  const job={pages:'5',copies:'2',paper:'A4',ink:'B&W',side:'Double-sided'};
  expect(quotePrint(job)).toMatchObject({sheets:6,total:30});
  expect(quotePrint({...job,ink:'Colour'})).toMatchObject({total:50});
  expect(new URL(printChat(job)).searchParams.get('text')).toContain('Estimated cost: ₹30');
  expect(renderToStaticMarkup(createElement(PrintDesk,{}))).toContain('₹3');
});

it('uses fixed photo pack totals and drafts matching WhatsApp messages',()=>{
  expect(photoPacks.map(p=>[p.copies,p.price])).toEqual([[3,15],[6,25],[12,40]]);
  for(const pack of photoPacks){
    const url=new URL(photoChat(pack));
    expect(url.pathname).toBe('/919641570914');
    expect(url.searchParams.get('text')).toContain('Copies: '+pack.copies+'\nEstimated cost: ₹'+pack.price);
  }
});

it('shows all five rates as selectable choices in the open QR form before WhatsApp',()=>{
  const html=renderToStaticMarkup(createElement(PrintDesk,{expanded:true}));
  const form=html.slice(html.indexOf('<form'),html.indexOf('Open WhatsApp'));
  const choices=form.match(/<option[^>]*>[^<]*₹[^<]*<\/option>/g) ?? [];
  expect(form).toContain('name="requirement"');
  expect(form.indexOf('<output')).toBeGreaterThan(form.lastIndexOf('</select>'));
  expect(form).toMatch(/<output[^>]*>₹3<\/output>/);
  expect(choices.map(b=>b.match(/₹\d+/)?.[0])).toEqual(['₹3','₹5','₹15','₹25','₹40']);
  expect(form).toContain('Estimated cost');
  expect(form).toContain('Pages per copy');
});
