'use strict';
/* Сверка диапазонов: опубликованный пример (594 комбинации, борд Td 9d 6h), известные цифры и независимый подсчёт. node test_range.cjs */
const R = require('./range.js'), C = s => s.match(/../g).map(R.card);
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x))); };
/* T8s и 98s в примере без трефовой комбинации */
const TXT = '99-22, AQs-A2s, KQs-K2s, QJs-Q2s, JTs-J2s, T9s, T7s-T3s, 97s-92s, 87s-82s, 76s-72s, 65s-62s, 54s-52s, 43s-42s, 32s, AQo-A3o, KQo-K9o, QJo-Q9o, JTo-J9o, T9o-T8o, 98o-97o, 87o-86o, 76o, 65o, 54o, Ts8s, Th8h, 9s8s, 9h8h';
const board = C('Td9d6h'), p = R.parse(TXT), all = R.combos(p, board).map(c => ({ c, d: R.hit(c, board) }));
ok('запись прочитана целиком', !p.bad.length, p.bad); ok('комбинаций 595 (в примере 594 — одна неполная рука на снимке не видна)', all.length === 595, all.length);
const h = (d, ...k) => k.every(x => R.has(d, x)), pair = d => ['two', 'over', 'top', 'ppTop', 'mid', 'low', 'ppLow', 'set'].includes(d.made);
const pass = all.filter(({ d }) => h(d, 'straight') || h(d, 'set') || h(d, 'two') || h(d, 'over') || h(d, 'top') || d.fd || d.oesd || (d.gut && pair(d))), N = f => pass.filter(x => f(x.d)).length;
ok('прошли фильтры: 237', pass.length === 237, pass.length);
const WANT = { straight: 16, set: 6, two: 13, over: 0, top: 71, mid: 23, ppTop: 0, ppLow: 12, low: 32 };
const got = Object.fromEntries(Object.keys(WANT).map(k => [k, N(d => d.made === k)])); console.log('     ', JSON.stringify(got));
for (const [n, v, w] of [['стрит', got.straight, 16], ['сет', got.set, 6], ['две пары', got.two, 13], ['оверпара', got.over, 0], ['топ-пара', got.top, 71], ['вторая пара', got.mid, 23], ['карманка ниже второй карты', got.ppLow + got.ppTop, 12], ['нижняя пара', got.low, 32],
  ['без пары', N(d => ['ace', 'air'].includes(d.made)), 64], ['флеш-дро', N(d => d.fd), 54], ['двусторонний, две карты', N(d => d.oesd && d.cards === 2), 24], ['двусторонний, одна карта', N(d => d.oesd && d.cards === 1), 0],
  ['гатшот, две карты', N(d => d.gut && d.cards === 2), 3], ['гатшот, одна карта', N(d => d.gut && d.cards === 1), 86], ['две оверкарты', N(d => d.overs), 20], ['бэкдорное флеш-дро', N(d => d.bfd), 16],
  ['флеш-дро и пара', N(d => d.fd && pair(d)), 10], ['флеш-дро и двусторонний', N(d => d.fd && d.oesd), 3], ['флеш-дро и гатшот', N(d => d.fd && d.gut), 18], ['флеш-дро и оверкарты', N(d => d.fd && d.overs), 5], ['двусторонний и пара', N(d => d.oesd && pair(d)), 0], ['гатшот и пара', N(d => d.gut && pair(d)), 73]]) ok(n + ': ' + w, v === w, v);
const cells = {}; pass.forEach(x => { const k = R.cellOf(x.c); cells[k] = (cells[k] || 0) + 1; });
const CELL = { AQs: 1, ATs: 3, QJs: 4, QJo: 12, Q8s: 4, J8s: 4, ATo: 9, T9o: 6, 99: 3, 98: 0, '98s': 2, '96s': 2, '88': 6, '87s': 4, '87o': 12, '86s': 3, '77': 6, '76s': 3, '66': 3, '65s': 1, '54s': 1, '32s': 1, A9s: 0, KJo: 0, '55': 0, '86o': 9 };
ok('клетки сетки: ' + Object.keys(CELL).length + ' сверено', Object.entries(CELL).every(([k, v]) => (cells[k] || 0) === v), Object.entries(CELL).filter(([k, v]) => (cells[k] || 0) !== v).map(([k]) => [k, cells[k]]));
/* 88 на радужном флопе — оверпара в 4,2857% */
{ const e = C('8s8h'), D = []; for (let c = 0; c < 52; c++) if (!e.includes(c)) D.push(c); let n = 0, k = 0; for (let x = 2; x < 50; x++) for (let y = 1; y < x; y++) for (let z = 0; z < y; z++) { n++; const b = [D[x], D[y], D[z]]; if (new Set(b.map(q => q & 3)).size === 3 && R.hit(e, b).made === 'over') k++; } ok('88 — оверпара на радужном флопе 4,2857%', (k / n * 100).toFixed(4) === '4.2857', k / n * 100); }

