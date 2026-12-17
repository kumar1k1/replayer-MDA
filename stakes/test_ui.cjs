'use strict';
/* Проверка окна на тестовых данных (во временной папке): npx electron test_ui.cjs <шаг>
   FILL — ввод через форму + проверка расчётов и сохранения; DAY / MONTH / BUY / ALL — снимки вкладок (SHOT=папка). */
const { app } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs');
const step = process.argv[process.argv.length - 1];
const T = path.join(os.tmpdir(), 'stakes-test');
app.setPath('userData', T);
const JS = {
  FILL: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const put = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); };
    put('fBuy', '55'); put('fCoef', '1,2'); put('fPct', '50'); put('fPrize', '200');
    const calcTxt = document.getElementById('calc').innerText;
    document.getElementById('fSave').click();
    put('fBuy', '109'); put('fCoef', '1.15'); put('fPct', '40%'); document.getElementById('fSave').click();
    put('fBuy', '33'); put('fPct', ''); put('fPrize', '90'); const calcNo = document.getElementById('calc').innerText; document.getElementById('fSave').click();
    put('fBuy', '0'); document.getElementById('fSave').click(); const err = document.getElementById('fErr').textContent;
    // тестовая история: 3 месяца
    const rnd = (a) => a[Math.floor(Math.random() * a.length)];
    const d0 = new Date(); d0.setDate(d0.getDate() - 85);
    for (let i = 0; i < 85; i++) { const d = new Date(d0); d.setDate(d0.getDate() + i); if (Math.random() < .25) continue;
      for (let j = 0; j < 2 + Math.floor(Math.random() * 5); j++) data.entries.push({ id: uid(), created: Date.now(), date: iso(d), name: rnd(['Bounty Builder', 'Big $22', 'Mini Main', 'Daily Hyper', 'Sunday Million', '']),
        buyin: rnd([11, 22, 33, 55, 55, 109, 215]), coef: rnd([1.1, 1.15, 1.2, 1.2, 1.25, 1.3]), pct: rnd([0, 0, 30, 40, 50, 50, 60]), qty: 1, prize: Math.random() < .17 ? Math.round(Math.random() * 900) : 0, note: '' }); }
    await flushAll();
    return { расчёт: calcTxt, без_продажи: calcNo, ошибка_пустого: err, записей: data.entries.length };
  })()`,
  CHECK: `(async () => { const t = byDate(today()); const s = sum(t.slice(0, 3));
    return { сегодня: t.slice(0, 3).map(e => [e.buyin, e.coef, e.pct, e.prize, calc(e).my.toFixed(2), calc(e).pure.toFixed(2)]), итог_мой: s.my.toFixed(2), итог_без: s.pure.toFixed(2), получено: s.received.toFixed(2), наценка: s.markup.toFixed(2), номинал: s.nominal.toFixed(2), ср_коэф: s.coef.toFixed(4), всего: data.entries.length }; })()`,
  DAY: `1`, MONTH: `setTab('month'), 1`, BUY: `(setTab('buyins'), openBuy = 55, renderBuy(), 1)`, ALL: `setTab('all'), 1`, RES: `setTab('res'), 1`, RESY: `(rScope = 'year', setTab('res'), 1)`, RESF: `(rBuy.add(55), rBuy.add(215), rMode = 'split', setTab('res'), 1)`, RESF2: `(rBuy.add(55), setTab('res'), [sum(rf(inMonth(ym.y, ym.m))).my.toFixed(2), sum(inMonth(ym.y, ym.m).filter(e => e.buyin === 55)).my.toFixed(2)])`,
};
app.on('browser-window-created', (_, win) => win.webContents.once('did-finish-load', async () => {
  await new Promise(r => setTimeout(r, 900));
  let res; try { res = await win.webContents.executeJavaScript(JS[step]); } catch (e) { res = 'ОШИБКА ' + e.message; }
  await new Promise(r => setTimeout(r, 500));
  if (process.env.SHOT) fs.writeFileSync(path.join(process.env.SHOT, step + '.png'), (await win.webContents.capturePage()).toPNG());
  console.log('ШАГ ' + step + ': ' + JSON.stringify(res, null, 1));
  win.close();
}));
require('./main.cjs');
