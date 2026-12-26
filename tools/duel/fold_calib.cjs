'use strict';
/* Сбывается ли прогноз сбросов на ривере: рег на BB прочекал, рейзер ставит. По каждому размеру — сколько ждала модель и сколько сбросили в жизни, по корзинам прогноза (вся база, вдвоём, один рейз до флопа, от 40 бб, любая доска).
   Отдельно — после чек-рейза BB на флопе. node tools/duel/fold_calib.cjs [сек]; ST=терн | флоп — другая улица; RZ=1 — рейзы рейзера на ставку BB; PB=1 — флоп прочекан обоими (проба) */
const fs = require('fs'), path = require('path'), cp = require('child_process'), D = path.join(__dirname, '../../pipeline/rec/'), NW = 5, SEC = +(process.argv[2] || 60);
if (process.argv[3] === undefined) {
  const A = {}; let l = NW, all = 0;
  for (let w = 0; w < NW; w++) { const p = cp.fork(__filename, [String(SEC), '' + w], { execArgv: ['--max-old-space-size=2500'] }); require('os').setPriority(p.pid, 10); p.on('message', m => { all += m.all; for (const k in m.A) { const a = A[k] || (A[k] = [0, 0, 0, 0]); m.A[k].forEach((v, i) => { a[i] += v; }); } }).on('exit', c => { if (c) console.log('ОШИБКА потока', c); if (!--l) { console.log('раздач просмотрено', all); for (const k of Object.keys(A).sort()) { const a = A[k], f = a[1] / a[0]; if (a[0] >= 60) console.log(k.padEnd(52), 'раз', String(a[0]).padStart(6), '| ждали', (100 * a[2] / a[0]).toFixed(1), '| сбросили', (100 * f).toFixed(1), '±', (196 * Math.sqrt(f * (1 - f) / a[0])).toFixed(1)); } } }); }
  return;
}
const NB = process.env.ST === 'терн' ? 4 : process.env.ST === 'флоп' ? 3 : 5; /* улица */
const HR = require('../../lib/handrec.js'), RS = require('../../pipeline/rec_stats.cjs'), GM = require('../post2/game.cjs'), E = require('../post2/ev.cjs'), GR = require('../../lib/clusters.js').GROUP, CL = JSON.parse(fs.readFileSync(D + 'типы/players_cl_all.json')), NM = fs.readFileSync(D + 'ники.txt', 'utf8').split('\n'), TT = new Int16Array(NM.length).fill(-1);
for (let i = 0; i < NM.length; i++) { const c = CL[NM[i]]; if (c && c[4] >= 300) TT[i] = GM.tcode(GM.TY[GR[c[0]]], c[0]); }
const ty = (id) => TT[id], A = {}, W = +process.argv[3], t0 = Date.now(); let all = 0, bad = 0;
const add = (k, v) => { const a = A[k] || (A[k] = [0, 0, 0, 0]); v.forEach((x, i) => { a[i] += x; }); };
const pre = (r) => { const a = r.A.filter(x => x[0] === 0 && x[2] > 1 && x[2] < 5); if (a.length !== 2 || a[0][2] !== 4 || a[1][2] !== 2 || a[0][4] || a[1][4]) return null; const R = a[0][1], B = a[1][1]; return r.P[R].pos < 20 && r.P[B].pos === 21 && Math.min(r.P[R].st, r.P[B].st) >= 40 * r.bb ? [R, B] : null; };
for (let b = W; b < 512 && Date.now() - t0 < SEC * 1000; b += NW) RS.each(b, (t, i) => {
  all++; if (Date.now() - t0 > SEC * 1000) return;
  try {
    const r = HR.dec(t, x => x, i); if (r.bd.length < NB) return; const q = pre(r); if (!q || TT[r.P[q[1]].nm] < 0 || TT[r.P[q[1]].nm] % 10) return;
    const xr = r.A.some(x => x[0] === 1 && x[1] === q[1] && (x[2] === 4 || x[2] === 3) && r.A.some(y => y[0] === 1 && y[1] === q[0] && y[2] === 3)); if (process.env.PB && r.A.some(x => x[0] === 1 && x[2] !== 1 && x[2] < 5)) return; if (process.env.PB === '2') { const L = r.A.filter(x => x[0] === 2 && x[2] < 5).map(x => (x[1] === q[1] ? 'b' : 'r') + x[2]); if (L.length !== 3 || L[0][0] !== 'b' || L[0] === 'b1' || L[1][0] !== 'r' || !(L[1] === 'r3' || L[1] === 'r4') || L[2] !== 'b2') return; } /* PB=2 — ещё и проба тёрна получила рейз и заколлирована; PB=1 — только если флоп прочекан обоими (проба) */ let k = 0;
    GM.each(r, ty, (g, j, c, T, to) => {
      if (k) { if (j === q[1]) { E.freq(g, j); const p = E.fr[8], z = p < .4 ? '1 до 40%' : p < .55 ? '2 40–55%' : p < .65 ? '3 55–65%' : p < .75 ? '4 65–75%' : p < .85 ? '5 75–85%' : '6 от 85%', v = [1, c === 8 ? 1 : 0, p, 0]; add('А все линии, ' + k + ', прогноз ' + z, v); if (xr) { add('Б чек-рейз флопа, ' + k + ', прогноз ' + z, v); add('Б чек-рейз флопа, ' + k + ', ВСЕГО', v); } add('А все линии, ' + k + ', ВСЕГО', v); } return false; }
      if (process.env.RZ) { /* рейз рейзера на ставку BB: размер — во сколько раз больше ставки */ if (g.nb === NB && j === q[0] && g.mx > 0) { if (g.nR <= 1) add('В ответ рейзера: ' + ({ 0: 'рег', 1: 'нит', 2: 'фиш', 3: 'суперфиш' }[TT[r.P[q[0]].nm] < 0 ? -1 : TT[r.P[q[0]].nm] % 10] || 'неизвестен') + ', 1 пас, 2 колл / рейз ' + (c >= 10 ? 'РЕЙЗ' : c === 9 ? 'колл' : 'пас'), [1, 0, 0, 0]); if (c < 10 || g.nR > 1) return false; const m = to / g.mx; k = m < 2.6 ? 'рейз 1 до ×2,6' : m < 3.6 ? 'рейз 2 ×2,6–3,6' : 'рейз 3 больше ×3,6'; } return; }
      if (g.nb === NB && j === q[0] && g.mx <= 0) { if (c < 1 || c > 7) return false; const s = (to - g.cur[j]) / g.pot; k = s < .45 ? '1 до 45%' : s < .7 ? '2 45–70%' : s <= 1.1 ? '3 70–110%' : '4 больше банка'; }
    });
  } catch (e) { bad++; }
});
if (bad) console.log('сбоев', bad); process.send({ A, all }, () => process.exit(0));
