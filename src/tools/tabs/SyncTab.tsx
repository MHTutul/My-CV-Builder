import { useState } from 'react';
import { normalizeState } from '../../state';
import { createProjectSnapshot } from '../../utils';
import { encryptSnapshot, decryptSnapshot } from '../../lib/crypto';
import type { ToolTabProps } from '../toolTypes';

export function SyncTab({ library, onNotice }: ToolTabProps) {
  const [syncToken, setSyncToken] = useState('');
  const [syncPassphrase, setSyncPassphrase] = useState('');
  const [gistId, setGistId] = useState('');
  const [syncBusy, setSyncBusy] = useState(false);
  const syncToGist = async () => {
    if (!syncToken.trim() || !syncPassphrase) {
      onNotice('Enter a GitHub token and a strong encryption passphrase.');
      return;
    }
    setSyncBusy(true);
    try {
      const encrypted = await encryptSnapshot(
        createProjectSnapshot(await library.everything()),
        syncPassphrase,
      );
      const payload = {
        description: 'Encrypted CV Builder device sync',
        public: false,
        files: { 'cv-studio-sync.enc.json': { content: encrypted } },
      };
      const response = await fetch(
        gistId.trim()
          ? `https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`
          : 'https://api.github.com/gists',
        {
          method: gistId.trim() ? 'PATCH' : 'POST',
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${syncToken.trim()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()) as { id?: string; html_url?: string; message?: string };
      if (!response.ok || !result.id)
        throw new Error(result.message || `Cloud sync failed (${response.status}).`);
      setGistId(result.id);
      onNotice(
        `Encrypted backup synced to private Gist ${result.id}. Save the Gist ID and passphrase somewhere safe.`,
      );
    } catch (error) {
      onNotice(error instanceof Error ? error.message : 'Cloud sync failed.');
    } finally {
      setSyncBusy(false);
    }
  };
  const syncFromGist = async () => {
    if (!syncToken.trim() || !syncPassphrase || !gistId.trim()) {
      onNotice('Enter the Gist ID, GitHub token and encryption passphrase.');
      return;
    }
    if (
      !window.confirm(
        'Download and decrypt this Gist, then replace your whole CV library with it? Download a backup of your current library first if needed.',
      )
    )
      return;
    setSyncBusy(true);
    try {
      const response = await fetch(`https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`, {
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${syncToken.trim()}` },
      });
      const gist = (await response.json()) as {
        files?: Record<string, { content?: string }>;
        message?: string;
      };
      if (!response.ok) throw new Error(gist.message || `Cloud sync read failed (${response.status}).`);
      const content = gist.files?.['cv-studio-sync.enc.json']?.content;
      if (!content) throw new Error('The Gist does not contain cv-studio-sync.enc.json.');
      const imported = await decryptSnapshot(content, syncPassphrase);
      const restored = normalizeState(imported);
      if (!restored)
        throw new Error(
          'The synced backup is incomplete, so it was not opened. Upload a fresh copy from the other device and try again.',
        );
      await library.replaceEverything(restored);
      onNotice('Encrypted workspace downloaded and decrypted on this device.');
    } catch (error) {
      onNotice(
        error instanceof Error
          ? `${error.message} A wrong passphrase also causes decryption to fail.`
          : 'Cloud sync failed.',
      );
    } finally {
      setSyncBusy(false);
    }
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Encrypted cloud sync using a private GitHub Gist</h2>
            <p>
              Your workspace is encrypted in the browser before upload. The passphrase is never sent to
              GitHub.
            </p>
          </div>
          <span className="offline-badge">AES-GCM</span>
        </div>
        <label className="form-field">
          <span>GitHub personal access token (gist permission)</span>
          <input
            className="text-input"
            type="password"
            autoComplete="off"
            value={syncToken}
            onChange={(event) => setSyncToken(event.target.value)}
            placeholder="Token held only in this tab"
          />
        </label>
        <label className="form-field">
          <span>Encryption passphrase</span>
          <input
            className="text-input"
            type="password"
            autoComplete="new-password"
            value={syncPassphrase}
            onChange={(event) => setSyncPassphrase(event.target.value)}
            placeholder="Use a strong, unique passphrase"
          />
        </label>
        <label className="form-field">
          <span>Private Gist ID (leave blank to create a new one)</span>
          <input
            className="text-input"
            value={gistId}
            onChange={(event) => setGistId(event.target.value)}
            placeholder="Paste saved Gist ID for later sync"
          />
        </label>
        <div className="tool-button-row">
          <button className="button button-primary" disabled={syncBusy} onClick={() => void syncToGist()}>
            {syncBusy ? 'Working…' : 'Encrypt and upload backup'}
          </button>
          <button className="button button-light" disabled={syncBusy} onClick={() => void syncFromGist()}>
            {syncBusy ? 'Working…' : 'Download and decrypt backup'}
          </button>
        </div>
        <p className="tool-warning">
          Requires a GitHub token with gist permission and an internet connection. Save both the Gist ID and
          passphrase securely. If you lose the passphrase, the encrypted backup cannot be recovered. The token
          is not stored by CV Builder; it remains in this tab’s memory until refreshed.
        </p>
      </div>
      <div className="panel-card">
        <h2>What gets uploaded?</h2>
        <p>
          Only an AES-GCM encrypted project snapshot is sent. The filename and generic Gist description are
          visible to GitHub. A private Gist is not end-to-end encrypted by GitHub itself; encryption here is
          client-side, and you are responsible for protecting the passphrase and token.
        </p>
      </div>
    </div>
  );
}
