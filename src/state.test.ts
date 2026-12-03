import { describe, expect, it } from 'vitest';
import { createInitialState } from './data';
import { SCHEMA_VERSION, normalizeState } from './state';

describe('normalizeState', () => {
  it('keeps a valid workspace intact', () => {
    const initial = createInitialState();
    const result = normalizeState(JSON.parse(JSON.stringify(initial)));
    expect(result).not.toBeNull();
    expect(result!.schemaVersion).toBe(SCHEMA_VERSION);
    expect(result!.people[0].basics.name).toBe(initial.people[0].basics.name);
    expect(result!.people[0].sections.map((s) => s.id)).toEqual(initial.people[0].sections.map((s) => s.id));
    expect(result!.documents[0].id).toBe(initial.documents[0].id);
    expect(result!.activeDocId).toBe(initial.activeDocId);
  });

  it('rejects input without a profile', () => {
    expect(normalizeState(null)).toBeNull();
    expect(normalizeState('text')).toBeNull();
    expect(normalizeState({ documents: [] })).toBeNull();
  });

  it('repairs missing and malformed fields', () => {
    const result = normalizeState({
      profile: {
        basics: { name: 42, email: null },
        sections: [
          { type: 'not-a-type', entries: [{ title: 'A', bullets: ['ok', 3, null] }, 'junk'] },
          'junk',
        ],
      },
      documents: [{ purposeId: 'unknown', pageSize: 'A3', theme: { primary: 'red;}', font: 'Comic Sans' } }],
      activeDocId: 'missing',
      applications: [{ status: 'hired' }],
    });
    expect(result).not.toBeNull();
    const state = result!;
    expect(state.people[0].basics.name).toBe('42');
    expect(state.people[0].basics.email).toBe('');
    expect(state.people[0].sections).toHaveLength(1);
    expect(state.people[0].sections[0].type).toBe('custom');
    expect(state.people[0].sections[0].entries).toHaveLength(1);
    expect(state.people[0].sections[0].entries[0].bullets).toEqual(['ok']);
    const doc = state.documents[0];
    expect(doc.purposeId).toBe('job-corporate');
    expect(doc.pageSize).toBe('A4');
    expect(doc.theme.primary).toMatch(/^#/);
    expect(doc.theme.font).toBe('Inter');
    expect(state.activeDocId).toBe(doc.id);
    expect(state.applications[0].status).toBe('planned');
  });

  it('creates a document when none exist and de-duplicates document ids', () => {
    const profile = createInitialState().people[0];
    expect(normalizeState({ profile, documents: [] })!.documents).toHaveLength(1);
    const doubled = normalizeState({ profile, documents: [{ id: 'x' }, { id: 'x' }] })!;
    expect(new Set(doubled.documents.map((d) => d.id)).size).toBe(2);
  });

  it('drops photos that are not inline raster images', () => {
    const profile = createInitialState().people[0];
    const unsafe = normalizeState({
      profile: { ...profile, basics: { ...profile.basics, photoDataUrl: 'https://tracker.example/p.png' } },
    })!;
    expect(unsafe.people[0].basics.photoDataUrl).toBeUndefined();
    const safe = normalizeState({
      profile: { ...profile, basics: { ...profile.basics, photoDataUrl: 'data:image/jpeg;base64,AAAA' } },
    })!;
    expect(safe.people[0].basics.photoDataUrl).toBe('data:image/jpeg;base64,AAAA');
  });

  it('keeps only known fields in per-CV entry overrides', () => {
    const state = normalizeState({
      profile: createInitialState().people[0],
      documents: [{ entryOverrides: { e1: { title: 'New', bullets: ['b'], evil: 'x' }, e2: 'junk' } }],
    })!;
    expect(state.documents[0].entryOverrides).toEqual({ e1: { title: 'New', bullets: ['b'] } });
  });
});
