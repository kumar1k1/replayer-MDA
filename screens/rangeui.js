/* Диапазон соперника рядом со столом: сетка рук, во что попал на борде, шансы героя. Расчёт — range.js.
   RP.rg = { pos — чей диапазон, who — чей разбор смотрим (мой или друга) }; хранится в раздаче: h.ranges[автор][позиция] = { t: запись, f: { улица: [что оставить] } } */
let rgTimer = null, rgDrag = null, rgEqKey = '', rgCache = {}, rgSlide = false;
const rgMine = () => (H(RP.id).ranges ||= {})[me.id] ||= {};
const rgCur = () => (H(RP.id).ranges?.[RP.rg.who] || {})[RP.rg.pos] || { t: '', f: {} };
const rgOwn = () => RP.rg.who === me.id;
function rgSave(change) {
  const r = rgMine(), was = r[RP.rg.pos] || { t: '', f: {} }, now = { t: was.t, f: { ...was.f }, ...change };
  if (now.t) r[RP.rg.pos] = now; else delete r[RP.rg.pos];
  const id = RP.id, copy = JSON.parse(JSON.stringify(r)); clearTimeout(rgTimer);
  const go = async () => { rgTimer = null; rgSave.now = null; await api.setRanges(id, copy); };
  rgSave.now = go; rgTimer = setTimeout(go, 700); rgDraw();
}
function rgToggle(on) {
  if (!on) { rgClose(); if (RP.id) { setFull(tight(cardOf(RP.id))); } return; }
  const P = RP.r.players, hero = P.findIndex(p => p.hero), f = RP.x.frames, last = f.at(-1);
  /* сначала тот, кто дошёл с героем дальше всех */
  const foes = P.map((p, i) => ({ p, i, n: f.filter(q => !q.folded[i]).length })).filter(x => x.i !== hero).sort((a, b) => b.n - a.n);
  $('#rgWho').innerHTML = foes.map(x => `<option value="${esc(x.p.pos)}">${esc(x.p.pos)} · ${esc(x.p.name || '')}${last.folded[x.i] ? '' : ' · до конца'}</option>`).join('');
  RP.rg = { pos: foes[0].p.pos, who: me.id }; rgEqKey = '';
  const rs = H(RP.id).ranges || {}, a = [me.id, ...Object.keys(rs).filter(k => k !== me.id)].find(k => rs[k] && Object.keys(rs[k]).length);
  if (a) { RP.rg.who = a; if (!rs[a][RP.rg.pos]) RP.rg.pos = Object.keys(rs[a])[0]; }
  $('#rgWho').value = RP.rg.pos; $('#rg').hidden = false; $('#rgBtn').classList.add('on'); setFull(true); rgDraw();
}
function rgClose() { rgSave.now?.(); clearTimeout(rgTimer); RP.rg = null; $('#rg').hidden = true; $('#rgBtn').classList.remove('on'); }
$('#rgBtn').onclick = () => rgToggle(!RP.rg);
$('#rgX').onclick = () => rgToggle(false);
$('#rgWho').onchange = e => { RP.rg.pos = e.target.value; rgDraw(); };

/* ---------- сетка ---------- */
$('#rgGrid').innerHTML = Range.grid.map(h => `<i data-h="${h}" class="${h.length === 2 ? 'p' : ''}">${h}</i>`).join('');
const rgParse = () => Range.parse(rgCur().t);
function rgPaint(h) { const p = rgParse(); if (p.set.has(h) === rgDrag) return; if (rgDrag) p.set.add(h); else p.set.delete(h); p.solo = p.solo.filter(c => Range.cellOf(c) !== h); rgSave({ t: Range.format(p.set, p.solo) }); }
$('#rgGrid').onpointerdown = e => { const h = e.target.dataset.h; if (!h || !rgOwn()) return; rgDrag = !rgParse().set.has(h); rgPaint(h); };
$('#rgGrid').onpointerover = e => { const h = e.target.dataset.h; if (h && rgDrag !== null && e.buttons & 1) rgPaint(h); };
window.addEventListener('pointerup', () => { rgDrag = null; });
$('#rgPct').onchange = () => { rgSlide = false; };
$('#rgPct').oninput = e => { rgSlide = true; rgSave({ t: Range.format(Range.top(+e.target.value)) }); };
$('#rgClear').onclick = () => rgSave({ t: '', f: {} });
$('#rgText').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); };
$('#rgText').oninput = e => e.target.parentNode.classList.toggle('bad', !!Range.parse(e.target.value).bad.length);
$('#rgText').onchange = e => { const p = Range.parse(e.target.value); e.target.parentNode.classList.remove('bad'); rgSave({ t: Range.format(p.set, p.solo) }); if (p.bad.length) toast('Не понял: ' + p.bad.join(', ')); };

