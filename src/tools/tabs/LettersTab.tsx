import { downloadBlob, slugify } from '../../utils';
import { generateLetter, generateSop } from '../../lib/writing';
import type { ToolTabProps } from '../toolTypes';

export function LettersTab({ state, doc, updateDoc, shared }: ToolTabProps) {
  const { setAiTask } = shared;

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Application details</h2>
            <p>Used to draft the cover letter and statement of purpose.</p>
          </div>
          <span className="offline-badge">Offline draft</span>
        </div>
        <div className="tool-form-grid">
          <label className="form-field">
            <span>Organisation / university</span>
            <input
              className="text-input"
              value={doc.targetOrganization || ''}
              onChange={(event) => updateDoc({ targetOrganization: event.target.value })}
              placeholder="Organisation name"
            />
          </label>
          <label className="form-field">
            <span>Role / programme</span>
            <input
              className="text-input"
              value={doc.targetRole || ''}
              onChange={(event) => updateDoc({ targetRole: event.target.value })}
              placeholder="Job title or degree programme"
            />
          </label>
        </div>
        <div className="tool-button-row">
          <button
            className="button button-primary"
            onClick={() =>
              updateDoc({
                coverLetter: generateLetter(
                  state.profile,
                  doc.targetOrganization || '',
                  doc.targetRole || '',
                ),
              })
            }
          >
            Draft cover letter
          </button>
          <button
            className="button button-light"
            onClick={() =>
              updateDoc({
                statementOfPurpose: generateSop(
                  state.profile,
                  doc.targetOrganization || '',
                  doc.targetRole || '',
                ),
              })
            }
          >
            Draft statement of purpose
          </button>
        </div>
        <p className="tool-warning">
          Generated drafts contain prompts where information is missing. Replace placeholders and verify every
          claim before submission.
        </p>
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Cover letter</h2>
            <p>Editable, saved with this CV version.</p>
          </div>
          <div className="tool-button-row">
            <button
              className="button button-small button-light"
              onClick={() =>
                downloadBlob(
                  new Blob([doc.coverLetter || ''], { type: 'text/plain;charset=utf-8' }),
                  `${slugify(doc.targetRole || doc.name)}-cover-letter.txt`,
                )
              }
            >
              Download TXT
            </button>
            <button className="button button-small button-light" onClick={() => setAiTask('letter')}>
              Improve with AI
            </button>
          </div>
        </div>
        <textarea
          className="text-area tool-large-textarea"
          value={doc.coverLetter || ''}
          onChange={(event) => updateDoc({ coverLetter: event.target.value })}
          placeholder="Draft or write your cover letter here..."
        />
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Statement of purpose</h2>
            <p>Use concrete academic interests and programme-specific reasons.</p>
          </div>
          <div className="tool-button-row">
            <button
              className="button button-small button-light"
              onClick={() =>
                downloadBlob(
                  new Blob([doc.statementOfPurpose || ''], { type: 'text/plain;charset=utf-8' }),
                  `${slugify(doc.targetRole || doc.name)}-statement-of-purpose.txt`,
                )
              }
            >
              Download TXT
            </button>
            <button className="button button-small button-light" onClick={() => setAiTask('sop')}>
              Improve with AI
            </button>
          </div>
        </div>
        <textarea
          className="text-area tool-large-textarea"
          value={doc.statementOfPurpose || ''}
          onChange={(event) => updateDoc({ statementOfPurpose: event.target.value })}
          placeholder="Draft or write your statement of purpose here..."
        />
      </div>
    </div>
  );
}
