import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { t } from '../i18n';

/**
 * Asks for a short piece of text in the app's own dialog. Used instead of the browser's
 * window.prompt, which the Windows app does not support (it silently returns nothing there).
 */
export interface TextRequest {
  title: string;
  message?: string;
  label: string;
  defaultValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  /** Hides the typed text (passwords). */
  secret?: boolean;
}

interface Pending extends TextRequest {
  resolve: (value: string | null) => void;
}

let current: Pending | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Resolves with the trimmed text, or null when the user cancels or leaves it empty. */
export function askText(request: TextRequest): Promise<string | null> {
  current?.resolve(null);
  return new Promise((resolve) => {
    current = { ...request, resolve };
    notify();
  });
}

function finish(value: string | null) {
  const pending = current;
  current = null;
  notify();
  pending?.resolve(value && value.trim() ? value.trim() : null);
}

/** Mount once at the root of the app. */
export function TextPromptHost() {
  const request = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
  if (!request) return null;
  return <TextPromptDialog key={request.title + request.label} request={request} />;
}

function TextPromptDialog({ request }: { request: Pending }) {
  const [value, setValue] = useState(request.defaultValue ?? '');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div
      className="modal-backdrop question-backdrop no-print"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) finish(null);
      }}
    >
      <form
        className="settings-modal choice-modal text-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="text-prompt-title"
        onSubmit={(event) => {
          event.preventDefault();
          if (value.trim()) finish(value);
          else input.current?.focus();
        }}
      >
        <div className="modal-head">
          <h2 id="text-prompt-title">{request.title}</h2>
          <button type="button" className="icon-button" onClick={() => finish(null)} aria-label={t('Cancel')}>
            x
          </button>
        </div>
        {request.message && <p className="choice-message">{request.message}</p>}
        <label className="form-field">
          <span>{request.label}</span>
          <input
            ref={input}
            className="text-input"
            type={request.secret ? 'password' : 'text'}
            value={value}
            placeholder={request.placeholder}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <div className="choice-footer">
          <button type="button" className="button button-light" onClick={() => finish(null)}>
            {t('Cancel')}
          </button>
          <button type="submit" className="button button-primary" disabled={!value.trim()}>
            {request.confirmLabel ?? t('OK')}
          </button>
        </div>
      </form>
    </div>
  );
}
