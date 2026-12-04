/**
 * The Windows app (Electron) loads the same web app and adds a small bridge through its preload
 * script. Everything here is a no-op in a browser.
 */

interface DesktopBridge {
  version: string;
  platform: string;
  /** Called when the window is about to close; the window waits (a few seconds at most). */
  onClosing: (handler: () => Promise<void>) => void;
  /** Called once a new version has been downloaded and can be installed. */
  onUpdateReady: (handler: (version: string) => void) => void;
  /** Closes the app (after the closing work) and installs the downloaded version. */
  installUpdate: () => void;
  /** Saves the page as a PDF (print layout) where the user chooses. False when cancelled. */
  savePdf?: (fileName: string) => Promise<boolean>;
  /** Lets the user pick a downloaded installer and checks it; null when cancelled. */
  chooseInstaller?: () => Promise<InstallerChoice | { error: string } | null>;
  /** Closes the app (saving first) and runs the chosen installer, which reopens the app. */
  runInstaller?: () => Promise<boolean>;
  /** Looks for a new version online now. */
  checkForUpdates?: () => Promise<'latest' | 'downloading' | 'ready' | 'offline' | 'unavailable'>;
}

export interface InstallerChoice {
  fileName: string;
  version: string | null;
  current: string;
  /** The same version as the one installed (a repair). */
  same: boolean;
}

declare global {
  interface Window {
    cvStudioDesktop?: DesktopBridge;
  }
}

export function desktop(): DesktopBridge | undefined {
  return typeof window === 'undefined' ? undefined : window.cvStudioDesktop;
}

export const isDesktop = (): boolean => Boolean(desktop());

/** Where the web app lives; links meant for other people point here, not into the Windows app. */
export const PUBLIC_APP_URL = 'https://mhtutul.github.io/My-CV-Builder/';

const closingTasks = new Set<() => Promise<unknown>>();
let listening = false;

/**
 * Work that must finish before the Windows app closes (saving, the closing backup). In a browser
 * the page's own pagehide handling covers this.
 */
export function onAppClosing(task: () => Promise<unknown>): () => void {
  const bridge = desktop();
  if (!bridge) return () => undefined;
  closingTasks.add(task);
  if (!listening) {
    listening = true;
    bridge.onClosing(async () => {
      await Promise.allSettled([...closingTasks].map((run) => run()));
    });
  }
  return () => closingTasks.delete(task);
}
