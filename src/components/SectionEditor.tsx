import { t } from '../i18n';
import type { CVEntry, CVSection } from '../types';
import { EntryEditor } from './EntryEditor';
import { PictureListEditor } from './PictureListEditor';
import { TableGridEditor } from './TableGridEditor';

export function SectionEditor({
  section,
  expanded,
  selected,
  onToggle,
  onSelect,
  onUpdate,
  onUpdateEntry,
  onAdd,
  onRemoveEntry,
  onDelete,
  onMove,
}: {
  section: CVSection;
  expanded: boolean;
  selected: boolean;
  onToggle: () => void;
  onSelect: () => void;
  onUpdate: (patch: Partial<CVSection>) => void;
  onUpdateEntry: (entryId: string, patch: Partial<CVEntry>) => void;
  onAdd: () => void;
  onRemoveEntry: (entryId: string) => void;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  return (
    <div className={`section-editor ${expanded ? 'expanded' : ''} ${selected ? 'is-selected' : ''}`}>
      <div className="section-editor-heading">
        <button
          className="section-toggle"
          onClick={() => {
            onToggle();
            onSelect();
          }}
        >
          <span className="section-drag">::</span>
          <span className="section-heading-name">{section.title}</span>
          <span className="section-entry-count">
            {section.type === 'table'
              ? (section.table?.rows.length ?? 0)
              : section.type === 'pictures'
                ? (section.pictures?.length ?? 0)
                : section.entries.length}
          </span>
          <span className={`chevron ${expanded ? 'up' : ''}`}>v</span>
        </button>
        <div className="section-mini-actions">
          <button title={t('Move up')} onClick={() => onMove(-1)}>
            ^
          </button>
          <button title={t('Move down')} onClick={() => onMove(1)}>
            v
          </button>
          <button title={t('Hide section')} onClick={() => onUpdate({ hidden: !section.hidden })}>
            {section.hidden ? 'Show' : 'Hide'}
          </button>
          <button title={t('Delete section')} onClick={onDelete}>
            x
          </button>
        </div>
      </div>
      {expanded && (
        <div className="section-editor-body">
          <div className="section-name-field">
            <label>{t('Heading on your CV')}</label>
            <input
              className="text-input"
              value={section.title}
              onChange={(event) => onUpdate({ title: event.target.value })}
            />
          </div>
          {section.type === 'table' ? (
            <TableGridEditor
              table={section.table ?? { rows: [['']] }}
              onChange={(table) => onUpdate({ table: { ...section.table, ...table } })}
            />
          ) : section.type === 'pictures' ? (
            <PictureListEditor
              pictures={section.pictures ?? []}
              onChange={(pictures) => onUpdate({ pictures })}
            />
          ) : (
            <>
              {section.entries.map((entry, index) => (
                <EntryEditor
                  key={entry.id}
                  entry={entry}
                  index={index}
                  onChange={(patch) => onUpdateEntry(entry.id, patch)}
                  onRemove={() => onRemoveEntry(entry.id)}
                />
              ))}
              {section.entries.length === 0 && (
                <div className="empty-inline compact-empty">
                  {t('This section is empty. Add an entry when you have something relevant to include.')}
                </div>
              )}
              <button className="add-entry-button" onClick={onAdd}>
                + Add {section.title.toLowerCase().replace(/s$/, '')} entry
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
