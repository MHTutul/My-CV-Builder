import { t } from '../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createDemoProfile, PURPOSES } from '../data';
import type { CvDocument, Profile, PurposeId } from '../types';
import { DESIGNS, DESIGN_CATEGORIES, type DesignPreset } from './catalog';
import { DesignedCv } from './DesignedCv';

const THUMB_SCALE = 0.25;

/** Shows a design only once it scrolls into view, so opening the gallery stays fast. */
function LazyThumb({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || shown) return;
    if (!('IntersectionObserver' in window)) {
      setShown(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShown(true);
      },
      { rootMargin: '300px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shown]);
  return (
    <div ref={ref} className="design-thumb">
      {shown && <div className="design-thumb-scale">{children}</div>}
    </div>
  );
}

/**
 * The design library: every design previewed with the person's own details (or example
 * details while their CV is still empty). Choosing one changes only the look of the open CV.
 */
export function DesignGallery({
  profile,
  doc,
  onChoose,
  onClose,
}: {
  profile: Profile;
  doc: CvDocument;
  onChoose: (design: DesignPreset) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<string>('All');
  const [purpose, setPurpose] = useState<PurposeId | 'all'>(
    doc.purposeId === 'custom' ? 'all' : doc.purposeId,
  );
  const [atsOnly, setAtsOnly] = useState(false);
  const empty = !profile.basics.name.trim() && profile.sections.every((section) => !section.entries.length);
  const preview = useMemo(() => (empty ? createDemoProfile() : profile), [empty, profile]);
  const previewDoc = useMemo(() => ({ ...doc, templateId: 'design', pageSize: 'A4' as const }), [doc]);
  const fits = (item: DesignPreset) => purpose === 'all' || item.purposes.includes(purpose);
  // "All" shows the designs made for the chosen purpose. A group shows every design in it, the ones
  // made for the purpose first, so no group looks nearly empty.
  const inView = (item: DesignPreset, group: string) =>
    (group === 'All' ? fits(item) : item.category === group) && (!atsOnly || item.ats === 'high');
  const shown = DESIGNS.filter((item) => inView(item, category)).sort(
    (a, b) => Number(fits(b)) - Number(fits(a)),
  );
  const purposeLabel = PURPOSES.find((item) => item.id === purpose)?.label;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="modal-backdrop no-print"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        className="design-gallery"
        role="dialog"
        aria-modal="true"
        aria-labelledby="design-gallery-title"
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">{t('DESIGN LIBRARY')}</span>
            <h2 id="design-gallery-title">Choose a design ({DESIGNS.length})</h2>
            <p className="mini-help">
              {empty
                ? 'Previews show example details. Your own details appear when you choose a design.'
                : 'Previews show your own details. Choosing a design changes only the look; your details stay as they are.'}
            </p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label={t('Close design library')}>
            x
          </button>
        </div>
        <div className="design-filters">
          <label className="select-field compact-select">
            <span>{t('For')}</span>
            <select value={purpose} onChange={(event) => setPurpose(event.target.value as PurposeId | 'all')}>
              <option value="all">{t('Any purpose')}</option>
              {PURPOSES.filter((item) => item.id !== 'custom').map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <div className="design-chips">
            {['All', ...DESIGN_CATEGORIES].map((item) => (
              <button
                key={item}
                className={`chip-button ${category === item ? 'selected' : ''}`}
                onClick={() => setCategory(item)}
              >
                {item}{' '}
                <span className="chip-count">{DESIGNS.filter((design) => inView(design, item)).length}</span>
              </button>
            ))}
          </div>
          <label className="checkbox-row">
            <input type="checkbox" checked={atsOnly} onChange={(event) => setAtsOnly(event.target.checked)} />{' '}
            Only designs hiring software reads easily
          </label>
        </div>
        {category !== 'All' && purpose !== 'all' && (
          <p className="mini-help design-group-note">
            Showing every design in “{category}”. Those made for{' '}
            {purposeLabel?.toLowerCase() || 'this purpose'} come first.
          </p>
        )}
        <div className="design-grid">
          {shown.map((item) => (
            <button
              key={item.id}
              className={`design-card ${doc.designId === item.id && doc.templateId === 'design' ? 'selected' : ''}`}
              onClick={() => onChoose(item)}
            >
              <LazyThumb>
                <DesignedCv profile={preview} doc={previewDoc} spec={item.spec} />
              </LazyThumb>
              <strong>{item.name}</strong>
              {category !== 'All' && purpose !== 'all' && fits(item) && (
                <em className="design-fit">Suits {purposeLabel?.toLowerCase() || 'this CV'}</em>
              )}
              <span>{item.description}</span>
              <small>
                {item.category} ·{' '}
                {item.ats === 'high'
                  ? 'Reads well in hiring software'
                  : item.ats === 'medium'
                    ? 'Some design'
                    : 'Visual design'}
              </small>
            </button>
          ))}
          {!shown.length && (
            <div className="empty-inline">
              <strong>{t('No designs match')}</strong>
              <span>{t('Choose “Any purpose” or another group.')}</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export { THUMB_SCALE };
