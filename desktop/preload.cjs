// The only bridge between the window and the computer: no file or system access is exposed.
const { contextBridge, ipcRenderer } = require('electron');

const info = ipcRenderer.sendSync('app-info');
let closingHandler = null;

// The window asks before closing; with nothing to finish it closes at once.
ipcRenderer.on('closing', async () => {
  try {
    if (closingHandler) await closingHandler();
  } finally {
    ipcRenderer.send('closing-done');
  }
});

contextBridge.exposeInMainWorld('cvStudioDesktop', {
  version: info.version,
  platform: info.platform,
  onClosing(handler) {
    closingHandler = handler;
  },
  onUpdateReady(handler) {
    ipcRenderer.on('update-ready', (_event, version) => handler(String(version)));
    // An update found before the page was ready is announced again.
    ipcRenderer.send('update-status');
  },
  installUpdate() {
    ipcRenderer.send('install-update');
  },
  chooseInstaller() {
    return ipcRenderer.invoke('choose-installer');
  },
  runInstaller() {
    return ipcRenderer.invoke('run-installer');
  },
  checkForUpdates() {
    return ipcRenderer.invoke('check-for-updates');
  },
  savePdf(fileName) {
    return ipcRenderer.invoke('save-pdf', String(fileName));
  },
});
