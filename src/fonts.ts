import { isSerifFont } from './fontCatalog';
import type { CVTheme } from './types';
import './fonts.css';

/** The bundled Bangla font that matches a CV theme font (serif with Georgia, sans otherwise). */
export function banglaFontFor(font: CVTheme['font']): string {
  return isSerifFont(font) ? "'CV Bangla Serif'" : "'CV Bangla Sans'";
}

/** True when the text contains Bangla script. */
export const hasBangla = (text: string) => /[ঀ-৿]/.test(text);