/* сила руки: независимая медленная проверка — лучшая из 21 пятёрки */
const five = c => { const r = c.map(x => x >> 2).sort((a, b) => b - a), g = {}; r.forEach(x => { g[x] = (g[x] || 0) + 1; }); const o = Object.entries(g).map(([a, b]) => [b, +a]).sort((a, b) => b[0] - a[0] || b[1] - a[1]), f = new Set(c.map(x => x & 3)).size === 1;
  let st = -1; if (o.length === 5) { if (r[0] - r[4] === 4) st = r[0]; else if (r[0] === 12 && r[1] === 3) st = 3; } const k = o.map(x => x[0]).join(''), cat = f && st >= 0 ? 8 : k === '41' ? 7 : k === '32' ? 6 : f ? 5 : st >= 0 ? 4 : k === '311' ? 3 : k === '221' ? 2 : k === '2111' ? 1 : 0; return [cat, ...(st >= 0 ? [st] : o.map(x => x[1]))]; };
const cmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) - (b[i] ?? 0); return 0; };
const best = c => { let m = null; for (let i = 0; i < 7; i++) for (let j = 0; j < i; j++) { const v = five(c.filter((_, k) => k !== i && k !== j)); if (!m || cmp(v, m) > 0) m = v; } return m; };
{ let e = 0; for (let t = 0; t < 20000; t++) { const d = new Set(); while (d.size < 9) d.add(Math.floor(Math.random() * 52)); const x = [...d], a = x.slice(0, 7), b = [...x.slice(7), ...x.slice(2, 7)]; if (Math.sign(R.score(a, 7) - R.score(b, 7)) !== Math.sign(cmp(best(a), best(b)))) e++; } ok('сила руки: 20 000 случайных сравнений без ошибок', e === 0, e); }
/* шансы: известные значения */
const foe = t => { const p = R.parse(t); return { list: R.combos(p), w: c => (p.w[R.cellOf(c)] || 100) / 100 }; };
const E = (hero, rng, b) => R.equity(C(hero), [].concat(rng).map(foe), b ? C(b) : []).eq * 100;
for (const [a, b, v] of [['AsAh', 'KK', 81.95], ['AsKs', 'QQ', 46.0], ['7h2s', 'AA', 11.8]]) { const x = E(a, b); ok(`до флопа ${a} против ${b}: ≈ ${v}%`, Math.abs(x - v) < .7, x); }
{ /* флоп: перебор вручную независимой оценкой */ const he = C('AhKd'), b = C('Td9d6h'), L = R.combos(R.parse('QJs, 99'), [...he, ...b]); let w = 0, n = 0; for (const o of L) for (let x = 0; x < 52; x++) for (let y = 0; y < x; y++) { if ([...he, ...b, ...o].some(q => q === x || q === y)) continue; const s = cmp(best([...he, ...b, x, y]), best([...o, ...b, x, y])); w += s > 0 ? 1 : s === 0 ? .5 : 0; n++; } const x = E('AhKd', 'QJs, 99', 'Td9d6h'); ok('флоп: полный перебор совпал с независимым', Math.abs(x - w / n * 100) < 1e-9, [x, w / n * 100]); }
{ const t = Date.now(); E('AhKd', TXT, 'Td9d6h'); const m = Date.now() - t; ok('флоп против 594 комбинаций — быстро (' + m + ' мс)', m < 1500, m); }
/* два соперника и вес рук: независимый перебор всех троек рук и всех досдач медленной оценкой */
const slow = (hero, foes, b) => { const he = C(hero), B = C(b), F = foes.map(foe), h5 = new Map(), val = c => { const k = [...c].sort((x, y) => x - y).join(); return h5.get(k) || h5.set(k, best(c)).get(k); }; let s = 0, n = 0;
  const runs = []; if (B.length === 5) runs.push([]); else for (let x = 0; x < 52; x++) if (B.length === 4) runs.push([x]); else for (let y = 0; y < x; y++) runs.push([x, y]);
  for (const r of runs) { if (r.some(c => he.includes(c) || B.includes(c))) continue; const bb = [...B, ...r], a = val([...he, ...bb]), used = [...he, ...bb];
    for (const p of F[0].list) { if (p.some(c => used.includes(c))) continue; const x = cmp(a, val([...p, ...bb]));
      for (const q of F[1] ? F[1].list : [null]) { if (q && q.some(c => used.includes(c) || p.includes(c))) continue; const y = q ? cmp(a, val([...q, ...bb])) : 1;
      for (const o of F[2] ? F[2].list : [null]) { if (o && o.some(c => used.includes(c) || p.includes(c) || q.includes(c))) continue; const w = F[0].w(p) * (q ? F[1].w(q) : 1) * (o ? F[2].w(o) : 1), z = o ? cmp(a, val([...o, ...bb])) : 1; n += w; if (x < 0 || y < 0 || z < 0) continue; s += w / (1 + (z === 0) + (x === 0) + (y === 0)); } } } }
  return s / n * 100; };
