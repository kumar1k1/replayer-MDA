/* Окно реплеера: стол, ходы, кнопки, исправление прочитанного. Движок — replay.js, чтение скриншота — read.cjs (главный процесс).
   Подключается после основного скрипта окна: пользуется $, api, me, H, hands, esc, ico, toast. */
'use strict';
const RP = { id: null, r: null, x: null, i: 0, timer: null, edit: false, busy: new Set(), wait: new Set() };
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
const cardH = (c, cls = '') => Replay.okCard(c) ? `<span class="cd ${'hd'.includes(c[1]) ? 'red' : ''} ${cls}"><b>${c[0] === 'T' ? '10' : c[0]}</b><i>${SUIT[c[1]]}</i></span>` : `<span class="cd back ${cls}"></span>`;
const low = t => t[0].toLowerCase() + t.slice(1);
const cardT = c => (c[0] === 'T' ? '10' : c[0]) + SUIT[c[1]];

/* ---------- кнопка на раздаче ---------- */
function drawReplayBtn(h, el) {
  const mine = h.author === me.id, st = RP.busy.has(h.id) ? 'busy' : h.replay ? 'has' : RP.wait.has(h.id) ? 'wait' : mine ? 'new' : '';
  if (el._rp === st) return;
  el._rp = st; el.querySelector('.rpb')?.remove();
  if (!st) return;
  const b = document.createElement('button');
  b.className = 'rpb ' + st;
  b.innerHTML = ico('play') + (st === 'busy' ? 'Читаю скриншот…' : st === 'wait' ? 'Прочитается, когда друг будет на связи' : 'Проиграть раздачу');
  b.title = st === 'has' ? 'Реплеер откроется здесь же, на месте скриншота' : st === 'new' ? 'Программа прочитает скриншот и соберёт реплеер' : '';
  el.querySelector('.pic').append(b);
}
const redrawBtn = id => { const h = H(id), el = document.querySelector('.hand[data-id="' + id + '"]'); if (h && el) drawReplayBtn(h, el); };
async function replayClick(h) {
  if (RP.busy.has(h.id)) return;
  if (h.replay) return openReplay(h.id);
  if (!(await api.replayKey()).can && !await askKey()) return;
  await readShot(h.id);
}
async function readShot(id, precise) {
  RP.busy.add(id); redrawBtn(id);
  const a = await api.replayRead(id, precise);
  RP.busy.delete(id); RP.wait[a.wait ? 'add' : 'delete'](id); redrawBtn(id);
  if (a.wait) return toast('Программа друга закрыта — скриншот прочитается, когда он будет на связи');
  if (a.error) {
    if (a.code !== 'key') toast(a.error);
    if (a.code === 'key' && await askKey('Ключ не подошёл — проверьте и вставьте ещё раз.')) return readShot(id);
    return;
  }
  const h = H(id); if (!h) return;
  h.replay = a.replay; redrawBtn(id);
  openReplay(id);
}

/* ---------- ключ Claude ---------- */
function askKey(err) {
  return new Promise(res => {
    $('#rk').hidden = false; $('#rkIn').value = ''; $('#rkErr').textContent = err || ''; $('#rkIn').focus();
    const done = v => { $('#rk').hidden = true; $('#rkIn').value = ''; res(v); };
    $('#rkNo').onclick = () => done(false);
    $('#rkIn').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') $('#rkOk').click(); if (e.key === 'Escape') done(false); };
    $('#rkOk').onclick = async () => {
      if (await api.replaySetKey($('#rkIn').value.trim())) done(true); else $('#rkErr').textContent = 'Ключ начинается с sk-ant- — скопируйте его целиком';
    };
  });
}

