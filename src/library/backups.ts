import { SCHEMA_VERSION, normalizeState } from '../state';
import type { AppState } from '../types';
import type { LibraryBackend } from './backends';
import type { LibraryRepository } from './repository';

/**
 * Automatic backups of the whole library.
 *
 * A backup is written when the app opens (so the state at the last close is always kept), when
 * it is closed or hidden, and every half hour while someone works. A backup identical to the
 * newest one is not written again. Images are not copied into backups: they stay in the shared
 * image store (each image once), so a backup costs only a few kilobytes of text.
 *
 * Old backups are thinned out instead of piling up: the newest few are all kept, then one per
 * day for two weeks, one per week for two months and one per month for a year, within a size
 * budget. The newest backups are never removed, whatever the budget.
 */

export type BackupReason = 'open' | 'close' | 'timer' | 'manual' | 'before-restore' | 'before-update';

export interface BackupInfo {
  path: string;
  createdAt: string;
  reason: BackupReason;
  people: number;
  cvs: number;
  bytes: number;
}

interface BackupFile {
  app: 'CV Studio backup';
  schemaVersion: number;
  createdAt: string;
  reason: BackupReason;
  /** Fingerprint of the content, to skip writing a backup identical to the previous one. */
  fingerprint: string;
  people: number;
  cvs: number;
  /** The library's text files exactly as stored (images are referenced, not copied). */
  files: Record<string, unknown>;
}

const RECORD_DIRS = ['people', 'cvs', 'versions'];
const INDEX = 'library.json';

const DIR = 'backups';
const KEEP_NEWEST = 5;
const DAILY_DAYS = 14;
const WEEKLY_WEEKS = 8;
const MONTHLY_MONTHS = 12;
/** Text only (images are shared), so this holds hundreds of typical libraries' backups. */
const BUDGET_BYTES = 80 * 1024 * 1024;
const DAY = 24 * 60 * 60 * 1000;

const fileName = (date: Date) => `${DIR}/${date.toISOString().replace(/[:.]/g, '-')}.json`;

function fingerprint(text: string): string {
  // FNV-1a, enough to tell whether anything changed since the previous backup.
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1)
    hash = Math.imul(hash ^ text.charCodeAt(index), 0x01000193) >>> 0;
  return `${hash.toString(16)}-${text.length}`;
}

async function readInfo(
  backend: LibraryBackend,
  path: string,
): Promise<(BackupInfo & { fingerprint: string }) | null> {
  try {
    const raw = (await backend.readJson(path)) as Partial<BackupFile> | null;
    if (!raw || raw.app !== 'CV Studio backup' || !raw.createdAt) return null;
    return {
      path,
      createdAt: raw.createdAt,
      reason: raw.reason ?? 'manual',
      people: raw.people ?? 0,
      cvs: raw.cvs ?? 0,
      bytes: JSON.stringify(raw).length,
      fingerprint: raw.fingerprint ?? '',
    };
  } catch {
    return null;
  }
}

/** Every readable backup, newest first. */
export async function listBackups(backend: LibraryBackend): Promise<BackupInfo[]> {
  const infos = await Promise.all((await backend.list(DIR)).map((path) => readInfo(backend, path)));
  return infos
    .filter((info): info is BackupInfo & { fingerprint: string } => Boolean(info))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ fingerprint: _fingerprint, ...info }) => info);
}

/**
 * Which backups to keep. The newest KEEP_NEWEST are always kept; older ones are kept when they
 * are the newest of their day (two weeks), week (two months) or month (a year); then the
 * oldest of the rest go first until the total fits the size budget.
 */
export function backupsToRemove(backups: BackupInfo[], now = Date.now()): string[] {
  const sorted = [...backups].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const keep = new Set(sorted.slice(0, KEEP_NEWEST).map((item) => item.path));
  const seen = new Set<string>();
  for (const item of sorted) {
    const time = Date.parse(item.createdAt);
    const age = now - time;
    const date = new Date(time);
    let bucket = '';
    if (age <= DAILY_DAYS * DAY) bucket = `d${date.toISOString().slice(0, 10)}`;
    else if (age <= WEEKLY_WEEKS * 7 * DAY) bucket = `w${Math.floor(time / (7 * DAY))}`;
    else if (age <= MONTHLY_MONTHS * 31 * DAY) bucket = `m${date.toISOString().slice(0, 7)}`;
    if (bucket && !seen.has(bucket)) {
      seen.add(bucket);
      keep.add(item.path);
    }
  }
  let total = sorted.filter((item) => keep.has(item.path)).reduce((sum, item) => sum + item.bytes, 0);
  const kept = sorted.filter((item) => keep.has(item.path));
  for (const item of [...kept].reverse()) {
    if (total <= BUDGET_BYTES) break;
    if (sorted.indexOf(item) < KEEP_NEWEST) break;
    keep.delete(item.path);
    total -= item.bytes;
  }
  return sorted.filter((item) => !keep.has(item.path)).map((item) => item.path);
}

