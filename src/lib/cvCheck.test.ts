import { describe, expect, it } from 'vitest';
import { createBlankProfile, createDocument, emptyEntry } from '../data';
import { checkCv } from './cvCheck';

describe('CV check', () => {
  it('lists what blocks a CV from being sent', () => {
    const profile = createBlankProfile();
    profile.basics.email = 'not-an-email';
    const ids = checkCv(profile, createDocument('x')).map((issue) => `${issue.severity}:${issue.id}`);
    expect(ids).toEqual(expect.arrayContaining(['error:name', 'error:email', 'warning:education']));
  });

  it('finds impossible dates and duplicates, but not a missing job', () => {
    const profile = createBlankProfile();
    profile.basics.name = 'Rahima';
    profile.basics.email = 'r@just.edu.bd';
    const education = profile.sections.find((section) => section.type === 'education')!;
    const degree = { ...emptyEntry(), title: 'BSc', org: 'JUST', start: '2024', end: '2020' };
    education.entries.push(degree, { ...degree, id: 'copy', start: '2020', end: 'Present' });
    const issues = checkCv(profile, createDocument('x'));
    expect(issues.some((issue) => issue.id === `dates-${degree.id}` && issue.severity === 'error')).toBe(
      true,
    );
    expect(issues.some((issue) => issue.id === 'dup-copy')).toBe(true);
    // No experience is fine for a student: it is not reported.
    expect(issues.some((issue) => issue.message.toLowerCase().includes('experience'))).toBe(false);
  });
});
