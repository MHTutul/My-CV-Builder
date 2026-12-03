import { useCallback, useEffect, useRef, useState } from 'react';
import { createFreshState, normalizeState } from '../state';
import { loadAppState, saveAppState, saveAppStateNow } from '../storage';
import type { AppPreferences, AppState, CVEntry, CVSection, CvDocument, Profile } from '../types';

const HISTORY_LIMIT = 50;
/** Form edits closer together than this (for example typing a word) share one undo step. */
const HISTORY_GROUP_MS = 1000;
const SAVE_DELAY_MS = 250;

/**
 * Owns the workspace: loading it from the device, autosaving, undo/redo and the basic
 * update helpers. `savePreferences` is merged into every save but kept out of the undo
 * history, so switching language or level is never undone by Ctrl+Z.
 */
export function useWorkspace({
  savePreferences,
  onLoaded,
}: {
  savePreferences: AppPreferences;
  onLoaded?: (restored: AppState | null) => void;
}) {
  const [state, setState] = useState<AppState>(() => createFreshState());
  const [ready, setReady] = useState(false);
  const [saveState, setSaveState] = useState<'saving' | 'saved' | 'error'>('saved');
  const [historySize, setHistorySize] = useState({ undo: 0, redo: 0 });
  const undoStack = useRef<AppState[]>([]);
  const redoStack = useRef<AppState[]>([]);
  const previousState = useRef<AppState | null>(null);
  const restoringHistory = useRef(false);
  const lastHistoryPush = useRef(0);
  // False until the saved workspace has been applied. Loading replaces the blank starting state,
  // and that replacement must not become an undo step: undoing it would bring back the blank
  // sample workspace and autosave it over the user's CV.
  const historyArmed = useRef(false);
  const onLoadedRef = useRef(onLoaded);
  onLoadedRef.current = onLoaded;

  useEffect(() => {
    let cancelled = false;
    loadAppState()
      .then((saved) => {
        if (cancelled) return;
        const restored = normalizeState(saved);
        if (restored) setState(restored);
        onLoadedRef.current?.(restored);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready || !historyArmed.current || restoringHistory.current) {
      if (ready) historyArmed.current = true;
      restoringHistory.current = false;
      previousState.current = state;
      return;
    }
    if (previousState.current && previousState.current !== state) {
      const now = Date.now();
      // Only edits made from a form control are grouped (typing, sliders); a drag, click or
      // shortcut is always its own undo step, even straight after another change.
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
  /** Forgets every undo and redo step, e.g. after "Clear all data" so Undo cannot bring it back. */
  const clearHistory = useCallback(() => {
    undoStack.current = [];
    redoStack.current = [];
    restoringHistory.current = true;
    setHistorySize({ undo: 0, redo: 0 });
  }, []);
  const redo = useCallback(() => stepHistory(redoStack.current, undoStack.current), [stepHistory]);

  const { language, level } = savePreferences;
  // The newest state that has not been written yet, so it can be saved if the page closes.
  const pendingSave = useRef<AppState | null>(null);
  useEffect(() => {
    if (!ready) return;
    setSaveState('saving');
    const toSave = { ...state, preferences: { ...state.preferences, language, level } };
    pendingSave.current = toSave;
    const handle = window.setTimeout(() => {
      saveAppState(toSave)
        .then(() => {
          if (pendingSave.current === toSave) pendingSave.current = null;
          setSaveState('saved');
        })
        .catch(() => setSaveState('error'));
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(handle);
  }, [state, ready, language, level]);

  // Closing or hiding the tab right after an edit used to lose that edit (the delayed save
  // never ran). Write it synchronously instead.
  useEffect(() => {
    const flush = () => {
      if (pendingSave.current && saveAppStateNow(pendingSave.current)) pendingSave.current = null;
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

  const updateProfile = useCallback((updater: (profile: Profile) => Profile) => {
    setState((previous) => ({ ...previous, profile: updater(previous.profile) }));
  }, []);

  const updateBasics = useCallback(
    (key: keyof Profile['basics'], value: string) =>
      updateProfile((profile) => ({ ...profile, basics: { ...profile.basics, [key]: value } })),
    [updateProfile],
  );

  const updateSummary = useCallback(
    (value: string) => updateProfile((profile) => ({ ...profile, summary: value })),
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
      updateProfile((profile) => ({
        ...profile,
        sections: profile.sections.map((section) =>
          section.id === sectionId ? { ...section, ...patch } : section,
        ),
      })),
    [updateProfile],
  );

  const updateEntry = useCallback(
    (sectionId: string, entryId: string, patch: Partial<CVEntry>) =>
      updateProfile((profile) => ({
        ...profile,
        sections: profile.sections.map((section) =>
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

  return {
    state,
    setState,
    ready,
    saveState,
    historySize,
    undo,
    redo,
    clearHistory,
    updateProfile,
    updateBasics,
    updateSummary,
    updateDoc,
    updateSection,
    updateEntry,
  };
}
