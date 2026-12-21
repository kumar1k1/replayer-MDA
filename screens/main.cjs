'use strict';
/* Разбор раздач — окно программы.
   Раздачи хранятся в папке на диске (store.cjs); по умолчанию Документы\Разбор раздач.
   Разбор вдвоём по IP: одна программа главная (hub.cjs — принимает подключение по паролю), программа друга
   подключается к ней по адресу и паролю (sync.cjs, раз в 15 с и сразу после правок). Пароль хранится зашифрованным.
   Настройки (ник, цвет, папка, связь) — %APPDATA%\Разбор раздач\settings.json.
   Запуск без установки: npm start; установщик: npm run dist → dist\Razbor-razdach-Setup.exe */
const { app, BrowserWindow, Menu, ipcMain, dialog, session, safeStorage } = require('electron');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const store = require('./store.cjs');
const { Sync } = require('./sync.cjs');
const { Hub, localIps } = require('./hub.cjs');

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
      clearTimeout(pushT);                          // своё — главной программе через полторы секунды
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

/* ---------- связь с другом по IP: моя программа главная (hub.cjs) или подключается к главной (sync.cjs) ---------- */
let sync = null, hub = null, syncSt = { state: 'off' };
const enc = s => safeStorage.isEncryptionAvailable() ? 'e:' + safeStorage.encryptString(s).toString('base64') : 'p:' + Buffer.from(s).toString('base64');
const dec = s => !s ? '' : s.startsWith('e:') ? safeStorage.decryptString(Buffer.from(s.slice(2), 'base64')) : Buffer.from(s.slice(2), 'base64').toString();
/* друг онлайн или офлайн. Главная: слышала его программу за последние 40 с (она заходит каждые 15 с). Подключённая: последний обмен удался.
   settings.peers = { host: { id: когда был на связи }, join: {…} } — чтобы ник был виден и пока друг не в сети */
