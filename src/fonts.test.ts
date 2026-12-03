import { describe, expect, it } from 'vitest';
import { banglaFontFor, hasBangla } from './fonts';

describe('Bangla font helpers', () => {
  it('detects Bangla script', () => {
    expect(hasBangla('রহিমা')).toBe(true);
    expect(hasBangla('Rahima, ১২৩')).toBe(true);
    expect(hasBangla('Rahima 123')).toBe(false);
  });

  it('pairs serif CV fonts with the serif Bangla font', () => {
    expect(banglaFontFor('Georgia')).toContain('Serif');
    expect(banglaFontFor('Inter')).toContain('Sans');
  });
});
