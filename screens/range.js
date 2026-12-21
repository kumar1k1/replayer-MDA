'use strict';
/* Диапазоны: какие руки у соперника, во что они попали на борде, шансы своей руки. Работает в окне (window.Range) и в node.
   Карта — число 0..51: ранг * 4 + масть, ранги 2..A = 0..12, масти s h d c. Комбинация — [a, b], a > b.
   Правила попаданий сверены на примере 594 комбинаций и бордa Td 9d 6h (test_range.cjs). */
(function (root) {
  const RK = '23456789TJQKA', SU = 'shdc', card = s => RK.indexOf(s[0]) * 4 + SU.indexOf(s[1]), name = c => RK[c >> 2] + SU[c & 3];
  const cell = (hi, lo, t) => RK[hi] + RK[lo] + (hi === lo ? '' : t);
  /* сетка 13×13: строка i, столбец j; выше диагонали — одномастные */
  const grid = []; for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) { const a = 12 - i, b = 12 - j; grid.push(i < j ? cell(a, b, 's') : i > j ? cell(b, a, 'o') : cell(a, a)); }
  const cellOf = ([a, b]) => cell(a >> 2, b >> 2, (a & 3) === (b & 3) ? 's' : 'o');
  const COMBOS = {}; for (const h of grid) COMBOS[h] = [];
  for (let a = 1; a < 52; a++) for (let b = 0; b < a; b++) COMBOS[cellOf([a, b])].push([a, b]);

  /* ---------- запись диапазона: «99-22, AQs-A2s, KTo+, AhKh» ---------- */
  function parse(text) {
    const set = new Set(), solo = [], bad = [];
    for (const raw of String(text || '').split(/[\s,;]+/).filter(Boolean)) {
      const t = raw.replace(/10/g, 'T'); let m;
      if ((m = /^([2-9tjqka])([shdc])([2-9tjqka])([shdc])$/i.exec(t))) { const a = card(m[1].toUpperCase() + m[2].toLowerCase()), b = card(m[3].toUpperCase() + m[4].toLowerCase()); if (a !== b) { solo.push([Math.max(a, b), Math.min(a, b)]); continue; } }
      if ((m = /^([2-9tjqka])([2-9tjqka])([so]?)(\+|-([2-9tjqka])([2-9tjqka])([so]?))?$/i.exec(t))) {
        let x = RK.indexOf(m[1].toUpperCase()), y = RK.indexOf(m[2].toUpperCase()); if (x < y) [x, y] = [y, x];
        const kinds = x === y ? [''] : m[3] ? [m[3].toLowerCase()] : ['s', 'o'], add = (p, q) => kinds.forEach(k => set.add(cell(p, q, k)));
        if (!m[4]) { add(x, y); continue; }
        if (m[4] === '+') { if (x === y) for (let i = x; i < 13; i++) add(i, i); else for (let i = y; i < x; i++) add(x, i); continue; }
        let u = RK.indexOf(m[5].toUpperCase()), v = RK.indexOf(m[6].toUpperCase()); if (u < v) [u, v] = [v, u];
        if (x === y && u === v) { for (let i = Math.min(x, u); i <= Math.max(x, u); i++) add(i, i); continue; }
        if (x === u && x !== y && u !== v) { for (let i = Math.min(y, v); i <= Math.max(y, v); i++) add(x, i); continue; }
        if (x - y === u - v && x !== y) { for (let i = Math.min(x, u); i <= Math.max(x, u); i++) add(i, i - (x - y)); continue; }
      }
      bad.push(raw);
    }
    return { set, solo: solo.filter(c => !set.has(cellOf(c))), bad };
  }
  function format(set, solo = []) {
    const out = [], runs = (list, w) => { let i = 0; while (i < list.length) { if (!set.has(list[i])) { i++; continue; } let j = i; while (j + 1 < list.length && set.has(list[j + 1])) j++; out.push(w(list[i], list[j], i === 0, i === j)); i = j + 1; } };
    const w = (a, b, top, one) => one ? a : top ? b + '+' : a + '-' + b;
    runs([...RK].reverse().map(r => r + r), w);
    for (const k of ['s', 'o']) for (let x = 12; x > 0; x--) runs(Array.from({ length: x }, (_, i) => cell(x, x - 1 - i, k)), w);
    return [...out, ...solo.map(c => name(c[0]) + name(c[1]))].join(', ');
  }
  function combos({ set, solo = [] }, dead = []) {
    const d = new Uint8Array(52); for (const c of dead) d[c] = 1;
    const out = []; for (const h of set) for (const c of COMBOS[h]) if (!d[c[0]] && !d[c[1]]) out.push(c);
    for (const c of solo) if (!d[c[0]] && !d[c[1]]) out.push(c);
    return out;
  }

  /* ---------- сила руки: больше — лучше ---------- */
  const TOP = new Int8Array(8192).fill(-1), HI5 = new Int32Array(8192);     // старшая карта стрита и пять старших рангов по набору рангов
  for (let m = 0; m < 8192; m++) {
    for (let t = 12; t >= 4; t--) if (((m >> (t - 4)) & 31) === 31) { TOP[m] = t; break; }
    if (TOP[m] < 0 && (m & 0x100f) === 0x100f) TOP[m] = 3;
    let v = 0, n = 0; for (let r = 12; r >= 0 && n < 5; r--) if (m >> r & 1) { v = v * 13 + r; n++; } HI5[m] = v;
  }
  const cnt = new Uint8Array(13), sm = new Int32Array(4), sn = new Uint8Array(4);
  const hiOf = m => 31 - Math.clz32(m);
  function score(c, n) {
    cnt.fill(0); sm.fill(0); sn.fill(0); let all = 0, p2 = 0, p3 = 0, p4 = 0;
    for (let i = 0; i < n; i++) { const r = c[i] >> 2, s = c[i] & 3, b = 1 << r; cnt[r]++; sm[s] |= b; sn[s]++; all |= b; const k = cnt[r]; if (k === 2) p2 |= b; else if (k === 3) { p2 ^= b; p3 |= b; } else if (k === 4) { p3 ^= b; p4 |= b; } }
    const B = 1e6; let f = 0; for (let s = 0; s < 4; s++) if (sn[s] >= 5) f = sm[s];
    if (f && TOP[f] >= 0) return 8 * B + TOP[f];
    if (p4) { const r = hiOf(p4); return 7 * B + r * 13 + hiOf(all & ~(1 << r)); }
    if (p3) { const r = hiOf(p3), rest = (p3 & ~(1 << r)) | p2; if (rest) return 6 * B + r * 13 + hiOf(rest); }
    if (f) return 5 * B + HI5[f];
    if (TOP[all] >= 0) return 4 * B + TOP[all];
    if (p3) { const r = hiOf(p3); let o = all & ~(1 << r); const a = hiOf(o); o &= ~(1 << a); return 3 * B + r * 169 + a * 13 + hiOf(o); }
    if (p2) {
      const r = hiOf(p2), q = p2 & ~(1 << r); if (q) { const t = hiOf(q); return 2 * B + r * 169 + t * 13 + hiOf(all & ~(1 << r) & ~(1 << t)); }
      let o = all & ~(1 << r), v = r; for (let i = 0; i < 3; i++) { const a = hiOf(o); v = v * 13 + a; o &= ~(1 << a); } return B + v;
    }
    return HI5[all];
  }

  /* ---------- во что попала рука (своими картами; то, что лежит на борде у всех, не считается) ---------- */
  const MADE = [['sf', 'Стрит-флеш'], ['quads', 'Каре'], ['full', 'Фулл-хаус'], ['flush', 'Флеш'], ['straight', 'Стрит'], ['set', 'Сет'], ['trips', 'Трипс'], ['two', 'Две пары'], ['over', 'Оверпара'],
    ['top', 'Топ-пара'], ['ppTop', 'Карманка ниже топ-карты'], ['mid', 'Вторая пара'], ['low', 'Нижняя пара'], ['ppLow', 'Карманка ниже второй карты'], ['ace', 'Туз-хай'], ['air', 'Ничего']];
  const DRAW = [['fd', 'Флеш-дро'], ['oesd', 'Двусторонний стрит-дро'], ['gut', 'Гатшот'], ['overs', 'Две оверкарты'], ['bfd', 'Бэкдорное флеш-дро']];
  function hit(h, board) {
    const c = [...h, ...board], n = c.length, [a, b] = h, ra = a >> 2, rb = b >> 2, pp = ra === rb, full = Math.floor(score(c, n) / 1e6), own = n > 5 ? score(c, n) > score(board, board.length) : true;
    const br = [...new Set(board.map(x => x >> 2))].sort((x, y) => y - x), on = r => board.filter(x => x >> 2 === r).length, na = on(ra), nb = on(rb);
    const bCat = board.length === 5 ? Math.floor(score(board, 5) / 1e6) : 0;
    let made;
    if (full >= 4 && own && !(bCat === full && full === 7)) made = { 8: 'sf', 7: 'quads', 6: 'full', 5: 'flush', 4: 'straight' }[full];
    /* каре и фулл из одного борда рукой не считаются — смотрим, что дают свои карты */
    else if (pp) made = na ? 'set' : ra > br[0] ? 'over' : ra > (br[1] ?? -1) ? 'ppTop' : 'ppLow';
    else if (na >= 2 || nb >= 2) made = 'trips';
    else if (na && nb) made = 'two';
    else if (na || nb) { const r = na ? ra : rb; made = r === br[0] ? 'top' : r === br[1] ? 'mid' : 'low'; }
    else made = ra === 12 || rb === 12 ? 'ace' : 'air';
    const d = { made, fd: false, oesd: false, gut: false, overs: false, bfd: false, cards: 0 };
    if (board.length < 5) {
      if (full < 5) for (let s = 0; s < 4; s++) { const mine = h.filter(x => (x & 3) === s).length, t = c.filter(x => (x & 3) === s).length; if (mine && t === 4) d.fd = true; else if (mine === 2 && t === 3 && board.length === 3) d.bfd = true; }
      if (d.fd) d.bfd = false;
      if (full < 4) {
        let m = 0, bm = 0; for (const x of c) m |= 1 << (x >> 2); for (const x of board) bm |= 1 << (x >> 2);
        let outs = 0, one = true;
        for (let r = 0; r < 13; r++) if (!(m >> r & 1)) { const t = TOP[m | 1 << r]; if (t < 0 || t === TOP[bm | 1 << r]) continue; outs++;
          const need = t === 3 ? 0x100f : 31 << (t - 4), used = new Set(h.map(x => x >> 2).filter(q => (need >> q & 1) && !(bm >> q & 1))); if (used.size === 2) one = false; }
        if (outs >= 2) d.oesd = true; else if (outs === 1) d.gut = true;
        if (outs) d.cards = one ? 1 : 2;
      }
      if (!pp && !na && !nb && Math.min(ra, rb) > br[0]) d.overs = true;
    }
    return d;
  }
  const has = (d, k) => d.made === k || d[k] === true;

  /* ---------- шансы руки против комбинаций: { eq, win, tie, n }; на флопе и дальше — полный перебор, до флопа — выборка ---------- */
  function equity(hero, list, board, samples = 300000) {
    const dead = new Uint8Array(52); for (const c of [...hero, ...board]) dead[c] = 1;
    const L = list.filter(c => !dead[c[0]] && !dead[c[1]]); if (!L.length) return null;
    const deck = []; for (let c = 0; c < 52; c++) if (!dead[c]) deck.push(c);
    const A = new Uint8Array(7), V = new Uint8Array(7), need = 5 - board.length; A[0] = hero[0]; A[1] = hero[1]; board.forEach((c, i) => { A[2 + i] = V[2 + i] = c; });
    let w = 0, t = 0, n = 0;
    const vs = (x, y) => { const a = score(A, 7); for (const [p, q] of L) { if (p === x || q === x || p === y || q === y) continue; V[0] = p; V[1] = q; const b = score(V, 7); if (a > b) w++; else if (a === b) t++; n++; } };
    if (need === 0) vs(-1, -1);
    else if (need === 1) for (const x of deck) { A[6] = V[6] = x; vs(x, -1); }
    else if (need === 2) for (let i = 1; i < deck.length; i++) for (let j = 0; j < i; j++) { A[5] = V[5] = deck[i]; A[6] = V[6] = deck[j]; vs(deck[i], deck[j]); }
    else {
      let s = 123456789; const rnd = k => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % k; };
      const D = Uint8Array.from(deck);
      for (let k = 0; k < samples; k++) {
        const [p, q] = L[rnd(L.length)]; V[0] = p; V[1] = q; let i = 0;
        for (let g = 0; i < need; g++) { const j = g + rnd(D.length - g), c = D[j]; D[j] = D[g]; D[g] = c; if (c === p || c === q) continue; A[2 + board.length + i] = V[2 + board.length + i] = c; i++; }
        const a = score(A, 7), b = score(V, 7); if (a > b) w++; else if (a === b) t++; n++;
      }
    }
    return n ? { eq: (w + t / 2) / n, win: w / n, tie: t / n, n } : null;
  }
  /* руки от сильной к слабой — по шансам против случайной руки (посчитано этим же движком) */
  const ORDER = 'AA KK QQ JJ TT 99 88 AKs 77 AQs AJs AKo ATs AQo AJo 66 KQs A9s ATo KJs A8s KTs KQo A7s KJo A9o 55 QJs A6s A5s A8o KTo K9s QTs A7o A4s K8s QJo A3s K9o A5o Q9s JTs A2s A6o K7s QTo 44 A4o K6s K8o A3o Q8s K5s J9s Q9o JTo K7o A2o K4s K3s K6o Q7s J8s T9s Q6s 33 Q8o K5o J9o K2s Q5s J7s K4o T8s Q7o Q4s K3o J8o T9o Q6o Q3s 98s J6s 22 K2o T7s Q2s Q5o J5s J7o T8o 97s T6s Q4o J4s Q3o J3s 98o T7o J6o 87s J2s Q2o T5s 96s J5o T4s 97o 86s T6o J4o T3s 95s 76s J3o 87o T2s J2o 96o 85s T5o 94s 75s T4o 93s 65s 86o 84s 95o 92s T3o 76o 74s T2o 54s 85o 64s 83s 94o 75o 82s 65o 73s 93o 53s 63s 84o 92o 74o 72s 43s 54o 52s 64o 62s 83o 42s 82o 73o 53o 63o 32s 43o 72o 52o 62o 42o 32o'.split(' ');
  function top(pct) { const set = new Set(); let n = 0; for (const h of ORDER) { if (n + COMBOS[h].length / 2 > pct * 13.26) break; set.add(h); n += COMBOS[h].length; } return set; }
  root.Range = { ORDER, top, RK, card, name, grid, cellOf, COMBOS, parse, format, combos, score, hit, has, equity, MADE, DRAW };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Range;
})(typeof window !== 'undefined' ? window : globalThis);
