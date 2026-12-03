/**
 * First-run registration: the app asks for an email address once, keeps it on this device and
 * sends it to the install list when the device is online. Sending is retried until the list
 * confirms it, so registering works offline too. Only the email address, a random install id
 * and a rough device type are sent; CVs never leave the device.
 */

const STORAGE_KEY = 'cv-studio-registration';

export interface Registration {
  email: string;
  /** Random id for this install, so the list can tell installs apart without tracking anyone. */
  installId: string;
  registeredAt: string;
  /** The email the install list last confirmed, when it has. */
  sentEmail?: string;
  sentAt?: string;
}

/** Where registrations are sent. Empty when the build has no install list configured. */
export function relayUrl(): string {
  return String(import.meta.env.VITE_INSTALL_RELAY_URL ?? '').trim();
}

/**
 * A practical email check: one @, a dotted domain, no spaces, commas or quotes, and no leading
 * character a spreadsheet would treat as a formula (the list is a CSV file).
 */
export function isValidEmail(value: string): boolean {
  const email = value.trim();
  return (
    email.length <= 254 &&
    /^[^\s@,;"'<>=+\-][^\s@,;"'<>]*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(
      email,
    )
  );
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadRegistration(): Registration | null {
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Registration>;
    if (typeof value.email !== 'string' || !isValidEmail(value.email)) return null;
    return {
      email: normalizeEmail(value.email),
      installId: typeof value.installId === 'string' && value.installId ? value.installId : newInstallId(),
      registeredAt: typeof value.registeredAt === 'string' ? value.registeredAt : new Date().toISOString(),
      sentEmail: typeof value.sentEmail === 'string' ? value.sentEmail : undefined,
      sentAt: typeof value.sentAt === 'string' ? value.sentAt : undefined,
    };
  } catch {
    return null;
  }
}

function saveRegistration(registration: Registration): void {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(registration));
  } catch {
    // Storage can be full or blocked; the screen asks again next time, which is harmless.
  }
}

function newInstallId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  );
}

/** Saves the email (first run, or a change in Settings) and returns the stored registration. */
export function register(email: string): Registration {
  if (!isValidEmail(email)) throw new Error('Enter a valid email address.');
  const previous = loadRegistration();
  const registration: Registration = {
    email: normalizeEmail(email),
    installId: previous?.installId ?? newInstallId(),
    registeredAt: previous?.registeredAt ?? new Date().toISOString(),
    sentEmail: previous?.sentEmail,
    sentAt: previous?.sentAt,
  };
  saveRegistration(registration);
  return registration;
}

export function isSent(registration: Registration): boolean {
  return registration.sentEmail === registration.email;
}

/** A rough, non-identifying device description for the list, such as "Android / installed app". */
export function deviceLabel(): string {
  const agent = globalThis.navigator?.userAgent ?? '';
  const system = /Android/i.test(agent)
    ? 'Android'
    : /iPhone|iPad|iPod/i.test(agent)
      ? 'iPhone/iPad'
      : /Windows/i.test(agent)
        ? 'Windows'
        : /Mac OS X|Macintosh/i.test(agent)
          ? 'Mac'
          : /CrOS/i.test(agent)
            ? 'ChromeOS'
            : /Linux/i.test(agent)
              ? 'Linux'
              : 'Other';
  if (globalThis.window?.cvStudioDesktop) return `${system} / desktop app`;
  const installed =
    globalThis.matchMedia?.('(display-mode: standalone)').matches ||
    (globalThis.navigator as (Navigator & { standalone?: boolean }) | undefined)?.standalone === true;
  return `${system} / ${installed ? 'installed app' : 'browser'}`;
}

let sending: Promise<boolean> | null = null;

/**
 * Sends the registration to the install list if it has not been confirmed yet. Returns true
 * once the list has it. Safe to call often: calls while one is running share it.
 */
export function sendRegistration(
  fetcher: typeof fetch = globalThis.fetch?.bind(globalThis),
): Promise<boolean> {
  if (sending) return sending;
  sending = (async () => {
    const registration = loadRegistration();
    if (!registration) return false;
    if (isSent(registration)) return true;
    const url = relayUrl();
    if (!url || !fetcher) return false;
    if (globalThis.navigator && globalThis.navigator.onLine === false) return false;
    try {
      const response = await fetcher(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: registration.email,
          installId: registration.installId,
          device: deviceLabel(),
        }),
      });
      if (!response.ok) return false;
      // The email may have been changed while this request was on its way.
      const current = loadRegistration();
      if (!current || current.email !== registration.email) return false;
      saveRegistration({ ...current, sentEmail: registration.email, sentAt: new Date().toISOString() });
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    sending = null;
  });
  return sending;
}

let watching = false;

/** Keeps trying to send a waiting registration: now, when online again, on return and every 10 minutes. */
export function keepSendingRegistration(): void {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  const attempt = () => void sendRegistration();
  attempt();
  window.addEventListener('online', attempt);
  // A busy or briefly unreachable list is tried again later; this does nothing once sent.
  window.setInterval(attempt, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') attempt();
  });
}
