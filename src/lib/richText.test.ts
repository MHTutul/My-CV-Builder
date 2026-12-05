import { describe, expect, it } from 'vitest';
import {
  insertText,
  parseRich,
  plainText,
  richHtml,
  richMarkdown,
  styleOf,
  styleRange,
  withPlainText,
  writeRich,
} from './richText';

describe('styled words in CV text', () => {
  it('leaves plain text exactly as it is', () => {
    expect(writeRich(parseRich('Built a dashboard <in 3 weeks> & more'))).toBe(
      'Built a dashboard <in 3 weeks> & more',
    );
    expect(plainText('Plain')).toBe('Plain');
  });

  it('styles a word, round-trips, and strips to plain text', () => {
    const runs = styleRange(parseRich('Led a team of 12 people'), 14, 16, { b: true, color: '#C0392B' });
    const text = writeRich(runs);
    expect(text).toBe('Led a team of ⟦b c=#c0392b⟧12⟦/⟧ people');
    expect(plainText(text)).toBe('Led a team of 12 people');
    expect(parseRich(text)).toEqual(runs);
  });

  it('keeps markers inside each line, so bullet lines can be split', () => {
    const text = writeRich(styleRange(parseRich('First point\nSecond point'), 6, 18, { i: true }));
    const lines = text.split('\n');
    expect(lines).toEqual(['First ⟦i⟧point⟦/⟧', '⟦i⟧Second⟦/⟧ point']);
    expect(lines.map(plainText)).toEqual(['First point', 'Second point']);
  });

  it('turns styles off, clears, sizes, and reports the shared style of a selection', () => {
    let runs = styleRange(parseRich('one two three'), 0, 7, { b: true, size: 1.3 });
    expect(styleOf(runs, 0, 7)).toMatchObject({ b: true, size: 1.3 });
    expect(styleOf(runs, 0, 9).b).toBeUndefined();
    runs = styleRange(runs, 4, 7, { b: false });
    expect(writeRich(runs)).toBe('⟦b s=1.3⟧one ⟦/⟧⟦s=1.3⟧two⟦/⟧ three');
    expect(writeRich(styleRange(runs, 0, 13, 'clear'))).toBe('one two three');
  });

  it('types into styled text with the style of the text before', () => {
    const runs = styleRange(parseRich('Hello world'), 0, 5, { b: true });
    expect(writeRich(insertText(runs, 5, 5, '!!'))).toBe('⟦b⟧Hello!!⟦/⟧ world');
    expect(writeRich(insertText(runs, 11, 11, '\nNext'))).toBe('⟦b⟧Hello⟦/⟧ world\nNext');
    expect(writeRich(insertText(runs, 0, 11, 'Replaced'))).toBe('Replaced');
  });

  it('ignores damaged or unknown markers safely', () => {
    expect(plainText('a ⟦zzz⟧b⟦/⟧ c')).toBe('a b c');
    expect(parseRich('⟦/⟧text⟦b')).toEqual([{ text: 'text⟦b' }]);
    expect(writeRich([{ text: 'odd ⟦ chars ⟧' }])).toBe('odd  chars ');
  });
});

describe('plain uses of styled text', () => {
  const styled = 'Led ⟦b c=#c0392b⟧12 people⟦/⟧ and ⟦i⟧cut⟦/⟧ <costs>.';
  it('strips styling for checks and exports', () => {
    const profile = {
      summary: styled,
      sections: [{ entries: [{ description: styled, bullets: [styled, 'plain'] }] }],
    };
    const plain = withPlainText(profile);
    expect(plain.summary).toBe('Led 12 people and cut <costs>.');
    expect(plain.sections[0].entries[0].bullets).toEqual(['Led 12 people and cut <costs>.', 'plain']);
    const untouched = { summary: 'x', sections: [] };
    expect(withPlainText(untouched)).toBe(untouched);
  });
  it('writes Markdown and safe HTML', () => {
    expect(richMarkdown(styled)).toBe('Led **12 people** and *cut* <costs>.');
    expect(richMarkdown('⟦b⟧bold ⟦/⟧next')).toBe('**bold** next');
    expect(richHtml(styled)).toBe(
      'Led <span style="font-weight:700;color:#c0392b">12 people</span> and <span style="font-style:italic">cut</span> &lt;costs&gt;.',
    );
  });
});
