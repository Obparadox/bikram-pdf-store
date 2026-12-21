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

import { outputLimit } from '../utils/fileConverter';

it('allows an optional per-file limit in KB or fractional MB', () => {
  expect(outputLimit('', 'KB')).toBe(Infinity);
  expect(outputLimit('20', 'KB')).toBe(20480);
  expect(outputLimit('0.5','MB')).toBe(524288);
  expect(outputLimit('100','MB')).toBe(104857600);
  for (const invalid of ['0','-1','NaN','101']) expect(()=>outputLimit(invalid,'MB')).toThrow();
});

it('shows per-image limits with exam form suggestions in both converters', () => {
  for (const tool of ['image','pdf'] as const) {
    const html = renderToStaticMarkup(<SmartToolsSection enabledTools={[tool]} />);
    expect(html).toContain('Maximum size per image');
    expect(html).toContain('20 KB');
    expect(html).toContain('2 MB');
  }
});
