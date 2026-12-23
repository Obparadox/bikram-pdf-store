import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

it('shows the top action after scrolling and respects reduced motion',()=>{
  const events:Record<string,()=>void>={};
  const back={hidden:true,addEventListener:(key:string,cb:()=>void)=>{events[key]=cb;}};
  const root={querySelector:(selector:string)=>selector==='#back-top'?back:{addEventListener:vi.fn()}};
  const document={querySelector:()=>null,createElement:()=>({attachShadow:()=>root}),body:{append:vi.fn()}};
  let reduced=false;
  const window={scrollY:0,scrollTo:vi.fn(),matchMedia:()=>({matches:reduced}),addEventListener:back.addEventListener};
  runInNewContext(readFileSync('public/shop-contacts.js','utf8'),{document,window});
  expect(back.hidden).toBe(true);
  window.scrollY=350;
  events.scroll();
  expect(back.hidden).toBe(false);
  events.click();
  expect(window.scrollTo).toHaveBeenCalledWith({top:0,behavior:'smooth'});
  reduced=true;
  events.click();
  expect(window.scrollTo).toHaveBeenCalledWith({top:0,behavior:'instant'});
  window.scrollY=0;
  events.pageshow();
  expect(back.hidden).toBe(true);
});
