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

  /* ---------- запись диапазона: «99-22, AQs-A2s, KTo+, AhKh»; вес после двоеточия — «A5s:50» (или 0.5); w = { рука: 1..99 }, полного веса в w нет ---------- */
  function parse(text) {
    const set = new Set(), solo = [], bad = [], w = {};
    for (const raw of String(text || '').replace(/\s*:\s*/g, ':').split(/[\s,;]+/).filter(Boolean)) {
      const [head, tail] = raw.split(':'); let m, v = 100;
      if (tail !== undefined) { v = /^\d+(\.\d+)?%?$/.test(tail) ? parseFloat(tail) : NaN; if (v <= 1) v *= 100; v = Math.round(v); if (!(v >= 1 && v <= 100)) { bad.push(raw); continue; } }
      const put = h => { if (v < 100) w[h] = v; else delete w[h]; };
      const t = head.replace(/10/g, 'T');
      if ((m = /^([2-9tjqka])([shdc])([2-9tjqka])([shdc])$/i.exec(t))) { const a = card(m[1].toUpperCase() + m[2].toLowerCase()), b = card(m[3].toUpperCase() + m[4].toLowerCase()); if (a !== b) { solo.push([Math.max(a, b), Math.min(a, b)]); put(cellOf(solo.at(-1))); continue; } }
      if ((m = /^([2-9tjqka])([2-9tjqka])([so]?)(\+|-([2-9tjqka])([2-9tjqka])([so]?))?$/i.exec(t))) {
        let x = RK.indexOf(m[1].toUpperCase()), y = RK.indexOf(m[2].toUpperCase()); if (x < y) [x, y] = [y, x];
        const kinds = x === y ? [''] : m[3] ? [m[3].toLowerCase()] : ['s', 'o'], add = (p, q) => kinds.forEach(k => { const h = cell(p, q, k); set.add(h); put(h); });
        if (!m[4]) { add(x, y); continue; }
        if (m[4] === '+') { if (x === y) for (let i = x; i < 13; i++) add(i, i); else for (let i = y; i < x; i++) add(x, i); continue; }
        let u = RK.indexOf(m[5].toUpperCase()), v = RK.indexOf(m[6].toUpperCase()); if (u < v) [u, v] = [v, u];
        if (x === y && u === v) { for (let i = Math.min(x, u); i <= Math.max(x, u); i++) add(i, i); continue; }
        if (x === u && x !== y && u !== v) { for (let i = Math.min(y, v); i <= Math.max(y, v); i++) add(x, i); continue; }
        if (x - y === u - v && x !== y) { for (let i = Math.min(x, u); i <= Math.max(x, u); i++) add(i, i - (x - y)); continue; }
      }
      bad.push(raw);
    }
    return { set, solo: solo.filter(c => !set.has(cellOf(c))), bad, w };
  }
  function format(set, solo = [], w = {}) {
    /* у каждого веса — своя запись */
    const vs = [...new Set([...set, ...solo.map(cellOf)].map(h => w[h] || 100))].sort((a, b) => b - a);
    if (vs.length > 1 || (vs[0] && vs[0] < 100)) return vs.map(v => { const t = format(new Set([...set].filter(h => (w[h] || 100) === v)), solo.filter(c => (w[cellOf(c)] || 100) === v)); return v === 100 ? t : t.split(', ').map(x => x + ':' + v).join(', '); }).join(', ');
    const out = [], runs = (list, w) => { let i = 0; while (i < list.length) { if (!set.has(list[i])) { i++; continue; } let j = i; while (j + 1 < list.length && set.has(list[j + 1])) j++; out.push(w(list[i], list[j], i === 0, i === j)); i = j + 1; } };
    const wr = (a, b, top, one) => one ? a : top ? b + '+' : a + '-' + b;
    runs([...RK].reverse().map(r => r + r), wr);
    for (const k of ['s', 'o']) for (let x = 12; x > 0; x--) runs(Array.from({ length: x }, (_, i) => cell(x, x - 1 - i, k)), wr);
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

  /* ---------- шансы руки против одного, двух или трёх соперников: { eq, win, tie, n } ----------
     foes = [{ list: [комбинации], w: комбинация → вес 0..1 }]; пара рук двух соперников берётся с весом w1·w2, общие карты исключены.
     Доля банка: один лучший — всё, ничья вдвоём — половина, втроём — треть. На флопе и дальше — полный перебор, до флопа — выборка. */
  function equity(hero, foes, board, samples = 300000) {
    const dead = new Uint8Array(52); for (const c of [...hero, ...board]) dead[c] = 1;
    let F = foes.map(({ list, w }) => { const L = list.filter(c => !dead[c[0]] && !dead[c[1]] && (!w || w(c) > 0)); return { L, W: Float64Array.from(L, c => w ? w(c) : 1), S: new Int8Array(L.length) }; });
    if (F.some(f => !f.L.length)) return null;
    const deck = []; for (let c = 0; c < 52; c++) if (!dead[c]) deck.push(c);
    const A = new Uint8Array(7), V = new Uint8Array(7), need = 5 - board.length; A[0] = hero[0]; A[1] = hero[1]; board.forEach((c, i) => { A[2 + i] = V[2 + i] = c; });
    /* против троих точный счёт — пока он быстрый (меньшие диапазоны — первыми), иначе выборка */
    if (F.length === 3) F = [...F].sort((x, y) => x.L.length - y.L.length);
    const runs = need === 0 ? 1 : need === 1 ? deck.length : need === 2 ? deck.length * (deck.length - 1) / 2 : Infinity;
    const exact = need < 3 && (F.length < 3 || runs * F[0].L.length * F[1].L.length < 2.5e7);
    let n = 0, win = 0, tie = 0, share = 0;
    /* суммы весов слабее нас / вровень с нами: всего и по каждой карте; пары без общих карт — включением-исключением */
    const T = F.map(() => [0, 0, 0]), K = F.map(() => [new Float64Array(52), new Float64Array(52), new Float64Array(52)]), idx = F.map(f => { const m = new Map(); f.L.forEach((c, i) => { m.set(c[0] * 52 + c[1], i); m.set(c[1] * 52 + c[0], i); }); return m; });
    const pairs = (x, y) => { let s = T[0][x] * T[1][y]; const a = K[0][x], b = K[1][y]; for (let c = 0; c < 52; c++) s -= a[c] * b[c]; const f = F[0], g = F[1]; for (let i = 0; i < f.L.length; i++) if (f.S[i] === x) { const j = idx[1].get(f.L[i][0] * 52 + f.L[i][1]); if (j !== undefined && g.S[j] === y) s += f.W[i] * g.W[j]; } return s; };
    /* трое: перебираем пары рук первых двух, третьего считаем без карт этой пары */
    const three = () => {
      const [f, g, h] = F, T2 = T[2], K2 = K[2], cnt = [0, 0, 0], d = [0, 0, 0, 0];
      for (let i = 0; i < f.L.length; i++) {
        const si = f.S[i]; if (si < 0) continue; const p = f.L[i][0], q = f.L[i][1];
        for (let j = 0; j < g.L.length; j++) {
          const sj = g.S[j]; if (sj < 0) continue; const u = g.L[j][0], t = g.L[j][1]; if (u === p || u === q || t === p || t === q) continue;
          d[0] = p; d[1] = q; d[2] = u; d[3] = t;
          for (let s = 0; s < 3; s++) cnt[s] = T2[s] - K2[s][p] - K2[s][q] - K2[s][u] - K2[s][t];
          for (let x = 1; x < 4; x++) for (let y = 0; y < x; y++) { const z = idx[2].get(d[x] * 52 + d[y]); if (z !== undefined && h.S[z] >= 0) cnt[h.S[z]] += h.W[z]; }
          const w = f.W[i] * g.W[j], all = w * (cnt[0] + cnt[1] + cnt[2]); n += all;
          if (si === 2 || sj === 2) continue;
          const e = (si === 1) + (sj === 1); win += e ? 0 : w * cnt[0]; tie += e ? w * (cnt[0] + cnt[1]) : w * cnt[1]; share += w * (cnt[0] / (e + 1) + cnt[1] / (e + 2));
        }
      }
    };
    const vs = (x, y) => {
      const a = score(A, 7);
      F.forEach((f, k) => {
        T[k].fill(0); for (const z of K[k]) z.fill(0);
        for (let i = 0; i < f.L.length; i++) { const p = f.L[i][0], q = f.L[i][1]; if (p === x || q === x || p === y || q === y) { f.S[i] = -1; continue; } V[0] = p; V[1] = q; const b = score(V, 7), s = f.S[i] = b < a ? 0 : b === a ? 1 : 2, w = f.W[i]; T[k][s] += w; K[k][s][p] += w; K[k][s][q] += w; }
      });
      if (F.length === 1) { const [l, e, g] = T[0]; n += l + e + g; win += l; tie += e; share += l + e / 2; return; }
      if (F.length === 3) return three();
      const ll = pairs(0, 0), le = pairs(0, 1) + pairs(1, 0), ee = pairs(1, 1), lose = pairs(0, 2) + pairs(1, 2) + pairs(2, 0) + pairs(2, 1) + pairs(2, 2);
      n += ll + le + ee + lose; win += ll; tie += le + ee; share += ll + le / 2 + ee / 3;
    };
    if (!exact) {
      let s = 123456789; const rnd = k => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % k; }, rf = () => rnd(1 << 30) / (1 << 30);
      const cum = F.map(f => { let a = 0; return f.W.map(w => (a += w)); }), D = Uint8Array.from(deck), used = new Uint8Array(52), P = F.map(() => null);
      const pick = k => { const c = cum[k], v = rf() * c[c.length - 1]; let lo = 0, hi = c.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] > v) hi = m; else lo = m + 1; } return F[k].L[lo]; };
      for (let k = 0; k < samples; k++) {
        let ok = true; for (let i = 0; i < F.length; i++) { const c = P[i] = pick(i); if (used[c[0]] || used[c[1]]) ok = false; used[c[0]] = used[c[1]] = 1; }
        if (ok) {
          for (let i = 0, g = 0; i < need; g++) { const j = g + rnd(D.length - g), c = D[j]; D[j] = D[g]; D[g] = c; if (used[c]) continue; A[2 + board.length + i] = V[2 + board.length + i] = c; i++; }
          const a = score(A, 7); let eqs = 0, lost = false;
          for (const c of P) { V[0] = c[0]; V[1] = c[1]; const b = score(V, 7); if (b > a) { lost = true; break; } if (b === a) eqs++; }
          n++; if (!lost) { if (eqs) tie++; else win++; share += 1 / (eqs + 1); }
        }
        for (const c of P) used[c[0]] = used[c[1]] = 0;
      }
    }
    else if (need === 0) vs(-1, -1);
    else if (need === 1) for (const x of deck) { A[6] = V[6] = x; vs(x, -1); }
    else for (let i = 1; i < deck.length; i++) for (let j = 0; j < i; j++) { A[5] = V[5] = deck[i]; A[6] = V[6] = deck[j]; vs(deck[i], deck[j]); }
    return n > 1e-9 ? { eq: share / n, win: win / n, tie: tie / n, n } : null;
  }

  /* ---------- надбавка за баунти, в фишках: то же правило, что в умном реплеере (engine_v8.js bountyBB) ----------
     Прямой баунти в фишках = прямые деньги × все фишки / деньги, за которые ещё играют (bounty.js — копия lib/bounty.js, измерено на турнирах). Здесь то же через k — сколько стартового стека стоит прямой стартовый баунти
     (бай-ин пополам, P = B → 1/4; доля баунти в бай-ине = 2k). m — баунти соперника / стартовый, r — доля оставшихся, hu — остались двое: весь баунти соперника и свой. */
  const BO = typeof module !== 'undefined' && module.exports ? require('./bounty.js') : root.BOUNTY;
  function bounty({ k, S, m = 1, r = 1, hu = false, own = 1, N = 0 }) { const part = Math.min(1, 2 * k); return k * (hu ? 2 * (m + own) : m) * BO.per(S, 1 - part, part, r, N); }
  /* ---------- пуш префлоп: прибавка к фолду ---------- */
  /* все сбросили — банк наш; кто-то заколлировал — шансы против его рук. fold — как часто сбрасывает; E = [против первого, против второго, против обоих] */
  function pushEV({ pot, bets, stacks, h, ids, fold, E, bn }) {
    const tot = i => bets[i] + stacks[i], eff = ids.map(i => Math.min(tot(h), tot(i))), dead = (skip, e) => pot + bets.reduce((a, b, j) => a + (j === h || skip.includes(j) ? 0 : Math.min(b, e)), 0);
    const take = dead([], tot(h)) + bets[h];          // своя ставка тоже возвращается: при фолде она потеряна
    const one = k => E[k].eq * (dead([ids[k]], eff[k]) + 2 * eff[k] + bn[k]) - (eff[k] - bets[h]);
    if (ids.length === 1) return fold[0] * take + (1 - fold[0]) * one(0);
    /* колл двоих при разных стеках: общий банк на троих и побочный с тем, у кого фишек больше */
    const lo = Math.min(...eff), hi = Math.max(...eff), big = eff[0] >= eff[1] ? 0 : 1, both = E[2] ? E[2].eq * (dead(ids, lo) + 3 * lo + bn[0] + bn[1]) + E[big].eq * 2 * (hi - lo) - (hi - bets[h]) : 0;
    return fold[0] * fold[1] * take + (1 - fold[0]) * fold[1] * one(0) + fold[0] * (1 - fold[1]) * one(1) + (1 - fold[0]) * (1 - fold[1]) * both;
  }
  /* готовая рука — пара или лучше своими картами; остальное (дро, туз-хай, пусто) — неготовая */
  const ready = d => d.made !== 'ace' && d.made !== 'air';
  /* руки от сильной к слабой — по шансам против случайной руки (посчитано этим же движком) */
  const ORDER = 'AA KK QQ JJ TT 99 88 AKs 77 AQs AJs AKo ATs AQo AJo 66 KQs A9s ATo KJs A8s KTs KQo A7s KJo A9o 55 QJs A6s A5s A8o KTo K9s QTs A7o A4s K8s QJo A3s K9o A5o Q9s JTs A2s A6o K7s QTo 44 A4o K6s K8o A3o Q8s K5s J9s Q9o JTo K7o A2o K4s K3s K6o Q7s J8s T9s Q6s 33 Q8o K5o J9o K2s Q5s J7s K4o T8s Q7o Q4s K3o J8o T9o Q6o Q3s 98s J6s 22 K2o T7s Q2s Q5o J5s J7o T8o 97s T6s Q4o J4s Q3o J3s 98o T7o J6o 87s J2s Q2o T5s 96s J5o T4s 97o 86s T6o J4o T3s 95s 76s J3o 87o T2s J2o 96o 85s T5o 94s 75s T4o 93s 65s 86o 84s 95o 92s T3o 76o 74s T2o 54s 85o 64s 83s 94o 75o 82s 65o 73s 93o 53s 63s 84o 92o 74o 72s 43s 54o 52s 64o 62s 83o 42s 82o 73o 53o 63o 32s 43o 72o 52o 62o 42o 32o'.split(' ');
  function top(pct) { const set = new Set(); let n = 0; for (const h of ORDER) { if (n + COMBOS[h].length / 2 > pct * 13.26) break; set.add(h); n += COMBOS[h].length; } return set; }
  root.Range = { ORDER, top, RK, card, name, grid, cellOf, COMBOS, parse, format, combos, score, hit, has, ready, bounty, pushEV, equity, MADE, DRAW };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Range;
})(typeof window !== 'undefined' ? window : globalThis);
