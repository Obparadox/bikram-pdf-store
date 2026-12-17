import { describe, it, expect } from 'vitest';
import { DEFAULT_BOOKS, DEFAULT_PAYMENT_SETTINGS, type OrderRecord } from '../data/storeData';
import { downloadAddress, readyListing, orderAddress, ownedIds } from '../utils/pdfDelivery';
import { parseQuickAddText } from '../utils/quickAddBooks';
import { resolveEffectivePaymentOptions } from '../utils/storePurchaseControls';

const file = 'https://drive.google.com/file/d/abc123456789/view?resourcekey=0-key';
const fake = 'https://drive.google.com/file/d/YOUR_FILE_ID/view';
const free = { ...DEFAULT_BOOKS[0], accessType: 'free' as const, pdfUrl: file };
const folder = 'https://drive.google.com/drive/folders/abc123456789?usp=sharing';

describe('PDF listings and delivery', () => {
  it('excludes drafts, missing free files and placeholder Drive IDs', () => {
    expect(readyListing(free)).toBe(true);
    expect(readyListing({...free, isPublished:false})).toBe(false);
    for (const pdfUrl of ['', fake, folder, 'https://drive.google.com/uc?export=download&id=YOUR_FILE_ID']) {
      expect(readyListing({...free, pdfUrl})).toBe(false);
    }
  });
  it('rejects a Quick Add template before writing', () => {
    const [row] = parseQuickAddText('Example | ' + fake + ' | free | 40',
      { accessType: 'free', price: 0, pages: 40, category: 'Govt Exams' });
    expect(row.errors.join(' ')).toContain('YOUR_FILE_ID');
  });
  it('keeps the Drive resource key for reading and downloading', () => {
    expect(downloadAddress(file)).toBe('https://drive.google.com/uc?export=download&id=abc123456789&resourcekey=0-key');
    expect(orderAddress(file, 1)).toBe(file);
  });
  it('never substitutes one Drive PDF for a bundle', () => {
    expect(orderAddress(file, 2)).toBe('');
    expect(orderAddress(folder, 2)).toBe(folder);
    for (const value of [fake, '', 'javascript:alert(1)', 'https://bad@example.com/x']) expect(orderAddress(value,1)).toBe('');
  });
  it('keeps titles with missing assets visible but prevents payment', () => {
    const book = {...DEFAULT_BOOKS[0], hasDigitalFile:false};
    expect(readyListing(book)).toBe(true);
    const opts = resolveEffectivePaymentOptions(book, DEFAULT_PAYMENT_SETTINGS);
    expect(opts.buyNowEnabled).toBe(false);
    expect(opts.whatsappBookingEnabled).toBe(false);
  });
  it('prevents buying again while verified delivery is pending without granting a download', () => {
    const order = {status:'pending_verification',paymentStatus:'verified',items:[{id:'abc'}]} as OrderRecord;
    expect(ownedIds([order]).has('abc')).toBe(true);
    expect(ownedIds([{ ...order, paymentStatus:'refunded' }]).size).toBe(0);
    expect(ownedIds([{ ...order, paymentStatus:'submitted' }]).size).toBe(0);
  });
});
