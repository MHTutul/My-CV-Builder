// CV Studio for Windows: the web app in its own window, fully offline, updating itself.
const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, screen, shell } = require('electron');
const { writeFile } = require('node:fs/promises');
const { existsSync, statSync } = require('node:fs');
const { join, normalize, sep } = require('node:path');
const { pathToFileURL } = require('node:url');

const SCHEME = 'app';
const ORIGIN = `${SCHEME}://cv-studio`;
const ROOT = join(__dirname, 'app');
const CLOSE_WAIT_MS = 8000;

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
      title: 'CV Studio',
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
    if (installAfterClose && updater) updater.quitAndInstall(true, true);
    else app.quit();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    serveApp();
    createWindow();
    startUpdates();
  });
}
