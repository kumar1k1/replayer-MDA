/* Диапазоны соперников рядом со столом: сетка рук с весами, готовые и неготовые руки, шансы героя против одного или двух, пот-оддсы.
   Расчёт — range.js, олл-ин и баунти — rangepush.js. RP.rg = { foes: [позиция, вторая, третья — или null], k: чей диапазон правим (0..2), who: чей разбор смотрим, hl: null|'made'|'air' }.
   В раздаче: h.ranges[автор][позиция] = { t: руки, w: { рука: вес 1..99 }, f: { улица: [что оставить] }, fold: % }; h.bounty[автор] = { on, k, S, bb, st, b: { позиция: баунти }, own, N, left, m } */
let rgTimer = null, rgDrag = null, rgCache = {}, rgSlide = false, rgWheel = 0, rgWait = '';
const rgOf = pos => (H(RP.id).ranges?.[RP.rg.who] || {})[pos] || { t: '', f: {} };
const rgPos = () => RP.rg.foes[RP.rg.k];
const rgCur = () => rgOf(rgPos());
const rgOwn = () => RP.rg.who === me.id;
const rgIdx = pos => RP.r.players.findIndex(p => p.pos === pos);
const rgHero = () => RP.r.players.findIndex(p => p.hero);
const rgPc = v => (v * 100).toFixed(1).replace('.', ',') + '%';
const rgCnt = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
/* лента обновилась, а правка ещё не записана — оставляем правку */
function rgKeep(h) { const o = rgStore.pend; if (!o || o.id !== h.id) return; (h.ranges ||= {})[me.id] = JSON.parse(JSON.stringify(o.r)); if (o.b) (h.bounty ||= {})[me.id] = JSON.parse(JSON.stringify(o.b)); }
function rgStore() {
  const h = H(RP.id), id = RP.id, r = JSON.parse(JSON.stringify(h.ranges?.[me.id] || {})), b = JSON.parse(JSON.stringify(h.bounty?.[me.id] || null)); clearTimeout(rgTimer);
  const o = rgStore.pend = { id, r, b }, save = async () => { rgTimer = null; rgStore.now = null; await api.setRanges(id, r, b); if (rgStore.pend === o) rgStore.pend = null; };
  rgStore.now = save; rgTimer = setTimeout(save, 700); rgDraw();
}
function rgSave(change, pos = rgPos()) {
  const r = (H(RP.id).ranges ||= {})[me.id] ||= {}, was = r[pos] || { t: '', f: {} }, now = { ...was, f: { ...was.f }, ...change };
  if (now.w && !Object.keys(now.w).length) delete now.w;
  if (now.t) r[pos] = now; else delete r[pos];
  rgStore();
}
/* соперники в порядке «кто дошёл с героем дальше» */
function rgFoes() { const f = RP.x.frames, hero = rgHero(); return RP.r.players.map((p, i) => ({ p, i, n: f.filter(q => !q.folded[i]).length })).filter(x => x.i !== hero).sort((a, b) => b.n - a.n); }
function rgPick(who) {
  const all = rgFoes().map(x => x.p.pos), r = H(RP.id).ranges?.[who] || {}, has = all.filter(p => r[p]);
  RP.rg.who = who; RP.rg.k = 0; RP.rg.foes = [has[0] || all[0], has[1] || null, has[2] || null];
}
function rgToggle(on) {
  if (!on) { rgClose(); if (RP.id) setFull(tight(cardOf(RP.id))); return; }
  RP.rg = { hl: null };
  const rs = H(RP.id).ranges || {}; rgPick([me.id, ...Object.keys(rs).filter(k => k !== me.id)].find(k => rs[k] && Object.keys(rs[k]).length) || me.id);
  $('#rg').hidden = false; $('#rgBtn').classList.add('on'); setFull(true); rgDraw();
}
function rgClose() { rgStore.now?.(); clearTimeout(rgTimer); RP.rg = null; $('#rg').hidden = true; $('#rgBtn').classList.remove('on'); }
$('#rgBtn').onclick = () => rgToggle(!RP.rg);
$('#rgX').onclick = () => rgToggle(false);

