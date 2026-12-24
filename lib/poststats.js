'use strict';
/* Статы по полной записи раздачи (lib/handrec.js). Раздача глазами игрока — строка ходов по улицам «флоп/тёрн/ривер»:
   мои ходы — ПРОПИСНЫЕ (X чек, B ставка, R рейз, C колл, F фолд), соперника — строчные (x b r c f), третьего — q чек, w ставка, e рейз, t колл, y фолд.
   Стат = [контекст, линия до моего хода (regex), мои ходы, которые считаем]. Возможность — линия сыграна и мой ход был. */
const { cards } = require('./handrec.js');
const BLIND = (p) => p === 20 || p === 21;
const LM = ['F', 'X', 'C', 'B', 'R'], LO = ['f', 'x', 'c', 'b', 'r'], LT = ['y', 'q', 't', 'w', 'e'];
/* общая часть раздачи: префлоп, кто на флопе, банк перед каждым действием */
function prep(r) {
  const n = r.P.length, cur = new Array(n).fill(0), inv = r.P.map(p => p.ante); let pot = inv.reduce((a, b) => a + b, 0), st = 0, mx = 0; const fold = new Array(n).fill(false), S = [], pre = [];
  for (let k = 0; k < r.A.length; k++) { const [s, i, t, a, ai] = r.A[k]; if (s !== st) { cur.fill(0); mx = 0; st = s; }
    const x = { k, s, i, t, ai, pot, call: Math.max(0, mx - cur[i]), mx, my: cur[i], sz: 0, mul: 0, to: 0, left: r.P[i].st - inv[i] }; let add = 0;
    if (t === 0) fold[i] = true; else if (t === 2) add = a; else if (t >= 3) { add = t >= 5 ? a : a - cur[i]; x.to = t >= 5 ? cur[i] + a : a; if (t === 3) x.sz = pot ? a / pot * 100 : 0; if (t === 4) { x.mul = mx ? a / mx : 0; x.sz = (a - mx) / (pot + (mx - cur[i])) * 100; } mx = Math.max(mx, x.to); }
    cur[i] += add; inv[i] += add; pot += add; x.after = pot; if (s === 0 && t < 5) pre.push(x); S.push(x); }
  const F = []; for (let i = 0; i < n; i++) if (!fold[i] || S.some(x => x.i === i && x.t === 0 && x.s > 0)) F.push(i);
  const nF = r.bd.length >= 3 ? F.length : 0;
  /* кто ходит первым после флопа: SB, BB, дальше по кругу к баттону */
  const ord = F.slice().sort((a, b) => rank(r.P[a].pos) - rank(r.P[b].pos));
  const vol = pre.filter(x => x.t === 2 || x.t === 4 || x.t === 3), rais = vol.filter(x => x.t >= 3);
  return { r, S, pre, F: ord, nF, vol, rais, alive: r.P.map((_, i) => !fold[i]) };
}
const rank = (p) => (p === 20 ? -2 : p === 21 ? -1 : 100 - p);
/* контексты постфлопа для игрока me → список имён */
function ctx(h, me) {
  const { r, vol, rais, F } = h, P = r.P, o = []; if (!h.nF || !F.includes(me)) return o; const pm = P[me].pos, oth = F.filter(i => i !== me), hu = F.length === 2, op = hu ? P[oth[0]].pos : null, limp = vol.filter(x => x.t === 2 && (!rais.length || x.k < rais[0].k));
  if (hu) o.push('HU');
  if (rais.length === 1 && !limp.length) { const R = rais[0].i, cc = vol.filter(x => x.t === 2).map(x => x.i);
    if (hu && cc.length === 1) { const a = P[R].pos, b = P[cc[0]].pos;
      if (a === 20 && b === 21) o.push(me === R ? 'SB_R' : 'BB_C');
      else if (b === 21) o.push(me === R ? 'RvBB' : 'BBvR'); else if (b === 20) o.push(me === R ? 'RvSB' : 'SBvR'); else o.push(me === R ? 'RvCC' : 'CCvR'); }
    if (F.length === 3 && cc.length === 2 && pm === 21 && me !== R) { const t = cc.find(i => i !== me); if (P[t].pos === 20) o.push('BB3_SB'); else if (P[R].pos !== 20) o.push('BB3_CC'); }
    if (F.length >= 3 && me === R) o.push(oth.every(i => rank(P[i].pos) < rank(pm)) ? 'MWR_IP' : 'MWR_OOP'); if (F.length >= 3 && me !== R) o.push(rank(P[me].pos) === Math.max(...F.map(i => rank(P[i].pos))) ? 'MWC_IP' : 'MWC_OOP'); }
  if (hu && F.every(i => BLIND(P[i].pos)) && vol.every(x => BLIND(P[x.i].pos))) { const sb = pm === 20;
    if (!rais.length) o.push(sb ? 'SB_L' : 'BB_X');
    if (rais.length === 1 && limp.length === 1 && P[rais[0].i].pos === 21) o.push(sb ? 'SB_CI' : 'BB_I');
    if (rais.length === 2 && !limp.length && P[rais[0].i].pos === 20) o.push(sb ? 'SB_C3' : 'BB_3B'); }
  if (hu && rais.length === 2 && !limp.length && vol.filter(x => x.t === 2).length === 1 && !(BLIND(pm) && BLIND(op))) { const b3 = rais[1].i === me, ip = F[1] === me; o.push((b3 ? '3BR' : '3BC') + (ip ? '_IP' : '_OOP')); }
  return o;
}
/* строка линии и действия под каждой буквой. foe — главный соперник (в мультивее — рейзер), если игроков больше двух */
function line(h, me, foe) { let L = ''; const at = []; let st = 1; for (const x of h.S) { if (x.s < 1) continue; while (st < x.s) { L += '/'; at.push(null); st++; } L += (x.i === me ? LM : h.F.length === 2 || x.i === foe ? LO : LT)[x.t]; at.push(x); } if (h.r.bd.length >= 4 && st < 2) { L += '/'; at.push(null); st = 2; } if (h.r.bd.length === 5 && st < 3) { L += '/'; at.push(null); } return { L, at }; }
/* ---- текстуры и раннауты ---- */
const rk = (c) => (c - 1) >> 2, su = (c) => (c - 1) & 3, RN = '23456789TJQKA';
function texture(bd) {
  const f = bd.slice(0, 3), R = f.map(rk).sort((a, b) => b - a), s = new Set(f.map(su)).size, pr = new Set(R).size, uniq = [...new Set(R)].flatMap(x => x === 12 ? [12, -1] : [x]);
  const straight = pr === 3 && Array.from({ length: 10 }, (_, k) => k - 1).some(lo => uniq.filter(x => x >= lo && x <= lo + 4).length >= 3); /* флоп, где уже возможен стрит */
  const t = { hi: RN[R[0]], ranks: R.map(x => RN[x]).join(''), suit: s === 1 ? 'mono' : s === 2 ? 'two' : 'rain', pair: pr === 3 ? 0 : pr === 2 ? (R[0] === R[1] ? RN[R[0]] : RN[R[1]]) : 'set', kick: pr === 2 ? (R[0] === R[1] ? 0 : 1) : null, /* непарная карта: 0 ниже пары, 1 выше */ straight: straight ? 1 : 0, bw: R.filter(x => x >= 8).length };
  const card = (c, prev) => { const q = rk(c), pv = prev.map(rk), top = Math.max(...pv), cnt = prev.filter(x => su(x) === su(c)).length + 1; return { card: RN[q], over: q > top ? 1 : 0, pairs: pv.includes(q) ? (q === top ? 'top' : 'low') : 0, flush: cnt >= 3 && cnt === Math.max(...[0, 1, 2, 3].map(z => [...prev, c].filter(x => su(x) === z).length)) ? cnt : 0 }; };
  if (bd.length > 3) t.turn = card(bd[3], bd.slice(0, 3)); if (bd.length > 4) t.river = card(bd[4], bd.slice(0, 4)); return t;
}
/* сила руки на улице: 0 ничего, 1 слабая пара, 2 средняя пара, 3 топ-пара, 4 оверпара, 5 две пары, 6 сет / трипс, 7 стрит, 8 флеш, 9 фулл и выше; dr — дро: 0 нет, 1 гатшот, 2 открытый стрит, 3 флеш, 4 флеш и стрит */
function strength(hole, bd) {
  const all = [...hole, ...bd], cnt = new Array(13).fill(0), sc = [0, 0, 0, 0], bc = new Array(13).fill(0); for (const c of all) { cnt[rk(c)]++; sc[su(c)]++; } for (const c of bd) bc[rk(c)]++;
  const run = (set) => { let best = 0; for (let lo = -1; lo <= 8; lo++) { let k = 0; for (let d = 0; d < 5; d++) if (set[(lo + d + 13) % 13]) k++; best = Math.max(best, k); } return best; };
  const h = hole.map(rk), bs = [...new Set(bd.map(rk))].sort((a, b) => b - a), pp = h[0] === h[1], fl = sc.findIndex(x => x >= 5), myF = fl >= 0 && hole.some(c => su(c) === fl), q = cnt.some(x => x === 4 && true) && cnt.findIndex(x => x === 4) >= 0 && h.includes(cnt.findIndex(x => x === 4));
  const tr = h.filter(x => cnt[x] === 3), pairsMine = [...new Set(h)].filter(x => cnt[x] >= 2); let v = 0;
  if (q || (tr.length && cnt.filter(x => x >= 2).length >= 2) || (pairsMine.length && bc.some((x, i) => x === 3 && !h.includes(i)))) v = 9; else if (myF) v = 8; else if (run(cnt) === 5 && run(bc) < 5) v = 7; else if (tr.length) v = 6;
  else if (!pp && pairsMine.filter(x => bc[x] === 1).length === 2) v = 5; else if (pp) { v = h[0] > bs[0] ? 4 : h[0] > (bs[1] ?? -1) ? 2 : 1; } else { const x = pairsMine.find(x => bc[x]); if (x !== undefined) v = x === bs[0] ? 3 : x === bs[1] ? 2 : 1; }
  let dr = 0; if (bd.length < 5 && v < 7) { const fd = sc.some((x, z) => x === 4 && hole.some(c => su(c) === z)); let o = 0; for (let c = 0; c < 13; c++) { if (cnt[c]) continue; cnt[c] = 1; if (run(cnt) === 5) { bc[c]++; if (run(bc) < 5) o++; bc[c]--; } cnt[c] = 0; } dr = fd ? (o ? 4 : 3) : o >= 2 ? 2 : o ? 1 : 0; } return { v, dr };
}
/* посчитать стат: возвращает null (нет возможности) или { did, x — мой ход, prev — последнее действие до него } */
const RC = new Map(); function rx(p) { let r = RC.get(p); if (!r) RC.set(p, r = new RegExp('^' + p)); return r; }
function hit(ln, pre, act, opts) { const m = rx(pre).exec(ln.L); if (!m) return null; const e = m[0].length, c = ln.L[e]; if (!c || !(opts || 'XBRCF').includes(c)) return null; let p = e - 1; while (p >= 0 && !ln.at[p]) p--; return { did: act.includes(c), c, x: ln.at[e], prev: p >= 0 && ln.L[e - 1] !== '/' ? ln.at[p] : null, end: e }; }
module.exports = { rx, prep, ctx, line, hit, texture, strength, BLIND, rank };
