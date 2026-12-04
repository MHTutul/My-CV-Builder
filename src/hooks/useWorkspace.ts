import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createFreshState } from '../state';
import { clearAppState } from '../storage';
import { onAppClosing } from '../desktop';
import type { AppPreferences, AppState, CVEntry, CVSection, CvDocument, Person, Profile } from '../types';
import { canUseFolders, pickFolder, type FolderHandle } from '../library/backends';
import {
  applyProfileEdit,
  composeProfile,
  getActiveDocument,
  getPerson,
  listCvs,
  type EditScope,
} from '../library/model';
import type { LibraryRepository } from '../library/repository';
import {
  backupAsLibrary,
  createBackup,
  listBackups,
  protectStorage,
  restoreBackup,
  type BackupReason,
} from '../library/backups';
import {
  clearJournal,
  folderHasLibrary,
  moveLibrary,
  openLibrary,
  useExistingFolder,
  withOpenCv,
  writeJournal,
} from '../library/session';

const HISTORY_LIMIT = 50;
/** Form edits closer together than this (for example typing a word) share one undo step. */
const HISTORY_GROUP_MS = 1000;
const SAVE_DELAY_MS = 250;

export type StorageStatus = 'loading' | 'ready' | 'needs-permission' | 'error';

export interface StorageInfo {
  status: StorageStatus;
  kind: 'folder' | 'browser' | 'memory';
  /** Folder name, or "This browser". */
  label: string;
  /** Problems met while reading (files edited by hand into an invalid state, missing images). */
  problems: string[];
  canUseFolders: boolean;
  /** The browser promised not to clear this storage when the device runs low on space. */
  protected?: boolean;
  /** When the newest automatic backup was written. */
  lastBackup?: string;
  error?: string;
}

/** Backups while the app is open; closing or hiding it also triggers one. */
const BACKUP_EVERY_MS = 30 * 60 * 1000;
/** Hiding the app often (switching windows) writes at most one backup per this period. */
const CLOSE_BACKUP_GAP_MS = 5 * 60 * 1000;

/**
 * Owns the workspace: opening the library, autosaving changed records, undo/redo, the editing
 * scope (this CV only / all of the person's CVs) and the basic update helpers.
 * `savePreferences` is merged into every save but kept out of the undo history.
 */
