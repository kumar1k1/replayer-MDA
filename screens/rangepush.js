/* Продолжение rangeui.js: надбавка за баунти, шансы героя, нужная доля блефов, колл и пуш олл-ина. */

/* ---------- баунти ---------- */
const rgNum = v => { const x = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return x > 0 && isFinite(x) ? x : 0; };
const rgB = () => (H(RP.id).bounty || {})[RP.rg.who] || {};
/* баунти — только в раздачах, где вся игра была префлоп (владелец 21.12.2026) */
const rgPre = () => !RP.x.frames.some(f => f.k === 'act' && f.st > 0);
const RG_STAGE = [['early', 'Ранняя (вышло до 25%)', .9], ['mid', 'Средняя, до пузыря', .5], ['bub', 'Пузырь', .17], ['itm', 'В призах', .08], ['ft', 'Финальный стол', 0], ['hu', 'Один на один', 0]];
/* границы стадий — как в lib/stage.js; призовых мест считаем 15% поля */
const rgStage = (R, N) => !R || !N ? '' : R <= 2 ? 'hu' : R <= 9 ? 'ft' : R <= N * .15 ? 'itm' : R <= N * .195 ? 'bub' : R > N * .75 ? 'early' : 'mid';
/* надбавка за выбивание игрока i, в единицах скриншота; why — если её нет */
function rgBounty(i) {
  const b = rgB(), r = RP.r, h = rgHero(), pos = r.players[i].pos, unit = r.unit === 'bb' ? 1 : +r.bb || 0; if (!b.on || !rgPre()) return { v: 0 };
  if (RP.x.start[h] + .05 * unit < RP.x.start[i]) return { v: 0, why: `${pos} перекрывает вас, его баунти не забрать` };
  if (rgNum(b.m)) return { v: rgNum(b.m) * unit };
  const S = rgNum(b.S), start = rgNum(b.st) || 1, k = rgNum(b.k) || .25, size = r.unit === 'bb' ? RP.x.size || rgNum(b.bb) : 1;
  if (!S) return { v: 0, why: 'впишите стартовый стек' };
  if (!size) return { v: 0, why: 'впишите размер большого блайнда' };
  const N = rgNum(b.N), R = rgNum(b.left), foe = rgNum(b.b?.[pos]) || start;
  return { v: Range.bounty({ k, S, m: foe / start, r: N && R ? Math.min(1, R / N) : 1, hu: R === 2, own: (rgNum(b.own) || start) / start }) / size };
}
function rgDrawB() {
  const b = rgB(), own = rgOwn(), F = RP.x.F, pos = rgPos(); $('#rgB').hidden = !rgPre(); $('#bOn').checked = !!b.on; $('#bOn').disabled = !own; $('#bBody').hidden = !b.on; if (!b.on) return;
  const k = rgNum(b.k) || .25, std = [.25, 1 / 3, .5].find(q => Math.abs(q - k) < .002), free = b.kOwn || !std;
  const put = (id, v) => { const e = $(id); if (document.activeElement !== e) e.value = v ?? ''; e.disabled = !own; };
  put('#bK', free ? 'own' : std === .25 ? '1/4' : std === .5 ? '1/2' : '1/3'); $('#bKw').hidden = !free; put('#bKp', Math.round(k * 1000) / 10);
  put('#bS', b.S); put('#bBB', b.bb); $('#bBBw').hidden = RP.r.unit !== 'bb' || !!RP.x.size; put('#bSt', b.st); put('#bN', b.N); put('#bLeft', b.left); put('#bM', b.m);
  $('#bFoeL').textContent = 'Баунти ' + pos; put('#bFoe', b.b?.[pos]); $('#bOwnW').hidden = rgNum(b.left) !== 2; put('#bOwn', b.own); put('#bStage', rgStage(rgNum(b.left), rgNum(b.N)));
  $('#bSum').innerHTML = RP.rg.foes.filter(Boolean).map(p => { const q = rgBounty(rgIdx(p)); return q.why ? esc(q.why[0].toUpperCase() + q.why.slice(1)) : `Надбавка за ${esc(p)}: <b class="plus">+${F(q.v)}</b>`; }).filter((t, i, a) => a.indexOf(t) === i).join('<br>');
}
/* бай-ин, стек и число игроков переносятся в следующую раздачу того же турнира; баунти игроков и остаток — свои у каждой */
function rgBSave(o) {
  const h = H(RP.id), b = (h.bounty ||= {})[me.id] = { ...(h.bounty[me.id] || {}), ...o };
  localStorage.setItem('rgBounty', JSON.stringify({ k: b.k, kOwn: b.kOwn, S: b.S, st: b.st, N: b.N })); rgStore();
}
$('#bOn').onchange = e => { let d = {}; try { d = JSON.parse(localStorage.getItem('rgBounty')) || {}; } catch {} rgBSave(e.target.checked ? { ...d, ...(H(RP.id).bounty?.[me.id] || {}), on: true } : { on: false }); };
$('#bK').onchange = e => { const v = e.target.value; rgBSave(v === 'own' ? { kOwn: true } : { kOwn: false, k: v === '1/4' ? .25 : v === '1/2' ? .5 : 1 / 3 }); };
$('#bKp').onchange = e => rgBSave({ k: Math.min(1, (rgNum(e.target.value) || 25) / 100) });
for (const [id, key] of [['#bS', 'S'], ['#bBB', 'bb'], ['#bSt', 'st'], ['#bN', 'N'], ['#bLeft', 'left'], ['#bM', 'm'], ['#bOwn', 'own']]) $(id).onchange = e => { const v = rgNum(e.target.value) || ''; rgBSave({ [key]: v }); };
$('#bFoe').onchange = e => rgBSave({ b: { ...(rgB().b || {}), [rgPos()]: rgNum(e.target.value) || '' } });
$('#bStage').innerHTML = '<option value="">не указана</option>' + RG_STAGE.map(s => `<option value="${s[0]}">${s[1]}</option>`).join('');
$('#bStage').onchange = e => {
  const s = RG_STAGE.find(q => q[0] === e.target.value), N = rgNum(rgB().N); if (!s) return rgBSave({ left: '' });
  if (!N) { toast('Сначала впишите, сколько всего игроков'); e.target.blur(); return rgDrawB(); }
  rgBSave({ left: s[0] === 'hu' ? 2 : s[0] === 'ft' ? 9 : Math.max(10, Math.round(N * s[2])) });
};
$('#rgB').addEventListener('keydown', e => { if (e.target.matches('input')) { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); } });

