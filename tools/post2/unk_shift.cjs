'use strict';
/* СДВИГ ЧАСТОТ ДЛЯ СОПЕРНИКА БЕЗ ТИПА (30.12.2026, unk_fix.cjs таблица → пост2/неизвестный_сдвиг.json). Пять слоёв ячеек от общих к частным, своя таблица у каждой группы раздач: 0 общие, 1 Winamax, 2 скрытые ники (GG, Coin).
   T[0] и T[1] — таблицы, подобранные на половине турниров 0 и 1 (для проверок брать ЧУЖУЮ), T[2] — по всем. */
const NA = 13;
/* описание узла: улица, ставка перед ним, размер, втроём и больше, ходит последним, банк, рейзы, кто ставил раньше, глубина */
function feats(g, j) { const f = g.mx > g.cur[j] + 1e-9, c = g.call(j), pot = g.pot, ai = f && (c >= g.st[j] - 1e-9 || g.last >= 0 && g.st[g.last] <= 1e-9), sz = f ? c / Math.max(1e-9, pot - c) : 0, sp = Math.max(0, g.eff(j) - g.cur[j]) / pot; let last = -1, liv = 0; for (const x of g.ord) if (g.al[x]) { last = x; liv++; }
  return [g.nb - 3, f ? 1 : 0, ai ? 4 : !f ? 0 : sz < .4 ? 0 : sz < .7 ? 1 : sz < 1.1 ? 2 : 3, liv > 2 ? 1 : 0, last === j ? 1 : 0, Math.min(6, g.bk == null ? g.pt : g.bk), g.nR > 1 ? 1 : 0, g.prev < 0 ? 2 : g.prev === j ? 0 : 1, sp < 1 ? 0 : sp < 3 ? 1 : sp < 7 ? 2 : 3]; }
const code = (l, k, gi) => { let s = l * 3 + gi; const o = l === 0 ? [k[0], k[1]] : l === 1 ? [k[0], k[1], k[2], k[3]] : l === 2 ? [k[0], k[1], k[2], k[3], k[4], k[6]] : [k[0], k[1], k[2], k[3], k[4], k[6], k[7], k[5]]; if (l === 4) o.push(k[8]); for (const x of o) s = s * 7 + x; return s; };
const load = (J) => J.T.map(t => { const m = new Map(); for (const k in t) m.set(+k, Float32Array.from(t[k])); return m; });
function shift(fr, M, g, j, gi) { const k = feats(g, j); for (let l = 0; l < 5; l++) { const G = M.get(code(l, k, gi)); if (!G) continue; let s = 0; for (let c = 0; c < NA; c++) s += fr[c] *= G[c]; for (let c = 0; c < NA; c++) fr[c] /= s; } }
module.exports = { feats, code, load, shift };
