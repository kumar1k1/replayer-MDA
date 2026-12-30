'use strict';
/* ПРЕФЛОП ВСЕХ ИГРОКОВ ОДНИМ НАБОРОМ (владелец 30.12.2026, согласовано с Codex). Каждое решение до флопа — ровно одна клетка:
   ситуация с местом агрессора × моё место × эффективный стек × размер, на который отвечаю × перекрываю ли агрессора × мой ход, его размер и чем ответили. Имена статов — lib/predb.js.
   Места считаются от баттона, поэтому число игроков позади уже в самом месте. Столы на двоих не считаем: там другие места. Размеры — только в бб. */
const PS = require('./poststats.js');
const POS = ['EP', 'MP', 'HJ', 'CO', 'BTN', 'SB', 'BB'], pix = (p) => p === 20 ? 5 : p === 21 ? 6 : p >= 5 ? 0 : p >= 3 ? 1 : p === 2 ? 2 : p === 1 ? 3 : 4, og = (p) => { const x = pix(p); return x < 3 ? 0 : x < 5 ? 1 : 2; }; /* место открывшего: ранние / CO, BTN / блайнды */
const SB_ = [8, 12, 16, 20, 25, 40, 60], stk = (x) => { let k = 0; while (k < 7 && x >= SB_[k]) k++; return k; };
/* ситуации: [имя, делить ли по месту открывшего] */
const SIT = [['лимперов 0', 0], ['лимперов 1', 0], ['лимперов 2+', 0],
  ['рейз', 0], ['рейз, коллеров 1', 0], ['рейз, коллеров 2+', 0], ['рейз после лимпа', 0], ['рейз после лимпа, коллеров 1', 0], ['рейз после лимпа, коллеров 2+', 0],
  ['я лимпил, рейз', 0], ['я лимпил, рейз, ещё коллеры', 0],
  ['я открылся, 3-бет', 0], ['я открылся, 3-бет, коллеры 3-бета', 0], ['я открылся, сквиз', 0], ['я открылся, сквиз, коллеры сквиза', 0], ['я открылся, рейз от лимпера или коллера', 0], ['я открылся, рейз от лимпера или коллера, есть коллеры', 0],
  ['я коллировал, сквиз', 1], ['я коллировал, сквиз, есть коллеры', 1], ['я лимпил, 3-бет', 0], ['3-бет, я ещё не ходил', 1], ['3-бет с коллерами, я ещё не ходил', 1],
  ['мой 3-бет, 4-бет открывшего', 0], ['мой 3-бет, 4-бет другого', 0], ['я открылся, чужой 4-бет', 0], ['4-бет, я ещё не ставил рейз', 1], ['5-бет и дальше', 0]];
const OFF = []; let nx = 3; SIT.forEach((s, k) => { if (k < 3) { OFF[k] = k; return; } OFF[k] = nx; nx += 7 * (s[1] ? 3 : 1); }); const NG = nx, NSZ = 5, NAC = 14, NK = 3 + (NG - 3) * NSZ * 2; /* клетка узла: первые 3 — без агрессора */
const NC = 7 * 8 * NK * NAC;
/* размер рейза, бб: n — который по счёту рейз; 0–3 и 4 — олл-ин */
const ZB = { 0: [3, 4, 5.5], 1: [2.1, 2.5, 3.5], 2: [6, 7.5, 9.5], 3: [14, 18, 24] }, szc = (n, to, limp, ai) => { if (ai) return 4; const b = ZB[n === 1 && limp ? 0 : Math.min(3, n)]; let k = 0; while (k < 3 && to > b[k] + 1e-9) k++; return k; };
const cellOf = (p, s, node, a) => ((p * 8 + s) * NK + node) * NAC + a, nodeOf = (sit, ap, op, z, cov) => sit < 3 ? sit : 3 + ((OFF[sit] - 3 + (SIT[sit][1] ? ap * 3 + op : ap)) * NSZ + z) * 2 + cov;
/* h — PS.prep(r); cb(игрок, клетка) */
function run(h, want, cb) { const { r, pre } = h, P = r.P, n = P.length, bb = r.bb; if (n < 3) return; const last = new Array(n).fill(0) /* 0 не ходил, 1 лимп, 2 колл рейза, 3 рейз */, nth = new Array(n).fill(0), out = new Uint8Array(n); let nr = 0, limp = 0, cl = 0, pc = 0, ag = -1, op = -1, ap = -1, agT = 0, agAI = 0, agSz = 0; /* agT: кем был агрессор до рейза; ap — предыдущий рейзер, pc — коллеров перед рейзом */
  for (let k = 0; k < pre.length; k++) { const x = pre[k], i = x.i, rz = x.t >= 3; let ai = false, z = 0;
    if (rz) { let q = 0; for (let j = 0; j < n; j++) if (j !== i && !out[j]) q = Math.max(q, P[j].st - P[j].ante); ai = !!x.ai || x.to >= q - 1e-6; z = szc(nr + 1, x.to / bb, limp, ai); }
    if (want(i) && !(x.t === 0 && nr === 0 && x.call <= 1e-6)) { let sit; const c1 = cl ? 1 : 0; if (!nr) sit = Math.min(2, limp); else if (nr === 1) sit = last[i] === 1 ? 9 + c1 : 3 + (limp ? 3 : 0) + Math.min(2, cl);
      else if (nr === 2) sit = last[i] === 3 ? (agT ? 15 : pc ? 13 : 11) + c1 : last[i] === 2 ? 17 + c1 : last[i] === 1 ? 19 : 20 + (c1 || pc ? 1 : 0); else if (nr === 3) sit = last[i] !== 3 ? 25 : nth[i] === 2 ? (ag === op ? 22 : 23) : 24; else sit = 26;
      let e = 0; if (nr) e = P[ag].st; else for (let j = 0; j < n; j++) if (j !== i && !out[j]) e = Math.max(e, P[j].st); const s = stk(Math.min(P[i].st, e) / bb), node = nr ? nodeOf(sit, pix(P[ag].pos), og(P[op].pos), agAI || x.call >= x.left - 1e-6 ? 4 : agSz, P[i].st > P[ag].st + 1e-6 ? 1 : 0) : sit;
      let v = 0; if (rz) for (let q = k + 1; q < pre.length && pre[q].i !== i; q++) { if (pre[q].t >= 3) { v = 2; break; } if (pre[q].t === 2) v = 1; } const a = x.t === 0 ? 0 : !rz ? 1 : 2 + Math.min(3, z === 4 ? 3 : z > 2 ? 2 : z) * 3 + v; cb(i, cellOf(pix(P[i].pos), s, node, a)); }
    if (x.t === 0) out[i] = 1; else if (rz) { if (!nr) op = i; ap = ag; ag = i; agT = last[i]; agAI = ai; agSz = z; pc = cl; cl = 0; nr++; last[i] = 3; nth[i] = nr; } else if (x.t === 2) { if (!nr) { limp++; last[i] = 1; } else { cl++; if (last[i] !== 3) last[i] = 2; } } } }
/* CTX и NS нужны общей программе прохода (pipeline/rec_banks.cjs) */
module.exports = { POS, SIT, OFF, NG, NK, NSZ, NAC, NC, ZB, stk, pix, og, szc, cellOf, nodeOf, run, CTX: [0], NS: 1 };
