import { describe, expect, it } from 'vitest';
import { achievementBullet, actionTip } from './achievement';

describe('achievement bullet builder', () => {
  it('joins only the facts given', () => {
    expect(
      achievementBullet({
        action: 'organised a career workshop',
        context: 'for final-year students',
        result: 'attended by 120 students.',
      }),
    ).toBe('Organised a career workshop for final-year students, attended by 120 students.');
  });

  it('never invents a result', () => {
    expect(achievementBullet({ action: 'Taught maths to two students' })).toBe(
      'Taught maths to two students.',
    );
    expect(achievementBullet({ action: '   ' })).toBe('');
  });

  it('suggests a past-tense action word', () => {
    expect(actionTip('organise events')).toContain('past tense');
    expect(actionTip('Organised events')).toBe('');
    expect(actionTip('Led a team')).toBe('');
  });
});
