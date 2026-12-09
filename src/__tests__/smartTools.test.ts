import { describe, expect, it } from 'vitest';
import {
  calculateAge,
  checkAgeEligibility,
  formatBytes,
  parseIsoDate,
  parsePageRanges,
  toIsoDate,
} from '../utils/smartTools';

const d = (s: string) => parseIsoDate(s)!;

describe('smart tools: dates and age', () => {
  it('parses valid ISO dates and rejects impossible ones', () => {
    expect(toIsoDate(d('2000-02-29'))).toBe('2000-02-29');
    expect(parseIsoDate('2001-02-29')).toBeNull();
    expect(parseIsoDate('not-a-date')).toBeNull();
    expect(parseIsoDate('')).toBeNull();
  });

  it('calculates exact age', () => {
    expect(calculateAge(d('2000-01-15'), d('2026-01-15'))).toEqual({ years: 26, months: 0, days: 0 });
    expect(calculateAge(d('2000-01-31'), d('2026-03-01'))).toEqual({ years: 26, months: 1, days: 1 });
    expect(calculateAge(d('2000-02-29'), d('2026-02-28'))).toEqual({ years: 26, months: 0, days: 0 });
    expect(calculateAge(d('2003-05-10'), d('2026-12-09'))).toEqual({ years: 23, months: 6, days: 29 });
    expect(calculateAge(d('2000-12-31'), d('2026-01-01'))).toEqual({ years: 25, months: 0, days: 1 });
  });

  it('returns null when birth date is after the reference date', () => {
    expect(calculateAge(d('2030-01-01'), d('2026-01-01'))).toBeNull();
  });
});

describe('smart tools: eligibility', () => {
  const base = { ref: d('2026-12-09'), minAge: 18, maxAge: 25, pwbd: false };

  it('accepts an age inside the limit', () => {
    const r = checkAgeEligibility({ ...base, dob: d('2003-01-01'), category: 'general' });
    expect(r.status).toBe('eligible');
  });

  it('rejects too young and too old', () => {
    expect(checkAgeEligibility({ ...base, dob: d('2012-01-01'), category: 'general' }).status).toBe('too_young');
    expect(checkAgeEligibility({ ...base, dob: d('1995-01-01'), category: 'general' }).status).toBe('too_old');
  });

  it('applies category and disability relaxation', () => {
    const dob = d('1999-06-01'); // age 27
    expect(checkAgeEligibility({ ...base, dob, category: 'general' }).status).toBe('too_old');
    expect(checkAgeEligibility({ ...base, dob, category: 'obc' }).effectiveMax).toBe(28);
    expect(checkAgeEligibility({ ...base, dob, category: 'obc' }).status).toBe('eligible');
    expect(checkAgeEligibility({ ...base, dob, category: 'sc_st' }).effectiveMax).toBe(30);
    expect(checkAgeEligibility({ ...base, dob, category: 'sc_st', pwbd: true }).effectiveMax).toBe(40);
  });

  it('reports invalid when dob is in the future', () => {
    expect(checkAgeEligibility({ ...base, dob: d('2030-01-01'), category: 'general' }).status).toBe('invalid');
  });
});

describe('smart tools: PDF page ranges', () => {
  it('expands ranges and single pages', () => {
    expect(parsePageRanges('1-3, 5, 8-9', 10)).toEqual([0, 1, 2, 4, 7, 8]);
    expect(parsePageRanges(' 2 ', 3)).toEqual([1]);
  });

  it('rejects bad input with a clear message', () => {
    expect(() => parsePageRanges('', 5)).toThrow(/enter page numbers/i);
    expect(() => parsePageRanges('abc', 5)).toThrow(/not a valid/i);
    expect(() => parsePageRanges('0', 5)).toThrow(/between 1 and 5/);
    expect(() => parsePageRanges('2-9', 5)).toThrow(/between 1 and 5/);
    expect(() => parsePageRanges('4-2', 5)).toThrow(/backwards/);
  });
});

describe('smart tools: formatBytes', () => {
  it('formats sizes', () => {
    expect(formatBytes(500)).toBe('500 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(1024 * 1024 * 1.5)).toBe('1.50 MB');
  });
});
