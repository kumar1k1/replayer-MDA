'use strict';
/* Раздачи, записанные текстом (ники заменены): перевод в обычный вид и сверка движком. node test_text.cjs. RAW — и для проверки чтения. */
const R = require('./replay.js'), { fromText } = require('./textform.cjs');
const K = { x: 'check', c: 'call', b: 'bet', r: 'raise' };
const A = s => s.split(/\s*,\s*/).filter(Boolean).map(t => { const [pos, a, v, ai] = t.split(' ');
  return /^\d+f$/.test(pos) ? { pos: '?', a: 'folds', v: parseInt(pos), ai: false } : { pos, a: K[a], v: v ? +v : null, ai: !!ai }; });
const H = (sb, bb, pl, streets, board, win) => ({ readable: true, layout: 'text', title: '', unit: 'bb', sb, bb, ante: 0, bbChips: null,
  players: pl.split(', ').map((t, i) => { const [pos, st, cards, h] = t.split(' '); return { name: h ? 'Герой' : 'Игрок ' + (i + 1), pos, stack: +st, cards: R.parseCards(cards), hero: !!h }; }),
  streets: streets.map(([pot, a]) => ({ pot, acts: A(a) })), board: R.parseCards(board), win: win.map(([pos, v]) => ({ pos, v })) });
const RAW = [
  H(150, 300, 'UTG2 24458, MP 21471, MP1 19717, MP2 6482, CO 13367, BTN 14978, SB 1260 4s3s Г, BB 10623',
    [[2.7, '4f, CO r 2, BTN c 2, 1f, BB c 1'], [7.7, 'BB x, CO b 1.9, 2f'], [null, ''], [null, '']], 'TdJh2d', [['CO', 5.6]]),
  H(75, 150, 'UTG2 6944, MP 11816, MP1 10337, MP2 8962, CO 8191, BTN 10250, SB 8321 JcTh Г, BB 11299',
    [[2.6, '2f, MP1 r 2, 2f, BTN c 2, 1f, BB c 1'], [7.6, 'BB x, MP1 b 3.8, BTN c 3.8, 1f'], [15, 'MP1 b 13, 1f'], [null, '']], 'Td5c8sJs', [['MP1', 9.2]]),
  H(200, 400, 'MP 9760, MP1 13703, MP2 8960 KhKs, CO 11094 JdTd, BTN 9788, SB 12749 8d6h Г, BB 49962',
    [[2.6, '2f, MP2 r 2, CO c 2, 2f, BB c 1'], [7.6, 'BB x, MP2 x, CO b 3.8, 1f, MP2 r 20 ai, CO c 16 ai'], [48, ''], [48, '']], 'Th5h4d9d7s', [['MP2', 26]]),
  H(125, 250, 'UTG2 24049, MP 16908, MP1 8868, MP2 12974, CO 12375, BTN 20897, SB 8183 Tc2s Г, BB 15746',
    [[2.6, '1f, MP r 2.2, 1f, MP2 c 2.2, 1f, BTN r 8.7, 3f, MP2 c 6.5'], [22, 'MP2 x, BTN x'], [22, 'MP2 b 11, 1f'], [null, '']], '9hJd9d2c', [['MP2', 13]]),
  H(1000, 2000, 'UTG2 28072, MP 48800, MP1 24650, MP2 49222, CO 73156 6d4d, BTN 67584 Qc5d Г, SB 181766 9c9s, BB 54818',
    [[2.7, '4f, CO r 2, 1f, SB r 6, 1f, CO c 4'], [14, 'SB x, CO x'], [14, 'SB b 5, CO c 5'], [24, 'SB x, CO x']], 'Js3dTs5h6h', [['SB', 13]]),
];
module.exports = { RAW };
if (require.main === module) {
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x))); };
  const line = (r, s) => r.streets[s].acts.map(a => a.pos + ' ' + a.a + (a.v ? ' ' + a.v : '') + (a.ai ? ' ai' : '')).join(', ');
  const C = RAW.map(h => fromText(JSON.parse(JSON.stringify(h)))), X = C.map(r => R.run(r));
  C.forEach((r, i) => {
    const x = X[i], h = RAW[i], sum = f => f.stack.reduce((a, b) => a + b, 0) + (f.k === 'end' ? 0 : f.total);
    ok('раздача ' + (i + 1) + ': замечаний нет', !x.issues.length, x.issues);
    ok('   стеки в начале — как написано', r.players.every((p, k) => Math.abs(x.start[k] * h.bb - h.players.find(q => q.pos === p.pos).stack) < 1), x.start);
    ok('   фишек поровну на каждом шаге', x.frames.every(f => Math.abs(sum(f) - sum(x.frames[0])) < .1), x.frames.map(sum));
  });
  ok('1: кто сбросил — по порядку', line(C[0], 0) === 'UTG2 fold, MP fold, MP1 fold, MP2 fold, CO raise 2, BTN call 2, SB fold, BB call 1' && line(C[0], 1) === 'BB check, CO bet 1.9, BTN fold, BB fold', line(C[0], 0));
  ok('1: банк 7,7 забрал CO', C[0].win[0].v === 7.7 && C[0].ante === 1.2, C[0].win);
  ok('3: рейз олл-ин точный (20,2), коллер не в олл-ине', C[2].streets[1].acts[4].v > 20.1 && C[2].streets[1].acts[4].ai && !C[2].streets[1].acts[5].ai, line(C[2], 1));
  ok('3: вскрытие, все пять карт', X[2].frames.at(-1).open && X[2].frames.at(-1).board === 5);
  ok('4: после 3-бета сбросили SB, BB, MP', line(C[3], 0).includes('BTN raise 8.7, SB fold, BB fold, MP fold, MP2 call 6.5'), line(C[3], 0));
  ok('5: банк 24,2 забрал SB', Math.abs(C[4].win[0].v - 24.2) < .01 && X[4].frames.at(-1).open, C[4].win);
  const say = (n, f) => { const r = JSON.parse(JSON.stringify(f.i)); f.f(r); const q = R.run(fromText(r)).issues; ok('ловится: ' + n, q.length > 0, q); };
  say('банк флопа', { i: RAW[0], f: r => { r.streets[1].pot = 9.7; } }); say('размер ставки', { i: RAW[1], f: r => { r.streets[1].acts[1].v = 5.8; } });
  say('пропущен фолд', { i: RAW[3], f: r => { r.streets[0].acts[6].v = 2; } }); say('не тот победитель', { i: RAW[1], f: r => { r.win[0].pos = 'BTN'; } });
  say('не тот рейзер', { i: RAW[0], f: r => { r.streets[0].acts[1].pos = 'MP2'; } }); say('карта дважды', { i: RAW[2], f: r => { r.board[0] = 'Kh'; } });
  console.log(bad ? 'ОШИБОК: ' + bad : 'ВСЁ СОШЛОСЬ');
}