let seenPeer = {}, joinOk = false, peerJson = '';
const PEER_MS = +process.env.RAZBOR_TEST_PEER_MS || 40000, linkMode = () => settings.link?.mode || 'off';
const others = () => { try { return fs.readdirSync(path.join(store.getRoot(), 'people')).filter(f => /^[\w-]+\.json$/.test(f)).map(f => f.slice(0, -5)).filter(x => x !== settings.me?.id); } catch { return []; } };
function onPeer(id) {
  const m = linkMode(), all = (settings.peers ||= {}), known = (all[m] ||= {}), now = Date.now();
  if (!id) { const o = others(), k = Object.keys(known).sort((a, b) => known[b] - known[a]); id = k[0] || (o.length === 1 ? o[0] : ''); }   // старая версия себя не называет
  if (!id || id === settings.me?.id) return;
  seenPeer[id] = now;
  if (now - (known[id] || 0) > 60000) { known[id] = now; writeSettings(settings); }
  peersChanged();
}
function friends() {
  const m = linkMode(); if (m === 'off') return [];
  const known = settings.peers?.[m] || {}, now = Date.now(); let ids = Object.keys(known).sort((a, b) => known[b] - known[a]);
  if (!ids.length) { const o = others(); if (o.length === 1) ids = o; }
  ids = m === 'join' ? ids.slice(0, 1) : ids.filter((id, i) => !i || now - known[id] < 14 * 864e5);
  return ids.map(id => ({ id, on: m === 'join' ? joinOk : now - (seenPeer[id] || 0) < PEER_MS, at: seenPeer[id] || known[id] || 0 }));
}
function pushSt() { syncSt.friends = friends(); peerJson = JSON.stringify(syncSt.friends.map(f => [f.id, f.on])); win?.webContents.send('syncStatus', syncSt); }
function peersChanged() { if (JSON.stringify(friends().map(f => [f.id, f.on])) !== peerJson) pushSt(); }
setInterval(() => { if (win && !win.isDestroyed() && linkMode() === 'host') peersChanged(); }, 3000);
function sendSync(s) { syncSt = { ...s, mode: linkMode() }; if (s.state !== 'busy') joinOk = s.state === 'ok'; pushSt(); if (s.state === 'ok' && syncSt.mode === 'join') readWaiting(); }
const toUrl2 = a => 'http://' + a.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '') + (/:\d+$/.test(a.trim().replace(/\/.*$/, '')) ? '' : ':' + DEF_PORT);
const DEF_PORT = 47800;
async function startSync() {
  sync?.stop(); sync = null; hub?.stop(); hub = null; seenPeer = {}; joinOk = false;
  const l = settings.link;
  if (!l || l.mode === 'off' || !store.getRoot() || !settings.me) return sendSync({ state: 'off' });
  let pass; try { pass = dec(l.pass); } catch { pass = ''; }
  if (!pass) return sendSync({ state: 'err', msg: 'Задайте пароль в настройках' });
  if (l.mode === 'host') {
    hub = new Hub({ root: store.getRoot(), me: settings.me.id, port: +l.port || DEF_PORT, pass, onStatus: sendSync,
      onChanged: () => win?.webContents.send('changed'), onRead: readForFriend, onPeer });
    return hub.start();
  }
  sync = new Sync({ root: store.getRoot(), me: settings.me.id, url: toUrl2(l.addr || ''), login: 'razbor', pass, folder: '',
    onStatus: sendSync, onPeer, onPulled: () => win?.webContents.send('changed') });
  sync.start(15000);
}
const pubLink = () => { const l = settings.link || {}; return { mode: l.mode || 'off', port: l.port || DEF_PORT, addr: l.addr || '', hasPass: !!l.pass, ips: localIps() }; };
ipcMain.handle('syncGet', () => ({ cfg: pubLink(), st: syncSt }));
ipcMain.handle('syncSave', async (_, c) => {
  const old = settings.link || {};
  settings.link = { mode: c.mode, port: +c.port || DEF_PORT, addr: (c.addr || '').trim(), pass: c.pass ? enc(c.pass) : old.pass || '' };
  writeSettings(settings); await startSync(); return syncSt;
});
ipcMain.handle('syncCheck', async (_, c) => {
  const pass = c.pass || dec(settings.link?.pass || '');
  if (!c.addr || !pass) return { ok: false, msg: 'Введите адрес и пароль' };
  try {
    const r = await fetch(toUrl2(c.addr) + '/people', { method: 'PROPFIND', headers: { Depth: '1', Authorization: 'Basic ' + Buffer.from('razbor:' + pass).toString('base64') }, signal: AbortSignal.timeout(8000) });
    if (r.status === 401) return { ok: false, msg: 'Неверный пароль' };
    return r.status === 207 ? { ok: true } : { ok: false, msg: 'Ответ ' + r.status + ' — это не программа «Разбор раздач»?' };
  } catch { return { ok: false, msg: 'Нет связи: программа друга закрыта, неверный адрес или порт не открыт в роутере' }; }
});
ipcMain.handle('extIp', async () => { try { return (await (await fetch('https://api.ipify.org', { signal: AbortSignal.timeout(6000) })).text()).trim(); } catch { return ''; } });
ipcMain.handle('syncNow', () => { sync?.run(); return true; });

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
const joined = () => settings.link?.mode === 'join' && !!settings.link.addr;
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
  return a.code === 'key' ? { error: 'В главной программе нет рабочего ключа Claude — попросите друга вставить его в настройках' } : a;
}
/* у меня ключа нет, но я подключён к главной программе — читает она */
async function readViaHost(buf) {
  const l = settings.link; let r;
  try {
    r = await fetch(toUrl2(l.addr) + '/read-shot', { method: 'POST', body: buf, signal: AbortSignal.timeout(280000),
      headers: { Authorization: 'Basic ' + Buffer.from('razbor:' + dec(l.pass)).toString('base64'), 'Content-Type': 'application/octet-stream' } });
  } catch { return { offline: true }; }
  if (r.status === 401) return { error: 'Неверный пароль для связи с другом' };
  if (!r.ok) return { error: 'У друга старая версия программы — ей нужно обновиться' };
  try { return await r.json(); } catch { return { offline: true }; }
}
async function readHand(id, precise) {
  const f = store.imgOf(id); if (!f) return { error: 'Скриншот не найден' };
  const buf = fs.readFileSync(f), via = !myKey() && joined();
  const a = via ? await readViaHost(buf) : await readBuf(buf, 'me', precise);
  if (a.offline) { if (!wait().includes(id)) setWait([...wait(), id]); return { wait: true }; }
  if (wait().includes(id)) setWait(wait().filter(x => x !== id));
  if (a.error || !a.replay) return a;
  if (!store.setReplay(id, a.replay, settings.me.id)) return { error: 'Реплеер можно сделать только для своей раздачи' };
  return { replay: a.replay, issues: a.issues };
}
/* программа друга снова на связи — дочитать отложенное */
let reading = false;
async function readWaiting() {
  if (reading || !wait().length) return;
  reading = true;
  try { for (const id of [...wait()]) { const a = await readHand(id); if (a.wait) break; if (a.replay) win?.webContents.send('changed'); } } finally { reading = false; }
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
    const last = () => sync ? Promise.race([sync.run(), new Promise(r => setTimeout(r, 6000))]) : null;   // последнее — главной программе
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
