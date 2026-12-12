const { app, BrowserWindow, ipcMain, dialog, safeStorage, session } = require('electron');
const path = require('path');
const fs = require('fs');
const {
  cleanSaveRequest,
  cleanSaveBuffer,
  cleanProviderKeys,
  contentSecurityPolicy,
  navigationAllowed,
} = require('./shell-policy');

const dev = process.env.NODE_ENV === 'development';
const appRoot = path.resolve(__dirname, '../dist');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    frame: true,
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#0a0a0a',
    webPreferences: {
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  const contents = mainWindow.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event, url) => {
    if (!navigationAllowed(url, { dev, appRoot })) event.preventDefault();
  });
  contents.session.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });

  if (dev) {
    mainWindow.loadURL('http://127.0.0.1:5173');
  } else {
    mainWindow.loadFile(path.join(appRoot, 'index.html'));
  }
}

app.whenReady().then(() => {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const headers = details.responseHeaders || {};
    headers['Content-Security-Policy'] = [contentSecurityPolicy(dev)];
    callback({ responseHeaders: headers });
  });
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC for saving files (legacy string path)
ipcMain.handle('save-file', async (_event, payload) => {
  const clean = cleanSaveRequest(payload);
  if (!clean) return { canceled: true, reason: 'invalid' };
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: clean.defaultName,
    filters: [{ name: clean.extension.toUpperCase(), extensions: [clean.extension] }],
  });
  return result;
});

ipcMain.handle('save-buffer', async (_event, payload) => {
  const clean = cleanSaveBuffer(payload);
  if (!clean) return { canceled: true, reason: 'invalid' };
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: clean.defaultName,
    filters: [{ name: clean.extension.toUpperCase(), extensions: [clean.extension] }],
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  await fs.promises.writeFile(result.filePath, Buffer.from(clean.buffer));
  return { canceled: false, filePath: result.filePath };
});

function secretsFile() {
  return path.join(app.getPath('userData'), 'provider-keys.bin');
}

ipcMain.handle('secrets-load', () => {
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, reason: 'unavailable' };
  const file = secretsFile();
  if (!fs.existsSync(file)) return { ok: true, keys: {} };
  try {
    const keys = cleanProviderKeys(JSON.parse(safeStorage.decryptString(fs.readFileSync(file))));
    return { ok: true, keys: keys || {} };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
});

ipcMain.handle('secrets-save', (_event, keys) => {
  if (!safeStorage.isEncryptionAvailable()) return { ok: false, reason: 'unavailable' };
  const clean = cleanProviderKeys(keys);
  if (!clean) return { ok: false, reason: 'invalid' };
  fs.writeFileSync(secretsFile(), safeStorage.encryptString(JSON.stringify(clean)));
  return { ok: true };
});
