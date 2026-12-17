'use strict';
/* Проверка окна на тестовых данных (во временной папке): npx electron test_ui.cjs <шаг>
   FILL — ввод через форму (PokerStars $, Winamax €, PokerDom ₽) + история; CHECK — пересчёт после перезапуска;
   DAY / POP / MONTH / BUY / RES / RESR / RESF / ALL — снимки (SHOT=папка). */
const { app } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs');
const step = process.argv[process.argv.length - 1];
const T = path.join(os.tmpdir(), 'stakes-test');
app.setPath('userData', T); process.env.STAKES_TEST = '1';
const JS = {
  FILL: `(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    await sleep(2500);                                   // курс из интернета
    const put = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); };
    const room = id => { document.getElementById('fRoomBtn').click(); document.querySelector('#fRoomPop [data-r="' + id + '"]').click(); };
    const rates = { ...data.settings.rates };
    room('ps'); put('fBuy', '55'); put('fCoef', '1,2'); put('fPct', '50'); put('fPrize', '200'); document.getElementById('fSave').click();
    room('wmx'); put('fBuy', '50'); put('fPct', ''); put('fPrize', '100'); const calcW = document.getElementById('calc').innerText; document.getElementById('fSave').click();
    room('pd'); put('fBuy', '1000'); put('fCoef', '1,1'); put('fPct', '30'); put('fPrize', ''); const calcP = document.getElementById('calc').innerText; document.getElementById('fSave').click();
    room('ps'); const backPS = [F.buy.value, F.coef.value, F.pct.value];
    const rnd = a => a[Math.floor(Math.random() * a.length)];
    const d0 = new Date(); d0.setDate(d0.getDate() - 85);
    for (let i = 0; i < 85; i++) { const d = new Date(d0); d.setDate(d0.getDate() + i); if (Math.random() < .25) continue;
      for (let j = 0; j < 2 + Math.floor(Math.random() * 5); j++) {
        const rm = rnd(ROOMS), cur = rm.cur, rate = rateOf(cur);
        const ob = cur === 'EUR' ? rnd([10, 20, 50, 100]) : cur === 'RUB' ? rnd([500, 1000, 3000]) : rnd([11, 22, 33, 55, 109, 215]);
        const op = Math.random() < .17 ? Math.round(ob * (2 + Math.random() * 12)) : 0, pct = rm.id === 'ps' || rm.id === 'gg' ? rnd([0, 30, 50]) : 0;
        data.entries.push({ id: uid(), created: Date.now(), date: iso(d), room: rm.id, cur, rate, ob, op, buyin: r2(ob * rate), prize: r2(op * rate),
          coef: pct ? rnd([1.1, 1.2, 1.25]) : 1, pct, qty: 1, note: '' }); } }
    await flushAll();
    return { курс: rates, расчёт_Winamax: calcW, расчёт_PokerDom: calcP, PS_вернул_свои_значения: backPS, записей: data.entries.length };
  })()`,
  CHECK: `(async () => { const t = byDate(today()).slice(0, 3);
    return t.map(e => ({ рум: e.room, валюта: e.cur, ввёл: e.ob, призовые_ввёл: e.op, курс: e.rate, бай_ин_$: e.buyin, призовые_$: e.prize, мой_результат: calc(e).my.toFixed(2) })); })()`,
  DAY: `1`, POP: `(document.getElementById('fRoomBtn').click(), 1)`, MONTH: `setTab('month'), 1`, BUY: `(setTab('buyins'), 1)`,
  RES: `setTab('res'), 1`, ROI: `(gRoom.add('ps'), setTab('res'), (() => { const s = sum(inMonth(ym.y, ym.m)); return [s.avgBuy.toFixed(2), (s.total / s.qty).toFixed(2), s.myRoi.toFixed(2), (s.my / (s.total - s.received) * 100).toFixed(2), new Set(inMonth(ym.y, ym.m).map(roomOf)).size]; })())`, RESR: `(rMode = 'room', setTab('res'), 1)`, RESF: `(gRoom.add('wmx'), gRoom.add('pd'), setTab('res'), 1)`, ALL: `setTab('all'), 1`,
  CNY: `(async () => { await new Promise(r => setTimeout(r, 2500)); const put = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); };
    document.getElementById('fRoomBtn').click(); document.querySelector('#fRoomPop [data-r="gg"]').click(); const segUSD = !document.getElementById('curRow').hidden;
    document.querySelector('#curSeg [data-c="CNY"]').click(); put('fBuy', '220'); put('fPct', ''); put('fPrize', '1500'); const calcT = document.getElementById('calc').innerText.split('\\n')[0]; document.getElementById('fSave').click();
    put('fBuy', '330'); put('fCoef', '1,2'); put('fPct', '40'); put('fPrize', ''); document.getElementById('fSave').click();
    document.getElementById('fRoomBtn').click(); document.querySelector('#fRoomPop [data-r="ps"]').click(); const psHidden = document.getElementById('curRow').hidden;
    document.getElementById('fRoomBtn').click(); document.querySelector('#fRoomPop [data-r="gg"]').click(); const back = fCur;
    await flushAll(); return { показ_выбора_у_GG: segUSD, у_PS_скрыт: psHidden, GG_вспомнил_юани: back, курс_юаня: data.settings.rates.cny, расчёт: calcT, записи: byDate(today()).map(e => [e.cur, e.ob, e.op, e.buyin, e.prize, calc(e).my.toFixed(2)]) }; })()`,
  CUR4: `(async () => { await new Promise(r => setTimeout(r, 2500)); const put = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); };
    const o = {}; for (const [rm, c, v] of [['ps', 'EUR', 100], ['wmx', 'USD', 50], ['akr', 'RUB', 5000], ['coin', 'CNY', 220]]) { document.getElementById('fRoomBtn').click(); document.querySelector('#fRoomPop [data-r="' + rm + '"]').click(); o[rm + '_по_умолч'] = fCur; document.querySelector('#curSeg [data-c="' + c + '"]').click(); put('fBuy', String(v)); put('fPct', ''); put('fPrize', String(v * 3)); document.getElementById('fSave').click(); }
    const R0 = R(); await flushAll(); return { ...o, кнопки: [...document.querySelectorAll('#curSeg button')].map(b => b.textContent), записи: byDate(today()).map(e => [e.room, e.cur, e.ob, e.buyin, (e.ob * rateOf(e.cur)).toFixed(2), e.prize, calc(e).my.toFixed(2)]), итог: sum(byDate(today())).my.toFixed(2) }; })()`,
  ALIGN: `(async () => { const d = today(); const add = (cur, ob, op, pct, coef) => { const rate = rateOf(cur); data.entries.push({ id: uid(), created: Date.now(), date: d, room: 'gg', cur, rate, ob, op, buyin: r2(ob * rate), prize: r2(op * rate), coef, pct, qty: 1, note: '' }); };
    add('CNY', 330, 75, 0, 1); add('USD', 50, 0, 0, 1); add('CNY', 220, 50, 18, 1.25); add('USD', 108, 0, 25, 1.2); add('CNY', 550, 0, 0, 1); add('USD', 54, 25, 0, 1); add('CNY', 110, 75, 0, 1); render(); return 1; })()`,
  DRANGE: `(dcMode = 'range', renderDayChart(), 1)`,
  DCH: `(document.getElementById('dChart').scrollIntoView({ block: 'end' }), 1)`,
  DCHR: `(dcMode = 'range', renderDayChart(), document.getElementById('dChart').scrollIntoView({ block: 'end' }), 1)`,
  WR: `(async () => { const put = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); };
    put('wrBb', '−12,5'); put('wrHands', '2000'); day = addDays(today(), -1); render(); put('wrBb', '30'); put('wrHands', '6000'); day = addDays(today(), -2); render(); put('wrBb', '5');
    day = today(); render(); const dayT = document.getElementById('smTiles').innerText.replace(/\\n/g, ' | ');
    smMode = 'month'; renderSum(); const monT = document.getElementById('smTiles').innerText.replace(/\\n/g, ' | ');
    const s = sum(inMonth(ym.y, ym.m)); await flushAll();
    return { день: dayT, месяц: monT, сверка_ABI: (s.total / s.qty).toFixed(2), сверка_профит: s.my.toFixed(2), wr: data.wr }; })()`,
  SM: `(smMode = 'month', render(), 1)`,
  DCS: `(dcSel.add('gg'), dcSel.add('pd'), renderDayChart(), document.getElementById('dChart').scrollIntoView({ block: 'end' }), 1)`,
  WRC: `(document.getElementById('wrBb').value = '12,5', document.getElementById('wrBb').dispatchEvent(new Event('input')), document.getElementById('smWr').scrollIntoView({ block: 'end' }), 1)`,
  WR2: `(async () => { const put = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); }; const st = () => document.getElementById('wrSt').className.split(' ')[1] + ': ' + document.getElementById('wrSt').innerText;
    const o = [st()]; put('wrBb', '38.4'); put('wrHands', '767'); o.push(st(), JSON.stringify(data.wr[day] || null));
    document.getElementById('wrBb').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); o.push(st(), JSON.stringify(data.wr[day]));
    put('wrBb', '40'); o.push(st()); document.getElementById('dPrev').click(); o.push(document.getElementById('wrBb').value + '|' + st()); document.getElementById('dNext').click(); o.push(document.getElementById('wrBb').value + '|' + st());
    document.getElementById('wrBb').scrollIntoView({ block: 'center' }); await flushAll(); return o; })()`,
  MSEL: `(setTab('month'), document.querySelector('#cal [data-day="' + today() + '"]').click(), [tab, mSel, document.getElementById('mBuyT').textContent])`,
  RRNG: `(()=>{try{return (setTab('res'), document.querySelector('#rScope [data-s=range]').click(), document.getElementById('rFrom').value = '2026-12-05', document.getElementById('rFrom').dispatchEvent(new Event('change')), [rFrom, rTo, document.getElementById('rTitle').textContent, document.getElementById('rAxis').textContent, document.getElementById('rTblTitle').textContent])}catch(e){return e.stack}})()`,
  BRNG: `(setTab('res'), rScope='all', render(), document.getElementById('rLo').value='30', document.getElementById('rLo').dispatchEvent(new Event('input')), document.getElementById('rHi').value='60', document.getElementById('rHi').dispatchEvent(new Event('input')), [document.getElementById('rRngN').textContent, sum(rf(E())).qty, E().filter(e=>e.buyin>=30&&e.buyin<=60).length, document.querySelector('.kpis')?.innerText.slice(0,120)])`,
  WR3: `(async () => { const st = () => { const e = document.getElementById('wrSt'); return e.hidden ? 'скрыто' : e.innerText; }; const el = document.getElementById('wrBb'); el.value = '12'; el.dispatchEvent(new Event('input')); const o = [st()]; document.getElementById('wrOk').click(); o.push(st()); await new Promise(r => setTimeout(r, 3000)); o.push(st()); el.value = '15'; el.dispatchEvent(new Event('input')); o.push(st()); return o; })()`,
  KEV: `(() => { data.wr = { '2026-12-01': { bb: 10, hands: 1000 }, '2026-12-05': { bb: -20, hands: 3000 }, '2026-11-20': { bb: 50, hands: 500 } }; setTab('res'); rScope = 'month'; render(); const g = () => [...document.querySelectorAll('.kpi')].pop().innerText.replace(/\\n/g, ' | '); const o = [g()]; rScope = 'all'; render(); o.push(g()); delete data.wr['2026-12-05'].hands; rScope = 'month'; render(); o.push(g()); return o; })()`,
  RTBL: `(async () => { setTab('res'); document.getElementById('rRoomTbl').scrollIntoView(); await flushAll(); return document.querySelector('#rBuyTbl thead').innerText; })()`,
  RRST: `(() => { setTab('res'); document.querySelector('#rScope [data-s=range]').click(); document.getElementById('rFrom').value = '2026-12-10'; document.getElementById('rFrom').dispatchEvent(new Event('change')); const a = document.getElementById('rTitle').textContent; document.getElementById('rReset').click(); return [a, document.getElementById('rTitle').textContent, document.getElementById('rRange').hidden, rFrom]; })()`,
  DTBL: `(async () => { document.querySelector('table.dl').scrollIntoView(); await flushAll(); return document.querySelector('table.dl thead').innerText; })()`,
  HR: `(async () => { const put = (id, v) => { const el = document.getElementById(id); el.value = v; el.dispatchEvent(new Event('input')); }; const tile = () => [...document.querySelectorAll('#smTiles .tile')].find(x => x.innerText.includes('В ЧАС') || x.innerText.includes('в час')).innerText.replace(/\\n/g, ' | ');
    const o = []; put('wrTime', '5:30'); document.getElementById('wrOk').click(); o.push(JSON.stringify(data.wr[day]), tile(), (sum(byDate(day)).my / 5.5).toFixed(2));
    shiftPeriod(-1); put('wrTime', '4,5'); put('wrBb', '10'); document.getElementById('wrOk').click(); const d2 = day; o.push(JSON.stringify(data.wr[day]));
    smMode = 'month'; renderSum(); o.push(tile(), ((sum(byDate(d2)).my + sum(byDate(addDays(d2, 1))).my) / 10).toFixed(2));
    document.getElementById('wrTime').scrollIntoView({ block: 'center' }); await flushAll(); return o; })()`,
  FMT: `(async () => { const f = ['fo','tb','ht','pko','my']; data.entries.forEach((e, i) => { e.fmt = f[i % 5]; }); save(); smMode = 'month'; render(); await flushAll(); const o = [document.getElementById('fmtSeg').innerText.replace(/\\n/g, '|'), document.getElementById('smFmt').innerText.replace(/\\n/g, '|').slice(0, 300)]; document.getElementById('smFmt').scrollIntoView({ block: 'center' }); await flushAll(); return o; })()`,
  FMTD: `(async () => { smMode = 'day'; render(); document.querySelector('table.dl').scrollIntoView({ block: 'start' }); await flushAll(); return document.querySelector('table.dl thead').innerText.replace(/\\s+/g, ' '); })()`,
  FMTM: `(async () => { tab = 'month'; render(); document.getElementById('mFmt').scrollIntoView({ block: 'center' }); await flushAll(); return 1; })()`,
  FMTR: `(async () => { document.querySelector('[data-t=res]').click(); render(); document.getElementById('rFmt').scrollIntoView({ block: 'center' }); await flushAll(); return document.getElementById('rFmt').innerText.replace(/\\n/g, '|').slice(0, 200); })()`,
  FMTF: `(async () => { document.querySelector('[data-t=res]').click(); rScope = 'all'; render(); const all = sum(rf(E())).qty; document.querySelector('#rFmts [data-f=tb]').click(); await flushAll(); const n = sum(rf(E())).qty, d = E().filter(e => e.fmt === 'tb').length; document.getElementById('rFmts').scrollIntoView({ block: 'start' }); window.scrollBy(0, -420); await flushAll(); return [all, n, d, document.querySelector('.kpi small').parentElement.innerText.replace(/\\n/g, '|')]; })()`,
  SYNC: `(() => { const o = []; shiftPeriod(-1); o.push([day, F.date.value]); shiftPeriod(-1); o.push([day, F.date.value]); document.getElementById('dNext').click(); o.push([day, F.date.value]); F.date.value = '2026-11-05'; F.date.dispatchEvent(new Event('input')); o.push([day, F.date.value, document.getElementById('pLabel').textContent]); return o; })()`,
};
app.on('browser-window-created', (_, win) => {
  /* окно за краем экрана, без фокуса и без значка на панели задач: проверка не мигает у владельца */
  const inact = win.showInactive.bind(win); win.setSkipTaskbar(true); win.setFocusable(false);
  win.setBounds({ x: -6000, y: -6000, width: 1536, height: 908 });
  win.show = () => inact(); win.maximize = () => {}; win.focus = () => {};
  win.webContents.once('did-finish-load', async () => {
  await new Promise(r => setTimeout(r, 900));
  let res; try { res = await win.webContents.executeJavaScript(JS[step]); } catch (e) { res = 'ОШИБКА ' + e.message; }
  await new Promise(r => setTimeout(r, 500));
  if (process.env.SHOT) fs.writeFileSync(path.join(process.env.SHOT, step + '.png'), (await win.webContents.capturePage()).toPNG());
  console.log('ШАГ ' + step + ': ' + JSON.stringify(res, null, 1));
  win.close();
}); });
require('./main.cjs');
