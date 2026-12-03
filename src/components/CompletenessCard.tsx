import { t } from '../i18n';
import type { CvIssue } from '../lib/cvCheck';

const LABEL: Record<CvIssue['severity'], string> = { error: 'Fix', warning: 'Check', tip: 'Tip' };

/** CV check: a short, specific list of what to fix, each with a button that goes there. */
export function CompletenessCard({ issues, onFix }: { issues: CvIssue[]; onFix: (issue: CvIssue) => void }) {
  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;
  const shown = [...issues].sort((a, b) => order(a) - order(b)).slice(0, 6);
  return (
    <div className="panel-card completeness-card">
      <div className="completeness-head">
        <div>
          <span className="eyebrow">{t('CV CHECK')}</span>
          <h3>
            {errors
              ? `${errors} thing${errors === 1 ? '' : 's'} to fix`
              : warnings
                ? `${warnings} thing${warnings === 1 ? '' : 's'} to check`
                : 'Ready to send'}
          </h3>
        </div>
      </div>
      <p className="completeness-desc">
        {issues.length
          ? 'Checked on this device. These are suggestions, not a hiring score.'
          : 'No problems found. Read it once more before you send it.'}
      </p>
      <div className="issue-list">
        {shown.map((issue) => (
          <div key={issue.id} className={`issue-row issue-${issue.severity}`}>
            <span className="issue-badge">{LABEL[issue.severity]}</span>
            <span className="issue-text">{issue.message}</span>
            {issue.fix && (
              <button className="text-button" onClick={() => onFix(issue)}>
                {t('Go')}
              </button>
            )}
          </div>
        ))}
        {issues.length > shown.length && <small>+ {issues.length - shown.length} more tips</small>}
      </div>
    </div>
  );
}

const order = (issue: CvIssue) => (issue.severity === 'error' ? 0 : issue.severity === 'warning' ? 1 : 2);
