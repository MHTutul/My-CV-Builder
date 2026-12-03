import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { AUTH_CONFIG, EMULATOR_HOST, MAX_DEVICES, OFFLINE_GRACE_DAYS, isAllowedEmail } from './config';

/**
 * University sign-in: an email link (no password) to a @just.edu.bd address, then this device
 * is registered on the account. Google's servers enforce the email domain, the two-device limit
 * and the one-removal-per-week rule (firestore.rules); the app only asks and shows the answer.
 * Firebase is loaded only when sign-in is turned on, so the app stays small without it.
 */

type Firebase = {
  auth: Auth;
  db: Firestore;
  authApi: typeof import('firebase/auth');
  store: typeof import('firebase/firestore');
};

let loading: Promise<Firebase> | null = null;

export function firebase(): Promise<Firebase> {
  loading ??= (async () => {
    const [{ initializeApp }, authApi, store] = await Promise.all([
      import('firebase/app'),
      import('firebase/auth'),
      import('firebase/firestore'),
    ]);
    const app = initializeApp(AUTH_CONFIG);
    // Stays signed in across restarts and while offline.
    const auth = authApi.initializeAuth(app, {
      persistence: [authApi.indexedDBLocalPersistence, authApi.browserLocalPersistence],
    });
    const db = store.getFirestore(app);
    if (EMULATOR_HOST) {
      authApi.connectAuthEmulator(auth, `http://${EMULATOR_HOST}:9099`, { disableWarnings: true });
      store.connectFirestoreEmulator(db, EMULATOR_HOST, 8080);
    }
    return { auth, db, authApi, store };
  })();
  return loading;
}

// ---- this device ---------------------------------------------------------------------------------

const DEVICE_KEY = 'cv-studio-device-id';
const EMAIL_KEY = 'cv-studio-signin-email';
const ACCESS_KEY = 'cv-studio-access';

/** A random id for this browser on this computer, kept with the app's data. */
export function deviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

/** A readable name such as "Chrome on Windows", so the user can tell devices apart. */
export function deviceName(): string {
  const agent = navigator.userAgent;
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /OPR\//.test(agent)
      ? 'Opera'
      : /Firefox\//.test(agent)
        ? 'Firefox'
        : /Chrome\//.test(agent)
          ? 'Chrome'
          : /Safari\//.test(agent)
            ? 'Safari'
            : 'Browser';
  const system = /Android/.test(agent)
    ? 'Android'
    : /iPhone|iPad/.test(agent)
      ? 'iPhone/iPad'
      : /Windows/.test(agent)
        ? 'Windows'
        : /Mac OS X/.test(agent)
          ? 'Mac'
          : /CrOS/.test(agent)
            ? 'Chromebook'
            : /Linux/.test(agent)
              ? 'Linux'
              : 'computer';
  return `${browser} on ${system}`;
}

// ---- signing in ----------------------------------------------------------------------------------

export async function sendSignInLink(email: string): Promise<void> {
  const address = email.trim().toLowerCase();
  if (!isAllowedEmail(address)) throw new Error('not-allowed');
  const { auth, authApi } = await firebase();
  await authApi.sendSignInLinkToEmail(auth, address, {
    // The link brings the user back to this app.
    url: `${window.location.origin}${window.location.pathname}`,
    handleCodeInApp: true,
  });
  localStorage.setItem(EMAIL_KEY, address);
}

export function rememberedEmail(): string {
  return localStorage.getItem(EMAIL_KEY) || '';
}

export async function isSignInLink(link: string): Promise<boolean> {
  const { auth, authApi } = await firebase();
  return authApi.isSignInWithEmailLink(auth, link);
}

/** Finishes signing in from the emailed link (opened here, or pasted into the app). */
export async function completeSignIn(link: string, email: string): Promise<User> {
  const { auth, authApi } = await firebase();
  const result = await authApi.signInWithEmailLink(auth, email.trim().toLowerCase(), link);
  localStorage.removeItem(EMAIL_KEY);
  return result.user;
}

export async function watchUser(listener: (user: User | null) => void): Promise<() => void> {
  const { auth, authApi } = await firebase();
  return authApi.onAuthStateChanged(auth, listener);
}

export async function signOut(): Promise<void> {
  const { auth, authApi } = await firebase();
  localStorage.removeItem(ACCESS_KEY);
  await authApi.signOut(auth);
}

// ---- devices -------------------------------------------------------------------------------------

export interface RegisteredDevice {
  id: string;
  name: string;
  addedAt?: Date;
  lastSeen?: Date;
  thisDevice: boolean;
}

