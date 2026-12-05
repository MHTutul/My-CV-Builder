import { plainText } from './richText';
import type { CvDocument, Profile, ProfileBasics, SectionType } from '../types';
import { getOrderedSections } from '../utils';

/**
 * A plain list of things to fix or improve in a CV, instead of a single score.
 * Errors would embarrass the applicant (sample data, no way to contact them); warnings are
 * worth fixing; tips are optional suggestions. Every issue says where to fix it.
 */
export interface CvIssue {
  id: string;
  severity: 'error' | 'warning' | 'tip';
  message: string;
  fix?: { field: keyof ProfileBasics | 'summary' } | { section: SectionType };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const year = (value: string) => {
  const match = /(19|20)\d{2}/.exec(value);
  return match ? Number(match[0]) : null;
};

export function checkCv(profile: Profile, doc: CvDocument): CvIssue[] {
  const issues: CvIssue[] = [];
  const add = (issue: CvIssue) => issues.push(issue);
  const { basics } = profile;
  if (profile.isDemo)
    add({ id: 'demo', severity: 'error', message: 'This CV still shows the example person’s details.' });
  if (!basics.name.trim())
    add({ id: 'name', severity: 'error', message: 'Add your full name.', fix: { field: 'name' } });
  const email = basics.email.trim();
  if (!email && !basics.phone.trim())
    add({
      id: 'contact',
      severity: 'error',
      message: 'Add an email address so employers can reply.',
      fix: { field: 'email' },
    });
  else if (email && !EMAIL.test(email))
    add({
      id: 'email',
      severity: 'error',
      message: `The email “${email}” does not look right.`,
      fix: { field: 'email' },
    });
  else if (!email)
    add({
      id: 'no-email',
      severity: 'warning',
      message: 'Add an email address; most employers reply by email.',
      fix: { field: 'email' },
    });
  const phoneDigits = basics.phone.replace(/\D/g, '');
  if (basics.phone.trim() && (phoneDigits.length < 7 || phoneDigits.length > 15))
    add({ id: 'phone', severity: 'warning', message: 'Check the phone number.', fix: { field: 'phone' } });
  for (const key of ['linkedin', 'website'] as const) {
    const value = basics[key].trim();
    if (value && (/\s/.test(value) || !value.includes('.')))
      add({
        id: key,
        severity: 'warning',
        message: `The ${key === 'linkedin' ? 'LinkedIn' : 'website'} link does not look like a web address.`,
        fix: { field: key },
      });
  }
  if (!basics.headline.trim())
    add({
      id: 'headline',
      severity: 'tip',
      message: 'Add a one-line headline, e.g. “CSE graduate, data analysis”.',
      fix: { field: 'headline' },
    });
  const words = plainText(profile.summary).trim().split(/\s+/).filter(Boolean).length;
  if (!words)
    add({
      id: 'summary',
      severity: 'tip',
      message: 'Add 2–4 lines about your strengths and goals.',
      fix: { field: 'summary' },
    });
  else if (words > 120)
    add({
      id: 'summary-long',
      severity: 'warning',
      message: `Your summary has ${words} words; 40–80 is easier to read.`,
      fix: { field: 'summary' },
    });

  const sections = getOrderedSections(profile, doc.purposeId, doc);
  if (!sections.some((section) => section.type === 'education'))
    add({
      id: 'education',
      severity: 'warning',
      message: 'Add your education.',
      fix: { section: 'education' },
    });
  if (!sections.some((section) => section.type === 'skills'))
    add({
      id: 'skills',
      severity: 'tip',
      message: 'Add a few skills you can show evidence for.',
      fix: { section: 'skills' },
    });
  for (const section of sections) {
    const seen = new Set<string>();
    for (const entry of section.entries) {
      const label = entry.title || entry.org || 'An item';
      const start = year(entry.start);
      const end = /present|current|now/i.test(entry.end) ? null : year(entry.end);
      if (start && end && start > end)
        add({
          id: `dates-${entry.id}`,
          severity: 'error',
          message: `“${label}” in ${section.title} ends before it starts.`,
          fix: { section: section.type },
        });
      if (
        (section.type === 'experience' || section.type === 'education') &&
        !entry.start.trim() &&
        !entry.end.trim()
      )
        add({
          id: `nodate-${entry.id}`,
          severity: 'warning',
          message: `“${label}” in ${section.title} has no dates.`,
          fix: { section: section.type },
        });
      const key = `${entry.title}|${entry.org}`.toLowerCase().trim();
      if (key !== '|' && seen.has(key))
        add({
          id: `dup-${entry.id}`,
          severity: 'warning',
          message: `“${label}” appears twice in ${section.title}.`,
          fix: { section: section.type },
        });
      seen.add(key);
    }
  }
  return issues;
}
