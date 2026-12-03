/**
 * Builds one CV bullet from facts the user gives: what they did, for whom or where, and the
 * result. It only rearranges the user's own words; it never adds numbers, employers or claims.
 */
export interface AchievementDraft {
  action: string;
  context?: string;
  result?: string;
}

const clean = (value?: string) =>
  (value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.;,]+$/, '');

export function achievementBullet(draft: AchievementDraft): string {
  const action = clean(draft.action);
  if (!action) return '';
  const context = clean(draft.context);
  const result = clean(draft.result);
  const sentence = [action, context].filter(Boolean).join(' ') + (result ? `, ${result}` : '');
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
}

/** Common action words that read well at the start of a CV bullet. */
export const ACTION_WORDS = [
  'Organised',
  'Led',
  'Built',
  'Designed',
  'Taught',
  'Researched',
  'Analysed',
  'Improved',
  'Managed',
  'Wrote',
  'Presented',
  'Volunteered',
];

const PAST_IRREGULAR = new Set([
  'led',
  'built',
  'taught',
  'wrote',
  'ran',
  'won',
  'made',
  'gave',
  'took',
  'set',
  'drove',
  'brought',
  'held',
  'met',
  'spoke',
  'sold',
  'kept',
  'began',
]);

/** A gentle tip when the bullet does not start with a past-tense action word. */
export function actionTip(action: string): string {
  const first = clean(action).split(' ')[0]?.toLowerCase() ?? '';
  if (!first) return '';
  if (first.endsWith('ed') || PAST_IRREGULAR.has(first)) return '';
  return 'Tip: start with an action word in the past tense, such as “Organised”, “Built” or “Taught”.';
}
