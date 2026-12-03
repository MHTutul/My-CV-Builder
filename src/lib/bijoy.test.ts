import { describe, expect, it } from 'vitest';
import { bijoyToUnicode, findUnconvertedWords, isBijoyFont, looksLikeBijoy, mightBeBijoy } from './bijoy';

const CASES: [string, string][] = [
  ['Avwg', 'আমি'],
  ['evsjv‡`k', 'বাংলাদেশ'],
  ['XvKv', 'ঢাকা'],
  ['Kg©', 'কর্ম'],
  ['AwfÁZv', 'অভিজ্ঞতা'],
  ['cÖ‡KŠkjx', 'প্রকৌশলী'],
  ['wk¶v', 'শিক্ষা'],
  ['¶z`ª', 'ক্ষুদ্র'],
  ['bvg', 'নাম'],
  ['wVKvbv', 'ঠিকানা'],
  ['‡gvevBj', 'মোবাইল'],
  ['gva¨wgK', 'মাধ্যমিক'],
  ['D”P', 'উচ্চ'],
  ['wbg©vY', 'নির্মাণ'],
  ['c~e©', 'পূর্ব'],
  ['g„Zz¨', 'মৃত্যু'],
  ['wcÖq', 'প্রিয়'],
  ['¯^vÿi', 'স্বাক্ষর'],
  ['‡`k', 'দেশ'],
  ['‰`wbK', 'দৈনিক'],
  ['ce©', 'পর্ব'],
  ['m¤úv`K', 'সম্পাদক'],
  ['wb‡q', 'নিয়ে'],
  ['Kw¤úDUvi', 'কম্পিউটার'],
  ['2024', '২০২৪'],
  ['wek¦we`¨vjq', 'বিশ্ববিদ্যালয়'],
];

describe('bijoyToUnicode', () => {
  it.each(CASES)('%s → %s', (bijoy, unicode) => {
    expect(bijoyToUnicode(bijoy)).toBe(unicode.normalize('NFC'));
  });

  it('converts a sentence with punctuation', () => {
    expect(bijoyToUnicode('Avwg XvKvq _vwK|')).toBe('আমি ঢাকায় থাকি।'.normalize('NFC'));
  });
});

describe('isBijoyFont', () => {
  it('recognises Bijoy font names, including PDF subset prefixes', () => {
    expect(isBijoyFont('SutonnyMJ')).toBe(true);
    expect(isBijoyFont('ABCDEF+SutonnyMJ-Bold')).toBe(true);
    expect(isBijoyFont('SolaimanLipiMJ')).toBe(true);
    expect(isBijoyFont('Calibri')).toBe(false);
    expect(isBijoyFont('Nirmala UI')).toBe(false);
  });
});

describe('looksLikeBijoy', () => {
  it('spots Bijoy text and leaves English and Unicode Bangla alone', () => {
    expect(looksLikeBijoy('Avwg XvKvq _vwK Ges Avgvi bvg ingvb')).toBe(true);
    expect(looksLikeBijoy('wk¶vMZ ‡hvM¨Zv: GmGmwm 2015')).toBe(true);
    expect(looksLikeBijoy('Software engineer with five years of experience in React.')).toBe(false);
    expect(looksLikeBijoy('আমি ঢাকায় থাকি')).toBe(false);
  });
});

describe('mightBeBijoy', () => {
  it('flags short Bijoy text without special symbols', () => {
    expect(mightBeBijoy('ingvbv AvKZvi')).toBe(true);
    expect(mightBeBijoy('XvKv')).toBe(true);
    expect(mightBeBijoy('wiqv`')).toBe(true);
  });

  it('leaves ordinary English alone', () => {
    expect(mightBeBijoy('Rahima Akter')).toBe(false);
    expect(mightBeBijoy('JavaScript, TypeScript and LinkedIn')).toBe(false);
    expect(mightBeBijoy('Software Engineer at Dhaka Tech')).toBe(false);
    expect(mightBeBijoy('রহিমা')).toBe(false);
  });
});

describe('findUnconvertedWords', () => {
  it('reports half-converted words and nothing else', () => {
    expect(findUnconvertedWords('আমি ঢাকা')).toEqual([]);
    expect(findUnconvertedWords('José café ঢাকা')).toEqual([]);
    // "Ÿ" is not in the glyph table, so a word containing it is only partly converted.
    expect(findUnconvertedWords(bijoyToUnicode('Avwg XvŸv'))).toEqual(['ঢাŸা']);
  });
});
