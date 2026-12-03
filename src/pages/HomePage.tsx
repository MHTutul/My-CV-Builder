import type { AppState } from '../types';
import Icon from '../Icon';
import type { IconName } from '../Icon';
import { getActiveDocument, getPurpose } from '../utils';
import { listCvs, listPeople, personLabel } from '../library/model';
import type { Page, Mode, Level } from '../appTypes';

export function HomePage({
  state,
  completeness,
  level,
  setLevel,
  onStart,
  onSelectDoc,
  onNew,
  onOpen,
  onPage,
  onShowExample,
  translated,
}: {
  state: AppState;
  completeness: { score: number; missing: string[] };
  level: Level;
  setLevel: (level: Level) => void;
  onStart: (mode: Mode) => void;
  onSelectDoc: (id: string) => void;
  onNew: () => void;
  onOpen: () => void;
  onPage: (page: Page) => void;
  onShowExample: () => void;
  translated: (label: string) => string;
}) {
  const activeDoc = getActiveDocument(state);
  const people = listPeople(state);
  const recent = listCvs(state).slice(0, 5);
  const startCards: {
    mode: Mode;
    title: string;
    description: string;
    icon: IconName;
    tint: string;
    cta: string;
  }[] = [
    {
      mode: 'quick',
      title: 'Quick CV',
      description: 'Answer a few questions or fill in your details. Get a polished CV fast.',
      icon: 'bolt',
      tint: 'violet',
      cta: 'Start with my details',
    },
    {
      mode: 'restyle',
      title: 'Restyle my CV',
      description: 'Keep your content. Try colours, fonts, spacing and ready-made layouts.',
      icon: 'palette',
      tint: 'blue',
      cta: 'Make it mine',
    },
    {
      mode: 'blank',
      title: 'Blank canvas',
      description: 'Build a custom layout from text, fields, shapes and section blocks.',
      icon: 'canvas',
      tint: 'orange',
      cta: 'Design from scratch',
    },
    {
      mode: 'use-look',
      title: 'Use this look',
      description: 'Import a CV or template file to bring its text into your own profile.',
      icon: 'upload',
      tint: 'green',
      cta: 'Choose a file',
    },
    {
      mode: 'continue',
      title: 'Continue / open',
      description: 'Open a saved CV, project backup or JSON Resume and pick up where you left off.',
      icon: 'folder',
      tint: 'pink',
      cta: 'Open workspace',
    },
  ];
  const setAndStart = (mode: Mode) => {
    onStart(mode);
  };
  return (
    <div className="workspace-page home-page">
      <section className="welcome-banner">
        <div className="welcome-copy">
          <div className="eyebrow light-eyebrow">YOUR NEXT CHAPTER STARTS HERE</div>
          <h1>
            Make a CV that
            <br />
            <em>opens doors.</em>
          </h1>
          <p>Build it once. Tailor it for every job, scholarship or opportunity.</p>
          <div className="welcome-actions">
            <button
              className="button button-white"
              onClick={() => {
                // First-time users get the guided, step-by-step builder.
                setLevel('easy');
                setAndStart('quick');
              }}
            >
              Create my CV <span>-&gt;</span>
            </button>
            <button className="welcome-link" onClick={onOpen}>
              Open an existing file
            </button>
            <button className="welcome-link" onClick={onShowExample}>
              See an example CV
            </button>
          </div>
          <div className="welcome-proof">
            <span>
              <i /> No account needed
            </span>
            <span>
              <i /> Saves on this device
            </span>
            <span>
              <i /> PDF + Word export
            </span>
          </div>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-sheet sheet-back">
            <div />
            <div />
            <div />
            <div />
          </div>
          <div className="art-sheet sheet-front">
            <div className="art-avatar">CV</div>
            <strong>YOUR NAME</strong>
            <span>Professional profile</span>
            <i />
            <i />
            <i />
            <div className="art-check">OK</div>
          </div>
          <div className="art-float art-float-top">+ Skills</div>
          <div className="art-float art-float-bottom">PDF ready</div>
        </div>
      </section>

      <section className="start-section">
        <div className="section-heading">
          <div>
            <div className="eyebrow">CHOOSE YOUR STARTING POINT</div>
            <h2>How would you like to make your CV?</h2>
            <p>Choose one. You can switch modes whenever you want.</p>
          </div>
          <div className="level-switcher">
            <span>Mode</span>
            {(['easy', 'standard', 'pro'] as Level[]).map((item) => (
              <button key={item} className={level === item ? 'active' : ''} onClick={() => setLevel(item)}>
                {item === 'easy' ? 'Easy' : item === 'standard' ? 'Standard' : 'Pro'}
              </button>
            ))}
          </div>
        </div>
        {level === 'easy' && (
          <div className="level-explainer">
            <strong>Make it for me</strong>
            <span>One question at a time, large controls, read-aloud help and job starter examples.</span>
          </div>
        )}
        {level === 'standard' && (
          <div className="level-explainer">
            <strong>Guide me</strong>
            <span>Friendly forms, examples, a live preview and simple design controls.</span>
          </div>
        )}
        {level === 'pro' && (
          <div className="level-explainer">
            <strong>I'll do it myself</strong>
            <span>Jump straight into the editor, customise layouts and manage multiple versions.</span>
          </div>
        )}
        <div className="start-grid">
          {startCards.map((card) => (
            <button
              key={card.mode}
              className="start-card"
              onClick={() => {
                setLevel(level);
                setAndStart(card.mode);
              }}
            >
              <div className={`start-symbol ${card.tint}`}>
                <Icon name={card.icon} size={20} />
              </div>
              <div className="start-card-body">
                <h3>{translated(card.title)}</h3>
                <p>{translated(card.description)}</p>
              </div>
              <span className="card-arrow">-&gt;</span>
              <small>{translated(card.cta)}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="dashboard-grid">
        <div className="panel-card recent-card">
          <div className="panel-title-row">
            <div>
              <h2>Pick up where you left off</h2>
              <p>Your CV versions, saved locally.</p>
            </div>
            <button className="text-button" onClick={onNew}>
              + New CV
            </button>
          </div>
          <div className="recent-list">
            {recent.map((cv) => {
              const owner = personLabel(people.find((item) => item.id === cv.personId));
              return (
                <button key={cv.id} className="recent-item" onClick={() => onSelectDoc(cv.id)}>
                  <div className="recent-thumb thumb-ats-classic">
                    <span>{owner.slice(0, 1).toUpperCase()}</span>
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="recent-info">
                    <strong>{cv.name}</strong>
                    <span>
                      {people.length > 1 ? `${owner} · ` : ''}
                      {getPurpose(cv.purposeId).label}
                    </span>
                    <small>Edited {cv.updatedAt ? new Date(cv.updatedAt).toLocaleDateString() : '—'}</small>
                  </div>
                  <span className="recent-arrow">-&gt;</span>
                </button>
              );
            })}
            {recent.length === 0 && <div className="empty-inline">No saved CVs yet.</div>}
          </div>
        </div>
        <div className="panel-card progress-card">
          <div className="panel-title-row">
            <div>
              <h2>Your profile</h2>
              <p>A few details can make your CV stronger.</p>
            </div>
            <span className="progress-percent">{completeness.score}%</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${completeness.score}%` }} />
          </div>
          <div className="progress-caption">
            <strong>
              {completeness.score >= 90
                ? 'Looking good!'
                : completeness.score >= 60
                  ? 'Good start'
                  : 'Let us build it up'}
            </strong>
            <span>{completeness.missing.length} items to review</span>
          </div>
          <div className="checklist-mini">
            {['Full name', 'Valid email address', 'Education', 'Skills'].map((label) => (
              <div key={label}>
                <span className={completeness.missing.includes(label) ? 'check-empty' : 'check-done'}>
                  {completeness.missing.includes(label) ? '+' : 'v'}
                </span>
                {label}
                <span className="checklist-status">
                  {completeness.missing.includes(label) ? 'Add' : 'Done'}
                </span>
              </div>
            ))}
          </div>
          <button className="button button-primary button-block" onClick={() => onSelectDoc(activeDoc.id)}>
            Continue editing
          </button>
        </div>
      </section>

      <section className="bottom-callouts">
        <button className="callout-card match-callout" onClick={() => onPage('match')}>
          <div className="callout-icon">M</div>
          <div>
            <strong>Match your CV to a job post</strong>
            <p>See keyword coverage and find what is missing before you apply.</p>
            <span>Check my CV -&gt;</span>
          </div>
        </button>
        <button className="callout-card scholarship-callout" onClick={() => onPage('resources')}>
          <div className="callout-icon">S</div>
          <div>
            <strong>Find your next opportunity</strong>
            <p>Explore scholarships, study programmes and trusted job directories.</p>
            <span>Explore resources -&gt;</span>
          </div>
        </button>
      </section>
      <div className="privacy-inline">
        <span>*</span>
        <div>
          <strong>Your details stay yours.</strong>
          <p>
            CV Studio keeps your CVs on this computer: in this browser, or in a folder you choose under
            Settings &amp; data. Nothing is uploaded. Save a backup to move them to another device.
          </p>
        </div>
      </div>
    </div>
  );
}
