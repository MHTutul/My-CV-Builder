import { createBlankProfile, createDocument, makeId } from '../data';
import type {
  AppState,
  CVEntry,
  CVSection,
  CvDocument,
  CvMeta,
  Person,
  PersonMeta,
  Profile,
  ProfileBasics,
  SectionOverride,
} from '../types';

/**
 * The library model.
 *
 * A person's details (contacts, education, experience, ...) are stored once, in `Person`.
 * A CV (`CvDocument`) stores only what it does differently: its own wording for some fields,
 * the shared items it leaves out, and items added for it alone (`onlyInCvIds`). The content a CV
 * shows is `composeProfile(person, cv)`. Editing goes through `applyProfileEdit`, which writes
 * each change either to the shared data ("all of this person's CVs") or to the CV ("this CV only").
 */

/** Where an edit is saved: this CV only, or the person's shared data used by all their CVs. */
export type EditScope = 'cv' | 'shared';

const ENTRY_FIELDS = [
  'title',
  'org',
  'location',
  'start',
  'end',
  'description',
  'bullets',
  'tags',
  'relevance',
  'short',
  'long',
] as const;
const SECTION_FIELDS = ['title', 'hidden', 'table', 'pictures'] as const;
const BASICS_FIELDS: (keyof ProfileBasics)[] = [
  'name',
  'headline',
  'email',
  'phone',
  'location',
  'linkedin',
  'website',
  'photoDataUrl',
];

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const now = () => new Date().toISOString();

/** Undefined values removed, so an override never blanks out a shared value by accident. */
function defined<T extends object>(value: T | undefined): Partial<T> {
  if (!value) return {};
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as Partial<T>;
}

function visibleIn(item: { onlyInCvIds?: string[] }, cvId: string): boolean {
  return !item.onlyInCvIds?.length || item.onlyInCvIds.includes(cvId);
}

/** True when an item exists only for this CV, so editing it cannot affect another CV. */
function exclusiveTo(item: { onlyInCvIds?: string[] }, cvId: string): boolean {
  return item.onlyInCvIds?.length === 1 && item.onlyInCvIds[0] === cvId;
}

/** Sorts by the position in `order`; items not listed keep their order after the listed ones. */
function byOrder<T extends { id: string }>(items: T[], order?: string[]): T[] {
  if (!order?.length) return items;
  const rank = new Map(order.map((id, index) => [id, index]));
  return [...items].sort(
    (a, b) => (rank.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.id) ?? Number.MAX_SAFE_INTEGER),
  );
}

/**
 * Reorders the items listed in `visibleOrder` among the slots they already occupy in `all`;
 * items not listed (for example ones this CV leaves out) stay where they are.
 */
function mergeOrder<T extends { id: string }>(all: T[], visibleOrder: string[]): T[] {
  const listed = new Set(visibleOrder);
  const byId = new Map(all.map((item) => [item.id, item]));
  const queue = visibleOrder.map((id) => byId.get(id)).filter((item): item is T => Boolean(item));
  return all.map((item) => (listed.has(item.id) ? queue.shift()! : item));
}

/** The content a CV shows: the person's shared details with this CV's own changes applied. */
export function composeProfile(person: Profile, cv: CvDocument): Profile {
  const excludedSections = new Set(cv.excludedSectionIds);
  const excludedEntries = new Set(cv.excludedEntryIds);
  const sections = person.sections
    .filter((section) => visibleIn(section, cv.id) && !excludedSections.has(section.id))
    .map((section) => ({
      ...section,
      ...defined<SectionOverride>(cv.sectionOverrides?.[section.id]),
      entries: byOrder(
        section.entries
          .filter((entry) => visibleIn(entry, cv.id) && !excludedEntries.has(entry.id))
          .map((entry) => ({ ...entry, ...defined(cv.entryOverrides?.[entry.id]) })),
        cv.entryOrder,
      ),
    }));
  return {
    id: person.id,
    basics: { ...person.basics, ...defined(cv.basicsOverrides) },
    summary: cv.summaryOverride ?? person.summary,
    sections: byOrder(sections, cv.sectionOrder),
    isDemo: person.isDemo,
  };
}

function setOverride<T extends object, K extends keyof T>(
  overrides: Partial<T> | undefined,
  key: K,
  value: T[K] | undefined,
  sharedValue: T[K] | undefined,
): Partial<T> | undefined {
  const next = { ...(overrides || {}) } as Partial<T>;
  if (same(value, sharedValue)) delete next[key];
  else next[key] = value;
  return Object.keys(next).length ? next : undefined;
}

