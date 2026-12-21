'use strict';
/* Движок реплеера на 6 настоящих раздачах (ники заменены): node test_replay.cjs. HANDS — и для проверки окна. */
const R = require('./replay.js');
const A = s => s.split(/\s*,\s*/).filter(Boolean).map(t => { const [pos, a, v, ai] = t.split(' ');
  return { pos, a: { f: 'fold', x: 'check', c: 'call', b: 'bet', r: 'raise' }[a], v: v ? +v : null, ai: !!ai }; });
const P = s => s.split(/\s*,\s*/).map((t, i) => { const [pos, stack, cards] = t.split(' ');
  return { name: i ? 'Игрок ' + i : 'Герой', pos, stack: +stack, cards: R.parseCards(cards), hero: !i }; });
const H = (title, unit, sb, bb, ante, players, streets, board, win) => ({ title, unit, sb, bb, ante, players: P(players),
  streets: streets.map(([pot, a]) => ({ pot, acts: A(a) })), board: R.parseCards(board), win: win.map(([pos, v]) => ({ pos, v })) });
const HANDS = [
  H('KK, олл-ин тёрн', 'bb', .5, 1, 1, 'UTG 40.9 KdKh, UTG1 84, MP 41.2, MP1 163.7, CO 53.3, BTN 50.2, SB 48.2, BB 73.4',
    [[2.5, 'UTG r 2, UTG1 f, MP c 2, MP1 c 2, CO f, BTN f, SB f, BB c 1'], [9.5, 'BB x, UTG b 6.6, MP c 6.6, MP1 c 6.6, BB f'], [29.4, 'UTG b 40.9 ai, MP f, MP1 f'], [29.4, '']],
    '6s4h7s2dAd', [['UTG', 29.4]]),
  H('AJ, три улицы', 'chips', 250, 500, 480, 'MP 10766 AsJc, MP1 25002, CO 14683, BTN 32329, SB 98390, BB 19814, UTG 4544, UTG1 5589',
    [[1230, 'UTG f, UTG1 r 1000, MP c 1000, MP1 f, CO f, BTN c 1000, SB f, BB f'], [4230, 'UTG1 x, MP b 900, BTN c 900, UTG1 c 900'],
      [6930, 'UTG1 x, MP b 1941, BTN c 1941, UTG1 c 1941'], [12753, 'UTG1 x, MP b 5750, BTN f, UTG1 f']], '6dKcAdJd9h', [['MP', 12753]]),
  H('AT, колл 3-бета', 'chips', 125, 250, 240, 'CO 6940 AhTc, BTN 16483, SB 12748, BB 7467, UTG 26488, UTG1 8198, MP 8211, MP1 1886',
    [[615, 'UTG f, UTG1 f, MP f, MP1 f, CO r 500, BTN f, SB f, BB r 2250, CO c 1750'], [4865, 'BB x, CO b 950, BB f'], [4865, ''], [4865, '']],
    '7d6d4dKs2d', [['CO', 4865]]),
  H('QT против SB', 'chips', 150, 300, 304, 'BTN 14556 QsTs, SB 20836, BB 11186, UTG 21962, UTG1 26475, MP 18524, MP1 36149, CO 9962',
    [[754, 'UTG f, UTG1 f, MP f, MP1 f, CO f, BTN r 600, SB c 450, BB f'], [1804, 'SB x, BTN b 722, SB c 722'], [3248, 'SB x, BTN b 2736, SB f'], [3248, '']],
    '4h3s5h8d8h', [['BTN', 3248]]),
  H('A2, 3-бет и фолд на олл-ин, 7 игроков', 'chips', 250, 500, 420, 'BB 10927 Ah2d, UTG 24572, UTG1 13563, MP 33300, CO 19444, BTN 4844, SB 9730',
    [[1170, 'UTG f, UTG1 f, MP r 1000, CO f, BTN f, SB f, BB r 3750, MP r 37050 ai, BB f'], [8170, ''], [8170, ''], [8170, '']], 'Kd4d8s', [['MP', 8170]]),
  H('QJ, вскрытие', 'chips', 250, 500, 480, 'CO 5997 QdJh, BTN 20142 9c8c, SB 14803, BB 40290, UTG 99260, UTG1 20434, MP 4664, MP1 9550',
    [[1230, 'UTG f, UTG1 f, MP f, MP1 f, CO r 1000, BTN c 1000, SB f, BB c 500'], [3730, 'BB x, CO x, BTN x'],
      [3730, 'BB x, CO x, BTN b 2500, BB f, CO c 2500'], [8730, 'CO x, BTN x']], 'AdJd2s7s9d', [['CO', 8730]]),
];
module.exports = { HANDS };
if (require.main === module) {
  let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x))); };
  const dead = [4, 5, 3, 4, 0, 5], start0 = [49.625, 14667, 9220, 15916, 14737, 9557];
  HANDS.forEach((h, i) => {
    const x = R.run(h), z = x.frames[x.frames.length - 1];
    ok(h.title + ': банк сходится', !x.issues.length, x.issues);
    ok('   роздано карт борда ' + dead[i], x.dead === dead[i], x.dead);
    ok('   стек героя в начале ' + start0[i], Math.abs(x.start[0] - start0[i]) < .01, x.start[0]);
    /* фишки не появляются и не пропадают ни на одном шаге */
    const sum = f => f.stack.reduce((a, b) => a + b, 0) + (f.k === 'end' ? 0 : f.total), s0 = sum(x.frames[0]);
    ok('   фишек поровну на каждом шаге', x.frames.every(f => Math.abs(sum(f) - s0) < (h.unit === 'bb' ? .35 : 1)), x.frames.map(sum));
    ok('   вскрытие только при двух и более игроках', z.open === (i === 5), z.open);
  });
  /* порча данных обязана быть замечена */
  const spoil = (n, i, f) => { const h = JSON.parse(JSON.stringify(HANDS[i])); f(h); const x = R.run(h); ok('порча замечена: ' + n, x.issues.length > 0, x.issues); };
  spoil('размер ставки', 1, h => { h.streets[1].acts[1].v = 800; });
  spoil('пропущен ход', 1, h => { h.streets[1].acts.splice(2, 1); });
  spoil('чужая позиция', 2, h => { h.streets[1].acts[0].pos = 'SB'; });
  spoil('карта дважды', 5, h => { h.board[0] = 'Qd'; });
  spoil('стек олл-ина', 4, h => { h.players[3].stack = 23300; });
  spoil('банк', 3, h => { h.streets[2].pot = 3428; });
  spoil('выигрыш', 0, h => { h.win[0].v = 19.4; });
  ok('карты текстом', R.parseCards('10♦ ah KС 9c').join() === 'Td,Ah,9c', R.parseCards('10♦ ah KС 9c'));
  console.log(bad ? 'ОШИБОК: ' + bad : 'ВСЁ СОШЛОСЬ'); process.exit(bad ? 1 : 0);
}