/* ---------- кто в расчёте: один или два соперника ---------- */
const rgSet = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; rgFit(); } };
/* всё помещается без прокрутки: каждая колонка ужимается сама по себе, чтобы сетка не прыгала под мышкой */
function rgFit() {
  if (rgFit.q) return; rgFit.q = true;
  queueMicrotask(() => {
    rgFit.q = false; if (!RP.rg) return;
    for (const box of [$('#rgL'), $('#rgR')]) {
      const el = box.firstElementChild; let z = Math.min(1.2, Math.max(1, box.clientWidth / 350)); box.classList.remove('scroll');
      for (;; z -= .03) { el.style.zoom = z; if (z < .62 || el.getBoundingClientRect().height <= box.clientHeight + .5) break; }
      if (z < .62) box.classList.add('scroll');
    }
  });
}
new ResizeObserver(rgFit).observe($('#rg'));
function rgDrawFoes(A) {
  const all = rgFoes(), name = pos => { const p = RP.r.players[rgIdx(pos)]; return esc(pos) + (p.name && p.name !== pos ? `<i class="nk"> · ${esc(p.name)}</i>` : ''); };
  const mu = x => { if (!x || !x.board.length || !x.here.length) return ''; const m = rgMU(x), q = Math.round(m.m / (m.m + m.u) * 100); return `<span class="mu" title="Готовые и неготовые руки на этой улице"><s>${q}%</s><s>${100 - q}%</s></span>`; };
  const on = RP.rg.foes.filter(Boolean).length; $('#rgFoes').classList.toggle('n3', on > 2 || on === 2 && all.length > 2);
  rgSet($('#rgFoes'), RP.rg.foes.map((pos, k) => {
    if (!pos) return k === on && all.length > on ? `<button class="fadd btn-ghost" data-add title="Считать шансы и против него (до трёх соперников)">+ ${on === 1 ? 'второй' : 'третий'} соперник</button>` : '';
    const p = Range.parse(rgOf(pos).t), w = rgOf(pos).w || {}, n = Range.combos(p).reduce((a, c) => a + (w[Range.cellOf(c)] || 100) / 100, 0);
    const opt = all.filter(x => x.p.pos === pos || !RP.rg.foes.includes(x.p.pos)).map(x => `<option value="${esc(x.p.pos)}" ${x.p.pos === pos ? 'selected' : ''}>${name(x.p.pos)}</option>`).join('');
    return `<div class="fs ${k === RP.rg.k ? 'on' : ''}" data-k="${k}"><button class="fn" title="Показать его диапазон${(n => n && n !== pos ? ': ' + esc(n) : '')(RP.r.players[rgIdx(pos)].name)}">${name(pos)}<em>${n ? (n / 13.26).toFixed(1).replace('.', ',') + (mu(A[k]) ? '%' : '% рук') : 'не отмечен'}${mu(A[k])}</em></button><span class="fp" title="Выбрать другого игрока">▾<select>${opt}</select></span>${on > 1 ? '<button class="fx" data-del title="Убрать из расчёта">×</button>' : ''}</div>`;
  }).join(''));
}
$('#rgFoes').onclick = e => {
  const g = RP.rg, k = e.target.closest('.fs')?.dataset.k;
  if (e.target.closest('[data-add]')) { const x = rgFoes().find(x => !g.foes.includes(x.p.pos)), i = g.foes.indexOf(null); if (!x || i < 0) return; g.foes[i] = x.p.pos; g.k = i; }
  else if (e.target.closest('[data-del]')) { g.foes.splice(+k, 1); g.foes.push(null); g.k = 0; }
  else if (e.target.closest('.fn')) g.k = +k; else return;
  rgDraw();
};
$('#rgFoes').onchange = e => { const k = +e.target.closest('.fs').dataset.k; RP.rg.foes[k] = e.target.value; RP.rg.k = k; rgDraw(); };

