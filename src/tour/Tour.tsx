import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { t } from '../i18n';
import type { TourStep } from './tours';

interface Placed {
  step: TourStep;
  rect: DOMRect | null;
}

/**
 * A short guided tour: dims the page, highlights one part at a time and explains it.
 * Steps whose part is not on the screen are skipped. Escape skips the tour; arrow keys move.
 */
export function Tour({
  steps,
  onClose,
  onTurnOff,
}: {
  steps: TourStep[];
  onClose: () => void;
  onTurnOff: () => void;
}) {
  const available = steps.filter((step) => !step.target || document.querySelector(step.target));
  const [index, setIndex] = useState(0);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const step = available[Math.min(index, available.length - 1)];

  const measure = useCallback(() => {
    if (!step) return;
    const node = step.target ? document.querySelector<HTMLElement>(step.target) : null;
    setPlaced({ step, rect: node ? node.getBoundingClientRect() : null });
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    const node = step.target ? document.querySelector<HTMLElement>(step.target) : null;
    node?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    // Measure after the smooth scroll settles, and keep following the part.
    measure();
    const timer = window.setTimeout(measure, 380);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step, measure]);

  const next = useCallback(() => {
    if (index >= available.length - 1) onClose();
    else setIndex(index + 1);
  }, [index, available.length, onClose]);
  const back = useCallback(() => setIndex((value) => Math.max(0, value - 1)), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        event.preventDefault();
        next();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        back();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [next, back, onClose]);

  useEffect(() => {
    if (!available.length) onClose();
  }, [available.length, onClose]);

  if (!step || !placed) return null;
  const rect = placed.rect;
  const pad = 8;
  const bubbleWidth = Math.min(360, window.innerWidth - 24);
  let bubbleStyle: React.CSSProperties;
  if (!rect)
    bubbleStyle = { left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: bubbleWidth };
  else {
    const below = rect.bottom + pad + 12;
    const roomBelow = window.innerHeight - below;
    const left = Math.min(
      Math.max(12, rect.left + rect.width / 2 - bubbleWidth / 2),
      window.innerWidth - bubbleWidth - 12,
    );
    bubbleStyle =
      roomBelow > 210
        ? { left, top: below, width: bubbleWidth }
        : rect.top - pad - 12 > 210
          ? { left, bottom: window.innerHeight - rect.top + pad + 12, width: bubbleWidth }
          : { left: Math.max(12, window.innerWidth - bubbleWidth - 24), top: 80, width: bubbleWidth };
  }
  const last = index >= available.length - 1;
  return (
    <div className="tour-layer no-print" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Clicks outside the highlighted part are ignored while the tour is open. */}
      <div className="tour-blocker" />
      {rect ? (
        <div
          className="tour-spotlight"
          style={{
            left: rect.left - pad,
            top: rect.top - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
          }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <div className="tour-bubble" style={bubbleStyle}>
        <span className="tour-count">
          {index + 1} / {available.length}
        </span>
        <h3 id="tour-title">{t(step.title)}</h3>
        <p>{t(step.body)}</p>
        <div className="tour-actions">
          <button type="button" className="text-button" onClick={onTurnOff}>
            {t("Don't show tips")}
          </button>
          <span className="tour-spacer" />
          {index > 0 && (
            <button type="button" className="button button-small button-light" onClick={back}>
              {t('Back')}
            </button>
          )}
          {!last && (
            <button type="button" className="button button-small button-light" onClick={onClose}>
              {t('Skip')}
            </button>
          )}
          <button type="button" className="button button-small button-primary" onClick={next} autoFocus>
            {last ? t('Got it') : t('Next')}
          </button>
        </div>
      </div>
    </div>
  );
}
