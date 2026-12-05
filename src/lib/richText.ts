/**
 * Styled words and sentences inside CV text (summary, descriptions, bullet points).
 *
 * Text stays a plain string. A styled part is wrapped in markers that nobody types:
 *   "Led a team of ⟦b c=#c0392b⟧12 people⟦/⟧ and cut costs."
 * Flags: b (bold), i (italic), u (underline), c=#rrggbb (colour), s=1.2 (size, relative).
 * Markers never span a line break, so splitting text into lines keeps each line's style.
 * Anything that wants plain text (job match, the CV check, plain-text exports) uses plainText().
 */

export interface RichStyle {
  b?: boolean;
  i?: boolean;
  u?: boolean;
  color?: string;
  size?: number;
}

export interface RichRun extends RichStyle {
  text: string;
}

const MARKER = /⟦([^⟧]*)⟧/g;
const COLOR = /^#[0-9a-f]{6}$/i;

export const hasRich = (text: string | undefined): boolean => Boolean(text && text.includes('⟦'));

/** The text without any styling markers. */
export function plainText(text: string | undefined): string {
  if (!text) return '';
  return text.includes('⟦') ? text.replace(MARKER, '') : text;
}

function readFlags(flags: string): RichStyle {
  const style: RichStyle = {};
  for (const flag of flags.trim().split(/\s+/)) {
    if (flag === 'b') style.b = true;
    else if (flag === 'i') style.i = true;
    else if (flag === 'u') style.u = true;
    else if (flag.startsWith('c=') && COLOR.test(flag.slice(2))) style.color = flag.slice(2).toLowerCase();
    else if (flag.startsWith('s=')) {
      const size = Number(flag.slice(2));
      if (Number.isFinite(size) && size >= 0.5 && size <= 3) style.size = Math.round(size * 100) / 100;
    }
  }
  return style;
}

