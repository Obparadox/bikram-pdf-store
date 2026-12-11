import { describe, expect, it } from 'vitest';
import { drivePdfEmbedUrl, freePdfOpenUrl } from '../utils/driveBookFiles';

describe('freePdfOpenUrl', () => {
  it('turns a Drive direct-download link into the Drive viewer link', () => {
    expect(freePdfOpenUrl({ pdfUrl: 'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMn' })).toBe(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMn/view'
    );
  });
  it('keeps a normal https link', () => {
    expect(freePdfOpenUrl({ pdfUrl: 'https://example.com/a.pdf' })).toBe('https://example.com/a.pdf');
  });
  it('rejects empty, http and javascript links', () => {
    expect(freePdfOpenUrl({ pdfUrl: '' })).toBe('');
    expect(freePdfOpenUrl({ pdfUrl: 'http://example.com/a.pdf' })).toBe('');
    expect(freePdfOpenUrl({ pdfUrl: 'javascript:alert(1)' })).toBe('');
    expect(freePdfOpenUrl({})).toBe('');
  });
});

describe('drivePdfEmbedUrl', () => {
  it('gives the Drive preview (embed) link for Drive files', () => {
    expect(drivePdfEmbedUrl('https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMn')).toBe(
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMn/preview'
    );
  });
  it('returns empty for non-Drive and unsafe links', () => {
    expect(drivePdfEmbedUrl('https://example.com/a.pdf')).toBe('');
    expect(drivePdfEmbedUrl('javascript:alert(1)')).toBe('');
    expect(drivePdfEmbedUrl('')).toBe('');
  });
});