/* ---------- шансы и колл ---------- */
/* расчёты запоминаем по рукам, весам и борду; пока крутят колёсико — считаем только последнее */
function rgAsk(jobs, done) {
  const key = jobs.map(j => j.key).join('#'), ready = () => jobs.map(j => rgCache[j.key]); rgWait = key;
  if (jobs.every(j => rgCache[j.key] !== undefined)) return done(ready());
  setTimeout(() => {
    if (rgWait !== key || !RP.rg) return;
    if (Object.keys(rgCache).length > 400) rgCache = {};
    for (const j of jobs) if (rgCache[j.key] === undefined) rgCache[j.key] = j.run();
    done(ready());
  }, 90);
}
const rgJob = (hc, parts, board) => ({ key: board + '|' + hc + '|' + parts.map(({ list, w }) => list.map(c => c[0] * 52 + c[1] + '*' + w(c)).join()).join('/'), run: () => Range.equity(hc, parts, board, 150000) });
const rgSign = v => `<b class="${v < 0 ? 'minus' : 'plus'}">${v < 0 ? '−' : '+'}${RP.x.F(Math.abs(v))}</b>`;
function rgDrawEq(A, f) {
  const el = $('#rgEq'), box = $('#rgPush'), hc = rgHC(), h = rgHero(), F = RP.x.F, st = f.st, marked = A.filter(x => x && x.cur.t), say = t => { rgWait = ''; rgSet(el, t); box.hidden = true; };
  if (!hc) return say('Карты героя не прочитаны, шансы посчитать нельзя.');
  if (!marked.length) return say(rgOwn() ? 'Отметьте руки соперника: мышкой по сетке, ползунком или записью. Колёсико мыши над рукой меняет её вес.' : 'Для этого соперника диапазон не отмечен.');
  let use = marked.filter(x => !f.folded[rgIdx(x.pos)]); if (!use.length) use = [marked.find(x => x.pos === rgPos()) || marked[0]];
  /* отбор по строкам сильно меняет шансы — говорим о нём прямо и даём снять */
  const nm = Object.fromEntries([...Range.MADE, ...Range.DRAW]), cutBy = use.map(x => {
    const q = Object.entries(x.cur.f || {}).filter(([s, k]) => +s <= st && k?.length); if (!q.length) return '';
    return `<span class="cut"><span>${esc(x.pos)}: считаю только ${q.map(([s, k]) => k.map(c => '«' + nm[c] + '»').join(', ') + ' (' + Replay.ST[s].toLowerCase() + ')').join(', затем ')} — комбинаций ${rgCnt(x.sum(x.left))} из ${rgCnt(x.sum(x.base))}</span>${rgOwn() ? `<button data-unf="${esc(x.pos)}">Вернуть все руки</button>` : ''}</span>`;
  }).join('');
  const none = use.filter(x => !x.left.length); if (none.length) return say('После отбора рук не осталось: ' + none.map(x => esc(x.pos)).join(', ') + '.' + cutBy);
  const board = use[0].board, ids = use.map(x => rgIdx(x.pos)), part = (x, list = x.left) => ({ list, w: x.wf }), notes = [];
  const out = RP.rg.foes.filter(p => p && !use.some(x => x.pos === p));
  for (const p of out) notes.push(f.folded[rgIdx(p)] ? `${esc(p)} уже сбросил, считаю без него.` : `${esc(p)}: диапазон не отмечен, считаю без него.`);
  const more = f.folded.filter((q, i) => !q && i !== h && !ids.includes(i)).length; if (more > out.length && st) notes.push(`В банке есть ещё игроки (${more}), их руки не учтены.`);
  const fc = rgFace(RP.i), bet = fc && ids.includes(fc.by) ? use[ids.indexOf(fc.by)] : null, jobs = [rgJob(hc, use.map(x => part(x)), board)];
  /* шансы отдельно против готовых и неготовых рук того, кто ставил */
  let blf = null;
  if (bet && st) {
    const M = bet.left.filter(c => Range.ready(bet.hit(c))), U = bet.left.filter(c => !Range.ready(bet.hit(c))); blf = { share: bet.sum(U) / bet.sum(bet.left), m: -1, u: -1 };
    if (M.length) { blf.m = jobs.length; jobs.push(rgJob(hc, use.map(x => part(x, x === bet ? M : x.left)), board)); }
    if (U.length) { blf.u = jobs.length; jobs.push(rgJob(hc, use.map(x => part(x, x === bet ? U : x.left)), board)); }
  }
  /* пуш префлоп: ход героя, и каждый отмеченный соперник ещё может сбросить */
  const nx = RP.x.frames[RP.i + 1], push = st === 0 && nx?.k === 'act' && nx.p === h && f.stack[h] > .05 && ids.every(i => !f.folded[i] && f.stack[i] > .05), at = jobs.length;
  if (push && use.length === 2) use.forEach(x => jobs.push(rgJob(hc, [part(x)], board)));
  if (!el._h) rgSet(el, 'Считаю…');
  rgAsk(jobs, R => {
    const a = R[0]; if (!a) return say('Эти руки невозможны вместе: карты уже у вас, на борде или у второго соперника.');
    let t = `Ваши шансы: <b class="big">${rgPc(a.eq)}</b><span class="sub">против ${use.map(x => esc(x.pos) + ' (комбинаций: ' + rgCnt(x.sum(x.left)) + ')').join(' и ')}${a.tie > .005 ? ', ничья ' + rgPc(a.tie) : ''}</span>`;
    if (fc) {
      const bn = fc.ai && bet ? ids.reduce((s, i) => s + (f.stack[i] < .05 || i === fc.by ? rgBounty(i).v : 0), 0) : 0, need = fc.call / (fc.pot + fc.call + bn), top = Math.max(...f.bet);
      const pend = ids.some(i => i !== fc.by && f.stack[i] > .05 && f.bet[i] < Math.min(top, f.bet[i] + f.stack[i]) - .05), free = !fc.ai && st < 3;
      t += `<span class="sub">Колл ${F(fc.call)} в банк ${F(fc.pot)}${bn > 0 ? ' и баунти ' + F(bn) : ''}: нужно <b>${rgPc(need)}</b>${!bet ? '' : free ? '. Дальше ещё могут быть ставки, это ориентир' : pend ? '. Второй соперник ещё не ответил, это ориентир' : a.eq < need ? ' — не хватает' : ' — хватает'}</span>`;
      if (bet && fc.ai && !pend) t += `<span class="sub">Колл олл-ина: ${rgSign(a.eq * (fc.pot + fc.call + bn) - fc.call)} к фолду</span>`;
      if (blf) {
        const ev = R[blf.m]?.eq, eb = R[blf.u]?.eq, nm = esc(bet.pos);
        t += '<span class="sub">' + (ev === undefined ? `У ${nm} только неготовые руки.` : ev >= need ? `Колл окупается и без блефов: против готовых рук ${nm} у вас ${rgPc(ev)}.`
          : eb === undefined ? `Неготовых рук у ${nm} нет, а против готовых у вас ${rgPc(ev)}.` : eb <= need ? `Даже против одних неготовых рук у вас ${rgPc(eb)}, этого мало.`
          : `Чтобы колл окупался, блефов (неготовых рук) у ${nm} нужно от <b>${rgPc((need - ev) / (eb - ev))}</b>, сейчас ${rgPc(blf.share)}.`) + '</span>';
      }
    }
    rgSet(el, t + cutBy + notes.map(n => `<span class="sub">${n}</span>`).join(''));
    if (push) rgDrawPush(use, ids, f, use.length === 2 ? [R[at], R[at + 1], a] : [a], more); else box.hidden = true;
  });
}

