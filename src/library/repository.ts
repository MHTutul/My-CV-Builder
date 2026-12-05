import {
  SCHEMA_VERSION,
  normalizeApplication,
  normalizeCatalog,
  normalizeDocument,
  normalizePerson,
  normalizePreferences,
  normalizeTemplates,
  normalizeVersions,
} from '../state';
import type { AppState, CvDocument, Person, VersionSnapshot } from '../types';
import { AssetStore, assetRefs } from './assets';
import { UnreadableFileError, type LibraryBackend } from './backends';
import { createCv, listCvs, listPeople } from './model';

const INDEX = 'library.json';
const personPath = (id: string) => `people/${id}.json`;
const cvPath = (id: string) => `cvs/${id}.json`;
const versionPath = (id: string) => `versions/${id}.json`;

type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What the library lists about a frozen copy without loading it. */
interface VersionMeta {
  id: string;
  personId?: string;
  cvId?: string;
  label: string;
  createdAt: string;
  submitted?: boolean;
}

const versionMeta = (version: VersionSnapshot): VersionMeta => ({
  id: version.id,
  personId: version.personId,
  cvId: version.cvId,
  label: version.label,
  createdAt: version.createdAt,
  submitted: version.submitted,
});

/** One person's records as read from storage. */
export interface LoadedPerson {
  person: Person;
  cvs: CvDocument[];
  versions: VersionSnapshot[];
}

/**
 * Reads and writes the library. Only the people that are needed are read: opening a CV reads
 * that person's file and their CV files, nothing else. Saving writes only the records that
 * changed since they were last read or written, then the library list.
 */
export class LibraryRepository {
  assets: AssetStore;
  /** Problems met while reading (for example a file edited by hand into invalid JSON). */
  problems: string[] = [];
  private saved = {
    people: new Map<string, Person>(),
    cvs: new Map<string, CvDocument>(),
    versions: new Map<string, VersionSnapshot>(),
    index: '',
  };
  /** Frozen copies of people not loaded yet, kept in the list so they are not forgotten. */
  private versionMetas: VersionMeta[] = [];
  private queue: Promise<void> = Promise.resolve();

  constructor(public backend: LibraryBackend) {
    this.assets = new AssetStore(backend);
  }

  private async read(path: string): Promise<unknown | null> {
    try {
      return await this.backend.readJson(path);
    } catch (error) {
      this.problems.push(
        error instanceof UnreadableFileError
          ? error.message
          : `The file ${path} in your CV library could not be read. If something is missing, restore a backup under People & data → Automatic backups.`,
      );
      return null;
    }
  }

  async hasLibrary(): Promise<boolean> {
    return isObject(await this.read(INDEX));
  }

  /** Reads one person and their CVs and frozen copies. */
  async loadPerson(personId: string): Promise<LoadedPerson | null> {
    const index = await this.read(INDEX);
    const raw = await this.read(personPath(personId));
    if (!raw) {
      this.problems.push(`The details file of a person (people/${personId}.json) is missing.`);
      return null;
    }
    const person = normalizePerson(await this.assets.fromStorable(raw, this.problems));
    if (!person) return null;
    // The file's own id wins only if it matches its name, so a copied file cannot clash.
    person.id = personId;
    const catalog = normalizeCatalog(isObject(index) ? index : {});
    const cvs: CvDocument[] = [];
    for (const meta of catalog.cvs.filter((item) => item.personId === personId)) {
      const stored = await this.read(cvPath(meta.id));
      const doc = stored ? normalizeDocument(await this.assets.fromStorable(stored, this.problems)) : null;
      if (doc) cvs.push({ ...doc, id: meta.id, personId });
      else if (!stored) this.problems.push(`The CV file cvs/${meta.id}.json is missing.`);
    }
    const metas = isObject(index) && Array.isArray(index.versions) ? (index.versions as VersionMeta[]) : [];
    const versions: VersionSnapshot[] = [];
    for (const meta of metas.filter((item) => isObject(item) && item.personId === personId)) {
      const stored = await this.read(versionPath(meta.id));
      if (!stored) continue;
      versions.push(...normalizeVersions([await this.assets.fromStorable(stored, this.problems)]));
    }
    this.remember(person, cvs, versions);
    return { person, cvs, versions };
  }