for (const [he, f, b] of [['AhKd', ['QJs:30, 99, AKo:70'], 'Td9d6h2c'], ['AhKd', ['QJs, 99, AKo', 'AKs, TT, 87s'], 'Td9d6h2c'], ['AhKd', ['QJs:50, 99, AKo:20', 'AKs, TT:40, AKo, 99:10'], 'Td9d6h2c'], ['8h7h', ['AA, KTo:35, 88', '88, AA:50, T9s'], 'Td9d6h2c3s'], ['TsTh', ['AKs:60, 99', '99:25, 87s'], 'Td9d6h'], ['2c3d', ['AKo, QQ', 'AKo:10, QQ'], 'AsKsQsJsTs']]) { const x = E(he, f, b), y = slow(he, f, b); ok(he + ' против ' + f.join(' и ') + ' на ' + b + ': ' + x.toFixed(3) + '%', Math.abs(x - y) < 1e-6, [x, y]); }
{ const x = E('AsAh', ['KK', 'QQ']), y = E('AsAh', ['KK', 'QQ:30']); ok('до флопа AA против KK и QQ: ≈ 67% (' + x.toFixed(1) + ')', Math.abs(x - 67) < 1.5 && Math.abs(x - y) < .4, [x, y]); }
ok('один туз на двоих: невозможные руки — ответа нет', R.equity(C('AsAh'), [foe('AdKd'), foe('AdQd')], C('2c3c4c')) === null);
{ const t0 = Date.now(); E('AhKd', [TXT, TXT], 'Td9d6h'); const m = Date.now() - t0; ok('два широких диапазона на флопе — ' + m + ' мс', m < 2500, m); const t1 = Date.now(); E('AhKd', [TXT, TXT]); ok('до флопа — ' + (Date.now() - t1) + ' мс', Date.now() - t1 < 1500); }
{ const p = R.parse('AA, A5s:50, KQo : 0.25, AhQh:30, 77:0, 66:абв'); ok('вес в записи', p.w.A5s === 50 && p.w.KQo === 25 && p.w.AQs === 30 && !p.w.AA && p.bad.length === 2, p.w); const z = R.parse(R.format(p.set, p.solo, p.w)); ok('вес туда-обратно: ' + R.format(p.set, p.solo, p.w), JSON.stringify([z.w.A5s, z.w.KQo, z.w.AQs, z.set.size, z.solo.length]) === '[50,25,30,3,1]', z); }
for (const t of ['99+, ATs+, KQo', '22+', '77-55, A5s-A2s, T9s', 'AhKh, QQ+', TXT]) { const a = R.parse(t), b = R.parse(R.format(a.set, a.solo)); ok('запись туда-обратно: ' + t.slice(0, 24), [...a.set].sort().join() === [...b.set].sort().join() && a.solo.length === b.solo.length); }
ok('T9s-76s и AT, мусор замечен', R.parse('T9s-76s').set.size === 4 && R.parse('AT').set.size === 2 && R.parse('ывф A').bad.length === 2);
/* борды с парой, готовые руки и игра бордом */
for (const [hh, b, w] of [['AhKd', '7s7d2c', 'ace'], ['QhQd', '7s7d2c', 'over'], ['7hKd', '7s7d2c', 'trips'], ['2h2d', '7s7d2c', 'full'], ['7h7c', '7s7d2c', 'quads'], ['AhKd', '5s6s7s8s9s', 'ace'], ['TsKd', '5s6s7s8s9s', 'sf'], ['Kd2h', 'KsKhQcQd3s', 'full'], ['Ah2d', 'KsKhKcKd3s', 'ace'], ['AsKs', '2s5s9sJdTd', 'flush'], ['8h8d', 'KsTd7c', 'ppLow'], ['JhJd', 'KsTd7c', 'ppTop'], ['Kh7d', 'KsTd7c', 'two']]) ok(hh + ' на ' + b + ': ' + w, R.hit(C(hh), C(b)).made === w, R.hit(C(hh), C(b)).made);
ok('ползунок: 0% пусто, 100% — все, 20% ≈ 265', R.top(0).size === 0 && R.combos({ set: R.top(100) }).length === 1326 && Math.abs(R.combos({ set: R.top(20) }).length - 265) < 7);
/* пуш: сверка по фишкам в конце раздачи (итоговый стек минус стек при фолде), все случаи по отдельности */
{ const end = (stake, win) => win - stake, near = (x, y) => Math.abs(x - y) < 1e-9;
  /* SB 0,5 пушит 10 в BB 1, анте 1 в банке: сбросил — +2,5; колл — 21·шансы − 9,5 */
  const o = { pot: 1, bets: [.5, 1], stacks: [9.5, 14], h: 0, ids: [1], bn: [0], E: [{ eq: .4 }] };
  ok('пуш: все сбросили — весь банк с нашим блайндом', near(R.pushEV({ ...o, fold: [1] }), 2.5)); ok('пуш: колл', near(R.pushEV({ ...o, fold: [0] }), end(9.5, .4 * 21)));
  ok('пуш: смесь и баунти', near(R.pushEV({ ...o, fold: [.6], bn: [3] }), .6 * 2.5 + .4 * (.4 * 24 - 9.5)));
  /* с CO 20, за нами BTN 8 и BB 1 + 14: блайнды SB .5 мёртвые */
  const t = { pot: 1, bets: [0, 0, .5, 1], stacks: [20, 8, 10, 14], h: 0, ids: [1, 3], bn: [2, 1], E: [{ eq: .5 }, { eq: .45 }, { eq: .3 }] };
  ok('пуш: первый колл', near(R.pushEV({ ...t, fold: [0, 1] }), .5 * (1 + 1.5 + 16 + 2) - 8)); ok('пуш: второй колл', near(R.pushEV({ ...t, fold: [1, 0] }), .45 * (1 + .5 + 30 + 1) - 15));
  ok('пуш: коллируют оба, есть побочный банк', near(R.pushEV({ ...t, fold: [0, 0] }), .3 * (1 + .5 + 24 + 3) + .45 * 14 - 15)); }
