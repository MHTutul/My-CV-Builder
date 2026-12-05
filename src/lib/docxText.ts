import { bijoyToUnicode, isBijoyFont } from './bijoy';
import type { CvLine } from './cvParse';

// Reads the text of a .docx file while keeping track of which font each run uses, so Bangla
// typed in a Bijoy font (SutonnyMJ and similar) can be converted and English left untouched.

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

const children = (node: Element, name: string) =>
  Array.from(node.childNodes).filter(
    (child): child is Element => child.nodeType === 1 && (child as Element).localName === name,
  );
const child = (node: Element | undefined, name: string) => (node ? children(node, name)[0] : undefined);
const attr = (node: Element | undefined, name: string) => node?.getAttributeNS(W, name) || undefined;

/** The Latin font named in a w:rFonts element (Bijoy text is stored as Latin characters). */
const fontOf = (rPr: Element | undefined) => {
  const fonts = child(rPr, 'rFonts');
  return attr(fonts, 'ascii') || attr(fonts, 'hAnsi');
};

function readStyleFonts(stylesXml: string | null): { defaultFont?: string; styles: Map<string, string> } {
  const styles = new Map<string, string>();
  if (!stylesXml) return { styles };
  const doc = new DOMParser().parseFromString(stylesXml, 'application/xml');
  const defaultFont = fontOf(child(child(child(doc.documentElement, 'docDefaults'), 'rPrDefault'), 'rPr'));
  const raw = new Map<string, { font?: string; basedOn?: string }>();
  for (const style of children(doc.documentElement, 'style')) {
    const id = attr(style, 'styleId');
    if (id) raw.set(id, { font: fontOf(child(style, 'rPr')), basedOn: attr(child(style, 'basedOn'), 'val') });
  }
  for (const id of raw.keys()) {
    // Follow basedOn until a style names a font (with a limit in case of cycles).
    let current: string | undefined = id;
    for (let depth = 0; current && depth < 10; depth += 1) {
      const style = raw.get(current);
      if (style?.font) {
        styles.set(id, style.font);
        break;
      }
      current = style?.basedOn;
    }
  }
  return { defaultFont, styles };
}

/** Text of one run: w:t, plus tabs and line breaks. */
function runText(run: Element): string {
  let text = '';
  for (const node of Array.from(run.childNodes)) {
    if (node.nodeType !== 1) continue;
    const element = node as Element;
    if (element.localName === 't') text += element.textContent || '';
    else if (element.localName === 'tab') text += '\t';
    else if (element.localName === 'br' || element.localName === 'cr') text += '\n';
  }
  return text;
}

/**
 * Extracts paragraph text from a .docx file, converting Bijoy-font runs to Unicode.
 * Returns null when the file cannot be read this way.
 */
/** Whether a run's (or a style's) properties switch bold on. */
const isBold = (rPr: Element | undefined) => {
  const b = child(rPr, 'b');
  if (!b) return false;
  const value = attr(b, 'val');
  return value === undefined || !['0', 'false', 'off'].includes(value);
};

export async function readDocxText(
  data: ArrayBuffer,
): Promise<{ text: string; bijoyRuns: number; lines: CvLine[] } | null> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(data);
  const documentXml = await zip.file('word/document.xml')?.async('string');
  if (!documentXml) return null;
  const { defaultFont, styles } = readStyleFonts(
    (await zip.file('word/styles.xml')?.async('string')) ?? null,
  );
  const doc = new DOMParser().parseFromString(documentXml, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) return null;

  let bijoyRuns = 0;
  const lines: string[] = [];
  const styled: CvLine[] = [];
  for (const paragraph of Array.from(doc.getElementsByTagNameNS(W, 'p'))) {
    const pPr = child(paragraph, 'pPr');
    const paragraphStyle = attr(child(pPr, 'pStyle'), 'val');
    // Word keeps list bullets outside the text; put one back so list items stay separate.
    const listItem = Boolean(child(pPr, 'numPr')) || /list/i.test(paragraphStyle || '');
    let boldLetters = 0;
    let letters = 0;
    let size = 0;
    const paragraphFont = (paragraphStyle && styles.get(paragraphStyle)) || defaultFont;
    let line = '';
    for (const run of Array.from(paragraph.getElementsByTagNameNS(W, 'r'))) {
      // Runs inside a text box belong to that text box's own paragraphs, not this one.
      let owner: Element | null = run.parentElement;
      while (owner && owner.localName !== 'p') owner = owner.parentElement;
      if (owner !== paragraph) continue;
      const rPr = child(run, 'rPr');
      const runStyle = attr(child(rPr, 'rStyle'), 'val');
      const font = fontOf(rPr) || (runStyle && styles.get(runStyle)) || paragraphFont;
      const text = runText(run);
      const count = text.trim().length;
      letters += count;
      if (isBold(rPr)) boldLetters += count;
      const sz = Number(attr(child(rPr, 'sz'), 'val'));
      if (count && sz) size = Math.max(size, sz / 2);
      if (text.trim() && isBijoyFont(font)) {
        line += bijoyToUnicode(text);
        bijoyRuns += 1;
      } else line += text;
    }
    lines.push(line);
    const heading = /^(heading|title)/i.test(paragraphStyle || '') && !/subtitle/i.test(paragraphStyle || '');
    line.split('\n').forEach((part, index) =>
      styled.push({
        text: listItem && index === 0 && part.trim() ? `• ${part}` : part,
        bold: letters > 0 && boldLetters / letters > 0.6,
        size: size || undefined,
        heading,
      }),
    );
  }
  return {
    text: lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    bijoyRuns,
    lines: styled,
  };
}
