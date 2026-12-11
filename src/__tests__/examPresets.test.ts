import { describe, expect, it } from 'vitest';
import {
  IMAGE_PRESETS,
  describeLimits,
  padJpegToMinSize,
  presetGroups,
  setJpegDpi,
} from '../utils/smartTools';

// Smallest useful JPEG shell: SOI + JFIF APP0 + EOI
function fakeJpeg(extra = 0): Uint8Array {
  const app0 = [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00];
  const body = new Array(extra).fill(0x11);
  return new Uint8Array([0xff, 0xd8, ...app0, ...body, 0xff, 0xd9]);
}

describe('exam presets', () => {
  it('keeps the original three presets first', () => {
    expect(IMAGE_PRESETS.slice(0, 3).map((p) => p.id)).toEqual(['photo', 'signature', 'custom']);
  });
  it('has unique ids and sane limits', () => {
    const ids = IMAGE_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    IMAGE_PRESETS.forEach((p) => {
      expect(p.width).toBeGreaterThanOrEqual(20);
      expect(p.height).toBeGreaterThanOrEqual(20);
      expect(p.maxKb).toBeGreaterThan(p.minKb ?? 0);
    });
  });
  it('matches the bank notice values', () => {
    const get = (id: string) => IMAGE_PRESETS.find((p) => p.id === id)!;
    expect(describeLimits(get('bank-photo'))).toContain('200 x 230 px');
    expect(get('bank-photo').minKb).toBe(20);
    expect(get('bank-signature').maxKb).toBe(20);
    expect([get('bank-thumb').width, get('bank-thumb').height]).toEqual([240, 240]);
    expect([get('bank-declaration').width, get('bank-declaration').height]).toEqual([800, 400]);
    expect(get('bsf-photo').maxKb).toBe(50);
    expect(get('pan-photo').dpi).toBe(300);
  });
  it('groups presets by heading', () => {
    expect(presetGroups().map((g) => g.group)).toContain('PAN card');
  });
});

describe('JPEG helpers', () => {
  it('writes DPI into the JFIF header', () => {
    const out = setJpegDpi(fakeJpeg(), 300);
    expect(out[13]).toBe(1);
    expect((out[14] << 8) | out[15]).toBe(300);
    expect((out[16] << 8) | out[17]).toBe(300);
  });
  it('adds a JFIF header when missing', () => {
    const out = setJpegDpi(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 200);
    expect(out[3]).toBe(0xe0);
    expect((out[14] << 8) | out[15]).toBe(200);
    expect(out[out.length - 2]).toBe(0xff);
    expect(out[out.length - 1]).toBe(0xd9);
  });
  it('pads a small file up to the minimum and keeps start and end markers', () => {
    const src = fakeJpeg(100);
    const out = padJpegToMinSize(src, 5000);
    expect(out.length).toBeGreaterThanOrEqual(5000);
    expect(out.length).toBeLessThan(5100);
    expect(out[0]).toBe(0xff);
    expect(out[1]).toBe(0xd8);
    expect(out[out.length - 1]).toBe(0xd9);
  });
  it('pads across several comment segments for big gaps', () => {
    const out = padJpegToMinSize(fakeJpeg(10), 150000);
    expect(out.length).toBeGreaterThanOrEqual(150000);
  });
  it('does not change a file that is already big enough', () => {
    const src = fakeJpeg(300);
    expect(padJpegToMinSize(src, 100)).toBe(src);
  });
});
