/**
 * Where the library's files live. Every backend stores the same small files:
 *
 *   library.json          list of people and CVs, applications, templates, preferences
 *   people/<id>.json      one person's shared details (stored once for all their CVs)
 *   cvs/<id>.json         one CV: its design and only what it changes
 *   versions/<id>.json    a frozen copy (checkpoint or a CV as it was sent)
 *   assets/<hash>.<ext>   each image once, however many CVs use it
 *
 * The folder backend writes them as real files in a folder the user picks, readable and
 * editable outside the app. The browser backend keeps the same layout in IndexedDB for browsers
 * that cannot open folders (Firefox, Safari, phones).
 */
export interface LibraryBackend {
  kind: 'folder' | 'browser' | 'memory';
  /** Shown to the user, e.g. the folder name. */
  label: string;
  readJson(path: string): Promise<unknown | null>;
  writeJson(path: string, value: unknown): Promise<void>;
  readBlob(path: string): Promise<Blob | null>;
  writeBlob(path: string, blob: Blob): Promise<void>;
  remove(path: string): Promise<void>;
  /** Paths of the files directly inside a directory, e.g. list('people') → ['people/a.json']. */
  list(directory: string): Promise<string[]>;
}

/** Raised when a stored file exists but cannot be read (for example it was edited by hand). */
export class UnreadableFileError extends Error {
  constructor(public path: string) {
    super(`The file ${path} could not be read. If it was edited by hand, check that it is valid JSON.`);
  }
}

const parseJson = (path: string, text: string) => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new UnreadableFileError(path);
  }
};

// ---- memory (tests) ---------------------------------------------------------------------------

export class MemoryBackend implements LibraryBackend {
  kind = 'memory' as const;
  label = 'Memory';
  files = new Map<string, string | Blob>();
  async readJson(path: string) {
    const value = this.files.get(path);
    return typeof value === 'string' ? parseJson(path, value) : null;
  }
  async writeJson(path: string, value: unknown) {
    this.files.set(path, JSON.stringify(value, null, 2));
  }
  async readBlob(path: string) {
    const value = this.files.get(path);
    return value instanceof Blob ? value : null;
  }
  async writeBlob(path: string, blob: Blob) {
    this.files.set(path, blob);
  }
  async remove(path: string) {
    this.files.delete(path);
  }
  async list(directory: string) {
    return [...this.files.keys()].filter(
      (path) => path.startsWith(`${directory}/`) && !path.slice(directory.length + 1).includes('/'),
    );
  }
}

// ---- browser (IndexedDB) ------------------------------------------------------------------------

const DB_NAME = 'cv-studio-library';
const FILES = 'files';
const SETTINGS = 'settings';

function openLibraryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser cannot store data (IndexedDB is unavailable).'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES);
      if (!db.objectStoreNames.contains(SETTINGS)) db.createObjectStore(SETTINGS);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open browser storage.'));
    request.onblocked = () => reject(new Error('Close other CV Builder tabs and reload this one.'));
  });
}

async function withStore<T>(
  store: string,
  mode: IDBTransactionMode,
  run: (objects: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await openLibraryDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = run(tx.objectStore(store));
      let result: T | undefined;
      if (request) request.onsuccess = () => (result = request.result);
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () =>
        reject(tx.error || new Error('Browser storage refused the change (it may be full).'));
    });
  } finally {
    db.close();
  }
}

export class BrowserBackend implements LibraryBackend {
  kind = 'browser' as const;
  label = 'This browser';
  async readJson(path: string) {
    const value = await withStore<unknown>(FILES, 'readonly', (store) => store.get(path));
    return typeof value === 'string' ? parseJson(path, value) : null;
  }
  async writeJson(path: string, value: unknown) {
    const text = JSON.stringify(value);
    await withStore(FILES, 'readwrite', (store) => {
      store.put(text, path);
    });
  }
  async readBlob(path: string) {
    const value = await withStore<unknown>(FILES, 'readonly', (store) => store.get(path));
    return value instanceof Blob ? value : null;
  }
  async writeBlob(path: string, blob: Blob) {
    await withStore(FILES, 'readwrite', (store) => {
      store.put(blob, path);
    });
  }
  async remove(path: string) {
    await withStore(FILES, 'readwrite', (store) => {
      store.delete(path);
    });
  }
  async list(directory: string) {
    const keys =
      (await withStore<IDBValidKey[]>(FILES, 'readonly', (store) =>
        store.getAllKeys(IDBKeyRange.bound(`${directory}/`, `${directory}/￿`)),
      )) || [];
    return keys.map(String).filter((path) => !path.slice(directory.length + 1).includes('/'));
  }
}

