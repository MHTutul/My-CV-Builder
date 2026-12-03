import { t } from '../i18n';
import { useState } from 'react';
import { CONTENT_SECTION_TYPES, SECTION_DEFS } from '../data';
import type { SectionType } from '../types';

export function SectionAdder({
  onAdd,
  existing,
}: {
  onAdd: (type: SectionType, title?: string) => void;
  existing: SectionType[];
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const options = SECTION_DEFS.filter(
    (section) =>
      (!existing.includes(section.type) || CONTENT_SECTION_TYPES.includes(section.type)) &&
      section.title.toLowerCase().includes(query.toLowerCase()),
  )
    // Table and Pictures are always available, so list them first where they cannot be cut off.
    .sort(
      (a, b) =>
        Number(CONTENT_SECTION_TYPES.includes(b.type)) - Number(CONTENT_SECTION_TYPES.includes(a.type)),
    );
  return (
    <div className="section-adder">
      <button className="button button-primary" onClick={() => setOpen(!open)}>
        {t('+ Add section')}
      </button>
      {open && (
        <div className="section-picker">
          <div className="picker-heading">
            <strong>{t('Add a section')}</strong>
            <button onClick={() => setOpen(false)} aria-label={t('Close')}>
              x
            </button>
          </div>
          <input
            className="text-input"
            placeholder={t('Find a section...')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoFocus
          />
          {options.slice(0, 12).map((section) => (
            <button
              key={section.type}
              onClick={() => {
                onAdd(section.type);
                setOpen(false);
                setQuery('');
              }}
            >
              {section.title}
              <span>+</span>
            </button>
          ))}
          <button
            className="custom-section-option"
            onClick={() => {
              const title = window.prompt('Name your custom section', 'Additional information');
              if (title?.trim()) onAdd('custom', title.trim());
              setOpen(false);
            }}
          >
            Create custom section <span>+</span>
          </button>
        </div>
      )}
    </div>
  );
}
