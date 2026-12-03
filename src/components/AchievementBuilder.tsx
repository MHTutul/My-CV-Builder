import { t } from '../i18n';
import { useState } from 'react';
import { ACTION_WORDS, achievementBullet, actionTip } from '../lib/achievement';

/** Puts an action word first, replacing one that is already there. */
function withActionWord(current: string, word: string): string {
  const words = current.trim().split(/\s+/).filter(Boolean);
  if (words.length && ACTION_WORDS.some((item) => item.toLowerCase() === words[0].toLowerCase()))
    words.shift();
  return [word, ...words].join(' ') + (words.length ? '' : ' ');
}

/** "Help me write a bullet": turns three plain answers into one CV line. Works offline. */
export function AchievementBuilder({ onAdd }: { onAdd: (bullet: string) => void }) {
  const [open, setOpen] = useState(false);
  const [action, setAction] = useState('');
  const [context, setContext] = useState('');
  const [result, setResult] = useState('');
  const bullet = achievementBullet({ action, context, result });
  const tip = actionTip(action);
  if (!open)
    return (
      <button className="text-button" type="button" onClick={() => setOpen(true)}>
        {t('+ Help me write a bullet')}
      </button>
    );
  return (
    <div className="achievement-builder">
      <label className="form-field">
        <span>{t('What did you do?')}</span>
        <input
          className="text-input"
          value={action}
          onChange={(event) => setAction(event.target.value)}
          placeholder={t('Organised a career workshop')}
        />
      </label>
      <div className="action-words" aria-label={t('Action words')}>
        {ACTION_WORDS.map((word) => (
          <button
            key={word}
            type="button"
            className="chip-button"
            onClick={() => setAction((current) => withActionWord(current, word))}
          >
            {word}
          </button>
        ))}
      </div>
      {tip && <small className="mini-help">{tip}</small>}
      <label className="form-field">
        <span>{t('For whom, where or with what? (optional)')}</span>
        <input
          className="text-input"
          value={context}
          onChange={(event) => setContext(event.target.value)}
          placeholder="for final-year students of the CSE department"
        />
      </label>
      <label className="form-field">
        <span>{t('What was the result? Only what you know is true (optional)')}</span>
        <input
          className="text-input"
          value={result}
          onChange={(event) => setResult(event.target.value)}
          placeholder="attended by 120 students"
        />
      </label>
      {bullet && (
        <p className="achievement-preview">
          <strong>{t('Your bullet:')}</strong> {bullet}
        </p>
      )}
      <div className="tool-button-row">
        <button
          type="button"
          className="button button-small button-primary"
          disabled={!bullet}
          onClick={() => {
            onAdd(bullet);
            setAction('');
            setContext('');
            setResult('');
          }}
        >
          {t('Add to bullets')}
        </button>
        <button type="button" className="button button-small button-light" onClick={() => setOpen(false)}>
          {t('Close')}
        </button>
      </div>
    </div>
  );
}
