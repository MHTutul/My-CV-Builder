import { useSyncExternalStore } from 'react';
import { desktop } from './desktop';

/**
 * Installing and updating CV Builder as an app.
 *
 * - Chrome and Edge (computers, Android) offer an install prompt, shown as an "Install app" button.
 * - iPhone and iPad have no prompt: the user adds the app from Safari's Share menu.
 * - After installing, every file is on the device, so the app works without internet.
 * - A new version installs in the background; the app offers to switch when the user is ready.
 */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaState {
  canInstall: boolean;
  installed: boolean;
  /** iPhone/iPad Safari: installing is done from the Share menu. */
  iosHint: boolean;
  updateReady: boolean;
  /** Text recognition can work without internet. */
  ocrOffline: boolean;
  offlineReady: boolean;
}

let state: PwaState = {
  canInstall: false,
  installed: false,
  iosHint: false,
  updateReady: false,
  ocrOffline: false,
  offlineReady: false,
};
let installEvent: InstallPromptEvent | null = null;
let registration: ServiceWorkerRegistration | null = null;
let reloadOnChange = false;
const listeners = new Set<() => void>();

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  Boolean((navigator as Navigator & { standalone?: boolean }).standalone);

function askForOcrFiles() {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return;
  worker.postMessage({ type: 'OCR_STATUS' });
  if (navigator.onLine) worker.postMessage({ type: 'CACHE_OCR' });
}

/** Called once at start-up (production builds only). */
export function startPwa() {
  // The Windows app has every file on the computer and updates itself; no service worker needed.
  const app = desktop();
  if (app) {
    set({ installed: true, offlineReady: true, ocrOffline: true });
    app.onUpdateReady(() => set({ updateReady: true }));
    return;
  }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone();
  set({ installed: standalone(), iosHint: ios });

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event as InstallPromptEvent;
    set({ canInstall: true });
  });
  window.addEventListener('appinstalled', () => {
    installEvent = null;
    set({ canInstall: false, installed: true });
  });

  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'OCR_STATUS') set({ ocrOffline: Boolean(event.data.ready) });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadOnChange) window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        registration = reg;
        const watch = (worker: ServiceWorker | null) => {
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller)
              set({ updateReady: true });
          });
        };
        if (reg.waiting && navigator.serviceWorker.controller) set({ updateReady: true });
        reg.addEventListener('updatefound', () => watch(reg.installing));
        // Look for a new version now and then while the app stays open.
        window.setInterval(() => void reg.update().catch(() => undefined), 60 * 60 * 1000);
        return navigator.serviceWorker.ready;
      })
      .then(() => {
        set({ offlineReady: true });
        // The OCR files are fetched in the background a little after start, when online.
        window.setTimeout(askForOcrFiles, 8000);
        window.setTimeout(
          () => navigator.serviceWorker.controller?.postMessage({ type: 'OCR_STATUS' }),
          60000,
        );
        window.addEventListener('online', askForOcrFiles);
      })
      .catch(() => {
        // Without a service worker the app still works online.
      });
  });
}

/** Shows the browser's install dialog. Returns true when the user installed the app. */
export async function installApp(): Promise<boolean> {
  if (!installEvent) return false;
  await installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  installEvent = null;
  set({ canInstall: false, installed: outcome === 'accepted' });
  return outcome === 'accepted';
}

/** Switches to the new version that is waiting (the page reloads). */
export function applyUpdate() {
  const app = desktop();
  if (app) {
    app.installUpdate();
    return;
  }
  const waiting = registration?.waiting;
  if (!waiting) {
    window.location.reload();
    return;
  }
  reloadOnChange = true;
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

export function usePwa(): PwaState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}
