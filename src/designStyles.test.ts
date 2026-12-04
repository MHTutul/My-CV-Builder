import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME } from './data';
import {
  clearOwnStyle,
  defaultDesignStyles,
  hasOwnStyle,
  normalizeDesignStyles,
  resolveElement,
  styleFromElement,
} from './designStyles';
import type { DesignElement } from './types';

const theme = DEFAULT_THEME;
const base = { id: 'a', x: 0, y: 0, w: 10, h: 10 };

describe('CV style inheritance', () => {
  it('fills unset text settings from the text style and theme', () => {
    const shown = resolveElement({ ...base, kind: 'field', binding: 'name' }, theme);
    expect(shown.fontSize).toBe(30);
    expect(shown.bold).toBe(true);
    expect(shown.color).toBe(theme.primary);
  });

  it("keeps an item's own values, including switching things off", () => {
    const styles = defaultDesignStyles();
    styles.shape.stroke = '#000000';
    styles.shape.shadow = 'soft';
    const element: DesignElement = {
      ...base,
      kind: 'shape',
      stroke: 'none',
      shadow: 'none',
      fill: '#ff0000',
    };
    const shown = resolveElement(element, theme, styles);
    expect(shown.stroke).toBeUndefined();
    expect(shown.shadow).toBeUndefined();
    expect(shown.fill).toBe('#ff0000');
    const plain = resolveElement({ ...base, kind: 'shape' }, theme, styles);
    expect(plain.stroke).toBe('#000000');
    expect(plain.shadow).toBe('soft');
  });

  it('turns bold off for one item even when its style is bold', () => {
    expect(resolveElement({ ...base, kind: 'text', role: 'title', bold: false }, theme).bold).toBe(false);
  });

  it('changing the CV style changes every item that follows it', () => {
    const styles = defaultDesignStyles();
    styles.text.body.size = 12;
    expect(resolveElement({ ...base, kind: 'text' }, theme, styles).fontSize).toBe(12);
    expect(resolveElement({ ...base, kind: 'text', fontSize: 9 }, theme, styles).fontSize).toBe(9);
  });

  it('reset removes own settings but keeps the shape outline and table contents', () => {
    const shape: DesignElement = {
      ...base,
      kind: 'shape',
      shape: 'circle',
      fill: '#ff0000',
      shadow: 'strong',
    };
    expect(hasOwnStyle(shape)).toBe(true);
    const reset = clearOwnStyle(shape);
    expect(hasOwnStyle(reset)).toBe(false);
    expect(reset.shape).toBe('circle');
    const table = clearOwnStyle({ ...base, kind: 'table', table: { rows: [['a']], striped: true } });
    expect(table.table).toEqual({ rows: [['a']] });
  });

  it("can make an item's look the CV style", () => {
    const styles = styleFromElement(
      defaultDesignStyles(),
      { ...base, kind: 'text', role: 'heading', fontSize: 16, color: '#123456' },
      theme,
    );
    expect(styles.text.heading.size).toBe(16);
    expect(styles.text.heading.color).toBe('#123456');
  });

  it('repairs saved styles', () => {
    const styles = normalizeDesignStyles({ text: { body: { size: 'big' } }, shape: { shadow: 'huge' } })!;
    expect(styles.text.body.size).toBe(12);
    expect(styles.shape.shadow).toBe('none');
    expect(normalizeDesignStyles('nope')).toBeUndefined();
  });
});
