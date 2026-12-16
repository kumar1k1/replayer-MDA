'use strict';
/* Разбор раздач — окно программы.
   Раздачи хранятся в папке на диске (store.cjs); по умолчанию Документы\Разбор раздач.
   Разбор вдвоём с разных компьютеров: программа сама синхронизирует эту папку с общей папкой
   на Яндекс.Диске (sync.cjs, WebDAV; логин и пароль приложения — в настройках, пароль зашифрован).
   Настройки (ник, цвет, папка, Диск) — %APPDATA%\Разбор раздач\settings.json.
   Запуск без установки: npm start; установщик: npm run dist → dist\Razbor-razdach-Setup-*.exe */
const { app, BrowserWindow, Menu, ipcMain, dialog, session, safeStorage, shell } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const store = require('./store.cjs');
const { Sync, check } = require('./sync.cjs');

app.setAppUserModelId('local.razbor.razdach');
if (!app.requestSingleInstanceLock()) app.quit();

/* ---------- настройки ---------- */
const setFile = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() { try { return JSON.parse(fs.readFileSync(setFile(), 'utf8')); } catch { return {}; } }
function writeSettings(s) { fs.mkdirSync(path.dirname(setFile()), { recursive: true }); fs.writeFileSync(setFile(), JSON.stringify(s, null, 1)); }
let settings = {};
const defaultRoot = () => path.join(app.getPath('documents'), 'Разбор раздач');

/* ---------- слежение за папкой: правки другого компьютера появляются сами ---------- */
let watcher = null, watchT = null, pushT = null, win = null;
function watchRoot() {
  try { watcher?.close(); } catch {}
  watcher = null;
  const r = store.getRoot(); if (!r) return;
  try {
    watcher = fs.watch(r, { recursive: true }, (ev, f) => {
      if (f && (/\.tmp\d+$/.test(f) || /^\.sync([\\/]|$)/.test(f))) return;
      clearTimeout(watchT);
      watchT = setTimeout(() => win?.webContents.send('changed'), 700);
      clearTimeout(pushT);                          // своё — на Диск через полторы секунды
      pushT = setTimeout(() => sync?.run(), 1500);
    });
  } catch {}
}
function openRoot(r) {
  store.setRoot(r);
  if (settings.me) store.savePerson(settings.me);
  watchRoot();
  startSync();
}

