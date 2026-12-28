'use strict';
// Переводчики историй новых румов в формат PokerStars (его читает парсер Backing, сам парсер не меняем).
//  • WPN (текст «Game Hand #… - Tournament #… - Holdem(No Limit) - Level 3 (450.00/900.00)- дата UTC»)
//  • iPoker / RedStar (XML: <general> сессии, <game gamecode> с <players> и <round>)
// Заголовок раздачи получает префикс рума («WPN Hand #», «iPoker Hand #»), по нему roomOf отличает румы.
// Раздачи, которые не удалось перевести (не холдем, кэш, нет кнопки), пропускаются — функции возвращают null.

const num = (x) => { const v = parseFloat(String(x == null ? '' : x).replace(/,/g, '')); return isFinite(v) ? v : 0; };
const fmt = (v) => { const r = Math.round(v * 100) / 100; return String(r); };

// ---------------- WPN ----------------
// fp — путь файла внутри архива: «2607-WPN-HL-954Mb/$109/$109__Freezeout/WPN-HL-109 (10).txt» — бай-ин и формат
// турнира есть только там (в заголовке раздачи WPN их нет), переносим в название турнира.
function wpnToPS(t, fp) {
  const lines = t.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  // «Holdem(No Limit)» — архивы базы, «Holdem (No Limit)» — выгрузка клиента WPN (раздачи владельца, 23.11.2026)
  const h = /^Game Hand #(\d+) - Tournament #(\d+) - Holdem\s*\(No Limit\) - Level (\d+) \(([\d.,]+)\/([\d.,]+)\)\s*- (.+)$/.exec(lines[0]);
  if (!h) return null;
  const tb = /^Table '(.*)' (\d+)-max Seat #(\d+) is the button$/.exec(lines[1] || '');
  if (!tb) return null;
  const out = [];
  const bm = /[$€£]\s?([\d.]+)/.exec(fp || ''), km = /(Knockout|Freezeout|Mystery|Bounty|PKO|Turbo|Hyper)/i.exec(fp || '');
  out.push(`WPN Hand #${h[1]}: Tournament #${h[2]}, ${bm ? '$' + bm[1] + ' ' : ''}WPN${km ? ' ' + km[1] : ''} Hold'em No Limit - Level ${h[3]} (${fmt(num(h[4]))}/${fmt(num(h[5]))}) - ${h[6].replace(/\s*UTC$/, ' UTC')}`);
  out.push(`Table '${h[2]} ${tb[1]}' ${tb[2]}-max Seat #${tb[3]} is the button`);
  const nicks = [];
  let i = 2;
  for (; i < lines.length; i++) {
    // «Seat 8: realwork (1784.00) is sitting out» — сидит без игры, но в раздаче (ставит анте) — место читаем
    const m = /^Seat (\d+): (.+?) \(([\d.,]+)\)(?:\s+is sitting out)?\s*$/.exec(lines[i]);
    if (!m && /^Seat \d+: .+ will be allowed to play after the button\s*$/.test(lines[i])) continue; // ждёт баттона — в раздаче нет
    if (!m) break;
    nicks.push(m[2]);
    out.push(`Seat ${m[1]}: ${m[2]} (${fmt(num(m[3]))} in chips)`);
  }
  if (!nicks.length) return null;
  const byLen = nicks.slice().sort((a, b) => b.length - a.length);
  const who = (l) => { for (const n of byLen) if (l.startsWith(n + ' ') || l.startsWith(n + ':')) return n; return null; };
  let pot = 0, inSum = false, hasU = false; const wins = [];
  // вложения игроков — чтобы вернуть неуравненную ставку, если в истории нет строки «Uncalled bet» (WPN, август 2026)
  const invW = {}, curW = {}; const addW = (n, v) => { invW[n] = (invW[n] || 0) + v; };
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (/^\*\*\* SUMMARY \*\*\*/.test(l)) { inSum = true; continue; }
    if (inSum) {
      const m = /^Total pot ([\d.,]+)/.exec(l);
      if (m) { pot = num(m[1]); continue; }
      const w = /^Seat \d+: .*?\b(?:won|collected) \(?([\d.,]+)/.exec(l), n = w && who(l.replace(/^Seat \d+: /, ''));
      if (w && n) wins.push(`${n} collected ${fmt(num(w[1]))} from pot`);
      continue;
    }
    if (/^\*\*\* /.test(l)) { out.push(l); if (/FLOP|TURN|RIVER/.test(l)) for (const k in curW) curW[k] = 0; continue; }
    if (/^(Main pot|Side pot)/.test(l)) continue;
    let m;
    if ((m = /^Uncalled bet \(([\d.,]+)\) returned to (.+)$/.exec(l))) { hasU = true; out.push(`Uncalled bet (${fmt(num(m[1]))}) returned to ${m[2]}`); continue; }
    // карты героя (есть в выгрузке клиента, в архивах базы — нет)
    if ((m = /^Dealt to (.+?) \[([^\]]+)\]/.exec(l))) { if (nicks.indexOf(m[1]) >= 0) out.push(`Dealt to ${m[1]} [${m[2].trim()}]`); continue; }
    const n = who(l); if (!n) continue;
    const r = l.slice(n.length).replace(/^:?\s*/, '');
    const ai = /and is all-in\s*$/.test(r) ? ' and is all-in' : '';
    if ((m = /^posts ante ([\d.,]+)/.exec(r))) { out.push(`${n}: posts the ante ${fmt(num(m[1]))}`); addW(n, num(m[1])); }
    else if ((m = /^posts the (small|big) blind ([\d.,]+)/.exec(r))) { out.push(`${n}: posts ${m[1]} blind ${fmt(num(m[2]))}`); addW(n, num(m[2])); curW[n] = (curW[n] || 0) + num(m[2]); }
    else if (/^folds/.test(r)) out.push(`${n}: folds`);
    else if (/^checks/.test(r)) out.push(`${n}: checks`);
    else if ((m = /^calls ([\d.,]+)/.exec(r))) { out.push(`${n}: calls ${fmt(num(m[1]))}${ai}`); addW(n, num(m[1])); curW[n] = (curW[n] || 0) + num(m[1]); }
    else if ((m = /^bets ([\d.,]+)/.exec(r))) { out.push(`${n}: bets ${fmt(num(m[1]))}${ai}`); addW(n, num(m[1])); curW[n] = (curW[n] || 0) + num(m[1]); }
    else if ((m = /^raises ([\d.,]+) to ([\d.,]+)/.exec(r))) { out.push(`${n}: raises ${fmt(num(m[1]))} to ${fmt(num(m[2]))}${ai}`); addW(n, num(m[2]) - (curW[n] || 0)); curW[n] = num(m[2]); }
    else if ((m = /^shows \[(.+?)\]/.exec(r))) out.push(`${n}: shows [${m[1]}]`);
  }
  if (!inSum || !wins.length) return null;
  // возврат — только если вложено больше, чем «Total pot» (в раздачах без колла WPN большой блайнд не возвращает)
  if (!hasU) { const o = Object.entries(invW).sort((a, b) => b[1] - a[1]), tot = o.reduce((a, x) => a + x[1], 0), d = Math.min(tot - pot, o.length >= 2 ? o[0][1] - o[1][1] : 0); if (d > 0.005) out.push(`Uncalled bet (${fmt(d)}) returned to ${o[0][0]}`); }
  const won = wins.reduce((a, x) => a + num(/collected ([\d.]+)/.exec(x)[1]), 0);
  return out.concat(wins, ['*** SUMMARY ***', `Total pot ${fmt(pot)} | Rake ${fmt(Math.max(0, pot - won))}`]).join('\n');
}

