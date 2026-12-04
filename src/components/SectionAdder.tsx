import { t } from '../i18n';
import { useState } from 'react';
import { CONTENT_SECTION_TYPES, SECTION_DEFS } from '../data';
import type { SectionType } from '../types';

/**
 * "+ Add section": every kind of section, plus a section with the user's own heading.
 * Kinds the person already has are listed too; choosing one shows it again (a blank CV
 * starts with every common section, empty and folded away).
 */
export function SectionAdder({
  onAdd,
  existing,
}: {
  onAdd: (type: SectionType, title?: string) => void;
  existing: SectionType[];
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [naming, setNaming] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const close = () => {
    setOpen(false);
    setQuery('');
    setNaming(false);
    setCustomTitle('');
  };
  const needle = query.trim().toLowerCase();
  const options = SECTION_DEFS.filter(
    (section) =>
      !needle ||
      t(section.title).toLowerCase().includes(needle) ||
      section.title.toLowerCase().includes(needle),
  );
  const addCustom = () => {
    const title = customTitle.trim();
    if (!title) return;
    onAdd('custom', title);
    close();
  };
  return (
    <div className="section-adder">
      <button
        className="button button-primary"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
      >
        {t('+ Add section')}
      </button>
      {open && (
        <div className="section-picker" role="dialog" aria-label={t('Add a section')}>
          <div className="picker-heading">
            <strong>{naming ? t('Your own section') : t('Add a section')}</strong>
            <button onClick={close} aria-label={t('Close')}>
              x
            </button>
          </div>
          {naming ? (
            <form
              className="custom-section-form"
              onSubmit={(event) => {
                event.preventDefault();
                addCustom();
              }}
            >
              <p className="mini-help">
                {t(
                  'For anything the list does not have, such as Publications, Workshops or Achievements. Type the heading you want on the CV; you add the items in it next.',
                )}
              </p>
              <label className="form-field">
                <span>{t('Section heading')}</span>
                <input
                  className="text-input"
                  value={customTitle}
                  onChange={(event) => setCustomTitle(event.target.value)}
                  placeholder={t('e.g. Publications')}
                  autoFocus
                />
              </label>
              <div className="custom-section-actions">
                <button
                  type="button"
                  className="button button-small button-light"
                  onClick={() => setNaming(false)}
                >
                  {t('Back')}
                </button>
                <button
                  type="submit"
                  className="button button-small button-primary"
                  disabled={!customTitle.trim()}
                >
                  {t('Add this section')}
                </button>
              </div>
            </form>
          ) : (
            <>
              <input
                className="text-input"
                placeholder={t('Find a section...')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoFocus
              />
              {options.map((section) => {
                const repeatable = CONTENT_SECTION_TYPES.includes(section.type);
                const has = !repeatable && existing.includes(section.type);
                return (
                  <button
                    key={section.type}
                    onClick={() => {
                      onAdd(section.type);
                      close();
                    }}
                    title={has ? t('Already in this CV: shows it so you can fill it in') : undefined}
                  >
                    {t(section.title)}
                    <span>{has ? t('Show') : '+'}</span>
                  </button>
                );
              })}
              {!options.length && (
                <p className="mini-help">{t('No section with that name. Make your own below.')}</p>
              )}
              <button
                className="custom-section-option"
                onClick={() => {
                  setCustomTitle(query.trim());
                  setNaming(true);
                }}
              >
                {t('Create custom section')} <span>+</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
