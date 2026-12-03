import { normalizeDocument, normalizeProfile } from './state';
import type { CvDocument, Profile } from './types';
import { decryptShareData } from './utils';

const SHARE_HASH = /(?:^#|&)cvshare(enc)?=([^&]+)/;

export function hasSharedCvInLocation(): boolean {
  return SHARE_HASH.test(window.location.hash);
}

/** Removes the share data from the address bar so it is not re-imported or bookmarked. */
export function clearSharedCvFromLocation() {
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
}

/**
 * Reads a CV shared in the page URL (#cvshare=… or the password-protected #cvshareenc=…).
 * Returns null when the URL has no shared CV. Throws an Error with a user-facing message
 * when the link is cancelled, expired, corrupted or incomplete.
 */
export async function readSharedCvFromLocation(): Promise<{ profile: Profile; document: CvDocument } | null> {
  const match = window.location.hash.match(SHARE_HASH);
  if (!match) return null;
  const encrypted = Boolean(match[1]);
  let decoded: string;
  try {
    const normalized = decodeURIComponent(match[2]).replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(normalized + '='.repeat((4 - (normalized.length % 4)) % 4));
    decoded = new TextDecoder().decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)));
  } catch {
    throw new Error('This shared CV link could not be decoded. Ask the sender for a project file instead.');
  }
  let payload: { profile?: unknown; document?: unknown; expiresAt?: string };
  if (encrypted) {
    const passphrase = window.prompt(
      'This CV link is password-protected. Enter the passphrase shared with you:',
    );
    if (!passphrase) throw new Error('Share import cancelled because no passphrase was entered.');
    payload = (await decryptShareData(JSON.parse(decoded) as string, passphrase)) as typeof payload;
  } else {
    payload = JSON.parse(decoded) as typeof payload;
  }
  if (payload.expiresAt && Date.now() > Date.parse(payload.expiresAt))
    throw new Error('This shared CV link has expired. Ask the sender for a new link.');
  const profile = normalizeProfile(payload.profile);
  const document = normalizeDocument(payload.document);
  if (!profile || !document)
    throw new Error('This shared CV link is incomplete. Ask the sender for a new link.');
  return { profile, document };
}
