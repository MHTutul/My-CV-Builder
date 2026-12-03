import type { CSSProperties } from 'react';

export function CompletenessCard({
  score,
  missing,
  onFix,
}: {
  score: number;
  missing: string[];
  onFix: () => void;
}) {
  return (
    <div className="panel-card completeness-card">
      <div className="completeness-head">
        <div>
          <span className="eyebrow">CV HEALTH</span>
          <h3>Looking stronger</h3>
        </div>
        <div className="score-ring" style={{ '--score': `${score}%` } as CSSProperties}>
          <strong>{score}%</strong>
        </div>
      </div>
      <p className="completeness-desc">
        A few details can help recruiters understand your experience quickly.
      </p>
      <div className="progress-track">
        <span style={{ width: `${score}%` }} />
      </div>
      <div className="completeness-list">
        {(missing.length
          ? missing.slice(0, 3)
          : ['Name and contact details', 'Education and experience', 'Clear, focused content']
        ).map((item) => (
          <div key={item}>
            <span className={missing.includes(item) ? 'todo-dot' : 'done-dot'}>
              {missing.includes(item) ? '+' : 'v'}
            </span>
            <span>{missing.includes(item) ? `Add ${item.toLowerCase()}` : item}</span>
          </div>
        ))}
      </div>
      <button className="button button-light button-block" onClick={onFix}>
        {missing.length ? 'Review missing details' : 'Run CV check'}
      </button>
    </div>
  );
}