// ---------------- iPoker XML ----------------
const SUIT = { S: 's', H: 'h', D: 'd', C: 'c' };
function card(c) { const m = /^([SHDC])(10|[2-9TJQKA])$/i.exec(c.trim()); if (!m) return null; return (m[2] === '10' ? 'T' : m[2].toUpperCase()) + SUIT[m[1].toUpperCase()]; }
function cards(s) { const a = String(s).trim().split(/\s+/).map(card); return a.every(Boolean) ? a : null; }
const tag = (s, name) => { const m = new RegExp('<' + name + '>([^<]*)</' + name + '>').exec(s); return m ? m[1].trim() : ''; };
const attrs = (s) => { const o = {}; s.replace(/(\w+)="([^"]*)"/g, (_, k, v) => { o[k] = v; return ''; }); return o; };
const unesc = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

// sess — данные <general> сессии: {code, name, buyin, size, hero}
function ipokerGameToPS(g, sess) {
  const code = (/gamecode="(\d+)"/.exec(g) || [])[1]; if (!code || !sess.code) return null;
  const gen = (/<general>([\s\S]*?)<\/general>/.exec(g) || [])[1] || '';
  let sb = num(tag(gen, 'smallblind')), bb = num(tag(gen, 'bigblind'));
  // в выгрузках hm3-pt4 блайндов в <general> нет — берём из постов малого/большого блайнда
  if (!bb) { const b = /<action\b[^>]*\btype="2"[^>]*>/.exec(g), s1 = /<action\b[^>]*\btype="1"[^>]*>/.exec(g); bb = b ? num(attrs(b[0]).sum) : 0; sb = s1 ? num(attrs(s1[0]).sum) : bb / 2; }
  if (!bb) return null;
  let date = tag(gen, 'startdate'); const dm = /^(\d\d)-(\d\d)-(\d{4})(.*)$/.exec(date);
  date = dm ? dm[3] + '/' + dm[2] + '/' + dm[1] + dm[4] : date.replace(/-/g, '/');
  const pl = [];
  gen.replace(/<player\b([^>]*)\/?>/g, (_, a) => { const o = attrs(a); pl.push({ seat: +o.seat, name: unesc(o.name), chips: num(o.chips), dealer: o.dealer === '1', win: num(o.win), bet: num(o.bet) }); return ''; });
  if (pl.length < 2) return null;
  let btn = pl.find(p => p.dealer);
  // пустой баттон (dealer нет ни у кого, ≈5% раздач): баттон — последний перед малым блайндом (29.12.2026)
  if (!btn) { const a = /<action\b[^>]*\btype="1"[^>]*>/.exec(g), n1 = a && unesc(attrs(a[0]).player), o = pl.slice().sort((x, y) => x.seat - y.seat), i = o.findIndex(p => p.name === n1); if (i < 0) return null; btn = o.length === 2 ? o[i] : o[(i - 1 + o.length) % o.length]; }
  if (new Set(pl.map(p => p.name)).size !== pl.length) return null; // одинаковые ники (обезличенные «player») — раздачу не разобрать
  const stackOf = {}; pl.forEach(p => { stackOf[p.name] = p.chips; });
  const maxSeat = Math.max(...pl.map(p => p.seat));
  const size = Math.max(sess.size || 0, pl.length, maxSeat <= 10 ? 0 : maxSeat);
  const out = [];
  out.push(`iPoker Hand #${code}: Tournament #${sess.code}, ${sess.buyin} ${sess.name} Hold'em No Limit - Level 1 (${fmt(sb)}/${fmt(bb)}) - ${date}`);
  out.push(`Table '${sess.code} 1' ${size}-max Seat #${btn.seat} is the button`);
  pl.slice().sort((a, b) => a.seat - b.seat).forEach(p => out.push(`Seat ${p.seat}: ${p.name} (${fmt(p.chips)} in chips)`));
  const pocket = {}, board = {};
  const rounds = [];
  g.replace(/<round no="(\d+)">([\s\S]*?)<\/round>/g, (_, no, body) => { rounds.push({ no: +no, body }); return ''; });
  rounds.sort((a, b) => a.no - b.no);
  for (const r of rounds) {
    r.body.replace(/<cards\b([^>]*)>([^<]*)<\/cards>/g, (_, a, c) => {
      const o = attrs(a);
      if (o.type === 'Pocket') { const cc = cards(c); if (cc && o.player) pocket[unesc(o.player)] = cc; }
      else if (/Flop|Turn|River/.test(o.type)) { const cc = cards(c); if (cc) board[o.type] = cc; }
      return '';
    });
  }
  const inv = {}; pl.forEach(p => { inv[p.name] = 0; });
  let cur = {}, maxBet = 0, lastAggr = null, streetIdx = 0;
  const flush = () => { cur = {}; maxBet = 0; };
  const names = ['', 'FLOP', 'TURN', 'RIVER'];
  let heroDealt = false, allBoard = [];
  for (const r of rounds) {
    if (r.no >= 2 && r.no <= 4) {
      // улица: проверка неуравненной ставки предыдущей улицы — у iPoker её нет отдельной строкой, считаем в конце
      flush(); streetIdx = r.no - 1;
      const bc = r.no === 2 ? board.Flop : r.no === 3 ? board.Turn : board.River;
      if (!bc) return null;
      if (r.no === 2) { out.push(`*** FLOP *** [${bc.join(' ')}]`); allBoard = bc.slice(); }
      else { out.push(`*** ${names[streetIdx]} *** [${allBoard.join(' ')}] [${bc.join(' ')}]`); allBoard = allBoard.concat(bc); }
    }
    if (r.no === 1) {
      out.push('*** HOLE CARDS ***');
      if (sess.hero && pocket[sess.hero]) { out.push(`Dealt to ${sess.hero} [${pocket[sess.hero].join(' ')}]`); heroDealt = true; }
    }
    const acts = [];
    r.body.replace(/<action\b([^>]*)\/?>/g, (_, a) => { const o = attrs(a); acts.push({ no: +o.no, p: unesc(o.player), sum: num(o.sum), type: +o.type }); return ''; });
    acts.sort((a, b) => a.no - b.no);
    for (const a of acts) {
      if (inv[a.p] === undefined) return null;
      const c0 = cur[a.p] || 0;
      if (a.type === 15) { out.push(`${a.p}: posts the ante ${fmt(a.sum)}`); inv[a.p] += a.sum; continue; }
      if (a.type === 1 || a.type === 2) a.sum = Math.min(a.sum, Math.max(0, stackOf[a.p] - inv[a.p]));
      if (a.type === 1 || a.type === 2) {
        out.push(`${a.p}: posts ${a.type === 1 ? 'small' : 'big'} blind ${fmt(a.sum)}`);
        cur[a.p] = c0 + a.sum; inv[a.p] += a.sum; maxBet = Math.max(maxBet, cur[a.p]); continue;
      }
      if (a.type === 0) { out.push(`${a.p}: folds`); continue; }
      if (a.type === 4) { out.push(`${a.p}: checks`); continue; }
      if (a.type === 3 || a.type === 5 || a.type === 23 || a.type === 7) {
        // смысл поля sum (проверено по банку раздач): колл (3) и бет (5) — добавка; рейз (23) — сумма «до» на этой улице;
        // олл-ин (7) — неоднозначно, поэтому «до» считаем от стека: всё, что осталось у игрока
        const chips = stackOf[a.p];
        let tot = a.type === 23 ? Math.max(a.sum, c0) : a.type === 7 ? c0 + Math.max(0, chips - inv[a.p]) : c0 + a.sum;
        if (a.type !== 7 && inv[a.p] + (tot - c0) > chips) tot = c0 + Math.max(0, chips - inv[a.p]);
        const add = tot - c0, ai = a.type === 7 || inv[a.p] + add >= chips ? ' and is all-in' : '';
        cur[a.p] = tot; inv[a.p] += add;
        a.sum = add;
        if (a.type === 3 || (a.type === 7 && tot <= maxBet)) out.push(`${a.p}: calls ${fmt(a.sum)}${ai}`);
        else if (maxBet === 0) { out.push(`${a.p}: bets ${fmt(a.sum)}${ai}`); maxBet = tot; lastAggr = a.p; }
        else if (a.type === 5 && r.no >= 2 && maxBet === 0) { out.push(`${a.p}: bets ${fmt(a.sum)}${ai}`); maxBet = tot; }
        else { out.push(`${a.p}: raises ${fmt(tot - maxBet)} to ${fmt(tot)}${ai}`); maxBet = tot; lastAggr = a.p; }
        continue;
      }
      // прочие коды (сидит без игры, время и т.п.) пропускаем
    }
  }
  // неуравненная часть: вложено больше всех и выше второго по вложению
  const order = Object.keys(inv).sort((a, b) => inv[b] - inv[a]);
  if (order.length >= 2 && inv[order[0]] > inv[order[1]] + 1e-9) {
    const d = inv[order[0]] - inv[order[1]];
    out.push(`Uncalled bet (${fmt(d)}) returned to ${order[0]}`); inv[order[0]] -= d;
  }
  // вскрытия: карты известны у игроков, кроме сброшенных раньше; показываем у тех, кто дошёл до конца
  const folded = new Set(); g.replace(/<action\b([^>]*)\/?>/g, (_, a) => { const o = attrs(a); if (o.type === '0') folded.add(unesc(o.player)); return ''; });
  const live = pl.filter(p => !folded.has(p.name));
  if (live.length >= 2) {
    out.push('*** SHOW DOWN ***');
    for (const p of live) if (pocket[p.name] && !(heroDealt && p.name === sess.hero && false)) out.push(`${p.name}: shows [${pocket[p.name].join(' ')}]`);
  }
  let pot = 0; Object.values(inv).forEach(v => { pot += v; });
  for (const p of pl) if (p.win > 0) out.push(`${p.name} collected ${fmt(p.win)} from pot`);
  out.push('*** SUMMARY ***');
  const won = pl.reduce((s, p) => s + p.win, 0);
  out.push(`Total pot ${fmt(pot)} | Rake ${fmt(Math.max(0, pot - won))}`);
  return out.join('\n');
}

