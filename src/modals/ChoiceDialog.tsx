import { useEffect, useRef } from 'react';

export interface Choice {
  label: string;
  description?: string;
  value: string;
  primary?: boolean;
}

export interface ChoiceRequest {
  title: string;
  message: string;
  choices: Choice[];
  resolve: (value: string | null) => void;
}

/** A question with a few clear answers (for example "Who is this CV for?"). Escape cancels. */
export function ChoiceDialog({ request, onDone }: { request: ChoiceRequest; onDone: () => void }) {
  const first = useRef<HTMLButtonElement>(null);
  const finish = (value: string | null) => {
    request.resolve(value);
    onDone();
  };
  useEffect(() => {
    first.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // The request is fixed while the dialog is open, so this runs once.
  }, []);
  return (
    <div
      className="modal-backdrop question-backdrop no-print"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) finish(null);
      }}
    >
      <section
        className="settings-modal choice-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="choice-title"
      >
        <div className="modal-head">
          <div>
            <h2 id="choice-title">{request.title}</h2>
          </div>
          <button className="icon-button" onClick={() => finish(null)} aria-label="Cancel">
            x
          </button>
        </div>
        <p className="choice-message">{request.message}</p>
        <div className="choice-list">
          {request.choices.map((choice, index) => (
            <button
              key={choice.value}
              ref={index === 0 ? first : undefined}
              className={`choice-option ${choice.primary ? 'primary' : ''}`}
              onClick={() => finish(choice.value)}
            >
              <strong>{choice.label}</strong>
              {choice.description && <span>{choice.description}</span>}
            </button>
          ))}
        </div>
        <div className="choice-footer">
          <button className="button button-light" onClick={() => finish(null)}>
            Cancel
          </button>
        </div>
      </section>
    </div>
  );
}