// ---- folder on this computer (File System Access API) -------------------------------------------

type PermissionMode = { mode: 'readwrite' };
/** The parts of the File System Access API not yet in TypeScript's DOM types. */
export type FolderHandle = FileSystemDirectoryHandle & {
  queryPermission?: (options: PermissionMode) => Promise<PermissionState>;
  requestPermission?: (options: PermissionMode) => Promise<PermissionState>;
  values?: () => AsyncIterable<FileSystemHandle>;
};

/** True in browsers that can save to a folder the user picks (Chrome and Edge on computers). */
export function canUseFolders(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

/** Asks the user to choose a folder. Returns null when they cancel. */
export async function pickFolder(): Promise<FolderHandle | null> {
  const picker = (
    window as Window & {
      showDirectoryPicker?: (options: { id?: string; mode?: string }) => Promise<FolderHandle>;
    }
  ).showDirectoryPicker;
  if (!picker) throw new Error('This browser cannot save to a folder. Use Chrome or Edge on a computer.');
  try {
    return await picker({ id: 'cv-studio-library', mode: 'readwrite' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null;
    throw error;
  }
}

/** Whether the app may still read and write the folder; browsers ask again after a restart. */
export async function folderPermission(handle: FolderHandle, ask: boolean): Promise<PermissionState> {
  const options: PermissionMode = { mode: 'readwrite' };
  if (!handle.queryPermission) return 'granted';
  const current = await handle.queryPermission(options);
  if (current === 'granted' || !ask || !handle.requestPermission) return current;
  return handle.requestPermission(options);
}

export class FolderBackend implements LibraryBackend {
  kind = 'folder' as const;
  label: string;
  constructor(private root: FolderHandle) {
    this.label = root.name;
  }
  private async directory(parts: string[], create: boolean): Promise<FileSystemDirectoryHandle | null> {
    let current: FileSystemDirectoryHandle = this.root;
    for (const part of parts) {
      try {
        current = await current.getDirectoryHandle(part, { create });
      } catch (error) {
        if (!create && error instanceof DOMException && error.name === 'NotFoundError') return null;
        throw error;
      }
    }
    return current;
  }
  private async file(path: string, create: boolean): Promise<FileSystemFileHandle | null> {
    const parts = path.split('/');
    const name = parts.pop()!;
    const directory = await this.directory(parts, create);
    if (!directory) return null;
    try {
      return await directory.getFileHandle(name, { create });
    } catch (error) {
      if (!create && error instanceof DOMException && error.name === 'NotFoundError') return null;
      throw error;
    }
  }
  private async write(path: string, data: Blob | string) {
    const handle = await this.file(path, true);
    // The browser writes to a temporary file and swaps it in on close, so a file is never half-written.
    const writable = await handle!.createWritable();
    try {
      await writable.write(data);
    } finally {
      await writable.close();
    }
  }
  async readJson(path: string) {
    const handle = await this.file(path, false);
    if (!handle) return null;
    return parseJson(path, await (await handle.getFile()).text());
  }
  async writeJson(path: string, value: unknown) {
    // Indented, so the files are easy to read and edit by hand.
    await this.write(path, JSON.stringify(value, null, 2));
  }
  async readBlob(path: string) {
    const handle = await this.file(path, false);
    return handle ? handle.getFile() : null;
  }
  async writeBlob(path: string, blob: Blob) {
    await this.write(path, blob);
  }
  async remove(path: string) {
    const parts = path.split('/');
    const name = parts.pop()!;
    const directory = await this.directory(parts, false);
    try {
      await directory?.removeEntry(name);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
    }
  }
  async list(directoryPath: string) {
    const directory = (await this.directory(directoryPath.split('/'), false)) as FolderHandle | null;
    if (!directory?.values) return [];
    const paths: string[] = [];
    for await (const entry of directory.values())
      if (entry.kind === 'file') paths.push(`${directoryPath}/${entry.name}`);
    return paths;
  }
}

// ---- which backend is in use ----------------------------------------------------------------------

export interface StorageSettings {
  backend: 'browser' | 'folder';
  folder?: FolderHandle;
  /** Set once the old single-record workspace has been copied into the library. */
  legacyMigrated?: boolean;
}

export async function readStorageSettings(): Promise<StorageSettings> {
  try {
    const value = await withStore<StorageSettings>(SETTINGS, 'readonly', (store) => store.get('storage'));
    return value?.backend ? value : { backend: 'browser' };
  } catch {
    return { backend: 'browser' };
  }
}

export async function writeStorageSettings(settings: StorageSettings): Promise<void> {
  await withStore(SETTINGS, 'readwrite', (store) => {
    store.put(settings, 'storage');
  });
}
