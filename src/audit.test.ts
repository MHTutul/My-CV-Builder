import { describe, expect, it } from 'vitest';
import { createBlankProfile, createDocument, createInitialState, createSection, emptyEntry } from './data';
import { buildSharePayload } from './share';
import {
  calculateCompleteness,
  estimateCVPages,
  extractKeywords,
  getOrderedSections,
  matchJobPost,
  resolveProfileForCv,
  toJSONResume,
} from './utils';

function withSkills(text: string) {
  const profile = createBlankProfile();
  const skills = profile.sections.find((section) => section.type === 'skills')!;
  skills.entries.push({ ...emptyEntry(), title: 'Skills', description: text });
  return profile;
}

describe('job match follows the audit findings', () => {
  it('keeps short acronyms and C#', () => {
    const keywords = extractKeywords(
      'We need AI, ML, HR, UI and UX skills plus C# and an eye for detail.',
      40,
    );
    expect(keywords).toEqual(expect.arrayContaining(['ai', 'ml', 'hr', 'ui', 'ux', 'c#']));
    expect(keywords).not.toContain('an');
  });

  it("uses this CV's rewritten entries", () => {
    const profile = withSkills('JavaScript');
    const entry = profile.sections.find((section) => section.type === 'skills')!.entries[0];
    const doc = { ...createDocument('x'), entryOverrides: { [entry.id]: { description: 'Python' } } };
    const result = matchJobPost(profile, doc.purposeId, 'Python developer', doc);
    expect(result.found).toContain('python');
  });
});

describe('CV content', () => {
  it('does not render empty entries', () => {
    const profile = createBlankProfile();
    profile.sections.find((section) => section.type === 'experience')!.entries.push(emptyEntry());
    expect(getOrderedSections(profile, 'job-corporate')).toHaveLength(0);
  });

  it('counts tables in the page estimate', () => {
    const profile = createBlankProfile();
    const table = createSection('table');
    table.table = { rows: Array.from({ length: 100 }, (_, index) => [`Row ${index}`, 'Value']) };
    profile.sections.push(table);
    expect(estimateCVPages(profile, 'job-corporate')).toBeGreaterThan(1);
  });

  it('does not count an invalid email as complete', () => {
    const profile = createBlankProfile();
    profile.basics.email = 'not-an-email';
    expect(calculateCompleteness(profile).missing).toContain('Valid email address');
  });

  it('leaves hidden sections out of the JSON Resume of a CV', () => {
    const profile = withSkills('Excel');
    profile.sections.find((section) => section.type === 'skills')!.hidden = true;
    expect(toJSONResume(profile, 'job-corporate', createDocument('x')).skills).toHaveLength(0);
    expect(toJSONResume(profile).skills).toHaveLength(1);
  });

  it('starts new users with a blank profile, not the example person', () => {
    const state = createInitialState();
    expect(state.people[0].isDemo).toBeFalsy();
    expect(state.people[0].basics.name).toBe('');
  });
});

describe('share links and custom designs show only the visible CV', () => {
  it('leaves out hidden entries, notes and a turned-off photo', () => {
    const profile = withSkills('Excel');
    profile.basics.photoDataUrl = 'data:image/png;base64,AAAA';
    const experience = profile.sections.find((section) => section.type === 'experience')!;
    experience.entries.push({ ...emptyEntry(), title: 'Secret job', relevance: 'hide' });
    const doc = {
      ...createDocument('x'),
      showPhoto: false,
      coverLetter: 'Private letter',
      statementOfPurpose: 'Private SOP',
      targetPost: 'Pasted job post',
    };
    const payload = buildSharePayload(profile, doc);
    const text = JSON.stringify(payload);
    expect(text).not.toContain('Secret job');
    expect(text).not.toContain('Private letter');
    expect(text).not.toContain('Private SOP');
    expect(text).not.toContain('Pasted job post');
    expect(payload.profile.basics.photoDataUrl).toBeUndefined();
    expect(text).toContain('Excel');
    expect(resolveProfileForCv(profile, doc).basics.photoDataUrl).toBeUndefined();
  });
});

describe('JSON Resume export', () => {
  it('includes every section of a type, not only the first', () => {
    const profile = createBlankProfile();
    const first = profile.sections.find((section) => section.type === 'skills')!;
    first.entries.push({ ...emptyEntry(), title: 'Excel' });
    const second = createSection('skills', 'Languages and tools');
    second.entries.push({ ...emptyEntry(), title: 'Python' });
    profile.sections.push(second);
    expect(
      toJSONResume(profile, 'job-corporate', createDocument('x')).skills.map((skill) => skill.name),
    ).toEqual(['Excel', 'Python']);
  });
});
