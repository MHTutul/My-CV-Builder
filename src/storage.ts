import type { AppState } from './types';

const DB_NAME = 'cv-studio-local';
const STORE_NAME = 'workspace';
const RECORD_KEY = 'current-state';
const FALLBACK_KEY = 'cv-studio-state-v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local storage'));
  });
}

/** A saved workspace with the time it was written, so the newest copy wins on load. */
type StoredState = AppState & { savedAt?: string };

function readFallback(): StoredState | null {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as StoredState) : null;
  } catch {
    return null;
  }
}

/**
 * Loads the newest saved copy. The localStorage copy can be newer than IndexedDB when an
 * IndexedDB write failed, or when the page was closed before an IndexedDB write finished.
 */
export async function loadAppState(): Promise<AppState | null> {
  let stored: StoredState | null = null;
  try {
    const db = await openDatabase();
    stored = await new Promise<StoredState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const request = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      request.onsuccess = () => resolve((request.result as StoredState | undefined) || null);
      request.onerror = () => reject(request.error);
    });
    db.close();
  } catch {
    // Fall back to localStorage for private browsing modes without IndexedDB.
  }
  const fallback = readFallback();
  if (fallback && (!stored || (fallback.savedAt || '') > (stored.savedAt || ''))) return fallback;
  return stored;
}

/**
 * Synchronous last-chance save used when the page is being closed: an IndexedDB write started
 * then may never finish. Returns false when the browser refused (for example storage is full).
 */
export function saveAppStateNow(state: AppState): boolean {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify({ ...state, savedAt: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}

export async function saveAppState(state: AppState): Promise<void> {
  const record: StoredState = { ...state, savedAt: new Date().toISOString() };
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Save was interrupted'));
    });
    db.close();
    // IndexedDB now holds the newest copy; an older fallback copy must not win on next load.
    localStorage.removeItem(FALLBACK_KEY);
  } catch {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(record));
  }
}

export async function clearAppState(): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Best-effort fallback cleanup below.
  }
  localStorage.removeItem(FALLBACK_KEY);
}
