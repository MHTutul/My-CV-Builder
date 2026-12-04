import type { CVTheme, ImageFilters, SectionType } from '../types';

/**
 * A CV design: only the look, never the content. The content always comes from the person's
 * saved details, so any design can be applied to any CV and changed freely.
 */
export interface DesignSpec {
  layout: 'single' | 'sidebar-left' | 'sidebar-right' | 'split';
  /** Sidebar width in percent of the page (sidebar layouts). */
  sidebarWidth: number;
  header: 'left' | 'center' | 'band' | 'split' | 'boxed' | 'underline';
  heading:
    | 'underline'
    | 'short-bar'
    | 'band'
    | 'caps'
    | 'side-rule'
    | 'pill'
    | 'left-bar'
    | 'boxed'
    | 'dot'
    | 'plain';
  dates: 'right' | 'below' | 'timeline';
  skills: 'list' | 'chips';
  photo: 'none' | 'circle' | 'rounded' | 'square';
  /** Where the contact details go in sidebar layouts. */
  contact: 'header' | 'sidebar';
  decoration:
    | 'none'
    | 'top-bar'
    | 'left-stripe'
    | 'corner'
    | 'circles'
    | 'wave'
    | 'diagonal'
    | 'bottom-bar'
    | 'frame'
    | 'dots';
  colors: {
    primary: string;
    accent: string;
    text: string;
    muted: string;
    background: string;
    sidebar: string;
    sidebarText: string;
    header: string;
    headerText: string;
  };
  fonts: { heading: FontId; body: FontId };
  /** Text sizes in points, as printed (the Word export uses the same values). */
  sizes: { name: number; heading: number; body: number };
  spacing: CVTheme['spacing'];
  /** Page margin in px (A4 is 794px wide). */
  margin: number;
  /** Section types placed in the sidebar (sidebar and split layouts). */
  sidebarSections: SectionType[];
  /** Colour grading of the profile photo. */
  photoFilters?: ImageFilters;
}

/** Fonts available offline on most computers, each with sensible fallbacks. */
export const FONTS = {
  inter: { label: 'Modern sans', stack: "Inter, 'Segoe UI', Roboto, Arial, sans-serif", serif: false },
  arial: { label: 'Arial', stack: "Arial, 'Helvetica Neue', Helvetica, sans-serif", serif: false },
  helvetica: { label: 'Helvetica', stack: "'Helvetica Neue', Helvetica, Arial, sans-serif", serif: false },
  calibri: { label: 'Calibri', stack: "Calibri, Carlito, 'Segoe UI', Arial, sans-serif", serif: false },
  verdana: { label: 'Verdana', stack: 'Verdana, Geneva, Tahoma, sans-serif', serif: false },
  tahoma: { label: 'Tahoma', stack: "Tahoma, Verdana, 'Segoe UI', sans-serif", serif: false },
  trebuchet: { label: 'Trebuchet', stack: "'Trebuchet MS', 'Segoe UI', Arial, sans-serif", serif: false },
  gothic: {
    label: 'Century Gothic',
    stack: "'Century Gothic', 'URW Gothic', Futura, 'Segoe UI', sans-serif",
    serif: false,
  },
  georgia: { label: 'Georgia', stack: "Georgia, 'Times New Roman', serif", serif: true },
  garamond: { label: 'Garamond', stack: "Garamond, 'EB Garamond', 'Times New Roman', serif", serif: true },
  palatino: {
    label: 'Palatino',
    stack: "'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif",
    serif: true,
  },
  cambria: { label: 'Cambria', stack: 'Cambria, Caladea, Georgia, serif', serif: true },
  times: { label: 'Times', stack: "'Times New Roman', Times, serif", serif: true },
  mono: { label: 'Typewriter', stack: "'Courier New', Courier, monospace", serif: false },
} as const;
export type FontId = keyof typeof FONTS;

export const DEFAULT_SIDEBAR_SECTIONS: SectionType[] = [
  'skills',
  'softSkills',
  'languages',
  'certifications',
  'hobbies',
  'references',
  'memberships',
  'testScores',
];

export const DEFAULT_SPEC: DesignSpec = {
  layout: 'single',
  sidebarWidth: 32,
  header: 'left',
  heading: 'underline',
  dates: 'right',
  skills: 'list',
  photo: 'circle',
  contact: 'header',
  decoration: 'none',
  colors: {
    primary: '#20283b',
    accent: '#4f78e8',
    text: '#222b3d',
    muted: '#68738a',
    background: '#ffffff',
    sidebar: '#f2f4f8',
    sidebarText: '#222b3d',
    header: '#20283b',
    headerText: '#ffffff',
  },
  fonts: { heading: 'inter', body: 'inter' },
  sizes: { name: 30, heading: 12.5, body: 10.5 },
  spacing: 'normal',
  margin: 46,
  sidebarSections: DEFAULT_SIDEBAR_SECTIONS,
};

