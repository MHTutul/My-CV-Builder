import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { t } from '../i18n';
import { looksLikeBijoy } from '../lib/bijoy';
import {
  hasRich,
  insertText,
  parseRich,
  runsLength,
  styleOf,
  styleRange,
  writeRich,
  type RichRun,
  type RichStyle,
} from '../lib/richText';

/** CSS for a styled run. Sizes are relative, so the CV's own text size still applies. */
export function richStyle(run: RichStyle): CSSProperties {
  return {
    fontWeight: run.b ? 700 : undefined,
    fontStyle: run.i ? 'italic' : undefined,
    textDecoration: run.u ? 'underline' : undefined,
    color: run.color,
    fontSize: run.size && run.size !== 1 ? `${run.size}em` : undefined,
  };
}

/** Shows CV text with its styled words. Plain text is returned as it is. */
export function Rich({ text }: { text: string | undefined }): ReactNode {
  if (!text) return null;
  if (!hasRich(text)) return text;
  return parseRich(text).map((run, index) =>
    run.b || run.i || run.u || run.color || run.size ? (
      <span key={index} style={richStyle(run)}>
        {run.text}
      </span>
    ) : (
      run.text
    ),
  );
}

// ---- editing ---------------------------------------------------------------------------------

/** Draws runs into the editing box. A final line break needs a <br> to show its empty line. */
function draw(root: HTMLElement, runs: RichRun[]) {
  root.textContent = '';
  for (const run of runs) {
    const node = document.createTextNode(run.text);
    if (run.b || run.i || run.u || run.color || run.size) {
      const span = document.createElement('span');
      Object.assign(span.style, richStyle(run));
      span.dataset.rich = JSON.stringify({ b: run.b, i: run.i, u: run.u, color: run.color, size: run.size });
      span.appendChild(node);
      root.appendChild(span);
    } else root.appendChild(node);
  }
  if (runs.length && runs[runs.length - 1].text.endsWith('\n')) {
    const br = document.createElement('br');
    br.dataset.trailing = '1';
    root.appendChild(br);
  }
}

/** Reads the editing box back into runs (also copes with what the browser may add). */
function read(root: HTMLElement): RichRun[] {
  const runs: RichRun[] = [];
  const walk = (node: Node, style: RichStyle) => {
    if (node.nodeType === Node.TEXT_NODE) {
      runs.push({ ...style, text: (node.textContent || '').replace(/ /g, ' ') });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === 'BR') {
      if (!node.dataset.trailing) runs.push({ text: '\n' });
      return;
    }
    let next = { ...style };
    if (node.dataset.rich) {
      try {
        next = { ...next, ...(JSON.parse(node.dataset.rich) as RichStyle) };
      } catch {
        // Ignore damaged data; the text itself is kept.
      }
    }
    if (node.tagName === 'B' || node.tagName === 'STRONG') next.b = true;
    if (node.tagName === 'I' || node.tagName === 'EM') next.i = true;
    if (node.tagName === 'U') next.u = true;
    const block = node !== root && (node.tagName === 'DIV' || node.tagName === 'P');
    if (block && runsLength(runs) > 0 && !runs[runs.length - 1].text.endsWith('\n'))
      runs.push({ text: '\n' });
    node.childNodes.forEach((child) => walk(child, next));
  };
  root.childNodes.forEach((child) => walk(child, {}));
  return runs;
}