function withoutKey<T extends object>(overrides: Partial<T> | undefined, key: keyof T) {
  if (!overrides || !(key in overrides)) return overrides;
  const next = { ...overrides };
  delete next[key];
  return Object.keys(next).length ? next : undefined;
}

function cleanRecord<T>(record: Record<string, T | undefined>): Record<string, T> | undefined {
  const entries = Object.entries(record).filter((pair): pair is [string, T] => pair[1] !== undefined);
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/**
 * Writes an edit of a CV's content back to where it belongs.
 *
 * `before` is what the CV showed (`composeProfile(person, cv)`) and `after` the edited version.
 * With scope 'shared' every change goes to the person's shared data, so the person's other CVs
 * show it too (unless they deliberately use their own wording). With scope 'cv' changes are
 * stored on this CV only: new items are marked as belonging to this CV, removed shared items are
 * left out of this CV but kept for the others, and changed values become this CV's own wording.
 */
export function applyProfileEdit(
  person: Person,
  cv: CvDocument,
  before: Profile,
  after: Profile,
  scope: EditScope,
): { person: Person; cv: CvDocument } {
  const shared = scope === 'shared';
  let personChanged = false;
  let cvChanged = false;
  const p: Person = { ...person, basics: { ...person.basics }, sections: [...person.sections] };
  const d: CvDocument = { ...cv };

  for (const key of BASICS_FIELDS) {
    if (same(before.basics[key], after.basics[key])) continue;
    const value = after.basics[key];
    if (shared) {
      p.basics = { ...p.basics, [key]: value };
      d.basicsOverrides = withoutKey(d.basicsOverrides, key);
      personChanged = true;
    } else d.basicsOverrides = setOverride(d.basicsOverrides, key, value, p.basics[key]);
    cvChanged = true;
  }
  if (before.summary !== after.summary) {
    if (shared) {
      p.summary = after.summary;
      d.summaryOverride = undefined;
      personChanged = true;
    } else d.summaryOverride = after.summary === p.summary ? undefined : after.summary;
    cvChanged = true;
  }
  if (Boolean(before.isDemo) !== Boolean(after.isDemo)) {
    p.isDemo = after.isDemo;
    personChanged = true;
  }

  const sectionIndex = (id: string) => p.sections.findIndex((section) => section.id === id);
  const updateSection = (id: string, update: (section: CVSection) => CVSection) => {
    const index = sectionIndex(id);
    if (index < 0) return;
    p.sections[index] = update(p.sections[index]);
    personChanged = true;
  };
  const sectionOverrides: Record<string, SectionOverride | undefined> = { ...(d.sectionOverrides || {}) };
  const entryOverrides: Record<string, Partial<CVEntry> | undefined> = { ...(d.entryOverrides || {}) };
  const excludedSections = new Set(d.excludedSectionIds);
  const excludedEntries = new Set(d.excludedEntryIds);
  const beforeSections = new Map(before.sections.map((section) => [section.id, section]));
  const afterIds = new Set(after.sections.map((section) => section.id));

  for (const section of after.sections) {
    const old = beforeSections.get(section.id);
    if (!old) {
      // A new section. In "this CV only" it is marked as belonging to this CV.
      const added: CVSection = { ...section, onlyInCvIds: shared ? undefined : [cv.id] };
      const previous = after.sections[after.sections.indexOf(section) - 1];
      const at = previous ? sectionIndex(previous.id) + 1 : p.sections.length;
      p.sections.splice(at > 0 ? at : p.sections.length, 0, added);
      personChanged = cvChanged = true;
      continue;
    }
    const stored = p.sections[sectionIndex(section.id)];
    if (!stored) continue;
    const direct = shared || exclusiveTo(stored, cv.id);
    for (const field of SECTION_FIELDS) {
      if (same(old[field], section[field])) continue;
      cvChanged = true;
      if (direct) {
        updateSection(section.id, (current) => ({ ...current, [field]: section[field] }));
        sectionOverrides[section.id] = withoutKey(sectionOverrides[section.id], field);
      } else
        sectionOverrides[section.id] = setOverride<SectionOverride, typeof field>(
          sectionOverrides[section.id],
          field,
          section[field],
          stored[field],
        );
    }

    // Entries of this section.
    const oldEntries = new Map(old.entries.map((entry) => [entry.id, entry]));
    const newIds = new Set(section.entries.map((entry) => entry.id));
    let entries = [...stored.entries];
    let entriesChanged = false;
    section.entries.forEach((entry, position) => {
      const previous = oldEntries.get(entry.id);
      if (!previous) {
        const added: CVEntry = { ...entry, onlyInCvIds: direct ? undefined : [cv.id] };
        // Placed after the entry it follows on screen (or first when it is first).
        const prior = section.entries[position - 1];
        const at = prior ? entries.findIndex((item) => item.id === prior.id) + 1 : 0;
        entries.splice(prior && at === 0 ? entries.length : at, 0, added);
        entriesChanged = cvChanged = true;
        return;
      }
      const index = entries.findIndex((item) => item.id === entry.id);
      if (index < 0) return;
      const sharedEntry = entries[index];
      const entryDirect = direct || exclusiveTo(sharedEntry, cv.id);
      for (const field of ENTRY_FIELDS) {
        if (same(previous[field], entry[field])) continue;
        cvChanged = true;
        if (entryDirect) {
          entries[index] = { ...entries[index], [field]: entry[field] };
          entryOverrides[entry.id] = withoutKey(entryOverrides[entry.id], field);
          entriesChanged = true;
        } else
          entryOverrides[entry.id] = setOverride<CVEntry, typeof field>(
            entryOverrides[entry.id],
            field,
            entry[field],
            sharedEntry[field],
          );
      }
    });
    for (const previous of old.entries) {
      if (newIds.has(previous.id)) continue;
      const storedEntry = entries.find((item) => item.id === previous.id);
      cvChanged = true;
      if (direct || (storedEntry && exclusiveTo(storedEntry, cv.id))) {
        entries = entries.filter((item) => item.id !== previous.id);
        entriesChanged = true;
        delete entryOverrides[previous.id];
      } else excludedEntries.add(previous.id);
    }
    const oldOrder = old.entries.map((entry) => entry.id).filter((id) => newIds.has(id));
    const newOrder = section.entries.map((entry) => entry.id).filter((id) => oldEntries.has(id));
    if (!same(oldOrder, newOrder)) {
      cvChanged = true;
      if (direct) {
        entries = mergeOrder(entries, newOrder);
        entriesChanged = true;
      }
      if (!shared || d.entryOrder?.length) {
        const order = section.entries.map((entry) => entry.id);
        d.entryOrder = [...(d.entryOrder || []).filter((id) => !order.includes(id)), ...order];
      }
    }
    if (entriesChanged) updateSection(section.id, (current) => ({ ...current, entries }));
  }

  for (const old of before.sections) {
    if (afterIds.has(old.id)) continue;
    const stored = p.sections[sectionIndex(old.id)];
    cvChanged = true;
    if (shared || (stored && exclusiveTo(stored, cv.id))) {
      p.sections = p.sections.filter((section) => section.id !== old.id);
      delete sectionOverrides[old.id];
      personChanged = true;
    } else excludedSections.add(old.id);
  }

  const oldOrder = before.sections.map((section) => section.id).filter((id) => afterIds.has(id));
  const newOrder = after.sections.map((section) => section.id).filter((id) => beforeSections.has(id));
  if (!same(oldOrder, newOrder)) {
    cvChanged = true;
    if (shared) {
      p.sections = mergeOrder(p.sections, newOrder);
      personChanged = true;
    }
    if (!shared || d.sectionOrder?.length) d.sectionOrder = after.sections.map((section) => section.id);
  }

  d.sectionOverrides = cleanRecord(sectionOverrides);
  d.entryOverrides = cleanRecord(entryOverrides);
  d.excludedSectionIds = excludedSections.size ? [...excludedSections] : undefined;
  d.excludedEntryIds = excludedEntries.size ? [...excludedEntries] : undefined;
  const stamp = now();
  return {
    person: personChanged ? { ...p, updatedAt: stamp } : person,
    cv: cvChanged ? { ...d, updatedAt: stamp } : cv,
  };
}

/** True when the CV shows its own value for a personal detail instead of the shared one. */
export function hasBasicsOverride(cv: CvDocument, key: keyof ProfileBasics): boolean {
  return Boolean(cv.basicsOverrides && key in cv.basicsOverrides);
}

/** Puts a CV-only value into the shared data (all CVs) and removes it from this CV's changes. */
export function promoteBasicsToShared(person: Person, cv: CvDocument, key: keyof ProfileBasics) {
  if (!hasBasicsOverride(cv, key)) return { person, cv };
  return {
    person: { ...person, basics: { ...person.basics, [key]: cv.basicsOverrides![key] }, updatedAt: now() },
    cv: { ...cv, basicsOverrides: withoutKey(cv.basicsOverrides, key), updatedAt: now() },
  };
}

/** Drops this CV's own value so it shows the shared one again. */
export function resetBasicsOverride(cv: CvDocument, key: keyof ProfileBasics): CvDocument {
  return { ...cv, basicsOverrides: withoutKey(cv.basicsOverrides, key), updatedAt: now() };
}

/** Makes an item added for some CVs part of all of the person's CVs. */
export function shareWithAllCvs(person: Person, itemId: string): Person {
  const share = <T extends { id: string; onlyInCvIds?: string[] }>(item: T): T =>
    item.id === itemId ? { ...item, onlyInCvIds: undefined } : item;
  return {
    ...person,
    sections: person.sections.map((section) => share({ ...section, entries: section.entries.map(share) })),
    updatedAt: now(),
  };
}

export function createPerson(name = ''): Person {
  const profile = createBlankProfile();
  profile.basics.name = name;
  const stamp = now();
  return { ...profile, createdAt: stamp, updatedAt: stamp };
}

export function personFromProfile(profile: Profile): Person {
  const stamp = now();
  return { ...structuredClone(profile), id: makeId(), createdAt: stamp, updatedAt: stamp };
}

export function createCv(personId: string, name = 'Untitled CV'): CvDocument {
  return { ...createDocument(name), personId };
}

/** A copy of a CV with the same content and design; CV-only items are shared with the copy. */
export function duplicateCv(
  person: Person,
  cv: CvDocument,
  name: string,
): { person: Person; cv: CvDocument } {
  const copy: CvDocument = { ...structuredClone(createDocument(name, cv)), personId: cv.personId };
  const include = <T extends { onlyInCvIds?: string[] }>(item: T): T =>
    item.onlyInCvIds?.includes(cv.id) ? { ...item, onlyInCvIds: [...item.onlyInCvIds, copy.id] } : item;
  return {
    person: {
      ...person,
      sections: person.sections.map((section) =>
        include({ ...section, entries: section.entries.map(include) }),
      ),
    },
    cv: copy,
  };
}

/** Items that exist only for this CV; deleting the CV deletes them too. */
export function itemsOnlyIn(person: Person, cvId: string): number {
  return person.sections.reduce(
    (count, section) =>
      count +
      (exclusiveTo(section, cvId) ? 1 : section.entries.filter((entry) => exclusiveTo(entry, cvId)).length),
    0,
  );
}

/** The person's data after one of their CVs is deleted: items only that CV used are removed. */
export function removeCvFromPerson(person: Person, cvId: string): Person {
  const keep = (item: { onlyInCvIds?: string[] }) => !exclusiveTo(item, cvId);
  const drop = <T extends { onlyInCvIds?: string[] }>(item: T): T =>
    item.onlyInCvIds?.includes(cvId)
      ? { ...item, onlyInCvIds: item.onlyInCvIds.filter((id) => id !== cvId) }
      : item;
  return {
    ...person,
    sections: person.sections
      .filter(keep)
      .map((section) => drop({ ...section, entries: section.entries.filter(keep).map(drop) })),
    updatedAt: now(),
  };
}

/** A new CV for `person` showing exactly `content` (used to restore a frozen copy or import). */
export function cvFromContent(
  person: Person,
  content: Profile,
  base: CvDocument,
  name: string,
): { person: Person; cv: CvDocument } {
  const blankLayer: CvDocument = {
    ...structuredClone(base),
    id: makeId(),
    personId: person.id,
    name,
    updatedAt: now(),
    basicsOverrides: undefined,
    summaryOverride: undefined,
    sectionOverrides: undefined,
    entryOverrides: undefined,
    excludedEntryIds: undefined,
    excludedSectionIds: undefined,
    sectionOrder: undefined,
    entryOrder: undefined,
  };
  const before = composeProfile(person, blankLayer);
  // Content ids that already belong to the person are matched; anything else becomes CV-only.
  const result = applyProfileEdit(person, blankLayer, before, { ...content, isDemo: person.isDemo }, 'cv');
  return result;
}

// ---- selectors ------------------------------------------------------------------------------------

export function getActiveDocument(state: AppState): CvDocument {
  return state.documents.find((doc) => doc.id === state.activeDocId) || state.documents[0];
}

export function getPerson(state: AppState, personId: string): Person | undefined {
  return state.people.find((person) => person.id === personId);
}

export function getActivePerson(state: AppState): Person {
  const doc = getActiveDocument(state);
  return getPerson(state, doc.personId) || state.people[0];
}

export function personMeta(person: Person): PersonMeta {
  return { id: person.id, name: person.basics.name.trim(), updatedAt: person.updatedAt };
}

export function cvMeta(doc: CvDocument): CvMeta {
  return {
    id: doc.id,
    personId: doc.personId,
    name: doc.name,
    purposeId: doc.purposeId,
    updatedAt: doc.updatedAt,
  };
}

/** Every person in the library, loaded or not, most recently changed first. */
export function listPeople(state: AppState): PersonMeta[] {
  const loaded = new Map(state.people.map((person) => [person.id, personMeta(person)]));
  const rest = state.catalog.people.filter((meta) => !loaded.has(meta.id));
  return [...loaded.values(), ...rest].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Every CV in the library (optionally of one person), loaded or not, most recent first. */
export function listCvs(state: AppState, personId?: string): CvMeta[] {
  const loaded = new Map(state.documents.map((doc) => [doc.id, cvMeta(doc)]));
  const rest = state.catalog.cvs.filter((meta) => !loaded.has(meta.id));
  return [...loaded.values(), ...rest]
    .filter((meta) => !personId || meta.personId === personId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** A readable name for a person, for lists and messages. */
export function personLabel(meta: { name: string } | undefined): string {
  return meta?.name.trim() || 'Unnamed person';
}

/**
 * Adds the people, CVs, applications, templates and frozen copies of another library (an
 * opened backup or project file) to this one. Ids that already exist here are replaced by new
 * ones everywhere they are used, so nothing in the current library is overwritten.
 */
export function mergeLibrary(current: AppState, incoming: AppState): { state: AppState; firstCvId?: string } {
  const takenPeople = new Set([...listPeople(current).map((meta) => meta.id)]);
  const takenCvs = new Set([...listCvs(current).map((meta) => meta.id)]);
  const personIds = new Map<string, string>();
  const cvIds = new Map<string, string>();
  incoming.people.forEach((person) =>
    personIds.set(person.id, takenPeople.has(person.id) ? makeId() : person.id),
  );
  incoming.documents.forEach((doc) => cvIds.set(doc.id, takenCvs.has(doc.id) ? makeId() : doc.id));
  const mapCvs = (ids?: string[]) => ids?.map((id) => cvIds.get(id) ?? id);
  const people = incoming.people.map((person) => ({
    ...person,
    id: personIds.get(person.id)!,
    sections: person.sections.map((section) => ({
      ...section,
      onlyInCvIds: mapCvs(section.onlyInCvIds),
      entries: section.entries.map((entry) => ({ ...entry, onlyInCvIds: mapCvs(entry.onlyInCvIds) })),
    })),
  }));
  const documents = incoming.documents.map((doc) => ({
    ...doc,
    id: cvIds.get(doc.id)!,
    personId: personIds.get(doc.personId) ?? doc.personId,
  }));
  const versions = (incoming.versions ?? []).map((version) => ({
    ...version,
    id: makeId(),
    personId: version.personId && (personIds.get(version.personId) ?? version.personId),
    cvId: version.cvId && (cvIds.get(version.cvId) ?? version.cvId),
  }));
  const versionIds = new Map(
    (incoming.versions ?? []).map((version, index) => [version.id, versions[index].id]),
  );
  const applications = incoming.applications.map((application) => ({
    ...application,
    id: makeId(),
    cvId: application.cvId && (cvIds.get(application.cvId) ?? application.cvId),
    submittedSnapshotId:
      application.submittedSnapshotId && (versionIds.get(application.submittedSnapshotId) ?? undefined),
  }));
  return {
    state: {
      ...current,
      people: [...current.people, ...people],
      documents: [...current.documents, ...documents],
      versions: [...(current.versions ?? []), ...versions],
      applications: [...current.applications, ...applications],
      savedTemplates: [
        ...current.savedTemplates,
        ...incoming.savedTemplates.map((template) => ({ ...template, id: makeId() })),
      ],
    },
    firstCvId: documents[0]?.id,
  };
}
