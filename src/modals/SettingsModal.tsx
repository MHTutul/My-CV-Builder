import type { Level } from '../appTypes';

export function SettingsModal({
  storageLabel,
  onOpenLibrary,
  onClose,
  level,
  setLevel,
  onExport,
  onOpen,
  onReset,
  onClear,
}: {
  storageLabel: string;
  onOpenLibrary: () => void;
  onClose: () => void;
  level: Level;
  setLevel: (level: Level) => void;
  onExport: () => void;
  onOpen: () => void;
  onReset: () => void;
  onClear: () => void;
}) {
  return (
    <div
      className="modal-backdrop no-print"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="modal-head">
          <div>
            <span className="eyebrow">PREFERENCES</span>
            <h2 id="settings-title">Settings & data</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close settings">
            x
          </button>
        </div>
        <div className="settings-section">
          <h3>How do you want to work?</h3>
          <div className="settings-levels">
            {(['easy', 'standard', 'pro'] as Level[]).map((item) => (
              <button key={item} className={level === item ? 'selected' : ''} onClick={() => setLevel(item)}>
                <strong>{item === 'easy' ? 'Easy' : item === 'standard' ? 'Standard' : 'Pro'}</strong>
                <span>
                  {item === 'easy'
                    ? 'One question at a time'
                    : item === 'standard'
                      ? 'Guided forms and preview'
                      : 'Full editor and designer'}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="settings-section">
          <h3>Where your CVs are saved</h3>
          <p>
            Your people and CVs are saved in {storageLabel} on this computer. Choose a folder, see each
            person’s saved details, or add people under People &amp; data. Download a backup to move
            everything to another device.
          </p>
          <div className="settings-actions">
            <button className="button button-primary" onClick={onOpenLibrary}>
              People &amp; data
            </button>
            <button className="button button-light" onClick={onExport}>
              Download backup
            </button>
            <button className="button button-light" onClick={onOpen}>
              Open backup / CV file
            </button>
          </div>
        </div>
        <div className="settings-section">
          <h3>Start over</h3>
          <p>Clear the open person’s details, or delete everything in the CV library.</p>
          <div className="settings-actions">
            <button className="button button-light" onClick={onReset}>
              Clear this person’s details
            </button>
            <button className="button button-danger" onClick={onClear}>
              Delete everything
            </button>
          </div>
        </div>
        <div className="modal-foot">
          <span>CV Studio does not upload your CV.</span>
          <button className="button button-light" onClick={onClose}>
            Done
          </button>
        </div>
      </section>
    </div>
  );
}
