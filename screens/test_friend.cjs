'use strict';
/* Друг читает скриншоты через главную программу: два процесса программы на одном компьютере, вместо Claude — подставной сервер (бесплатно).
   node test_friend.cjs — сам запускает оба окна (за экраном). */
const path = require('path'), os = require('os'), fs = require('fs'), http = require('http');
const T = path.join(os.tmpdir(), 'razbor-friend'), PORT = 47833;

if (!process.versions.electron) {
  const { spawn } = require('child_process');
  const { HANDS } = require('./test_replay.cjs');
  fs.rmSync(T, { recursive: true, force: true });
  const keys = [];
  const api = http.createServer((q, a) => {
    keys.push((q.headers.authorization || q.headers['x-api-key'] || '').replace('Bearer ', '')); q.resume();
    q.on('end', () => { a.writeHead(200, { 'content-type': 'application/json' });
      a.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ readable: true, ...HANDS[0] }) }], usage: { input_tokens: 4000, output_tokens: 3000 } })); });
  });
  api.listen(0, '127.0.0.1', () => {
    const env = { ...process.env, RAZBOR_TEST_PEER_MS: '20000', RAZBOR_TEST_API: 'http://127.0.0.1:' + api.address().port }, el = require('electron');
    const run = who => new Promise(res => { const p = spawn(el, [__filename, who], { env }); let o = ''; p.stdout.on('data', d => { o += d; }); p.on('exit', () => res(o.split('\n').filter(l => /^(да|НЕТ|ОШИБКА)/.test(l)).join('\n'))); });
    Promise.all([run('FRIEND'), run('HOST')]).then(o => {
      const t = o.join('\n'), one = keys.every(k => k === 'sk-ant-owner-1234567890');
      console.log(t); console.log((one && keys.length === 2 ? 'да   ' : 'НЕТ  ') + 'к Claude ходила только главная программа, ' + keys.length + ' раза');
      console.log(/НЕТ|ОШИБКА/.test(t) || !one || keys.length !== 2 ? 'ЕСТЬ ОШИБКИ' : 'ВСЁ СОШЛОСЬ'); api.close();
    });
  });
} else {
  const { app, BrowserWindow, safeStorage } = require('electron');
  const who = process.argv[process.argv.length - 1], host = who === 'HOST';
  const dir = path.join(T, who), root = path.join(dir, 'root'), flag = n => path.join(T, n);
  app.setPath('userData', path.join(dir, 'user')); fs.mkdirSync(path.join(dir, 'user'), { recursive: true });
  const enc = s => 'p:' + Buffer.from(s).toString('base64');
  const sf = path.join(dir, 'user', 'settings.json');
  fs.writeFileSync(sf, JSON.stringify({ me: host ? { id: 'userAAA1', name: 'Главный', color: '#34d399' } : { id: 'userBBB2', name: 'Саша', color: '#60a5fa' }, root, migrated: true,
    link: host ? { mode: 'host', port: PORT, pass: enc('секрет') } : { mode: 'join', addr: '127.0.0.1:' + PORT, pass: enc('секрет') },
    ...(host ? { claudeKey: enc('sk-ant-owner-1234567890') } : {}) }));
  const store = require('./store.cjs'); store.setRoot(root);
  const mk = t => store.addHand({ author: 'userBBB2', srcPath: path.join(__dirname, 'icon.png'), ext: 'png', created: Date.now(), title: t });
  const a = host ? null : mk('первая'), b = host ? null : mk('вторая'), c = host ? null : mk('третья');
  BrowserWindow.prototype.maximize = function () {};
  BrowserWindow.prototype.show = function () { this.setPosition(-6000, 0); this.showInactive(); };
  const ok = (n, v, x) => console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x)));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async f => { for (let i = 0; i < 200; i++) { if (await f()) return true; await wait(200); } return false; };
  const disk = id => JSON.parse(fs.readFileSync(path.join(root, 'hands', id, 'hand.json'), 'utf8')).replay;
  const stat = () => JSON.parse(fs.readFileSync(sf, 'utf8'));
  app.on('browser-window-created', (_, win) => win.webContents.once('did-finish-load', async () => {
    const js = s => win.webContents.executeJavaScript(s);
    try {
      await wait(1500);
      if (host) {
        ok('главная: доступ друга включён по умолчанию', (await js('api.replayKey()')).share === true);
        await until(() => fs.existsSync(flag('two')));
        const f = stat().readStat?.friend; ok('главная: счётчик раздач друга', f?.n === 2 && f.usd > 0.001 && f.usd < 0.01, f);
        await js('api.replayShare(false)'); fs.writeFileSync(flag('off'), '');
        await until(() => fs.existsSync(flag('done')));
        ok('главная: реплеер друга пришёл вместе с раздачей', await until(async () => await js("hands.filter(h => h.replay).length") === 2), await js("hands.map(h => [h.title, !!h.replay])"));
        ok('главная: ник друга, онлайн', await until(() => js("document.querySelector('.fr.on b')?.textContent === 'Саша'")), await js("$('#friends').outerHTML"));
        fs.writeFileSync(flag('leave'), '');
        ok('главная: друг вышел — офлайн, ник остался', await until(() => js("document.querySelector('.fr:not(.on) b')?.textContent === 'Саша'")), await js("$('#friends').outerHTML"));
        if (process.env.SHOT) { await win.webContents.capturePage(); await wait(300); fs.writeFileSync(path.join(process.env.SHOT, 'FROFF.png'), (await win.webContents.capturePage()).toPNG()); }
        fs.writeFileSync(flag('back'), ''); ok('главная: друг вернулся — онлайн', await until(() => js("!!document.querySelector('.fr.on')")));
      } else {
        const btn = id => `document.querySelector('.hand[data-id="${id}"] .rpb')`;
        ok('друг: ключа нет, читать можно', await js('api.replayKey().then(k => !k.has && k.can)'));
        await js(btn(a) + '.click(); 1');
        ok('друг: раздача прочитана через главную', await until(() => disk(a)?.players?.length === 8));
        ok('друг: реплеер открылся в ленте', await until(() => js("!$('#rp').hidden")));
        /* главная «закрыта»: неверный порт */
        await js(`closeReplay(); api.syncSave({ mode: 'join', addr: '127.0.0.1:9', pass: 'секрет' })`);
        await js(btn(b) + '.click(); 1');
        ok('друг: главная закрыта — раздача ждёт', await until(() => js(btn(b) + ".classList.contains('wait')")) && stat().readWait?.length === 1, stat().readWait);
        await js(`api.syncSave({ mode: 'join', addr: '127.0.0.1:${PORT}', pass: 'секрет' })`);
        ok('друг: главная открылась — прочиталось само', await until(() => disk(b)?.players?.length === 8) && await until(() => stat().readWait.length === 0));
        ok('друг: кнопка обновилась', await until(() => js(btn(b) + ".classList.contains('has')")));
        fs.writeFileSync(flag('two'), ''); await until(() => fs.existsSync(flag('off')));
        const r = await js(`api.replayRead('${c}')`); ok('друг: выключили доступ — отказ с пояснением', /выключил/.test(r.error || ''), r);
        await js('api.syncNow()'); await wait(4000);
        const fr = () => js(`$('#friends').innerText.replace(/\\s+/g, ' ').trim()`);
        ok('друг: видит ник главного — онлайн', /^Главный/.test(await fr()) && await js("!!document.querySelector('.fr.on')"), await fr());
        if (process.env.SHOT) { await win.webContents.capturePage(); await wait(300); fs.writeFileSync(path.join(process.env.SHOT, 'FRON.png'), (await win.webContents.capturePage()).toPNG()); }
        fs.writeFileSync(flag('done'), '');
        await until(() => fs.existsSync(flag('leave'))); await js(`api.syncSave({ mode: 'off' })`); ok('друг: связь выключена — ника в шапке нет', await until(() => js("!$('#friends').innerText.trim()")));
        await until(() => fs.existsSync(flag('back'))); await js(`api.syncSave({ mode: 'join', addr: '127.0.0.1:${PORT}', pass: 'секрет' })`); await until(() => js("!!document.querySelector('.fr.on')"));
        ok('друг: главная закрылась — стал офлайн, ник остался', await until(async () => await js("!!document.querySelector('.fr:not(.on)')")) && /^Главный/.test(await fr()), await fr());
        fs.writeFileSync(flag('bye'), '');
        ok('друг: ключ главной к нему не попал', !fs.readFileSync(sf, 'utf8').includes('claudeKey'));
      }
    } catch (e) { console.log('ОШИБКА ' + who + ' ' + e.message); }
    win.close();
  }));
  require('./main.cjs');
}
