'use strict';
/* Отдельная копия V1 с точным расчётом вскрытия и побочных банков (V3). Рабочие файлы не меняются: правка вносится только в память этого запуска.
   NODE_OPTIONS="--require ./tools/v3/hook.cjs" V3=1 node tools/post2/tour.cjs … ; V3=0 — прежний расчёт тех же решений; MW=1 — только банки на троих и больше */
const M = require('module'), fs = require('fs'), path = require('path'), old = M._extensions['.cjs'] || M._extensions['.js'], rep = (t, a, b) => { if (t.split(a).length !== 2) throw Error('V3: место для правки не найдено: ' + a.slice(0, 60)); return t.replace(a, () => b); };
M._extensions['.cjs'] = function (m, f) { const n = path.basename(f), dir = path.basename(path.dirname(f)); if (dir !== 'post2' || !(n === 'ev.cjs' || n === 'tour.cjs' || n === 'ahead.cjs')) return old(m, f); let t = fs.readFileSync(f, 'utf8');
  if (n === 'ev.cjs' && process.env.V3) { t = rep(t, 'function showdown(g, me, my, ops, tot, bn) {', 'function showdown(g, me, my, ops, tot, bn) { const V3 = process.env.V3 !== "1" && !globalThis.V3ON ? null : require("../v3/show.cjs").show(g, me, my, ops, tot, bn, HA, HB); if (V3 !== null) return V3;'); }
  if (n === 'tour.cjs' && process.env.MW === '1') t = rep(t, 'if (j === r.me) J.push(', 'if (j === r.me && g.live() > 2) J.push(');
  if (n === 'ahead.cjs' && process.env.V3 === '1') t = rep(t, 'if (n > 200) R[', '{ const calc = require("../v3/wide.cjs"), x = { h: Array.from(h), d: Array.from(bd), r: ops.map(j => Array.from(b.L.get(j), (w, k) => [HA[k], HB[k], w]).filter(y => y[2] > 0)), st: Array(ops.length + 1).fill(1) }; if (ops.length < 5) { al = calc({ ...x, current: true }).q; eq = calc(x).q; n = 1000; al *= n; eq *= n; } } if (n > 200) R[');
  m._compile(t.replace(/^#!.*/, ''), f); };