  private remember(person: Person, cvs: CvDocument[], versions: VersionSnapshot[]) {
    this.saved.people.set(person.id, person);
    cvs.forEach((cv) => this.saved.cvs.set(cv.id, cv));
    versions.forEach((version) => this.saved.versions.set(version.id, version));
  }

  /**
   * Opens the library: the list of everything plus the person of the CV that was open last.
   * Returns null when there is no library here yet.
   */
  async load(): Promise<AppState | null> {
    this.problems = [];
    const index = await this.read(INDEX);
    if (!isObject(index)) return null;
    if (typeof index.schemaVersion === 'number' && index.schemaVersion > SCHEMA_VERSION)
      throw new Error(
        'This CV library was saved by a newer version of CV Builder. Reload the app to update it.',
      );
    const catalog = normalizeCatalog(index);
    this.versionMetas = Array.isArray(index.versions)
      ? (index.versions as VersionMeta[]).filter(isObject)
      : [];
    const activeId = typeof index.activeDocId === 'string' ? index.activeDocId : '';
    const order = [
      catalog.cvs.find((cv) => cv.id === activeId)?.personId,
      ...catalog.cvs.map((cv) => cv.personId),
      ...catalog.people.map((person) => person.id),
    ].filter((id): id is string => Boolean(id));
    let loaded: LoadedPerson | null = null;
    for (const personId of [...new Set(order)]) {
      loaded = await this.loadPerson(personId);
      if (loaded) break;
    }
    const templates = normalizeTemplates(
      await this.assets.fromStorable(
        Array.isArray(index.savedTemplates) ? index.savedTemplates : [],
        this.problems,
      ),
    );
    const state: AppState = {
      schemaVersion: SCHEMA_VERSION,
      people: loaded ? [loaded.person] : [],
      documents: loaded?.cvs ?? [],
      catalog,
      activeDocId: activeId,
      applications: Array.isArray(index.applications)
        ? (index.applications as unknown[]).filter(isObject).map(normalizeApplication)
        : [],
      savedTemplates: templates,
      versions: loaded?.versions ?? [],
      preferences: normalizePreferences(index.preferences),
    };
    const list = this.indexOf(state);
    this.saved.index = JSON.stringify({
      ...list,
      savedTemplates: await this.assets.toStorable(list.savedTemplates),
    });
    return state;
  }

  /** The library list as stored in library.json. */
  private indexOf(state: AppState) {
    const loadedPeople = new Set(state.people.map((person) => person.id));
    const versions = [
      ...(state.versions ?? []).map(versionMeta),
      ...this.versionMetas.filter((meta) => !meta.personId || !loadedPeople.has(meta.personId)),
    ].filter((meta, index, all) => all.findIndex((item) => item.id === meta.id) === index);
    return {
      app: 'CV Studio',
      schemaVersion: SCHEMA_VERSION,
      activeDocId: state.activeDocId,
      people: listPeople(state),
      cvs: listCvs(state),
      versions,
      applications: state.applications,
      savedTemplates: state.savedTemplates,
      preferences: state.preferences ?? {},
    };
  }

