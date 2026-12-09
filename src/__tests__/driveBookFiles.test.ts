import { describe, expect, it } from 'vitest';
import { drivePdfViewUrl, isInlineBookCover, MAX_INLINE_BOOK_COVER_LENGTH } from '../utils/driveBookFiles';

describe('Drive bookstore file metadata', () => {
  it('preserves Drive resource keys and canonicalizes all supported file links', () => {
    expect(drivePdfViewUrl('https://drive.google.com/uc?export=download&id=abc1234567&resourcekey=0-key'))
      .toBe('https://drive.google.com/file/d/abc1234567/view?resourcekey=0-key');
  });

  it('rejects deceptive hosts, embedded credentials and non-file links', () => {
    for (const url of [
      'https://drive.google.com.evil.example/file/d/abc1234567/view',
      'https://user@drive.google.com/file/d/abc1234567/view',
      'https://drive.google.com/drive/folders/abc1234567',
    ]) expect(drivePdfViewUrl(url)).toBe('');
  });

  it('accepts only bounded JPEG and WebP data for generated covers', () => {
    expect(isInlineBookCover('data:image/webp;base64,AAAA')).toBe(true);
    expect(isInlineBookCover('data:image/svg+xml;base64,AAAA')).toBe(false);
    expect(isInlineBookCover('data:image/jpeg;base64,' + 'A'.repeat(MAX_INLINE_BOOK_COVER_LENGTH))).toBe(false);
  });
});
