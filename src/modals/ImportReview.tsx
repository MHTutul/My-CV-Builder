import { useEffect, useState } from 'react';
import { createSection, SECTION_DEFS } from '../data';
import { t } from '../i18n';
import type { CVSection, Profile, SectionType } from '../types';

/**
 * After a CV file is read, shows what was found so the person can correct it before it is added:
 * the name and contact details, and each section with where its items go. CVs come in endless
 * designs; reading them is a good first guess, and this makes the guess easy to fix.
 */
export interface ImportReviewRequest {
  profile: Profile;
  fileName: string;
  resolve: (profile: Profile | null) => void;
}

type Choice = SectionType | 'keep' | 'summary' | 'drop';

const CHOICES = SECTION_DEFS.filter((item) => item.type !== 'table' && item.type !== 'pictures');

function entryText(section: CVSection): string {
  const first = section.entries[0];
  return [first?.title, first?.org, first?.description].filter(Boolean).join(' · ');
}

/** Applies the choices: moves items between sections, into the summary, or leaves them out. */
export function applyImportChoices(profile: Profile, choices: Record<string, Choice>): Profile {
  let summary = profile.summary;
  const sections = profile.sections.map((section) => ({ ...section, entries: [...section.entries] }));
  const byType = (type: SectionType) =>
    sections.find((section) => section.type === type && section.type !== 'custom');
  for (const original of profile.sections) {
    const choice = choices[original.id];
    if (!choice || choice === 'keep' || choice === original.type) continue;
    const from = sections.find((section) => section.id === original.id)!;
    const moved = from.entries;
    from.entries = [];
    if (choice === 'drop') continue;
    if (choice === 'summary') {
      const text = moved
        .map((entry) =>
          [entry.title, entry.org, entry.description, ...entry.bullets].filter(Boolean).join(', '),
        )
        .join(' ');
      summary = summary ? `${summary} ${text}` : text;
      continue;
    }
    let target = byType(choice);
    if (!target) {
      target = createSection(choice);
      sections.splice(sections.indexOf(from), 0, target);
    }
    target.entries.push(...moved);
  }
  // Sections left empty by a move go after the filled ones; empty custom sections are removed.
  const filled = sections.filter((section) => section.entries.length);
  const empty = sections.filter((section) => !section.entries.length && section.type !== 'custom');
  return { ...profile, summary, sections: [...filled, ...empty] };
}

export function ImportReview({ request, onDone }: { request: ImportReviewRequest; onDone: () => void }) {
  const [basics, setBasics] = useState(request.profile.basics);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const found = request.profile.sections.filter((section) => section.entries.length);
  const finish = (profile: Profile | null) => {
    request.resolve(profile);
    onDone();
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // The request is fixed while the dialog is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const field = (key: 'name' | 'headline' | 'email' | 'phone' | 'location', label: string) => (
    <label className="form-field">
      <span>{t(label)}</span>
      <input
        className="text-input"
        value={basics[key]}
        onChange={(event) => setBasics({ ...basics, [key]: event.target.value })}
      />
    </label>
  );
  return (
    <div className="modal-backdrop question-backdrop no-print" role="presentation">
      <section
        className="settings-modal import-review"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-review-title"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">{t('CHECK THE IMPORT')}</span>
            <h2 id="import-review-title">
              {t('This is what was found in')} {request.fileName}
            </h2>
            <p className="mini-help">
              {t(
                'CVs come in many designs, so check that each part landed in the right place. Change "Put in" where needed; you can edit everything afterwards too.',
              )}
            </p>
          </div>
          <button className="icon-button" onClick={() => finish(null)} aria-label={t('Cancel')}>
            x
          </button>
        </div>
        <div className="import-review-body">
          <h3>{t('Name and contact details')}</h3>
          <div className="tool-form-grid">
            {field('name', 'Full name')}
            {field('headline', 'Professional headline')}
            {field('email', 'Email address')}
            {field('phone', 'Phone number')}
            {field('location', 'City / location')}
          </div>
          {request.profile.summary && (
            <p className="import-review-summary">
              <strong>{t('Profile summary')}:</strong> {request.profile.summary.slice(0, 220)}
              {request.profile.summary.length > 220 ? '…' : ''}
            </p>
          )}
          <h3>
            {t('Sections found')} ({found.length})
          </h3>
          {found.length === 0 && (
            <p className="tool-warning">
              {t(
                'No sections were recognised. The text was kept in the profile summary; you can sort it into sections in the editor.',
              )}
            </p>
          )}
          <div className="import-review-list">
            {found.map((section) => (
              <div className="import-review-row" key={section.id}>
                <div>
                  <strong>{section.title}</strong>
                  <span>
                    {section.entries.length} {section.entries.length === 1 ? t('item') : t('items')} ·{' '}
                    {entryText(section).slice(0, 90)}
                  </span>
                </div>
                <label>
                  <span>{t('Put in')}</span>
                  <select
                    value={choices[section.id] ?? (section.type === 'custom' ? 'keep' : section.type)}
                    onChange={(event) =>
                      setChoices({ ...choices, [section.id]: event.target.value as Choice })
                    }
                  >
                    {section.type === 'custom' && (
                      <option value="keep">
                        {t('Its own section')}: {section.title}
                      </option>
                    )}
                    {CHOICES.map((item) => (
                      <option key={item.type} value={item.type}>
                        {t(item.title)}
                      </option>
                    ))}
                    <option value="summary">{t('Profile summary')}</option>
                    <option value="drop">{t('Leave out')}</option>
                  </select>
                </label>
              </div>
            ))}
          </div>
        </div>
        <div className="choice-footer import-review-actions">
          <button className="button button-light" onClick={() => finish(null)}>
            {t('Cancel')}
          </button>
          <button
            className="button button-primary"
            onClick={() => finish(applyImportChoices({ ...request.profile, basics }, choices))}
            autoFocus
          >
            {t('Looks right, add it')}
          </button>
        </div>
      </section>
    </div>
  );
}
