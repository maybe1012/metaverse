import { describe, expect, it } from 'vitest';
import { clampCoord, sanitizeChatText, sanitizeNickname } from './townUtils.js';

describe('townUtils', () => {
  it('clamps coordinates within world boundary', () => {
    expect(clampCoord(100)).toBe(24);
    expect(clampCoord(-50)).toBe(-24);
    expect(clampCoord(12.5)).toBe(12.5);
    expect(clampCoord(Number.NaN)).toBe(0);
  });

  it('sanitizes nickname with fallback', () => {
    expect(sanitizeNickname('  체리블라썸  ')).toBe('체리블라썸');
    expect(sanitizeNickname('   ')).toBe('멜로우친구');
    expect(sanitizeNickname(null)).toBe('멜로우친구');
  });

  it('trims and caps chat text length', () => {
    expect(sanitizeChatText('  안녕!  ')).toBe('안녕!');
    expect(sanitizeChatText('a'.repeat(300)).length).toBe(200);
  });
});
