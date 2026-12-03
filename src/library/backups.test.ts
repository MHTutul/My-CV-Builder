import { describe, expect, it } from 'vitest';
import { createInitialState } from '../data';
import { MemoryBackend } from './backends';
import {
  backupAsLibrary,
  backupsToRemove,
  createBackup,
  listBackups,
  restoreBackup,
  type BackupInfo,
} from './backups';
import { LibraryRepository } from './repository';

const PHOTO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

async function library() {
  const backend = new MemoryBackend();
  const repo = new LibraryRepository(backend);
  const state = createInitialState();
  state.people[0] = {
    ...state.people[0],
    basics: { ...state.people[0].basics, name: 'Rahima', photoDataUrl: PHOTO },
  };
  await repo.writeEverything(state);
  return { backend, repo, state: (await repo.load())! };
}

describe('automatic backups', () => {
  it('skips a backup when nothing changed, and keeps images out of backup files', async () => {
    const { backend, repo, state } = await library();
    expect(await createBackup(repo, state, 'open')).not.toBeNull();
    expect(await createBackup(repo, state, 'close')).toBeNull();
    const [only] = await listBackups(backend);
    expect(backend.files.get(only.path) as string).not.toContain('base64');
    const changed = { ...state, people: [{ ...state.people[0], summary: 'New' }] };
    expect(await createBackup(repo, changed, 'close')).not.toBeNull();
    expect(await listBackups(backend)).toHaveLength(2);
  });

  it('restores exactly, and first backs up the current state so a restore can be undone', async () => {
    const { backend, repo, state } = await library();
    await createBackup(repo, state, 'open');
    const [first] = await listBackups(backend);
    const changed = {
      ...state,
      people: [{ ...state.people[0], basics: { ...state.people[0].basics, name: 'Changed' } }],
    };
    await repo.save(changed);
    await restoreBackup(repo, changed, first.path);
    const reopened = (await new LibraryRepository(backend).load())!;
    expect(reopened.people[0].basics.name).toBe('Rahima');
    expect(reopened.people[0].basics.photoDataUrl).toBe(PHOTO);
    expect((await listBackups(backend)).some((item) => item.reason === 'before-restore')).toBe(true);
  });

  it('cleaning up images never removes one a backup needs', async () => {
    const { repo, state } = await library();
    await createBackup(repo, state, 'open');
    // The photo is removed from the person; only the backup still uses it.
    await repo.save({
      ...state,
      people: [{ ...state.people[0], basics: { ...state.people[0].basics, photoDataUrl: undefined } }],
    });
    expect(await repo.removeUnusedImages()).toBe(0);
  });

  it('can turn a backup into a portable file with images', async () => {
    const { backend, repo, state } = await library();
    await createBackup(repo, state, 'manual');
    const [item] = await listBackups(backend);
    const portable = await backupAsLibrary(repo, item.path);
    expect(portable.people[0].basics.photoDataUrl).toBe(PHOTO);
  });
});

describe('backup retention', () => {
  const now = Date.parse('2026-12-03T12:00:00Z');
  const backup = (hoursAgo: number): BackupInfo => ({
    path: `backups/${hoursAgo}.json`,
    createdAt: new Date(now - hoursAgo * 3600 * 1000).toISOString(),
    reason: 'close',
    people: 1,
    cvs: 1,
    bytes: 1000,
  });

  it('keeps the newest, then one per day, week and month, and drops the very old', () => {
    // A backup every 6 hours for two years.
    const all = Array.from({ length: 4 * 730 }, (_, index) => backup(index * 6));
    const removed = new Set(backupsToRemove(all, now));
    const kept = all.filter((item) => !removed.has(item.path));
    expect(kept.slice(0, 5).map((item) => item.path)).toEqual(all.slice(0, 5).map((item) => item.path));
    expect(kept.length).toBeGreaterThan(20);
    expect(kept.length).toBeLessThan(45);
    // Nothing older than about a year is kept.
    const oldest = Math.min(...kept.map((item) => Date.parse(item.createdAt)));
    expect(now - oldest).toBeLessThan(380 * 24 * 3600 * 1000);
  });

  it('never removes the newest backups, even over the size budget', () => {
    const huge = Array.from({ length: 8 }, (_, index) => ({ ...backup(index), bytes: 50 * 1024 * 1024 }));
    const removed = backupsToRemove(huge, now);
    expect(removed).not.toContain(huge[0].path);
    expect(removed).not.toContain(huge[4].path);
  });
});
