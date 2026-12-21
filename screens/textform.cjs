'use strict';
/* Раздача, записанная текстом («4 фолда, … рейз до 2 bb, … колл 2 bb») → обычный вид для replay.js.
   Чем этот вид отличается: стеки в фишках на начало раздачи, суммы в BB и от 10 BB округлены до целых, фолды — числом без ников,
   выигрыш чистый (без вложенного), «алл-ин» стоит и у того, кто лишь заколлировал чужой олл-ин. Точные суммы берём из стеков. */
const Replay = require('./replay.js');
const num = v => +v || 0, r2 = v => Math.round(v * 100) / 100;
const err = v => (v >= 10 ? 0.5 : 0.05);                                    // на сколько мог быть округлён написанный размер
const near = (shown, real, drift = 0) => Math.abs(num(shown) - real) <= err(num(shown)) + 0.02 + drift;

const COL = { grey: 's', gray: 's', black: 's', red: 'h', blue: 'd', green: 'c' };
/* «T blue» → Td: масть здесь видна только цветом плашки, модель называет цвет, масть ставим сами */
function card(c) {
  const m = /^\s*(10|[2-9tjqka])[\s_-]*(grey|gray|black|red|blue|green)\s*$/i.exec(c || '');
  return m ? (m[1] === '10' ? 'T' : m[1].toUpperCase()) + COL[m[2].toLowerCase()] : c;
}

function fromText(r) {
  const tiles = (r.streets || []).map(s => (s.cards || []).map(card)), board = tiles.reduce((a, b) => (b.length > a.length ? b : a), (r.board || []).map(card));
  r.players.forEach(p => { p.cards = (p.cards || []).map(card); });
  const bbc = num(r.bb) || 1, P = r.players, n = P.length, at = p => P.findIndex(x => x.pos === p);
  const start = P.map(p => (p.stack == null ? null : num(p.stack) / bbc)), sb = r2(num(r.sb) / bbc);
  const ante = Math.max(0, r2(num(r.streets?.[0]?.pot) - sb - 1));
  const put = Array(n).fill(ante / n), bet = Array(n).fill(0), folded = Array(n).fill(false), allin = Array(n).fill(false);
  const iS = at('SB') >= 0 ? at('SB') : (n === 2 ? at('BTN') : -1), iB = at('BB');
  let pot = ante, drift = 0.05;
  if (iS >= 0) { bet[iS] = sb; put[iS] += sb; }
  if (iB >= 0) { bet[iB] = 1; put[iB] += 1; }
  const next = i => { for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (!folded[j] && !allin[j]) return j; } return -1; };

  const streets = [0, 1, 2, 3].map(s => {
    const S = r.streets?.[s] || { acts: [] }, acts = [], real = r2(pot + bet.reduce((a, b) => a + b, 0));
    const shown = S.pot == null ? null : near(S.pot, real, drift) ? real : num(S.pot);    // не сошлось — оставляем написанное, движок об этом скажет
    let from = s === 0 ? iB : n === 2 ? iS : iS >= 0 ? (iS + n - 1) % n : at('BTN');
    for (const x of S.acts || []) {
      if (x.a === 'folds') {
        for (let k = Math.max(1, Math.round(num(x.v))); k > 0; k--) {
          const j = next(from); if (j < 0) break;
          folded[j] = true; from = j; acts.push({ pos: P[j].pos, a: 'fold', v: null, ai: false });
        }
        continue;
      }
      const p = at(x.pos); if (p < 0) { acts.push({ ...x }); continue; }
      from = p;
      if (x.a === 'fold' || x.a === 'check') { if (x.a === 'fold') folded[p] = true; acts.push({ pos: x.pos, a: x.a, v: null, ai: false }); continue; }
      const top = Math.max(...bet), rest = start[p] == null ? Infinity : start[p] - put[p]; let v = num(x.v), ai = false, add;
      if (x.a === 'call') {
        const need = top - bet[p];
        if (rest <= need + 0.02) { add = near(v, rest, drift) ? rest : v; ai = true; } else add = near(v, need, drift) ? need : v;
        v = add;
      } else {
        const all = bet[p] + rest;
        if (v > all - 0.02 || (x.ai && near(v, all, drift))) { v = near(v, all, drift) ? all : v; ai = true; }
        add = v - bet[p]; drift += err(v);
      }
      bet[p] += add; put[p] += add; allin[p] = ai;
      acts.push({ pos: x.pos, a: x.a, v: r2(v), ai });
    }
    const srt = [...bet].sort((a, b) => b - a);
    if (acts.length && srt[0] - srt[1] > 1e-9) { const p = bet.indexOf(srt[0]); put[p] -= srt[0] - srt[1]; bet[p] = srt[1]; }
    pot += bet.reduce((a, b) => a + b, 0); bet.fill(0);
    return { pot: shown, acts };
  });

  /* выигрыш: чистый → сколько забрал из банка */
  const seen = new Set();
  const win = (r.win || []).filter(w => at(w.pos) >= 0 && !seen.has(w.pos) && seen.add(w.pos)).map(w => ({ pos: w.pos, v: num(w.v) + put[at(w.pos)] }));
  const sum = win.reduce((a, w) => a + w.v, 0);
  if (win.length && Math.abs(sum - pot) <= drift + win.length * err(Math.max(...r.win.map(w => num(w.v)))) + 0.05) win[0].v += pot - sum;
  win.forEach(w => { w.v = r2(w.v); });

  const players = P.map((p, i) => ({ ...p, stack: start[i] == null ? null : Math.max(0, start[i] - put[i]) }));
  const out = { readable: r.readable, title: r.title || '', unit: 'bb', sb, bb: 1, ante, bbChips: bbc, players, streets, board, win };
  /* стек после ставок — ровно от написанного начального: вложенное считаем так же, как движок */
  const fr = Replay.run(out).frames.at(-1);
  if (fr) players.forEach((p, i) => { if (start[i] != null) p.stack = Math.max(0, Math.round((start[i] - fr.put[i]) * 1e4) / 1e4); });
  return out;
}
/* одни и те же карты написаны на каждой улице — должны совпадать */
function tileIssues(r) {
  const t = (r.streets || []).slice(1).map(s => (s.cards || []).map(card)).filter(x => x.length), out = [];
  for (let i = 1; i < t.length; i++) if (t[i - 1].some((c, k) => c !== t[i][k])) out.push('Карты борда на разных улицах прочитаны по-разному: ' + t[i - 1].join(' ') + ' и ' + t[i].join(' '));
  return out;
}
module.exports = { fromText, tileIssues };
