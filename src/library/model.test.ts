import { describe, expect, it } from 'vitest';
import { emptyEntry } from '../data';
import { normalizeState } from '../state';
import type { CVEntry, CvDocument, Person, Profile } from '../types';
import {
  applyProfileEdit,
  composeProfile,
  createCv,
  createPerson,
  cvFromContent,
  duplicateCv,
  itemsOnlyIn,
  removeCvFromPerson,
  shareWithAllCvs,
} from './model';

/** A person with one education entry and two CVs (A and B) that share it. */
function setup() {
  let person = createPerson('Rahima Khatun');
  const education = person.sections.find((section) => section.type === 'education')!;
  const degree: CVEntry = { ...emptyEntry(), title: 'BSc in CSE', org: 'JUST' };
  education.entries.push(degree);
  person = { ...person };
  const a = { ...createCv(person.id, 'Bank job'), id: 'cv-a' };
  const b = { ...createCv(person.id, 'Masters'), id: 'cv-b' };
  return { person, a, b, degree, educationId: education.id };
}

/** Applies an edit of CV `cv` the way the editor does: edit what it shows, then route it. */
function edit(person: Person, cv: CvDocument, scope: 'cv' | 'shared', change: (profile: Profile) => Profile) {
  const before = composeProfile(person, cv);
  return applyProfileEdit(person, cv, before, change(structuredClone(before)), scope);
}

describe('CVs read the person’s shared data', () => {
  it('shows the shared details in every CV of the person', () => {
    const { person, a, b } = setup();
    expect(composeProfile(person, a).basics.name).toBe('Rahima Khatun');
    expect(composeProfile(person, b).sections.find((s) => s.type === 'education')!.entries[0].title).toBe(
      'BSc in CSE',
    );
  });

  it('a shared edit reaches every CV, stored once', () => {
    const { person, a, b } = setup();
    const result = edit(person, a, 'shared', (p) => ({ ...p, basics: { ...p.basics, phone: '01712' } }));
    expect(result.person.basics.phone).toBe('01712');
    expect(composeProfile(result.person, b).basics.phone).toBe('01712');
    expect(result.cv.basicsOverrides).toBeUndefined();
  });
});

