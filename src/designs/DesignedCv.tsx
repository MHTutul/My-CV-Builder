import { Rich } from '../components/RichText';
import { plainText } from '../lib/richText';
import type { CSSProperties, ReactNode } from 'react';
import type { CVEntry, CVSection, CvDocument, Profile } from '../types';
import { getOrderedSections } from '../utils';
import { FONTS, contrast, type DesignSpec } from './spec';
import { filterCss } from '../designer/ElementView';
import './designs.css';

const SPACE = { compact: 0.7, normal: 1, airy: 1.3 } as const;
const CHIP_TYPES = new Set(['skills', 'softSkills', 'languages', 'hobbies']);

function fontStack(id: DesignSpec['fonts']['heading']) {
  const font = FONTS[id] ?? FONTS.inter;
  // The bundled Bangla font comes next, so Bangla text uses a matching style offline.
  return `${font.stack.replace(/, (serif|sans-serif|monospace)$/, '')}, ${font.serif ? "'CV Bangla Serif'" : "'CV Bangla Sans'"}, ${font.serif ? 'serif' : 'sans-serif'}`;
}

/** CSS variables carrying the design to the stylesheet. */
export function designStyle(spec: DesignSpec, pageSize: CvDocument['pageSize'], scale = 1): CSSProperties {
  const c = spec.colors;
  return {
    '--d-primary': c.primary,
    '--d-accent': c.accent,
    '--d-text': c.text,
    '--d-muted': c.muted,
    '--d-bg': c.background,
    '--d-side': c.sidebar,
    '--d-side-text': c.sidebarText,
    '--d-head': c.header,
    '--d-head-text': c.headerText,
    '--d-font-head': fontStack(spec.fonts.heading),
    '--d-font-body': fontStack(spec.fonts.body),
    '--d-name': `${spec.sizes.name * scale}pt`,
    '--d-h': `${spec.sizes.heading * scale}pt`,
    '--d-body': `${spec.sizes.body * scale}pt`,
    '--d-space': SPACE[spec.spacing],
    '--d-margin': `${spec.margin}px`,
    '--d-side-w': `${spec.sidebarWidth}%`,
    // Text on coloured shapes is black or white, whichever reads better.
    '--d-on-accent': contrast(c.accent, '#ffffff') >= 3 ? '#ffffff' : '#1f2533',
    '--d-on-primary': contrast(c.primary, '#ffffff') >= 3 ? '#ffffff' : '#1f2533',
    '--d-page-h':
      pageSize === 'Letter'
        ? '1056px'
        : pageSize === 'Legal'
          ? '1344px'
          : pageSize === 'A5'
            ? '794px'
            : '1123px',
  } as CSSProperties;
}

function contactItems(profile: Profile) {
  const { email, phone, location, linkedin, website } = profile.basics;
  return [email, phone, location, linkedin, website].filter((value) => value.trim());
}

