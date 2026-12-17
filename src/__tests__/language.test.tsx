import {it,expect,vi,afterEach} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LanguageSelector,languageOf,translate,selectLanguage,useTranslate} from '../language';
import messages from '../translations.json';

afterEach(()=>vi.unstubAllGlobals());

it('keeps prices and unknown labels intact',()=>{
  expect(translate('bn','Paid PDFs from ₹149')).toContain('₹149');
  expect(translate('hi','Books up to ₹29')).toContain('₹29');
  expect(translate('hi','BP-54054199')).toBe('BP-54054199');
  expect(translate('bn','SOPAN ACADEMY PSC GK BOOK')).toBe('SOPAN ACADEMY PSC GK BOOK');
  expect(languageOf('unknown')).toBe('en');
  for (const [label,values] of Object.entries(messages)){
    expect(translate('en',label)).toBe(label);
    expect(values.length).toBe(2);
    expect(values.every(s=>s.trim().length>0)).toBe(true);
  }
});

it('remembers a choice and switches even when storage is blocked',()=>{
  const doc = {documentElement:{lang:'en'}};
  const setItem=vi.fn();
  vi.stubGlobal('document',doc);
  vi.stubGlobal('localStorage',{setItem});
  function Test(){const tr=useTranslate();return <p>{tr('Pending Verification')}</p>;}
  selectLanguage('bn');
  expect(setItem).toHaveBeenCalledWith('bikram-pdf.language','bn');
  expect(renderToStaticMarkup(<Test/>)).toContain('যাচাইয়ের অপেক্ষায়');
  expect(renderToStaticMarkup(<LanguageSelector/>)).toContain('বাংলা');
  setItem.mockImplementation(()=>{throw Error('blocked')});
  selectLanguage('hi');
  expect(doc.documentElement.lang).toBe('hi');
  expect(renderToStaticMarkup(<Test/>)).toContain('सत्यापन बाकी है');
  selectLanguage('en');
  expect(renderToStaticMarkup(<Test/>)).toContain('Pending Verification');
});
