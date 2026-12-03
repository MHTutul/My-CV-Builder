import { useState } from 'react';
import { buildCareerGapText } from '../../lib/writing';
import type { ToolTabProps } from '../toolTypes';

export function CareerTab({ state, updateProfile, onNotice }: ToolTabProps) {
  const [gapReason, setGapReason] = useState('study');
  const [gapStart, setGapStart] = useState('');
  const [gapEnd, setGapEnd] = useState('');
  const [gapDraft, setGapDraft] = useState('');

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Career-gap wording helper</h2>
            <p>
              Choose only what you feel comfortable sharing. You do not need to disclose private medical or
              family details.
            </p>
          </div>
          <span className="offline-badge">Private / offline</span>
        </div>
        <div className="tool-form-grid">
          <label className="select-field">
            <span>General reason (optional)</span>
            <select value={gapReason} onChange={(event) => setGapReason(event.target.value)}>
              <option value="study">Study or professional development</option>
              <option value="caregiving">Family caregiving</option>
              <option value="health">Personal wellbeing (no details)</option>
              <option value="travel">Travel or personal leave</option>
              <option value="search">Career transition / job search</option>
              <option value="other">Prefer a general explanation</option>
            </select>
          </label>
          <label className="form-field">
            <span>Start (optional)</span>
            <input
              className="text-input"
              value={gapStart}
              onChange={(event) => setGapStart(event.target.value)}
              placeholder="e.g. 2023"
            />
          </label>
          <label className="form-field">
            <span>End (optional)</span>
            <input
              className="text-input"
              value={gapEnd}
              onChange={(event) => setGapEnd(event.target.value)}
              placeholder="e.g. 2024"
            />
          </label>
        </div>
        <button
          className="button button-primary"
          onClick={() => setGapDraft(buildCareerGapText(gapReason, gapStart, gapEnd))}
        >
          Suggest wording
        </button>
        {gapDraft && (
          <div className="generated-copy">
            <label className="form-field">
              <span>Suggested wording — edit before use</span>
              <textarea
                className="text-area"
                rows={3}
                value={gapDraft}
                onChange={(event) => setGapDraft(event.target.value)}
              />
            </label>
            <button
              className="button button-light"
              onClick={() => {
                updateProfile((profile) => ({
                  ...profile,
                  summary: profile.summary ? `${profile.summary}\n\n${gapDraft}` : gapDraft,
                }));
                onNotice(
                  'Career-gap wording added to your summary. Edit it so it is accurate and appropriate.',
                );
              }}
            >
              Add to summary
            </button>
          </div>
        )}
      </div>
      <div className="panel-card">
        <h2>Experience timeline check</h2>
        <p className="muted-copy">
          Dates are read from the experience section only. Overlaps may be valid; this is a review prompt, not
          a judgment.
        </p>
        {(state.profile.sections.find((section) => section.type === 'experience')?.entries || [])
          .filter((entry) => entry.start || entry.end)
          .map((entry) => (
            <div className="timeline-entry" key={entry.id}>
              <strong>{entry.title || 'Untitled role'}</strong>
              <span>{[entry.start, entry.end].filter(Boolean).join(' – ') || 'Dates not set'}</span>
              <small>{entry.org}</small>
            </div>
          ))}
      </div>
    </div>
  );
}
