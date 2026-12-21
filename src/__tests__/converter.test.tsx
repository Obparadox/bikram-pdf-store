import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { SmartToolsSection } from '../components/tools/SmartToolsSection';
import { translate } from '../language';

it('offers PDF page selection and image formats in PDF tools', () => {
  const html = renderToStaticMarkup(<SmartToolsSection enabledTools={['pdf']} />);
  expect(html).toContain('File converter');
  expect(html).toContain('Pages (up to 20)');
  expect(html).toContain('PDF → JPG, PNG, WebP');
  expect(html).toContain('Merge PDFs');
});

it('offers batch conversion alongside the photo resizer', () => {
  const html = renderToStaticMarkup(<SmartToolsSection enabledTools={['image']} />);
  expect(html).toContain('File converter');
  expect(html).toContain('JPG, PNG, WebP → JPG, PNG, WebP, PDF');
  expect(html).toContain('Choose a photo, signature or document');
});

it('localizes converter controls in both additional languages', () => {
  for (const label of ['File converter', 'Convert files', 'Pages (up to 20)']) {
    expect(translate('bn', label)).not.toBe(label);
    expect(translate('hi', label)).not.toBe(label);
  }
});
