import './fonts-latin.css';

/**
 * Every font a CV can use. "bundled" fonts ship with the app (fonts-latin.css), so they look the
 * same everywhere and work offline; the others are common system fonts with close fallbacks.
 */
export interface FontInfo {
  /** The family name, stored in the CV. */
  name: string;
  group: 'Sans-serif' | 'Serif' | 'Monospace';
  stack: string;
  bundled: boolean;
  /** The font Word should use (Word substitutes a close one when it is missing). */
  word: string;
}

const sans = (name: string, fallback: string, bundled = false, word = name): FontInfo => ({
  name,
  group: 'Sans-serif',
  stack: `'${name}', ${fallback}, Arial, sans-serif`,
  bundled,
  word,
});
const serif = (name: string, fallback: string, bundled = false, word = name): FontInfo => ({
  name,
  group: 'Serif',
  stack: `'${name}', ${fallback}, Georgia, serif`,
  bundled,
  word,
});

export const FONT_CATALOG: FontInfo[] = [
  sans('Inter', "'Segoe UI', Roboto", false, 'Calibri'),
  sans('Roboto', "'Segoe UI'", true),
  sans('Open Sans', "'Segoe UI'", true),
  sans('Lato', "'Segoe UI'", true),
  sans('Source Sans 3', "'Segoe UI'", true),
  sans('Nunito', "'Segoe UI'", true),
  sans('Montserrat', "'Century Gothic'", true),
  sans('Poppins', "'Century Gothic'", true),
  sans('Raleway', "'Century Gothic'", true),
  sans('Arial', "'Helvetica Neue', Helvetica"),
  sans('Calibri', "Carlito, 'Segoe UI'"),
  sans('Helvetica', "'Helvetica Neue'", false, 'Arial'),
  sans('Verdana', 'Geneva, Tahoma'),
  sans('Tahoma', 'Verdana'),
  sans('Trebuchet MS', "'Segoe UI'"),
  sans('Century Gothic', "'URW Gothic', Futura"),
  serif('Merriweather', 'Cambria', true),
  serif('Lora', 'Cambria', true),
  serif('Libre Baskerville', "'Book Antiqua'", true),
  serif('EB Garamond', 'Garamond', true),
  serif('Playfair Display', "'Times New Roman'", true),
  serif('Roboto Slab', "'Rockwell'", true),
  serif('Georgia', "'Times New Roman'"),
  serif('Cambria', 'Caladea'),
  serif('Garamond', "'EB Garamond'"),
  serif('Palatino Linotype', "Palatino, 'Book Antiqua'"),
  serif('Times New Roman', 'Times'),
  {
    name: 'Courier New',
    group: 'Monospace',
    stack: "'Courier New', Courier, monospace",
    bundled: false,
    word: 'Courier New',
  },
];

const BY_NAME = new Map(FONT_CATALOG.map((font) => [font.name, font]));

export const fontInfo = (name: string | undefined): FontInfo => BY_NAME.get(name ?? '') ?? FONT_CATALOG[0];
export const isKnownFont = (name: unknown): name is string => typeof name === 'string' && BY_NAME.has(name);
export const fontStack = (name: string | undefined) => fontInfo(name).stack;
export const isSerifFont = (name: string | undefined) => fontInfo(name).group === 'Serif';
/** The font list without its generic family, so the bundled Bangla fonts can follow it. */
export const fontFamilies = (name: string | undefined) =>
  fontStack(name).replace(/,\s*(sans-serif|serif|monospace)\s*$/, '');