/* ---------- сетка: нажатие — отметить, колёсико — вес ---------- */
$('#rgGrid').innerHTML = Range.grid.map(h => `<i data-h="${h}" class="${h.length === 2 ? 'p' : ''}">${h}</i>`).join('');
const rgParse = () => Range.parse(rgCur().t);
function rgWeight(h, v) {
  const p = rgParse(), w = { ...rgCur().w }, solo = !p.set.has(h) && p.solo.some(c => Range.cellOf(c) === h);
  if (v <= 0) { p.set.delete(h); p.solo = p.solo.filter(c => Range.cellOf(c) !== h); delete w[h]; }
  else { if (!solo) p.set.add(h); if (v >= 100) delete w[h]; else w[h] = v; }
  rgSave({ t: Range.format(p.set, p.solo), w });
}
const rgHas = h => { const p = rgParse(); return p.set.has(h) || p.solo.some(c => Range.cellOf(c) === h); };
/* зажали и ведём: закрашиваем все клетки на пути, даже если мышь прошла быстро; начали с отмеченной руки — стираем. rgDrag = { on, x, y } */
function rgPaint(x, y) {
  const g = $('#rgGrid').getBoundingClientRect(), d = rgDrag, step = g.width / 13 / 3, n = Math.max(1, Math.ceil(Math.hypot(x - d.x, y - d.y) / step)), hs = new Set();
  for (let k = 0; k <= n; k++) {
    const c = Math.floor((d.x + (x - d.x) * k / n - g.left) / g.width * 13), r = Math.floor((d.y + (y - d.y) * k / n - g.top) / g.height * 13);
    if (c >= 0 && c < 13 && r >= 0 && r < 13) hs.add(Range.grid[r * 13 + c]);
  }
  d.x = x; d.y = y;
  if (rgSt()) { const todo = [...hs].filter(h => rgGoes(h) !== d.on && rgX().here.some(c => Range.cellOf(c) === h)); if (todo.length) rgPick2(todo, d.on ? 100 : 0); return; }
  const p = rgParse(), w = { ...rgCur().w }, has = h => p.set.has(h) || p.solo.some(c => Range.cellOf(c) === h), todo = [...hs].filter(h => has(h) !== d.on); if (!todo.length) return;
  for (const h of todo) { delete w[h]; if (d.on) p.set.add(h); else { p.set.delete(h); p.solo = p.solo.filter(c => Range.cellOf(c) !== h); } }
  rgSave({ t: Range.format(p.set, p.solo), w });
}
$('#rgGrid').onmousedown = e => { document.activeElement?.blur?.(); e.preventDefault(); };
$('#rgGrid').onpointerdown = e => { const h = e.target.dataset.h; if (!h || !rgOwn() || e.button) return; rgPopClose(); rgDrag = { on: !(rgSt() ? rgGoes(h) : rgHas(h)), x: e.clientX, y: e.clientY }; rgPaint(e.clientX, e.clientY); };
window.addEventListener('pointermove', e => { if (!rgDrag) return; if (!RP.rg || !(e.buttons & 1)) { rgDrag = null; return; } rgPaint(e.clientX, e.clientY); });
window.addEventListener('pointerup', () => { rgDrag = null; });
$('#rgGrid').addEventListener('wheel', e => {
  const h = e.target.dataset.h; if (!h || !rgOwn() || !e.deltaY) return; e.preventDefault();
  if (Math.sign(rgWheel) !== Math.sign(e.deltaY)) rgWheel = 0;
  rgWheel += e.deltaY; if (Math.abs(rgWheel) < 50) return;
  const s = rgSt(), up = rgWheel < 0, v = s ? (rgGoes(h) ? rgCur().k?.[s]?.[h] ?? 100 : 0) : rgHas(h) ? rgCur().w?.[h] || 100 : 0; rgWheel = 0;
  if (!v && !up || s && !rgX().here.some(c => Range.cellOf(c) === h)) return;
  const to = up ? Math.min(100, Math.floor(v / 10) * 10 + 10) : Math.ceil(v / 10) * 10 - 10; if (to !== v) s ? rgPick2([h], to) : rgWeight(h, to);
}, { passive: false });
/* ---------- отбор на улице прямо по сетке: cur.k[улица] = { клетка или комбинация: вес 0..100 } ---------- */
const rgSt = () => RP.x.frames[RP.i].st;
const rgX = () => rgHands(rgPos(), RP.x.frames[RP.i]);
const rgGoes = h => { const x = rgX(); return x.left.some(c => Range.cellOf(c) === h); };
function rgPick2(hs, v) {
  const s = rgSt(), x = rgX(), k = { ...(rgCur().k || {}) }, m = { ...(k[s] || {}) };
  for (const h of hs) {
    for (const q of Object.keys(m)) if (q.length === 4 && Range.cellOf([Range.card(q.slice(0, 2)), Range.card(q.slice(2))]) === h) delete m[q];
    /* сняли руку, которую держит строка, — ставим 0, иначе просто убираем отметку */
    if (v > 0) m[h] = v; else if (x.here.some(c => Range.cellOf(c) === h && x.cat(c, s) > 0)) m[h] = 0; else delete m[h];
  }
  if (Object.keys(m).length) k[s] = m; else delete k[s]; rgSave({ k });
}
/* правая кнопка: масти руки — какие комбинации в диапазоне (до флопа) или идут дальше (на улице) */
function rgPopClose() { $('#rgPop').hidden = true; }
function rgPop(h, el) {
  const s = rgSt(), x = rgX(), dead = new Set([...x.board, ...(rgHC() || [])]), sym = { s: '♠', h: '♥', d: '♦', c: '♣' }, nm = c => Range.name(c[0]) + Range.name(c[1]);
  const val = c => s ? (x.here.includes(c) ? Math.round(x.wl(c) / (x.wf(c) || 1) * 100) : -1) : (x.p.set.has(h) || x.p.solo.some(q => q[0] === c[0] && q[1] === c[1]) ? 100 : 0);
  const list = Range.COMBOS[h].map(c => x.here.find(q => q[0] === c[0] && q[1] === c[1]) || c);
  const card = n => `<span class="${'hd'.includes(n[1]) ? 'red' : ''}">${n[0]}${sym[n[1]]}</span>`;
  $('#rgPop').innerHTML = `<div class="rhs"><span>${h}: ${s ? 'какие масти идут дальше' : 'какие масти в диапазоне'}</span><button class="btn-ghost" data-close>×</button></div><div class="pg">`
    + list.map(c => { const n = nm(c), v = dead.has(c[0]) || dead.has(c[1]) ? -2 : val(c); return `<button data-c="${n}" class="${v > 0 ? 'on' : ''} ${v < 0 ? 'dead' : ''}" ${v < 0 ? 'disabled' : ''} title="${v === -2 ? 'Карта уже на столе или у вас' : v === -1 ? 'Эта рука не дошла до этой улицы' : 'Нажмите, чтобы ' + (v > 0 ? 'убрать' : 'добавить') + (s ? '. Колёсико — вес' : '')}">${card(n.slice(0, 2))}${card(n.slice(2))}${s && v > 0 && v < 100 ? `<em>${v}%</em>` : ''}</button>`; }).join('') + '</div>';
  const r = el.getBoundingClientRect(), box = $('#rg').getBoundingClientRect(), pop = $('#rgPop'); pop.hidden = false; pop.dataset.h = h;
  pop.style.left = Math.max(4, Math.min(r.left - box.left, box.width - pop.offsetWidth - 4)) + 'px'; pop.style.top = (r.bottom - box.top + 4) + 'px';
}
function rgCombo(n, to) {
  const s = rgSt(), h = $('#rgPop').dataset.h, c = [Range.card(n.slice(0, 2)), Range.card(n.slice(2))];
  if (s) { const x = rgX(), on = x.wl(x.here.find(q => q[0] === c[0] && q[1] === c[1]) || c) > 0, k = { ...(rgCur().k || {}) }, m = { ...(k[s] || {}) }; m[n] = to ?? (on ? 0 : 100); k[s] = m; rgSave({ k }); }
  else { const p = rgParse(), w = { ...rgCur().w }; let solo = p.solo.filter(q => Range.cellOf(q) !== h), mine = p.set.has(h) ? Range.COMBOS[h].map(q => [...q]) : p.solo.filter(q => Range.cellOf(q) === h);
    p.set.delete(h); mine = mine.some(q => q[0] === c[0] && q[1] === c[1]) ? mine.filter(q => !(q[0] === c[0] && q[1] === c[1])) : [...mine, c];
    if (mine.length === Range.COMBOS[h].length) p.set.add(h); else solo = [...solo, ...mine]; if (!mine.length) delete w[h];
    rgSave({ t: Range.format(p.set, solo), w }); }
  setTimeout(() => { const el = $(`#rgGrid [data-h="${h}"]`); if (el && RP.rg) rgPop(h, el); }, 30);
}
$('#rgGrid').oncontextmenu = e => { const h = e.target.dataset.h; e.preventDefault(); if (!h || !rgOwn()) return; rgPop(h, e.target); };
$('#rgPop').onclick = e => { if (e.target.closest('[data-close]')) return rgPopClose(); const b = e.target.closest('[data-c]'); if (b && !b.disabled) rgCombo(b.dataset.c); };
$('#rgPop').addEventListener('wheel', e => { const b = e.target.closest('[data-c]'); if (!b || b.disabled || !rgSt()) return; e.preventDefault(); const v = parseInt(b.querySelector('em')?.textContent) || (b.classList.contains('on') ? 100 : 0), to = Math.max(0, Math.min(100, v + (e.deltaY < 0 ? 10 : -10))); if (to !== v) rgCombo(b.dataset.c, to); }, { passive: false });
document.addEventListener('pointerdown', e => { if (!$('#rgPop').hidden && !e.target.closest('#rgPop, #rgGrid')) rgPopClose(); });
/* колёсико над выбранной строкой — её вес */
$('#rgHits').addEventListener('wheel', e => {
  const k = e.target.closest('.rh.on')?.dataset.k, s = rgSt(); if (!k || !rgOwn()) return; e.preventDefault();
  const fw = { ...(rgCur().fw || {}) }, m = { ...(fw[s] || {}) }, v = m[k] ?? 100, to = Math.max(10, Math.min(100, v + (e.deltaY < 0 ? 10 : -10))); if (to === v) return;
  if (to === 100) delete m[k]; else m[k] = to; if (Object.keys(m).length) fw[s] = m; else delete fw[s]; rgSave({ fw });
}, { passive: false });
$('#rgPct').onchange = () => { rgSlide = false; };
$('#rgPct').oninput = e => { rgSlide = true; rgSave({ t: Range.format(Range.top(+e.target.value)), w: {} }); };
$('#rgClear').onclick = () => rgSave({ t: '', w: {}, f: {}, k: {}, fw: {} });
$('#rgText').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); };
$('#rgText').oninput = e => e.target.parentNode.classList.toggle('bad', !!Range.parse(e.target.value).bad.length);
$('#rgText').onchange = e => { const p = Range.parse(e.target.value); e.target.parentNode.classList.remove('bad'); rgSave({ t: Range.format(p.set, p.solo), w: p.w }); if (p.bad.length) toast('Не понял: ' + p.bad.join(', ')); };