/** The selection as character positions in the box's text. */
function selectionIn(root: HTMLElement): { start: number; end: number } | null {
  const selection = window.getSelection();
  if (!selection || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return null;
  const offset = (container: Node, at: number) => {
    const before = document.createRange();
    before.selectNodeContents(root);
    before.setEnd(container, at);
    return before.toString().length;
  };
  return {
    start: offset(range.startContainer, range.startOffset),
    end: offset(range.endContainer, range.endOffset),
  };
}

function select(root: HTMLElement, start: number, end: number) {
  const point = (position: number): [Node, number] => {
    let remaining = position;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let last: Text | null = null;
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      const length = node.textContent?.length ?? 0;
      if (remaining <= length) return [node, remaining];
      remaining -= length;
      last = node;
    }
    return last ? [last, last.textContent?.length ?? 0] : [root, 0];
  };
  const range = document.createRange();
  range.setStart(...point(start));
  range.setEnd(...point(end));
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

const COLORS = ['#1f2937', '#c0392b', '#2563eb', '#15803d', '#b45309', '#7c3aed', '#0f766e', '#db2777'];
const SIZES = [0.8, 0.9, 1, 1.15, 1.3, 1.5];

/**
 * A text box that keeps styled words: select words, then press Bold, Italic, Underline, a colour
 * or a size. Shows the result as you type; stores plain text with markers (lib/richText.ts).
 */
export function RichTextField({
  value,
  onChange,
  id,
  label,
  placeholder,
  multiline = true,
  rows = 3,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  id?: string;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  rows?: number;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const emitted = useRef<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [current, setCurrent] = useState<RichStyle>({});
  const [hasSelection, setHasSelection] = useState(false);
  const [showColors, setShowColors] = useState(false);

  // Redraw only when the text changed from outside (typing keeps the browser's own caret).
  useLayoutEffect(() => {
    if (!box.current || value === emitted.current) return;
    draw(box.current, parseRich(value));
    emitted.current = value;
  }, [value]);

  const emit = (runs: RichRun[]) => {
    const text = writeRich(runs);
    emitted.current = text;
    onChange(text);
  };
  const refreshState = () => {
    if (!box.current) return;
    const range = selectionIn(box.current);
    setHasSelection(Boolean(range && range.end > range.start));
    setCurrent(range ? styleOf(read(box.current), range.start, range.end) : {});
  };
  const replace = (text: string) => {
    const root = box.current;
    const range = root && selectionIn(root);
    if (!root || !range) return;
    const runs = insertText(read(root), range.start, range.end, text);
    draw(root, runs);
    select(root, range.start + text.length, range.start + text.length);
    emit(runs);
  };
  const apply = (change: Partial<RichStyle> | 'clear') => {
    const root = box.current;
    const range = root && selectionIn(root);
    if (!root || !range || range.end <= range.start) return;
    const runs = styleRange(read(root), range.start, range.end, change);
    draw(root, runs);
    select(root, range.start, range.end);
    emit(runs);
    refreshState();
  };
  const resize = (direction: 1 | -1) => {
    const now = current.size ?? 1;
    const index = SIZES.findIndex((size) => size >= now);
    const next = SIZES[Math.min(SIZES.length - 1, Math.max(0, (index < 0 ? 2 : index) + direction))];
    apply({ size: next === 1 ? undefined : next });
  };
  const keep = (event: React.MouseEvent) => event.preventDefault();

  return (
    <div className={`rich-field ${focused ? 'is-focused' : ''} ${className}`}>
      {focused && (
        <div className="rich-toolbar" onMouseDown={keep} role="toolbar" aria-label={t('Text style')}>
          <button
            type="button"
            className={current.b ? 'on' : ''}
            onClick={() => apply({ b: !current.b })}
            title={t('Bold (Ctrl+B)')}
            disabled={!hasSelection}
          >
            <b>B</b>
          </button>
          <button
            type="button"
            className={current.i ? 'on' : ''}
            onClick={() => apply({ i: !current.i })}
            title={t('Italic (Ctrl+I)')}
            disabled={!hasSelection}
          >
            <i>I</i>
          </button>
          <button
            type="button"
            className={current.u ? 'on' : ''}
            onClick={() => apply({ u: !current.u })}
            title={t('Underline (Ctrl+U)')}
            disabled={!hasSelection}
          >
            <u>U</u>
          </button>
          <span className="rich-sep" />
          <button type="button" onClick={() => resize(-1)} title={t('Smaller')} disabled={!hasSelection}>
            A<small>−</small>
          </button>
          <button type="button" onClick={() => resize(1)} title={t('Bigger')} disabled={!hasSelection}>
            A<small>+</small>
          </button>
          <span className="rich-sep" />
          <div className="rich-color-wrap">
            <button
              type="button"
              onClick={() => setShowColors((open) => !open)}
              title={t('Text colour')}
              disabled={!hasSelection}
            >
              <span className="rich-color-dot" style={{ background: current.color ?? '#1f2937' }} />
            </button>
            {showColors && hasSelection && (
              <div className="rich-colors">
                {COLORS.map((color) => (
                  <button
                    type="button"
                    key={color}
                    style={{ background: color }}
                    aria-label={color}
                    onClick={() => {
                      apply({ color: color === '#1f2937' ? undefined : color });
                      setShowColors(false);
                    }}
                  />
                ))}
                <label className="rich-custom-color" title={t('Any colour')}>
                  <input type="color" onChange={(event) => apply({ color: event.target.value })} />
                </label>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => apply('clear')}
            title={t('Remove styling')}
            disabled={!hasSelection}
          >
            ✕
          </button>
          <span className="rich-hint">{hasSelection ? '' : t('Select words to style them')}</span>
        </div>
      )}
      <div
        ref={box}
        id={id}
        className="text-area rich-input"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline={multiline}
        aria-label={label}
        data-placeholder={placeholder}
        spellCheck
        style={{ minHeight: `${Math.max(1, rows) * 1.6 + 1.2}em` }}
        onFocus={() => {
          setFocused(true);
          refreshState();
        }}
        onBlur={() => {
          setFocused(false);
          setShowColors(false);
        }}
        onInput={() => box.current && emit(read(box.current))}
        onKeyUp={refreshState}
        onMouseUp={refreshState}
        onKeyDown={(event) => {
          const mod = event.ctrlKey || event.metaKey;
          const key = event.key.toLowerCase();
          if (mod && (key === 'b' || key === 'i' || key === 'u')) {
            event.preventDefault();
            const flag = key as 'b' | 'i' | 'u';
            apply({ [flag]: !current[flag] });
            return;
          }
          if (event.key === 'Enter') {
            event.preventDefault();
            if (multiline) replace('\n');
          }
        }}
        onPaste={(event) => {
          const text = event.clipboardData.getData('text/plain');
          // Bijoy text is converted by the app's own paste handling, which types it in.
          if (looksLikeBijoy(text)) return;
          event.preventDefault();
          replace(multiline ? text.replace(/\r/g, '') : text.replace(/\s*\n\s*/g, ' '));
        }}
        onDrop={(event) => event.preventDefault()}
      />
    </div>
  );
}
