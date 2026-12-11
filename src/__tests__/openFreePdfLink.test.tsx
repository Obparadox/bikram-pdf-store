import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { OpenFreePdfLink } from '../components/OpenFreePdfLink';

const book = (pdfUrl: string) => ({ id: 'b1', title: 'Test Book', pdfUrl }) as never;

describe('OpenFreePdfLink', () => {
  it('shows an in-site reader button for Drive PDFs', () => {
    const html = renderToStaticMarkup(
      <OpenFreePdfLink book={book('https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMn')} label="Read" />
    );
    expect(html).toContain('<button');
    expect(html).not.toContain('<a ');
  });
  it('keeps a new-tab link for other https PDFs', () => {
    const html = renderToStaticMarkup(<OpenFreePdfLink book={book('https://example.com/a.pdf')} />);
    expect(html).toContain('<a ');
    expect(html).toContain('target="_blank"');
  });
  it('renders nothing without a safe link', () => {
    expect(renderToStaticMarkup(<OpenFreePdfLink book={book('')} />)).toBe('');
  });
});
