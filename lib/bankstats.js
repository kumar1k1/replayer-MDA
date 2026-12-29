'use strict';
/* ЕДИНЫЙ НАБОР ЛИНИЙ ДЛЯ ВСЕХ БАНКОВ (владелец 30.12.2026: «арсенал для одного банка широкий, для другого ограничен — так не должно быть»).
   Каждое решение игрока после флопа — ровно одна клетка: банк × роль × место × стек × что было на прошлых улицах × вид решения × ход с размером и ответом соперников. Набор клеток одинаков для любого банка,
   поэтому конбет, донк, проб, отложка, блок-бет, чек-рейз, вторая и третья ставка, ответы на каждый размер есть везде. Имена статов — lib/bankdb.js. */
const PS = require('./poststats.js'), { SP, spotOf } = require('../tools/post2/spots.cjs');
const HUB = [...Object.keys(SP), 'Y', 'Z', 'W'], NAMES = { ...Object.fromEntries(Object.entries(SP).map(([k, v]) => [k, v[0]])), Y: '3-бет, коллирует не открывший', Z: 'За столом двое', W: 'Редкие банки вдвоём', m0: 'На нескольких: лимп-банк', m1: 'На нескольких: один рейз', m2: 'На нескольких: 3-бет и больше' };
/* место: вдвоём 0 — без позиции, 1 — в позиции; на нескольких 0 первый, 1 в середине, 2 последний. Роль: 0 — рейзил последним, 1 — коллировал; в лимп-банке у всех 1 */
const CTX = []; for (const b of HUB) for (let r = 0; r < 2; r++) for (let p = 0; p < 2; p++) CTX.push([b, r, p]); for (const b of ['m0', 'm1', 'm2']) for (let r = 0; r < 2; r++) for (let p = 0; p < 3; p++) CTX.push([b, r, p]); const CI = new Map(CTX.map((c, i) => [c.join('|'), i]));
/* прошлая улица глазами игрока: 0 чек-чек, 1 я поставил — заколлировали, 2 поставили — я заколлировал, 3 я рейзил — заколлировали, 4 я ставил, меня рейзили — заколлировал, 5 больше двух ставок или колл чужого рейза */
const NS = 4, NHI = 43, NO = 86, NC = CTX.length * NS * NHI * NO, stk = (x) => x < 20 ? 0 : x < 40 ? 1 : x < 60 ? 2 : 3;
const SZ = ['до 36%', '36–60%', '60–90%', '90%+', 'олл-ин'], RS = ['небольшой', 'крупный', 'олл-ин'];
/* вид решения: 0 ставки ещё нет (0 чек; дальше размер × ответ), 1 против ставки (размер × [пас, колл, рейз + ответ]), 2 рейзили мою ставку, 3 переставили мой рейз, 4 до меня две чужие агрессии подряд */
const K0 = [0, 16, 41, 56, 71], bsz = (p, ai) => ai ? 4 : p < 36 ? 0 : p < 60 ? 1 : p < 90 ? 2 : 3, rsz = (p, ai) => ai ? 2 : p < 60 ? 0 : 1;
const cellOf = (c, s, h, o) => ((c * NS + s) * NHI + h) * NO + o;
/* 3-бет без лимпов и коллов открытия, открывший сбросил, ответил колл посторонний */ const cold = (h) => h.rais.length === 2 && h.vol.filter(x => x.t === 2).length === 1 && h.vol[h.vol.length - 1].t === 2 && h.vol[h.vol.length - 1].i !== h.rais[0].i;
/* h — PS.prep(r); cb(игрок, клетка) на каждое решение игроков, для кого want(номер) истинно */
function run(h, want, cb) { const { r, F, S, rais } = h, n = F.length; if (!h.nF || n < 2) return; const first = S.find(x => x.s > 0); if (!first) return; const P = r.P, agg = rais.length ? rais[rais.length - 1].i : -1; let b;
  if (n === 2) b = P.length === 2 ? 'Z' : spotOf(r) || (cold(h) ? 'Y' : 'W'); else b = 'm' + Math.min(2, rais.length);
  const inv = P.map(p => p.ante); let i0 = 0; while (i0 < S.length && S[i0].s === 0) { inv[S[i0].i] += S[i0].after - S[i0].pot; i0++; }
  for (const m of F) { if (!want(m)) continue; let mo = 0; for (const j of F) if (j !== m) mo = Math.max(mo, P[j].st); const s = stk(Math.min(P[m].st, mo) / r.bb), pos = n === 2 ? (first.i === m ? 0 : 1) : F[0] === m ? 0 : F[n - 1] === m ? 2 : 1, c = CI.get(b + '|' + (agg === m ? 0 : 1) + '|' + pos);
    const iv = inv.slice(), al = new Set(F), hist = []; let st = 1, nb = 0, last = -1, mine = [], prev = 0, pai = false;
    const close = () => { hist.push(!nb ? 0 : nb === 1 ? (last === m ? 1 : 2) : nb === 2 ? (last === m ? 3 : mine.length ? 4 : 5) : 5); nb = 0; last = -1; mine = []; };
    for (let k = i0; k < S.length; k++) { const x = S[k]; while (st < x.s) { close(); st++; } const left = (j) => P[j].st - iv[j]; let ai = false; if (x.t >= 3) { ai = !!x.ai; if (!ai) { let q = 0; for (const j of al) if (j !== x.i) q = Math.max(q, left(j) - 0); ai = x.after - x.pot - x.call >= q - 1e-6 && q > 0 && x.after - x.pot >= q - 1e-6; } }
      if (x.i === m) { const hi = st === 1 ? 0 : st === 2 ? 1 + hist[0] : 7 + hist[0] * 6 + hist[1]; let o, kind = !nb ? 0 : nb === 1 ? 1 : mine.length && nb === mine[mine.length - 1] + 1 ? (nb === 2 ? 2 : 3) : 4, v = 0; if (x.t >= 3) for (let q = k + 1; q < S.length && S[q].s === x.s && S[q].i !== m; q++) { if (S[q].t === 4) { v = 2; break; } if (S[q].t === 2) v = 1; }
        const a = x.t === 0 ? 0 : x.t === 2 ? 1 : 2 + v, f = nb && (pai || x.call >= x.left - 1e-6); if (!kind) { if (x.t === 0) o = -1; /* пас без ставки — не решение */ else o = x.t === 1 ? 0 : 1 + bsz(x.sz, ai) * 3 + v; } else if (kind === 1) o = K0[1] + bsz(prev, f) * 5 + a; else o = K0[kind] + rsz(prev, f) * 5 + a; if (o >= 0) cb(m, cellOf(c, s, hi, o)); }
      iv[x.i] += x.after - x.pot; if (x.t === 0) { al.delete(x.i); if (x.i === m) break; } if (x.t >= 3) { nb++; last = x.i; if (x.i === m) mine.push(nb); prev = x.sz; pai = ai; } } } }
module.exports = { CTX, CI, HUB, NAMES, NS, NHI, NO, NC, SZ, RS, K0, stk, cellOf, run };
