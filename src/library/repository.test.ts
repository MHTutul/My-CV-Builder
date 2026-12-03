import { describe, expect, it } from 'vitest';
import { createInitialState, emptyEntry } from '../data';
import type { AppState } from '../types';
import { MemoryBackend } from './backends';
import { composeProfile, createCv, createPerson } from './model';
import { LibraryRepository } from './repository';

const PHOTO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

/** Two people: Rahima with two CVs sharing a photo, and Karim with one. */
function library(): AppState {
  const state = createInitialState();
  const rahima = {
    ...state.people[0],
    basics: { ...state.people[0].basics, name: 'Rahima', photoDataUrl: PHOTO },
  };
  rahima.sections = rahima.sections.map((section) =>
    section.type === 'education' ? { ...section, entries: [{ ...emptyEntry(), title: 'BSc' }] } : section,
  );
  const second = { ...createCv(rahima.id, 'Masters'), basicsOverrides: { headline: 'Researcher' } };
  const karim = createPerson('Karim');
  const karimCv = createCv(karim.id, 'Karim CV');
  return {
    ...state,
    people: [rahima, karim],
    documents: [...state.documents, second, karimCv],
    activeDocId: second.id,
  };
}

describe('library storage', () => {
  it('stores each person once, each CV small, and each image once', async () => {
    const backend = new MemoryBackend();
    await new LibraryRepository(backend).writeEverything(library());
    const paths = [...backend.files.keys()].sort();
    expect(paths.filter((path) => path.startsWith('people/'))).toHaveLength(2);
    expect(paths.filter((path) => path.startsWith('cvs/'))).toHaveLength(3);
    expect(paths.filter((path) => path.startsWith('assets/'))).toHaveLength(1);
    // CV files hold only their own changes, never the person's details.
    for (const path of paths.filter((item) => item.startsWith('cvs/')))
      expect(backend.files.get(path) as string).not.toContain('BSc');
    // Records refer to the image; the image itself is not repeated inside them.
    expect(JSON.stringify([...backend.files.values()].filter((v) => typeof v === 'string'))).not.toContain(
      'base64',
    );
  });

  it('opening the library reads only the person of the active CV', async () => {
    const backend = new MemoryBackend();
    const original = library();
    await new LibraryRepository(backend).writeEverything(original);
    const state = (await new LibraryRepository(backend).load())!;
    expect(state.people.map((person) => person.basics.name)).toEqual(['Rahima']);
    expect(state.documents).toHaveLength(2);
    expect(state.catalog.people.map((person) => person.name).sort()).toEqual(['Karim', 'Rahima']);
    expect(state.catalog.cvs).toHaveLength(3);
    const active = state.documents.find((doc) => doc.id === state.activeDocId)!;
    const shown = composeProfile(state.people[0], active);
    expect(shown.basics.headline).toBe('Researcher');
    expect(shown.basics.photoDataUrl).toBe(PHOTO);
  });

  it('loads another person when needed', async () => {
    const backend = new MemoryBackend();
    await new LibraryRepository(backend).writeEverything(library());
    const repo = new LibraryRepository(backend);
    const state = (await repo.load())!;
    const karimId = state.catalog.people.find((person) => person.name === 'Karim')!.id;
    const karim = (await repo.loadPerson(karimId))!;
    expect(karim.person.basics.name).toBe('Karim');
    expect(karim.cvs.map((cv) => cv.name)).toEqual(['Karim CV']);
  });

  it('saving writes only what changed', async () => {
    const backend = new MemoryBackend();
    await new LibraryRepository(backend).writeEverything(library());
    const repo = new LibraryRepository(backend);
    const state = (await repo.load())!;
    const written: string[] = [];
    const writeJson = backend.writeJson.bind(backend);
    backend.writeJson = async (path, value) => {
      written.push(path);
      return writeJson(path, value);
    };
    await repo.save(state);
    expect(written).toEqual([]);
    const person = { ...state.people[0], summary: 'Changed' };
    await repo.save({ ...state, people: [person] });
    expect(written).toEqual([`people/${person.id}.json`]);
  });

  it('deleting a person removes their files and keeps the others', async () => {
    const backend = new MemoryBackend();
    const original = library();
    const repo = new LibraryRepository(backend);
    await repo.writeEverything(original);
    const karim = original.people[1];
    await repo.save({
      ...original,
      people: [original.people[0]],
      documents: original.documents.filter((doc) => doc.personId !== karim.id),
      catalog: { people: [], cvs: [] },
    });
    expect(backend.files.has(`people/${karim.id}.json`)).toBe(false);
    expect(backend.files.has(`people/${original.people[0].id}.json`)).toBe(true);
  });

  it('reports a hand-edited file that is not valid JSON instead of failing', async () => {
    const backend = new MemoryBackend();
    const original = library();
    await new LibraryRepository(backend).writeEverything(original);
    backend.files.set(`people/${original.people[0].id}.json`, '{ broken');
    const repo = new LibraryRepository(backend);
    const state = (await repo.load())!;
    expect(repo.problems.join(' ')).toContain('valid JSON');
    // The library still opens with the person who can be read.
    expect(state.people.map((person) => person.basics.name)).toEqual(['Karim']);
  });

  it('accepts hand edits to the files', async () => {
    const backend = new MemoryBackend();
    const original = library();
    await new LibraryRepository(backend).writeEverything(original);
    const path = `people/${original.people[0].id}.json`;
    const record = JSON.parse(backend.files.get(path) as string);
    record.basics.email = 'rahima@just.edu.bd';
    backend.files.set(path, JSON.stringify(record));
    const state = (await new LibraryRepository(backend).load())!;
    expect(state.people[0].basics.email).toBe('rahima@just.edu.bd');
  });

  it('removes images nothing uses any more', async () => {
    const backend = new MemoryBackend();
    const original = library();
    const repo = new LibraryRepository(backend);
    await repo.writeEverything(original);
    const rahima = {
      ...original.people[0],
      basics: { ...original.people[0].basics, photoDataUrl: undefined },
    };
    await repo.save({ ...original, people: [rahima, original.people[1]] });
    expect(await repo.removeUnusedImages()).toBe(1);
  });
});
