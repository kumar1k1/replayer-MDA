'use strict';
/* Разбор раздач — окно программы.
   Раздачи хранятся в папке на диске (store.cjs); по умолчанию Документы\Разбор раздач.
   Разбор вдвоём: обе программы обмениваются через закрытое хранилище на GitHub (github.cjs, раз в 15 с и сразу после правок).
   Ключ хранилища и код друга хранятся зашифрованными.
   Настройки (ник, цвет, папка, связь) — %APPDATA%\Разбор раздач\settings.json.
   Запуск без установки: npm start; установщик: npm run dist → dist\Razbor-razdach-Setup.exe */
const { app, BrowserWindow, Menu, ipcMain, dialog, session, safeStorage, clipboard } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const store = require('./store.cjs');
const { GitSync, open: openLink, pack } = require('./github.cjs');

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
      clearTimeout(pushT);                          // своё — в хранилище через полторы секунды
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

/* ---------- связь с другом: обе программы обмениваются через закрытое хранилище (github.cjs) ----------
   settings.git = { repo, token (зашифрован), owner } ; owner — чьё хранилище: он раздаёт код друзьям, его ключом Claude читаются их скриншоты */
let sync = null, syncSt = { state: 'off' }, peers = [], peerJson = '';
const enc = s => safeStorage.isEncryptionAvailable() ? 'e:' + safeStorage.encryptString(s).toString('base64') : 'p:' + Buffer.from(s).toString('base64');
const dec = s => !s ? '' : s.startsWith('e:') ? safeStorage.decryptString(Buffer.from(s.slice(2), 'base64')) : Buffer.from(s.slice(2), 'base64').toString();
const linked = () => !!settings.git?.token;
const friends = () => linked() ? peers.filter(p => p.on || Date.now() - p.at < 14 * 864e5).sort((a, b) => b.at - a.at) : [];
function pushSt() { syncSt.friends = friends(); peerJson = JSON.stringify(syncSt.friends.map(f => [f.id, f.on])); win?.webContents.send('syncStatus', syncSt); }
function onPeers(list) { peers = list; if (JSON.stringify(friends().map(f => [f.id, f.on])) !== peerJson) pushSt(); }
function sendSync(s) { syncSt = { ...s, owner: !!settings.git?.owner }; pushSt(); }
async function startSync() {
  sync?.stop(); sync = null; peers = [];
  if (!linked() || !store.getRoot() || !settings.me) return sendSync({ state: 'off' });
  let token; try { token = dec(settings.git.token); } catch { token = ''; }
  if (!token) return sendSync({ state: 'err', code: 401, msg: 'Вставьте код связи в настройках заново' });
  const s = sync = new GitSync({ root: store.getRoot(), me: settings.me.id, repo: settings.git.repo, token,
    onStatus: x => { if (s === sync) sendSync(x); }, onPeers: l => { if (s === sync) onPeers(l); }, onSynced, onPulled: () => win?.webContents.send('changed') });
  sync.start(+process.env.RAZBOR_TEST_EVERY || 15000);
}
ipcMain.handle('syncGet', () => ({ cfg: { on: linked(), owner: !!settings.git?.owner }, st: syncSt }));
ipcMain.handle('linkSet', async (_, text) => {
  try {
    const g = await openLink(text);
    settings.git = { repo: g.repo, token: enc(g.token), owner: g.owner }; delete settings.link; delete settings.peers; writeSettings(settings);
    await startSync(); return { ok: true, owner: g.owner };
  } catch (e) { return { ok: false, msg: e.message }; }
});
ipcMain.handle('linkOff', async () => { const s = sync; sync = null; delete settings.git; writeSettings(settings); await startSync(); s?.leave(); return true; });
ipcMain.handle('linkCode', () => { if (!settings.git?.owner) return false; clipboard.writeText(pack(settings.git.repo, dec(settings.git.token))); return true; });
ipcMain.handle('syncNow', () => { if (sync) { sync.pauseTo = 0; sync.run(); } return true; });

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
ipcMain.handle('setTag', (_, id, t) => store.setTag(id, t, settings.me.id));
/* реплеер по скриншоту: ключ Claude вводит пользователь, хранится зашифрованным; наружу окну не отдаётся */
const myKey = () => { try { return dec(settings.claudeKey); } catch { return ''; } };
const joined = () => linked() && !settings.git.owner;
const wait = () => settings.readWait || [];
const setWait = l => { settings.readWait = l; writeSettings(settings); };
/* счётчик: сколько прочитано и потрачено — своими раздачами и раздачами друга */
function count(who, usd) {
  const c = (settings.readStat ||= {}), x = (c[who] ||= { n: 0, usd: 0 });
  x.n++; x.usd += usd || 0; writeSettings(settings);
}
async function readBuf(buf, who, precise) {
  const key = myKey();
  if (!key) return { error: 'Нужен ключ Claude', code: 'key' };
  try {
    const a = await require('./read.cjs').read(buf, key, { precise, baseURL: process.env.RAZBOR_TEST_API });
    count(who, a.usd); return a;
  } catch (e) { return { error: e.say || 'Не получилось прочитать скриншот', code: e.code }; }
}
async function readForFriend(buf) {
  if (settings.shareRead === false) return { error: 'Друг выключил чтение ваших скриншотов' };
  const a = await readBuf(buf, 'friend');
  return a.code === 'key' ? { error: 'У друга в программе нет рабочего ключа Claude, попросите вставить его в настройках' } : a;
}
/* у меня ключа нет, но есть связь — скриншот прочитает программа владельца хранилища: кладём просьбу, ответ придёт с обменом */
async function readHand(id, precise) {
  const f = store.imgOf(id); if (!f) return { error: 'Скриншот не найден' };
  if (!myKey() && joined()) { if (!wait().includes(id)) setWait([...wait(), id]); sync?.run(); return { wait: true }; }
  const a = await readBuf(fs.readFileSync(f), 'me', precise);
  if (wait().includes(id)) setWait(wait().filter(x => x !== id));
  if (a.error || !a.replay) return a;
  if (!store.setReplay(id, a.replay, settings.me.id)) return { error: 'Реплеер можно сделать только для своей раздачи' };
  return { replay: a.replay, issues: a.issues };
}
/* после каждого обмена: владелец отвечает на просьбы, друг просит и забирает ответы */
let reading = false;
async function onSynced(s) {
  if (settings.git?.owner) { answer(s); return; }
  const put = [], done = [];
  for (const id of wait()) {
    if (!store.imgOf(id)) { done.push(id); continue; }
    if (s.has('ans', id)) {
      const a = await s.note('ans', id); done.push(id);
      if (a?.replay && store.setReplay(id, a.replay, settings.me.id)) win?.webContents.send('changed');
      else win?.webContents.send('say', a?.error || 'Не получилось прочитать скриншот');
      put.push({ path: 'ask/' + id + '.json', buf: null }, { path: 'ans/' + id + '.json', buf: null });
    } else if (!s.has('ask', id)) put.push({ path: 'ask/' + id + '.json', buf: Buffer.from(JSON.stringify({ by: settings.me.id, at: Date.now() })) });
  }
  if (put.length) await s.commit(put, 'чтение');
  if (done.length) { setWait(wait().filter(x => !done.includes(x))); win?.webContents.send('changed'); }
}
async function answer(s) {
  if (reading) return; reading = true;
  try {
    for (const id of s.ids('ask')) {
      const f = store.imgOf(id); if (!f || s.has('ans', id)) continue;       // скриншот ещё не пришёл — в следующий раз
      const a = await readForFriend(fs.readFileSync(f)); if (s !== sync) return;
      await s.commit([{ path: 'ans/' + id + '.json', buf: Buffer.from(JSON.stringify(a.replay ? { replay: a.replay, issues: a.issues } : { error: a.error })) }], 'чтение');
    }
  } catch {} finally { reading = false; }
}
ipcMain.handle('replayKey', () => ({ has: !!myKey(), can: !!myKey() || joined(), joined: joined(), share: settings.shareRead !== false, stat: settings.readStat || {}, wait: wait() }));
ipcMain.handle('replaySetKey', (_, k) => {
  if (k === '') { delete settings.claudeKey; writeSettings(settings); return true; }
  if (!/^sk-ant-[\w-]{10,}$/.test(String(k || ''))) return false;
  settings.claudeKey = enc(k); writeSettings(settings); return true;
});
ipcMain.handle('replayShare', (_, v) => { settings.shareRead = !!v; writeSettings(settings); return true; });
ipcMain.handle('replayRead', (_, id, precise) => readHand(id, precise));
ipcMain.handle('setSeen', (_, id, ts) => store.setSeen(id, settings.me.id, ts));
ipcMain.handle('setRanges', (_, id, r, b) => store.setRanges(id, settings.me.id, r, b));
ipcMain.handle('setNote', (_, id, t) => store.setNote(id, settings.me.id, t));
ipcMain.handle('addMedia', (_, kind, id, o) => store.addMedia(kind === 'voice' ? 'voice' : 'att', id, { ...o, author: settings.me.id }));
ipcMain.handle('setAttCap', (_, id, mid, cap) => store.setAttCap(id, mid, settings.me.id, cap));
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
  // крестик: окно исчезает сразу, а комментарий дописывается и правки уходят в хранилище уже без него (не дольше 9 с)
  win.on('close', e => {
    if (closing === 'done') return;
    e.preventDefault(); if (closing) return;
    const my = closing = {}, done = () => { if (closing !== my) return; closing = 'done'; win.close(); };
    win.hide();
    const last = async () => { const s = sync; if (!s) return; if (s.busy) await s.busy; await s.run(); if (closing === my) await s.leave(); };   // последние правки и «не в сети»
    const save = win.webContents.executeJavaScript('window.flushAll ? window.flushAll() : true').catch(() => {});
    save.then(() => Promise.race([last().catch(() => {}), new Promise(r => setTimeout(r, 7000))])).then(done);
    setTimeout(done, 9000);
  });
}

let closing = null;
// открыли снова, пока прежнее окно доделывает отправку, — возвращаем его
app.on('second-instance', () => {
  if (!win || win.isDestroyed()) return;
  if (closing && closing !== 'done') { closing = null; win.show(); if (sync?.stopped) startSync(); else sync?.run(); }
  if (win.isMinimized()) win.restore(); win.focus();
});
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(perm === 'clipboard-read'));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => perm === 'clipboard-read');
  settings = readSettings();
  if (settings.me && settings.root) { try { openRoot(settings.root); } catch {} }
  createWindow();
});
app.on('window-all-closed', () => app.quit());
