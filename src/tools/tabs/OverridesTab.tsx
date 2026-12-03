import type { CVEntry } from '../../types';
import type { ToolTabProps } from '../toolTypes';

export function OverridesTab({ state, doc, updateDoc, updateProfile, onNotice }: ToolTabProps) {
  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Edits for this CV only</h2>
            <p>
              Change wording for one application without changing your master profile. Use “Push to master”
              only when you want that text everywhere.
            </p>
          </div>
          <span className="offline-badge">Per-document</span>
        </div>
        {state.profile.sections.map((section) =>
          section.entries.length ? (
            <div className="override-section" key={section.id}>
              <h3>{section.title}</h3>
              {section.entries.map((entry) => {
                const override = doc.entryOverrides?.[entry.id] || {};
                const current: CVEntry = { ...entry, ...override };
                const updateOverride = (patch: Partial<CVEntry>) =>
                  updateDoc({
                    entryOverrides: {
                      ...(doc.entryOverrides || {}),
                      [entry.id]: { ...override, ...patch },
                    },
                  });
                const resetOverride = () => {
                  const next = { ...(doc.entryOverrides || {}) };
                  delete next[entry.id];
                  updateDoc({ entryOverrides: next });
                };
                const pushToMaster = () => {
                  updateProfile((profile) => ({
                    ...profile,
                    sections: profile.sections.map((profileSection) => ({
                      ...profileSection,
                      entries: profileSection.entries.map((masterEntry) =>
                        masterEntry.id === entry.id ? { ...masterEntry, ...override } : masterEntry,
                      ),
                    })),
                  }));
                  resetOverride();
                  onNotice(
                    'This CV-only change was pushed to the master profile. Other CVs now use the updated master text unless they have their own override.',
                  );
                };
                return (
                  <div className="override-entry" key={entry.id}>
                    <div className="override-entry-heading">
                      <strong>{entry.title || entry.org || 'Untitled entry'}</strong>
                      {Object.keys(override).length > 0 && (
                        <span className="override-badge">Custom for this CV</span>
                      )}
                    </div>
                    <div className="tool-form-grid">
                      <label className="form-field">
                        <span>Title</span>
                        <input
                          className="text-input"
                          value={current.title}
                          onChange={(event) => updateOverride({ title: event.target.value })}
                        />
                      </label>
                      <label className="form-field">
                        <span>Organisation</span>
                        <input
                          className="text-input"
                          value={current.org}
                          onChange={(event) => updateOverride({ org: event.target.value })}
                        />
                      </label>
                    </div>
                    <label className="form-field">
                      <span>Description</span>
                      <textarea
                        className="text-area"
                        rows={2}
                        value={current.description}
                        onChange={(event) => updateOverride({ description: event.target.value })}
                      />
                    </label>
                    <label className="form-field">
                      <span>Bullets (one per line)</span>
                      <textarea
                        className="text-area"
                        rows={3}
                        value={current.bullets.join('\n')}
                        onChange={(event) => updateOverride({ bullets: event.target.value.split('\n') })}
                      />
                    </label>
                    <div className="tool-button-row">
                      <button
                        className="button button-small button-primary"
                        onClick={() => onNotice('This text is saved only in the active CV document.')}
                      >
                        Save CV-only text
                      </button>
                      <button
                        className="button button-small button-light"
                        onClick={pushToMaster}
                        disabled={!Object.keys(override).length}
                      >
                        Push to master
                      </button>
                      <button
                        className="text-button"
                        onClick={resetOverride}
                        disabled={!Object.keys(override).length}
                      >
                        Reset to master text
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null,
        )}
        {!state.profile.sections.some((section) => section.entries.length) && (
          <div className="empty-inline">
            <strong>No entries yet</strong>
            <span>Add an entry in the Form view to make application-specific edits.</span>
          </div>
        )}
      </div>
      <div className="panel-card">
        <h2>How overrides work</h2>
        <p>
          Only the active CV’s preview and exports use these overrides. The master profile stays unchanged
          until you choose “Push to master”. The application tracker can point to the exact CV version you
          sent.
        </p>
      </div>
    </div>
  );
}
