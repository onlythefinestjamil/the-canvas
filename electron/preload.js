const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('canvasAPI', {
  saveFile: (opts) => ipcRenderer.invoke('save-file', opts),
  saveBuffer: (opts) => ipcRenderer.invoke('save-buffer', opts),
  loadProviderKeys: () => ipcRenderer.invoke('secrets-load'),
  saveProviderKeys: (keys) => ipcRenderer.invoke('secrets-save', keys),
  platform: process.platform,
  versions: process.versions,
});
