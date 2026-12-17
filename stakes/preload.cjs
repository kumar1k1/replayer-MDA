'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  load: () => ipcRenderer.invoke('load'),
  save: d => ipcRenderer.invoke('save', d),
  exportCsv: (csv, name) => ipcRenderer.invoke('exportCsv', csv, name),
  dataDir: () => ipcRenderer.invoke('dataDir'),
  rates: () => ipcRenderer.invoke('rates'),
});