  /** Saves the changes in `state`. Saves run one after another, never at the same time. */
  save(state: AppState): Promise<void> {
    const run = this.queue.then(() => this.write(state));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async write(state: AppState) {
    // Records first, the list last: if writing stops halfway, the list never names a missing file.
    for (const person of state.people)
      if (this.saved.people.get(person.id) !== person) {
        await this.backend.writeJson(personPath(person.id), await this.assets.toStorable(person));
        this.saved.people.set(person.id, person);
      }
    for (const cv of state.documents)
      if (this.saved.cvs.get(cv.id) !== cv) {
        await this.backend.writeJson(cvPath(cv.id), await this.assets.toStorable(cv));
        this.saved.cvs.set(cv.id, cv);
      }
    for (const version of state.versions ?? [])
      if (this.saved.versions.get(version.id) !== version) {
        await this.backend.writeJson(versionPath(version.id), await this.assets.toStorable(version));
        this.saved.versions.set(version.id, version);
      }

    const index = this.indexOf(state);
    const storableIndex = { ...index, savedTemplates: await this.assets.toStorable(index.savedTemplates) };
    const text = JSON.stringify(storableIndex);
    if (text !== this.saved.index) {
      await this.backend.writeJson(INDEX, { ...storableIndex, savedAt: new Date().toISOString() });
      this.saved.index = text;
      this.versionMetas = index.versions;
    }

    // Files of records that were deleted (only ever records this session read or wrote).
    const listedPeople = new Set(index.people.map((person) => person.id));
    const listedCvs = new Set(index.cvs.map((cv) => cv.id));
    const keptVersions = new Set(index.versions.map((version) => version.id));
    for (const id of [...this.saved.people.keys()])
      if (!listedPeople.has(id)) {
        await this.backend.remove(personPath(id));
        this.saved.people.delete(id);
      }
    for (const id of [...this.saved.cvs.keys()])
      if (!listedCvs.has(id)) {
        await this.backend.remove(cvPath(id));
        this.saved.cvs.delete(id);
      }
    for (const id of [...this.saved.versions.keys()])
      if (!keptVersions.has(id)) {
        await this.backend.remove(versionPath(id));
        this.saved.versions.delete(id);
      }
  }

  /** The whole library in memory: every person, CV and frozen copy (for backups and moves). */
  async loadEverything(state: AppState): Promise<AppState> {
    const people = [...state.people];
    const documents = [...state.documents];
    const versions = [...(state.versions ?? [])];
    for (const meta of listPeople(state)) {
      if (people.some((person) => person.id === meta.id)) continue;
      const loaded = await this.loadPerson(meta.id);
      if (!loaded) continue;
      people.push(loaded.person);
      documents.push(...loaded.cvs);
      versions.push(...loaded.versions);
    }
    return { ...state, people, documents, versions, catalog: { people: [], cvs: [] } };
  }

  /** Writes a complete library (every person loaded) into this backend, replacing what is there. */
  async writeEverything(state: AppState): Promise<void> {
    await this.clear();
    // A CV whose person is missing would be unreachable; give every person at least one CV.
    const documents = [...state.documents];
    for (const person of state.people)
      if (!documents.some((doc) => doc.personId === person.id)) documents.push(createCv(person.id, 'My CV'));
    await this.save({ ...state, documents, catalog: { people: [], cvs: [] } });
  }

  /**
   * Removes the library's files (and only those) from this backend. Automatic backups and the
   * images they use are kept unless `withBackups` is set, so restoring or moving the library
   * never deletes the backups that protect it.
   */
  async clear(options: { withBackups?: boolean } = {}): Promise<void> {
    await this.queue;
    const directories = options.withBackups
      ? ['people', 'cvs', 'versions', 'assets', 'backups']
      : ['people', 'cvs', 'versions'];
    for (const directory of directories)
      for (const path of await this.backend.list(directory)) await this.backend.remove(path);
    await this.backend.remove(INDEX);
    this.saved = { people: new Map(), cvs: new Map(), versions: new Map(), index: '' };
    this.versionMetas = [];
    this.assets.reset();
  }

  /** Deletes image files no record uses any more. Returns how many were removed. */
  async removeUnusedImages(): Promise<number> {
    await this.queue;
    const used = new Set<string>();
    const files = [INDEX];
    // Backups count as users of an image, so cleaning up never breaks a backup.
    for (const directory of ['people', 'cvs', 'versions', 'backups'])
      files.push(...(await this.backend.list(directory)));
    for (const path of files) assetRefs(await this.read(path), used);
    let removed = 0;
    for (const path of await this.backend.list('assets'))
      if (!used.has(path.slice('assets/'.length))) {
        await this.backend.remove(path);
        removed += 1;
      }
    this.assets.reset();
    return removed;
  }
}
