import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { LoanServices } from '../components/LoanServices';
import { loanKendraUrl, loanServices } from '../data/loanServices';
import { translate } from '../language';
import { STORE_SERVICES, STORE_INFO } from '../data/storeData';

it('links all three cards to the shop without collecting applications', () => {
  const html = renderToStaticMarkup(<LoanServices/>);
  expect(html.split('href="'+loanKendraUrl+'"')).toHaveLength(4);
  expect(html.match(/sponsored noopener noreferrer/g)).toHaveLength(3);
  expect(html).toContain('referral reward');
  expect(html).not.toMatch(/<form|<input|₹/);
  for (const {id,title,purpose} of loanServices) {
    expect(html).toContain('id="service-'+id+'"');
    expect(html).toContain('Share · '+title);
    expect(STORE_SERVICES.some(s=>s.id===id)).toBe(false);
    for (const lang of ['bn','hi'] as const) {
      expect(translate(lang,title)).not.toBe(title);
      expect(translate(lang,purpose)).not.toBe(purpose);
    }
  }
});

it('renders three illustrations and uses the configured shop contacts', () => {
  const html = renderToStaticMarkup(<LoanServices whatsappNumber="98765 43210"/>);
  expect(html.match(/viewBox="0 0 112 96"/g)).toHaveLength(3);
  expect(html).toContain('href="'+STORE_INFO.phoneHref+'"');
  expect(html).toContain('https://wa.me/919876543210?text=Hello%20Bikram');
  expect(html).toContain('aria-label="WhatsApp · Loan services"');
  expect(renderToStaticMarkup(<LoanServices/>)).toContain('https://wa.me/'+STORE_INFO.whatsappNumber+'?');
});
