'use strict';
/* Выплата героя на вскрытии по калькулятору V3: общие карты соперников исключены, банки разобраны слоями. null — считать по-прежнему (один соперник, больше четырёх, награды, несовместимые руки) */
const calc = require('./wide.cjs'), C = { ok: 0, odd: 0, err: 0 };
function show(g, me, my, ops, tot, bn, HA, HB) { const L = [...ops.keys()].filter(j => j !== me && g.al[j]); if (L.length < 2) return null; if (L.length > 4 || (bn && L.some(j => bn[j]))) { C.odd++; return null; }
  const r = L.map(j => { const { id, w } = ops.get(j), m = new Map(); for (let i = 0; i < id.length; i++) if (w[i] > 0) m.set(id[i], (m.get(id[i]) || 0) + w[i]); return Array.from(m, ([k, x]) => [HA[k], HB[k], x]); }), s = Array.from(tot).reduce((a, b) => a + b, 0), d = g.pot - s; if (d < -1e-6 * g.bb) throw Error('V3: банк меньше вкладов');
  try { const v = calc({ h: [HA[my], HB[my]], d: Array.from(g.bd).slice(0, 5), r, st: [tot[me], ...L.map(j => tot[j])], folded: Array.from(tot).filter((_, j) => j !== me && !g.al[j]), extra: Math.max(0, d), target: 0, max: 4096 }); C.ok++; return v.bb; } catch (e) { if (C.err++ < 2) console.log('V3 прежним способом: ' + e.message); return null; } }
process.on('exit', () => { if (C.ok || C.odd || C.err) console.log('V3: точных вскрытий ' + C.ok + ', прежним способом: особых ' + C.odd + ', ошибок ' + C.err); });
module.exports = { show };
