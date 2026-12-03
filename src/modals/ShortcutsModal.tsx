import { t } from '../i18n';
export function ShortcutsModal({ onClose }: { onClose: () => void }) {
  const shortcuts = [
    ['Ctrl / ⌘ + K', 'Open command search'],
    ['Ctrl / ⌘ + Z', 'Undo last workspace change'],
    ['Ctrl / ⌘ + Y', 'Redo last workspace change'],
    ['?', 'Open this shortcuts guide'],
    ['Enter', 'Run the selected command in command search'],
    ['Esc', 'Close command search or dialog'],
  ];
  return (
    <div
      className="modal-backdrop no-print"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="settings-modal shortcuts-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">{t('KEYBOARD GUIDE')}</span>
            <h2 id="shortcuts-title">{t('Shortcuts')}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label={t('Close shortcuts')}>
            x
          </button>
        </div>
        <div className="shortcut-list">
          {shortcuts.map(([key, label]) => (
            <div key={key}>
              <kbd>{key}</kbd>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <p className="tool-warning">
          Undo and redo retain a small in-memory workspace history for this browser session. Save a version
          checkpoint for a durable restore point.
        </p>
        <div className="modal-foot">
          <span>{t('Tip: open command search to find tools quickly.')}</span>
          <button className="button button-light" onClick={onClose}>
            {t('Done')}
          </button>
        </div>
      </section>
    </div>
  );
}
