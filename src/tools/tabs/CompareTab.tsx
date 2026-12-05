import { plainText } from '../../lib/richText';
import { useMemo, useState } from 'react';
import type { CvDocument, PurposeId } from '../../types';
import { PURPOSES } from '../../data';
import { getOrderedSections } from '../../utils';
import type { ToolTabProps } from '../toolTypes';

export function CompareTab({ profile, doc, updateDoc, onNotice }: ToolTabProps) {
  const [comparePurpose, setComparePurpose] = useState(
    PURPOSES.find((purpose) => purpose.id !== doc.purposeId)?.id || 'internship',
  );
  const comparison = useMemo(
    () => ({
      current: getOrderedSections(profile, doc.purposeId, doc),
      alternate: getOrderedSections(profile, comparePurpose as CvDocument['purposeId']),
    }),
    [profile, doc.purposeId, comparePurpose],
  );

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>One profile, two purposes</h2>
            <p>
              Compare the section order and entries that would appear without changing your master profile.
            </p>
          </div>
        </div>
        <label className="select-field">
          <span>Compare against</span>
          <select
            value={comparePurpose}
            onChange={(event) => setComparePurpose(event.target.value as PurposeId)}
          >
            {PURPOSES.filter((purpose) => purpose.id !== doc.purposeId).map((purpose) => (
              <option value={purpose.id} key={purpose.id}>
                {purpose.label}
              </option>
            ))}
          </select>
        </label>
        <div className="purpose-compare-grid">
          <div className="purpose-compare-column">
            <div className="compare-column-heading">
              <span>Current</span>
              <strong>{PURPOSES.find((purpose) => purpose.id === doc.purposeId)?.label}</strong>
              <small>{comparison.current.length} populated sections</small>
            </div>
            {comparison.current.map((section) => (
              <div className="compare-section" key={section.id}>
                <strong>{section.title}</strong>
                <small>{section.entries.length} entries</small>
                <ul>
                  {section.entries.slice(0, 4).map((entry) => (
                    <li key={entry.id}>{entry.title || plainText(entry.description) || 'Untitled entry'}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="purpose-compare-column">
            <div className="compare-column-heading alternate">
              <span>Alternative</span>
              <strong>{PURPOSES.find((purpose) => purpose.id === comparePurpose)?.label}</strong>
              <small>{comparison.alternate.length} populated sections</small>
            </div>
            {comparison.alternate.map((section) => (
              <div className="compare-section" key={section.id}>
                <strong>{section.title}</strong>
                <small>{section.entries.length} entries</small>
                <ul>
                  {section.entries.slice(0, 4).map((entry) => (
                    <li key={entry.id}>{entry.title || plainText(entry.description) || 'Untitled entry'}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <button
          className="button button-primary"
          onClick={() => {
            updateDoc({ purposeId: comparePurpose as CvDocument['purposeId'] });
            onNotice('CV purpose changed. Your master profile and entry text remain unchanged.');
          }}
        >
          Use alternative purpose
        </button>
      </div>
    </div>
  );
}