describe('"This CV only" edits never change another CV', () => {
  it('headline and summary', () => {
    const { person, a, b } = setup();
    const result = edit(person, a, 'cv', (p) => ({
      ...p,
      summary: 'Finance graduate',
      basics: { ...p.basics, headline: 'Finance graduate' },
    }));
    expect(result.person).toBe(person);
    expect(composeProfile(result.person, result.cv).basics.headline).toBe('Finance graduate');
    expect(composeProfile(result.person, b).basics.headline).toBe('');
    expect(composeProfile(result.person, b).summary).toBe('');
    expect(result.cv.basicsOverrides).toEqual({ headline: 'Finance graduate' });
  });

  it('entry wording is stored on the CV only', () => {
    const { person, a, b, degree } = setup();
    const result = edit(person, a, 'cv', (p) => ({
      ...p,
      sections: p.sections.map((s) => ({
        ...s,
        entries: s.entries.map((e) => (e.id === degree.id ? { ...e, title: 'BSc (Hons) in CSE' } : e)),
      })),
    }));
    expect(result.cv.entryOverrides).toEqual({ [degree.id]: { title: 'BSc (Hons) in CSE' } });
    const titleIn = (cv: CvDocument) =>
      composeProfile(result.person, cv).sections.find((s) => s.type === 'education')!.entries[0].title;
    expect(titleIn(result.cv)).toBe('BSc (Hons) in CSE');
    expect(titleIn(b)).toBe('BSc in CSE');
  });

  it('typing the shared value again removes the CV-only wording', () => {
    const { person, a } = setup();
    const first = edit(person, a, 'cv', (p) => ({ ...p, basics: { ...p.basics, name: 'R. Khatun' } }));
    const second = edit(first.person, first.cv, 'cv', (p) => ({
      ...p,
      basics: { ...p.basics, name: 'Rahima Khatun' },
    }));
    expect(second.cv.basicsOverrides).toBeUndefined();
  });

  it('a new entry belongs to this CV only', () => {
    const { person, a, b, educationId } = setup();
    const result = edit(person, a, 'cv', (p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === educationId ? { ...s, entries: [...s.entries, { ...emptyEntry(), title: 'HSC' }] } : s,
      ),
    }));
    const titles = (cv: CvDocument) =>
      composeProfile(result.person, cv)
        .sections.find((s) => s.id === educationId)!
        .entries.map((e) => e.title);
    expect(titles(result.cv)).toEqual(['BSc in CSE', 'HSC']);
    expect(titles(b)).toEqual(['BSc in CSE']);
    // Stored once, in the shared data, marked for CV A.
    const stored = result.person.sections.find((s) => s.id === educationId)!.entries[1];
    expect(stored.onlyInCvIds).toEqual(['cv-a']);
  });

  it('removing a shared entry leaves it out of this CV but keeps it for the others', () => {
    const { person, a, b, degree, educationId } = setup();
    const result = edit(person, a, 'cv', (p) => ({
      ...p,
      sections: p.sections.map((s) => (s.id === educationId ? { ...s, entries: [] } : s)),
    }));
    expect(result.cv.excludedEntryIds).toEqual([degree.id]);
    expect(result.person.sections.find((s) => s.id === educationId)!.entries).toHaveLength(1);
    expect(composeProfile(result.person, b).sections.find((s) => s.id === educationId)!.entries).toHaveLength(
      1,
    );
  });

  it('removing an entry only this CV used deletes it', () => {
    const { person, a, educationId } = setup();
    const added = edit(person, a, 'cv', (p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === educationId ? { ...s, entries: [...s.entries, { ...emptyEntry(), title: 'HSC' }] } : s,
      ),
    }));
    const removed = edit(added.person, added.cv, 'cv', (p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === educationId ? { ...s, entries: s.entries.filter((e) => e.title !== 'HSC') } : s,
      ),
    }));
    expect(removed.person.sections.find((s) => s.id === educationId)!.entries.map((e) => e.title)).toEqual([
      'BSc in CSE',
    ]);
    expect(removed.cv.excludedEntryIds).toBeUndefined();
  });

  it('hiding a section and reordering are per CV', () => {
    const { person, a, b, educationId } = setup();
    const result = edit(person, a, 'cv', (p) => ({
      ...p,
      sections: [...p.sections].reverse().map((s) => (s.id === educationId ? { ...s, hidden: true } : s)),
    }));
    expect(result.cv.sectionOverrides?.[educationId]).toEqual({ hidden: true });
    expect(composeProfile(result.person, b).sections.find((s) => s.id === educationId)!.hidden).toBeFalsy();
    expect(composeProfile(result.person, result.cv).sections[0].id).toBe(person.sections.at(-1)!.id);
    expect(composeProfile(result.person, b).sections[0].id).toBe(person.sections[0].id);
  });
});

describe('managing CVs and people', () => {
  it('duplicating a CV keeps its own wording and CV-only entries', () => {
    const { person, a, educationId } = setup();
    const edited = edit(person, a, 'cv', (p) => ({
      ...p,
      basics: { ...p.basics, headline: 'Banking' },
      sections: p.sections.map((s) =>
        s.id === educationId ? { ...s, entries: [...s.entries, { ...emptyEntry(), title: 'HSC' }] } : s,
      ),
    }));
    const copy = duplicateCv(edited.person, edited.cv, 'Bank job 2');
    const shown = composeProfile(copy.person, copy.cv);
    expect(shown.basics.headline).toBe('Banking');
    expect(shown.sections.find((s) => s.id === educationId)!.entries.map((e) => e.title)).toEqual([
      'BSc in CSE',
      'HSC',
    ]);
    expect(copy.cv.id).not.toBe(edited.cv.id);
    expect(copy.cv.personId).toBe(person.id);
  });

  it('deleting a CV removes items only it used and nothing else', () => {
    const { person, a, educationId } = setup();
    const edited = edit(person, a, 'cv', (p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === educationId ? { ...s, entries: [...s.entries, { ...emptyEntry(), title: 'HSC' }] } : s,
      ),
    }));
    expect(itemsOnlyIn(edited.person, 'cv-a')).toBe(1);
    const after = removeCvFromPerson(edited.person, 'cv-a');
    expect(after.sections.find((s) => s.id === educationId)!.entries.map((e) => e.title)).toEqual([
      'BSc in CSE',
    ]);
  });

  it('an item can be shared with all CVs later', () => {
    const { person, a, b, educationId } = setup();
    const edited = edit(person, a, 'cv', (p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === educationId ? { ...s, entries: [...s.entries, { ...emptyEntry(), title: 'HSC' }] } : s,
      ),
    }));
    const hsc = edited.person.sections.find((s) => s.id === educationId)!.entries[1];
    const shared = shareWithAllCvs(edited.person, hsc.id);
    expect(composeProfile(shared, b).sections.find((s) => s.id === educationId)!.entries).toHaveLength(2);
  });

  it('a frozen copy can be restored as a new CV without touching the shared data', () => {
    const { person, a, b, educationId } = setup();
    const frozen = composeProfile(person, a);
    // Later the shared degree is renamed and an entry added.
    const changed = edit(person, a, 'shared', (p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === educationId
          ? {
              ...s,
              entries: [...s.entries.map((e) => ({ ...e, title: 'BSc' })), { ...emptyEntry(), title: 'MSc' }],
            }
          : s,
      ),
    }));
    const restored = cvFromContent(changed.person, frozen, a, 'Restored');
    expect(
      composeProfile(restored.person, restored.cv)
        .sections.find((s) => s.id === educationId)!
        .entries.map((e) => e.title),
    ).toEqual(['BSc in CSE']);
    expect(
      composeProfile(restored.person, b)
        .sections.find((s) => s.id === educationId)!
        .entries.map((e) => e.title),
    ).toEqual(['BSc', 'MSc']);
  });
});

