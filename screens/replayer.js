/* Окно реплеера: стол, ходы, кнопки, исправление прочитанного. Движок — replay.js, чтение скриншота — read.cjs (главный процесс).
   Подключается после основного скрипта окна: пользуется $, api, me, H, hands, esc, ico, toast. */
'use strict';
const RP = { id: null, r: null, x: null, i: 0, timer: null, view: localStorage.getItem('rpView'), busy: new Set(), wait: new Set() };
const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' };
const cardH = (c, cls = '') => Replay.okCard(c) ? `<span class="cd ${'hd'.includes(c[1]) ? 'red' : ''} ${cls}"><b>${c[0] === 'T' ? '10' : c[0]}</b><i>${SUIT[c[1]]}</i></span>` : `<span class="cd back ${cls}"></span>`;
const low = t => t[0].toLowerCase() + t.slice(1);

/* ---------- кнопка на раздаче ---------- */
function drawReplayBtn(h, el) {
  const mine = h.author === me.id, st = RP.busy.has(h.id) ? 'busy' : h.replay ? 'has' : RP.wait.has(h.id) ? 'wait' : mine ? 'new' : '';
  if (el._rp === st) return;
  el._rp = st; el.querySelector('.rpb')?.remove();
  if (!st) return;
  const b = document.createElement('button');
  b.className = 'rpb ' + st;
  b.innerHTML = ico('play') + (st === 'busy' ? 'Читаю скриншот…' : st === 'wait' ? 'Ждёт чтения у друга' : 'Проиграть раздачу');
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
  if (a.wait) return toast('Скриншот прочитает программа друга, обычно за минуту. Если она закрыта — когда откроется');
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
/* реплеер один на всю программу: стоит в карточке раздачи вместо скриншота или, если тесно, занимает всё окно */
const cardOf = id => document.querySelector('.hand[data-id="' + id + '"]');
function openReplay(id) {
  const h = H(id); if (!h?.replay) return;
  if (RP.id) closeReplay();
  RP.id = id; RP.r = h.replay;
  $('#rpTitle').textContent = h.title || RP.r.title || 'Раздача #' + numOf(h);
  $('#rpAgain').style.display = h.author === me.id && !h.stream ? '' : 'none';
  $('#rp').hidden = false;
  const small = tight(cardOf(id));
  setFull(small);
  build(0);
  if (!small) cardOf(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
/* столу в карточке тесно (маленькое окно или рядом открыт комментарий) — реплеер занимает всё окно программы */
const tight = el => !!RP.rg || !el || el.clientWidth < 640 || innerHeight < 640;
let rpWinW = innerWidth, rpWinH = innerHeight;
new ResizeObserver(() => {
  const win = innerWidth !== rpWinW || innerHeight !== rpWinH; rpWinW = innerWidth; rpWinH = innerHeight;
  if (!RP.id) return;
  const el = cardOf(RP.id), small = tight(el), full = $('#rp').classList.contains('full');
  if (full === small) return;
  if (full) return setFull(false);                 // места снова хватает — обратно в ленту
  if (win) setFull(true); else closeReplay();      // окно уменьшили — на всё окно; открыли комментарий — вернуть скриншот
}).observe($('#feed'));
function setFull(on) {
  const rp = $('#rp'), el = cardOf(RP.id);
  rp.classList.toggle('full', on);
  if (on) document.body.append(rp); else el.insertBefore(rp, el.querySelector('.cap'));
  el?.classList.toggle('playing', !on);
}
function closeReplay() {
  stopPlay();
  document.querySelector('.hand.playing')?.classList.remove('playing');
  rgClose();
  document.body.append($('#rp'));       // карточку могут удалить — реплеер должен остаться
  $('#rp').hidden = true; $('#rp').classList.remove('full'); RP.id = null;
}
function build(i) {
  RP.x = Replay.run(RP.r, RP.view);
  $('#rpSeats').classList.toggle('conv', !!RP.x.size);
  $('#rpSeats').title = !RP.x.size ? '' : RP.x.view === 'bb' ? 'Нажмите на игрока — показать в фишках' : 'Нажмите на игрока — показать в блайндах';
  $('#rpWarn').hidden = !RP.x.issues.length;
  $('#rpWarn').innerHTML = '<b>Проверьте раздачу:</b> ' + RP.x.issues.map(esc).join('; ') + '.';
  drawSeats();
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

/* клик по боксу игрока: фишки ↔ блайнды на всём столе; размер блайнда не написан — клик ничего не делает */
$('#rpSeats').onclick = e => {
  if (!RP.x?.size || !e.target.closest('.seat')) return;
  RP.view = RP.x.view === 'bb' ? 'chips' : 'bb'; localStorage.setItem('rpView', RP.view);
  build(RP.i);
};

/* ---------- стол ---------- */
function drawSeats() {
  const P = RP.r.players, n = P.length, me0 = Math.max(0, P.findIndex(p => p.hero));   // герой всегда внизу, с кого бы ни начиналась запись
  $('#rpSeats').innerHTML = P.map((p, i) => {
    const a = Math.PI / 2 + (i - me0) * 2 * Math.PI / n, cx = Math.cos(a), cy = Math.sin(a);
    const at = (kx, ky) => `left:${(50 + cx * kx).toFixed(2)}%;top:${(50 + cy * ky).toFixed(2)}%`;
    return `<div class="seat ${p.hero ? 'hero' : ''} ${cy < -.45 ? 'up ' + (cx > .05 ? 'r' : 'l') : ''}" data-p="${i}" style="${at(41, 38)}"><div class="cards"></div>
        <div class="plate">${p.pos === 'BTN' ? '<i class="dbtn" title="Баттон">D</i>' : ''}${p.bounty > 0 ? `<span class="bty" title="Баунти игрока">${esc(RP.r.bountyCur || '$')}${String(+p.bounty).replace('.', ',')}</span>` : ''}<div class="nm">${esc(p.name || p.pos)}</div><div class="st"></div></div><span class="ps">${esc(p.pos)}</span></div>
      <div class="chip-bet" data-b="${i}" style="${at(25, 21)}"></div>`;
  }).join('');
}
/* герою ставят — рядом с ним: сколько шансов нужно для колла (с баунти, если он покрывает того, кого выбивает) */
function drawNeed(F) {
  const h = P_hero(), el = h >= 0 && $(`#rpSeats [data-p="${h}"]`); if (!el) return;
  let n = el.querySelector('.need'); if (!n) { n = document.createElement('div'); n.className = 'need'; el.append(n); }
  const fc = typeof rgFace === 'function' && RP.x?.size !== 0 ? rgFace(RP.i) : null; if (!fc) { n.hidden = true; return; }
  const { bn, need } = rgNeed(fc); n.hidden = false;
  n.innerHTML = `Для колла нужно <b>${(need * 100).toFixed(1).replace('.', ',')}%</b><span>колл ${F(fc.call)} в банк ${F(fc.pot)}${bn > 0 ? ` и баунти ${F(bn)}` : ''}</span>`;
}
const P_hero = () => RP.r.players.findIndex(p => p.hero);
function drawFrame() {
  const f = RP.x.frames[RP.i], F = RP.x.F, P = RP.r.players, end = f.k === 'end';
  drawNeed(F);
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
  /* в банке — только собранное с прошлых улиц; ставки этой улицы лежат перед игроками, пока торги не кончились */
  $('#rpPot').innerHTML = `Банк <b>${F(f.pot)}</b>`;
  $('#rpPot').style.visibility = f.pot > 0 ? '' : 'hidden';
  $('#rpCap').textContent = Replay.ST[f.st] + (f.k === 'act' ? ' · ' + (P[f.p].name || P[f.p].pos) + ': ' + low(f.text) : f.k === 'back' ? ' · ' + low(f.text) : end ? ' · ' + f.text : '');
  $('#rpRange').max = RP.x.frames.length - 1; $('#rpRange').value = RP.i;
  if (RP.rg) rgDraw();
  document.querySelectorAll('#rpSt button').forEach(b => { const s = +b.dataset.s; b.disabled = !RP.x.frames.some(q => q.st === s); b.classList.toggle('on', s === f.st); });
}

/* ---------- кнопки ---------- */
$('#rpBack').onclick = closeReplay;
$('#rpAgain').onclick = async () => {
  const k = await api.replayKey(), precise = k.has && RP.x.issues.length > 0;
  if (!confirm('Прочитать скриншот заново?' + (precise ? '\n\nРаз в прошлый раз не всё сошлось, прочитает самая точная модель — это около 5 центов.' : ''))) return;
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
  if (k === 'Escape') { if (RP.rg) rgToggle(false); else closeReplay(); }
  else if (k === 'ArrowRight' || k === 'ArrowDown') $('#rpNext').onclick();
  else if (k === 'ArrowLeft' || k === 'ArrowUp') $('#rpPrev').onclick();
  else if (k === ' ') togglePlay();
  else if (k === 'Home') $('#rpFirst').onclick();
  else if (k === 'End') $('#rpLast').onclick();
  else return;
  e.preventDefault();
}, true);
