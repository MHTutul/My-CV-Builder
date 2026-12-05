import { Rich } from './RichText';
import { plainText } from '../lib/richText';
import { fontFamilies } from '../fontCatalog';
import type { CSSProperties } from 'react';
import { banglaFontFor } from '../fonts';
import { defaultDesignStyles, resolveTable, withoutEmptyRows } from '../designStyles';
import { TableView } from '../designer/ElementView';
import type { CVSection, CvDocument, Profile } from '../types';
import { getOrderedSections } from '../utils';
import { CustomCVPreview } from './CustomCVPreview';
import { DesignedCv } from '../designs/DesignedCv';

export function CVPreview({
  profile,
  doc,
  onSelectSection,
  onUpdateBasics,
  onUpdateSummary,
}: {
  profile: Profile;
  doc: CvDocument;
  onSelectSection: (sectionId: string) => void;
  onUpdateBasics: (key: keyof Profile['basics'], value: string) => void;
  onUpdateSummary: (value: string) => void;
}) {
  const sections = getOrderedSections(profile, doc.purposeId, doc);
  // Empty fields show a placeholder ("Your Name"). Clicking in and out must not save that
  // placeholder as if the user had typed it.
  const saveEdited =
    (key: 'name' | 'headline', placeholder: string) => (event: { currentTarget: HTMLElement }) => {
      const value = (event.currentTarget.textContent || '').trim();
      if (!profile.basics[key] && value === placeholder) return;
      if (value !== profile.basics[key]) onUpdateBasics(key, value);
    };
  const style = {
    '--cv-primary': doc.theme.primary,
    '--cv-accent': doc.theme.accent,
    '--cv-text': doc.theme.text,
    '--cv-muted': doc.theme.muted,
    '--cv-bg': doc.theme.background,
    '--cv-font': fontFamilies(doc.theme.font),
    '--cv-scale': doc.textScale ?? 1,
    '--cv-bangla': banglaFontFor(doc.theme.font),
    '--cv-space': doc.theme.spacing === 'compact' ? '0.65' : doc.theme.spacing === 'airy' ? '1.35' : '1',
  } as CSSProperties;
  if (doc.templateId === 'custom') return <CustomCVPreview profile={profile} doc={doc} style={style} />;
  if (doc.templateId === 'design' && doc.design)
    return (
      <DesignedCv
        profile={profile}
        doc={doc}
        spec={doc.design}
        onSelectSection={onSelectSection}
        onUpdateBasics={onUpdateBasics}
        onUpdateSummary={onUpdateSummary}
      />
    );
  // Taken from the filtered sections so hidden entries and this CV's overrides apply here too.
  const skills = sections.find((section) => section.type === 'skills');
  const isSidebar = doc.templateId === 'sidebar-dark';
  const headerClass = `cv-header ${doc.templateId === 'header-band' || doc.templateId === 'leadership' ? 'band-header' : ''} ${doc.templateId === 'tech' ? 'tech-header' : ''}`;
  const header = (
    <div className={headerClass}>
      {profile.basics.photoDataUrl && doc.showPhoto !== false && (
        <img className="cv-photo" src={profile.basics.photoDataUrl} alt="Profile" />
      )}
      <div className="cv-header-text">
        <h1
          contentEditable
          suppressContentEditableWarning
          onBlur={saveEdited('name', 'Your Name')}
          title="Click to edit name"
          className={profile.basics.name ? undefined : 'cv-placeholder'}
        >
          {profile.basics.name || 'Your Name'}
        </h1>
        <div
          className={`cv-headline ${profile.basics.headline ? '' : 'cv-placeholder'}`}
          contentEditable
          suppressContentEditableWarning
          onBlur={saveEdited('headline', 'Professional headline')}
          title="Click to edit headline"
        >
          {profile.basics.headline || 'Professional headline'}
        </div>
        <div className="cv-contact">
          {[
            profile.basics.email,
            profile.basics.phone,
            profile.basics.location,
            profile.basics.linkedin,
            profile.basics.website,
          ]
            .filter(Boolean)
            .map((value, index) => (
              <span key={`${index}-${value}`}>{value}</span>
            ))}
        </div>
      </div>
    </div>
  );
  const summaryBlock = profile.summary.trim() ? (
    <section className="cv-section cv-summary">
      <h2>Profile</h2>
      <p
        contentEditable
        suppressContentEditableWarning
        onBlur={(event) => {
          // innerText keeps the line breaks the user typed; textContent would merge the lines.
          const value = event.currentTarget.innerText.trim();
          // Unchanged text keeps its styled words; retyped text is saved as written here.
          if (value !== plainText(profile.summary).trim()) onUpdateSummary(value);
        }}
        title="Click to edit summary"
      >
        <Rich text={profile.summary} />
      </p>
    </section>
  ) : null;
  const designStyles = doc.designStyles ?? defaultDesignStyles();
  const picture = designStyles.picture;
  const pictureStyle: CSSProperties = {
    borderRadius: picture.shape === 'circle' ? '50%' : picture.shape === 'rounded' ? '10px' : undefined,
    border: picture.stroke ? `${picture.strokeWidth}px solid ${picture.stroke}` : undefined,
    boxShadow:
      picture.shadow === 'strong'
        ? '0 6px 16px rgba(17, 24, 39, 0.28)'
        : picture.shadow === 'soft'
          ? '0 2px 6px rgba(17, 24, 39, 0.16)'
          : undefined,
    filter: picture.grayscale ? 'grayscale(1)' : undefined,
  };
  const sectionBlock = (section: CVSection) => (
    <section key={section.id} className="cv-section" onClick={() => onSelectSection(section.id)}>
      <h2>{section.title}</h2>
      {section.table && (
        <TableView
          element={{
            id: section.id,
            kind: 'table',
            x: 0,
            y: 0,
            w: 100,
            h: 0,
            table: resolveTable(withoutEmptyRows(section.table), doc.theme, designStyles),
          }}
          theme={doc.theme}
        />
      )}
      {section.pictures && section.pictures.length > 0 && (
        <div className={`cv-pictures frame-${picture.shape}`}>
          {section.pictures.map((item) => (
            <figure key={item.id}>
              <img src={item.dataUrl} alt={item.caption} style={pictureStyle} />
              {item.caption && <figcaption>{item.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
      {section.entries.map((entry) => (
        <div className="cv-entry" key={entry.id}>
          <div className="cv-entry-top">
            <strong>{entry.title}</strong>
            <span>{[entry.start, entry.end].filter(Boolean).join(' - ')}</span>
          </div>
          {(entry.org || entry.location) && (
            <div className="cv-entry-meta">{[entry.org, entry.location].filter(Boolean).join(' | ')}</div>
          )}
          {entry.description && (
            <p>
              <Rich text={entry.description} />
            </p>
          )}
          {entry.bullets.filter(Boolean).length > 0 && (
            <ul>
              {entry.bullets.filter(Boolean).map((bullet, index) => (
                <li key={`${entry.id}-${index}`}>
                  <Rich text={bullet} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
  const skillSection =
    skills && skills.entries.length ? (
      <section className="cv-section cv-skills" key="sidebar-skills">
        <h2>{skills.title}</h2>
        {skills.entries.map((entry) => (
          <p key={entry.id}>
            <strong>{entry.title}</strong>
            {entry.title && entry.description ? ': ' : ''}
            <Rich text={entry.description || entry.bullets.join(', ')} />
          </p>
        ))}
      </section>
    ) : null;
  return (
    <div
      className={`cv-paper template-${doc.templateId} spacing-${doc.theme.spacing} paper-${doc.pageSize.toLowerCase()}`}
      style={style}
    >
      {doc.institutionBranding?.name && (
        <div className="cv-institution-brand">
          {doc.institutionBranding.logoDataUrl && <img src={doc.institutionBranding.logoDataUrl} alt="" />}
          <span>{doc.institutionBranding.name}</span>
        </div>
      )}
      {isSidebar ? (
        <div className="cv-sidebar-layout">
          <aside className="cv-sidebar">
            {profile.basics.photoDataUrl && doc.showPhoto !== false && (
              <img className="cv-photo sidebar-photo" src={profile.basics.photoDataUrl} alt="Profile" />
            )}
            <h1
              contentEditable
              suppressContentEditableWarning
              onBlur={saveEdited('name', 'Your Name')}
              className={profile.basics.name ? undefined : 'cv-placeholder'}
            >
              {profile.basics.name || 'Your Name'}
            </h1>
            <p
              className={`sidebar-headline ${profile.basics.headline ? '' : 'cv-placeholder'}`}
              contentEditable
              suppressContentEditableWarning
              onBlur={saveEdited('headline', 'Professional headline')}
            >
              {profile.basics.headline || 'Professional headline'}
            </p>
            <div className="sidebar-contact">
              {[
                profile.basics.email,
                profile.basics.phone,
                profile.basics.location,
                profile.basics.linkedin,
                profile.basics.website,
              ]
                .filter(Boolean)
                .map((value, index) => (
                  <span key={`${index}-${value}`}>{value}</span>
                ))}
            </div>
            {skillSection}
          </aside>
          <div className="cv-main">
            {summaryBlock}
            {sections.filter((section) => section.type !== 'skills').map(sectionBlock)}
          </div>
        </div>
      ) : (
        <>
          {header}
          {summaryBlock}
          {sections.map(sectionBlock)}
        </>
      )}
      <div className="cv-page-footer">
        <span>{doc.name}</span>
        <span>{doc.pageSize}</span>
      </div>
    </div>
  );
}
