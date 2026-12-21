'use strict';
/* Разбор вдвоём целиком: две программы на одном компьютере, вместо GitHub и Claude — подставные серверы (бесплатно).
   node test_friend.cjs — сам запускает оба окна (за экраном). SHOT=папка — снимки. */
const path = require('path'), os = require('os'), fs = require('fs'), http = require('http');
const T = path.join(os.tmpdir(), 'razbor-friend');
if (!process.versions.electron) {
  const { spawn } = require('child_process'), { HANDS } = require('./test_replay.cjs'), { fake } = require('./fake_github.cjs');
  fs.rmSync(T, { recursive: true, force: true }); const keys = [], g = fake();
  const api = http.createServer((q, a) => { keys.push(q.headers['x-api-key'] || (q.headers.authorization || '').replace('Bearer ', '')); q.resume();
    q.on('end', () => { a.writeHead(200, { 'content-type': 'application/json' }); a.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ readable: true, ...HANDS[0] }) }], usage: { input_tokens: 4000, output_tokens: 3000 } })); }); });
  api.listen(0, '127.0.0.1', async () => {
    const env = { ...process.env, RAZBOR_TEST_GH: await g.listen(), RAZBOR_TEST_BEAT: '4000', RAZBOR_TEST_EVERY: '1000', RAZBOR_TEST_API: 'http://127.0.0.1:' + api.address().port }, el = require('electron');
    const run = who => new Promise(res => { const p = spawn(el, [__filename, who], { env }); let o = ''; p.stdout.on('data', d => { o += d; }); p.on('exit', () => res(o.split('\n').filter(l => /^(да|НЕТ|ОШИБКА)/.test(l)).join('\n'))); });
    const o = (await Promise.all([run('FRIEND'), run('OWNER')])).join('\n'), one = keys.length === 1 && keys[0] === 'sk-ant-owner-1234567890', left = g.files().filter(f => /^(ask|ans)\//.test(f)).length;
    console.log(o); console.log((one ? 'да   ' : 'НЕТ  ') + 'к Claude ходил только владелец, ' + keys.length + ' раз'); console.log((left ? 'НЕТ  ' : 'да   ') + 'просьбы о чтении убраны');
    console.log(/НЕТ|ОШИБКА/.test(o) || !one || left ? 'ЕСТЬ ОШИБКИ' : 'ВСЁ СОШЛОСЬ'); process.exit();
  });
} else {
  const { app, BrowserWindow, clipboard } = require('electron'), who = process.argv.at(-1), own = who === 'OWNER';
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
  const { pack } = require('./github.cjs'), TOKEN = 'github_pat_goodgoodgoodgoodgoodgood', CODE = pack('owner/razbor-obmen', TOKEN);
  const dir = path.join(T, who), root = path.join(dir, 'root'), flag = n => path.join(T, n), sf = path.join(dir, 'user', 'settings.json');
  app.setPath('userData', path.join(dir, 'user')); fs.mkdirSync(path.join(dir, 'user'), { recursive: true });
  /* у владельца в настройках осталась прежняя связь по IP — не должна мешать */
  fs.writeFileSync(sf, JSON.stringify({ me: own ? { id: 'userAAA1', name: 'Главный', color: '#34d399' } : { id: 'userBBB2', name: 'Саша', color: '#60a5fa' }, root, migrated: true,
    ...(own ? { link: { mode: 'host', port: 47800, pass: 'p:MQ==' }, claudeKey: 'p:' + Buffer.from('sk-ant-owner-1234567890').toString('base64') } : {}) }));
  const store = require('./store.cjs'); store.setRoot(root);
  const id = own ? null : store.addHand({ author: 'userBBB2', buf: fs.readFileSync(path.join(__dirname, 'icon.png')), ext: 'png', created: Date.now(), title: 'первая' });
  BrowserWindow.prototype.maximize = () => {}; BrowserWindow.prototype.show = function () { this.setPosition(-6000, 0); this.showInactive(); };
  const ok = (n, v, x) => console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x))), z = ms => new Promise(r => setTimeout(r, ms));
  const until = async f => { for (let i = 0; i < 120; i++) { if (await f()) return true; await z(150); } return false; };
  /* буфер обмена пользователя не трогаем */
  let clip = ''; clipboard.writeText = t => { clip = t; };
  app.on('browser-window-created', (_, w) => w.webContents.once('did-finish-load', async () => {
    const js = s => w.webContents.executeJavaScript(s), shot = async n => { if (!process.env.SHOT) return; await w.webContents.capturePage(); await z(300); fs.writeFileSync(path.join(process.env.SHOT, n + '.png'), (await w.webContents.capturePage()).toPNG()); };
    const link = async t => { await js(`$('#meBtn').click()`); await until(() => js(`!$('#setup').hidden`)); await z(200); await js(`$('#lKey').value = ${JSON.stringify(t)}; $('#lGo').click()`); };
    const on = () => js(`(document.querySelector('.fr.on b') || {}).textContent || ''`);
    try {
      await z(1200);
      ok(who + ': без кода связи нет', await js(`$('#syncTxt').textContent`) === 'Без связи');
      if (own) {
        await link('ghp_aaaaaaaaaaaaaaaaaaaaaaaa'); ok('владелец: чужой вид ключа — пояснение', await until(() => js(`/весь ваш/.test($('#lRes').textContent)`))); await js(`$('#lHelp').click()`); await z(200); await js(`$('#lSteps').scrollIntoView()`); await shot('SET_OFF');
        await js(`$('#lKey').value = '${TOKEN}'; $('#lGo').click()`); ok('владелец: ключ принят', await until(() => js(`$('#lOn').style.display === '' && $('#lCode').style.display === ''`)));
        await js(`$('#lCode').click()`); ok('владелец: код для друга скопирован', await until(() => clip === CODE)); await js(`$('#lOn').scrollIntoView()`); await shot('SET_ON');
        const s = fs.readFileSync(sf, 'utf8'); ok('владелец: ключ в настройках не открытым текстом, старый IP убран', !s.includes(TOKEN) && !s.includes('47800'));
        await js(`$('#sOk').click()`); fs.writeFileSync(flag('go'), '');
        ok('владелец: пришла раздача друга', await until(() => js(`hands.length === 1`))); ok('владелец: реплеер друга пришёл', await until(() => js(`!!hands[0].replay`)));
        await js(`api.setNote(hands[0].id, 'мой ответ')`); ok('владелец: видит ник друга онлайн', await until(async () => await on() === 'Саша')); await shot('HEAD');
        await until(() => fs.existsSync(flag('bye'))); ok('владелец: друг закрыл программу — офлайн', await until(() => js(`!!document.querySelector('.fr:not(.on)')`)));
      } else {
        await until(() => fs.existsSync(flag('go'))); await link(CODE); ok('друг: код принят, своего кода не раздаёт', await until(() => js(`$('#lOn').style.display === '' && $('#lCode').style.display === 'none'`))); await js(`$('#sOk').click()`); await z(500);
        await js(`document.querySelector('.hand[data-id="${id}"] .rpb').click()`); ok('друг: скриншот прочитан ключом владельца', await until(() => js(`!!hands[0].replay`)));
        ok('друг: комментарий владельца пришёл', await until(() => js(`hands[0].notes.some(n => n.text === 'мой ответ')`))); ok('друг: видит ник владельца онлайн', await until(async () => await on() === 'Главный'));
        ok('друг: очередь чтения пуста, ключа Claude нет', !JSON.parse(fs.readFileSync(sf, 'utf8')).readWait?.length && !fs.readFileSync(sf, 'utf8').includes('claudeKey')); await z(1500); fs.writeFileSync(flag('bye'), '');
      }
    } catch (e) { console.log('ОШИБКА ' + who + ' ' + e.message); }
    w.close();
  }));
  require('./main.cjs');
}
