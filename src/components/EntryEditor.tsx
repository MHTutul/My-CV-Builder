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
        <button className="remove-entry" onClick={onRemove} title="Remove entry">
          x
        </button>
      </div>
      {expanded && (
        <div className="entry-fields">
          <div className="field-grid">
            <Field
              label="Title / role"
              value={entry.title}
              onChange={(value) => onChange({ title: value })}
              placeholder="e.g. Research assistant"
            />
            <Field
              label="Organisation"
              value={entry.org}
              onChange={(value) => onChange({ org: value })}
              placeholder="Company or institution"
            />
            <Field
              label="Location"
              value={entry.location}
              onChange={(value) => onChange({ location: value })}
              placeholder="City, country"
            />
            <div className="date-pair">
              <Field
                label="Start"
                value={entry.start}
                onChange={(value) => onChange({ start: value })}
                placeholder="2024"
              />
              <Field
                label="End"
                value={entry.end}
                onChange={(value) => onChange({ end: value })}
                placeholder="Present"
              />
            </div>
          </div>
          <label className="form-field">
            <span>Description / result</span>
            <textarea
              className="text-area"
              rows={2}
              value={entry.description}
              onChange={(event) => onChange({ description: event.target.value })}
              placeholder="What was the work, project or qualification about?"
            />
          </label>
          <label className="form-field">
            <span>Bullets (one achievement per line)</span>
            <textarea
              className="text-area"
              rows={3}
              value={bulletText}
              onChange={(event) => {
                setBulletText(event.target.value);
                onChange({ bullets: event.target.value.split('\n') });
              }}
              placeholder="Built...\nOrganised...\nImproved..."
            />
          </label>
          <AchievementBuilder
            onAdd={(bullet) =>
              onChange({ bullets: [...entry.bullets.filter((item) => item.trim()), bullet] })
            }
          />
          <div className="entry-bottom-row">
            <label className="select-field compact-select">
              <span>Show this entry for</span>
              <select
                value={entry.relevance}
                onChange={(event) => onChange({ relevance: event.target.value as CVEntry['relevance'] })}
              >
                <option value="always">Every purpose</option>
                <option value="job">Jobs</option>
                <option value="scholarship">Scholarships / academic</option>
                <option value="internship">Internships / admission</option>
                <option value="hide">Hide from CVs</option>
              </select>
            </label>
            <label className="form-field tags-field">
              <span>Tags (comma separated)</span>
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
