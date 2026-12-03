import { useEffect, useMemo, useState } from 'react';
import { createSection, emptyEntry } from '../data';
import { getPurpose } from '../utils';
import { Field } from '../components/Field';
import { SectionAdder } from '../components/SectionAdder';
import { SectionEditor } from '../components/SectionEditor';
import type { StorageInfo } from '../hooks/useWorkspace';
import {
  createCv,
  createPerson,
  getPerson,
  itemsOnlyIn,
  listCvs,
  listPeople,
  personLabel,
  removeCvFromPerson,
  shareWithAllCvs,
} from '../library/model';
import type { AppState, CVEntry, CVSection, Person, SectionType } from '../types';

interface StorageActions {
  chooseFolder: () => Promise<string | null>;
  moveToBrowser: () => Promise<void>;
  reload: () => Promise<void>;
  removeUnusedImages: () => Promise<number>;
}

/**
 * The library: every person, their shared details (stored once, used by all their CVs), their
 * CVs, and where the data is kept on this computer.
 */
export function PeoplePage({
  state,
  setState,
  activePersonId,
  storage,
  storageActions,
  loadPerson,
  onOpenCv,
  onNotice,
}: {
  state: AppState;
  setState: (updater: (previous: AppState) => AppState) => void;
  activePersonId: string;
  storage: StorageInfo;
  storageActions: StorageActions;
  loadPerson: (personId: string) => Promise<boolean>;
  onOpenCv: (cvId: string) => void;
  onNotice: (message: string) => void;
}) {
  const people = listPeople(state);
  const [selectedId, setSelectedId] = useState(activePersonId);
  const [expanded, setExpanded] = useState('');
  const [busy, setBusy] = useState('');
  const selected = getPerson(state, selectedId);
  const cvs = listCvs(state, selectedId);

  // Selecting someone not opened yet reads their files.
  useEffect(() => {
    if (!selected && people.some((item) => item.id === selectedId)) void loadPerson(selectedId);
  }, [selected, selectedId, people, loadPerson]);
  useEffect(() => {
    if (!people.some((item) => item.id === selectedId) && people[0]) setSelectedId(people[0].id);
  }, [people, selectedId]);

  const cvName = (id: string) => listCvs(state).find((cv) => cv.id === id)?.name || 'a deleted CV';
  const loadedCvs = useMemo(
    () => state.documents.filter((doc) => doc.personId === selectedId),
    [state.documents, selectedId],
  );

  const editPerson = (update: (person: Person) => Person) =>
    setState((previous) => ({
      ...previous,
      people: previous.people.map((item) =>
        item.id === selectedId ? { ...update(item), updatedAt: new Date().toISOString() } : item,
      ),
    }));
  const editSections = (update: (sections: CVSection[]) => CVSection[]) =>
    editPerson((person) => ({ ...person, sections: update(person.sections) }));
  const editSection = (sectionId: string, patch: Partial<CVSection>) =>
    editSections((sections) =>
      sections.map((item) => (item.id === sectionId ? { ...item, ...patch } : item)),
    );
  const editEntry = (sectionId: string, entryId: string, patch: Partial<CVEntry>) =>
    editSections((sections) =>
      sections.map((item) =>
        item.id === sectionId
          ? {
              ...item,
              entries: item.entries.map((entry) => (entry.id === entryId ? { ...entry, ...patch } : entry)),
            }
          : item,
      ),
    );

  const addPerson = () => {
    const person = createPerson();
    const cv = createCv(person.id, 'My CV');
    setState((previous) => ({
      ...previous,
      people: [...previous.people, person],
      documents: [...previous.documents, cv],
    }));
    setSelectedId(person.id);
    onNotice('New person added with an empty CV. Fill in their details below.');
  };

  const newCv = () => {
    const cv = createCv(selectedId, 'Untitled CV');
    setState((previous) => ({ ...previous, documents: [...previous.documents, cv], activeDocId: cv.id }));
    onOpenCv(cv.id);
  };

  const deleteCv = (cvId: string) => {
    if (!selected) return;
    const only = itemsOnlyIn(selected, cvId);
    if (
      !window.confirm(
        `Delete the CV “${cvName(cvId)}”?${only ? ` ${only} item${only === 1 ? '' : 's'} added for this CV only will be deleted too.` : ''} ${personLabel({ name: selected.basics.name })}’s shared details are kept.`,
      )
    )
      return;
    setState((previous) => ({
      ...previous,
      people: previous.people.map((item) =>
        item.id === selected.id ? removeCvFromPerson(item, cvId) : item,
      ),
      documents: previous.documents.filter((doc) => doc.id !== cvId),
      catalog: { ...previous.catalog, cvs: previous.catalog.cvs.filter((cv) => cv.id !== cvId) },
      applications: previous.applications.map((application) =>
        application.cvId === cvId ? { ...application, cvId: undefined } : application,
      ),
      activeDocId: previous.activeDocId === cvId ? '' : previous.activeDocId,
    }));
    onNotice('CV deleted.');
  };

  const deletePerson = () => {
    if (!selected) return;
    const name = personLabel({ name: selected.basics.name });
    if (
      !window.confirm(
        `Delete ${name} and all ${cvs.length} of their CV${cvs.length === 1 ? '' : 's'}, details and saved versions? This cannot be undone after you leave the page. Save a backup first if unsure.`,
      )
    )
      return;
    const cvIds = new Set(cvs.map((cv) => cv.id));
    setState((previous) => ({
      ...previous,
      people: previous.people.filter((item) => item.id !== selected.id),
      documents: previous.documents.filter((doc) => doc.personId !== selected.id),
      versions: (previous.versions ?? []).filter((version) => version.personId !== selected.id),
      catalog: {
        people: previous.catalog.people.filter((item) => item.id !== selected.id),
        cvs: previous.catalog.cvs.filter((cv) => cv.personId !== selected.id),
      },
      applications: previous.applications.map((application) =>
        application.cvId && cvIds.has(application.cvId) ? { ...application, cvId: undefined } : application,
      ),
      activeDocId: cvIds.has(previous.activeDocId) ? '' : previous.activeDocId,
    }));
    onNotice(`${name} was deleted.`);
  };

  const storageAction = async (label: string, run: () => Promise<string | void>) => {
    setBusy(label);
    try {
      const message = await run();
      if (message) onNotice(message);
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'That did not work. Please try again.');
    } finally {
      setBusy('');
    }
  };

  /** Where an item is used, in plain words. */
  const usage = (item: { id: string; onlyInCvIds?: string[] }, kind: 'section' | 'entry') => {
    if (item.onlyInCvIds?.length) return `Only in ${item.onlyInCvIds.map(cvName).join(', ')}`;
    const leftOut = loadedCvs.filter((doc) =>
      (kind === 'section' ? doc.excludedSectionIds : doc.excludedEntryIds)?.includes(item.id),
    );
    return leftOut.length ? `In all CVs except ${leftOut.map((doc) => doc.name).join(', ')}` : '';
  };

  return (
    <div className="workspace-page people-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR CV LIBRARY</div>
          <h1>People &amp; data</h1>
          <p>
            Each person’s details are saved once and shared by all of their CVs. Edit them here; to change one
            CV only, use the CV editor.
          </p>
        </div>
        <button className="button button-primary" onClick={addPerson}>
          + Add person
        </button>
      </div>

      <div className="panel-card storage-card">
        <div className="panel-title-row">
          <div>
            <h2>Where your data is saved</h2>
            <p>
              {storage.kind === 'folder' ? (
                <>
                  In the folder <strong>{storage.label}</strong> on this computer: one file per person, one
                  per CV, and each image once. You can back up, copy or open these files yourself.
                </>
              ) : (
                <>
                  In this browser on this computer. Nothing is uploaded.
                  {storage.canUseFolders
                    ? ' To keep the files in a folder you can see and back up, choose a folder.'
                    : ' Saving to a folder needs Chrome or Edge on a computer; use backups to move your data.'}
                </>
              )}
            </p>
          </div>
          <span className="offline-badge">{storage.kind === 'folder' ? 'Folder' : 'Browser'}</span>
        </div>
        <div className="tool-button-row">
          {storage.canUseFolders && (
            <button
              className="button button-primary"
              disabled={Boolean(busy)}
              onClick={() =>
                void storageAction('folder', async () => {
                  const name = await storageActions.chooseFolder();
                  return name ? `Your CV library is now saved in the folder “${name}”.` : undefined;
                })
              }
            >
              {busy === 'folder'
                ? 'Copying…'
                : storage.kind === 'folder'
                  ? 'Use another folder'
                  : 'Save in a folder'}
            </button>
          )}
          {storage.kind === 'folder' && (
            <>
              <button
                className="button button-light"
                disabled={Boolean(busy)}
                onClick={() =>
                  void storageAction('reload', async () => {
                    await storageActions.reload();
                    return 'Reloaded from the folder, including any changes made to the files outside the app.';
                  })
                }
              >
                Reload from folder
              </button>
              <button
                className="button button-light"
                disabled={Boolean(busy)}
                onClick={() =>
                  void storageAction('browser', async () => {
                    if (
                      !window.confirm(
                        'Copy the library back into this browser and stop using the folder? The folder is left as it is.',
                      )
                    )
                      return;
                    await storageActions.moveToBrowser();
                    return 'Your CV library is now saved in this browser.';
                  })
                }
              >
                Keep in this browser instead
              </button>
            </>
          )}
          <button
            className="button button-light"
            disabled={Boolean(busy)}
            onClick={() =>
              void storageAction('images', async () => {
                const removed = await storageActions.removeUnusedImages();
                return removed
                  ? `Removed ${removed} image file${removed === 1 ? '' : 's'} nothing used.`
                  : 'No unused images found.';
              })
            }
          >
            Remove unused images
          </button>
        </div>
        {storage.problems.length > 0 && (
          <div className="tool-warning">
            {storage.problems.map((problem) => (
              <p key={problem}>{problem}</p>
            ))}
          </div>
        )}
      </div>

      <div className="people-layout">
        <aside className="panel-card people-list" aria-label="People">
          {people.map((meta) => {
            const count = listCvs(state, meta.id).length;
            return (
              <button
                key={meta.id}
                className={`person-row ${meta.id === selectedId ? 'selected' : ''}`}
                onClick={() => setSelectedId(meta.id)}
              >
                <span className="person-avatar">{personLabel(meta).slice(0, 1).toUpperCase()}</span>
                <span>
                  <strong>{personLabel(meta)}</strong>
                  <small>
                    {count} CV{count === 1 ? '' : 's'}
                    {meta.id === activePersonId ? ' · open now' : ''}
                  </small>
                </span>
              </button>
            );
          })}
        </aside>

        {!selected ? (
          <div className="panel-card">
            <p>Opening this person’s files…</p>
          </div>
        ) : (
          <div className="person-detail">
            <div className="panel-card">
              <div className="panel-title-row">
                <div>
                  <h2>{personLabel({ name: selected.basics.name })}’s CVs</h2>
                  <p>Each CV starts from the details below and keeps its own changes.</p>
                </div>
                <div className="tool-button-row">
                  <button className="button button-primary" onClick={newCv}>
                    + New CV
                  </button>
                  <button
                    className="button button-danger"
                    onClick={deletePerson}
                    disabled={people.length <= 1}
                  >
                    Delete person
                  </button>
                </div>
              </div>
              <div className="saved-template-list">
                {cvs.map((cv) => (
                  <div className="saved-template-row" key={cv.id}>
                    <div>
                      <strong>{cv.name}</strong>
                      <small>
                        {getPurpose(cv.purposeId).label} · edited{' '}
                        {cv.updatedAt ? new Date(cv.updatedAt).toLocaleDateString() : '—'}
                        {cv.id === state.activeDocId ? ' · open now' : ''}
                      </small>
                    </div>
                    <button className="button button-small button-light" onClick={() => onOpenCv(cv.id)}>
                      Open
                    </button>
                    <button
                      className="text-button"
                      onClick={() => deleteCv(cv.id)}
                      disabled={cvs.length <= 1 && people.length <= 1}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel-card">
              <h2>Shared details</h2>
              <p className="mini-help">Used by every CV of this person, unless a CV has its own wording.</p>
              <div className="field-grid">
                {(
                  [
                    ['name', 'Full name'],
                    ['headline', 'Professional headline'],
                    ['email', 'Email address'],
                    ['phone', 'Phone number'],
                    ['location', 'City / location'],
                    ['linkedin', 'LinkedIn'],
                    ['website', 'Portfolio / website'],
                  ] as const
                ).map(([key, label]) => (
                  <Field
                    key={key}
                    label={label}
                    value={selected.basics[key]}
                    type={key === 'email' ? 'email' : 'text'}
                    onChange={(value) =>
                      editPerson((person) => ({ ...person, basics: { ...person.basics, [key]: value } }))
                    }
                  />
                ))}
              </div>
              <label className="form-field top-gap">
                <span>Professional summary</span>
                <textarea
                  className="text-area"
                  rows={3}
                  value={selected.summary}
                  onChange={(event) => editPerson((person) => ({ ...person, summary: event.target.value }))}
                />
              </label>
            </div>

            <div className="panel-card sections-card">
              <h2>Education, experience and other sections</h2>
              <div className="section-list">
                {selected.sections
                  .filter(
                    (section) =>
                      section.entries.length ||
                      section.id === expanded ||
                      section.table ||
                      section.pictures?.length,
                  )
                  .map((section, index, shown) => (
                    <div key={section.id}>
                      <SectionEditor
                        section={section}
                        expanded={expanded === section.id}
                        selected={expanded === section.id}
                        onToggle={() => setExpanded(expanded === section.id ? '' : section.id)}
                        onSelect={() => undefined}
                        onUpdate={(patch) => editSection(section.id, patch)}
                        onUpdateEntry={(entryId, patch) => editEntry(section.id, entryId, patch)}
                        onAdd={() =>
                          editSections((sections) =>
                            sections.map((item) =>
                              item.id === section.id
                                ? { ...item, entries: [...item.entries, emptyEntry()] }
                                : item,
                            ),
                          )
                        }
                        onRemoveEntry={(entryId) => {
                          if (!window.confirm('Delete this item from every CV of this person?')) return;
                          editSections((sections) =>
                            sections.map((item) =>
                              item.id === section.id
                                ? { ...item, entries: item.entries.filter((entry) => entry.id !== entryId) }
                                : item,
                            ),
                          );
                        }}
                        onDelete={() => {
                          if (
                            !window.confirm(
                              `Delete the section “${section.title}” from every CV of this person?`,
                            )
                          )
                            return;
                          editSections((sections) => sections.filter((item) => item.id !== section.id));
                        }}
                        onMove={(direction) =>
                          editSections((sections) => {
                            const target = shown[index + direction];
                            if (!target) return sections;
                            const next = [...sections];
                            const from = next.findIndex((item) => item.id === section.id);
                            const to = next.findIndex((item) => item.id === target.id);
                            [next[from], next[to]] = [next[to], next[from]];
                            return next;
                          })
                        }
                      />
                      <UsageNotes
                        items={[
                          {
                            id: section.id,
                            label: section.title,
                            note: usage(section, 'section'),
                            onlyIn: section.onlyInCvIds,
                          },
                          ...section.entries.map((entry) => ({
                            id: entry.id,
                            label: entry.title || entry.org || 'Untitled item',
                            note: usage(entry, 'entry'),
                            onlyIn: entry.onlyInCvIds,
                          })),
                        ]}
                        onShare={(id) => editPerson((person) => shareWithAllCvs(person, id))}
                      />
                    </div>
                  ))}
              </div>
              {!selected.sections.some(
                (section) => section.entries.length || section.table || section.pictures?.length,
              ) && (
                <div className="empty-inline">
                  <strong>Nothing added yet</strong>
                  <span>
                    Add education, experience, skills and more. Every CV of this person can use them.
                  </span>
                </div>
              )}
              <div className="section-actions">
                <SectionAdder
                  existing={selected.sections.map((section) => section.type)}
                  onAdd={(type: SectionType, title?: string) => {
                    const existing = selected.sections.find((section) => section.type === type);
                    if (existing && type !== 'table' && type !== 'pictures') setExpanded(existing.id);
                    else {
                      const section = createSection(type, title);
                      editSections((sections) => [...sections, section]);
                      setExpanded(section.id);
                    }
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Lines such as "Only in Bank job CV · Use in all CVs" under a section. */
function UsageNotes({
  items,
  onShare,
}: {
  items: { id: string; label: string; note: string; onlyIn?: string[] }[];
  onShare: (id: string) => void;
}) {
  const notable = items.filter((item) => item.note);
  if (!notable.length) return null;
  return (
    <ul className="usage-notes">
      {notable.map((item) => (
        <li key={item.id}>
          <strong>{item.label}</strong>: {item.note}
          {item.onlyIn?.length ? (
            <button className="text-button" onClick={() => onShare(item.id)}>
              Use in all CVs
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
