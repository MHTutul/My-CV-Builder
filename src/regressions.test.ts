import { describe, expect, it } from 'vitest';
import { createBlankProfile, createDocument, createInitialState, createSection, emptyEntry } from './data';
import { normalizeProfile, normalizeTemplate, safeImageDataUrl, withCheckpoint } from './state';
import { containsKeyword, findPhoneNumber, getOrderedSections, matchJobPost, toJSONResume } from './utils';

describe('job match keyword matching', () => {
  it('matches whole words only', () => {
    expect(containsKeyword('javascript developer', 'java')).toBe(false);
    expect(containsKeyword('java, spring', 'java')).toBe(true);
    expect(containsKeyword('I start projects', 'art')).toBe(false);
    expect(containsKeyword('c++ and c#', 'c++')).toBe(true);
    expect(containsKeyword('node.js backend', 'node.js')).toBe(true);
    expect(containsKeyword('বাংলা ভাষা', 'ভাষা')).toBe(true);
  });

  it('does not count substrings as found', () => {
    const profile = createBlankProfile();
    const skills = createSection('skills');
    skills.entries.push({ ...emptyEntry(), title: 'Skills', description: 'JavaScript, NoSQL' });
    profile.sections = [skills];
    const result = matchJobPost(profile, 'job-tech', 'Java SQL JavaScript');
    expect(result.found).toEqual(['javascript']);
    expect(result.missing).toEqual(expect.arrayContaining(['java', 'sql']));
  });
});

describe('phone detection when importing a CV', () => {
  it('ignores year ranges', () => {
    expect(findPhoneNumber('BSc, 2018 - 2022\nCall +880 1712-345678')).toBe('+880 1712-345678');
    expect(findPhoneNumber('Worked 2019 - 2023')).toBe('');
  });
});

describe('image data validation', () => {
  it('accepts real base64 images and rejects markup hidden after the prefix', () => {
    expect(safeImageDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBeDefined();
    expect(safeImageDataUrl('data:image/png;base64,x" onerror="alert(1)')).toBeUndefined();
    const profile = normalizeProfile({ basics: { photoDataUrl: 'data:image/png;base64,a"><script>' } });
    expect(profile?.basics.photoDataUrl).toBeUndefined();
  });
});

describe('section order for a custom purpose', () => {
  it('puts sections added after tailoring after the ordered ones', () => {
    const profile = createBlankProfile();
    const [a, b] = [createSection('experience'), createSection('education')];
    a.entries.push({ ...emptyEntry(), title: 'A' });
    b.entries.push({ ...emptyEntry(), title: 'B' });
    profile.sections = [b, a];
    const order = getOrderedSections(profile, 'custom', { sectionOrder: [a.id] });
    expect(order.map((section) => section.id)).toEqual([a.id, b.id]);
  });
});

describe('JSON Resume round trip', () => {
  it('keeps awards, certificates, languages and LinkedIn', async () => {
    const profile = createBlankProfile();
    profile.basics.linkedin = 'linkedin.com/in/someone';
    const find = (type: string) => profile.sections.find((section) => section.type === type)!;
    find('awards').entries.push({ ...emptyEntry(), title: 'Dean award', org: 'University' });
    find('certifications').entries.push({ ...emptyEntry(), title: 'CCNA', org: 'Cisco' });
    find('languages').entries.push({ ...emptyEntry(), title: 'English', org: 'Fluent' });
    const { readCVFile } = await import('./utils');
    const file = new File([JSON.stringify(toJSONResume(profile))], 'resume.json');
    const result = await readCVFile(file);
    const back = result.profile!;
    const titles = (type: string) => back.sections.find((s) => s.type === type)!.entries.map((e) => e.title);
    expect(back.basics.linkedin).toBe('linkedin.com/in/someone');
    expect(titles('awards')).toEqual(['Dean award']);
    expect(titles('certifications')).toEqual(['CCNA']);
    expect(titles('languages')).toEqual(['English']);
  });
});

describe('templates and checkpoints', () => {
  it('validates imported templates', () => {
    expect(normalizeTemplate({ name: 'x' })).toBeNull();
    const template = normalizeTemplate({
      theme: { primary: 'red' },
      designElements: [{ kind: 'nonsense', x: 'a' }],
    });
    expect(template?.theme.primary).toMatch(/^#/);
    expect(template?.designElements[0]).toMatchObject({ kind: 'text', x: 0 });
  });

  it('saves the current profile before an import replaces it', () => {
    const state = { ...createInitialState(), versions: [] };
    const next = withCheckpoint(state, 'Before import');
    expect(next.versions).toHaveLength(1);
    expect(next.versions![0].profile).toEqual(state.profile);
    expect(next.versions![0].profile).not.toBe(state.profile);
    expect(createDocument('x').id).not.toBe(createDocument('x').id);
  });
});
