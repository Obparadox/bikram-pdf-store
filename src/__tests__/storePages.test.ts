import {expect,it} from 'vitest';
import {listing} from '../../scripts/storePages';
import {printEstimate} from '../components/tools/ShopTools';

const title={stringValue:'Example'};
it('generates public book metadata without copying original or private fields',()=>{
  const name='books/book-1';
  const fields={title,pdfUrl:{stringValue:'restricted'},isPublished:{booleanValue:true}};
  const page=listing('book',{name,fields});
  expect(page?.file).toBe('book-book-1.html');
  expect(JSON.stringify(page)).not.toContain('restricted');
  expect(listing('book',{name,fields:{title}})).toBeNull();
  expect(listing('book',{name:'books/../bad?',fields})).toBeNull();
});
it('excludes disabled, expired, future and non-referral promotions',()=>{
  const name='homepage_banners/referral-google';
  const fields={title,isActive:{booleanValue:true}};
  expect(listing('offer',{name,fields})?.target).toBe('offers.html?offer=referral-google');
  expect(listing('offer',{name:'ordinary',fields})).toBeNull();
  expect(listing('offer',{name,fields:{title}})).toBeNull();
  expect(listing('offer',{name,fields:{...fields,endAt:{timestampValue:'2000-01-01'}}})).toBeNull();
  expect(listing('offer',{name,fields:{...fields,startAt:{stringValue:'2099-01-01'}}})).toBeNull();
});
it('charges per side and starts every copy on a new sheet',()=>{
  expect(printEstimate('5','3','1.50','2',true)).toEqual({sides:15,sheets:9,total:24.5});
  expect(printEstimate('5','3','1.50','2',false)).toEqual({sides:15,sheets:15,total:24.5});
  for(const pages of ['0','-1','1.2','']) expect(printEstimate(pages,'1','2','0',true)).toBeNull();
});
