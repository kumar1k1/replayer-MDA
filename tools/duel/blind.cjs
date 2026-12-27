'use strict';
/* Видит ли модель чужое? Все её решения из сыгранных раздач повторяем с одинаковым случаем: 1) как было; 2) ваши карты спрятаны — любое обращение к ним останавливает программу; 3) ваши карты заменены другими; 4) заменены ещё не открытые карты стола.
   Ход и выгода должны совпасть до последнего знака. Для контроля — 5) заменены карты самой модели: тут ходы обязаны меняться. node tools/duel/blind.cjs [сек] [с какого] [шаг]; NR — доигрываний */
const EN = require('./engine.cjs'), GM = require('../post2/game.cjs'), fs = require('fs'), path = require('path'), D = path.join(__dirname, '../../pipeline/rec/пост2/битва/'), SEC = +(process.argv[2] || 60), { HA, HB } = GM, real = Math.random;
let s = 1; const seed = (x) => { s = x | 1; Math.random = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }, act = (d, k) => { seed(k); return JSON.stringify(EN.duel(d, +(process.env.NR || 60))); };
const Q = [], seen = new Set(); for (const f of fs.readdirSync(D).filter(x => /\.json$/.test(x))) for (const d of JSON.parse(fs.readFileSync(D + f)).H) { const key = d.bd + '|' + d.hm; if (seen.has(key)) continue; seen.add(key); d.A.forEach((a, k) => { if (a[0] === 1) Q.push([d, k]); }); } Q.sort((a, b) => (a[0].id * 7919 + a[1] * 31) % 1009 - (b[0].id * 7919 + b[1] * 31) % 1009);
const t0 = Date.now(), R = { hid: 0, ha: 0, bd: 0, hm: 0 }; let n = 0, nb = 0, touch = 0;
for (let q0 = +(process.argv[3] || 0); q0 < Q.length; q0 += +(process.argv[4] || 1)) { const [d, k] = Q[q0];
  if (Date.now() - t0 > SEC * 1000) break; const x = { ...d, A: d.A.slice(0, k) }, g = EN.see(x, 1, k).g, open = g.nb, sd = d.id * 1000 + k, a = act(x, sd); n++;
  const free = [...Array(52).keys()].filter(c => !d.bd.includes(c) && ![HA[d.hm], HB[d.hm], HA[d.ha], HB[d.ha]].includes(c)), pick = () => free.splice(Math.floor(real() * free.length), 1)[0];
  const y = { ...x }; delete y.ha; Object.defineProperty(y, 'ha', { enumerable: false, get() { touch++; throw Error('обращение к картам владельца'); } }); try { if (act(y, sd) !== a) R.hid++; } catch (e) { R.hid++; }
  if (act({ ...x, ha: GM.HI[pick() * 52 + pick()] }, sd) !== a) R.ha++;
  if (open < 5) { nb++; const b = d.bd.slice(); for (let q = open; q < 5; q++) b[q] = pick(); if (act({ ...x, bd: b }, sd) !== a) R.bd++; }
  if (act({ ...x, hm: GM.HI[pick() * 52 + pick()] }, sd) !== a) R.hm++;
}
console.log('решений', n, '| ваши карты спрятаны: ход изменился', R.hid, ', обращений к ним', touch, '| ваши карты заменены:', R.ha, '| будущие карты стола заменены:', R.bd, 'из', nb, '| контроль, карты модели заменены:', R.hm);
