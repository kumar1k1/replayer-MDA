'use strict';
/* Сквозная проверка: два окна программы и тестовый Диск (dav_server.cjs на порту 1920).
   npx electron test_e2e.cjs A1 | B | A2 — по очереди. */
const { app } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs');
const step = process.argv[process.argv.length - 1], who = step === 'B' ? 'B' : 'A';
const T = path.join(os.tmpdir(), 'razbor-e2e');
app.setPath('userData', path.join(T, 'user' + who));
const sf = path.join(T, 'user' + who, 'settings.json');
const s = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
s.me = who === 'A' ? { id: 'userAAA1', name: 'Дима', color: '#34d399' } : { id: 'userBBB2', name: 'Саша', color: '#60a5fa' };
s.root = path.join(T, 'root' + who); s.migrated = true;
s.sync = { ...(s.sync || {}), url: 'http://127.0.0.1:1920' };
fs.mkdirSync(path.dirname(sf), { recursive: true }); fs.writeFileSync(sf, JSON.stringify(s));
const waitOk = `const waitOk = async () => { for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 500)); if (syncState.state === 'ok' && syncState.at > t0) return true; } return syncState; };`;
const JS = {
  S: `(async () => { $('#meBtn').click(); await new Promise(r => setTimeout(r, 800)); $('#yHelp').click(); $('#yCheck').click(); await new Promise(r => setTimeout(r, 1500)); return 1; })()`,
  A1: `(async () => { const t0 = Date.now(); ${waitOk}
    await api.syncSave({ login: 'dima', pass: 'app-pass', folder: 'Разбор раздач', on: true });
    const chk = await api.syncCheck({ login: 'dima', pass: '', folder: 'Разбор раздач' });
    const c = document.createElement('canvas'); c.width = 300; c.height = 200; c.getContext('2d').fillRect(0, 0, 50, 50);
    const f = await new Promise(r => c.toBlob(b => r(new File([b], 'a.png', { type: 'image/png' }))));
    await addHands([f]);
    $('#title').value = 'KQs от Димы'; $('#title').dispatchEvent(new Event('input'));
    $('#note').value = 'Дима: тут колл'; $('#note').dispatchEvent(new Event('input')); await flushAll();
    const ok = await waitOk();
    return { проверка_входа: chk, синхронизация: ok, шапка: $('#syncTxt').textContent }; })()`,
  B: `(async () => { const t0 = Date.now(); ${waitOk}
    await api.syncSave({ login: 'dima', pass: 'app-pass', folder: 'Разбор раздач', on: true });
    await waitOk(); await new Promise(r => setTimeout(r, 1500));
    const h = hands.find(h => h.title === 'KQs от Димы');
    if (!h) return { ошибка: 'раздачи Димы нет', раздач: hands.length };
    select(h.id);
    const ro = $('#title').readOnly;
    $('#note').value = 'Саша: тут фолд'; $('#note').dispatchEvent(new Event('input')); await flushAll();
    await new Promise(r => setTimeout(r, 2500)); await waitOk();
    return { видит_раздачу_Димы: true, коммент_Димы: h.notes.find(n => n.author === 'userAAA1')?.text, новых: $('#cNew b').textContent,
      название_только_чтение: ro, шапка: $('#syncTxt').textContent }; })()`,
  A2: `(async () => { const t0 = Date.now(); ${waitOk}
    await waitOk(); await new Promise(r => setTimeout(r, 1500));
    const h = hands.find(h => h.title === 'KQs от Димы');
    return { коммент_Саши: h.notes.find(n => n.author === 'userBBB2')?.text, новых: $('#cNew b').textContent,
      метки: [...document.querySelectorAll('.hand .chip')].map(c => c.textContent.trim()) }; })()`,
};
app.on('browser-window-created', (_, win) => win.webContents.once('did-finish-load', async () => {
  await new Promise(r => setTimeout(r, 1200));
  let res; try { res = await win.webContents.executeJavaScript(JS[step]); } catch (e) { res = 'ОШИБКА ' + e.message; }
  if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, (await win.webContents.capturePage()).toPNG());
  console.log('ШАГ ' + step + ': ' + JSON.stringify(res, null, 1));
  win.close();
}));
require('./main.cjs');
