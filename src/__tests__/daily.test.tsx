import {expect,it} from 'vitest';
import {dailySet,indiaDay} from '../components/DailyQuiz';
import {examPageFor} from '../data/examPages';
import {doesBookMatchNavCategory} from '../utils/homepageCatalog';
import type {BookItem} from '../data/storeData';
it('uses India midnight and rotates all 100 existing questions before repeating',()=>{
 const day=indiaDay(Date.parse('2027-01-01T18:29:59Z'));
 expect(indiaDay(Date.parse('2027-01-01T18:30:00Z'))).toBe(day+1);
 const set=Array.from({length:20},(_,i)=>dailySet(day+i)).flat();
 expect(new Set(set).size).toBe(100);
 for(const [,choices,answer] of set){expect(choices.length).toBe(4);expect(choices[answer]).toBeTruthy()}
});
it('routes the Police exam and avoids generic description matches',()=>{
 expect(examPageFor('police')?.navId).toBe('police-defence');
 const book={title:'WBPSC Clerkship',description:'SSC Railway',category:'Govt Exams'} as BookItem;
 expect(doesBookMatchNavCategory(book,'wbpsc')).toBe(true);
 expect(doesBookMatchNavCategory(book,'ssc')).toBe(false);
});

import {listing} from '../../scripts/storePages';
import {renderToStaticMarkup} from 'react-dom/server';
import {HomeShortcuts} from '../components/homepage/HomeShortcuts';
it('lists only published free books in static exam lists',()=>{
  const fields={title:{stringValue:'RRB NTPC'},isPublished:{booleanValue:true}};
  const row=(value:string)=>listing('book',{name:'books/test',fields:{...fields,accessType:{stringValue:value}}});
  expect(row('free')?.exams).toEqual(['railway']);
  expect(row('paid')?.exams).toBeUndefined();
});
it('keeps loans, exam links, search and frame access when CSP is disabled',()=>{
  const html=renderToStaticMarkup(<HomeShortcuts free tools frames services={false} onBrowse={()=>{}} onSearch={()=>{}}/>);
  for(const target of ['#loanServices','frame-studio.html','hero-search-submit','hero-exam-wbpsc','hero-exam-ssc','hero-exam-police','hero-exam-railway'])expect(html).toContain(target);
});