/* ---------- руки соперника к этому моменту: с учётом карт на столе и отбора по улицам ---------- */
const rgHC = () => { const p = RP.r.players[rgHero()]; return p?.cards?.length === 2 ? p.cards.map(Range.card) : null; };
function rgHands(pos, f) {
  const cur = rgOf(pos), p = Range.parse(cur.t), st = f.st, board = RP.r.board.slice(0, f.board).map(Range.card), w = cur.w || {};
  const wf = c => Math.min(100, Math.max(1, +w[Range.cellOf(c)] || 100)) / 100, hits = new Map();
  const hit = (c, n = board.length) => { const k = (c[0] * 52 + c[1]) * 6 + n; let d = hits.get(k); if (!d) hits.set(k, d = Range.hit(c, board.slice(0, n))); return d; };
  /* какая доля руки идёт дальше на улице s: отмечена в сетке (комбинация или клетка) — её вес; иначе отмеченные строки — их вес; ничего не отмечено — все руки */
  const cat = (c, s) => { let m = 0; for (const q of cur.f?.[s] || []) if (Range.has(hit(c, Replay.NB[s]), q)) m = Math.max(m, (cur.fw?.[s]?.[q] ?? 100) / 100); return m; };
  const go = (c, s) => { const k = cur.k?.[s] || {}; if (board.length < Replay.NB[s] || !(cur.f?.[s]?.length || Object.keys(k).length)) return 1; const v = k[Range.name(c[0]) + Range.name(c[1])] ?? k[Range.cellOf(c)]; return v !== undefined ? v / 100 : cat(c, s); };
  const base = Range.combos(p, [...board, ...(rgHC() || [])]), here = [], W = new Map(), L = new Map();
  for (const c of base) { let v = wf(c); for (let s = 1; s < st && v > 0; s++) v *= go(c, s); if (v <= 0) continue; here.push(c); W.set(c, v); const l = st ? v * go(c, st) : v; if (l > 0) L.set(c, l); }
  const wh = c => W.get(c) ?? wf(c), wl = c => L.get(c) || 0;
  return { pos, cur, p, w, wf: wh, wl, cat, hit, board, base, here, left: here.filter(c => L.has(c)), sum: l => l.reduce((a, c) => a + wh(c), 0), sumL: l => l.reduce((a, c) => a + wl(c), 0) };
}

