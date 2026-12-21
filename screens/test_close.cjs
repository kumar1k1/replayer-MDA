'use strict';
/* Крестик: окно исчезает сразу, даже если хранилище не отвечает; набранное дописывается; повторный запуск возвращает окно. npx electron test_close.cjs */
const { app, BrowserWindow } = require('electron'), path = require('path'), os = require('os'), fs = require('fs'), http = require('http');
const T = path.join(os.tmpdir(), 'razbor-close'), root = path.join(T, 'root'); fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(path.join(T, 'user'), { recursive: true });
app.setPath('userData', path.join(T, 'user'));
fs.writeFileSync(path.join(T, 'user', 'settings.json'), JSON.stringify({ me: { id: 'userAAA1', name: 'Я', color: '#34d399' }, root, migrated: true, git: { repo: 'a/b', token: 'p:' + Buffer.from('test').toString('base64') } }));
const store = require('./store.cjs'); store.setRoot(root); const id = store.addHand({ author: 'userAAA1', srcPath: path.join(__dirname, 'icon.png'), ext: 'png', created: Date.now(), title: 'т' });
BrowserWindow.prototype.maximize = function () {}; BrowserWindow.prototype.show = function () { this.setPosition(-6000, 0); this.showInactive(); };
let bad = 0, asked = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x))); }, wait = ms => new Promise(r => setTimeout(r, ms));
const srv = http.createServer(() => { asked++; });      // хранилище молчит
srv.listen(0, '127.0.0.1', () => { process.env.RAZBOR_TEST_GH = 'http://127.0.0.1:' + srv.address().port; app.on('browser-window-created', (_, w) => w.webContents.once('did-finish-load', () => go(w).catch(e => { console.log('ОШИБКА', e.message); app.exit(1); }))); require('./main.cjs'); });
async function go(win) {
  const js = c => win.webContents.executeJavaScript(c), note = () => { try { return fs.readdirSync(path.join(root, 'hands', id, 'notes')).map(f => fs.readFileSync(path.join(root, 'hands', id, 'notes', f), 'utf8')).join(); } catch { return ''; } };
  await wait(1500); ok('обмен идёт и ждёт ответа', asked > 0, asked);
  const type = t => js(`select('${id}'); $('#note').value = '${t}'; $('#note').dispatchEvent(new Event('input')); 1`);
  await type('первый'); let t = Date.now(); win.close(); ok('крестик: окно исчезло сразу', !win.isVisible() && Date.now() - t < 200, Date.now() - t);
  await wait(400); ok('только что набранный комментарий записан', note().includes('первый'), note());
  app.emit('second-instance'); await wait(100); ok('запустили снова — окно вернулось', win.isVisible()); await wait(9500); ok('и само не закрылось', !win.isDestroyed() && win.isVisible());
  await type('второй'); t = Date.now(); win.close(); win.close(); ok('второе закрытие тоже сразу', !win.isVisible());
  app.once('will-quit', () => { const s = (Date.now() - t) / 1000; ok('программа завершилась сама, с: ' + s.toFixed(1), s < 9.5 && note().includes('второй'), s); console.log(bad ? 'ОШИБОК: ' + bad : 'ВСЁ СОШЛОСЬ'); });
  setTimeout(() => { console.log('ОШИБКА не завершилась'); app.exit(1); }, 15000);
}
