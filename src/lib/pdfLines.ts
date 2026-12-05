import type { CvLine } from './cvParse';
/**
 * Rebuilds the lines of a PDF page from its text pieces and their positions.
 *
 * PDFs store text in drawing order, which is often not reading order: Word, for example, can
 * store bold headings after the text under them. So the pieces are sorted by position: top to
 * bottom, then left to right, joined into lines, with a blank line where there is a larger gap.
 * Two-column layouts (a sidebar) are read one column after the other.
 */
export interface PdfPiece {
  text: string;
  x: number;
  /** Baseline, measured from the bottom of the page (PDF coordinates). */
  y: number;
  width: number;
  height: number;
  bold?: boolean;
}

interface Line {
  y: number;
  height: number;
  pieces: PdfPiece[];
}

function toLines(pieces: PdfPiece[]): Line[] {
  const sorted = [...pieces].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: Line[] = [];
  for (const piece of sorted) {
    const tolerance = Math.max(2, Math.min(piece.height || 10, 12) * 0.45);
    const line = lines.find((candidate) => Math.abs(candidate.y - piece.y) <= tolerance);
    if (line) {
      line.pieces.push(piece);
      line.height = Math.max(line.height, piece.height);
    } else lines.push({ y: piece.y, height: piece.height || 10, pieces: [piece] });
  }
  lines.sort((a, b) => b.y - a.y);
  return lines;
}

function lineText(line: Line): string {
  const pieces = [...line.pieces].sort((a, b) => a.x - b.x);
  let text = '';
  let end = -Infinity;
  for (const piece of pieces) {
    const gap = piece.x - end;
    if (
      text &&
      gap > Math.max(1, (piece.height || 10) * 0.12) &&
      !/\s$/.test(text) &&
      !/^\s/.test(piece.text)
    )
      text += ' ';
    text += piece.text;
    end = piece.x + piece.width;
  }
  return text.replace(/\s+/g, ' ').trim();
}

function render(lines: Line[]): CvLine[] {
  const out: CvLine[] = [];
  lines.forEach((line, index) => {
    const previous = lines[index - 1];
    // A gap clearly larger than the line height separates paragraphs and sections.
    if (previous && previous.y - line.y > Math.max(line.height, previous.height) * 1.75)
      out.push({ text: '' });
    const text = lineText(line);
    if (!text) return;
    // Size and weight of the line's text (by amount of text), which tell headings apart.
    const letters = line.pieces.reduce((sum, piece) => sum + piece.text.trim().length, 0) || 1;
    const bold =
      line.pieces.reduce((sum, piece) => sum + (piece.bold ? piece.text.trim().length : 0), 0) / letters >
      0.6;
    const size =
      Math.round(Math.max(...line.pieces.map((piece) => piece.height || 0)) * 10) / 10 || undefined;
    out.push({ text, size, bold });
  });
  return out;
}

/** Finds an empty vertical strip that splits most lines into a left and a right column. */
function columnSplit(pieces: PdfPiece[], pageWidth: number): number | null {
  if (pieces.length < 20) return null;
  const lines = toLines(pieces);
  for (let x = pageWidth * 0.22; x <= pageWidth * 0.5; x += pageWidth * 0.01) {
    const crossing = pieces.some((piece) => piece.x < x - 2 && piece.x + piece.width > x + 2);
    if (crossing) continue;
    const left = lines.filter((line) => line.pieces.some((piece) => piece.x + piece.width <= x)).length;
    const right = lines.filter((line) => line.pieces.some((piece) => piece.x >= x)).length;
    if (left >= lines.length * 0.3 && right >= lines.length * 0.3) return x;
  }
  return null;
}

/** The page's lines in reading order, with their size and weight. */
export function pdfPageLines(pieces: PdfPiece[], pageWidth: number): CvLine[] {
  const usable = pieces.filter((piece) => piece.text.trim());
  const split = columnSplit(usable, pageWidth);
  if (split === null) return render(toLines(usable));
  const left = usable.filter((piece) => piece.x + piece.width <= split);
  const right = usable.filter((piece) => piece.x + piece.width > split);
  return [...render(toLines(left)), { text: '' }, ...render(toLines(right))];
}

export function pdfPageText(pieces: PdfPiece[], pageWidth: number): string {
  return pdfPageLines(pieces, pageWidth)
    .map((line) => line.text)
    .join('\n');
}
