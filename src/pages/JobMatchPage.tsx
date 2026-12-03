import { t } from '../i18n';
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { CvDocument, Profile } from '../types';
import { matchJobPost } from '../utils';

export function JobMatchPage({
  profile,
  doc,
  updateDoc,
  onBack,
  onTailor,
}: {
  profile: Profile;
  doc: CvDocument;
  updateDoc: (patch: Partial<CvDocument>) => void;
  onBack: () => void;
  onTailor: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const result = useMemo(() => matchJobPost(profile, doc.purposeId, doc.targetPost, doc), [profile, doc]);
  // A score needs enough text and at least one useful term; otherwise it would be meaningless.
  const ready = doc.targetPost.trim().length > 30 && result.score !== null;
  const score = result.score ?? 0;
  return (
    <div className="workspace-page match-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">{t('SMART ASSISTANCE / OFFLINE CHECK')}</div>
          <h1>{t('Match your CV to a job')}</h1>
          <p>{t('Paste a job post to find the skills and phrases your CV already covers.')}</p>
        </div>
        <button className="button button-light" onClick={onBack}>
          {t('Back to CV')}
        </button>
      </div>
      <div className="match-layout">
        <div className="panel-card match-input-card">
          <div className="panel-title-row">
            <div>
              <h2>{t('Job or scholarship description')}</h2>
              <p>{t('Paste the requirements or responsibilities from the official post.')}</p>
            </div>
            <span className="offline-badge">{t('Works offline')}</span>
          </div>
          <textarea
            className="text-area job-post-area"
            value={doc.targetPost}
            onChange={(event) => updateDoc({ targetPost: event.target.value })}
            placeholder={t('Paste the job description here...')}
          />
          <div className="match-input-footer">
            <span>{doc.targetPost.trim().split(/\s+/).filter(Boolean).length} words</span>
            <button className="text-button" onClick={() => updateDoc({ targetPost: '' })}>
              {t('Clear text')}
            </button>
          </div>
          <div className="match-tip">
            <strong>{t('Privacy note')}</strong>
            <p>{t('This keyword check runs in your browser. No CV or job post is sent to a server.')}</p>
          </div>
        </div>
        <div className="match-results-column">
          <div className="panel-card match-score-card">
            <div className="match-score-top">
              <div>
                <span className="eyebrow">{t('KEYWORD COVERAGE')}</span>
                <h2>{ready ? 'Your match score' : 'Ready when you are'}</h2>
                <p>
                  {ready
                    ? `${result.found.length} of ${result.keywords.length} key terms appear in your CV.`
                    : doc.targetPost.trim().length > 30
                      ? 'No skills or requirements were found in this text yet. Paste the requirements part of the post.'
                      : 'Paste a job post with at least a few sentences to see a useful comparison.'}
                </p>
              </div>
              {ready && (
                <div className="match-score-ring" style={{ '--score': `${score}%` } as CSSProperties}>
                  <strong>{score}%</strong>
                </div>
              )}
            </div>
            {ready && (
              <>
                <div className="progress-track">
                  <span style={{ width: `${score}%` }} />
                </div>
                <div className="match-score-labels">
                  <span>{t('Keyword coverage (not a hiring score)')}</span>
                  <strong>
                    {score < 35 ? 'Needs tailoring' : score < 65 ? 'Room to improve' : 'Good coverage'}
                  </strong>
                </div>
              </>
            )}
          </div>
          {ready && (
            <>
              <div className="panel-card keyword-card">
                <div className="keyword-card-head">
                  <h3>{t('Keywords found')}</h3>
                  <span className="keyword-count found-count">{result.found.length}</span>
                </div>
                <div className="keyword-pills">
                  {(showAll ? result.found : result.found.slice(0, 12)).map((word) => (
                    <span key={word} className="keyword-pill found">
                      {word}
                    </span>
                  ))}
                  {!result.found.length && (
                    <p className="muted-copy">
                      {t('No clear overlap found yet. Add relevant details only if they are true for you.')}
                    </p>
                  )}
                </div>
              </div>
              <div className="panel-card keyword-card">
                <div className="keyword-card-head">
                  <h3>{t('Terms to review')}</h3>
                  <span className="keyword-count missing-count">{result.missing.length}</span>
                </div>
                <p className="muted-copy">
                  {t(
                    'These terms appear in the post but not in your CV text. Add them only when they honestly describe your skills or experience.',
                  )}
                </p>
                <div className="keyword-pills">
                  {(showAll ? result.missing : result.missing.slice(0, 12)).map((word) => (
                    <span key={word} className="keyword-pill missing">
                      {word}
                    </span>
                  ))}
                </div>
                {(result.found.length > 12 || result.missing.length > 12) && (
                  <button className="text-button" onClick={() => setShowAll(!showAll)}>
                    {showAll ? 'Show fewer' : 'Show all keywords'}
                  </button>
                )}
              </div>
              <div className="panel-card advice-card">
                <h3>{t('Next best steps')}</h3>
                <ul>
                  <li>{t('Move the most relevant experience and projects higher on the page.')}</li>
                  <li>{t("Use the employer's terminology where it accurately describes your work.")}</li>
                  <li>
                    {t('Keep measurable outcomes and concrete examples; do not add skills you do not have.')}
                  </li>
                </ul>
                <button className="button button-primary button-block" onClick={onTailor}>
                  {t('Create tailored CV version')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="match-disclaimer">
        {t(
          'This is a simple offline keyword comparison, not an ATS simulation or a guarantee of selection. Review the official requirements yourself.',
        )}
      </div>
    </div>
  );
}