// Разбор XML-текста: сессии (<general> верхнего уровня) и игры. Возвращает массив PS-текстов.
// st — объект состояния между кусками одного файла (сессия из <general> остаётся для следующих игр)
function ipokerXmlToPS(xml, onHand, st) {
  st = st || {}; let sess = st.sess || { code: '', name: '', buyin: '', size: 0, hero: '' };
  const re = /<general>(?:(?!<\/general>)[\s\S])*?<tournamentcode>[\s\S]*?<\/general>|<game\b[\s\S]*?<\/game>/g;
  let m, k = 0;
  while ((m = re.exec(xml))) {
    const s = m[0];
    if (s.startsWith('<general>') && s.indexOf('<players>') < 0) {
      const gt = tag(s, 'gametype');
      sess = st.sess = { code: tag(s, 'tournamentcode'), name: unesc(tag(s, 'tournamentname')).replace(/[\r\n]+/g, ' '), buyin: unesc(tag(s, 'buyin')).replace(/\s+/g, ''), size: num(tag(s, 'tablesize')), hero: unesc(tag(s, 'nickname')), ok: /holdem/i.test(gt) && /NL|no ?limit/i.test(gt) };
      continue;
    }
    if (!sess.ok) continue;
    const t = ipokerGameToPS(s, sess);
    if (t) { k++; onHand(t); }
  }
  return k;
}


