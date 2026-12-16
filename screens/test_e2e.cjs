'use strict';
/* Сквозная проверка по IP: два окна программы. Дима — главная (порт 47811), Саша подключается к 127.0.0.1:47811.
   Дима открыт всё время: npx electron test_e2e.cjs HOST (в фоне), затем npx electron test_e2e.cjs B.
   SHOT=файл — снимок окна. Всё во временной папке. */
const { app } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs');
const step = process.argv[process.argv.length - 1], who = step === 'B' || step === 'SB' ? 'B' : 'A';
const T = path.join(os.tmpdir(), 'razbor-e2e');
app.setPath('userData', path.join(T, 'user' + who));
const sf = path.join(T, 'user' + who, 'settings.json');
const s = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
s.me = who === 'A' ? { id: 'userAAA1', name: 'Дима', color: '#34d399' } : { id: 'userBBB2', name: 'Саша', color: '#60a5fa' };
s.root = path.join(T, 'root' + who); s.migrated = true;
fs.mkdirSync(path.dirname(sf), { recursive: true }); fs.writeFileSync(sf, JSON.stringify(s));
const sleep = 'const sleep = ms => new Promise(r => setTimeout(r, ms));';
const JS = {
  HOST: `(async () => { ${sleep}
    const st = await api.syncSave({ mode: 'host', port: 47811, pass: 'секрет', addr: '' });
    const c = document.createElement('canvas'); c.width = 300; c.height = 200; c.getContext('2d').fillRect(0, 0, 50, 50);
    const f = await new Promise(r => c.toBlob(b => r(new File([b], 'a.png', { type: 'image/png' }))));
    await addHands([f]);
    $('#title').value = 'KQs от Димы'; $('#title').dispatchEvent(new Event('input'));
    $('#note').value = 'Дима: тут колл'; $('#note').dispatchEvent(new Event('input')); await flushAll();
    const head1 = $('#syncTxt').textContent;
    for (let i = 0; i < 80; i++) { await sleep(500); const h = hands.find(h => h.title === 'KQs от Димы'); if (h && h.notes.some(n => n.author === 'userBBB2')) break; }
    await sleep(1500);
    const h = hands.find(h => h.title === 'KQs от Димы');
    return { сервер: st.state, шапка_до: head1, шапка_после: $('#syncTxt').textContent, коммент_Саши: h.notes.find(n => n.author === 'userBBB2')?.text,
      раздачи: hands.map(h => h.title), новых: $('#cNew b').textContent }; })()`,
  B: `(async () => { ${sleep}
    const bad = await api.syncCheck({ addr: '127.0.0.1:47811', pass: 'не тот' });
    const good = await api.syncCheck({ addr: '127.0.0.1:47811', pass: 'секрет' });
    await api.syncSave({ mode: 'join', addr: '127.0.0.1:47811', pass: 'секрет' });
    for (let i = 0; i < 40 && !hands.length; i++) await sleep(500);
    await sleep(1500);
    const h = hands.find(h => h.title === 'KQs от Димы');
    if (!h) return { ошибка: 'раздачи Димы нет', проверка: good, шапка: $('#syncTxt').textContent };
    select(h.id);
    const ro = $('#title').readOnly;
    $('#note').value = 'Саша: тут фолд'; $('#note').dispatchEvent(new Event('input')); await flushAll();
    const c = document.createElement('canvas'); c.width = 200; c.height = 100;
    const f = await new Promise(r => c.toBlob(b => r(new File([b], 's.png', { type: 'image/png' }))));
    select(null); await addHands([f]); $('#title').value = 'раздача Саши'; $('#title').dispatchEvent(new Event('input')); await flushAll();
    await sleep(5000);
    return { проверка_плохой: bad, проверка_верный: good, коммент_Димы: h.notes.find(n => n.author === 'userAAA1')?.text,
      название_только_чтение: ro, шапка: $('#syncTxt').textContent }; })()`,
  S: `(async () => { $('#meBtn').click(); await new Promise(r => setTimeout(r, 2500)); $('#lHelpH').click(); await new Promise(r => setTimeout(r, 300)); return 1; })()`,
  SB: `(async () => { $('#meBtn').click(); await new Promise(r => setTimeout(r, 800)); $('#lCheck').click(); await new Promise(r => setTimeout(r, 1500)); return 1; })()`,
};
app.on('browser-window-created', (_, win) => win.webContents.once('did-finish-load', async () => {
  await new Promise(r => setTimeout(r, 1200));
  let res; try { res = await win.webContents.executeJavaScript(JS[step]); } catch (e) { res = 'ОШИБКА ' + e.message; }
  if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, (await win.webContents.capturePage()).toPNG());
  console.log('ШАГ ' + step + ': ' + JSON.stringify(res, null, 1));
  win.close();
}));
require('./main.cjs');
