import { useRef } from 'react';
import { downloadBlob, slugify } from '../../utils';
import { generateLetter, generateSop } from '../../lib/writing';
import { exportLetterDocx } from '../../lib/wordExport';
import type { ToolTabProps } from '../toolTypes';

type LetterField = 'coverLetter' | 'statementOfPurpose';

export function LettersTab({ profile, doc, updateDoc, shared, onNotice }: ToolTabProps) {
  const { setAiTask } = shared;
  const boxes = {
    coverLetter: useRef<HTMLTextAreaElement>(null),
    statementOfPurpose: useRef<HTMLTextAreaElement>(null),
  };
  const names: Record<LetterField, string> = {
    coverLetter: 'cover letter',
    statementOfPurpose: 'statement of purpose',
  };

  /** Writes a fresh draft into its box (asking first if the box has text) and shows it. */
  const draft = (field: LetterField) => {
    const organisation = doc.targetOrganization || '';
    const role = doc.targetRole || '';
    const text =
      field === 'coverLetter'
        ? generateLetter(profile, organisation, role)
        : generateSop(profile, organisation, role);
    const current = (doc[field] || '').trim();
    if (
      current &&
      current !== text.trim() &&
      !window.confirm(`Replace your current ${names[field]} with a new draft? Your edits in it will be lost.`)
    )
      return;
    updateDoc({ [field]: text });
    onNotice(`New ${names[field]} draft written below. Replace the [brackets] with your own details.`);
    window.setTimeout(() => {
      const box = boxes[field].current;
      box?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      box?.focus({ preventScroll: true });
      box?.setSelectionRange(0, 0);
      box?.classList.add('just-drafted');
      window.setTimeout(() => box?.classList.remove('just-drafted'), 1600);
    }, 60);
  };

  const download = (field: LetterField, kind: 'txt' | 'docx') => {
    const text = doc[field] || '';
    if (!text.trim()) {
      onNotice(`The ${names[field]} is empty. Draft or write it first.`);
      return;
    }
    const base = `${slugify(doc.targetRole || doc.name)}-${field === 'coverLetter' ? 'cover-letter' : 'statement-of-purpose'}`;
    if (kind === 'txt') downloadBlob(new Blob([text], { type: 'text/plain;charset=utf-8' }), `${base}.txt`);
    else
      void exportLetterDocx(text, `${base}.docx`, doc.pageSize).catch(() =>
        onNotice('The Word file could not be made. Try again.'),
      );
  };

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
          <button className="button button-primary" onClick={() => draft('coverLetter')}>
            Draft cover letter
          </button>
          <button className="button button-primary" onClick={() => draft('statementOfPurpose')}>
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
              onClick={() => download('coverLetter', 'docx')}
            >
              Download Word
            </button>
            <button
              className="button button-small button-light"
              onClick={() => download('coverLetter', 'txt')}
            >
              Download TXT
            </button>
            <button className="button button-small button-light" onClick={() => setAiTask('letter')}>
              Improve with AI
            </button>
          </div>
        </div>
        <textarea
          ref={boxes.coverLetter}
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
              onClick={() => download('statementOfPurpose', 'docx')}
            >
              Download Word
            </button>
            <button
              className="button button-small button-light"
              onClick={() => download('statementOfPurpose', 'txt')}
            >
              Download TXT
            </button>
            <button className="button button-small button-light" onClick={() => setAiTask('sop')}>
              Improve with AI
            </button>
          </div>
        </div>
        <textarea
          ref={boxes.statementOfPurpose}
          className="text-area tool-large-textarea"
          value={doc.statementOfPurpose || ''}
          onChange={(event) => updateDoc({ statementOfPurpose: event.target.value })}
          placeholder="Draft or write your statement of purpose here..."
        />
      </div>
    </div>
  );
}
