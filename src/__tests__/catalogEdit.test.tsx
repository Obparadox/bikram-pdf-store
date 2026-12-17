import { expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { listingPatch, priceTier } from '../utils/catalogEdit';
import type { BookItem } from '../data/storeData';
import { QuickBookEdit } from '../components/admin/QuickBookEdit';

vi.mock('../context/FirebaseContext',()=>({useFirebase:()=>({isAdmin:true,isBootstrappedAdmin:false,saveListingDetails:vi.fn()})}));
const book:BookItem = {
  id:'original', title:'Exam guide', description:'Study notes', category:'Govt Exams',
  pages:226, price:9, mrp:49, rating:4.8, theme:'cover-indigo', payuUrl:'',
  accessType:'paid', hasDigitalFile:true, createdBy:'another-account', isPublished:true
};

it('edits a price without an asset, keeping another admin’s latest title',()=>{
  expect(listingPatch(book,{...book,price:29},{...book,title:'Updated'})).toEqual({
    price:29,mrp:49,paymentTier:'under_29'
  });
  expect(listingPatch(book,{...book,title:'New edition'},{...book,price:30})).toEqual({title:'New edition'});
  expect(listingPatch(book,book,book)).toEqual({});
});

it('does not overwrite simultaneous price, access or description changes',()=>{
  for(const update of [{price:10},{mrp:59},{accessType:'free' as const}]){
    expect(()=>listingPatch(book,{...book,price:39},{...book,...update})).toThrow('Another admin');
  }
  expect(()=>listingPatch(book,{...book,description:'Updated text'},{...book,description:'Other text'})).toThrow('Another admin');
});

it('validates selling price and MRP and keeps free editions free',()=>{
  for(const price of [0,1.1,NaN,50,100001]) expect(()=>listingPatch(book,{...book,price},book)).toThrow();
  const free = {...book,accessType:'free' as const,price:0,mrp:0};
  expect(()=>listingPatch(free,{...free,price:1,mrp:2},free)).toThrow('full editor');
  expect(listingPatch(free,{...free,category:'Online Services'},free)).toEqual({category:'Online Services'});
  expect([0,1,9,10,29,30,49,50].map(priceTier)).toEqual(['free','under_9','under_9','under_29','under_29','under_49','under_49','standard']);
});

it('renders the delegated editor without PDF controls or a Drive connection',()=>{
  const html=renderToStaticMarkup(<QuickBookEdit book={book} onClose={vi.fn()} onNotify={vi.fn()}/>);
  expect(html).toContain('Selling price');
  expect(html).toContain('Save changes');
  expect(html).not.toMatch(/type="file"|type="url"|Connect Google Drive|Full editor/);
});