/* готовые и неготовые среди рук, дошедших до этой улицы; km, ku — сколько из них оставлено отбором */
function rgMU(x) {
  const o = { m: 0, u: 0, km: 0, ku: 0, dr: 0 };
  for (const c of x.here) { const d = x.hit(c), v = x.wf(c), r = Range.ready(d) ? 'm' : 'u'; o[r] += v; o['k' + r] += x.wl(c); if (r === 'u' && (d.fd || d.oesd || d.gut)) o.dr += v; }
  return o;
}

/* ---------- всё сразу ---------- */
function rgDraw() {
  rgFit();
  const own = rgOwn(), f = RP.x.frames[RP.i], st = f.st, rs = H(RP.id).ranges || {}, au = Object.keys(rs).filter(k => k !== me.id && Object.keys(rs[k]).length);
  rgSet($('#rgAuthors'), au.length ? [me.id, ...au].map(k => `<button data-a="${esc(k)}" class="${k === RP.rg.who ? 'on' : ''}" style="--c:${colorOf(k)}">${k === me.id ? 'Мой' : esc(nameOf(k))}</button>`).join('') : '');
  const g = RP.rg.foes = [...RP.rg.foes.filter(Boolean), null, null, null].slice(0, 3); if (!g[RP.rg.k]) RP.rg.k = 0;
  const A = RP.rg.foes.map(pos => pos && rgHands(pos, f)), x = A[RP.rg.k], M = st ? rgMU(x) : null; rgDrawFoes(A);
  if (!M || !(RP.rg.hl === 'made' ? M.m : M.u)) RP.rg.hl = null;      /* подсвечивать нечего — показываем всё */
  const hl = RP.rg.hl;
  /* сетка: снизу вверх — готовые, неготовые; тусклые — убраны отбором на этой улице; тёмное — нет (вес, прошлые улицы, занятые карты) */
  const all = {}, md = {}, un = {}, cm = {}, cu = {}, add = (o, h, v) => { o[h] = (o[h] || 0) + v; };
  for (const c of x.base) add(all, Range.cellOf(c), 1);
  for (const c of x.here) { const h = Range.cellOf(c), r = !st || Range.ready(x.hit(c)), l = x.wl(c); add(r ? md : un, h, l); add(r ? cm : cu, h, x.wf(c) - l); }
  const kk = st ? x.cur.k?.[st] || {} : {};
  $('#rgGrid').classList.toggle('ro', !own);
  for (const el of $('#rgGrid').children) {
    const h = el.dataset.h, on = x.p.set.has(h) || x.p.solo.some(c => Range.cellOf(c) === h), n = all[h] || 0, m = hl === 'air' ? 0 : md[h] || 0, u = hl === 'made' ? 0 : un[h] || 0, a = hl === 'air' ? 0 : cm[h] || 0, b = hl === 'made' ? 0 : cu[h] || 0, w = on && x.w[h] || 0;
    el.classList.toggle('on', on); el.classList.toggle('off', on && !(m + u)); el.classList.toggle('wt', !!w);
    [['--m', m], ['--u', m + u], ['--a', m + u + a], ['--b', m + u + a + b]].forEach(([q, v]) => el.style.setProperty(q, n ? Math.round(v / n * 100) + '%' : '0%'));
    const kl = (md[h] || 0) + (un[h] || 0), kw = kk[h];
    if (st && on && kl > .001) { el.dataset.w = kw > 0 && kw < 100 ? kw + '%' : rgCnt(kl); el.classList.add('wt'); } else if (w && !st) el.dataset.w = w; else { delete el.dataset.w; el.classList.remove('wt'); }
    el.title = on ? `${h}: вес ${w || 100}%` + (st ? `\nДальше: ${rgCnt(kl)} из ${rgCnt((md[h] || 0) + (un[h] || 0) + (cm[h] || 0) + (cu[h] || 0))} комб. (готовых ${rgCnt(md[h] || 0)}, неготовых ${rgCnt(un[h] || 0)})` + (kw !== undefined ? `, вес на этой улице ${kw}%` : '') : '') + (own ? '\nКолёсико — вес, правая кнопка — масти' : '') : h;
  }
  const pre = Range.combos(x.p).reduce((a, c) => a + x.wf(c), 0), pct = pre / 13.26;
  $('#rgN').textContent = pre ? pct.toFixed(1).replace('.', ',') + '% рук' : 'пусто'; if (!rgSlide) $('#rgPct').value = Math.round(pct);
  for (const q of ['#rgPct', '#rgClear', '#rgText']) $(q).disabled = !own;
  if (document.activeElement !== $('#rgText')) $('#rgText').value = Range.format(x.p.set, x.p.solo, x.w);
  /* готовые / неготовые */
  const sa = M ? M.m + M.u : 0, cut = !!M && M.km + M.ku < sa - .01, box = (l, c, name, tip, n, k, dr) => `<button data-l="${l}" class="${RP.rg.hl === l ? 'on' : ''}" style="--c:${c}" title="${tip}. Нажмите, чтобы подсветить только их"><i></i><span>${name}</span><b>${rgPc(n / sa)}</b><em>комбинаций: ${rgCnt(n)}${cut ? ', оставлено ' + rgCnt(k) : dr ? ', дро ' + rgCnt(dr) : ''}</em></button>`;
  rgSet($('#rgMade'), sa ? box('made', 'var(--acc)', 'Готовые', 'Пара или лучше', M.m, M.km) + box('air', '#fb923c', 'Неготовые', 'Без пары: дро, туз-хай, пусто', M.u, M.ku, M.dr) : '');
  rgSet($('#rgHint'), !own ? '' : st ? `${Replay.ST[st]}: отметьте руки, с которыми ${esc(x.pos)} играет дальше — мышью по сетке или строками справа. Колёсико — вес, правая кнопка — масти.` : 'Мышью по сетке — руки диапазона, колёсико — вес, правая кнопка — масти.');
  if (!$('#rgPop').hidden && !$(`#rgGrid [data-h="${$('#rgPop').dataset.h}"]`)?.classList.contains('on') && !st) rgPopClose();
  rgDrawSum(A, st); rgDrawOdds(); rgDrawB(); rgDrawEq(A, f);
  /* попадания */
  const tot = x.sum(x.here);
  if (!st || !tot) { rgSet($('#rgHits'), ''); return; }
  const on = x.cur.f?.[st] || [], fw = x.cur.fw?.[st] || {}, picked = on.length || Object.keys(x.cur.k?.[st] || {}).length, row = ([k, t], d) => { const n = x.sum(x.here.filter(c => Range.has(x.hit(c), k))); if (!n && !on.includes(k)) return '';
    const v = n / tot * 100, wq = on.includes(k) && fw[k] < 100 ? `<s title="Вес строки: колёсико мыши">${fw[k]}%</s>` : ''; return `<div class="rh ${d ? 'dr' : ''} ${on.includes(k) ? 'on' : ''}" data-k="${k}"><span>${t}${wq}</span><u><i style="width:${v.toFixed(1)}%"></i></u><b>${v.toFixed(1).replace('.', ',')}%</b><em>${rgCnt(n)}</em></div>`; };
  const dro = x.board.length < 5 ? Range.DRAW.map(q => row(q, true)).join('') : '';
  rgSet($('#rgHits'), `<div class="rhs"><span>${picked ? 'Оставлено ' + rgCnt(x.sumL(x.left)) + ' из ' + rgCnt(tot) : 'Нажмите на строки или руки в сетке, с которыми соперник играет дальше'}</span>${picked && own ? '<button class="btn-ghost" data-all>Все руки</button>' : ''}</div>`
    + Range.MADE.map(q => row(q)).join('') + (dro ? '<div class="rhs"><span>Дро (могут быть и вместе с парой)</span></div>' + dro : ''));
}
/* сводка: сколько рук осталось у каждого соперника по улицам, готовые и неготовые */
function rgDrawSum(A, st) {
  const xs = A.filter(x => x && x.cur.t); if (!st || !xs.length) return rgSet($('#rgSum'), '');
  const cols = Replay.ST.slice(0, st + 1), cell = (pos, s) => { const y = rgHands(pos, { st: s, board: Replay.NB[s] }); if (!s) return `<td><b>${rgCnt(y.sumL(y.left))}</b></td>`; const m = rgMU(y); return `<td><b>${rgCnt(m.km + m.ku)}</b><i><s>${rgCnt(m.km)}</s> · <s>${rgCnt(m.ku)}</s></i></td>`; };
  rgSet($('#rgSum'), `<div class="rhs"><span>Сколько рук осталось: <s class="g">готовые</s> · <s class="o">неготовые</s></span></div><table><tr><th></th>${cols.map(t => `<th>${t}</th>`).join('')}</tr>`
    + xs.map(x => `<tr><th>${esc(x.pos)}</th>${cols.map((_, s) => cell(x.pos, s)).join('')}</tr>`).join('') + '</table>');
}
$('#rgMade').onclick = e => { const l = e.target.closest('button')?.dataset.l; if (l) { RP.rg.hl = RP.rg.hl === l ? null : l; rgDraw(); } };
$('#rgAuthors').onclick = e => { const b = e.target.closest('button'); if (!b) return; const was = RP.rg.foes, r = H(RP.id).ranges?.[b.dataset.a] || {}; if (was.some(p => p && r[p])) RP.rg.who = b.dataset.a; else rgPick(b.dataset.a); rgDraw(); };
$('#rgHits').onclick = e => {
  if (!rgOwn()) return;
  const st = RP.x.frames[RP.i].st, f = { ...(rgCur().f || {}) }, k = e.target.closest('.rh')?.dataset.k;
  if (e.target.closest('[data-all]')) { delete f[st]; const kk = { ...(rgCur().k || {}) }, fw = { ...(rgCur().fw || {}) }; delete kk[st]; delete fw[st]; return rgSave({ f, k: kk, fw }); } else if (k) { const s = new Set(f[st] || []); s.has(k) ? s.delete(k) : s.add(k); if (s.size) f[st] = [...s]; else delete f[st]; } else return;
  rgSave({ f });
};

