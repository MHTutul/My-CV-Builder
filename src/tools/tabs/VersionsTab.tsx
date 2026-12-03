import { downloadJSON, slugify } from '../../utils';
import { withCheckpoint } from '../../state';
import { cvFromContent, getPerson } from '../../library/model';
import type { ToolTabProps } from '../toolTypes';

export function VersionsTab({ person, profile, state, setState, doc, onNotice }: ToolTabProps) {
  // Frozen copies of this person's CVs, newest first.
  const snapshots = (state.versions || []).filter(
    (version) => !version.personId || version.personId === person.id,
  );
  const createCheckpoint = () => {
    setState((previous) => withCheckpoint(previous, `${doc.name} · ${new Date().toLocaleString()}`));
    onNotice('Version checkpoint saved. You can open it again later from Version history.');
  };
  /** Opens a frozen copy as a new CV; nothing existing is replaced. */
  const restoreCheckpoint = (id: string) => {
    const snapshot = snapshots.find((item) => item.id === id);
    if (!snapshot) return;
    setState((previous) => {
      const owner = getPerson(previous, snapshot.personId || person.id);
      if (!owner) return previous;
      const result = cvFromContent(
        owner,
        snapshot.profile,
        snapshot.document,
        `${snapshot.document.name} (restored)`,
      );
      return {
        ...previous,
        people: previous.people.map((item) => (item.id === owner.id ? result.person : item)),
        documents: [...previous.documents, result.cv],
        activeDocId: result.cv.id,
      };
    });
    onNotice('The saved version was opened as a new CV, exactly as it was. Your other CVs were not changed.');
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Version history</h2>
            <p>Save a restore point before a large rewrite, bulk edit or template change.</p>
          </div>
          <button className="button button-primary" onClick={createCheckpoint}>
            Save checkpoint
          </button>
        </div>
        <div className="version-current">
          <strong>Current: {doc.name}</strong>
          <span>Updated {new Date(doc.updatedAt).toLocaleString()}</span>
          <small>
            {profile.sections.reduce((sum, section) => sum + section.entries.length, 0)} entries across{' '}
            {profile.sections.length} sections
          </small>
        </div>
        {snapshots.length ? (
          <div className="saved-template-list">
            {snapshots.map((snapshot) => (
              <div className="saved-template-row" key={snapshot.id}>
                <div>
                  <strong>{snapshot.label}</strong>
                  <small>
                    {new Date(snapshot.createdAt).toLocaleString()} ·{' '}
                    {snapshot.profile.basics.name || 'Unnamed profile'}
                  </small>
                </div>
                <button
                  className="button button-small button-light"
                  onClick={() => restoreCheckpoint(snapshot.id)}
                >
                  Open as new CV
                </button>
                <button
                  className="text-button"
                  onClick={() => downloadJSON(snapshot, `${slugify(snapshot.label)}-checkpoint.json`)}
                >
                  Export
                </button>
                <button
                  className="text-button"
                  disabled={snapshot.submitted}
                  title={
                    snapshot.submitted
                      ? 'This is the copy you sent; it is kept with the application.'
                      : undefined
                  }
                  onClick={() =>
                    setState((previous) => ({
                      ...previous,
                      versions: (previous.versions || []).filter((item) => item.id !== snapshot.id),
                    }))
                  }
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-inline">
            <strong>No checkpoints yet</strong>
            <span>
              Save one to start a local restore history. Automatic snapshots are not created for every
              keystroke.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