/* ---------- всё сразу: сетка, шансы, попадания ---------- */
function rgDraw() {
  const cur = rgCur(), own = rgOwn(), P = RP.r.players, f = RP.x.frames[RP.i], st = f.st, hero = P.findIndex(p => p.hero), foe = P.findIndex(p => p.pos === RP.rg.pos);
  const board = RP.r.board.slice(0, f.board).map(Range.card), hc = P[hero]?.cards?.length === 2 ? P[hero].cards.map(Range.card) : null;
  const rs = H(RP.id).ranges || {}, au = Object.keys(rs).filter(k => k !== me.id && Object.keys(rs[k]).length);
  $('#rgAuthors').innerHTML = au.length ? [me.id, ...au].map(k => `<button data-a="${esc(k)}" class="${k === RP.rg.who ? 'on' : ''}" style="--c:${colorOf(k)}">${k === me.id ? 'Мой' : esc(nameOf(k))}</button>`).join('') : '';
  const p = rgParse(), dead = [...board, ...(hc || [])], base = Range.combos(p, dead), hits = new Map();
  const hit = (c, n) => { const k = c[0] * 52 + c[1] + ':' + n; return hits.get(k) || hits.set(k, Range.hit(c, board.slice(0, n))).get(k); };
  /* руки, прошедшие отбор на прошлых улицах, и на этой */
  const keep = (list, s) => { const w = cur.f?.[s], n = Replay.NB[s]; return w?.length && board.length >= n ? list.filter(c => w.some(k => Range.has(hit(c, n), k))) : list; };
  let here = base; for (let s = 1; s < st; s++) here = keep(here, s); const left = st ? keep(here, st) : here;
  const cnt = {}, tot = {}; for (const c of base) { const k = Range.cellOf(c); tot[k] = (tot[k] || 0) + 1; } for (const c of left) { const k = Range.cellOf(c); cnt[k] = (cnt[k] || 0) + 1; }
  $('#rgGrid').classList.toggle('ro', !own);
  for (const el of $('#rgGrid').children) { const h = el.dataset.h, on = p.set.has(h) || p.solo.some(c => Range.cellOf(c) === h); el.classList.toggle('on', on); el.classList.toggle('off', on && !cnt[h]); el.style.setProperty('--k', on && tot[h] ? Math.round((cnt[h] || 0) / tot[h] * 100) + '%' : '0%'); el.title = on ? h + ': осталось ' + (cnt[h] || 0) + ' из ' + Range.COMBOS[h].length : h; }
  const pre = Range.combos(p).length, pct = pre / 13.26;
  $('#rgN').textContent = pre ? pct.toFixed(1).replace('.', ',') + '% рук' : 'пусто'; if (!rgSlide) $('#rgPct').value = Math.round(pct);
  for (const q of ['#rgPct', '#rgClear', '#rgText']) $(q).disabled = !own;
  if (document.activeElement !== $('#rgText')) $('#rgText').value = cur.t;
  rgEquity(left, board, hc, f, hero, foe);
  /* попадания */
  if (!st || !here.length) { $('#rgHits').innerHTML = pre && !st ? '<div class="rhs"><span>Попадания появятся с флопа</span></div>' : ''; return; }
  const on = cur.f?.[st] || [], row = ([k, t], dr) => { const n = here.filter(c => Range.has(hit(c, board.length), k)).length; if (!n && !on.includes(k)) return '';
    const v = n / here.length * 100; return `<div class="rh ${dr ? 'dr' : ''} ${on.includes(k) ? 'on' : ''}" data-k="${k}"><span>${t}</span><u><i style="width:${v.toFixed(1)}%"></i></u><b>${v.toFixed(1).replace('.', ',')}%</b><em>${n}</em></div>`; };
  const dr = board.length < 5 ? Range.DRAW.map(x => row(x, true)).join('') : '';
  $('#rgHits').innerHTML = `<div class="rhs"><span>${on.length ? 'Оставлено ' + left.length + ' из ' + here.length : 'Нажмите на строки, с которыми соперник играет дальше'}</span>${on.length && own ? '<button class="btn-ghost" data-all>Все руки</button>' : ''}</div>`
    + Range.MADE.map(x => row(x)).join('') + (dr ? '<div class="rhs"><span>Дро (могут быть и вместе с парой)</span></div>' + dr : '');
}
$('#rgAuthors').onclick = e => { const b = e.target.closest('button'); if (b) { RP.rg.who = b.dataset.a; const r = H(RP.id).ranges?.[b.dataset.a]; if (b.dataset.a !== me.id && r && !r[RP.rg.pos]) $('#rgWho').value = RP.rg.pos = Object.keys(r)[0]; rgDraw(); } };
$('#rgHits').onclick = e => {
  if (!rgOwn()) return; const st = RP.x.frames[RP.i].st, f = { ...(rgCur().f || {}) }, k = e.target.closest('.rh')?.dataset.k;
  if (e.target.closest('[data-all]')) delete f[st]; else if (k) { const s = new Set(f[st] || []); s.has(k) ? s.delete(k) : s.add(k); if (s.size) f[st] = [...s]; else delete f[st]; } else return;
  rgSave({ f });
};
/* сколько герою доплатить и сколько он при этом разыгрывает с этим соперником */
function rgOdds(f, hero, foe) {
  const top = Math.max(...f.bet), call = Math.min(top - f.bet[hero], f.stack[hero]); if (call < .01 || f.folded[hero] || f.folded[foe] || f.k === 'end' || f.k === 'post') return null;
  const mine = f.bet[hero] + call, pot = f.pot + f.bet.reduce((a, b, i) => a + (i === hero ? b : Math.min(b, mine)), 0); return { call, pot, need: call / (pot + call) };
}
function rgEquity(list, board, hc, f, hero, foe) {
  const el = $('#rgEq'); if (!hc) { el.textContent = 'Карты героя не прочитаны, шансы посчитать нельзя.'; return; }
  if (!list.length) { el.innerHTML = rgCur().t ? 'После отбора рук не осталось.' : rgOwn() ? 'Отметьте руки соперника: мышкой по сетке, ползунком или записью.' : 'Для этого соперника диапазон не отмечен.'; return; }
  const key = board + '|' + hc + '|' + list.map(c => c[0] * 52 + c[1]).join(), a = rgCache[key];
  const more_ = o => f.st < 3 && f.stack[hero] - o.call > .05 && f.stack[foe] > .05;
  const show = a => {
    const nx = RP.x.frames[RP.i + 1], bt = RP.x.frames.slice(0, RP.i + 1).filter(q => q.st === f.st && q.k === 'act' && (q.a === 'bet' || q.a === 'raise')).at(-1), o = bt?.p === foe && nx?.k === 'act' && nx.p === hero ? rgOdds(f, hero, foe) : null, x = v => (v * 100).toFixed(1).replace('.', ',') + '%', more = f.folded.filter((q, i) => !q && i !== hero && i !== foe).length;
    el.innerHTML = a ? `Ваши шансы: <b class="big ${o && !more_(o) && a.eq < o.need ? 'minus' : ''}">${x(a.eq)}</b> <span class="sub">против ${esc(RP.rg.pos)}, комбинаций: ${list.length}${a.tie > .005 ? ', ничья ' + x(a.tie) : ''}</span>`
      + (o ? `<span class="sub">Для колла ${RP.x.F(o.call)} в банк ${RP.x.F(o.pot)} нужно <b>${x(o.need)}</b>${more_(o) ? '. Дальше ещё могут быть ставки, это ориентир' : a.eq < o.need ? ' — не хватает' : ' — хватает'}</span>` : '')
      + (more ? `<span class="sub">В банке есть ещё игроки (${more}), их руки не учтены.</span>` : '') : 'Эти руки невозможны: карты уже у вас или на борде.';
  };
  if (a !== undefined) { rgEqKey = key; return show(a); }
  if (rgEqKey === key) return; rgEqKey = key; if (!el.innerHTML) el.textContent = 'Считаю…';
  setTimeout(() => { if (rgEqKey !== key || !RP.rg) return; const v = Range.equity(hc, list, board, 150000); if (Object.keys(rgCache).length > 200) rgCache = {}; rgCache[key] = v; rgDraw(); }, rgDrag === null ? 0 : 120);
}
