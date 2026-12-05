import { fontStack, isSerifFont } from '../fontCatalog';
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
  inter: { label: 'Modern sans', family: 'Inter', stack: fontStack('Inter'), serif: isSerifFont('Inter') },
  arial: { label: 'Arial', family: 'Arial', stack: fontStack('Arial'), serif: isSerifFont('Arial') },
  helvetica: {
    label: 'Helvetica',
    family: 'Helvetica',
    stack: fontStack('Helvetica'),
    serif: isSerifFont('Helvetica'),
  },
  calibri: {
    label: 'Calibri',
    family: 'Calibri',
    stack: fontStack('Calibri'),
    serif: isSerifFont('Calibri'),
  },
  verdana: {
    label: 'Verdana',
    family: 'Verdana',
    stack: fontStack('Verdana'),
    serif: isSerifFont('Verdana'),
  },
  tahoma: { label: 'Tahoma', family: 'Tahoma', stack: fontStack('Tahoma'), serif: isSerifFont('Tahoma') },
  trebuchet: {
    label: 'Trebuchet',
    family: 'Trebuchet MS',
    stack: fontStack('Trebuchet MS'),
    serif: isSerifFont('Trebuchet MS'),
  },
  gothic: {
    label: 'Century Gothic',
    family: 'Century Gothic',
    stack: fontStack('Century Gothic'),
    serif: isSerifFont('Century Gothic'),
  },
  georgia: {
    label: 'Georgia',
    family: 'Georgia',
    stack: fontStack('Georgia'),
    serif: isSerifFont('Georgia'),
  },
  garamond: {
    label: 'Garamond',
    family: 'Garamond',
    stack: fontStack('Garamond'),
    serif: isSerifFont('Garamond'),
  },
  palatino: {
    label: 'Palatino',
    family: 'Palatino Linotype',
    stack: fontStack('Palatino Linotype'),
    serif: isSerifFont('Palatino Linotype'),
  },
  cambria: {
    label: 'Cambria',
    family: 'Cambria',
    stack: fontStack('Cambria'),
    serif: isSerifFont('Cambria'),
  },
  times: {
    label: 'Times',
    family: 'Times New Roman',
    stack: fontStack('Times New Roman'),
    serif: isSerifFont('Times New Roman'),
  },
  mono: {
    label: 'Typewriter',
    family: 'Courier New',
    stack: fontStack('Courier New'),
    serif: isSerifFont('Courier New'),
  },
  roboto: { label: 'Roboto', family: 'Roboto', stack: fontStack('Roboto'), serif: isSerifFont('Roboto') },
  opensans: {
    label: 'Open Sans',
    family: 'Open Sans',
    stack: fontStack('Open Sans'),
    serif: isSerifFont('Open Sans'),
  },
  lato: { label: 'Lato', family: 'Lato', stack: fontStack('Lato'), serif: isSerifFont('Lato') },
  sourcesans: {
    label: 'Source Sans 3',
    family: 'Source Sans 3',
    stack: fontStack('Source Sans 3'),
    serif: isSerifFont('Source Sans 3'),
  },
  nunito: { label: 'Nunito', family: 'Nunito', stack: fontStack('Nunito'), serif: isSerifFont('Nunito') },
  montserrat: {
    label: 'Montserrat',
    family: 'Montserrat',
    stack: fontStack('Montserrat'),
    serif: isSerifFont('Montserrat'),
  },
  poppins: {
    label: 'Poppins',
    family: 'Poppins',
    stack: fontStack('Poppins'),
    serif: isSerifFont('Poppins'),
  },
  raleway: {
    label: 'Raleway',
    family: 'Raleway',
    stack: fontStack('Raleway'),
    serif: isSerifFont('Raleway'),
  },
  merriweather: {
    label: 'Merriweather',
    family: 'Merriweather',
    stack: fontStack('Merriweather'),
    serif: isSerifFont('Merriweather'),
  },
  lora: { label: 'Lora', family: 'Lora', stack: fontStack('Lora'), serif: isSerifFont('Lora') },
  baskerville: {
    label: 'Libre Baskerville',
    family: 'Libre Baskerville',
    stack: fontStack('Libre Baskerville'),
    serif: isSerifFont('Libre Baskerville'),
  },
  ebgaramond: {
    label: 'EB Garamond',
    family: 'EB Garamond',
    stack: fontStack('EB Garamond'),
    serif: isSerifFont('EB Garamond'),
  },
  playfair: {
    label: 'Playfair Display',
    family: 'Playfair Display',
    stack: fontStack('Playfair Display'),
    serif: isSerifFont('Playfair Display'),
  },
  robotoslab: {
    label: 'Roboto Slab',
    family: 'Roboto Slab',
    stack: fontStack('Roboto Slab'),
    serif: isSerifFont('Roboto Slab'),
  },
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
    font: FONTS[spec.fonts.body].family,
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
