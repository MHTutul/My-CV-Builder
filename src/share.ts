import { askText } from './modals/TextPrompt';
import { normalizeDocument, normalizeProfile } from './state';
import type { CvDocument, Profile } from './types';
import { decryptShareData, getOrderedSections } from './utils';

/**
 * The data put in a share link: only what this CV shows. Hidden sections and entries, entries
 * meant for other purposes, a photo turned off for this CV, and private working notes (cover
 * letter, statement of purpose, the pasted job post) are left out. "Hidden from the CV" must
 * also mean "not in the link".
 */
export function buildSharePayload(profile: Profile, doc: CvDocument, expiresAt?: string) {
  const sharedProfile: Profile = {
    id: profile.id,
    basics: {
      ...profile.basics,
      photoDataUrl: doc.showPhoto === false ? undefined : profile.basics.photoDataUrl,
    },
    summary: profile.summary,
    // Already filtered for this CV, with its CV-only rewrites applied.
    sections: getOrderedSections(profile, doc.purposeId, doc),
  };
  const sharedDoc: CvDocument = {
    ...doc,
    targetPost: '',
    coverLetter: undefined,
    statementOfPurpose: undefined,
    targetOrganization: undefined,
    targetRole: undefined,
    targetKeywords: undefined,
    entryOverrides: undefined,
  };
  return { profile: sharedProfile, document: sharedDoc, expiresAt };
}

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
    const passphrase = await askText({
      title: 'Password-protected CV',
      message:
        'The person who sent this link protected it with a password. Enter the password they gave you.',
      label: 'Password',
      secret: true,
      confirmLabel: 'Open CV',
    });
    if (!passphrase)
      throw new Error(
        'The shared CV was not opened because no password was entered. Open the link again and type the password the sender gave you.',
      );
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
