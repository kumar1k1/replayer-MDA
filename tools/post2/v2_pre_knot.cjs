'use strict';
/* MDA v2: настоящий ли прыжок выгоды у опорного стека 25 бб: погрешность по 8 частям турниров (убираем по одной).
   PLACE=tb|btn node --max-old-space-size=9500 tools/post2/v2_pre_knot.cjs [части через запятую, all — вся база] → строки JSON */
const S = require('./v2_pre_sb2.cjs'), fs = require('fs'), { D, feat, fitY, fitJ, dot, luck, CM, O, NAME } = S, P = process.env.PLACE, ES = [18, 20, 22.5, 25, 28, 32, 38], T0 = Date.now();
const B0 = { kind: 0, cov: 1, v: 0, tv: 0, t2: 0, sh: 1, ants: 1, nf: 0, nk: 2, op: 0, os: 2, hp: 0, nc: 0, nbh: 0, nfb: 0, df: 8, ep: 0, nb: 0 }, Q = P === 'btn' ? { size: 2 } : { hp: 2, op: 2, nbh: 2, df: 6 };
const best = JSON.parse(fs.readFileSync(O + NAME + '_выбор.json')), m = {}; for (const a of [1, 2]) m[a] = fitY(D, a, [[.3, 10]])[0].b; luck(D, r => dot(feat(r, r.a), m[r.a]));
const KEEP = P === 'btn' ? null : new Set(JSON.parse(fs.readFileSync(O + NAME + '_руки.json'))), g = r => Math.imul(r.tour, 2654435761) >>> 9 & 7;
for (const k of process.argv[2].split(',')) { const R = k === 'all' ? D : D.filter(r => g(r) !== +k), J = fitJ(R, [best.K], best.BASE)[0], out = {}; for (const e of ES) { const s = [0, 0, 0, 0]; let w = 0; for (let h = 0; h < 169; h++) { if (KEEP && !KEEP.has('0|' + h + '|2')) continue; for (let q = 0; q < 4; q++) { const r = { ...B0, ...Q, h, e, src: q }; r.size = r.size || r.df; for (let a = 1; a < 4; a++) s[a] += CM[h] * dot(feat(r, a), J.B[a]) / 4; } w += CM[h]; } out[e] = s.map(x => x / w); } console.log(JSON.stringify({ k, out })); }
console.error(((Date.now() - T0) / 1000).toFixed(0) + ' с');
