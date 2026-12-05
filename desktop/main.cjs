// CV Builder for Windows: the web app in its own window, fully offline, updating itself.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, screen, shell } = require('electron');
const { writeFile } = require('node:fs/promises');
const { existsSync, statSync, openSync, readSync, closeSync } = require('node:fs');
const { spawn } = require('node:child_process');
const { join, normalize, sep } = require('node:path');
const { pathToFileURL } = require('node:url');

// The app was called CV Studio before. Its saved data (CVs, settings, backups) stays in the
// folder with the old name, so renaming the program does not lose anything. This must run
// before anything else uses that folder.
app.setPath('userData', join(app.getPath('appData'), 'CV Studio'));

const SCHEME = 'app';
const ORIGIN = `${SCHEME}://cv-studio`;
const ROOT = join(__dirname, 'app');
const CLOSE_WAIT_MS = 8000;

/** "2.10.1" > "2.9.0": compares version numbers part by part. */
function compareVersions(a, b) {
  const pa = String(a)
    .split('.')
    .map((part) => parseInt(part, 10) || 0);
  const pb = String(b)
    .split('.')
    .map((part) => parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(pa.length, pb.length); index += 1) {
    const diff = (pa[index] || 0) - (pb[index] || 0);
    if (diff) return Math.sign(diff);
  }
  return 0;
}

/** A Windows program file starts with the letters MZ. */
function isWindowsProgram(path) {
  try {
    const handle = openSync(path, 'r');
    const head = Buffer.alloc(2);
    readSync(handle, head, 0, 2, 0);
    closeSync(handle);
    return head.toString('latin1') === 'MZ';
  } catch {
    return false;
  }
}

// A proper origin (not file://) so storage, folders and workers behave as on the web.
protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

