import { describe, expect, it } from 'vitest';
import {
  buildQuickAddRecords,
  flagDuplicateRows,
  makeQuickBookId,
  parseQuickAddText,
} from '../utils/quickAddBooks';
import { validateAlternativeDeliveryUrlSyntax } from '../utils/storePurchaseControls';

const defaults = { accessType: 'paid' as const, price: 29, category: 'Govt Exams', pages: 50 };
const DRIVE = 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing';
const DIRECT = 'https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUv';

describe('Drive direct-download exception', () => {
  it('accepts only the direct-download form', () => {
    expect(validateAlternativeDeliveryUrlSyntax(DIRECT).valid).toBe(true);
    expect(validateAlternativeDeliveryUrlSyntax(DRIVE).valid).toBe(false);
    expect(validateAlternativeDeliveryUrlSyntax('https://docs.google.com/document/d/abc123/edit').valid).toBe(false);
    expect(validateAlternativeDeliveryUrlSyntax('https://drive.google.com/uc?export=view&id=1AbCdEfGhIjKlMnOp').valid).toBe(false);
    expect(validateAlternativeDeliveryUrlSyntax('https://drive.google.com/uc?export=download').valid).toBe(false);
    expect(validateAlternativeDeliveryUrlSyntax('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp').valid).toBe(false);
  });
});

describe('quick add parsing', () => {
  it('reads title, link, price and pages in any order', () => {
    const rows = parseQuickAddText(`SSC Maths Formula Handbook | ${DRIVE} | 49 | 112`, defaults);
    expect(rows).toHaveLength(1);
    const r = rows[0];
    expect(r.errors).toEqual([]);
    expect(r.title).toBe('SSC Maths Formula Handbook');
    expect(r.deliveryUrl).toBe(DIRECT);
    expect(r.price).toBe(49);
    expect(r.pages).toBe(112);
    expect(r.accessType).toBe('paid');
    expect(r.isDrive).toBe(true);
  });

  it('uses defaults and understands free, categories and rupee signs', () => {
    const rows = parseQuickAddText(
      [`GK Notes | ${DRIVE} | Free | banking`, `Reasoning PDF | ${DRIVE} | ₹9 | 30 pages`, '# a comment', ''].join('\n'),
      defaults
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].accessType).toBe('free');
    expect(rows[0].price).toBe(0);
    expect(rows[0].category).toBe('Banking & CSP');
    expect(rows[0].pages).toBe(50);
    expect(rows[1].price).toBe(9);
    expect(rows[1].pages).toBe(30);
    expect(rows[1].category).toBe('Govt Exams');
  });

  it('accepts tab separated rows and "title link" rows', () => {
    const tab = parseQuickAddText(`Quant Book\t${DRIVE}\t19\t88`, defaults)[0];
    expect(tab.title).toBe('Quant Book');
    expect(tab.price).toBe(19);
    expect(tab.pages).toBe(88);
    const plain = parseQuickAddText(`English Grammar ${DRIVE} 15`, defaults)[0];
    expect(plain.title).toBe('English Grammar');
    expect(plain.price).toBe(15);
  });

  it('reports clear errors', () => {
    const [noLink] = parseQuickAddText('Only a title | 29', defaults);
    expect(noLink.errors.join(' ')).toMatch(/No PDF link/);
    const [viewer] = parseQuickAddText('Doc | https://docs.google.com/document/d/abc123/edit | 29', defaults);
    expect(viewer.errors.join(' ')).toMatch(/Google Drive viewer links|not allowed|cannot/i);
    const [noTitle] = parseQuickAddText(`${DRIVE} | 29`, defaults);
    expect(noTitle.errors.join(' ')).toMatch(/Title is missing/);
    const [badPrice] = parseQuickAddText(`Book | ${DRIVE} | 0 | 20 | paid`, defaults);
    expect(badPrice.errors.join(' ')).toMatch(/Paid price/);
  });

  it('flags duplicate titles', () => {
    const rows = flagDuplicateRows(
      parseQuickAddText(`A Book | ${DRIVE}\nA book | ${DRIVE}\nOther | ${DRIVE}`, defaults),
      ['Other']
    );
    expect(rows[0].errors).toEqual([]);
    expect(rows[1].errors.join(' ')).toMatch(/already exists/);
    expect(rows[2].errors.join(' ')).toMatch(/already exists/);
  });
});

describe('quick add records', () => {
  it('puts the link only in the private asset for paid books', () => {
    const [row] = parseQuickAddText(`Paid Book | ${DRIVE} | 49 | 100`, defaults);
    const { book, asset } = buildQuickAddRecords(row, { id: 'book-1', publish: true });
    expect(book.pdfUrl).toBe('');
    expect(book.price).toBe(49);
    expect(book.mrp).toBe(88);
    expect(book.deliveryProvider).toBe('verified_https');
    expect(book.isPublished).toBe(true);
    expect(asset.alternativeDeliveryUrl).toBe(DIRECT);
    expect(asset.alternativeUrlVerified).toBe(true);
    expect(asset.storagePath).toBe('');
  });

  it('puts the link on the public book for free books', () => {
    const [row] = parseQuickAddText(`Free Book | ${DRIVE} | free | 20`, defaults);
    const { book } = buildQuickAddRecords(row, { id: 'book-2', publish: false });
    expect(book.pdfUrl).toBe(DIRECT);
    expect(book.price).toBe(0);
    expect(book.accessType).toBe('free');
    expect(book.freeDownloadConfirmedByAdmin).toBe(true);
    expect(book.isPublished).toBe(false);
  });

  it('makes unique valid ids', () => {
    expect(makeQuickBookId(0, 1700000000000)).toBe('book-1700000000000');
    expect(makeQuickBookId(3, 1700000000000)).toBe('book-1700000000000-3');
  });
});