/* баунти: то же число, что у формулы умного реплеера */
for (const [S, Pz, B, bo, r] of [[50000, 50, 50, 50, 1], [50000, 50, 50, 175, .3], [20000, 10, 20, 65, .1], [10000, 30, 10, 10, .5]]) { const old = bo / 2 * require('../lib/bounty.js').per(S, Pz, B, r, 0), k = B / (Pz + B) / 2, x = R.bounty({ k, S, m: bo / B, r }); ok('баунти ' + bo + ' при стартовом ' + B + ', осталось ' + r * 100 + '%: ' + Math.round(x) + ' фишек', Math.abs(x - old) < 1e-6, [x, old]); }
ok('таблица баунти — та же, что в lib', require('fs').readFileSync(__dirname + '/bounty.js', 'utf8') === require('fs').readFileSync(__dirname + '/../lib/bounty.js', 'utf8'));
ok('баунти на старте 50/50 — четверть стека', R.bounty({ k: .25, S: 20000 }) === 5000);
/* трое: точный счёт на тёрне и ривере и выборка на флопе — против медленного перебора */
for (const [he, f, b, tol] of [['KdKh', ['QQ, 99, AKs', 'JTs, 88:50, A9s', 'A5s, 77, KQs:40'], 'Td9d6h2c', 1e-6], ['Ah5h', ['KQo, QJo:30, A3s', 'K8s, J7s, A2s', 'QJs, 76s:50, 43s'], 'Td9d6h2c5s', 1e-6], ['KdKh', ['77-33, A5s', '99:50, JTs', 'TT, 87s'], '6s4h7s2d', 1e-6]]) {
  const x = E(he, f, b), y = slow(he, f, b); ok('трое: ' + he + ' на ' + b + ': ' + x.toFixed(3) + '%', Math.abs(x - y) < tol, [x, y]); }
{ const he = 'KdKh', f = ['77-33, A5s', '99:50, JTs', 'TT, 87s'], b = '6s4h7s', y = slow(he, f, b), t0 = Date.now(), x = E(he, f, b), m = Date.now() - t0; ok('трое на флопе: ' + x.toFixed(2) + '% против ' + y.toFixed(2) + '%, ' + m + ' мс', Math.abs(x - y) < .4 && m < 3000, [x, y, m]); }
{ const t0 = Date.now(), x = E('AhKd', [TXT, TXT, TXT], 'Td9d6h'), m = Date.now() - t0; ok('трое широких на флопе — ' + m + ' мс', m < 3000 && x > 0, m); const t1 = Date.now(), z = E('AsAh', ['KK', 'QQ', 'JJ']), m1 = Date.now() - t1; ok('до флопа AA против KK, QQ, JJ ≈ 54,6% (независимая выборка 200 000), у нас ' + z.toFixed(1) + ', ' + m1 + ' мс', Math.abs(z - 54.6) < .6 && m1 < 3000, [z, m1]); }
console.log(bad ? 'ОШИБОК: ' + bad : 'ВСЁ СОШЛОСЬ'); process.exit(bad ? 1 : 0);