/* ---------- ключ, доступ друга и счётчик — в настройках ---------- */
const usdT = v => '$' + (v < 1 ? v.toFixed(3) : v.toFixed(2)).replace('.', ',');
async function paintKey() {
  const k = await api.replayKey(), s = k.stat, row = (t, x) => x ? '<br>' + t + ': прочитано ' + x.n + ', потрачено ' + usdT(x.usd) : '';
  $('#kSt').innerHTML = (k.has ? 'Ключ сохранён ✓ Один скриншот — примерно 0,2 цента.'
    : k.joined ? 'Свой ключ не нужен: скриншоты читает программа друга.' : 'Без ключа новые скриншоты не читаются, готовые реплееры работают.') + row('Мои раздачи', s.me) + row('Раздачи друга', s.friend);
  $('#kSet').textContent = k.has ? 'Сменить ключ' : 'Вставить ключ'; $('#kDel').hidden = !k.has;
  $('#kShareL').hidden = !k.has; $('#kShare').checked = k.share;
}
$('#kSet').onclick = async () => { if (await askKey()) paintKey(); };
$('#kDel').onclick = async () => { if (confirm('Удалить ключ Claude с этого компьютера?')) { await api.replaySetKey(''); paintKey(); } };
$('#kShare').onchange = e => api.replayShare(e.target.checked);
(async () => { for (const id of (await api.replayKey()).wait) { RP.wait.add(id); redrawBtn(id); } })();