/* ---------- синхронизация с Яндекс.Диском ---------- */
let sync = null, syncSt = { state: 'off' };
const enc = s => safeStorage.isEncryptionAvailable() ? 'e:' + safeStorage.encryptString(s).toString('base64') : 'p:' + Buffer.from(s).toString('base64');
const dec = s => !s ? '' : s.startsWith('e:') ? safeStorage.decryptString(Buffer.from(s.slice(2), 'base64')) : Buffer.from(s.slice(2), 'base64').toString();
function sendSync(s) { syncSt = s; win?.webContents.send('syncStatus', s); }
function startSync() {
  sync?.stop(); sync = null;
  const y = settings.sync;
  if (!y || !y.on || !y.login || !y.pass || !store.getRoot() || !settings.me) return sendSync({ state: 'off' });
  let pass; try { pass = dec(y.pass); } catch { return sendSync({ state: 'err', msg: 'Введите пароль приложения заново' }); }
  sync = new Sync({ root: store.getRoot(), me: settings.me.id, url: y.url, login: y.login, pass, folder: y.folder || 'Разбор раздач',
    onStatus: sendSync, onPulled: () => win?.webContents.send('changed') });
  sync.start(15000);
}
const pubSync = () => settings.sync ? { login: settings.sync.login, folder: settings.sync.folder, on: settings.sync.on, hasPass: !!settings.sync.pass } : null;
ipcMain.handle('syncGet', () => ({ cfg: pubSync(), st: syncSt }));
ipcMain.handle('syncSave', (_, c) => {
  const old = settings.sync || {};
  settings.sync = { login: (c.login || '').trim(), folder: (c.folder || '').trim() || 'Разбор раздач', on: !!c.on,
    url: old.url, pass: c.pass ? enc(c.pass) : old.login === (c.login || '').trim() ? old.pass : '' };   // url — только для проверок
  writeSettings(settings); startSync(); return true;
});
ipcMain.handle('syncCheck', async (_, c) => {
  const pass = c.pass || (settings.sync && settings.sync.login === c.login ? dec(settings.sync.pass) : '');
  if (!c.login || !pass) return { ok: false, msg: 'Введите логин и пароль приложения' };
  try { const r = await check({ url: settings.sync?.url, login: c.login.trim(), pass, folder: (c.folder || '').trim() || 'Разбор раздач' }); return r; }
  catch (e) { return { ok: false, msg: e.name === 'AbortError' ? 'Нет ответа от Яндекс.Диска' : e.message }; }
});
ipcMain.handle('syncNow', () => { sync?.run(); return true; });
ipcMain.handle('openUrl', (_, u) => { if (/^https:\/\/(id|disk)\.yandex\.(ru|by|com)\//.test(u)) shell.openExternal(u); return true; });

/* ---------- запросы окна ---------- */
const toUrl = p => pathToFileURL(p).href;
ipcMain.handle('settings', () => ({ me: settings.me, root: settings.root, migrated: settings.migrated, defaultRoot: defaultRoot(), rootOk: !!store.getRoot() }));
ipcMain.handle('saveSettings', (_, s) => {
  settings = { ...settings, me: s.me, root: s.root };
  writeSettings(settings);
  openRoot(settings.root);
  return s.copyFrom && s.copyFrom !== s.root ? store.copyFrom(s.copyFrom) : 0;
});
ipcMain.handle('countHands', (_, dir) => { try { return store.countHands(dir); } catch { return 0; } });
ipcMain.handle('pickFolder', async (_, title) => {
  const r = await dialog.showOpenDialog(win, { title, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('loadAll', () => {
  const d = store.loadAll();
  for (const h of d.hands) {
    h.imgUrl = toUrl(h.imgPath);
    for (const a of h.att) a.url = toUrl(a.path);
    for (const v of h.voice) v.url = toUrl(v.path);
  }
  return d;
});
ipcMain.handle('addHand', (_, o) => store.addHand({ ...o, author: settings.me.id }));
ipcMain.handle('setTitle', (_, id, t) => store.setTitle(id, t, settings.me.id));
ipcMain.handle('setSeen', (_, id, ts) => store.setSeen(id, settings.me.id, ts));
ipcMain.handle('setNote', (_, id, t) => store.setNote(id, settings.me.id, t));
ipcMain.handle('addMedia', (_, kind, id, o) => store.addMedia(kind === 'voice' ? 'voice' : 'att', id, { ...o, author: settings.me.id }));
ipcMain.handle('delMedia', (_, kind, id, mid) => store.delMedia(kind === 'voice' ? 'voice' : 'att', id, mid, settings.me.id));
ipcMain.handle('delHand', (_, id) => store.delHand(id, settings.me.id));
ipcMain.handle('importFolder', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Папка со скриншотами раздач', properties: ['openDirectory'] });
  if (r.canceled) return -1;
  return store.importFolder(r.filePaths[0], settings.me.id);
});
ipcMain.handle('setMigrated', () => { settings.migrated = true; writeSettings(settings); return true; });

/* ---------- окно ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600,
    title: 'Разбор раздач', backgroundColor: '#0a0c0f', show: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, preload: path.join(__dirname, 'preload.cjs') },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  // перед закрытием: дописать комментарий и отправить на Диск (не дольше 9 с)
  let flushed = false;
  win.on('close', e => {
    if (flushed) return;
    e.preventDefault();
    const done = () => { if (flushed) return; flushed = true; win.close(); };
    const last = () => sync ? Promise.race([sync.run(), new Promise(r => setTimeout(r, 6000))]) : null;   // последнее — на Диск
    win.webContents.executeJavaScript('window.flushAll ? window.flushAll() : true').then(last, last).then(done, done);
    setTimeout(done, 9000);
  });
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'clipboard-read'));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'clipboard-read');
  settings = readSettings();
  if (settings.me && settings.root) { try { openRoot(settings.root); } catch {} }
  createWindow();
});
app.on('window-all-closed', () => app.quit());
