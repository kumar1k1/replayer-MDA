'use strict';
/* Ответ на ставку: шанс выиграть к риверу против диапазона соперника и сколько нужно для колла (в фишках, без баунти). node tools/post/equity.cjs <турнир.json> → _экв.json { "раздача,ход": {eq, need} } */
const fs = require('fs'), GM = require('./game.cjs'), E = require('./ev.cjs'), K = require('../../lib/cards.js'), IN = process.argv[2], rd = (s) => JSON.parse(fs.readFileSync(IN.replace('.json', s + '.json'), 'utf8')), HS = JSON.parse(fs.readFileSync(IN, 'utf8')), TY = rd('_типы'), A = rd('_пост'), R = {};
for (const [f, z] of [['_лично', 'setPers'], ['_группы', 'setGrp'], ['_вход', 'setPre']]) if (fs.existsSync(IN.replace('.json', f + '.json'))) E[z](rd(f));
const ty = (nm) => { const t = TY[nm]; return t && t.n >= 30 ? GM.TY[t.grp] : -1; };
for (const q in A) { const r = HS[q], me = r.me; for (const d of A[q]) { if (!d.face) continue; const b = E.beliefs(r, me, d.k, ty), g = b.g, v = g.vill(me), w = b.L.get(v); if (!w) continue;
  const h = r.P[me].c.map(c => c - 1), bd = g.bd.slice(0, g.nb), dead = new Uint8Array(52); for (const c of [...h, ...bd]) dead[c] = 1; const deck = []; for (let c = 0; c < 52; c++) if (!dead[c]) deck.push(c); const outs = []; if (g.nb === 5) outs.push([]); else if (g.nb === 4) for (const c of deck) outs.push([c]); else for (let i = 0; i < deck.length; i++) for (let j = i + 1; j < deck.length; j++) outs.push([deck[i], deck[j]]);
  let s = 0, t = 0; const cs = new Array(7); for (const o of outs) { let n = 0; for (const c of bd) cs[n++] = c; for (const c of o) cs[n++] = c; cs[5] = h[0]; cs[6] = h[1]; const my = K.eval7(cs, 7); for (let k = 0; k < 1326; k++) { const x = w[k]; if (!(x > 0)) continue; const a = GM.HA[k], c = GM.HB[k]; if (dead[a] || dead[c] || o.includes(a) || o.includes(c)) continue; cs[5] = a; cs[6] = c; const y = K.eval7(cs, 7); t += x; s += y < my ? x : y === my ? x / 2 : 0; } }
  /* лишнее из ставки больше нашего стека нам не достанется */
  const call = g.call(me), pot = g.pot - Math.max(0, g.mx - g.cur[me] - call), ai = g.st[v] <= 1e-6;
  R[q + ',' + d.k] = { eq: Math.round(s / t * 100), need: Math.round(call / (call + pot) * 100), raw: Math.round(d.call / (d.call + d.pot) * 100), ai: ai ? 1 : 0, live: g.live(), call: +(call / r.bb).toFixed(1), pot: +(pot / r.bb).toFixed(1), ahead: d.ahead }; } }
fs.writeFileSync(IN.replace('.json', '_экв.json'), JSON.stringify(R));
if (process.env.LOG) for (const k in R) { const x = R[k], [q, z] = k.split(','), d = A[q].find(e => e.k === +z); console.log('№' + (+q + 1), 'улица', d.nb, JSON.stringify(x), 'EV колл', d.opt[1].ev, 'мой ход', d.opt[d.my].nm); }
