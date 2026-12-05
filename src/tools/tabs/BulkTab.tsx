import { bijoyToUnicode } from '../../lib/bijoy';
import { useState } from 'react';
import type { Profile } from '../../types';
import { downloadBlob, parseTextToProfile } from '../../utils';
import type { ToolTabProps } from '../toolTypes';

export function BulkTab({ updateProfile, onNotice, shared }: ToolTabProps) {
  const { pasteText, setPasteText } = shared;
  const [bulkFind, setBulkFind] = useState('');
  const [bulkReplace, setBulkReplace] = useState('');
  const [bulkCaseSensitive, setBulkCaseSensitive] = useState(false);
  const replaceEverywhere = () => {
    if (!bulkFind) {
      onNotice('Enter the text you want to find.');
      return;
    }
    const replace = (value: string) => {
      if (!value) return value;
      if (bulkCaseSensitive) return value.split(bulkFind).join(bulkReplace);
      const pattern = new RegExp(bulkFind.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      // Styled words carry markers (⟦b⟧…⟦/⟧); only the words themselves are searched.
      return value
        .split(/(⟦[^⟧]*⟧)/)
        .map((part, index) => (index % 2 ? part : part.replace(pattern, () => bulkReplace)))
        .join('');
    };
    updateProfile((profile) => ({
      ...profile,
      basics: Object.fromEntries(
        Object.entries(profile.basics).map(([key, value]) => [
          key,
          key === 'photoDataUrl' ? value : typeof value === 'string' ? replace(value) : value,
        ]),
      ) as Profile['basics'],
      summary: replace(profile.summary),
      sections: profile.sections.map((section) => ({
        ...section,
        title: replace(section.title),
        entries: section.entries.map((entry) => ({
          ...entry,
          title: replace(entry.title),
          org: replace(entry.org),
          location: replace(entry.location),
          start: replace(entry.start),
          end: replace(entry.end),
          description: replace(entry.description),
          short: entry.short ? replace(entry.short) : '',
          long: entry.long ? replace(entry.long) : '',
          tags: entry.tags.map(replace),
          bullets: entry.bullets.map(replace),
        })),
      })),
    }));
    onNotice('Bulk replacement applied to your master profile. Review the changes before exporting.');
  };
  const applyPastedCV = () => {
    if (!pasteText.trim()) {
      onNotice('Paste your CV text first.');
      return;
    }
    const parsed = parseTextToProfile(pasteText);
    if (
      !parsed.basics.name &&
      !parsed.basics.email &&
      !parsed.sections.some((section) => section.entries.length)
    ) {
      onNotice(
        'The text could not be split into CV fields. Try pasting headings such as Education, Experience and Skills.',
      );
      return;
    }
    if (
      !window.confirm(
        'Replace the current master profile with the parsed fields? Save a version checkpoint first if you want a restore point.',
      )
    )
      return;
    updateProfile(() => parsed);
    onNotice('CV text split into editable fields. Review every section; the parser is best-effort.');
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Bulk find and replace</h2>
            <p>
              Updates text across your master profile, including section headings, bullets, tags and contact
              text.
            </p>
          </div>
        </div>
        <div className="tool-form-grid">
          <label className="form-field">
            <span>Find</span>
            <input
              className="text-input"
              value={bulkFind}
              onChange={(event) => setBulkFind(event.target.value)}
              placeholder="Text to replace"
            />
          </label>
          <label className="form-field">
            <span>Replace with</span>
            <input
              className="text-input"
              value={bulkReplace}
              onChange={(event) => setBulkReplace(event.target.value)}
              placeholder="New text"
            />
          </label>
        </div>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={bulkCaseSensitive}
            onChange={(event) => setBulkCaseSensitive(event.target.checked)}
          />{' '}
          Case-sensitive match
        </label>
        <button
          className="button button-primary"
          onClick={() => {
            if (window.confirm(`Replace every occurrence of “${bulkFind}” in the master profile?`))
              replaceEverywhere();
          }}
        >
          Replace all in profile
        </button>
      </div>
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Paste text and split into fields</h2>
            <p>Works best with headings such as Education, Experience, Skills, Projects and Publications.</p>
          </div>
        </div>
        <textarea
          className="text-area tool-large-textarea"
          value={pasteText}
          onChange={(event) => setPasteText(event.target.value)}
          placeholder="Paste an old CV, LinkedIn export or Markdown CV..."
        />
        <div className="tool-button-row">
          <button className="button button-primary" onClick={applyPastedCV}>
            Parse and review fields
          </button>
          <button
            className="button button-light"
            disabled={!pasteText.trim()}
            title="For Bangla typed with SutonnyMJ or another Bijoy font that shows as Latin letters"
            onClick={() => {
              setPasteText(bijoyToUnicode(pasteText));
              onNotice('Converted the pasted Bijoy (SutonnyMJ) text to standard Bangla. Check the spelling.');
            }}
          >
            Convert Bijoy text to Bangla
          </button>
          <button
            className="button button-light"
            onClick={() =>
              downloadBlob(
                new Blob([pasteText], { type: 'text/plain;charset=utf-8' }),
                'pasted-cv-source.txt',
              )
            }
          >
            Save pasted text
          </button>
        </div>
        <p className="tool-warning">
          Parsing is rule-based. Confirm dates, section placement and all personal details after importing.
        </p>
      </div>
    </div>
  );
}
