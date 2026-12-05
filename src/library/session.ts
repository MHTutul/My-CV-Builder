import { createFreshState, normalizeState } from '../state';
import { loadAppState } from '../storage';
import type { AppState } from '../types';
import {
  BrowserBackend,
  FolderBackend,
  folderPermission,
  readStorageSettings,
  writeStorageSettings,
  type FolderHandle,
  type LibraryBackend,
} from './backends';
import { createCv, createPerson, getActiveDocument } from './model';
import { LibraryRepository } from './repository';
import { copyBackups } from './backups';

export type OpenResult =
  | { status: 'ready'; repo: LibraryRepository; state: AppState; problems: string[]; upgraded: boolean }
  | { status: 'needs-permission'; folderName: string };

/** Makes sure a loaded state has an open CV (a library can hold people without CVs). */
export function withOpenCv(state: AppState): AppState {
  let next = state;
  if (!next.people.length) {
    const person = createPerson();
    next = { ...next, people: [person] };
  }
  if (!next.documents.length) {
    const cv = createCv(next.people[0].id, 'My first CV');
    next = { ...next, documents: [cv] };
  }
  const active = getActiveDocument(next);
  return active.id === next.activeDocId ? next : { ...next, activeDocId: active.id };
}

/**
 * Opens the library where the user keeps it: a folder on this computer, or this browser.
 * The first time, data saved by earlier versions of CV Builder is moved into the library.
 */
export async function openLibrary(
  options: { askPermission?: boolean; useBrowser?: boolean } = {},
): Promise<OpenResult> {
  const settings = await readStorageSettings();
  let backend: LibraryBackend = new BrowserBackend();
  if (settings.backend === 'folder' && settings.folder && !options.useBrowser) {
    const permission = await folderPermission(settings.folder, Boolean(options.askPermission));
    if (permission !== 'granted') return { status: 'needs-permission', folderName: settings.folder.name };
    backend = new FolderBackend(settings.folder);
  }
  const repo = new LibraryRepository(backend);
  await recoverJournal(repo);
  let state = await repo.load();
  let upgraded = false;
  if (!state) {
    // Nothing here yet: bring over the workspace saved by the previous version, once.
    const legacy = backend.kind === 'browser' && !settings.legacyMigrated ? await loadAppState() : null;
    const start = (legacy && normalizeState(legacy)) || createFreshState();
    await repo.writeEverything(start);
    if (legacy) {
      upgraded = true;
      await writeStorageSettings({ ...settings, legacyMigrated: true });
    }
    state = (await repo.load()) ?? start;
  }
  return { status: 'ready', repo, state: withOpenCv(state), problems: repo.problems, upgraded };
}

/**
 * Copies the whole library to a new place (a folder, or back to this browser) and switches to it.
 * The old copy is left where it was, so nothing is lost if something goes wrong halfway.
 */
export async function moveLibrary(
  from: LibraryRepository,
  state: AppState,
  target: { kind: 'folder'; folder: FolderHandle } | { kind: 'browser' },
): Promise<LibraryRepository> {
  const everything = await from.loadEverything(state);
  const backend = target.kind === 'folder' ? new FolderBackend(target.folder) : new BrowserBackend();
  const repo = new LibraryRepository(backend);
  await repo.writeEverything(everything);
  // The automatic backups move too, so the history is not left behind.
  await copyBackups(from, repo);
  const settings = await readStorageSettings();
  await writeStorageSettings(
    target.kind === 'folder'
      ? { ...settings, backend: 'folder', folder: target.folder }
      : { ...settings, backend: 'browser', folder: undefined },
  );
  return repo;
}

/** Switches to a folder that already holds a CV library, without copying anything into it. */
export async function useExistingFolder(folder: FolderHandle): Promise<void> {
  const settings = await readStorageSettings();
  await writeStorageSettings({ ...settings, backend: 'folder', folder });
}

export async function folderHasLibrary(folder: FolderHandle): Promise<boolean> {
  return new LibraryRepository(new FolderBackend(folder)).hasLibrary();
}

// ---- crash recovery ---------------------------------------------------------------------------------

const JOURNAL_KEY = 'cv-studio-unsaved';

/**
 * When the page is closed right after an edit, the save may not finish (writes are
 * asynchronous). The open part of the workspace is then kept in localStorage and written to the
 * library the next time it opens.
 */
export function writeJournal(repo: LibraryRepository, state: AppState): void {
  try {
    localStorage.setItem(
      JOURNAL_KEY,
      JSON.stringify({ backend: `${repo.backend.kind}:${repo.backend.label}`, savedAt: Date.now(), state }),
    );
  } catch {
    // Storage full: nothing more can be done while the page is closing.
  }
}

export function clearJournal(): void {
  try {
    localStorage.removeItem(JOURNAL_KEY);
  } catch {
    // Ignore: there is nothing to clear.
  }
}

async function recoverJournal(repo: LibraryRepository): Promise<void> {
  let saved: { backend?: string; state?: unknown } | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(JOURNAL_KEY) || 'null');
  } catch {
    saved = null;
  }
  if (!saved || saved.backend !== `${repo.backend.kind}:${repo.backend.label}`) return;
  const state = normalizeState(saved.state);
  if (state && (await repo.load())) await repo.save(state);
  clearJournal();
}
