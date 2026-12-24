'use strict';
/* Чтение статов игрока из post.db (pipeline/rec_stats.cjs). open(файл) → { spec, get('ps:ник'), cell(игрок, контекст, название, улица, {pg, st}) } — pg: 0 EP/MP/HJ, 1 CO/BTN; st: 0 <20, 1 20–40, 2 40–60, 3 60+ бб; без них — всё вместе */
const NP = 2, NS = 4;
function open(file) { const sql = require('node:sqlite'), D = new sql.DatabaseSync(file, { readOnly: true }), spec = JSON.parse(D.prepare("SELECT v FROM meta WHERE k='spec'").get().v), IX = new Map(), last = spec[spec.length - 1], NC = last[0] + last[1] * NP * NS; for (const s of spec) IX.set(s[2] + '|' + s[3] + '|' + s[4] + '|' + s[6], s);
  const dec = (r) => { if (!r) return null; const c = new Uint32Array(NC); let i = 0, p = 0; const b = r.d, v = () => { let x = 0, m = 1, q; do { q = b[i++]; x += (q & 127) * m; m *= 128; } while (q & 128); return x; }; while (i < b.length) { p += v(); c[p++] = v(); } return { id: r.id, name: r.name, hands: r.hands, c }; }, g = D.prepare('SELECT * FROM post WHERE name=?'), gi = D.prepare('SELECT * FROM post WHERE id=?');
  const sum = (P, s, o) => { o = o || {}; const a = new Array(s[1]).fill(0); for (let p = 0; p < NP; p++) for (let k = 0; k < NS; k++) if ((o.pg == null || o.pg === p) && (o.st == null || o.st === k)) for (let j = 0; j < s[1]; j++) a[j] += P.c[s[0] + (p * NS + k) * s[1] + j]; return a; };
  return { D, spec, IX, dec, sum, get: (n) => dec(typeof n === 'number' ? gi.get(n) : g.get(n)), cell: (P, cx, scr, name, st, o) => { const s = IX.get([cx, scr, name, st].join('|')); return s ? sum(P, s, o) : null; } }; }
module.exports = { open };
