import { useState } from 'react';
import { downloadBlob, slugify } from '../../utils';
import { encryptSnapshot, encodeShareData } from '../../lib/crypto';
import { buildSharePayload } from '../../share';
import type { ToolTabProps } from '../toolTypes';
import { isDesktop, PUBLIC_APP_URL } from '../../desktop';

export function ShareTab({ profile, doc, onNotice }: ToolTabProps) {
  const [shareUrl, setShareUrl] = useState('');
  const [sharePassword, setSharePassword] = useState('');
  const [shareExpiry, setShareExpiry] = useState('');
  const generateShareLink = async () => {
    // End of the chosen day in the sender's own time zone (a "Z" here made links expire early or late).
    const expiresAt = shareExpiry ? new Date(`${shareExpiry}T23:59:59.999`).toISOString() : undefined;
    const payload = buildSharePayload(profile, doc, expiresAt);
    const encoded = sharePassword
      ? encodeShareData(await encryptSnapshot(payload, sharePassword))
      : encodeShareData(payload);
    const key = sharePassword ? 'cvshareenc' : 'cvshare';
    // From the Windows app the link must open the web app, which anyone can reach.
    const base = isDesktop()
      ? PUBLIC_APP_URL
      : `${window.location.origin}${window.location.pathname}${window.location.search}`;
    const url = `${base}#${key}=${encoded}`;
    setShareUrl(url);
    if (url.length > 12000)
      onNotice(
        'This share URL is very long. Export a project file or standalone portfolio instead for a more reliable handoff.',
      );
    else
      onNotice(
        sharePassword
          ? 'Password-protected share URL created. Send the passphrase separately; the CV is encrypted in the URL.'
          : 'Share URL created. Anyone with it can read the embedded CV data.',
      );
  };

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Portable share URL</h2>
            <p>
              Embeds the active CV in a URL fragment so the static app can open it without a server. Only what
              this CV shows is included: hidden entries, notes, cover letters and statements of purpose are
              left out.
            </p>
          </div>
          <span className="offline-badge">No account</span>
        </div>
        <div className="tool-form-grid top-gap">
          <label className="form-field">
            <span>Optional password</span>
            <input
              className="text-input"
              type="password"
              autoComplete="new-password"
              value={sharePassword}
              onChange={(event) => setSharePassword(event.target.value)}
              placeholder="Encrypt the share data"
            />
          </label>
          <label className="form-field">
            <span>Optional expiry date</span>
            <input
              className="text-input"
              type="date"
              value={shareExpiry}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(event) => setShareExpiry(event.target.value)}
            />
          </label>
        </div>
        <button className="button button-primary" onClick={() => void generateShareLink()}>
          Create share URL
        </button>
        {shareUrl && (
          <>
            <label className="form-field top-gap">
              <span>Share URL</span>
              <textarea className="text-area share-url-area" rows={4} readOnly value={shareUrl} />
            </label>
            <div className="tool-button-row">
              <button
                className="button button-light"
                onClick={() => {
                  void navigator.clipboard
                    ?.writeText(shareUrl)
                    .then(() => onNotice('Share URL copied.'))
                    .catch(() =>
                      onNotice('Copy was blocked by the browser. Select and copy the URL manually.'),
                    );
                }}
              >
                Copy URL
              </button>
              <button
                className="button button-light"
                onClick={() =>
                  downloadBlob(
                    new Blob([shareUrl], { type: 'text/plain;charset=utf-8' }),
                    `${slugify(doc.name)}-share-url.txt`,
                  )
                }
              >
                Save URL to file
              </button>
            </div>
          </>
        )}
        <p className="tool-warning">
          {sharePassword
            ? 'The CV data is encrypted with AES-GCM; send the passphrase through a separate channel. Expiry is enforced by this app and can be bypassed by someone who saves the data before expiry.'
            : 'Anyone with the URL can read the embedded CV data. Do not include national ID, passport numbers, private referee details or anything you do not want to share.'}{' '}
          Expiry is optional and there are no server-side view counts or access logs. For long CVs, use a
          project file instead.
        </p>
      </div>
      <div className="panel-card">
        <h2>What this static share mode does not provide</h2>
        <ul className="tool-list">
          <li>No server-side view analytics or guaranteed expiry enforcement.</li>
          <li>
            No server-side access controls; password protection and expiry are enforced by the app, not a
            hosting server.
          </li>
          <li>Large photos and long academic CVs may exceed practical URL limits.</li>
        </ul>
      </div>
    </div>
  );
}
