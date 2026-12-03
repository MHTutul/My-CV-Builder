import { describe, expect, it } from 'vitest';
import { createBlankProfile, createSection, emptyEntry } from './data';
import { extractKeywords, getOrderedSections, matchJobPost, parseTextToProfile, slugify } from './utils';
import type { Profile } from './types';

function profileWith(skills: string): Profile {
  const profile = createBlankProfile();
  const section = createSection('skills');
  section.entries.push({ ...emptyEntry(), title: 'Skills', description: skills });
  profile.sections = [section];
  return profile;
}

describe('extractKeywords', () => {
  it('ignores stop words and numbers and ranks by frequency', () => {
    const keywords = extractKeywords('Python python python and SQL sql 2024 the team');
    expect(keywords[0]).toBe('python');
    expect(keywords).toContain('sql');
    expect(keywords).not.toContain('and');
    expect(keywords).not.toContain('2024');
  });
});

describe('matchJobPost', () => {
  it('reports found and missing keywords', () => {
    const result = matchJobPost(profileWith('Python, Excel'), 'job-corporate', 'Python Excel Tableau');
    expect(result.found).toEqual(expect.arrayContaining(['python', 'excel']));
    expect(result.missing).toEqual(['tableau']);
    expect(result.score).toBe(67);
  });

  it('gives no score when there is nothing to compare (not a misleading 0%)', () => {
    expect(matchJobPost(profileWith('Python'), 'job-corporate', '').score).toBeNull();
  });
});

describe('getOrderedSections', () => {
  it('hides empty and hidden sections', () => {
    const profile = createBlankProfile();
    const visible = createSection('skills');
    visible.entries.push({ ...emptyEntry(), title: 'Excel' });
    const hidden = createSection('awards');
    hidden.entries.push({ ...emptyEntry(), title: 'Prize' });
    hidden.hidden = true;
    profile.sections = [visible, hidden, createSection('projects')];
    expect(getOrderedSections(profile, 'job-corporate').map((s) => s.type)).toEqual(['skills']);
  });

  it('applies per-CV entry overrides without changing the profile', () => {
    const profile = profileWith('Python');
    const entryId = profile.sections[0].entries[0].id;
    const sections = getOrderedSections(profile, 'job-corporate', {
      entryOverrides: { [entryId]: { title: 'Overridden' } },
    });
    expect(sections[0].entries[0].title).toBe('Overridden');
    expect(profile.sections[0].entries[0].title).toBe('Skills');
  });
});

describe('slugify', () => {
  it('produces a safe file name', () => {
    expect(slugify('Rahim Uddin — CV 2026!')).toMatch(/^[a-z0-9_-]+$/i);
  });
});

describe('Bangla text', () => {
  it('extracts Bangla keywords with their vowel signs and skips common words', () => {
    const keywords = extractKeywords('হিসাবরক্ষণ এবং হিসাবরক্ষণ সফটওয়্যার জন্য ৫ বছর ২০২৪');
    expect(keywords[0]).toBe('হিসাবরক্ষণ');
    expect(keywords).toContain('সফটওয়্যার');
    expect(keywords).not.toContain('এবং');
    expect(keywords).not.toContain('২০২৪');
  });

  it('matches a Bangla job post against a Bangla profile', () => {
    const result = matchJobPost(
      profileWith('হিসাবরক্ষণ, এক্সেল'),
      'job-corporate',
      'হিসাবরক্ষণ এক্সেল ট্যালি',
    );
    expect(result.found).toEqual(expect.arrayContaining(['হিসাবরক্ষণ', 'এক্সেল']));
    expect(result.missing).toEqual(['ট্যালি']);
  });

  it('keeps a Bangla name in the file name', () => {
    expect(slugify('রহিমা খাতুন')).toBe('রহিমা_খাতুন');
  });
});

describe('parseTextToProfile with Bangla headings', () => {
  it('sorts lines under Bangla section headings', () => {
    const profile = parseTextToProfile(
      [
        'রহিমা খাতুন',
        'rahima@example.com',
        'শিক্ষাগত যোগ্যতাঃ',
        'বিএসসি, ঢাকা বিশ্ববিদ্যালয়',
        'কর্ম অভিজ্ঞতা:',
        'জুনিয়র ডেভেলপার',
      ].join('\n'),
    );
    expect(profile.basics.name).toBe('রহিমা খাতুন');
    const titles = (type: string) =>
      profile.sections.find((section) => section.type === type)?.entries.map((entry) => entry.title);
    expect(titles('education')).toEqual(['বিএসসি, ঢাকা বিশ্ববিদ্যালয়']);
    expect(titles('experience')).toEqual(['জুনিয়র ডেভেলপার']);
  });
});