// ---------- Chico (BetOnline / Tiger Gaming, 20.11.2026) ----------
// Выгрузка уже в формате PokerStars, но: номер турнира шестнадцатеричный («8b1-d196c7»), уровня в заголовке нет
// («Level (3000/6000)»), формат турнира — только в папке архива («$109__Freezeout»). Столы — «CHC_…».
// Раздачи с обычными столами PokerStars (не CHC_) в архивах Chico — не берём (null): их рум другой.
function chicoToPS(t, fp) {
  const m = /^\s*PokerStars Hand #(\d+): Tournament #([0-9a-f]+)-?([0-9a-f]*), (.*?) Hold'em No Limit - Level \(([^)]*)\)(.*)$/m.exec(t);
  if (!m || !/^Table 'CHC_/m.test(t)) return null;
  const tid = parseInt(m[2] + m[3], 16); if (!isFinite(tid)) return null;
  const km = /(Knockout|Freezeout|Mystery|Bounty|PKO|Turbo|Hyper)/i.exec(fp || '');
  const head = `Chico Hand #${m[1]}: Tournament #${tid}, ${m[4]} Chico${km ? ' ' + km[1] : ''} Hold'em No Limit - Level I (${m[5]})${m[6]}`;
  return t.replace(/^\s*PokerStars Hand #[^\n]*/, head).trim();
}

// ---------- 888poker (20.11.2026) ----------
// Суммы в квадратных скобках — ДОБАВКА на этой улице и у коллов, и у бетов, и у рейзов (проверено по банку:
// «raises [19213]» у ББ с 700 вложенными = всё до 19913). Возврат неуравненной части не пишется — считаем сами.
// Карты: «[ 9d, 9s ]». Дата «28 02 2025 21:01:02». Формат турнира — по папке архива («$11/Freezeout»).
const why888 = (w) => { e888ToPS.why = w; return null; };
function e888ToPS(t, fp) {
  const L = t.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let i = 0; while (i < L.length && !/^#Game No/.test(L[i])) i++;
  const gm = /^#Game No : (\d+)/.exec(L[i] || ''); if (!gm) return why888('нет #Game No');
  const bl = /^([\d,.]+)\/([\d,.]+) Blinds No Limit Holdem - \*\*\* (\d\d) (\d\d) (\d{4}) ([\d:]+)/.exec(L[i + 2] || ''); if (!bl) return why888('строка блайндов');
  const tm = /^Tournament #(\d+) (.*?) - Table #(\d+) (\d+) Max/.exec(L[i + 3] || ''); if (!tm) return why888('строка турнира');
  const bt = /^Seat (\d+) is the button/.exec(L[i + 4] || ''); if (!bt) return why888('строка баттона');
  const km = /(Knockout|Freezeout|Mystery|Bounty|PKO|Turbo|Hyper)/i.exec(fp || '');
  const buyin = tm[2].replace(/\s*\+\s*/g, '+');
  const out = [`888 Hand #${gm[1]}: Tournament #${tm[1]}, ${buyin} 888${km ? ' ' + km[1] : ''} Hold'em No Limit - Level I (${fmt(num(bl[1]))}/${fmt(num(bl[2]))}) - ${bl[5]}/${bl[4]}/${bl[3]} ${bl[6]} UTC`,
    `Table '${tm[1]} ${tm[3]}' ${tm[4]}-max Seat #${bt[1]} is the button`];
  const pl = [], stack = {}, inv = {};
  let k = i + 5; if (/^Total number of players/.test(L[k] || '')) k++;
  for (; k < L.length; k++) { const m = /^Seat (\d+): (.+?) \( ([\d,.]+) \)$/.exec(L[k]); if (!m) break; pl.push(m[2]); stack[m[2]] = num(m[3]); inv[m[2]] = 0; out.push(`Seat ${m[1]}: ${m[2]} (${fmt(num(m[3]))} in chips)`); }
  if (pl.length < 2) return why888('мало игроков');
  const nick = (l) => { let best = null; for (const p of pl) if (l.startsWith(p + ' ') && (!best || p.length > best.length)) best = p; return best; };
  const cards = (s) => s.replace(/[\[\]]/g, '').split(',').map(x => x.trim()).filter(Boolean).join(' ');
  let cur = {}, maxBet = 0, board = [], shows = [], coll = [], folded = new Set(), sum = false;
  const left = (p) => stack[p] - inv[p];
  for (; k < L.length; k++) {
    const l = L[k];
    if (/^#Game No/.test(l)) break; // следующая раздача (склейка файлов)
    if (/^\*\* Dealing down cards \*\*/.test(l)) { out.push('*** HOLE CARDS ***'); continue; }
    let m;
    if ((m = /^\*\* Dealing (flop|turn|river) \*\* (\[.*\])/.exec(l))) {
      const c = cards(m[2]).split(' '); cur = {}; maxBet = 0;
      if (m[1] === 'flop') { board = c; out.push(`*** FLOP *** [${c.join(' ')}]`); }
      else { out.push(`*** ${m[1].toUpperCase()} *** [${board.join(' ')}] [${c.join(' ')}]`); board = board.concat(c); }
      continue;
    }
    if (/^\*\* Summary \*\*/.test(l)) { sum = true; continue; }
    if ((m = /^Dealt to (.+?) (\[.*\])$/.exec(l))) { out.push(`Dealt to ${m[1]} [${cards(m[2])}]`); continue; }
    const p = nick(l); if (!p) continue;
    const r = l.slice(p.length + 1), a = (m = /\[\s*([\d,.]+)\s*\]/.exec(r)) ? num(m[1]) : 0;
    if (sum) {
      if (/^shows /.test(r)) shows.push(`${p}: shows [${cards(r.slice(6))}]`);
      else if (/^collected /.test(r)) coll.push([p, a]);
      continue;
    }
    if (/^posts ante/.test(r)) { const x = Math.min(a, left(p)); inv[p] += x; out.push(`${p}: posts the ante ${fmt(x)}`); continue; }
    if (/^posts (small|big) blind/.test(r)) { const x = Math.min(a, left(p)); inv[p] += x; cur[p] = (cur[p] || 0) + x; maxBet = Math.max(maxBet, cur[p]); out.push(`${p}: posts ${/small/.test(r) ? 'small' : 'big'} blind ${fmt(x)}`); continue; }
    if (/^folds/.test(r)) { folded.add(p); out.push(`${p}: folds`); continue; }
    if (/^checks/.test(r)) { out.push(`${p}: checks`); continue; }
    if (/^(calls|bets|raises)/.test(r)) {
      const x = Math.min(a, left(p)); if (x <= 0 && !/^calls/.test(r)) return why888('ставка без суммы');
      const c0 = cur[p] || 0, tot = c0 + x; inv[p] += x; cur[p] = tot;
      const ai = left(p) <= 1e-9 ? ' and is all-in' : '';
      if (/^calls/.test(r) || tot <= maxBet) out.push(`${p}: calls ${fmt(x)}${ai}`);
      else if (maxBet === 0) { out.push(`${p}: bets ${fmt(x)}${ai}`); maxBet = tot; }
      else { out.push(`${p}: raises ${fmt(tot - maxBet)} to ${fmt(tot)}${ai}`); maxBet = tot; }
      continue;
    }
  }
  // неуравненная часть: вложено больше всех и выше второго
  const order = pl.slice().sort((x, y) => inv[y] - inv[x]);
  let unc = 0;
  if (inv[order[0]] > inv[order[1]] + 1e-9) { unc = inv[order[0]] - inv[order[1]]; out.push(`Uncalled bet (${fmt(unc)}) returned to ${order[0]}`); inv[order[0]] -= unc; }
  if (shows.length) { out.push('*** SHOW DOWN ***'); out.push(...shows); }
  let pot = 0; for (const p of pl) pot += inv[p];
  let won = coll.reduce((s2, x) => s2 + x[1], 0);
  const tol = Math.max(2, pot * 0.001);
  // выгрузки 888 с конца 2025: «collected» включает возврат неуравненной ставки — вычитаем его у того, кому вернули
  if (unc > 0 && Math.abs(won - pot) > tol && Math.abs(won - pot - unc) <= tol) {
    const c = coll.find(x => x[0] === order[0]); if (c && c[1] >= unc - 1e-9) { c[1] -= unc; won -= unc; }
    for (let q = coll.length - 1; q >= 0; q--) if (coll[q][1] <= 1e-9) coll.splice(q, 1);
  }
  if (!coll.length || Math.abs(won - pot) > tol) return why888('банк не сходится'); // банк не сходится — раздачу не берём
  for (const [p2, x] of coll) out.push(`${p2} collected ${fmt(x)} from pot`);
  out.push('*** SUMMARY ***', `Total pot ${fmt(pot)} | Rake 0`);
  if (board.length) out.push(`Board [${board.join(' ')}]`);
  return out.join('\n');
}

// ---------- Winamax (23.11.2026, раздачи владельца) ----------
// «Winamax Poker - Tournament "ИМЯ" buyIn: 45€ + 5€ level: 18 - HandId: #A-B-C - Holdem no limit (анте/SB/BB) - дата UTC»,
// «Table: 'ИМЯ(номер турнира)#стол' 6-max (real money) Seat #1 is the button», места «(стек, 72€ bounty)»,
// «X posts ante 2500» (без двоеточия), улицы «*** PRE-FLOP ***», «*** TURN *** [..][..]» (без пробела), «No rake».
// Строки «Uncalled bet» у Winamax нет: «collected» включает неуравненную часть — банк и выигрыши всё равно сходятся.
function wnmxToPS(t) {
  const L = t.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const h = /^Winamax Poker - Tournament "(.*)" buyIn: ([^ ]+) \+ ([^ ]+)(?: \+ ([^ ]+))? level: (\d+) - HandId: #([\d-]+) - Holdem no limit \(([\d.]+)\/([\d.]+)\/([\d.]+)\) - (.+)$/.exec(L[0] || '');
  if (!h) return null;
  const tb = /^Table: '(.*)\((\d+)\)#(\d+)' (\d+)-max .*Seat #(\d+) is the button/.exec(L[1] || ''); if (!tb) return null;
  const eur = (s) => { const v = num(String(s).replace(/[€$£]/g, '')); return '€' + fmt(v); };
  const buy = [h[2], h[3], h[4]].filter(Boolean).map(eur).join('+');
  const hid = h[6].replace(/-/g, '');
  const out = [`Winamax Hand #${hid}: Tournament #${tb[2]}, ${buy} EUR ${h[1]} Hold'em No Limit - Level ${h[5]} (${fmt(num(h[8]))}/${fmt(num(h[9]))}) - ${h[10].replace(/\s*UTC$/, ' UTC')}`,
    `Table '${tb[2]} ${tb[3]}' ${tb[4]}-max Seat #${tb[5]} is the button`];
  const nicks = []; let i = 2;
  for (; i < L.length; i++) {
    const m = /^Seat (\d+): (.+?) \(([\d.]+)(?:, ([\d.]+)€ bounty)?\)\s*$/.exec(L[i]); if (!m) break;
    nicks.push(m[2]); out.push(`Seat ${m[1]}: ${m[2]} (${fmt(num(m[3]))} in chips${m[4] ? ', €' + fmt(num(m[4])) + ' bounty' : ''})`);
  }
  if (nicks.length < 2) return null;
  const byLen = nicks.slice().sort((a, b) => b.length - a.length);
  const who = (l) => { for (const n of byLen) if (l.startsWith(n + ' ')) return n; return null; };
  let hole = false, sum = false, pot = null;
  for (; i < L.length; i++) {
    const l = L[i]; let m;
    if (/^\*\*\* SUMMARY \*\*\*/.test(l)) { sum = true; continue; }
    if (sum) { if ((m = /^Total pot ([\d.]+)/.exec(l))) pot = num(m[1]); continue; }
    if (/^\*\*\* ANTE\/BLINDS \*\*\*/.test(l)) continue;
    if (/^\*\*\* PRE-FLOP \*\*\*/.test(l)) { if (!hole) { out.push('*** HOLE CARDS ***'); hole = true; } continue; }
    if ((m = /^Dealt to (.+?) \[([^\]]+)\]/.exec(l))) { if (!hole) { out.push('*** HOLE CARDS ***'); hole = true; } out.push(`Dealt to ${m[1]} [${m[2].trim()}]`); continue; }
    if ((m = /^\*\*\* FLOP \*\*\* \[([^\]]+)\]/.exec(l))) { out.push(`*** FLOP *** [${m[1]}]`); continue; }
    if ((m = /^\*\*\* (TURN|RIVER) \*\*\* \[([^\]]+)\]\s*\[([^\]]+)\]/.exec(l))) { out.push(`*** ${m[1]} *** [${m[2]}] [${m[3]}]`); continue; }
    if (/^\*\*\* SHOW ?DOWN \*\*\*/.test(l)) { out.push('*** SHOW DOWN ***'); continue; }
    const n = who(l); if (!n) continue;
    const r = l.slice(n.length + 1), ai = /and is all-in\s*$/.test(r) ? ' and is all-in' : '';
    if ((m = /^posts ante ([\d.]+)/.exec(r))) out.push(`${n}: posts the ante ${fmt(num(m[1]))}`);
    else if ((m = /^posts (small|big) blind ([\d.]+)/.exec(r))) out.push(`${n}: posts ${m[1]} blind ${fmt(num(m[2]))}`);
    else if (/^folds/.test(r)) out.push(`${n}: folds`);
    else if (/^checks/.test(r)) out.push(`${n}: checks`);
    else if ((m = /^calls ([\d.]+)/.exec(r))) out.push(`${n}: calls ${fmt(num(m[1]))}${ai}`);
    else if ((m = /^bets ([\d.]+)/.exec(r))) out.push(`${n}: bets ${fmt(num(m[1]))}${ai}`);
    else if ((m = /^raises ([\d.]+) to ([\d.]+)/.exec(r))) out.push(`${n}: raises ${fmt(num(m[1]))} to ${fmt(num(m[2]))}${ai}`);
    else if ((m = /^shows \[([^\]]+)\]/.exec(r))) out.push(`${n}: shows [${m[1].trim()}]`);
    else if ((m = /^collected ([\d.]+) from/.exec(r))) out.push(`${n} collected ${fmt(num(m[1]))} from pot`);
  }
  if (pot == null) return null;
  out.push('*** SUMMARY ***', `Total pot ${fmt(pot)} | Rake 0`);
  return out.join('\n');
}

// ---------- GG, выгруженный в формате PokerStars (23.11.2026, раздачи владельца) ----------
// Заголовок «PokerStars Hand #…», но уровень «Level II (60/120(15))» (анте в скобках) и в итоге «Jackpot 0 | Bingo 0 |
// Fortune 0»; ники соперников зашифрованы (8 знаков). Рум — GG: префикс «Poker Hand #», уровень — «(60/120)».
const isGGasPS = (t) => /^PokerStars Hand #/.test(t) && (/Jackpot [\d.,]+ \| Bingo/.test(t) || /- Level \w+ \([\d.,]+\/[\d.,]+\([\d.,]+\)\)/.test(t));
function ggToPS(t) {
  return t.replace(/^PokerStars Hand #/, 'Poker Hand #').replace(/(- Level \w+ \()([\d.,]+\/[\d.,]+)\([\d.,]+\)\)/, '$1$2)');
}

module.exports = { wpnToPS, ipokerXmlToPS, ipokerGameToPS, chicoToPS, e888ToPS, wnmxToPS, isGGasPS, ggToPS };
