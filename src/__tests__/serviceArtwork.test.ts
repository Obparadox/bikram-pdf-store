import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ServiceArtwork } from '../components/ServiceArtwork';
import { STORE_SERVICES } from '../data/storeData';

it('gives each shop service distinct local artwork',()=>{
  const cards = STORE_SERVICES.map(({id})=>renderToStaticMarkup(createElement(ServiceArtwork,{id})));
  expect(new Set(cards).size).toBe(4);
  for (const card of cards) {
    expect(card).toContain('<svg');
    expect(card).not.toContain('<image');
  }
});
