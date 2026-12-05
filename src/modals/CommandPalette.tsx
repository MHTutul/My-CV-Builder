import { t } from '../i18n';
import { useState } from 'react';

export type CommandAction = { label: string; hint: string; run: () => void };

export function CommandPalette({
  onClose,
  onAction,
  actions,
}: {
  onClose: () => void;
  onAction: (action: () => void) => void;
  actions: CommandAction[];
}) {
  const [query, setQuery] = useState('');
  const filtered = actions.filter((action) =>
    `${action.label} ${action.hint}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <div
      className="modal-backdrop command-backdrop no-print"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="command-palette" role="dialog" aria-modal="true" aria-label={t('Command search')}>
        <div className="command-search-box">
          <span>⌘</span>
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Search tools and actions…')}
            onKeyDown={(event) => {
              if (event.key === 'Escape') onClose();
              if (event.key === 'Enter' && filtered[0]) onAction(filtered[0].run);
            }}
          />
          <kbd>ESC</kbd>
        </div>
        <div className="command-results">
          {filtered.map((action, index) => (
            <button key={action.label} onClick={() => onAction(action.run)}>
              <span className="command-result-symbol">{index + 1}</span>
              <span>
                <strong>{action.label}</strong>
                <small>{action.hint}</small>
              </span>
              <span className="command-result-arrow">↵</span>
            </button>
          ))}
          {!filtered.length && (
            <div className="empty-inline">
              <strong>{t('No matching action')}</strong>
              <span>Try “designer”, “export” or “applications”.</span>
            </div>
          )}
        </div>
        <div className="command-foot">
          <span>{t('Navigate with search · Enter to run · Esc to close')}</span>
          <span>CV Builder</span>
        </div>
      </section>
    </div>
  );
}
