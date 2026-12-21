'use strict';
/* Движок реплеера: из прочитанного скриншота — шаги раздачи, банк, стеки и сверка.
   Работает и в окне (window.Replay), и в node (tests).
   r = { title, unit: 'bb' | 'chips', sb, bb, ante (все анте вместе), bbChips (суммы в BB: сколько фишек в блайнде, если это написано на скриншоте),
         players: [{ name, pos, stack, cards: ['Kd','Kh'], hero }]  — по часовой стрелке, первый — герой,
         streets: [{ pot, acts: [{ pos, a: 'fold|check|call|bet|raise', v, ai }] }] × 4 (префлоп … ривер),
         board: ['6s', …] (до 5), win: [{ pos, v }] }
   Правила скриншота (сверено на 6 раздачах): рейз — «до» (весь размер), колл — доплата, стеки на столе — после ставок,
   невыигранный остаток ставки уже возвращён, выигрыш в стек ещё не добавлен. */
(function (root) {
  const ST = ['Префлоп', 'Флоп', 'Тёрн', 'Ривер'], NB = [0, 3, 4, 5];
  const ACT = { fold: 'Фолд', check: 'Чек', call: 'Колл', bet: 'Ставка', raise: 'Рейз' };
  const RANKS = '23456789TJQKA', SUITS = 'shdc';
  const okCard = c => typeof c === 'string' && c.length === 2 && RANKS.includes(c[0]) && SUITS.includes(c[1]);
  const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
  const fmt = (v, unit) => unit === 'chips'
    ? Math.round(v).toString().replace(/\B(?=(\d{3})+$)/g, ' ')
    : (Math.round(v * 10) / 10).toString().replace('.', ',') + ' BB';

  /* карты из текста: «Kd Kh», «10♦ 9♣», «кч» не разбираем — только латиница и значки */
  function parseCards(t) {
    const out = [], re = /(10|[2-9tjqka])\s*([shdc♠♥♦♣])/gi; let m;
    while ((m = re.exec(t || ''))) {
      const s = { '♠': 's', '♥': 'h', '♦': 'd', '♣': 'c' }[m[2]] || m[2].toLowerCase();
      out.push((m[1] === '10' ? 'T' : m[1].toUpperCase()) + s);
    }
    return out;
  }

  /* сколько фишек в одном большом блайнде; 0 — на скриншоте не написано, переводить нельзя */
  const bbSize = r => { const v = num(r.unit === 'bb' ? r.bbChips : r.bb); return v > 1 ? v : 0; };

  /* view — в чём показывать суммы: 'bb' | 'chips'; считаем всегда в том, что на скриншоте */
  function run(r, view) {
    const P = r.players || [], n = P.length, unit = r.unit === 'bb' ? 'bb' : 'chips', issues = [];
    const size = bbSize(r), shown_ = size && view ? view : unit;
    const F = v => fmt(shown_ === unit ? v : unit === 'bb' ? v * size : v / size, shown_), at = pos => P.findIndex(p => p.pos === pos);
    if (n < 2) return { frames: [], issues: ['Не удалось прочитать игроков'], fatal: true };
    const seen = new Set();
    for (const p of P) { if (!p.pos || seen.has(p.pos)) issues.push('Позиция «' + (p.pos || '?') + '» повторяется или не прочитана'); seen.add(p.pos); }
    const all = [...(r.board || []), ...P.flatMap(p => p.cards || [])];
    all.forEach((c, i) => { if (!okCard(c)) issues.push('Не читается карта «' + c + '»'); else if (all.indexOf(c) !== i) issues.push('Карта ' + c + ' встречается дважды'); });

    /* деньги: сколько каждый вложил всего */
    const put = Array(n).fill(0), bet = Array(n).fill(0), folded = Array(n).fill(false), allin = Array(n).fill(false), back = Array(n).fill(0);
    const steps = [];                 // { st, k: 'post|deal|act|back|end', p, text, … } + снимок вложений
    let pot = 0, cnt = 0;
    const live = () => P.map((_, i) => i).filter(i => !folded[i]);
    const snap = o => steps.push({ ...o, put: [...put], bet: [...bet], folded: [...folded], allin: [...allin], pot });
    const ante = num(r.ante) / n;
    for (let i = 0; i < n; i++) put[i] += ante;
    pot = num(r.ante);
    const sb = at('SB') >= 0 ? at('SB') : (n === 2 ? at('BTN') : -1), bb = at('BB');
    if (sb >= 0) { bet[sb] = num(r.sb); put[sb] += bet[sb]; }
    if (bb >= 0) { bet[bb] = num(r.bb); put[bb] += bet[bb]; } else issues.push('Не найден большой блайнд');
    const tol = () => (unit === 'bb' ? 0.06 + cnt * 0.05 : 2);
    const total = () => pot + bet.reduce((a, b) => a + b, 0);
    const chk = (shown, name) => { if (shown != null && num(shown) > 0 && Math.abs(num(shown) - total()) > tol()) issues.push(name + ': на скриншоте банк ' + F(num(shown)) + ', по ставкам выходит ' + F(total())); };
    chk(r.streets?.[0]?.pot, 'Префлоп');
    snap({ st: 0, k: 'post', board: 0, text: 'Блайнды и анте' });

    let last = 0;
    for (let s = 0; s < 4; s++) {
      const S = r.streets?.[s] || { acts: [] }, acts = S.acts || [];
      if (s) {
        if (!acts.length) continue;
        chk(S.pot, ST[s]);
        if (unit === 'bb' && num(S.pot) && Math.abs(num(S.pot) - pot) <= tol()) pot = num(S.pot);   // ставки в BB округлены — банк точнее с экрана
        last = s;
        snap({ st: s, k: 'deal', board: NB[s], text: ST[s] });
      }
      /* чей ход: по кругу среди тех, кто ещё не сбросил и не в олл-ине */
      const nextOf = i => { for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (!folded[j] && !allin[j]) return j; } return -1; };
      let from = s === 0 ? bb : n === 2 ? sb : (sb >= 0 ? (sb + n - 1) % n : at('BTN')), orderBad = false;
      for (const x of acts) {
        const p = at(x.pos);
        if (p < 0) { issues.push(ST[s] + ': ход игрока «' + x.pos + '», которого нет за столом'); continue; }
        if (folded[p]) issues.push(ST[s] + ': ' + x.pos + ' ходит после фолда');
        const e = from >= 0 ? nextOf(from) : p;
        if (e !== p && !orderBad) { orderBad = true; issues.push(ST[s] + ': нарушен порядок ходов — ждали ' + (P[e]?.pos || '?') + ', а ходит ' + x.pos); }
        from = p;
        const top = Math.max(...bet), was = bet[p]; let v = num(x.v);
        let text = ACT[x.a] || x.a;
        if (x.a === 'fold') folded[p] = true;
        else if (x.a === 'check') { if (top - was > tol()) issues.push(ST[s] + ': ' + x.pos + ' — чек, хотя перед ним ставка'); }
        else {
          cnt++;
          if (x.a === 'call') {
            const need = top - was; if (!v) v = need;
            if (!x.ai && Math.abs(v - need) > tol()) issues.push(ST[s] + ': ' + x.pos + ' — колл ' + F(v) + ', а доплатить нужно ' + F(need));
            bet[p] = Math.abs(v - need) <= tol() ? top : was + v;
          } else {
            if (!v) issues.push(ST[s] + ': у ' + x.pos + ' не прочитан размер ставки');
            else if (v <= top) issues.push(ST[s] + ': ' + x.pos + ' — ' + text.toLowerCase() + ' ' + F(v) + ' не больше предыдущей ставки');
            bet[p] = Math.max(v, was);
          }
          put[p] += bet[p] - was;
          text += ' ' + F(v);
        }
        if (x.ai) { allin[p] = true; text += ', олл-ин'; }
        snap({ st: s, k: 'act', p, a: x.a, ai: !!x.ai, board: NB[s], text });
      }
      /* конец улицы: лишнее — назад, остальное — в банк */
      const srt = [...bet].sort((a, b) => b - a), over = srt[0] - srt[1];
      if (over > 1e-9 && acts.length) {
        const p = bet.indexOf(srt[0]);
        bet[p] -= over; put[p] -= over; back[p] += over;
        if (over > tol()) snap({ st: s, k: 'back', p, board: NB[s], text: 'Возврат ' + F(over) });
      }
      const undone = live().filter(i => !allin[i]);
      if (acts.length && live().length > 1 && undone.length > 1 && undone.some(i => Math.abs(bet[i] - Math.max(...bet)) > tol()))
        issues.push(ST[s] + ': не все ответили на ставку — похоже, пропущен ход');
      pot += bet.reduce((a, b) => a + b, 0); bet.fill(0);
      if (live().length < 2) break;
    }

    /* доезд борда: до вскрытия дошли двое и больше */
    const left = live(), shown = (r.board || []).length, show = left.length > 1;
    if (show) for (let s = last + 1; s < 4; s++) if (shown >= NB[s]) { last = s; snap({ st: s, k: 'deal', board: NB[s], text: ST[s], open: true }); }
    if (show && last < 3) issues.push('Раздача дошла до вскрытия, но на борде меньше пяти карт');
    if (NB[last] > shown) issues.push('На борде не хватает карт');
    const win = (r.win || []).map(w => ({ p: at(w.pos), v: num(w.v) })).filter(w => w.p >= 0);
    const ws = win.reduce((a, w) => a + w.v, 0);
    if (!win.length) issues.push('Не прочитан победитель');
    else if (Math.abs(ws - pot) > tol()) issues.push('Выигрыш ' + F(ws) + ' не равен банку ' + F(pot));
    for (const w of win) if (folded[w.p]) issues.push('Победитель ' + P[w.p].pos + ' сбросил карты');
    const dead = NB[last];             // карты после этой — их не раздавали, рум показал «что было бы»
    snap({ st: last, k: 'end', board: dead, win, open: show,
      text: win.map(w => (P[w.p].name || P[w.p].pos) + ' забирает ' + F(w.v)).join(', ') || 'Конец раздачи' });

    /* стеки: на скриншоте — после ставок; начало = показано + вложено */
    const start = P.map((p, i) => num(p.stack) + put[i]);
    P.forEach((p, i) => {
      if (p.stack == null) issues.push('Не прочитан стек: ' + p.pos);
      else if (allin[i] && Math.abs(num(p.stack) - back[i]) > tol()) issues.push(p.pos + ' в олл-ине, но стек не сходится: осталось ' + F(num(p.stack)) + ', а должно быть ' + F(back[i]));
    });
    const frames = steps.map(x => ({ ...x, stack: start.map((v, i) => Math.max(0, v - x.put[i] + (x.k === 'end' ? (x.win.find(w => w.p === i)?.v || 0) : 0))),
      total: x.pot + x.bet.reduce((a, b) => a + b, 0) }));
    return { frames, issues: [...new Set(issues)], start, dead, unit, size, view: shown_, F };
  }
  root.Replay = { run, fmt, parseCards, okCard, ST, ACT, NB };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Replay;
})(typeof window !== 'undefined' ? window : globalThis);
