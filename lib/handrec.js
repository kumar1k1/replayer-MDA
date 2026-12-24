'use strict';
/* Полная запись раздачи без потерь (24.12.2026): места, позиции, стеки, баунти, карты, борд, КАЖДОЕ действие с точной суммой, итог каждого игрока.
   Любой стат считается по этой записи (lib/poststats.js) — исходный текст раздачи больше не нужен.
   from(текст, rp, fin, meta) → объект; enc(объект, idOf) → Buffer; dec(Buffer, nameOf) → объект.
   Действия: [улица 0–3, игрок, вид, сумма, олл-ин, метка: 1 время вышло, 2 отключён]; вид: 0 фолд, 1 чек, 2 колл (сколько добавил), 3 бет, 4 рейз (до скольки всего), 5 SB, 6 BB. Суммы — в фишках. */
const HF = require('./handfix.js');
const ROOMS = ['other', 'ps', 'pses', 'coin', 'wpn', 'ipoker', 'chico', '888', 'wnmx', 'gg'], KINDS = ['n', 'k', 'm'];
const RK = '23456789TJQKA', SU = 'cdhs';
const card = (s) => { const r = RK.indexOf(String(s[0]).toUpperCase()), u = SU.indexOf(String(s[1]).toLowerCase()); return r < 0 || u < 0 ? 0 : r * 4 + u + 1; };
const cards = (s) => { if (!s) return []; const a = Array.isArray(s) ? s : String(s).replace(/10/g, 'T').match(/[2-9TJQKA][cdhs]/gi) || []; return a.map(card).filter(Boolean); };
const cstr = (c) => RK[(c - 1) >> 2] + SU[(c - 1) & 3];
/* позиция: 0 BTN, 1 CO, 2 HJ, 3–4 MP, 5+ EP; 20 SB, 21 BB — по местам и блайндам из текста (сверено tests/tgbot_audit.cjs) */
function positions(h, rp) {
  const L = h.split(/\r?\n/), hi = L.findIndex(l => l.startsWith('*** HOLE CARDS')), head = hi < 0 ? L : L.slice(0, hi + 1), seats = {}; let sb = null, bb = null; const inH = new Set();
  for (const l of head) { let m; if ((m = /^Seat (\d+): (.+?) \(/.exec(l))) seats[m[2]] = +m[1]; else if ((m = /^(.+?): posts (small blind|big blind|the ante)/.exec(l))) { inH.add(m[1]); if (m[2] === 'small blind') sb = m[1]; else if (m[2] === 'big blind') bb = m[1]; } }
  for (const e of rp.ev) if (e.st === 0 && e.i >= 0) inH.add(rp.nm[e.i]);
  const ord = Object.keys(seats).filter(x => inH.has(x)).sort((a, b) => seats[a] - seats[b]), anc = sb && ord.includes(sb) ? sb : bb, a0 = anc ? ord.indexOf(anc) : -1, ring = a0 < 0 ? null : ord.slice(a0).concat(ord.slice(0, a0));
  const toBtn = (lab, n) => { if (lab === 'BTN') return 0; for (let m = Math.min(Math.max(n, 2), 9); m <= 9; m++) { const A = HF.POS_NAMES[m], i = A.indexOf(lab); if (i >= 0) return A.length - i; } return 9; };
  return rp.nm.map((nm, i) => { const lab = rp.pl[i][0]; if (sb ? nm === sb : /SB/.test(lab)) return 20; if (bb ? nm === bb : lab === 'BB') return 21; if (ring && ring.includes(nm)) return ring.length - 1 - ring.indexOf(nm); return toBtn(lab, rp.n); });
}
const T = { f: 0, k: 1, x: 1, c: 2, b: 3, r: 4, SB: 5, BB: 6 };
const money = (x) => { const t = x.replace(/[.,]$/, ''); return /[.,]\d{2}$/.test(t) ? +(t.slice(0, -3).replace(/[.,]/g, '') + '.' + t.slice(-2)) || 0 : +t.replace(/[.,]/g, '') || 0; };
const ROMAN = (r) => { const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; let n = 0; for (let i = 0; i < r.length; i++) { const a = v[r[i]], b = v[r[i + 1]] || 0; n += a < b ? -a : a; } return n; };
function from(h, rp, fin, meta) {
  const pos = positions(h, rp), P = [];
  const bn = {}; for (const m of h.slice(0, 2500).matchAll(/^Seat \d+: (.+?) \([\d.,]+ in chips, [^\d\n]{0,3}([\d.,]+)[^\n]*bounty\)/gm)) bn[m[1]] = +m[2].replace(',', '.') || 0;
  for (let i = 0; i < rp.n; i++) { let c = cards(rp.sh && rp.sh[i]), sd = c.length ? 1 : 0; if (!c.length && rp.hc && rp.hc[i]) c = cards(rp.hc[i]); P.push({ nm: rp.nm[i], pos: pos[i], st: rp.stacks[i], bn: bn[rp.nm[i]] || 0, c: c.slice(0, 2), sh: sd, pl: 0, pd: 0, bw: 0, pz: 0, so: 0, net: fin.stacks[i] - rp.stacks[i], won: fin.won[i] > 0 ? 1 : 0, ante: 0 }); }
  const A = [], inv = P.map(() => 0), cur = P.map(() => 0); let st0 = 0;
  for (const e of rp.ev) { if (!(e.i >= 0)) continue; if (e.t === 'A') { P[e.i].ante += e.a || 0; inv[e.i] += e.a || 0; continue; } const t = T[e.t]; if (t === undefined) continue; const s = e.st || 0; if (s !== st0) { cur.fill(0); st0 = s; }
    const a = e.a || 0, add = t === 2 ? a : t >= 3 ? Math.max(0, a - (t === 5 || t === 6 ? 0 : cur[e.i])) : 0; inv[e.i] += add; cur[e.i] += add; A.push([s, e.i, t, t < 2 ? 0 : a, t >= 2 && inv[e.i] >= P[e.i].st - 1e-6 ? 1 : 0]); }
  /* уровень блайндов, номер стола, место вылета и «получил деньги» — иначе потом не восстановить без исходного текста */
  const lm = /Level ([IVXLCDM]+|\d+)\b/.exec(h.slice(0, 600)), lv = lm ? (/\d/.test(lm[1]) ? +lm[1] : ROMAN(lm[1])) : 0, tm = /^Table '([^'\n]*)'/m.exec(h), tb = tm ? +((/(\d{1,9})\D*$/.exec(tm[1]) || [])[1] || 0) : 0;
  for (const m of h.matchAll(/^(.+?):? (?:finished the tournament in (\d+)(?:st|nd|rd|th) place( and received)?|wins the tournament)/gm)) { const p = P.find(x => x.nm === m[1]); if (p) { p.pl = m[2] ? +m[2] : 1; p.pd = m[3] || !m[2] ? 1 : 0; } }
  for (const m of h.matchAll(/^(.+?) wins [^\d\n]{0,3}([\d.,]+)[^\n]*? for eliminating /gm)) { const p = P.find(x => x.nm === m[1]); if (p) p.bw += money(m[2]); }
  for (const m of h.matchAll(/^(.+?):? (?:finished the tournament in [^\n]*? and received|wins the tournament and receives) [^\d\n]{0,3}([\d.,]+)/gm)) { const p = P.find(x => x.nm === m[1]); if (p) p.pz += money(m[2]); }
  for (const m of h.matchAll(/^Seat \d+: (.+?) \([^\n]*\) (?:is sitting out|out of hand)/gm)) { const p = P.find(x => x.nm === m[1]); if (p) p.so = 1; }
  /* не успел сходить / отключён: метка у хода, если порядок ходов в тексте и в разборе совпал */
  if (/timed out|disconnected/.test(h)) { const act = A.filter(a => a[2] < 5), L = h.slice(Math.max(0, h.indexOf('*** HOLE CARDS'))).split(/\r?\n/), off = new Set(), late = new Set(), mk = []; let k = 0, ok = true;
    for (const l of L) { if (/^\*\*\* (?:SUMMARY|SHOW)/.test(l)) break; let m; if ((m = /^(.+?) has timed out( while disconnected)?/.exec(l)) && !/^.+?: /.test(l)) { late.add(m[1]); if (m[2]) off.add(m[1]); } else if ((m = /^(.+?) is disconnected/.exec(l))) off.add(m[1]); else if ((m = /^(.+?) (?:is connected|has reconnected|has returned)/.exec(l))) off.delete(m[1]); else if ((m = /^(.+): (?:folds|checks|calls|bets|raises)\b/.exec(l))) { const a = act[k++]; if (!a || P[a[1]].nm !== m[1]) { ok = false; break; } if (late.has(m[1]) || off.has(m[1])) mk.push([a, late.has(m[1]), off.has(m[1])]); late.delete(m[1]); } }
    if (ok) for (const [a, t, d] of mk) a[5] = (t ? 1 : 0) | (d ? 2 : 0); }
  return { lv, tb, room: meta.room, id: String(rp.handId), ts: meta.ts || 0, tour: meta.tour || '0', kind: meta.kind || 'n', bi: Math.round((meta.bi || 0) * 100), max: meta.max || 0, bb: rp.bb, sb: rp.sb || 0, ante: rp.ante || 0, hero: rp.hero == null ? -1 : rp.hero, bd: cards((rp.bd || []).join('')), P, A };
}
/* ---- двоичная запись ---- */
class W { constructor() { this.b = Buffer.allocUnsafe(4096); this.n = 0; } u8(v) { this.b[this.n++] = v; } v(x) { x = Math.round(x); while (x >= 128) { this.b[this.n++] = (x % 128) | 128; x = Math.floor(x / 128); } this.b[this.n++] = x; } z(x) { x = Math.round(x); this.v(x < 0 ? -2 * x - 1 : 2 * x); } out() { return Buffer.from(this.b.subarray(0, this.n)); } }
const w = new W();
function enc(r, idOf) {
  w.n = 0; const all = [r.bb, r.sb, r.ante, ...r.P.flatMap(p => [p.st, p.net, p.ante]), ...r.A.map(a => a[3])], q = all.every(x => Number.isInteger(x)) ? 1 : 100, s = (x) => x * q;
  w.u8(ROOMS.indexOf(r.room) | (q === 100 ? 16 : 0) | (KINDS.indexOf(r.kind) << 5)); { let x = BigInt(r.id); while (x >= 128n) { w.u8(Number(x & 127n) | 128); x >>= 7n; } w.u8(Number(x)); } /* номер — до 32 цифр (Winamax) */ w.v(r.ts); w.v(+r.tour); w.v(r.lv || 0); w.v(r.tb || 0); w.v(r.bi); w.u8(r.max << 4 | r.P.length); w.v(s(r.bb)); w.v(s(r.sb)); w.v(s(r.ante)); w.u8(r.hero + 1);
  w.u8(r.bd.length); for (const c of r.bd) w.u8(c);
  for (const p of r.P) { const f = (p.c.length === 2 ? 1 : 0) | (p.sh ? 2 : 0) | (p.won ? 4 : 0) | (p.bn ? 8 : 0) | (Math.abs(p.ante - r.ante) > 1e-9 ? 16 : 0) | (p.c.length === 1 ? 32 : 0) | (p.pl ? 64 : 0) | (p.pd ? 128 : 0) | (p.bw ? 256 : 0) | (p.pz ? 512 : 0) | (p.so ? 1024 : 0); w.v(f); w.v(idOf(r.room, p.nm)); w.u8(p.pos); w.v(s(p.st)); w.z(s(p.net)); if (f & 1) { w.u8(p.c[0]); w.u8(p.c[1]); } if (f & 32) w.u8(p.c[0]); /* показана одна карта */ if (f & 64) w.v(p.pl); if (f & 256) w.v(p.bw * 100); if (f & 512) w.v(p.pz * 100); if (f & 8) w.v(p.bn * 100); if (f & 16) w.v(s(p.ante)); }
  w.v(r.A.length); for (const a of r.A) { w.u8(a[0] | a[2] << 2 | a[4] << 5 | (a[5] || 0) << 6); /* улица, вид, олл-ин, метка: 1 не успел, 2 отключён */ w.u8(a[1]); if (a[2] > 1) w.v(s(a[3])); }
  return w.out();
}
function dec(b, nameOf, at) {
  let i = at || 0; const u = () => b[i++], v = () => { let x = 0, m = 1, c; do { c = b[i++]; x += (c & 127) * m; m *= 128; } while (c & 128); return x; }, z = () => { const x = v(); return x % 2 ? -(x + 1) / 2 : x / 2; };
  const h = u(), q = h & 16 ? 100 : 1, r = { room: ROOMS[h & 15], kind: KINDS[h >> 5] }; { let x = 0n, m = 0n, c; do { c = b[i++]; x |= BigInt(c & 127) << m; m += 7n; } while (c & 128); r.id = String(x); } r.ts = v(); r.tour = String(v()); r.lv = v(); r.tb = v(); r.bi = v(); const m = u(); r.max = m >> 4; const n = m & 15; r.bb = v() / q; r.sb = v() / q; r.ante = v() / q; r.hero = u() - 1; r.bd = []; for (let k = u(); k > 0; k--) r.bd.push(u());
  r.P = []; for (let k = 0; k < n; k++) { const f = v(), p = { nm: nameOf ? nameOf(v()) : v(), pos: u(), st: v() / q, net: z() / q, c: [], sh: f & 2 ? 1 : 0, won: f & 4 ? 1 : 0, bn: 0, ante: r.ante }; if (f & 1) p.c = [u(), u()]; if (f & 32) p.c = [u()]; p.pl = f & 64 ? v() : 0; p.pd = f & 128 ? 1 : 0; p.bw = f & 256 ? v() / 100 : 0; p.pz = f & 512 ? v() / 100 : 0; p.so = f & 1024 ? 1 : 0; if (f & 8) p.bn = v() / 100; if (f & 16) p.ante = v() / q; r.P.push(p); }
  r.A = []; for (let k = v(); k > 0; k--) { const a = u(), p = u(), t = a >> 2 & 7; r.A.push([a & 3, p, t, t > 1 ? v() / q : 0, a >> 5 & 1, ...(a >> 6 ? [a >> 6] : [])]); } r.end = i; return r;
}
module.exports = { from, enc, dec, cards, cstr, ROOMS, positions };
