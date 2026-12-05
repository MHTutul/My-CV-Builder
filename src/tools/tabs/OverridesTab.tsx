import { RichTextField } from '../../components/RichText';
import type { CVEntry } from '../../types';
import type { ToolTabProps } from '../toolTypes';

export function OverridesTab({ person, setState, doc, updateDoc, onNotice }: ToolTabProps) {
  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Edits for this CV only</h2>
            <p>
              Change wording for one application without changing {person.basics.name || 'this person'}’s
              shared details. Use “Use in all CVs” only when you want that text in every CV.
            </p>
          </div>
          <span className="offline-badge">Per-document</span>
        </div>
        {person.sections.map((section) =>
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
                  const stamp = new Date().toISOString();
                  setState((previous) => ({
                    ...previous,
                    people: previous.people.map((item) =>
                      item.id === person.id
                        ? {
                            ...item,
                            updatedAt: stamp,
                            sections: item.sections.map((profileSection) => ({
                              ...profileSection,
                              entries: profileSection.entries.map((sharedEntry) =>
                                sharedEntry.id === entry.id ? { ...sharedEntry, ...override } : sharedEntry,
                              ),
                            })),
                          }
                        : item,
                    ),
                    documents: previous.documents.map((item) => {
                      if (item.id !== doc.id) return item;
                      const next = { ...(item.entryOverrides || {}) };
                      delete next[entry.id];
                      return { ...item, entryOverrides: next, updatedAt: stamp };
                    }),
                  }));
                  onNotice(
                    'This wording is now in the shared details, so every CV of this person uses it unless a CV has its own wording.',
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
                    <div className="form-field">
                      <span>Description</span>
                      <RichTextField
                        label="Description"
                        rows={2}
                        value={current.description}
                        onChange={(value) => updateOverride({ description: value })}
                      />
                    </div>
                    <div className="form-field">
                      <span>Bullets (one per line)</span>
                      <RichTextField
                        label="Bullets (one per line)"
                        rows={3}
                        value={current.bullets.join('\n')}
                        onChange={(value) => updateOverride({ bullets: value.split('\n') })}
                      />
                    </div>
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
                        Use in all CVs
                      </button>
                      <button
                        className="text-button"
                        onClick={resetOverride}
                        disabled={!Object.keys(override).length}
                      >
                        Use shared text
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null,
        )}
        {!person.sections.some((section) => section.entries.length) && (
          <div className="empty-inline">
            <strong>No entries yet</strong>
            <span>Add an entry in the Form view to make application-specific edits.</span>
          </div>
        )}
      </div>
      <div className="panel-card">
        <h2>How overrides work</h2>
        <p>
          Only the active CV’s preview and exports use these changes. The shared details stay unchanged until
          you choose “Use in all CVs”. The application tracker can point to the exact CV version you sent.
        </p>
      </div>
    </div>
  );
}
