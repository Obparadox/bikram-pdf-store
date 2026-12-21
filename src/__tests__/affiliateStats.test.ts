import {it,expect} from 'vitest';
import {indiaDay,dateLabel,acceptTap,summarise,dailyCsv} from '../utils/affiliateStats';
import {missingTemplates} from '../data/referrals';
const posts=missingTemplates([]);
const row={offerId:posts[1].bannerId,day:'20808',homeOpen:1,homeClick:2,pageOpen:4,pageClick:3};
it('rolls over at midnight IST',()=>{
  expect(dateLabel(indiaDay(Date.parse('2026-12-21T18:29:59Z')))).toBe('2026-12-21');
  expect(dateLabel(indiaDay(Date.parse('2026-12-21T18:30:00Z')))).toBe('2026-12-22');
});
it('ignores repeat taps without suppressing another event',()=>{
  expect(acceptTap('a',0)).toBe(true);
  expect(acceptTap('a',29999)).toBe(false);
  expect(acceptTap('b',1)).toBe(true);
  expect(acceptTap('a',30000)).toBe(true);
});
it('ranks clicks from both surfaces across days including retired campaigns',()=>{
  const summary=summarise(posts,[row,{...row,day:'20809'},{...row,offerId:'referral-old'}]);
  expect(summary[0]).toMatchObject({id:row.offerId,clicks:10,opens:10,home:4,directory:6});
  expect(summary[1].id).toBe('referral-old');
  expect(summary[2].clicks).toBe(0);
});
it('neutralises formulas and excludes campaign URLs and codes from the CSV',()=>{
  const csv=dailyCsv([{...posts[1],title:'=1+1',subtitle:'secretCode'}],[row]);
  expect(csv).toContain("'=1+1");
  expect(csv).not.toContain('secretCode');
  expect(csv).not.toContain('https://');
});