/* ---------- открыть / закрыть / шаги ---------- */
/* реплеер один на всю программу: стоит в карточке раздачи вместо скриншота или раскрыт на весь экран */
const cardOf = id => document.querySelector('.hand[data-id="' + id + '"]');
function openReplay(id) {
  const h = H(id); if (!h?.replay) return;
  if (RP.id) closeReplay();
  RP.id = id; RP.edit = false; RP.r = h.replay;
  $('#rpTitle').textContent = h.title || RP.r.title || 'Раздача #' + numOf(h);
  $('#rpShot').src = h.imgUrl;
  $('#rpEdit').style.display = $('#rpAgain').style.display = h.author === me.id ? '' : 'none';
  $('#rpEdit').classList.remove('on');
  $('#rp').hidden = false; $('#rp').classList.remove('shot');
  const small = tight(cardOf(id));
  setFull(small);
  build(0);
  if (!small) cardOf(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* столу в карточке тесно (маленькое окно или рядом открыт комментарий) — реплеер занимает всё окно программы */
const tight = el => !el || el.clientWidth < 640 || innerHeight < 640;
let rpWinW = innerWidth, rpWinH = innerHeight;
new ResizeObserver(() => {
  const win = innerWidth !== rpWinW || innerHeight !== rpWinH; rpWinW = innerWidth; rpWinH = innerHeight;
  if (!RP.id) return;
  const el = cardOf(RP.id), small = tight(el), full = $('#rp').classList.contains('full');
  $('#rpFull').hidden = full && small;
  if (full || !small) return;
  if (win) setFull(true); else closeReplay();      // окно уменьшили — на всё окно; открыли комментарий — вернуть скриншот
}).observe($('#feed'));
function setFull(on) {
  const rp = $('#rp'), el = cardOf(RP.id);
  rp.classList.toggle('full', on);
  if (on) document.body.append(rp); else el.insertBefore(rp, el.querySelector('.cap'));
  el?.classList.toggle('playing', !on);
  $('#rpFull').textContent = on ? 'Свернуть' : 'На весь экран';
  $('#rpFull').hidden = on && tight(el);
}
function closeReplay() {
  stopPlay();
  document.querySelector('.hand.playing')?.classList.remove('playing');
  document.body.append($('#rp'));       // карточку могут удалить — реплеер должен остаться
  $('#rp').hidden = true; $('#rp').classList.remove('full', 'edit', 'shot'); RP.id = null; RP.edit = false;
}
function build(i) {
  RP.x = Replay.run(RP.r);
  $('#rp').classList.toggle('edit', RP.edit);
  $('#rpWarn').hidden = !RP.x.issues.length;
  $('#rpWarn').innerHTML = '<b>Проверьте раздачу:</b> ' + RP.x.issues.map(esc).join('; ') + '.';
  drawSeats();
  if (RP.edit) drawEdit();
  go(i);
}
function go(i) {
  const n = RP.x.frames.length; if (!n) return;
  RP.i = Math.max(0, Math.min(n - 1, i));
  if (RP.i === n - 1) stopPlay();
  drawFrame();
}
function stopPlay() { clearInterval(RP.timer); RP.timer = null; $('#rpPlay').innerHTML = ico('play'); }
function togglePlay() {
  if (RP.timer) return stopPlay();
  if (RP.i >= RP.x.frames.length - 1) go(0);
  $('#rpPlay').innerHTML = ico('pause');
  RP.timer = setInterval(() => go(RP.i + 1), 1100);
}

/* ---------- стол ---------- */
function drawSeats() {
  const P = RP.r.players, n = P.length;
  $('#rpSeats').innerHTML = P.map((p, i) => {
    const a = Math.PI / 2 + i * 2 * Math.PI / n, cx = Math.cos(a), cy = Math.sin(a);
    const at = (kx, ky) => `left:${(50 + cx * kx).toFixed(2)}%;top:${(50 + cy * ky).toFixed(2)}%`;
    return `<div class="seat ${p.hero ? 'hero' : ''}" data-p="${i}" style="${at(41, 38)}"><div class="cards"></div>
        <div class="plate"><div class="nm">${esc(p.name || p.pos)}</div><div class="st"></div></div><span class="ps">${esc(p.pos)}</span></div>
      <div class="chip-bet" data-b="${i}" style="${at(25, 21)}"></div>
      ${p.pos === 'BTN' ? `<div class="dbtn" style="${at(31, 30)};margin-left:${cx > .1 ? -46 : 46}px">D</div>` : ''}`;
  }).join('');
}
function drawFrame() {
  const f = RP.x.frames[RP.i], F = RP.x.F, P = RP.r.players, end = f.k === 'end';
  const open = RP.x.frames.slice(0, RP.i + 1).some(q => q.open);
  P.forEach((p, i) => {
    const el = $(`#rpSeats [data-p="${i}"]`), won = end && f.win.some(w => w.p === i);
    el.classList.toggle('out', f.folded[i]); el.classList.toggle('turn', f.p === i && !end); el.classList.toggle('won', won);
    const known = p.cards?.length === 2, see = p.hero || (open && known);
    el.querySelector('.cards').innerHTML = see && known ? p.cards.map(c => cardH(c)).join('') : f.folded[i] ? '' : cardH('') + cardH('');
    el.querySelector('.st').textContent = f.allin[i] && f.stack[i] < .05 ? 'Олл-ин' : F(f.stack[i]);
    const b = $(`#rpSeats [data-b="${i}"]`), act = f.p === i && f.k === 'act' ? Replay.ACT[f.a] : '';
    b.innerHTML = f.bet[i] > 0 ? `<i class="chp"></i>${F(f.bet[i])}` : '';
    let tag = el.querySelector('.say'); if (!tag) { tag = document.createElement('div'); tag.className = 'say'; el.append(tag); }
    tag.className = 'say ' + (act ? f.a : ''); tag.textContent = act ? f.text : won ? 'Выиграл ' + F(f.win.find(w => w.p === i).v) : '';
    if (won) tag.classList.add('win');
  });
  const extra = end ? RP.r.board.slice(f.board).map(c => cardH(c, 'ghost')).join('') : '';
  $('#rpBoard').innerHTML = RP.r.board.slice(0, f.board).map(c => cardH(c)).join('') + extra;
  $('#rpBoard').title = extra ? 'Бледные карты не раздавались: рум показал, что вышло бы дальше' : '';
  $('#rpPot').innerHTML = `Банк <b>${F(f.total)}</b>`;
  $('#rpCap').textContent = Replay.ST[f.st] + (f.k === 'act' ? ' · ' + (P[f.p].name || P[f.p].pos) + ': ' + low(f.text) : f.k === 'back' ? ' · ' + low(f.text) : end ? ' · ' + f.text : '');
  $('#rpRange').max = RP.x.frames.length - 1; $('#rpRange').value = RP.i;
  document.querySelectorAll('#rpSt button').forEach(b => { const s = +b.dataset.s; b.disabled = !RP.x.frames.some(q => q.st === s); b.classList.toggle('on', s === f.st); });
}

/* ---------- исправление ---------- */
const ACTS = Object.entries(Replay.ACT);
const inp = (k, v, w, ph = '') => `<input data-k="${k}" value="${esc(String(v ?? ''))}" style="width:${w}px" placeholder="${ph}">`;
function drawEdit() {
  const r = RP.r, opt = (list, v) => list.map(([a, t]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${t}</option>`).join('');
  const poss = r.players.map(p => [p.pos, p.pos]);
  $('#rpForm').innerHTML = `<h4>Игроки <span>по часовой стрелке, первый — вы</span></h4>` +
    r.players.map((p, i) => `<div class="er" data-pl="${i}">${inp('pos', p.pos, 62)}${inp('name', p.name, 124, 'ник')}${inp('stack', p.stack, 78, 'стек')}${inp('cards', (p.cards || []).map(cardT).join(' '), 74, 'карты')}</div>`).join('') +
    `<h4>Общее</h4><div class="er"><label>МБ</label>${inp('sb', r.sb, 58)}<label>ББ</label>${inp('bb', r.bb, 58)}<label>Все анте</label>${inp('ante', r.ante, 62)}</div>
     <div class="er"><label>Борд</label>${inp('board', r.board.map(cardT).join(' '), 180, '6♠ 4♥ 7♠')}</div>
     ${r.win.map((w, i) => `<div class="er" data-w="${i}"><label>Выиграл</label><select data-k="pos">${opt(poss, w.pos)}</select>${inp('v', w.v, 80)}</div>`).join('')}` +
    [0, 1, 2, 3].map(s => `<h4>${Replay.ST[s]} <button data-add="${s}">+ ход</button></h4>` + (r.streets[s]?.acts || []).map((a, i) =>
      `<div class="er" data-s="${s}" data-a="${i}"><select data-k="pos">${opt(poss, a.pos)}</select><select data-k="a">${opt(ACTS, a.a)}</select>${inp('v', a.v, 72)}
       <label class="ck"><input type="checkbox" data-k="ai" ${a.ai ? 'checked' : ''}>олл-ин</label><button class="btn-ghost" data-del title="Убрать ход">${ico('x')}</button></div>`).join('')).join('') +
    `<p class="hintline">Карты пишите латиницей: Kd 10h 6s (s ♠, h ♥, d ♦, c ♣) или значками.</p>`;
}
const numV = t => { const v = parseFloat(String(t).replace(/\s/g, '').replace(',', '.')); return isFinite(v) ? v : null; };
$('#rpForm').onchange = e => {
  const k = e.target.dataset.k, row = e.target.closest('.er'); if (!k) return;
  const r = RP.r, v = e.target.type === 'checkbox' ? e.target.checked : e.target.value.trim();
  if (row.dataset.pl != null) {
    const p = r.players[row.dataset.pl], old = p.pos;
    p[k] = k === 'stack' ? numV(v) : k === 'cards' ? Replay.parseCards(v) : k === 'pos' ? v.toUpperCase() : v;
    if (k === 'pos') { for (const s of r.streets) for (const a of s.acts) if (a.pos === old) a.pos = p.pos; for (const w of r.win) if (w.pos === old) w.pos = p.pos; }
  } else if (row.dataset.w != null) r.win[row.dataset.w][k] = k === 'v' ? numV(v) || 0 : v;
  else if (row.dataset.s != null) { const a = r.streets[row.dataset.s].acts[row.dataset.a]; a[k] = k === 'v' ? numV(v) : v; if (k === 'a' && (v === 'fold' || v === 'check')) a.v = null; }
  else if (k === 'board') r.board = Replay.parseCards(v); else r[k] = numV(v) || 0;
  saveEdit();
};
$('#rpForm').onclick = e => {
  const add = e.target.closest('[data-add]'), del = e.target.closest('[data-del]');
  if (add) { const s = RP.r.streets[add.dataset.add]; s.acts.push({ pos: s.acts.at(-1)?.pos || RP.r.players[0].pos, a: 'fold', v: null, ai: false }); saveEdit(); }
  if (del) { const w = del.closest('.er').dataset; RP.r.streets[w.s].acts.splice(w.a, 1); saveEdit(); }
};
$('#rpForm').onkeydown = e => { if (e.key !== 'Escape') e.stopPropagation(); };
async function saveEdit() {
  const y = $('#rpForm').scrollTop; build(RP.i); $('#rpForm').scrollTop = y;
  if (!await api.replaySave(RP.id, RP.r)) toast('Не удалось сохранить исправление');
}

/* ---------- кнопки ---------- */
$('#rpClose').onclick = closeReplay;
$('#rpFull').onclick = () => { const on = !$('#rp').classList.contains('full'); if (!on && RP.edit) $('#rpEdit').click(); setFull(on); };
$('#rpEdit').onclick = () => { RP.edit = !RP.edit; stopPlay(); if (RP.edit) setFull(true); build(RP.i); $('#rpEdit').classList.toggle('on', RP.edit); };
$('#rpShotBtn').onclick = () => { if ($('#rp').classList.contains('full')) $('#rp').classList.toggle('shot'); else closeReplay(); };
$('#rpAgain').onclick = async () => {
  const k = await api.replayKey(), precise = k.has && RP.x.issues.length > 0;
  if (!confirm('Прочитать скриншот заново? Ваши исправления в этой раздаче пропадут.' + (precise ? '\n\nРаз в прошлый раз не всё сошлось, прочитает самая точная модель — это около 5 центов.' : ''))) return;
  const id = RP.id; closeReplay();
  if (!k.can && !await askKey()) return;
  readShot(id, precise);
};
$('#rpFirst').onclick = () => { stopPlay(); go(0); };
$('#rpPrev').onclick = () => { stopPlay(); go(RP.i - 1); };
$('#rpNext').onclick = () => { stopPlay(); go(RP.i + 1); };
$('#rpLast').onclick = () => { stopPlay(); go(1e9); };
$('#rpPlay').onclick = togglePlay;
$('#rpRange').oninput = e => { stopPlay(); go(+e.target.value); };
$('#rpSt').onclick = e => { const b = e.target.closest('button'); if (b) { stopPlay(); go(RP.x.frames.findIndex(f => f.st === +b.dataset.s)); } };
document.addEventListener('keydown', e => {
  if ($('#rp').hidden || !$('#rk').hidden || !$('#setup').hidden || lbList) return;
  const k = e.key;
  if (k !== 'Escape' && e.target.matches?.('input:not([type=range]):not([type=checkbox]), select, textarea')) return;
  e.stopImmediatePropagation();
  if (k === 'Escape') { if ($('#rp').classList.contains('full') && !$('#rpFull').hidden) $('#rpFull').click(); else closeReplay(); }
  else if (k === 'ArrowRight' || k === 'ArrowDown') $('#rpNext').onclick();
  else if (k === 'ArrowLeft' || k === 'ArrowUp') $('#rpPrev').onclick();
  else if (k === ' ') togglePlay();
  else if (k === 'Home') $('#rpFirst').onclick();
  else if (k === 'End') $('#rpLast').onclick();
  else return;
  e.preventDefault();
}, true);
