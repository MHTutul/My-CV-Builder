import { describe, expect, it } from 'vitest';
import { normalizeDesignSpec, normalizeDocument } from '../state';
import { DESIGNS } from './catalog';
import { DEFAULT_SPEC, contrast, paletteFrom, type Harmony } from './spec';

describe('design library', () => {
  it('has at least 50 designs with unique ids covering every purpose', () => {
    expect(DESIGNS.length).toBeGreaterThanOrEqual(50);
    expect(new Set(DESIGNS.map((design) => design.id)).size).toBe(DESIGNS.length);
    const purposes = new Set(DESIGNS.flatMap((design) => design.purposes));
    for (const purpose of [
      'job-corporate',
      'job-tech',
      'internship',
      'scholarship-masters',
      'scholarship-phd',
      'admission',
      'academic-job',
      'creative',
      'trade-job',
      'overseas-job',
      'first-job',
    ])
      expect(purposes.has(purpose as never)).toBe(true);
  });

  it('every design keeps body text and sidebar text readable', () => {
    for (const design of DESIGNS) {
      const { colors, layout } = design.spec;
      expect(contrast(colors.text, colors.background), design.id).toBeGreaterThanOrEqual(4.5);
      if (layout !== 'single')
        expect(contrast(colors.sidebarText, colors.sidebar), design.id).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.headerText, colors.header), design.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('generated palettes are readable for any starting colour', () => {
    for (const base of ['#ffeb3b', '#00e5ff', '#111111', '#ff1744', '#7d9bb8'])
      for (const harmony of ['mono', 'analogous', 'complement', 'triad', 'soft'] as Harmony[])
        for (const dark of [false, true]) {
          const colors = paletteFrom(base, harmony, dark);
          expect(contrast(colors.sidebarText, colors.sidebar)).toBeGreaterThanOrEqual(4.5);
          expect(contrast(colors.headerText, colors.header)).toBeGreaterThanOrEqual(4.5);
        }
  });

  it('a stored design survives saving and loading, and bad values fall back safely', () => {
    const design = DESIGNS.find((item) => item.spec.layout === 'sidebar-left')!.spec;
    const doc = normalizeDocument({
      id: 'd1',
      templateId: 'design',
      design: JSON.parse(JSON.stringify(design)),
    })!;
    expect(doc.design).toEqual(design);
    const bad = normalizeDesignSpec({
      layout: 'zigzag',
      colors: { primary: 'red' },
      sizes: { body: 99 },
      fonts: { body: 'Comic' },
    });
    expect(bad.layout).toBe(DEFAULT_SPEC.layout);
    expect(bad.colors.primary).toBe(DEFAULT_SPEC.colors.primary);
    expect(bad.sizes.body).toBe(14);
    expect(bad.fonts.body).toBe(DEFAULT_SPEC.fonts.body);
  });
});