// WebGPU is not used, and its shader compiler is left out of the installer to keep it small.
app.commandLine.appendSwitch('disable-features', 'WebGPU');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win = null;
  let closeReady = false;
  let closing = false;
  let installAfterClose = false;
  let downloadedVersion = null;
  let updater = null;
  /** An installer the user picked; it runs after the window has saved and closed. */
  let chosenInstaller = null;
  let runInstallerOnQuit = false;

  const isWebLink = (url) => /^(https?:|mailto:)/i.test(url);

  function serveApp() {
    protocol.handle(SCHEME, (request) => {
      const url = new URL(request.url);
      let path = decodeURIComponent(url.pathname);
      if (!path || path === '/') path = '/index.html';
      const file = normalize(join(ROOT, path));
      if (!file.startsWith(ROOT + sep) || !existsSync(file) || !statSync(file).isFile())
        return new Response('Not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });
  }

  function createWindow() {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;
    win = new BrowserWindow({
      width: Math.min(1440, width),
      height: Math.min(960, height),
      minWidth: 900,
      minHeight: 600,
      show: false,
      title: 'CV Builder',
      backgroundColor: '#f4f6fa',
      icon: join(__dirname, 'app', 'icon-512.png'),
      webPreferences: {
        preload: join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        spellcheck: true,
      },
    });
    win.once('ready-to-show', () => {
      if (width < 1500) win.maximize();
      win.show();
    });

    // Links open in the normal browser; the window itself only ever shows the app.
    win.webContents.setWindowOpenHandler(({ url }) => {
      if (isWebLink(url)) void shell.openExternal(url);
      return { action: 'deny' };
    });
    win.webContents.on('will-navigate', (event, url) => {
      if (url.startsWith(`${ORIGIN}/`)) return;
      event.preventDefault();
      if (isWebLink(url)) void shell.openExternal(url);
    });

    // Before closing, the app saves what is unsaved and makes its closing backup.
    win.on('close', (event) => {
      if (closeReady) return;
      event.preventDefault();
      if (closing) return;
      closing = true;
      const finish = () => {
        closeReady = true;
        win?.close();
      };
      const timer = setTimeout(finish, CLOSE_WAIT_MS);
      ipcMain.once('closing-done', () => {
        clearTimeout(timer);
        finish();
      });
      win.webContents.send('closing');
    });
    win.on('closed', () => {
      win = null;
    });

    win.loadURL(`${ORIGIN}/index.html`);
  }

  function startUpdates() {
    // Only the installed app updates itself (from the project's GitHub releases).
    if (!app.isPackaged || process.platform !== 'win32') return;
    try {
      updater = require('electron-updater').autoUpdater;
    } catch {
      return;
    }
    updater.autoDownload = true;
    updater.autoInstallOnAppQuit = true;
    updater.on('update-downloaded', (info) => {
      downloadedVersion = info.version;
      win?.webContents.send('update-ready', info.version);
    });
    updater.on('error', () => undefined); // Offline or GitHub unreachable: try again later.
    const check = () => void updater.checkForUpdates().catch(() => undefined);
    setTimeout(check, 10_000);
    setInterval(check, 6 * 60 * 60 * 1000);
  }

  ipcMain.on('app-info', (event) => {
    event.returnValue = { version: app.getVersion(), platform: process.platform };
  });
  ipcMain.on('update-status', (event) => {
    if (downloadedVersion) event.sender.send('update-ready', downloadedVersion);
  });
  // "Download PDF": the print layout saved straight to a file the user picks.
  ipcMain.handle('save-pdf', async (event, fileName) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const name = String(fileName || 'CV.pdf').replace(/[\\/:*?"<>|]+/g, '_');
    const { canceled, filePath } = await dialog.showSaveDialog(owner, {
      title: 'Save CV as PDF',
      defaultPath: join(app.getPath('documents'), name.endsWith('.pdf') ? name : `${name}.pdf`),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    });
    if (canceled || !filePath) return false;
    const pdf = await event.sender.printToPDF({ printBackground: true, preferCSSPageSize: true });
    await writeFile(filePath, pdf);
    return true;
  });
  // "Install update from a file": pick a downloaded CV-Builder-Setup-<version>.exe and check it.
  ipcMain.handle('choose-installer', async (event) => {
    const owner = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePaths } = await dialog.showOpenDialog(owner, {
      title: 'Choose the CV Builder installer you downloaded',
      defaultPath: app.getPath('downloads'),
      filters: [{ name: 'CV Builder installer', extensions: ['exe'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths[0]) return null;
    const path = filePaths[0];
    const name = path.split(/[\\/]/).pop() || '';
    const current = app.getVersion();
    if (
      // Installers made before the app was renamed are called CV-Studio-Setup-….
      !/cv[-_ ]?(builder|studio).*setup/i.test(name) ||
      !isWindowsProgram(path) ||
      statSync(path).size < 5 * 1024 * 1024
    )
      return {
        error:
          'This is not a CV Builder installer. Choose the file named like CV-Builder-Setup-2.3.0.exe that you downloaded from the CV Builder releases page.',
      };
    const version = (/(\d+\.\d+\.\d+)/.exec(name) || [])[1] || null;
    if (version && compareVersions(version, current) < 0)
      return {
        error: `This installer is an older version (${version}) than the one you have (${current}). An older version may not read your newer CVs, so it was not installed. Download the latest installer instead.`,
      };
    chosenInstaller = { path, version };
    return {
      fileName: name,
      version,
      current,
      same: version ? compareVersions(version, current) === 0 : false,
    };
  });
  ipcMain.handle('run-installer', () => {
    if (!chosenInstaller || !existsSync(chosenInstaller.path)) return false;
    runInstallerOnQuit = true;
    // Closing runs the app's own closing work first: unsaved changes are written and backed up.
    win?.close();
    return true;
  });
  ipcMain.on('install-update', () => {
    if (!downloadedVersion) return;
    installAfterClose = true;
    win?.close();
  });

  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  app.on('window-all-closed', () => {
    if (runInstallerOnQuit && chosenInstaller) {
      // Same switches the automatic updater uses: install over the existing copy, keep the
      // user's choices and shortcuts, then start CV Builder again. User data lives elsewhere
      // (%APPDATA%\\CV Studio, which keeps its name after the rename, or the chosen folder) and is not touched by the installer.
      if (updater) updater.autoInstallOnAppQuit = false;
      const installer = spawn(chosenInstaller.path, ['--updated', '/S', '--force-run'], {
        detached: true,
        stdio: 'ignore',
      });
      installer.on('error', () => undefined); // The app is closing; nothing more to report.
      installer.unref();
      app.quit();
    } else if (installAfterClose && updater) updater.quitAndInstall(true, true);
    else app.quit();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    serveApp();
    createWindow();
    startUpdates();
  });
}
