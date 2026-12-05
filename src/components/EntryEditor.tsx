import { RichTextField } from './RichText';
import { t } from '../i18n';
import { useEffect, useState } from 'react';
import type { CVEntry } from '../types';
import { Field } from './Field';
import { AchievementBuilder } from './AchievementBuilder';

export function EntryEditor({
  entry,
  index,
  onChange,
  onRemove,
}: {
  entry: CVEntry;
  index: number;
  onChange: (patch: Partial<CVEntry>) => void;
  onRemove: () => void;
}) {
  const [expanded, setExpanded] = useState(index === 0);
  const [bulletText, setBulletText] = useState(entry.bullets.join('\n'));
  useEffect(() => setBulletText(entry.bullets.join('\n')), [entry.bullets]);
  return (
    <div className="entry-editor">
      <div className="entry-editor-head">
        <button onClick={() => setExpanded(!expanded)}>
          <span className="entry-number">{String(index + 1).padStart(2, '0')}</span>
          <span>{entry.title || `Entry ${index + 1}`}</span>
          <span className="entry-head-meta">{entry.org}</span>
          <span className={`chevron ${expanded ? 'up' : ''}`}>v</span>
        </button>
        <button className="remove-entry" onClick={onRemove} title={t('Remove entry')}>
          x
        </button>
      </div>
      {expanded && (
        <div className="entry-fields">
          <div className="field-grid">
            <Field
              label={t('Title / role')}
              value={entry.title}
              onChange={(value) => onChange({ title: value })}
              placeholder={t('e.g. Research assistant')}
            />
            <Field
              label={t('Organisation')}
              value={entry.org}
              onChange={(value) => onChange({ org: value })}
              placeholder={t('Company or institution')}
            />
            <Field
              label={t('Location')}
              value={entry.location}
              onChange={(value) => onChange({ location: value })}
              placeholder={t('City, country')}
            />
            <div className="date-pair">
              <Field
                label={t('Start')}
                value={entry.start}
                onChange={(value) => onChange({ start: value })}
                placeholder="2024"
              />
              <Field
                label={t('End')}
                value={entry.end}
                onChange={(value) => onChange({ end: value })}
                placeholder={t('Present')}
              />
            </div>
          </div>
          <div className="form-field">
            <span>{t('Description / result')}</span>
            <RichTextField
              label={t('Description / result')}
              rows={2}
              value={entry.description}
              onChange={(description) => onChange({ description })}
              placeholder={t('What was the work, project or qualification about?')}
            />
          </div>
          <div className="form-field">
            <span>{t('Bullets (one achievement per line)')}</span>
            <RichTextField
              label={t('Bullets (one achievement per line)')}
              rows={3}
              value={bulletText}
              onChange={(text) => {
                setBulletText(text);
                onChange({ bullets: text.split('\n') });
              }}
              placeholder={'Built...\nOrganised...\nImproved...'}
            />
          </div>
          <AchievementBuilder
            onAdd={(bullet) =>
              onChange({ bullets: [...entry.bullets.filter((item) => item.trim()), bullet] })
            }
          />
          <div className="entry-bottom-row">
            <label className="select-field compact-select">
              <span>{t('Show this entry for')}</span>
              <select
                value={entry.relevance}
                onChange={(event) => onChange({ relevance: event.target.value as CVEntry['relevance'] })}
              >
                <option value="always">{t('Every purpose')}</option>
                <option value="job">{t('Jobs')}</option>
                <option value="scholarship">{t('Scholarships / academic')}</option>
                <option value="internship">{t('Internships / admission')}</option>
                <option value="hide">{t('Hide from CVs')}</option>
              </select>
            </label>
            <label className="form-field tags-field">
              <span>{t('Tags (comma separated)')}</span>
              <input
                className="text-input"
                value={entry.tags.join(', ')}
                onChange={(event) =>
                  onChange({
                    tags: event.target.value
                      .split(',')
                      .map((tag) => tag.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="research, leadership"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