function Entry({ entry, spec }: { entry: CVEntry; spec: DesignSpec }) {
  const dates = [entry.start, entry.end].filter((value) => value.trim()).join(' – ');
  const meta = [entry.org, entry.location].filter((value) => value.trim()).join(' · ');
  const bullets = entry.bullets.filter((bullet) => bullet.trim());
  return (
    <div className={`d-entry ${spec.dates === 'timeline' ? 'd-timeline' : ''}`}>
      {spec.dates === 'timeline' && <div className="d-when">{dates}</div>}
      <div className="d-what">
        <div className="d-entry-top">
          {entry.title && <strong>{entry.title}</strong>}
          {spec.dates === 'right' && dates && <span className="d-date">{dates}</span>}
        </div>
        {meta && <div className="d-meta">{meta}</div>}
        {spec.dates === 'below' && dates && <div className="d-date d-date-below">{dates}</div>}
        {entry.description && (
          <p>
            <Rich text={entry.description} />
          </p>
        )}
        {bullets.length > 0 && (
          <ul>
            {bullets.map((bullet, index) => (
              <li key={index}>
                <Rich text={bullet} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Chips({ section }: { section: CVSection }) {
  const items = section.entries.flatMap((entry) => {
    // Chips show the words only; a chip is too small for styled parts.
    const parts = plainText(entry.description || entry.bullets.join(','))
      .split(/[,;\n]/)
      .map((item) => item.trim())
      .filter(Boolean);
    // "Practical skills: Excel, Word" shows the list; a single skill shows its title.
    return parts.length ? parts : [[entry.title, entry.org].filter(Boolean).join(' · ')].filter(Boolean);
  });
  return (
    <div className="d-chips">
      {items.map((item, index) => (
        <span key={`${item}-${index}`}>{item}</span>
      ))}
    </div>
  );
}

function Section({
  section,
  spec,
  onSelect,
}: {
  section: CVSection;
  spec: DesignSpec;
  onSelect?: (sectionId: string) => void;
}) {
  return (
    <section className="d-section" onClick={() => onSelect?.(section.id)}>
      <h2 className="d-heading">
        <span>{section.title}</span>
      </h2>
      {section.table && (
        <table className="d-table">
          <tbody>
            {section.table.rows
              .filter((row) => row.some((cell) => cell.trim()))
              .map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) =>
                    rowIndex === 0 && section.table?.header !== false ? (
                      <th key={cellIndex}>{cell}</th>
                    ) : (
                      <td key={cellIndex}>{cell}</td>
                    ),
                  )}
                </tr>
              ))}
          </tbody>
        </table>
      )}
      {section.pictures && section.pictures.length > 0 && (
        <div className="d-pictures">
          {section.pictures.map((picture) => (
            <figure key={picture.id}>
              <img src={picture.dataUrl} alt={picture.caption} />
              {picture.caption && <figcaption>{picture.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      {spec.skills === 'chips' && CHIP_TYPES.has(section.type) ? (
        <Chips section={section} />
      ) : (
        section.entries.map((entry) => <Entry key={entry.id} entry={entry} spec={spec} />)
      )}
    </section>
  );
}

/**
 * A CV drawn from a design and the person's details. The content flows: long CVs continue on
 * the next page; nothing is cut off. Empty fields show a hint on screen that is never printed.
 */
export function DesignedCv({
  profile,
  doc,
  spec,
  onSelectSection,
  onUpdateBasics,
  onUpdateSummary,
}: {
  profile: Profile;
  doc: CvDocument;
  spec: DesignSpec;
  onSelectSection?: (sectionId: string) => void;
  onUpdateBasics?: (key: 'name' | 'headline', value: string) => void;
  onUpdateSummary?: (value: string) => void;
}) {
  const sections = getOrderedSections(profile, doc.purposeId, doc);
  const twoColumns = spec.layout !== 'single';
  const side = twoColumns ? sections.filter((section) => spec.sidebarSections.includes(section.type)) : [];
  const main = sections.filter((section) => !side.includes(section));
  const photo =
    spec.photo !== 'none' && doc.showPhoto !== false && profile.basics.photoDataUrl ? (
      <img
        className={`d-photo d-photo-${spec.photo}`}
        src={profile.basics.photoDataUrl}
        alt="Profile"
        style={spec.photoFilters ? { filter: filterCss(spec.photoFilters) } : undefined}
      />
    ) : null;
  const contacts = contactItems(profile);
  const contactInSide = twoColumns && spec.contact === 'sidebar' && spec.layout !== 'split';
  const editable = (key: 'name' | 'headline', placeholder: string, className: string, Tag: 'h1' | 'div') => {
    const value = profile.basics[key];
    return (
      <Tag
        className={`${className} ${value ? '' : 'cv-placeholder'}`}
        contentEditable={Boolean(onUpdateBasics)}
        suppressContentEditableWarning
        onBlur={(event) => {
          const text = (event.currentTarget.textContent || '').trim();
          if (!value && text === placeholder) return;
          if (text !== value) onUpdateBasics?.(key, text);
        }}
      >
        {value || placeholder}
      </Tag>
    );
  };
  const contactList = (vertical: boolean) =>
    contacts.length > 0 && (
      <div className={`d-contact ${vertical ? 'd-contact-vertical' : ''}`}>
        {contacts.map((item, index) => (
          <span key={`${index}-${item}`}>{item}</span>
        ))}
      </div>
    );
  const header: ReactNode = (
    <header className="d-header">
      {!contactInSide && photo}
      <div className="d-header-text">
        {editable('name', 'Your Name', 'd-name', 'h1')}
        {editable('headline', 'Professional headline', 'd-headline', 'div')}
        {!contactInSide && spec.header !== 'split' && contactList(false)}
      </div>
      {!contactInSide && spec.header === 'split' && contactList(true)}
    </header>
  );
  const summary = profile.summary.trim() ? (
    <section className="d-section d-summary">
      <h2 className="d-heading">
        <span>Profile</span>
      </h2>
      <p
        contentEditable={Boolean(onUpdateSummary)}
        suppressContentEditableWarning
        onBlur={(event) => {
          const text = event.currentTarget.innerText.trim();
          if (text !== plainText(profile.summary).trim()) onUpdateSummary?.(text);
        }}
      >
        <Rich text={profile.summary} />
      </p>
    </section>
  ) : null;
  const sidebar = twoColumns && (
    <aside className="d-side">
      {contactInSide && photo}
      {contactInSide && contacts.length > 0 && (
        <section className="d-section">
          <h2 className="d-heading">
            <span>Contact</span>
          </h2>
          {contactList(true)}
        </section>
      )}
      {side.map((section) => (
        <Section key={section.id} section={section} spec={spec} onSelect={onSelectSection} />
      ))}
    </aside>
  );
  return (
    <div
      className={`cv-paper dcv paper-${doc.pageSize.toLowerCase()}`}
      data-layout={spec.layout}
      data-header={spec.header}
      data-heading={spec.heading}
      data-deco={spec.decoration}
      data-dates={spec.dates}
      style={designStyle(spec, doc.pageSize, doc.textScale ?? 1)}
    >
      <div className="d-deco" aria-hidden="true">
        {spec.decoration === 'wave' && (
          <svg viewBox="0 0 800 90" preserveAspectRatio="none">
            <path d="M0 0h800v52c-120 34-260 40-400 10S120 30 0 64z" />
          </svg>
        )}
      </div>
      {doc.institutionBranding?.name && (
        <div className="d-brand">
          {doc.institutionBranding.logoDataUrl && <img src={doc.institutionBranding.logoDataUrl} alt="" />}
          <span>{doc.institutionBranding.name}</span>
        </div>
      )}
      {spec.layout === 'single' ? (
        <div className="d-body">
          {header}
          {summary}
          {main.map((section) => (
            <Section key={section.id} section={section} spec={spec} onSelect={onSelectSection} />
          ))}
        </div>
      ) : spec.layout === 'split' ? (
        <div className="d-body">
          {header}
          {summary}
          <div className="d-columns d-split">
            <div className="d-main">
              {main.map((section) => (
                <Section key={section.id} section={section} spec={spec} onSelect={onSelectSection} />
              ))}
            </div>
            {sidebar}
          </div>
        </div>
      ) : (
        <div className="d-columns">
          {spec.layout === 'sidebar-left' && sidebar}
          <div className="d-main">
            {header}
            {summary}
            {main.map((section) => (
              <Section key={section.id} section={section} spec={spec} onSelect={onSelectSection} />
            ))}
          </div>
          {spec.layout === 'sidebar-right' && sidebar}
        </div>
      )}
    </div>
  );
}