function writeFlags(style: RichStyle): string {
  return [
    style.b ? 'b' : '',
    style.i ? 'i' : '',
    style.u ? 'u' : '',
    style.color ? `c=${style.color}` : '',
    style.size && style.size !== 1 ? `s=${style.size}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

const sameStyle = (a: RichStyle, b: RichStyle) =>
  Boolean(a.b) === Boolean(b.b) &&
  Boolean(a.i) === Boolean(b.i) &&
  Boolean(a.u) === Boolean(b.u) &&
  (a.color ?? '') === (b.color ?? '') &&
  (a.size ?? 1) === (b.size ?? 1);

export const isStyled = (style: RichStyle) => writeFlags(style) !== '';

/** Joins neighbouring runs with the same style and drops empty ones. */
export function tidyRuns(runs: RichRun[]): RichRun[] {
  const out: RichRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = out[out.length - 1];
    if (last && sameStyle(last, run)) last.text += run.text;
    else out.push({ ...run });
  }
  return out;
}

/** The text as runs of equally styled characters. */
export function parseRich(text: string | undefined): RichRun[] {
  if (!text) return [];
  if (!text.includes('⟦')) return [{ text }];
  const runs: RichRun[] = [];
  let style: RichStyle = {};
  let last = 0;
  for (const match of text.matchAll(MARKER)) {
    runs.push({ ...style, text: text.slice(last, match.index) });
    style = match[1].trim() === '/' ? {} : readFlags(match[1]);
    last = (match.index ?? 0) + match[0].length;
  }
  runs.push({ ...style, text: text.slice(last) });
  // A line break ends a style (markers never span lines).
  const lines: RichRun[] = [];
  for (const run of runs) {
    const parts = run.text.split('\n');
    parts.forEach((part, index) => {
      if (index > 0) lines.push({ text: '\n' });
      lines.push({ ...run, text: part });
    });
  }
  return tidyRuns(lines);
}

/** Runs back to text with markers; each line of a styled run gets its own markers. */
export function writeRich(runs: RichRun[]): string {
  return tidyRuns(runs)
    .map((run) => {
      const flags = writeFlags(run);
      const clean = run.text.replace(/[⟦⟧]/g, '');
      if (!flags) return clean;
      return clean
        .split('\n')
        .map((part) => (part ? `⟦${flags}⟧${part}⟦/⟧` : part))
        .join('\n');
    })
    .join('');
}

/** Splits runs so that start and end fall on run boundaries. */
function cut(runs: RichRun[], at: number): RichRun[] {
  const out: RichRun[] = [];
  let position = 0;
  for (const run of runs) {
    const end = position + run.text.length;
    if (at > position && at < end) {
      out.push(
        { ...run, text: run.text.slice(0, at - position) },
        { ...run, text: run.text.slice(at - position) },
      );
    } else out.push(run);
    position = end;
  }
  return out;
}

/** Applies a style change to the characters from start to end ("clear" removes all styling). */
export function styleRange(
  runs: RichRun[],
  start: number,
  end: number,
  change: Partial<RichStyle> | 'clear',
): RichRun[] {
  if (end <= start) return runs;
  let position = 0;
  const pieces = cut(cut(runs, start), end).map((run) => {
    const from = position;
    position += run.text.length;
    if (from < start || from >= end) return run;
    if (change === 'clear') return { text: run.text };
    const next: RichRun = { ...run, ...change };
    if (next.color) next.color = next.color.toLowerCase();
    for (const key of Object.keys(change) as (keyof RichStyle)[])
      if (change[key] === undefined || change[key] === false) delete next[key];
    if (next.size === 1) delete next.size;
    return next;
  });
  return tidyRuns(pieces);
}

/** The style shared by every character from start to end (for showing which buttons are on). */
export function styleOf(runs: RichRun[], start: number, end: number): RichStyle {
  let position = 0;
  const covered: RichRun[] = [];
  for (const run of runs) {
    const from = position;
    position += run.text.length;
    if (position > start && from < Math.max(end, start + 1)) covered.push(run);
  }
  if (!covered.length) return {};
  const all = (test: (run: RichRun) => boolean) => covered.every(test);
  return {
    b: all((run) => Boolean(run.b)) || undefined,
    i: all((run) => Boolean(run.i)) || undefined,
    u: all((run) => Boolean(run.u)) || undefined,
    color: all((run) => run.color === covered[0].color) ? covered[0].color : undefined,
    size: all((run) => (run.size ?? 1) === (covered[0].size ?? 1)) ? covered[0].size : undefined,
  };
}

/** Replaces the characters from start to end with plain text, styled like the text before it. */
export function insertText(runs: RichRun[], start: number, end: number, text: string): RichRun[] {
  const before: RichRun[] = [];
  const after: RichRun[] = [];
  let position = 0;
  for (const run of cut(cut(runs, start), end)) {
    const from = position;
    position += run.text.length;
    if (position <= start) before.push(run);
    else if (from >= end) after.push(run);
  }
  const previous = before[before.length - 1];
  const inherited: RichStyle = {};
  if (previous && !previous.text.endsWith('\n')) {
    if (previous.b) inherited.b = true;
    if (previous.i) inherited.i = true;
    if (previous.u) inherited.u = true;
    if (previous.color) inherited.color = previous.color;
    if (previous.size) inherited.size = previous.size;
  }
  const inserted = text
    .split('\n')
    .flatMap((part, index) => [...(index > 0 ? [{ text: '\n' }] : []), { ...inherited, text: part }]);
  return tidyRuns([...before, ...inserted, ...after]);
}

export const runsLength = (runs: RichRun[]) => runs.reduce((sum, run) => sum + run.text.length, 0);

/** A copy of the person's details with styling removed (for plain-text uses: checks, exports, AI). */
export function withPlainText<
  T extends { summary: string; sections: { entries: { description: string; bullets: string[] }[] }[] },
>(profile: T): T {
  if (
    !hasRich(profile.summary) &&
    !profile.sections.some((section) =>
      section.entries.some((entry) => hasRich(entry.description) || entry.bullets.some(hasRich)),
    )
  )
    return profile;
  return {
    ...profile,
    summary: plainText(profile.summary),
    sections: profile.sections.map((section) => ({
      ...section,
      entries: section.entries.map((entry) => ({
        ...entry,
        description: plainText(entry.description),
        bullets: entry.bullets.map(plainText),
      })),
    })),
  };
}

/** Styled text as Markdown: bold and italic carry over, other styling is dropped. */
export function richMarkdown(text: string | undefined): string {
  if (!hasRich(text)) return text ?? '';
  return parseRich(text)
    .map((run) => {
      const match = run.text.match(/^(\s*)(.*?)(\s*)$/s);
      if (!match || !match[2] || (!run.b && !run.i)) return run.text;
      const mark = run.b && run.i ? '***' : run.b ? '**' : '*';
      return `${match[1]}${mark}${match[2]}${mark}${match[3]}`;
    })
    .join('');
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

/** Styled text as safe HTML (for the portfolio web page). */
export function richHtml(text: string | undefined): string {
  return parseRich(text)
    .map((run) => {
      const body = escapeHtml(run.text);
      const css = [
        run.b ? 'font-weight:700' : '',
        run.i ? 'font-style:italic' : '',
        run.u ? 'text-decoration:underline' : '',
        run.color ? `color:${run.color}` : '',
        run.size && run.size !== 1 ? `font-size:${run.size}em` : '',
      ].filter(Boolean);
      return css.length ? `<span style="${css.join(';')}">${body}</span>` : body;
    })
    .join('');
}
