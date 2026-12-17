import { describe, expect, it } from 'vitest';
import { frame, initialView } from '../utils/photoEditor';

describe('Photo editor', () => {
  it('fills without distortion and stops at the photo edge', () => {
    expect(frame(200,200,800,400,{ ...initialView, x: 2, y: 2 })).toEqual({ scale: .5, dx: .5, dy: 0 });
  });
  it('keeps the full signature in fit mode', () => {
    expect(frame(400,200,800,200,{ ...initialView, fit: true }).scale).toBe(.5);
  });
  it('accounts for rotation and zoom', () => {
    expect(frame(400,200,200,400,{ ...initialView, turns: 1, zoom: 2 }).scale).toBe(2);
  });
});