export type DeviceCheck =
  | { status: 'ok'; devices: RegisteredDevice[]; nextRemoval?: Date }
  | { status: 'limit'; devices: RegisteredDevice[]; nextRemoval?: Date }
  | { status: 'not-allowed' }
  | { status: 'offline-ok' }
  | { status: 'offline-expired' };

interface StoredAccount {
  email: string;
  devices: Record<string, { name?: string; addedAt?: { toDate(): Date }; lastSeen?: { toDate(): Date } }>;
  lastRemovalAt?: { toDate(): Date } | null;
}

function listDevices(account: StoredAccount | undefined): RegisteredDevice[] {
  const mine = deviceId();
  return Object.entries(account?.devices ?? {}).map(([id, value]) => ({
    id,
    name: value.name || 'Device',
    addedAt: value.addedAt?.toDate(),
    lastSeen: value.lastSeen?.toDate(),
    thisDevice: id === mine,
  }));
}

function nextRemoval(account: StoredAccount | undefined): Date | undefined {
  const last = account?.lastRemovalAt?.toDate();
  return last ? new Date(last.getTime() + 7 * 24 * 3600 * 1000) : undefined;
}

/** Remembers a successful check, so the app keeps working offline for a while. */
function rememberAccess(user: User) {
  localStorage.setItem(
    ACCESS_KEY,
    JSON.stringify({ uid: user.uid, device: deviceId(), checkedAt: Date.now() }),
  );
}

function offlineAccess(user: User): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(ACCESS_KEY) || 'null') as {
      uid?: string;
      device?: string;
      checkedAt?: number;
    } | null;
    return Boolean(
      saved &&
      saved.uid === user.uid &&
      saved.device === deviceId() &&
      Date.now() - (saved.checkedAt ?? 0) < OFFLINE_GRACE_DAYS * 24 * 3600 * 1000,
    );
  } catch {
    return false;
  }
}

const isPermissionError = (error: unknown) =>
  typeof error === 'object' && error !== null && (error as { code?: string }).code === 'permission-denied';

/**
 * Registers this device on the account when there is room, and reports the result. Without
 * internet, a recent successful check lets the app keep working.
 */
export async function checkThisDevice(user: User): Promise<DeviceCheck> {
  if (!navigator.onLine)
    return offlineAccess(user) ? { status: 'offline-ok' } : { status: 'offline-expired' };
  const { db, store } = await firebase();
  const ref = store.doc(db, 'accounts', user.uid);
  const id = deviceId();
  try {
    const snapshot = await store.getDoc(ref);
    const account = snapshot.exists() ? (snapshot.data() as StoredAccount) : undefined;
    const entry = { name: deviceName(), addedAt: store.serverTimestamp(), lastSeen: store.serverTimestamp() };
    if (!account) {
      await store.setDoc(ref, { email: (user.email || '').toLowerCase(), devices: { [id]: entry } });
    } else if (account.devices?.[id]) {
      // Seen again: refreshed at most once a day, to keep writes low.
      const seen = account.devices[id].lastSeen?.toDate().getTime() ?? 0;
      if (Date.now() - seen > 24 * 3600 * 1000)
        await store.updateDoc(ref, { [`devices.${id}.lastSeen`]: store.serverTimestamp() });
    } else if (Object.keys(account.devices ?? {}).length < MAX_DEVICES) {
      await store.updateDoc(ref, { [`devices.${id}`]: entry });
    } else {
      return { status: 'limit', devices: listDevices(account), nextRemoval: nextRemoval(account) };
    }
    rememberAccess(user);
    const fresh = await store.getDoc(ref);
    const data = fresh.data() as StoredAccount | undefined;
    return { status: 'ok', devices: listDevices(data), nextRemoval: nextRemoval(data) };
  } catch (error) {
    if (isPermissionError(error)) return { status: 'not-allowed' };
    // Network trouble: fall back to the recent check, as when offline.
    return offlineAccess(user) ? { status: 'offline-ok' } : { status: 'offline-expired' };
  }
}

/** Frees a device slot (allowed once every 7 days, enforced by the server). */
export async function removeDevice(user: User, id: string): Promise<void> {
  const { db, store } = await firebase();
  try {
    await store.updateDoc(store.doc(db, 'accounts', user.uid), {
      [`devices.${id}`]: store.deleteField(),
      lastRemovalAt: store.serverTimestamp(),
    });
  } catch (error) {
    if (isPermissionError(error)) throw new Error('A device can be removed only once every 7 days.');
    throw error;
  }
}
