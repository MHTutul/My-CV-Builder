import { t } from '../i18n';
import type { EditScope } from '../library/model';
import type { CvDocument, Person, ProfileBasics } from '../types';

const BASICS_LABELS: Partial<Record<keyof ProfileBasics, string>> = {
  name: 'Name',
  headline: 'Headline',
  email: 'Email',
  phone: 'Phone',
  location: 'Location',
  linkedin: 'LinkedIn',
  website: 'Website',
  photoDataUrl: 'Photo',
};

/**
 * Says where edits are saved. With several CVs for one person the user picks: this CV only
 * (the default, so another CV never changes by surprise) or every CV of the person.
 */
export function ScopeBar({
  personName,
  cvCount,
  scope,
  locked,
  setScope,
}: {
  personName: string;
  cvCount: number;
  scope: EditScope;
  locked: boolean;
  setScope: (scope: EditScope) => void;
}) {
  const name = personName.trim() || 'this person';
  if (locked)
    return (
      <div className="scope-bar no-print">
        <span>
          {t('This is the only CV of')} {name}.{' '}
          {t('Changes are saved to their details. With more CVs, you can change one CV on its own.')}
        </span>
      </div>
    );
  return (
    <div className="scope-bar no-print" role="group" aria-label={t('Where changes are saved')}>
      <span className="scope-label">{t('Save changes to:')}</span>
      <div className="view-toggle">
        <button
          className={scope === 'cv' ? 'selected' : ''}
          onClick={() => setScope('cv')}
          aria-pressed={scope === 'cv'}
        >
          {t('This CV only')}
        </button>
        <button
          className={scope === 'shared' ? 'selected' : ''}
          onClick={() => setScope('shared')}
          aria-pressed={scope === 'shared'}
        >
          {t('All CVs of')} {name} ({cvCount})
        </button>
      </div>
      <small>
        {scope === 'cv'
          ? t('Edits stay in this CV. Added items appear only here; removed items stay in the other CVs.')
          : t('Edits change the saved details, so every CV shows them unless it has its own wording.')}
      </small>
    </div>
  );
}

/** What this CV does differently from the person's saved details, with one-click fixes. */
export function CvChangesCard({
  doc,
  person,
  onReset,
  onShare,
  onOpenWording,
}: {
  doc: CvDocument;
  person: Person;
  onReset: (key: keyof ProfileBasics | 'summary') => void;
  onShare: (key: keyof ProfileBasics | 'summary') => void;
  onOpenWording: () => void;
}) {
  const basics = Object.keys(doc.basicsOverrides ?? {}) as (keyof ProfileBasics)[];
  const own: (keyof ProfileBasics | 'summary')[] = [
    ...basics,
    ...(doc.summaryOverride !== undefined ? ['summary' as const] : []),
  ];
  const wording = Object.keys(doc.entryOverrides ?? {}).length;
  const leftOut = (doc.excludedEntryIds?.length ?? 0) + (doc.excludedSectionIds?.length ?? 0);
  const onlyHere = person.sections.reduce(
    (count, section) =>
      count +
      (section.onlyInCvIds?.includes(doc.id) ? 1 : 0) +
      section.entries.filter((entry) => entry.onlyInCvIds?.includes(doc.id)).length,
    0,
  );
  if (!own.length && !wording && !leftOut && !onlyHere) return null;
  return (
    <div className="panel-card side-card cv-changes-card">
      <div className="side-card-heading">
        <span className="small-icon">≠</span>
        <div>
          <h3>{t('Only in this CV')}</h3>
          <p>Differences from {person.basics.name.trim() || 'the person'}’s saved details.</p>
        </div>
      </div>
      {own.map((key) => (
        <div className="cv-change-row" key={key}>
          <span>{key === 'summary' ? 'Summary' : BASICS_LABELS[key]}</span>
          <button
            className="text-button"
            onClick={() => onReset(key)}
            title={t('Show the saved value again')}
          >
            {t('Use saved')}
          </button>
          <button
            className="text-button"
            onClick={() => onShare(key)}
            title={t('Save this value for all CVs')}
          >
            {t('Use in all CVs')}
          </button>
        </div>
      ))}
      {(wording > 0 || leftOut > 0 || onlyHere > 0) && (
        <p className="mini-help">
          {[
            wording ? `${wording} item${wording === 1 ? '' : 's'} reworded` : '',
            onlyHere ? `${onlyHere} added for this CV` : '',
            leftOut ? `${leftOut} left out` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
          .{' '}
          <button className="text-button" onClick={onOpenWording}>
            {t('Review')}
          </button>
        </p>
      )}
    </div>
  );
}