/* ---------- пот-оддсы ---------- */
/* ход героя против ставки: { call — доплатить, pot — банк со ставкой, need, by — кто ставил, ai }; чужие фишки сверх стека героя не в счёт */
function rgFace(i) {
  const F = RP.x.frames, f = F[i], nx = F[i + 1], h = rgHero(); if (!f || nx?.k !== 'act' || nx.p !== h || nx.st !== f.st) return null;
  const by = F.slice(0, i + 1).filter(q => q.st === f.st && q.k === 'act' && (q.a === 'bet' || q.a === 'raise')).at(-1); if (!by || by.p === h) return null;
  const call = Math.min(Math.max(...f.bet) - f.bet[h], f.stack[h]); if (call < .01) return null;
  const mine = f.bet[h] + call, pot = f.pot + f.bet.reduce((a, b, j) => a + (j === h ? b : Math.min(b, mine)), 0);
  return { i, st: f.st, call, pot, need: call / (pot + call), by: by.p, ai: f.stack[by.p] < .05 || f.stack[h] - call < .05 };
}
function rgDrawOdds() {
  const F = RP.x.F, P = RP.r.players, rows = RP.x.frames.map((_, i) => rgFace(i)).filter(Boolean);
  $('#rgOdds').hidden = !rows.length;                    /* против героя не ставили — показывать нечего */
  rgSet($('#rgOdds'), '<div class="rhs"><span>Пот-оддсы: сколько шансов нужно для колла</span></div>' + Replay.ST.map((t, s) => {
    const r = rows.filter(q => q.st === s);
    return r.map(q => { const { bn, need } = rgNeed(q); return `<div class="ro ${q.i === RP.i ? 'on' : ''}" data-i="${q.i}" title="Показать этот момент"><span>${t}</span><span>${esc(P[q.by].pos)}: колл ${F(q.call)} в банк ${F(q.pot)}${bn > 0 ? ' и баунти ' + F(bn) : ''}</span><b>${rgPc(need)}</b></div>`; }).join('');
  }).join('') + (rows.some(q => q.st) ? '<div class="rhs"><span>Столько же блефов нужно у соперника, если вы бьёте только блефы</span></div>' : ''));
}
$('#rgOdds').onclick = e => { const i = e.target.closest('.ro')?.dataset.i; if (i) go(+i); };