export function useWorkspace({
  savePreferences,
  onLoaded,
  onProblem,
}: {
  savePreferences: AppPreferences;
  onLoaded?: (restored: AppState, info: { upgraded: boolean; problems: string[] }) => void;
  onProblem?: (message: string) => void;
}) {
  const [state, setState] = useState<AppState>(() => createFreshState());
  const [ready, setReady] = useState(false);
  const [saveState, setSaveState] = useState<'saving' | 'saved' | 'error'>('saved');
  const [storage, setStorage] = useState<StorageInfo>({
    status: 'loading',
    kind: 'browser',
    label: 'This browser',
    problems: [],
    canUseFolders: canUseFolders(),
  });
  const [scope, setScope] = useState<EditScope>('cv');
  const scopeRef = useRef<EditScope>('cv');
  scopeRef.current = scope;
  const [historySize, setHistorySize] = useState({ undo: 0, redo: 0 });
  const repo = useRef<LibraryRepository | null>(null);
  const undoStack = useRef<AppState[]>([]);
  const redoStack = useRef<AppState[]>([]);
  const previousState = useRef<AppState | null>(null);
  const restoringHistory = useRef(false);
  const lastHistoryPush = useRef(0);
  // False until the saved workspace has been applied: loading must not become an undo step.
  const historyArmed = useRef(false);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;
  const onProblemRef = useRef(onProblem);
  onProblemRef.current = onProblem;

  const clearHistory = useCallback(() => {
    undoStack.current = [];
    redoStack.current = [];
    restoringHistory.current = true;
    setHistorySize({ undo: 0, redo: 0 });
  }, []);

  /** Opens (or reopens) the library and puts it in the workspace. */
  const open = useCallback(
    async (options: { askPermission?: boolean; useBrowser?: boolean } = {}) => {
      setReady(false);
      try {
        const result = await openLibrary(options);
        if (result.status === 'needs-permission') {
          setStorage((previous) => ({ ...previous, status: 'needs-permission', label: result.folderName }));
          return;
        }
        repo.current = result.repo;
        historyArmed.current = false;
        clearHistory();
        setState(result.state);
        setStorage({
          status: 'ready',
          kind: result.repo.backend.kind,
          label: result.repo.backend.label,
          problems: result.problems,
          canUseFolders: canUseFolders(),
        });
        onLoadedRef.current?.(result.state, { upgraded: result.upgraded, problems: result.problems });
        setReady(true);
        void protectStorage().then((granted) =>
          setStorage((previous) => ({ ...previous, protected: granted })),
        );
        // The library as it was at the last close, kept before anything is changed today.
        window.setTimeout(() => void backupRef.current('open'), 3000);
      } catch (error) {
        setStorage((previous) => ({
          ...previous,
          status: 'error',
          error: error instanceof Error ? error.message : 'The CV library could not be opened.',
        }));
      }
    },
    [clearHistory],
  );

  useEffect(() => {
    void open();
  }, [open]);

  useEffect(() => {
    if (!ready || !historyArmed.current || restoringHistory.current) {
      if (ready) historyArmed.current = true;
      restoringHistory.current = false;
      previousState.current = state;
      return;
    }
    if (previousState.current && previousState.current !== state) {
      const now = Date.now();
      const active = document.activeElement as HTMLElement | null;
      const editingControl = Boolean(
        active && (['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName) || active.isContentEditable),
      );
      if (!editingControl || now - lastHistoryPush.current > HISTORY_GROUP_MS) {
        undoStack.current.push(previousState.current);
        if (undoStack.current.length > HISTORY_LIMIT) undoStack.current.shift();
      }
      lastHistoryPush.current = now;
      redoStack.current = [];
      setHistorySize({ undo: undoStack.current.length, redo: 0 });
    }
    previousState.current = state;
  }, [state, ready]);

  const stepHistory = useCallback(
    (from: AppState[], to: AppState[]) => {
      const target = from.pop();
      if (!target) return false;
      to.push(state);
      restoringHistory.current = true;
      lastHistoryPush.current = 0;
      setState(target);
      setHistorySize({ undo: undoStack.current.length, redo: redoStack.current.length });
      return true;
    },
    [state],
  );
  const undo = useCallback(() => stepHistory(undoStack.current, redoStack.current), [stepHistory]);
  const redo = useCallback(() => stepHistory(redoStack.current, undoStack.current), [stepHistory]);

  // ---- autosave: only records that changed are written ----
  const { language, level } = savePreferences;
  const pendingSave = useRef<AppState | null>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  // True while the whole library is being replaced (restore, clear, move): a save of the old
  // state then would write it back over the new library.
  const savesPaused = useRef(false);
  // What is saved and backed up: the workspace plus the interface preferences.
  const toSave = useMemo(
    () => ({ ...state, preferences: { ...state.preferences, language, level } }),
    [state, language, level],
  );
  useEffect(() => {
    if (!ready || !repo.current) return;
    setSaveState('saving');
    pendingSave.current = toSave;
    const target = repo.current;
    const handle = window.setTimeout(() => {
      if (savesPaused.current || repo.current !== target) return;
      target
        .save(toSave)
        .then(() => {
          if (pendingSave.current === toSave) {
            pendingSave.current = null;
            clearJournal();
          }
          setSaveState('saved');
        })
        .catch((error: unknown) => {
          setSaveState('error');
          onProblemRef.current?.(
            error instanceof Error
              ? `Your latest changes could not be saved: ${error.message}`
              : 'Your latest changes could not be saved.',
          );
        });
    }, SAVE_DELAY_MS);
    saveTimer.current = handle;
    return () => window.clearTimeout(handle);
  }, [toSave, ready]);

  // Closing the tab right after an edit: keep the unsaved part so it is written on next open.
  useEffect(() => {
    const flush = () => {
      if (pendingSave.current && repo.current) writeJournal(repo.current, pendingSave.current);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // ---- automatic backups ----
  const latestState = useRef(toSave);
  latestState.current = toSave;
  const lastCloseBackup = useRef(0);
  const backupRunning = useRef(false);
  const backup = useCallback(async (reason: BackupReason) => {
    const target = repo.current;
    if (!target || backupRunning.current) return null;
    backupRunning.current = true;
    try {
      const made = await createBackup(target, latestState.current, reason);
      if (made) setStorage((previous) => ({ ...previous, lastBackup: made.createdAt }));
      return made;
    } catch {
      // A failed backup must never disturb editing; the next one tries again.
      return null;
    } finally {
      backupRunning.current = false;
    }
  }, []);
  const backupRef = useRef(backup);
  backupRef.current = backup;
  useEffect(() => {
    if (!ready) return;
    const timer = window.setInterval(() => void backup('timer'), BACKUP_EVERY_MS);
    const onHide = () => {
      if (Date.now() - lastCloseBackup.current < CLOSE_BACKUP_GAP_MS) return;
      lastCloseBackup.current = Date.now();
      void backup('close');
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [ready, backup]);

  // The Windows app waits for this before closing: write what is still unsaved, then back up.
  useEffect(() => {
    if (!ready) return;
    return onAppClosing(async () => {
      const target = repo.current;
      const unsaved = pendingSave.current;
      if (target && unsaved && !savesPaused.current) {
        window.clearTimeout(saveTimer.current);
        await target.save(unsaved);
        pendingSave.current = null;
        clearJournal();
      }
      lastCloseBackup.current = Date.now();
      await backup('close');
    });
  }, [ready, backup]);

  // ---- the open CV, its person and what it shows ----
  const doc = useMemo(() => getActiveDocument(state), [state]);
  const person = useMemo(() => getPerson(state, doc.personId) ?? state.people[0], [state, doc.personId]);
  const profile = useMemo(() => composeProfile(person, doc), [person, doc]);
  const cvCount = useMemo(() => listCvs(state, person.id).length, [state, person.id]);
  /** With one CV there is nothing to keep apart, so edits always go to the shared data. */
  const effectiveScope: EditScope = cvCount <= 1 ? 'shared' : scope;

  /** Edits what the open CV shows; the change is stored according to the editing scope. */
  const updateProfile = useCallback((updater: (profile: Profile) => Profile) => {
    setState((previous) => {
      const current = getActiveDocument(previous);
      const owner = getPerson(previous, current.personId);
      if (!owner) return previous;
      const before = composeProfile(owner, current);
      const after = updater(before);
      if (after === before) return previous;
      const routed = listCvs(previous, owner.id).length <= 1 ? 'shared' : scopeRef.current;
      const result = applyProfileEdit(owner, current, before, after, routed);
      if (result.person === owner && result.cv === current) return previous;
      return {
        ...previous,
        people: previous.people.map((item) => (item.id === owner.id ? result.person : item)),
        documents: previous.documents.map((item) => (item.id === current.id ? result.cv : item)),
      };
    });
  }, []);

  /** Edits a person's shared data directly (the People & data page). */
  const updatePerson = useCallback((personId: string, updater: (person: Person) => Person) => {
    setState((previous) => ({
      ...previous,
      people: previous.people.map((item) =>
        item.id === personId ? { ...updater(item), updatedAt: new Date().toISOString() } : item,
      ),
    }));
  }, []);

  const updateBasics = useCallback(
    (key: keyof Profile['basics'], value: string) =>
      updateProfile((current) => ({ ...current, basics: { ...current.basics, [key]: value } })),
    [updateProfile],
  );

  const updateSummary = useCallback(
    (value: string) => updateProfile((current) => ({ ...current, summary: value })),
    [updateProfile],
  );

  const updateDoc = useCallback((patch: Partial<CvDocument>) => {
    setState((previous) => ({
      ...previous,
      documents: previous.documents.map((item) =>
        item.id === previous.activeDocId ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item,
      ),
    }));
  }, []);

  const updateSection = useCallback(
    (sectionId: string, patch: Partial<CVSection>) =>
      updateProfile((current) => ({
        ...current,
        sections: current.sections.map((section) =>
          section.id === sectionId ? { ...section, ...patch } : section,
        ),
      })),
    [updateProfile],
  );

  const updateEntry = useCallback(
    (sectionId: string, entryId: string, patch: Partial<CVEntry>) =>
      updateProfile((current) => ({
        ...current,
        sections: current.sections.map((section) =>
          section.id === sectionId
            ? {
                ...section,
                entries: section.entries.map((entry) =>
                  entry.id === entryId ? { ...entry, ...patch } : entry,
                ),
              }
            : section,
        ),
      })),
    [updateProfile],
  );

  /** Makes sure a person (and their CVs) is loaded; reads their files when needed. */
  const loadPerson = useCallback(
    async (personId: string): Promise<boolean> => {
      if (state.people.some((item) => item.id === personId)) return true;
      const loaded = await repo.current?.loadPerson(personId);
      if (!loaded) {
        onProblemRef.current?.(repo.current?.problems.at(-1) || 'This person’s files could not be read.');
        return false;
      }
      restoringHistory.current = true;
      setState((previous) =>
        previous.people.some((item) => item.id === personId)
          ? previous
          : {
              ...previous,
              people: [...previous.people, loaded.person],
              documents: [...previous.documents, ...loaded.cvs],
              versions: [...(previous.versions ?? []), ...loaded.versions],
            },
      );
      return true;
    },
    [state.people],
  );

  /** Opens a CV, reading its person's files first if they are not loaded yet. */
  const openCv = useCallback(
    async (cvId: string) => {
      const meta = listCvs(state).find((item) => item.id === cvId);
      if (!meta) return false;
      if (!(await loadPerson(meta.personId))) return false;
      setState((previous) => ({ ...previous, activeDocId: cvId }));
      return true;
    },
    [state, loadPerson],
  );

  /**
   * Runs work that replaces the library on disk, with autosave paused so an older state cannot
   * be written back over it, then reopens the library.
   */
  const replacing = useCallback(
    async (work: () => Promise<unknown>) => {
      savesPaused.current = true;
      window.clearTimeout(saveTimer.current);
      try {
        await work();
        pendingSave.current = null;
        clearJournal();
      } finally {
        savesPaused.current = false;
      }
      await open();
    },
    [open],
  );

  // ---- where the library is kept ----
  const storageActions = useMemo(
    () => ({
      reconnect: () => open({ askPermission: true }),
      useBrowserInstead: () => open({ useBrowser: true }),
      reload: () => open(),
      /** Copies everything into a folder the user picks (or opens the library already there). */
      chooseFolder: async (): Promise<string | null> => {
        const folder: FolderHandle | null = await pickFolder();
        if (!folder || !repo.current) return null;
        if (await folderHasLibrary(folder)) {
          const openExisting = window.confirm(
            `The folder "${folder.name}" already has a CV library. Open it? Your current data stays where it is. Cancel to keep using the current library.`,
          );
          if (!openExisting) return null;
          await useExistingFolder(folder);
          await open();
        } else {
          const from = repo.current;
          await replacing(() => moveLibrary(from, latestState.current, { kind: 'folder', folder }));
        }
        return folder.name;
      },
      moveToBrowser: async () => {
        const from = repo.current;
        if (!from) return;
        await replacing(() => moveLibrary(from, latestState.current, { kind: 'browser' }));
      },
      removeUnusedImages: async () => (repo.current ? repo.current.removeUnusedImages() : 0),
      /** The whole library with every person loaded (for backups). */
      everything: async () => (repo.current ? repo.current.loadEverything(state) : state),
      /** Replaces the whole library (restoring a backup), after the caller has confirmed. */
      replaceEverything: async (next: AppState) => {
        const target = repo.current;
        if (!target) return;
        await replacing(() => target.writeEverything(next));
      },
      listBackups: async () => (repo.current ? listBackups(repo.current.backend) : []),
      backupNow: () => backup('manual'),
      /** Writes unsaved changes, then backs up, before the Windows app installs a new version. */
      backupBeforeUpdate: async () => {
        const target = repo.current;
        if (target && pendingSave.current) {
          window.clearTimeout(saveTimer.current);
          await target.save(pendingSave.current);
          pendingSave.current = null;
          clearJournal();
        }
        return backup('before-update');
      },
      /** Puts the library back as it was in a backup (after backing up the current state). */
      restoreBackup: async (path: string) => {
        const target = repo.current;
        if (!target) return;
        await replacing(() => restoreBackup(target, latestState.current, path));
      },
      /** One portable file (images included) of a backup, for keeping somewhere else. */
      backupFile: async (path: string) => (repo.current ? backupAsLibrary(repo.current, path) : null),
      /** Deletes every person, CV and image in the library, then starts blank. */
      clearEverything: async (options: { withBackups?: boolean } = {}) => {
        const target = repo.current;
        if (!target) return;
        await replacing(async () => {
          await target.clear(options);
          await clearAppState();
          await target.writeEverything(createFreshState());
        });
      },
    }),
    [open, state, backup, replacing],
  );

  return {
    state,
    setState: useCallback((next: AppState | ((previous: AppState) => AppState)) => {
      setState((previous) => withOpenCv(typeof next === 'function' ? next(previous) : next));
    }, []),
    ready,
    saveState,
    storage,
    storageActions,
    historySize,
    undo,
    redo,
    clearHistory,
    doc,
    person,
    profile,
    cvCount,
    scope: effectiveScope,
    scopeLocked: cvCount <= 1,
    setScope,
    loadPerson,
    openCv,
    updateProfile,
    updatePerson,
    updateBasics,
    updateSummary,
    updateDoc,
    updateSection,
    updateEntry,
  };
}
