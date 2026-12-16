'use strict';
/* Проверка совместной работы: два «компьютера» (две папки настроек) на одной общей папке раздач.
   node: npx electron test_share.cjs <шаг>  — шаги запускает tests/… вручную по порядку: old A1 B A2
   Раздачи владельца не трогает (всё во временной папке). */
const { app, BrowserWindow } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs');
const step = process.argv[process.argv.length - 1];
const T = path.join(os.tmpdir(), 'razbor-share-test');
const who = (step === 'B' || step === 'N2') ? 'B' : 'A';
app.setPath('userData', path.join(T, 'user' + who));
if (step !== 'old') {
  const sf = path.join(T, 'user' + who, 'settings.json');
  const s = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {};
  s.me = who === 'A' ? { id: 'userAAA1', name: 'Дима', color: '#34d399' } : { id: 'userBBB2', name: 'Саша', color: '#60a5fa' };
  s.root = path.join(T, 'shared');
  fs.mkdirSync(path.dirname(sf), { recursive: true }); fs.writeFileSync(sf, JSON.stringify(s));
}
const mk = `const mk = t => new Promise(r => { const c = document.createElement('canvas'); c.width = 400; c.height = 300;
  const g = c.getContext('2d'); g.fillStyle = '#264'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#fff'; g.fillText(t, 50, 150);
  c.toBlob(b => r(new File([b], 'a.png', { type: 'image/png' }))); });
  const tone = async () => { const ac = new AudioContext(), o = ac.createOscillator(), d = ac.createMediaStreamDestination(); o.connect(d); o.start();
    const mr = new MediaRecorder(d.stream), ch = []; mr.ondataavailable = e => ch.push(e.data); mr.start();
    await new Promise(r => setTimeout(r, 800)); mr.stop(); await new Promise(r => mr.onstop = r); return new Blob(ch).arrayBuffer(); };
  const wait = ms => new Promise(r => setTimeout(r, ms));`;
