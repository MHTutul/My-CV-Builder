import { makeId } from '../../data';
import { downloadJSON, slugify } from '../../utils';
import { clone } from '../../lib/files';
import type { ToolTabProps } from '../toolTypes';

export function VersionsTab({ state, setState, doc, onNotice }: ToolTabProps) {
  const snapshots = state.versions || [];
  const createCheckpoint = () => {
    const snapshot = {
      id: makeId(),
      label: `${doc.name} · ${new Date().toLocaleString()}`,
      createdAt: new Date().toISOString(),
      profile: clone(state.profile),
      document: clone(doc),
    };
    setState((previous) => ({
      ...previous,
      versions: [snapshot, ...(previous.versions || [])].slice(0, 40),
    }));
    onNotice('Version checkpoint saved. You can restore it later from Version history.');
  };
  const restoreCheckpoint = (id: string) => {
    const snapshot = snapshots.find((item) => item.id === id);
    if (!snapshot) return;
    if (
      !window.confirm(
        `Restore “${snapshot.label}”? Your current profile and active CV will be replaced. Save a checkpoint first if needed.`,
      )
    )
      return;
    setState((previous) => ({
      ...previous,
      profile: clone(snapshot.profile),
      documents: previous.documents.map((item) =>
        item.id === previous.activeDocId
          ? { ...clone(snapshot.document), id: item.id, name: item.name }
          : item,
      ),
      activeDocId: previous.activeDocId,
    }));
    onNotice('Version restored. The rest of your CV documents were left unchanged.');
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
            {state.profile.sections.reduce((sum, section) => sum + section.entries.length, 0)} entries across{' '}
            {state.profile.sections.length} sections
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
                  Restore
                </button>
                <button
                  className="text-button"
                  onClick={() => downloadJSON(snapshot, `${slugify(snapshot.label)}-checkpoint.json`)}
                >
                  Export
                </button>
                <button
                  className="text-button"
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
