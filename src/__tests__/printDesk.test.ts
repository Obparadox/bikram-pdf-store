import {expect,it} from 'vitest';
import {printChat} from '../../public/print-chat.js';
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