/** The theme other parts of the app (Word export, designer) read, taken from a design. */
export function themeFromSpec(spec: DesignSpec): CVTheme {
  return {
    primary: spec.colors.primary,
    accent: spec.colors.accent,
    text: spec.colors.text,
    muted: spec.colors.muted,
    background: spec.colors.background,
    font: FONTS[spec.fonts.body].serif ? 'Georgia' : spec.fonts.body === 'arial' ? 'Arial' : 'Inter',
    spacing: spec.spacing,
  };
}

// ---- colour helpers -----------------------------------------------------------------------------

function hexToHsl(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? [...value].map((char) => char + char).join('') : value.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((index) => parseInt(full.slice(index, index + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  if (max === min) return [0, 0, light * 100];
  const delta = max - min;
  const sat = light > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue =
    max === r ? (g - b) / delta + (g < b ? 6 : 0) : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  hue *= 60;
  return [hue, sat * 100, light * 100];
}

export function hslToHex(hue: number, sat: number, light: number): string {
  const s = Math.max(0, Math.min(100, sat)) / 100;
  const l = Math.max(0, Math.min(100, light)) / 100;
  const k = (n: number) => (n + (((hue % 360) + 360) % 360) / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[f(0), f(8), f(4)]
    .map((x) =>
      Math.round(x * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Relative luminance contrast ratio between two colours (WCAG). */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const value = hex.replace('#', '');
    const full = value.length === 3 ? [...value].map((char) => char + char).join('') : value.slice(0, 6);
    const [r, g, bl] = [0, 2, 4].map((index) => {
      const c = parseInt(full.slice(index, index + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

export type Harmony = 'mono' | 'analogous' | 'complement' | 'triad' | 'soft';

/**
 * A complete, readable colour set from one colour. Text colours are checked against their
 * backgrounds so the result always stays readable.
 */
export function paletteFrom(base: string, harmony: Harmony, sidebarDark = false): DesignSpec['colors'] {
  const [h, s] = hexToHsl(base);
  const sat = Math.max(35, Math.min(80, s));
  const primary = hslToHex(h, sat, 30);
  const accentHue =
    harmony === 'complement' ? h + 180 : harmony === 'triad' ? h + 120 : harmony === 'analogous' ? h + 35 : h;
  const accent = hslToHex(
    accentHue,
    harmony === 'mono' || harmony === 'soft' ? sat * 0.8 : sat,
    harmony === 'soft' ? 62 : 50,
  );
  const sidebar = sidebarDark ? hslToHex(h, sat * 0.7, 20) : hslToHex(h, harmony === 'soft' ? 35 : 25, 95);
  const sidebarText = contrast(sidebar, '#ffffff') > 4.5 ? '#ffffff' : '#1f2533';
  const header = hslToHex(h, sat, 26);
  return {
    primary,
    accent,
    text: '#222b3d',
    muted: '#5f6b80',
    background: '#ffffff',
    sidebar,
    sidebarText,
    header,
    headerText: contrast(header, '#ffffff') > 4.5 ? '#ffffff' : '#1f2533',
  };
}

/** Ready-made colour sets for quick choices. */
export const PALETTES: { name: string; base: string; harmony: Harmony }[] = [
  { name: 'Navy', base: '#1f3a68', harmony: 'analogous' },
  { name: 'Teal', base: '#0f6b66', harmony: 'analogous' },
  { name: 'Forest', base: '#2f5d3a', harmony: 'mono' },
  { name: 'Plum', base: '#5b2a6e', harmony: 'complement' },
  { name: 'Wine', base: '#7a1f35', harmony: 'mono' },
  { name: 'Charcoal', base: '#2b2f36', harmony: 'mono' },
  { name: 'Ocean', base: '#1565c0', harmony: 'triad' },
  { name: 'Terracotta', base: '#a4482c', harmony: 'analogous' },
  { name: 'Gold', base: '#8a6a12', harmony: 'complement' },
  { name: 'Slate', base: '#3d4f66', harmony: 'soft' },
  { name: 'Rose', base: '#a33a62', harmony: 'soft' },
  { name: 'Indigo', base: '#3b3aa8', harmony: 'analogous' },
];