$('#rgEq').onclick = e => { const p = e.target.closest('[data-unf]')?.dataset.unf; if (p) rgSave({ f: {} }, p); };

/* ---------- пуш префлоп ---------- */
function rgDrawPush(use, ids, f, E, more) {
  const h = rgHero(), F = RP.x.F, own = rgOwn(), box = $('#rgPush'), hand = x => x.cur.fold !== undefined && x.cur.fold !== '';
  const came = i => RP.x.frames.slice(0, RP.i + 1).some(q => q.st === 0 && q.k === 'act' && q.p === i && (q.a === 'raise' || q.a === 'call'));
  const fold = use.map(x => hand(x) ? Math.min(100, Math.max(0, +x.cur.fold || 0)) / 100 : 1 - x.sum(x.left) / 1225), bn = ids.map(i => rgBounty(i).v);
  const ask = use.some((x, k) => came(ids[k]) && !hand(x)), ev = Range.pushEV({ pot: f.pot, bets: f.bet, stacks: f.stack, h, ids, fold, E, bn });
  box.hidden = false;
  rgSet(box, `<div class="rhs"><span>Если вы ставите олл-ин ${F(f.bet[h] + f.stack[h])}, а в сетке — руки, которыми соперник коллирует</span></div><div>${ask ? 'Впишите, как часто соперник сбросит, — посчитаю прибыль пуша' : 'Пуш: ' + rgSign(ev) + ' к фолду'}</div>`
    + use.map((x, k) => `<label class="pf">${esc(x.pos)} сбросит, %<input data-pos="${esc(x.pos)}" inputmode="decimal" value="${came(ids[k]) && !hand(x) ? '' : rgCnt(fold[k] * 100)}" ${own ? '' : 'disabled'}><span>${hand(x) ? 'вписано вручную' : came(ids[k]) ? 'он уже вошёл в банк' : 'посчитано по сетке'}</span></label>`).join('')
    + (bn.some(v => v > 0) ? `<span class="sub">С баунти: ${use.map((x, k) => esc(x.pos) + ' +' + F(bn[k])).join(', ')}</span>` : '') + (more ? `<span class="sub">Остальные (${more}) в расчёте сбрасывают.</span>` : ''));
}
$('#rgPush').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
$('#rgPush').onchange = e => { const x = parseFloat(e.target.value.trim().replace(',', '.')); $('#rgPush')._h = ''; rgSave({ fold: x >= 0 ? Math.min(100, x) : undefined }, e.target.dataset.pos); };
