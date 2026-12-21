'use strict';
/* Мост между окном и диском: окно видит только эти функции. */
const { contextBridge, ipcRenderer } = require('electron');
const call = (n, ...a) => ipcRenderer.invoke(n, ...a);
contextBridge.exposeInMainWorld('api', {
  settings: () => call('settings'),
  saveSettings: s => call('saveSettings', s),
  countHands: dir => call('countHands', dir),
  pickFolder: t => call('pickFolder', t),
  loadAll: () => call('loadAll'),
  addHand: o => call('addHand', o),
  setTitle: (id, t) => call('setTitle', id, t),
  setTag: (id, t) => call('setTag', id, t),
  replayKey: () => call('replayKey'),
  replaySetKey: k => call('replaySetKey', k),
  replayShare: v => call('replayShare', v),
  replayRead: (id, precise) => call('replayRead', id, precise),
  setRanges: (id, r, b) => call('setRanges', id, r, b),
  setNote: (id, t) => call('setNote', id, t),
  setSeen: (id, ts) => call('setSeen', id, ts),
  addMedia: (kind, id, o) => call('addMedia', kind, id, o),
  delMedia: (kind, id, mid) => call('delMedia', kind, id, mid),
  delHand: id => call('delHand', id),
  importFolder: () => call('importFolder'),
  setMigrated: () => call('setMigrated'),
  onChanged: cb => ipcRenderer.on('changed', () => cb()),
  syncGet: () => call('syncGet'),
  linkSet: t => call('linkSet', t),
  linkOff: () => call('linkOff'),
  linkCode: () => call('linkCode'),
  syncNow: () => call('syncNow'),
  onSay: cb => ipcRenderer.on('say', (_, t) => cb(t)),
  onSync: cb => ipcRenderer.on('syncStatus', (_, s) => cb(s)),
});
