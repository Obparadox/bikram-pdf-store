import { expect, it } from 'vitest';
import { inSeason } from '../components/FestivalSnow';

it('limits snow to the 2026 festive period in India', () => {
  expect(inSeason(Date.parse('2026-12-24T18:29:59Z'))).toBe(false);
  expect(inSeason(Date.parse('2026-12-24T18:30:00Z'))).toBe(true);
  expect(inSeason(Date.parse('2027-01-05T18:29:59Z'))).toBe(true);
  expect(inSeason(Date.parse('2027-01-05T18:30:00Z'))).toBe(false);
  expect(inSeason(Date.parse('2027-12-25T00:00:00Z'))).toBe(false);
});
