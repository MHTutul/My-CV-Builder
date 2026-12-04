import { Fragment, useMemo, useState, type ReactNode } from 'react';
import guide from '../../docs/USER_GUIDE.md?raw';
import { t, uiLanguage } from '../i18n';

/** A heading with the blocks under it, for the contents list and search. */
interface Part {
  id: string;
  level: number;
  title: string;
  lines: string[];
}

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

function split(markdown: string): { intro: string[]; parts: Part[] } {
  const intro: string[] = [];
  const parts: Part[] = [];
  for (const line of markdown.split('\n')) {
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading && heading[1].length > 1) {
      parts.push({ id: slug(heading[2]), level: heading[1].length, title: heading[2], lines: [] });
    } else if (heading) continue;
    else if (parts.length) parts[parts.length - 1].lines.push(line);
    else intro.push(line);
  }
  return { intro, parts };
}

/** Bold, code and links inside a line. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const pattern = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) out.push(text.slice(last, match.index));
    if (match[1]) out.push(<strong key={match.index}>{match[1]}</strong>);
    else if (match[2]) out.push(<code key={match.index}>{match[2]}</code>);
    else if (match[3]) {
      const href = match[4];
      out.push(
        /^https?:/.test(href) ? (
          <a key={match.index} href={href} target="_blank" rel="noreferrer">
            {match[3]}
          </a>
        ) : (
          <span key={match.index}>{match[3]}</span>
        ),
      );
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Paragraphs, lists (with one level of nesting) and simple tables. */
function blocks(lines: string[]): ReactNode[] {
  const out: ReactNode[] = [];
  let index = 0;
  const isItem = (line: string) => /^\s*(-|\d+\.)\s+/.test(line);
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }
    if (line.trim().startsWith('|')) {
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().startsWith('|')) {
        const cells = lines[index]
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((cell) => cell.trim());
        if (!cells.every((cell) => /^-+$/.test(cell))) rows.push(cells);
        index += 1;
      }
      const [head, ...body] = rows;
      out.push(
        <table className="help-table" key={`t${index}`}>
          <thead>
            <tr>
              {head.map((cell, at) => (
                <th key={at}>{inline(cell)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {body.map((row, at) => (
              <tr key={at}>
                {row.map((cell, column) => (
                  <td key={column}>{inline(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>,
      );
      continue;
    }
    if (isItem(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: { text: string; children: string[] }[] = [];
      while (index < lines.length && (isItem(lines[index]) || /^\s{2,}\S/.test(lines[index]))) {
        const current = lines[index];
        if (/^\S/.test(current) || /^\s?(-|\d+\.)/.test(current))
          items.push({ text: current.replace(/^\s*(-|\d+\.)\s+/, ''), children: [] });
        else items[items.length - 1]?.children.push(current.replace(/^\s*(-|\d+\.)\s+/, ''));
        index += 1;
      }
      const List = ordered ? 'ol' : 'ul';
      out.push(
        <List key={`l${index}`}>
          {items.map((item, at) => (
            <li key={at}>
              {inline(item.text)}
              {item.children.length > 0 && (
                <ul>
                  {item.children.map((child, position) => (
                    <li key={position}>{inline(child)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </List>,
      );
      continue;
    }
    const paragraph: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !isItem(lines[index]) &&
      !lines[index].trim().startsWith('|')
    ) {
      paragraph.push(lines[index].trim());
      index += 1;
    }
    out.push(<p key={`p${index}`}>{inline(paragraph.join(' '))}</p>);
  }
  return out;
}

/** The user guide (docs/USER_GUIDE.md), readable offline inside the app. */
export function HelpPage({ onShowTips }: { onShowTips: () => void }) {
  const { intro, parts } = useMemo(() => split(guide), []);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  // A search keeps the matching sub-sections and their main heading.
  const shown = useMemo(() => {
    if (!needle) return parts;
    const keep = new Set<number>();
    parts.forEach((part, index) => {
      if (`${part.title}\n${part.lines.join('\n')}`.toLowerCase().includes(needle)) {
        keep.add(index);
        for (let back = index; back >= 0; back -= 1)
          if (parts[back].level === 2) {
            keep.add(back);
            break;
          }
      }
    });
    return parts.filter((_, index) => keep.has(index));
  }, [needle, parts]);

  return (
    <div className="workspace-page help-page">
      <div className="page-heading no-print">
        <div>
          <div className="eyebrow">{t('HELP')}</div>
          <h1>{t('User guide')}</h1>
          <div className="help-intro">{blocks(intro)}</div>
          {uiLanguage() === 'bn' && <p className="mini-help">{t('The user guide is in English for now.')}</p>}
        </div>
        <div className="heading-actions">
          <button className="button button-light" onClick={onShowTips}>
            {t('Show tips again')}
          </button>
        </div>
      </div>
      <div className="help-layout">
        <nav className="panel-card help-contents" aria-label={t('Contents')}>
          <input
            className="text-input"
            type="search"
            placeholder={t('Search the guide…')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {parts
            .filter((part) => part.level === 2)
            .map((part) => (
              <a
                key={part.id}
                href={`#${part.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  setQuery('');
                  window.setTimeout(
                    () => document.getElementById(part.id)?.scrollIntoView({ behavior: 'smooth' }),
                    0,
                  );
                }}
              >
                {part.title}
              </a>
            ))}
        </nav>
        <article className="panel-card help-article">
          {shown.length === 0 && (
            <p>
              {t('Nothing in the guide matches')} “{query}”.{' '}
              {t('Try a shorter word, such as PDF, photo or backup.')}
            </p>
          )}
          {shown.map((part) => (
            <Fragment key={part.id}>
              {part.level === 2 ? <h2 id={part.id}>{part.title}</h2> : <h3 id={part.id}>{part.title}</h3>}
              {blocks(part.lines)}
            </Fragment>
          ))}
        </article>
      </div>
    </div>
  );
}
