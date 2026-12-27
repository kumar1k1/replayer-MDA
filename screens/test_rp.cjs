'use strict';
/* Реплеер в окне: чтение через подставной сервер вместо Claude (денег не тратит), шаги, правка, ошибки. SHOT=папка — снимки. Окно за экраном. */
const { app, BrowserWindow } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs'), http = require('http');
const { HANDS } = require('./test_replay.cjs');
const T = path.join(os.tmpdir(), 'razbor-rp'), root = path.join(T, 'root');
fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(path.join(T, 'user'), { recursive: true });
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');   // иначе окно за экраном не перерисовывается
app.setPath('userData', path.join(T, 'user'));
const sf = path.join(T, 'user', 'settings.json');
fs.writeFileSync(sf, JSON.stringify({ me: { id: 'userAAA1', name: 'Kumar1k', color: '#34d399' }, root, migrated: true }));
const store = require('./store.cjs'); store.setRoot(root);
const pic = path.join(__dirname, 'icon.png');
const ids = HANDS.map((h, i) => store.addHand({ author: 'userAAA1', srcPath: pic, ext: 'png', created: Date.now() - 1000 * i, title: h.title }));
const foreign = store.addHand({ author: 'userBBB2', srcPath: pic, ext: 'png', created: Date.now() - 9e6, title: 'друга' });
const seen = []; let answer = [];
const srv = http.createServer((q, a) => { let b = ''; q.on('data', d => b += d); q.on('end', () => {
  seen.push({ key: q.headers['x-api-key'] || (q.headers.authorization || '').replace('Bearer ', ''), body: JSON.parse(b) });
  const x = answer.shift();
  a.writeHead(x.status || 200, { 'content-type': 'application/json' });
  a.end(JSON.stringify(x.status ? { type: 'error', error: { type: 'x', message: 'x' } } : { id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn',
    content: [{ type: 'text', text: JSON.stringify({ readable: true, ...x }) }], usage: { input_tokens: 3000, output_tokens: 1500 } }));
}); });
BrowserWindow.prototype.maximize = function () {};
BrowserWindow.prototype.show = function () { this.setPosition(-6000, 0); this.showInactive(); };
const disk = id => JSON.parse(fs.readFileSync(path.join(root, 'hands', id, 'hand.json'), 'utf8'));
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x))); };
srv.listen(0, '127.0.0.1', () => {
  process.env.RAZBOR_TEST_API = 'http://127.0.0.1:' + srv.address().port;
  app.on('browser-window-created', (_, win) => win.webContents.once('did-finish-load', () => go(win).catch(e => { console.log('ОШИБКА', e.message); app.exit(1); })));
  require('./main.cjs');
});
async function go(win) {
  const js = c => win.webContents.executeJavaScript(c), wait = ms => new Promise(r => setTimeout(r, ms));
  const shot = async n => { if (!process.env.SHOT) return; await wait(500); await win.webContents.capturePage(); await wait(300); fs.writeFileSync(path.join(process.env.SHOT, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
  const until = async c => { for (let i = 0; i < 60; i++) { if (await js(c)) return true; await wait(100); } return false; };
  const btn = id => `document.querySelector('.hand[data-id="${id}"] .rpb')`;
  win.webContents.on('console-message', e => { if (e.level === 'error') ok('ошибка в окне: ' + e.message, false); });
  await wait(1500);
  ok('у своей — «Проиграть раздачу», у чужой без реплеера кнопки нет', await js(`${btn(ids[0])}.textContent === 'Проиграть раздачу' && !${btn(foreign)}`));
  await js(`${btn(ids[0])}.click(); 1`); ok('без ключа — окно ключа', await until(`!$('#rk').hidden`)); await shot('RK');
  await js(`$('#rkIn').value = 'абв'; $('#rkOk').click(); 1`); await wait(200); ok('неверный вид ключа не принят', await js(`!$('#rk').hidden && !!$('#rkErr').textContent`));
  answer = [{ status: 401 }];
  await js(`$('#rkIn').value = 'sk-ant-test-111111111111'; $('#rkOk').click(); 1`);
  ok('ключ не подошёл — просит снова', await until(`!$('#rk').hidden && $('#rkErr').textContent.includes('не подошёл')`));
  answer = [HANDS[0]];
  await js(`$('#rkIn').value = 'sk-ant-test-222222222222'; $('#rkOk').click(); 1`);
  ok('прочитано и открыто', await until(`!$('#rp').hidden`));
  ok('ключ в файле настроек не открытым текстом', !fs.readFileSync(sf, 'utf8').includes('sk-ant'));
  const q = seen.at(-1); ok('запрос: ключ, картинка, форма ответа', q.key === 'sk-ant-test-222222222222' && q.body.messages[0].content[0].source.media_type === 'image/png' && q.body.output_config.format.type === 'json_schema', q.key);
  ok('реплеер сохранён в раздаче', disk(ids[0]).replay?.players.length === 8);
  /* порченый ответ → второе чтение, верный вариант побеждает */
  const h1 = JSON.parse(JSON.stringify(HANDS[1])); h1.streets[1].acts[1].v = 90; answer = [h1, HANDS[1]]; const n0 = seen.length;
  await js(`closeReplay(); ${btn(ids[1])}.click(); 1`); ok('ошибка чтения — перечитал и исправил', await until(`!$('#rp').hidden && RP.id === '${ids[1]}'`) && seen.length === n0 + 2 && disk(ids[1]).replay.streets[1].acts[1].v === 900, seen.length - n0);
  for (const i of [2, 3, 4, 5]) { answer = [HANDS[i]]; await js(`closeReplay(); ${btn(ids[i])}.click(); 1`); await until(`!$('#rp').hidden && RP.id === '${ids[i]}'`); }
  for (let i = 0; i < 6; i++) {
    const st = await js(`(() => { openReplay('${ids[i]}'); const out = []; for (let k = 0; k < RP.x.frames.length; k++) { go(k); out.push($('#rpCap').textContent); }
      const T = $('#rpTable').getBoundingClientRect(), over = [...document.querySelectorAll('.seat')].filter(e => { const r = e.getBoundingClientRect(); return r.top < T.top - 1 || r.bottom > T.bottom + 1 || r.left < T.left || r.right > T.right; }).length;
      return { n: out.length, bad: out.filter(t => /undefined|NaN/.test(t)).length, warn: !$('#rpWarn').hidden, over, end: out.at(-1) }; })()`);
    ok(HANDS[i].title + ': ' + st.n + ' шагов — ' + st.end, st.n > 8 && !st.bad && !st.warn && !st.over, st);
  }
  ok('вскрытие: карты соперника открыты только в конце', await js(`(() => { openReplay('${ids[5]}'); const o = () => document.querySelectorAll('#rpSeats [data-p="1"] .cd:not(.back)').length; const a = o(); go(1e9); return a === 0 && o() === 2; })()`)); await shot('RP5');
  await js(`openReplay('${ids[0]}'); go(RP.x.frames.findIndex(f => f.st === 1 && f.k === 'act' && f.a === 'bet')); 1`); await shot('RP0');
  await js(`go(1e9); 1`); ok('не розданный ривер — бледный', await js(`document.querySelectorAll('#rpBoard .ghost').length`) === 1); await shot('RP0E');
  await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); 1`).catch(() => {});
  await js(`go(0); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); ok('стрелка вправо — шаг', await js('RP.i') === 1);
  await js(`$('#rpPlay').click(); window._t = []; const g0 = go; window._iv = setInterval(() => _t.push(RP.i + (RP.timer ? '' : '-стоп')), 500); 1`); await wait(4000); ok('проигрывание идёт само', await js('RP.i') >= 3, await js('[_t.join(), document.hidden]')); await js('clearInterval(_iv)'); await js('stopPlay()');
  ok('реплеер стоит в карточке вместо скриншота', await js(`!!document.querySelector('.hand[data-id="${ids[0]}"].playing #rp') && getComputedStyle(document.querySelector('.hand[data-id="${ids[0]}"] .pic')).display === 'none'`));
  const clash = `(() => { const b = [...document.querySelectorAll('.seat')].map(e => e.getBoundingClientRect()), T = $('#rpTable').getBoundingClientRect(); let n = 0;
    b.forEach((r, i) => { if (r.top < T.top - 1 || r.bottom > T.bottom + 1 || r.left < T.left - 1 || r.right > T.right + 1) n++; b.slice(i + 1).forEach(q => { if (r.left < q.right - 2 && q.left < r.right - 2 && r.top < q.bottom - 4 && q.top < r.bottom - 4) n++; }); }); return n; })()`;
  ok('в ленте места не налезают', await js(clash) === 0, await js(clash));
  await js(`select('${ids[0]}'); go(8); 1`); await wait(700);
  ok('рядом открыт комментарий, реплеер на месте', await js(`$('#side').classList.contains('open') && !$('#rp').hidden && RP.i === 8`));
  ok('с комментарием места не налезают', await js(clash) === 0, await js(clash)); await shot('RPSIDE');
  await js(`$('#note').focus(); $('#note').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); ok('стрелки в комментарии реплеер не двигают', await js('RP.i') === 8);
  await js(`reload()`); ok('обновление ленты реплеер не сбивает', await js(`!$('#rp').hidden && RP.i === 8`));
  await js(`select(null)`); await wait(400); const [W0, H0] = win.getSize();
  win.setSize(900, 600); ok('окно уменьшили — на всё окно', await until(`$('#rp').classList.contains('full') && $('#rp').offsetWidth === innerWidth`)); await shot('RPSMALL');
  win.setSize(W0, H0); ok('окно увеличили — снова в ленте', await until(`!$('#rp').classList.contains('full') && RP.i === 8`));
  ok('сверху «назад», «Диапазон» и «Прочитать заново»', await js(`[...document.querySelectorAll('#rpTop button')].map(b => b.id).join()`) === 'rpBack,rgBtn,rpAgain'); await shot('RPTOP');
  await js(`$('#rpBack').click(); 1`); ok('стрелка назад возвращает скриншот', await js(`$('#rp').hidden && getComputedStyle(document.querySelector('.hand[data-id="${ids[0]}"] .pic')).display !== 'none'`));
  const wr = JSON.parse(JSON.stringify(HANDS[0])); wr.streets[1].acts[1].v = 5; store.setReplay(ids[0], wr, 'userAAA1'); await js(`reload()`);
  await js(`openReplay('${ids[0]}'); 1`); ok('не сошлось — видно замечание', await js(`!$('#rpWarn').hidden`));
  answer = [HANDS[0]]; await js(`window.confirm = () => true; $('#rpAgain').click(); 1`); ok('прочитать заново — исправилось', await until(`!$('#rp').hidden && $('#rpWarn').hidden`) && seen.at(-1).body.model === 'claude-opus-5-5', seen.at(-1).body.model);
  await js(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); ok('Esc закрывает', await js(`$('#rp').hidden`));
  /* раздача, записанная текстом */
  const RAW = require('./test_text.cjs').RAW; answer = [{ ...RAW[4], shown: [], streets: RAW[4].streets.map(s => ({ ...s, cards: [] })) }];
  await js(`openReplay('${ids[5]}'); RP.x.issues = []; window.confirm = () => true; $('#rpAgain').click(); 1`); await wait(1500);
  ok('текстовый вид: прочитан, герой первый и внизу, банк сходится', await until(`!$('#rp').hidden && RP.r.bbChips === 2000 && RP.r.players[0].hero && $('#rpWarn').hidden`), await js(`JSON.stringify([RP.r?.bbChips, RP.x?.issues])`)); await js('go(1e9);1'); await shot('RPTEXT');
  store.setReplay(ids[5], HANDS[5], 'userAAA1'); await js('closeReplay(); reload()');
  /* банк: ставки прибавляются только после торгов */
  for (let i = 0; i < 6; i++) { await js(`openReplay('${ids[i]}'); 1`);
    const r = await js(`(() => { const N = t => +t.replace(/[^\\d,]/g, '').replace(',', '.'), bad = []; let prev = null, st = -1;
      RP.x.frames.forEach((f, k) => { go(k); const p = N($('#rpPot').textContent), front = [...document.querySelectorAll('.chip-bet')].reduce((a, e) => a + N(e.textContent || '0'), 0);
        if (f.st === st && f.k !== 'end' && p !== prev) bad.push(k + ' банк изменился посреди торгов');
        if (Math.abs(p + front - f.total) > .35) bad.push(k + ' банк ' + p + ' + ставки ' + front + ' ≠ ' + f.total);
        if (f.k === 'deal' && front) bad.push(k + ' ставки не собраны'); prev = p; st = f.st; }); return bad; })()`);
    ok(HANDS[i].title + ': банк растёт только между улицами', !r.length, r); }
  await js(`openReplay('${ids[0]}'); go(RP.x.frames.findIndex(f => f.st === 2 && f.a === 'bet')); 1`);
  ok('KK, тёрн: банк 29,4, ставка 40,9 перед героем', await js(`$('#rpPot').textContent`) === 'Банк 29,4 BB' && await js(`document.querySelector('[data-b="0"]').textContent`) === '40,9 BB', await js(`$('#rpPot').textContent`)); await shot('RPPOT');
  /* фишки ↔ блайнды */
  const box = p => `document.querySelector('#rpSeats [data-p="${p}"] .plate')`, st = p => js(`${box(p)}.querySelector('.st').textContent`);
  await js(`openReplay('${ids[1]}'); go(3); 1`); const c0 = await st(0), c3 = await st(3), pot0 = await js(`$('#rpPot').textContent`);
  await js(`${box(0)}.click(); 1`); ok('клик по своему боксу — в блайндах, шаг тот же', / BB$/.test(await st(0)) && / BB$/.test(await st(3)) && /BB$/.test(await js(`$('#rpPot').textContent`)) && await js('RP.i') === 3, [c0, await st(0)]);
  const n = t => +t.replace(/[^\d,]/g, '').replace(',', '.'); ok('пересчёт верный', Math.abs(n(c0) / 500 - n(await st(0))) < .051 && Math.abs(n(c3) / 500 - n(await st(3))) < .051, [c0, await st(0), c3, await st(3)]);
  await js(`RP.timer || togglePlay(); ${box(2)}.click(); 1`); ok('проигрывание от клика не останавливается', await js('!!RP.timer')); await js('stopPlay(); go(3)');
  ok('клик по боксу соперника — обратно в фишки', await st(0) === c0 && await js(`$('#rpPot').textContent`) === pot0, await st(0));
  await js(`${box(1)}.click(); 1`); await shot('RPBB'); ok('в подписи хода тоже блайнды', await js(`(() => { for (let k = 0; k < RP.x.frames.length; k++) { go(k); const t = [...document.querySelectorAll('.say')].map(e => e.textContent).join(); if (/\\d/.test(t) && !/BB/.test(t)) return false; } return true; })()`));
  await js(`openReplay('${ids[0]}'); 1`); const b0 = await st(0); await js(`${box(0)}.click(); 1`); ok('размер блайнда не написан — клик не работает', await st(0) === b0 && await js(`!$('#rpSeats').classList.contains('conv')`), [b0, await st(0)]);
  await js(`RP.r.bbChips = 200; build(0); 1`); await js(`${box(0)}.click(); 1`); ok('BB с известным блайндом — в фишки', !/BB/.test(await st(0)) && Math.abs(n(await st(0)) - n(b0) * 200) <= 20, [b0, await st(0)]);
  await js(`(() => { const p = RP.r.players; p.push(p.shift()); build(0); })()`); ok('герой внизу, даже если записан не первым', await js(`(() => { const h = document.querySelector('.seat.hero').getBoundingClientRect(); return [...document.querySelectorAll('.seat')].every(e => e.getBoundingClientRect().top <= h.top + 1); })()`));
  await js(`closeReplay(); 1`);
  await js(`api.setTag('${ids[0]}', 'post')`); ok('тег не стирает реплеер', !!disk(ids[0]).replay);
  ok('кнопка готового реплеера зелёная', await js(`${btn(ids[0])}.classList.contains('has')`)); await wait(1200); await shot('FEED');
  /* диапазон соперника */
  await js(`openReplay('${ids[4]}'); $('#rgBtn').click(); $('#rgText').value = '77+, ATs+, AQo+'; $('#rgText').dispatchEvent(new Event('change')); 1`); await wait(300);
  ok('диапазон: панель открыта на всё окно, клетки отмечены', await js(`$('#rp').classList.contains('full') && !$('#rg').hidden && document.querySelectorAll('#rgGrid .on').length`) === 14, await js(`document.querySelectorAll('#rgGrid .on').length`));
  const od = await js(`(async () => { const o = []; for (let k = 0; k < RP.x.frames.length; k++) { go(k); await new Promise(r => setTimeout(r, 130)); const t = $('#rgEq').textContent; if (t.includes(': нужно ')) o.push(t); if (/NaN|undefined/.test(t + $('#rgHits').textContent)) o.push('мусор'); } return o; })()`);
  ok('диапазон: доплата 10 927 в банк 19 097 — нужно 36,4%', od.length === 2 && od[1].includes('Колл 10 927 в банк 19 097: нужно 36,4% — не хватает') && od[0].includes('ориентир'), od);
  await js(`$('#rgX').click(); 1`); await wait(300); const rf = path.join(root, 'hands', ids[4], 'ranges', 'userAAA1.json');
  ok('диапазон: сохранён в раздаче, панель закрыта', fs.existsSync(rf) && Object.values(JSON.parse(fs.readFileSync(rf, 'utf8')).r)[0].t === '77+, ATs+, AQo+' && await js(`$('#rg').hidden && !$('#rp').hidden`));
  await js(`reload()`); await js(`$('#rgBtn').click(); 1`); ok('диапазон: после обновления на месте', await js(`$('#rgText').value`) === '77+, ATs+, AQo+'); await js(`$('#rgX').click(); 1`);
  /* два соперника, вес, блефы, пуш, баунти */
  const put = (q, v) => `(() => { const e = $('${q}'); e.value = '${v}'; e.dispatchEvent(new Event('change', { bubbles: true })); })();`;
  await js(`openReplay('${ids[5]}'); $('#rgBtn').click(); RP.rg.foes = ['SB', 'BB']; RP.rg.k = 0; go(RP.x.frames.findIndex((f, i) => RP.x.frames[i + 1]?.p === rgHero()));` + put('#rgText', '77+, ATs+, AQo+:50') + 'RP.rg.k = 1;' + put('#rgText', '22+, A2s+, A7o+') + '1'); await wait(900);
  ok('префлоп: соперники ещё не вошли — шансов нет', await js("$('#rgEq').offsetHeight === 0 && !document.querySelector('#rgPush')"));
  /* по шагам: KK открылся, MP заколлировал, за ним MP1 */
  await js(`openReplay('${ids[0]}'); if (!RP.rg) $('#rgBtn').click(); RP.rg.foes = ['MP', 'MP1']; RP.rg.k = 0;` + put('#rgText', '22-QQ, ATs+') + 'RP.rg.k = 1;' + put('#rgText', '77-99, A2s-ATs, JTs') + '1');
  const step = async i => { await js(`go(${i}); 1`); await wait(450); return js("$('#rgEq').offsetHeight ? $('#rgEq').innerText : ''"); }, s1 = [await step(0), await step(1), await step(3), await step(4), await step(2)];
  ok('по шагам: рейз — пусто, колл — против одного, второй колл — против двух', s1[0] === '' && s1[1] === '' && s1[4] === '' && /против MP \(/.test(s1[2]) && !s1[2].includes('MP1') && /против MP \(.* и MP1 \(/.test(s1[3]) && !/диапазон не отмечен|сбросил/.test(s1.join()), s1);
  const e1 = parseFloat(s1[2].match(/([\d,]+)%/)[1].replace(',', '.')), e2 = parseFloat(s1[3].match(/([\d,]+)%/)[1].replace(',', '.')); ok('против двух шансов меньше, чем против одного', e2 < e1 - 5, [e1, e2]);
  await js("$('#rgFoes [data-add]').click(); RP.rg.k = 2;" + put('#rgText', '22-JJ, A2s+, KTs+, ATo+, KJo') + '1'); const s2 = [await step(4), await step(8), await step(10)];
  ok('третий соперник: BB входит в расчёт после своего колла', /против MP \(.* и MP1 \(/.test(s2[0]) && !s2[0].includes('BB') && /против MP \(.*, MP1 \(.* и BB \(/.test(s2[1]) && /и BB \(/.test(s2[2]) && await js("!$('#rgFoes [data-add]')") && await js("document.querySelectorAll('#rgFoes .fs').length") === 3, s2);
  const e3 = parseFloat(s2[1].match(/([\d,]+)%/)[1].replace(',', '.')); ok('против троих шансов меньше, чем против двух', e3 < e2 - 3, [e2, e3]);
  await js("$('#rgFoes .fs[data-k=\"1\"] [data-del]').click(); 1"); ok('×: убрали второго — остались MP и BB', await js("RP.rg.foes.join()") === 'MP,BB,', await js("RP.rg.foes.join()"));
  await js(`openReplay('${ids[2]}'); if (!RP.rg) $('#rgBtn').click(); RP.rg.foes = ['BB', null]; RP.rg.k = 0;` + put('#rgText', 'TT+, AQs+') + '1'); const s3 = [await step(5), await step(8)];
  ok('по шагам: 3-бет соперника — шансы и цена колла', s3[0] === '' && s3[1].includes('против BB') && s3[1].includes(': нужно '), s3);
  await js(`openReplay('${ids[5]}'); if (!RP.rg) $('#rgBtn').click(); RP.rg.foes = ['SB', 'BB']; RP.rg.k = 1; go(1); 1`);
  await js(`rgSave({ t: '22+, A2s+, A7o+, K9s' })`); await js('reload()'); ok('обновление ленты не затирает свежую правку', await js(`rgCur().t.includes('K9s') && $('#rgText').value.includes('K9s')`)); await js(`rgSave({ t: '22+, A2s+, A7o+' })`); await wait(900);
  ok('есть игра после флопа — баунти не показываем', await js("$('#rgB').hidden && $('#rgB').offsetHeight === 0"));
  await js(`openReplay('${ids[4]}'); if (!RP.rg) $('#rgBtn').click(); go([...RP.x.frames.keys()].filter(i => rgFace(i)).at(-1));` + put('#rgText', '99+, AJs+, AQo+') + '1'); await wait(500);
  ok('раздача префлоп — баунти на месте', await js("!$('#rgB').hidden && $('#rgB').offsetHeight > 0"));
  await js("$('#bOn').click();" + put('#bS', '20000') + put('#bSt', '50') + put('#bN', '1000') + put('#bStage', 'mid') + put('#bM', '10') + '1'); await wait(500);
  const bt = await js(`[$('#bSum').innerText, $('#bLeft').value]`); ok('баунти: перекрывают — надбавки нет', bt[0].includes('перекрывает вас') && bt[1] === '500', bt);
  const small = await js(`(() => { const h = rgHero(), i = RP.r.players.findIndex((p, j) => j !== h && RP.x.start[j] < RP.x.start[h]); $('#bM').value = ''; $('#bM').dispatchEvent(new Event('change')); return rgBounty(i).v; })()`); ok('баунти: кого перекрываем — надбавка по формуле', Math.abs(small - require('../lib/bounty.js').per(20000, .5, .5, .5, 1000) / 4) < .01, small);
  const dsb = async () => { await wait(900); return JSON.parse(fs.readFileSync(path.join(root, 'hands', ids[4], 'ranges', 'userAAA1.json'), 'utf8')).b; }, b4 = await dsb(); ok('баунти на диске', b4?.S === 20000 && b4.on, b4);
  await js(`openReplay('${ids[5]}'); if (!RP.rg) $('#rgBtn').click(); RP.rg.foes = ['SB', 'BB']; RP.rg.k = 1; go(0); 1`);
  await js(`document.querySelector('#rgGrid [data-h="AA"]').dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true })); 1`); await wait(900);
  const dsk = JSON.parse(fs.readFileSync(path.join(root, 'hands', ids[5], 'ranges', 'userAAA1.json'), 'utf8')); ok('вес колёсиком на диске', dsk.r.BB.w?.AA === 90 && dsk.r.SB.w.AQo === 50, dsk);
  await js(`RP.rg.foes = ['BTN', null]; RP.rg.k = 0; go(RP.x.frames.findIndex((f, i) => f.st === 2 && rgFace(i)));` + put('#rgText', 'AJs, AA, 22, 77, KQs, T8s, 98s') + '1'); await wait(700);
  const bl = await js(`[$('#rgEq').innerText, $('#rgMade').innerText, $('#rgOdds').innerText]`);
  ok('блефы: нужная доля и сколько сейчас', /блефов \(неготовых рук\) у BTN нужно от [\d,]+%, сейчас [\d,]+%/.test(bl[0]) && bl[1].includes('Неготовые') && bl[2].includes('28,6%'), bl);
  /* при найденной доле блефов шансы ровно равны нужным */
  ok('блефы: доля верна — проверка обратным счётом', await js(`(() => { const f = RP.x.frames[RP.i], x = rgHands('BTN', f), hc = rgHC(), M = x.left.filter(c => Range.ready(x.hit(c))), U = x.left.filter(c => !Range.ready(x.hit(c))), q = +$('#rgEq').innerText.match(/нужно от ([\\d,]+)%/)[1].replace(',', '.') / 100, k = q / (1 - q) * M.length / U.length, S = new Set(U); return Math.abs(Range.equity(hc, [{ list: x.left, w: c => S.has(c) ? k : 1 }], x.board).eq - rgFace(RP.i).need); })()`) < .002);
  /* отбор «Сет» не прячет готовые и неготовые; подсветка пустого — снимается; у обоих соперников видны доли */
  await js(`rgSave({ f: { 2: ['set'] } }); RP.rg.hl = 'air'; rgDraw(); 1`);
  const cutv = await js(`[$('#rgMade').innerText, document.querySelectorAll('#rgGrid .on').length, $('#rgFoes .mu').innerText, (e => e.classList.contains('off') + '|' + e.style.getPropertyValue('--b'))(document.querySelector('#rgGrid [data-h="KQs"]'))]`);
  ok('отбор: готовые и неготовые видны', cutv[0].includes('Неготовые') && /Неготовые\s+[1-9]/.test(cutv[0]) && cutv[0].includes('оставлено 0') && cutv[1] === 7 && /\d+%\s*\d+%/.test(cutv[2]) && cutv[3].startsWith('true|') && !cutv[3].endsWith('|0%'), cutv);
  await wait(400); ok('отбор: предупреждение у шансов', /BTN: считаю только «Сет» \(тёрн\) — комбинаций [\d,]+ из [\d,]+/.test(await js("$('#rgCut').innerText")) && !(await js("$('#rgEq').innerText")).includes('считаю только'), await js("$('#rgCut').innerText"));
  await js("$('#rgCut [data-unf]').click(); 1"); await wait(400); ok('отбор: снимается кнопкой', await js("!$('#rgCut .cut') && !Object.keys(rgCur().f).length"));
  const top = () => js("Math.round($('#rgHits').getBoundingClientRect().top)"), t0 = await top(); await js("$('#rgHits .rh').click(); 1"); await wait(500); const t1 = await top(); await js("$('#rgHits .rh').click(); 1"); await wait(500);
  ok('отбор: список строк не сдвигается', t0 === t1 && t0 === await top(), [t0, t1]);
  await js(`rgSave({ t: 'AA, 22', f: {} }); RP.rg.hl = 'air'; rgDraw(); 1`); ok('подсветка пустого снимается', await js('RP.rg.hl') === null);
  await js(put('#rgText', 'AJs, AA, 22, 77, KQs, T8s, 98s') + '1'); await wait(500);
  ok('панель без прокрутки', await js("[$('#rgL'), $('#rgR')].every(b => b.scrollHeight <= b.clientHeight + 1 && !b.classList.contains('scroll')) && $('#rg').scrollHeight <= $('#rg').clientHeight + 1 && [$('#rgGrid'), $('#rgL'), $('#rgR')].every(b => b.scrollWidth <= b.clientWidth + 1)"));
  /* закрашивание настоящей мышью: рывком вниз по столбцу, потом стираем обратно */
  const fr0 = await js('RP.i'); await js(`go(0); rgSave({ t: '', w: {}, f: {} }); 1`); await wait(200);
  const at = async h => js(`(() => { const r = document.querySelector('#rgGrid [data-h="${h}"]').getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; })()`);
  const drag = async (a, b) => { const p = await at(a), q = await at(b), ev = (type, o) => win.webContents.sendInputEvent({ type, button: 'left', ...o }); ev('mouseMove', p); ev('mouseDown', { ...p, clickCount: 1 }); await wait(40); ev('mouseMove', { ...q, modifiers: ['leftButtonDown'] }); await wait(80); ev('mouseUp', { ...q, clickCount: 1 }); await wait(80); return js('rgCur().t'); };
  const d1 = await drag('A9s', '98s'), n1 = await js("document.querySelectorAll('#rgGrid .on').length"); ok('закрашивание: весь столбец одним движением', n1 === await js("(() => { const g = Range.grid, a = g.indexOf('A9s'), b = g.indexOf('98s'); return b % 13 === a % 13 ? (b - a) / 13 + 1 : -1; })()") || n1 >= 6, [d1, n1]);
  const d2 = await drag('AA', 'A2s'); ok('закрашивание: вся строка', await js("Range.grid.slice(0, 13).every(rgHas)"), d2);
  const d3 = await drag('AA', 'A2s'); ok('стирание: вся строка', await js("!Range.grid.slice(0, 13).some(rgHas)"), d3);
  await js(`go(${fr0});` + put('#rgText', 'AJs, AA, 22, 77, KQs, T8s, 98s') + '1'); await wait(500);
  await shot('RG2'); await js(`$('#rgMade [data-l="air"]').click(); 1`); ok('подсветка только неготовых', await js(`[...document.querySelectorAll('#rgGrid .on')].filter(e => !e.classList.contains('off')).map(e => e.dataset.h).join()`) === 'KQs,T8s,98s', await js(`[...document.querySelectorAll('#rgGrid .on')].filter(e => !e.classList.contains('off')).map(e => e.dataset.h).join()`));
  /* отбор рук по сетке на улице, масти, вес строки, сводка */
  await js(`openReplay('${ids[0]}'); if (!RP.rg) $('#rgBtn').click(); RP.rg.foes = ['MP1', null, null]; RP.rg.k = 0; go(1); 1`); await wait(300);
  await js(put('#rgText', '99-33, ATs-A2s, AJs:50') + '1'); await wait(300);
  const fl = await js("RP.x.frames.findIndex(f => f.st === 1)"); await js(`go(${fl}); 1`); await wait(400);
  const g0 = await js("rgX().sumL(rgX().left)"); await js("rgPick2(['99', '88', 'AJs'], 100); 1"); await wait(300);
  ok('улица: отмечены руки в сетке — дальше только они', await js("rgX().sumL(rgX().left)") === 6 + 6 + 2 && g0 > 14, [g0, await js("rgX().sumL(rgX().left)")]);
  await js("rgPick2(['AJs'], 50); 1"); await wait(300); ok('улица: вес руки — половина комбинаций', await js("rgX().sumL(rgX().left)") === 13, await js("rgX().sumL(rgX().left)"));
  await js("document.querySelector('#rgGrid [data-h=\"A5s\"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); 1"); await wait(300);
  await js("$('#rgPop [data-c=\"As5s\"]').click(); 1"); await wait(400);
  ok('масти: одна комбинация A♠5♠ идёт дальше', await js("rgX().sumL(rgX().left)") === 14 && await js("!$('#rgPop').hidden && $('#rgPop .on').dataset.c === 'As5s'"), await js("JSON.stringify(rgCur().k)"));
  await js("rgPick2(['88'], 0); 1"); await wait(300); ok('снять руку мышью', await js("rgX().sumL(rgX().left)") === 8, await js("rgX().sumL(rgX().left)"));
  const sm = await js("$('#rgSum').innerText"); ok('сводка по улицам: префлоп и флоп', /MP1\s+[\d,]+\s+8\b/.test(sm) && sm.includes('Флоп'), sm);
  ok('отбор по сетке виден у шансов', (await js("$('#rgCut').innerText")).includes('руки из сетки'), await js("$('#rgCut').innerText"));
  await js("$('#rgHits [data-all]').click(); 1"); await wait(300); ok('«Все руки» снимает отбор по сетке', await js("rgX().sumL(rgX().left)") === g0 && await js("!Object.keys(rgCur().k || {}).length"), g0);
  /* вес строки колёсиком */
  await js("$('#rgHits .rh').click(); 1"); await wait(300);
  const r1 = await js("rgX().sumL(rgX().left)"), rk = await js("$('#rgHits .rh.on').dataset.k"); await js(`for (let i = 0; i < 5; i++) $('#rgHits .rh.on').dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true })); 1`); await wait(400);
  ok('вес строки: 50% — вдвое меньше комбинаций', Math.abs(await js("rgX().sumL(rgX().left)") - r1 / 2) < 1e-9 && await js(`rgCur().fw[${fl ? 1 : 1}]['${rk}']`) === 50 && (await js("$('#rgHits .rh.on').innerText")).includes('50%'), [r1, await js("rgX().sumL(rgX().left)")]);
  /* до флопа: масти правят сам диапазон */
  await js("go(1); 1"); await wait(300); await js("document.querySelector('#rgGrid [data-h=\"A5s\"]').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); 1"); await wait(300);
  await js("$('#rgPop [data-c=\"Ah5h\"]').click(); 1"); await wait(400); ok('до флопа: убрали A♥5♥ — в записи три масти A5s', await js("['As5s', 'Ad5d', 'Ac5c'].every(c => rgCur().t.includes(c)) && !rgCur().t.includes('Ah5h') && !/A5s(?!-)/.test(rgCur().t.replace('A6s-A5s', ''))"), await js("rgCur().t"));
  await shot('RGPOP');
  /* у героя на столе: сколько нужно для колла, с баунти — только если герой покрывает */
  await js(`openReplay('${ids[4]}'); go(8); 1`); await wait(400);
  const nd = await js(`(() => { const h = rgHero(), el = document.querySelector('#rpSeats [data-p="' + h + '"] .need'); return [el && !el.hidden, el?.innerText || ''] })()`);
  ok('у героя: «Для колла нужно 36,4%» без баунти (MP перекрывает)', nd[0] && nd[1].includes('36,4%') && !nd[1].includes('баунти'), nd);
  const nb = await js(`(() => { const h = rgHero(), b = (H(RP.id).bounty ||= {}); b[me.id] = { on: true, S: '10000', st: '50', k: '.25', N: '200', left: '100' }; const old = RP.x.start[h]; RP.x.start[h] = 60000; drawFrame(); const s = document.querySelector('#rpSeats [data-p="' + h + '"] .need').innerText, q = rgNeed(rgFace(8)); RP.x.start[h] = old; delete b[me.id]; drawFrame(); return [s, q.bn, q.need]; })()`);
  ok('у героя: покрываем — баунти уменьшает нужные шансы', nb[0].includes('и баунти') && nb[1] > 0 && Math.abs(nb[2] - 10927 / (19097 + 10927 + nb[1])) < 1e-9 && nb[2] < .364, nb);
  ok('нет ставки против героя — подсказки нет', await js(`go(2); (() => { const el = document.querySelector('#rpSeats [data-p="' + rgHero() + '"] .need'); return !el || el.hidden; })()`));
  await js(`$('#rgX').click(); 1`);
  console.log(bad ? 'ОШИБОК: ' + bad : 'ВСЁ СОШЛОСЬ'); srv.close(); win.close();
}