describe('upgrading saved data', () => {
  it('turns an old single-profile workspace into one person with all CVs', () => {
    const legacy = {
      schemaVersion: 2,
      profile: { id: 'p1', basics: { name: 'Rahima' }, summary: 'Hi', sections: [] },
      documents: [
        { id: 'd1', name: 'One', entryOverrides: { e1: { title: 'Own' } } },
        { id: 'd2', name: 'Two' },
      ],
      activeDocId: 'd2',
    };
    const state = normalizeState(legacy)!;
    expect(state.people).toHaveLength(1);
    expect(state.people[0].basics.name).toBe('Rahima');
    expect(state.documents.map((d) => d.personId)).toEqual(['p1', 'p1']);
    expect(state.documents[0].entryOverrides).toEqual({ e1: { title: 'Own' } });
    expect(state.activeDocId).toBe('d2');
  });

  it('keeps a CV whose person is missing by giving it a new person', () => {
    const state = normalizeState({
      schemaVersion: 3,
      people: [],
      documents: [{ id: 'd1', personId: 'gone' }],
    })!;
    expect(state.documents[0].personId).toBe(state.people[0].id);
  });

  it('refuses data from a newer version instead of silently dropping parts of it', () => {
    expect(normalizeState({ schemaVersion: 99, people: [], documents: [] })).toBeNull();
  });
});

describe('adding a backup to the library', () => {
  it('keeps both libraries and renames clashing ids everywhere', async () => {
    const { mergeLibrary } = await import('./model');
    const current = normalizeState({
      schemaVersion: 3,
      people: [{ id: 'p1', basics: { name: 'Rahima' }, sections: [] }],
      documents: [{ id: 'd1', personId: 'p1', name: 'Mine' }],
    })!;
    const incoming = normalizeState({
      schemaVersion: 3,
      people: [
        {
          id: 'p1',
          basics: { name: 'Karim' },
          sections: [
            { id: 's1', type: 'skills', entries: [{ id: 'e1', title: 'Excel', onlyInCvIds: ['d1'] }] },
          ],
        },
      ],
      documents: [{ id: 'd1', personId: 'p1', name: 'Theirs' }],
      applications: [{ id: 'a1', organization: 'Bank', role: 'Officer', cvId: 'd1' }],
    })!;
    const { state, firstCvId } = mergeLibrary(current, incoming);
    expect(state.people.map((p) => p.basics.name)).toEqual(['Rahima', 'Karim']);
    expect(new Set(state.people.map((p) => p.id)).size).toBe(2);
    const theirs = state.documents.find((d) => d.name === 'Theirs')!;
    expect(theirs.id).not.toBe('d1');
    expect(firstCvId).toBe(theirs.id);
    expect(theirs.personId).toBe(state.people[1].id);
    expect(state.people[1].sections[0].entries[0].onlyInCvIds).toEqual([theirs.id]);
    expect(state.applications[0].cvId).toBe(theirs.id);
    expect(composeProfile(state.people[0], state.documents[0]).basics.name).toBe('Rahima');
  });
});