const JS = {
  M: `(async () => { ${mk} await wait(500);
    await addHands([await mk('m1')]); await addHands([await mk('m2')]); await flushAll();
    const s = await api.settings(), old = s.root, nw = old + '_облако';
    const n = await api.countHands(old);
    const copied = await api.saveSettings({ me: s.me, root: nw, copyFrom: old });
    await reload();
    const again = await api.saveSettings({ me: s.me, root: nw, copyFrom: old });
    return { в_старой: n, скопировано: copied, в_ленте: hands.length, повторно: again, папка: (await api.settings()).root }; })()`,
  N1: `(async () => { ${mk} await wait(500);
    await addHands([await mk('a1')]); $('#note').value = 'коммент Димы'; $('#note').dispatchEvent(new Event('input')); await flushAll();
    await addHands([await mk('a2')]); await addHands([await mk('a3')]); select(null);
    return { новые: $('#cNew b').textContent, без_коммента: $('#cWait b').textContent }; })()`,
  N2: `(async () => { ${mk} await wait(500);
    const r = { новые_до: $('#cNew b').textContent, без_коммента_до: $('#cWait b').textContent,
      метки: [...document.querySelectorAll('.hand .chip.new, .hand .chip.wait')].map(c => c.textContent.trim()) };
    $('#cNew').click(); r.показано = [...document.querySelectorAll('.hand')].filter(e => e.style.display !== 'none').length;
    $('#fNext').click(); await wait(300);
    $('#note').value = 'ответ Саши'; $('#note').dispatchEvent(new Event('input')); await flushAll(); await wait(300);
    r.новые_после = $('#cNew b').textContent; r.без_коммента_после = $('#cWait b').textContent; r.открыта = H(cur).notes.map(n => n.text);
    return r; })()`,
  N3: `(async () => { await new Promise(r => setTimeout(r, 500));
    return { новые: $('#cNew b').textContent, без_коммента: $('#cWait b').textContent,
      метки: [...document.querySelectorAll('.hand .chip.new')].map(c => c.textContent.trim()), x: $('#cWait').click() }; })()`,
  view: `(async () => { await new Promise(r => setTimeout(r, 500)); const h = hands.find(h => h.title === 'Дима: KQs 3-бет'); select(h.id); document.activeElement.blur();
    await new Promise(r => setTimeout(r, 900)); return 'ok'; })()`,
  // прежняя версия: раздача в хранилище программы — проверка переноса
  old: `(async () => { ${mk}
    const db = await new Promise(ok => { const r = indexedDB.open('razbor-hands', 1); r.onupgradeneeded = () => r.result.createObjectStore('spots', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); });
    const f = await mk('старая');
    await new Promise(ok => { const t = db.transaction('spots', 'readwrite'); t.objectStore('spots').put({ id: 'old1', created: 1000, title: 'старая раздача', comment: 'старый комментарий',
      img: { id: 'i', blob: f }, att: [{ id: 'a', blob: f }], voice: [] }); t.oncomplete = ok; });
    return 'записано'; })()`,
  A1: `(async () => { ${mk}
    await wait(500);
    const before = hands.length;
    await addHands([await mk('раздача Димы')]);
    const id = cur;
    $('#title').value = 'Дима: KQs 3-бет'; $('#title').dispatchEvent(new Event('input'));
    $('#note').value = 'мой комментарий'; $('#note').dispatchEvent(new Event('input'));
    await attach([await mk('доп Димы')]);
    await reload();
    return { перенесено: before, раздач: hands.length, старая: hands.find(h => h.title === 'старая раздача')?.notes[0]?.text };
  })()`,
  B: `(async () => { ${mk}
    await wait(500);
    const dima = hands.find(h => h.title === 'Дима: KQs 3-бет');
    select(dima.id);
    $('#note').value = 'комментарий Саши'; $('#note').dispatchEvent(new Event('input'));
    await reload();
    const crossOnDima = !!document.querySelector('.hand[data-id="' + dima.id + '"] .hx');
    const delOther = await api.delHand(dima.id);
    const delOtherAtt = await api.delMedia('att', dima.id, H(dima.id).att[0].id);
    await flushAll();
    await addHands([await mk('раздача Саши')]);
    const sasha = cur;
    const crossOnMine = !!document.querySelector('.hand[data-id="' + sasha + '"] .hx');
    return { видит_раздач: hands.length, видит_коммент_Димы: dima.notes.find(n => n.author === 'userAAA1')?.text,
      имя_Димы: nameOf('userAAA1'), цвет_Димы: colorOf('userAAA1'), крестик_на_чужой: crossOnDima, крестик_на_своей: crossOnMine,
      удалил_чужую: delOther, удалил_чужой_скрин: delOtherAtt };
  })()`,
  A2: `(async () => { await new Promise(r => setTimeout(r, 500));
    const dima = hands.find(h => h.title === 'Дима: KQs 3-бет');
    select(dima.id);
    const other = document.querySelector('#others .oc');
    const chips = [...document.querySelectorAll('.hand[data-id="' + dima.id + '"] .chip')].map(c => c.textContent.trim());
    const sasha = hands.find(h => h.author === 'userBBB2');
    // удаление своей раздачи
    window.confirm = () => true;
    const own = hands.find(h => h.title === 'старая раздача');
    await delHand(own.id);
    return { раздач: hands.length, раздача_Саши_видна: !!sasha, коммент_Саши: other?.textContent.replace(/\\s+/g, ' ').trim(),
      цвет_коммента: other?.style.getPropertyValue('--c'), подписи: chips,
      своя_удалена: !H(own.id) };
  })()`,
};
app.on('browser-window-created', (_, win) => {
  win.webContents.once('did-finish-load', async () => {
    await new Promise(r => setTimeout(r, 1200));
    let res; try { res = await win.webContents.executeJavaScript(JS[step]); } catch (e) { res = 'ОШИБКА ' + e.message; }
    console.log('ШАГ ' + step + ': ' + JSON.stringify(res, null, 1));
    if (process.env.SHOT) { const img = await win.webContents.capturePage(); fs.writeFileSync(process.env.SHOT, img.toPNG()); }
    win.close();
  });
});
require('./main.cjs');
