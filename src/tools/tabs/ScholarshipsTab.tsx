import { useMemo, useState } from 'react';
import { SCHOLARSHIP_PRESETS, makeId } from '../../data';
import { matchJobPost } from '../../utils';
import type { ToolTabProps } from '../toolTypes';

export function ScholarshipsTab({ profile, setState, doc, updateDoc, onNotice }: ToolTabProps) {
  const [scholarshipId, setScholarshipId] = useState<string>(SCHOLARSHIP_PRESETS[0].id);
  const matchResult = useMemo(
    () => matchJobPost(profile, doc.purposeId, doc.targetPost, doc),
    [profile, doc],
  );
  const selectedPreset =
    SCHOLARSHIP_PRESETS.find((preset) => preset.id === scholarshipId) || SCHOLARSHIP_PRESETS[0];
  const applyScholarshipPreset = () => {
    updateDoc({
      purposeId: selectedPreset.purposeId,
      targetOrganization: selectedPreset.name,
      name: `${selectedPreset.name} application CV`,
    });
    onNotice(
      `${selectedPreset.name} checklist selected. Check the official current requirements; this preset is a planning aid, not an official checklist.`,
    );
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Scholarship application presets</h2>
            <p>Rule-based checklists help you prepare a CV. They are not official, live requirements.</p>
          </div>
          <span className="offline-badge">Offline</span>
        </div>
        <label className="select-field">
          <span>Choose a programme family</span>
          <select value={scholarshipId} onChange={(event) => setScholarshipId(event.target.value)}>
            {SCHOLARSHIP_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </label>
        <div className="scholarship-preset-card">
          <h3>{selectedPreset.name}</h3>
          <p>{selectedPreset.note}</p>
          <ul>
            {selectedPreset.checklist.map((item) => (
              <li key={item}>
                <label className="checkbox-row">
                  <input type="checkbox" />
                  {item}
                </label>
              </li>
            ))}
          </ul>
          <div className="tool-button-row">
            <button className="button button-primary" onClick={applyScholarshipPreset}>
              Apply CV purpose
            </button>
            <button
              className="button button-light"
              onClick={() => {
                setState((previous) => ({
                  ...previous,
                  applications: [
                    {
                      id: makeId(),
                      organization: selectedPreset.name,
                      role: 'Scholarship application',
                      deadline: '',
                      status: 'planned',
                      notes: 'Verify current eligibility and deadline on the official programme website.',
                      cvId: doc.id,
                    },
                    ...previous.applications,
                  ],
                }));
                onNotice(
                  `${selectedPreset.name} added to your application tracker. Add the official deadline when verified.`,
                );
              }}
            >
              Add to tracker
            </button>
          </div>
        </div>
      </div>
      <div className="panel-card">
        <h2>Match the current CV to a pasted opportunity</h2>
        <p className="muted-copy">
          Current keyword coverage:{' '}
          <strong>
            {doc.targetPost.trim().length > 30 && matchResult.score !== null
              ? `${matchResult.score}%`
              : 'not calculated yet'}
          </strong>
          . Paste a current official scholarship or job description in the Job match screen to compare it
          locally.
        </p>
      </div>
    </div>
  );
}