/** The library's current files, after any pending changes have been saved. */
async function currentFiles(repo: LibraryRepository, state: AppState): Promise<Record<string, unknown>> {
  await repo.save(state);
  const paths = [INDEX];
  for (const directory of RECORD_DIRS) paths.push(...(await repo.backend.list(directory)));
  const files: Record<string, unknown> = {};
  for (const path of paths) {
    const value = await repo.backend.readJson(path).catch(() => null);
    if (value !== null) files[path] = value;
  }
  return files;
}

/** What counts as a change: content, not which CV was open or when the list was saved. */
function contentPrint(files: Record<string, unknown>): string {
  const index = files[INDEX] as Record<string, unknown> | undefined;
  const stable: Record<string, unknown> = {
    ...files,
    [INDEX]: index && { ...index, savedAt: undefined, activeDocId: undefined, preferences: undefined },
  };
  return fingerprint(
    Object.keys(stable)
      .sort()
      .map((path) => `${path}:${JSON.stringify(stable[path])}`)
      .join('|'),
  );
}

/**
 * Writes a backup of the whole library unless nothing changed since the newest one.
 * Returns the new backup, or null when it was skipped.
 */
export async function createBackup(
  repo: LibraryRepository,
  state: AppState,
  reason: BackupReason,
): Promise<BackupInfo | null> {
  const files = await currentFiles(repo, state);
  if (!files[INDEX]) return null;
  const print = contentPrint(files);
  const existing = await Promise.all(
    (await repo.backend.list(DIR)).map((path) => readInfo(repo.backend, path)),
  );
  const newest = existing
    .filter((info): info is BackupInfo & { fingerprint: string } => Boolean(info))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (newest && newest.fingerprint === print && reason !== 'manual') return null;
  const now = new Date();
  const count = (prefix: string) => Object.keys(files).filter((path) => path.startsWith(`${prefix}/`)).length;
  const file: BackupFile = {
    app: 'CV Studio backup',
    schemaVersion: SCHEMA_VERSION,
    createdAt: now.toISOString(),
    reason,
    fingerprint: print,
    people: count('people'),
    cvs: count('cvs'),
    files,
  };
  const path = fileName(now);
  await repo.backend.writeJson(path, file);
  const all = await listBackups(repo.backend);
  for (const old of backupsToRemove(all, now.getTime())) await repo.backend.remove(old);
  return {
    path,
    createdAt: file.createdAt,
    reason,
    people: file.people,
    cvs: file.cvs,
    bytes: JSON.stringify(file).length,
  };
}

async function readBackupFile(repo: LibraryRepository, path: string): Promise<BackupFile> {
  const raw = (await repo.backend.readJson(path)) as BackupFile | null;
  if (!raw || raw.app !== 'CV Studio backup' || !raw.files || typeof raw.files !== 'object')
    throw new Error(
      'This backup could not be read. Choose another backup file, or a newer one from People & data → Automatic backups.',
    );
  return raw;
}

/**
 * Puts the library back as it was in a backup. A backup of the current state is written first,
 * so a restore can itself be undone. The library must be reopened afterwards.
 */
export async function restoreBackup(repo: LibraryRepository, state: AppState, path: string): Promise<void> {
  const backup = await readBackupFile(repo, path);
  await createBackup(repo, state, 'before-restore');
  await repo.clear();
  // Records first, the list last, as in a normal save.
  const paths = Object.keys(backup.files).sort((a, b) => Number(a === INDEX) - Number(b === INDEX));
  for (const file of paths) await repo.backend.writeJson(file, backup.files[file]);
}

/** The library in a backup as one portable file (images included), for saving elsewhere. */
export async function backupAsLibrary(repo: LibraryRepository, path: string): Promise<AppState> {
  const { files } = await readBackupFile(repo, path);
  const index = (files[INDEX] ?? {}) as Record<string, unknown>;
  const pick = (prefix: string) =>
    Object.entries(files)
      .filter(([file]) => file.startsWith(`${prefix}/`))
      .map(([, value]) => value);
  const problems: string[] = [];
  const raw = await repo.assets.fromStorable(
    {
      schemaVersion: SCHEMA_VERSION,
      people: pick('people'),
      documents: pick('cvs'),
      versions: pick('versions'),
      catalog: { people: [], cvs: [] },
      activeDocId: index.activeDocId,
      applications: index.applications,
      savedTemplates: index.savedTemplates,
      preferences: index.preferences,
    },
    problems,
  );
  const state = normalizeState(raw);
  if (!state)
    throw new Error(
      'This backup is damaged and cannot be opened. Choose another backup, or an older one from People & data → Automatic backups.',
    );
  return state;
}

/** Copies backups (and the images they use) to another place when the library moves. */
export async function copyBackups(from: LibraryRepository, to: LibraryRepository): Promise<void> {
  for (const path of await from.backend.list(DIR)) {
    const raw = await from.backend.readJson(path).catch(() => null);
    if (!raw) continue;
    // Through the image stores, so the new place gets every image the backup refers to.
    const problems: string[] = [];
    await to.backend.writeJson(
      path,
      await to.assets.toStorable(await from.assets.fromStorable(raw, problems)),
    );
  }
}

/**
 * Asks the browser not to clear this app's storage when the device runs low on space.
 * Installed apps are usually granted this. Returns whether storage is protected.
 */
export async function protectStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
