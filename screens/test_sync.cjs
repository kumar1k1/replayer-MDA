'use strict';
/* Проверка синхронизации через WebDAV: node test_sync.cjs
   Поднимает свой WebDAV-сервер (как webdav.yandex.ru) и гоняет два «компьютера» — Дима и Саша,
   плюс «новый компьютер Димы». Раздачи владельца не трогает: всё во временной папке. */
const fs = require('fs'), path = require('path'), os = require('os');
const { v2: webdav } = require('webdav-server');
const store = require('./store.cjs');
const { Sync } = require('./sync.cjs');

const T = path.join(os.tmpdir(), 'razbor-sync-test');
fs.rmSync(T, { recursive: true, force: true });
for (const d of ['cloud', 'A', 'B', 'A2']) fs.mkdirSync(path.join(T, d), { recursive: true });

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  ок   ' : '  ОШИБКА ') + msg); if (!cond) fails++; };
const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');

(async () => {
  const um = new webdav.SimpleUserManager(), user = um.addUser('dima', 'app-pass', false);
  const pm = new webdav.SimplePathPrivilegeManager(); pm.setRights(user, '/', ['all']);
  const server = new webdav.WebDAVServer({ port: 1919, httpAuthentication: new webdav.HTTPBasicAuthentication(um), privilegeManager: pm });
  await new Promise(r => server.setFileSystem('/', new webdav.PhysicalFileSystem(path.join(T, 'cloud')), () => server.start(r)));

  const mk = (root, me, pass = 'app-pass') => new Sync({ root, me, url: 'http://127.0.0.1:1919', login: 'dima', pass, folder: 'Разбор раздач' });
  const A = { id: 'userAAA1', name: 'Дима', color: '#34d399' }, B = { id: 'userBBB2', name: 'Саша', color: '#60a5fa' };
  const sA = mk(path.join(T, 'A'), A.id), sB = mk(path.join(T, 'B'), B.id);
  const on = (root, me) => { store.setRoot(root); store.savePerson(me); };
  const run = async s => { await s.run(); return s.last; };

  console.log('1. Дима добавляет раздачу, комментарий и скрин');
  on(path.join(T, 'A'), A);
  const h1 = store.addHand({ author: A.id, buf: png, ext: 'png', title: 'KQs' });
  const h2 = store.addHand({ author: A.id, buf: png, ext: 'png', title: 'на удаление' });
  store.setNote(h1, A.id, 'коммент Димы');
  const att = store.addMedia('att', h1, { author: A.id, buf: png, ext: 'png' });
  let st = await run(sA);
  ok(st.state === 'ok', 'выложено без ошибок');
  ok(fs.existsSync(path.join(T, 'cloud', 'Разбор раздач', 'hands', h1, 'hand.json')), 'раздача лежит в облачной папке');

  console.log('2. Саша забирает');
  on(path.join(T, 'B'), B);
  st = await run(sB);
  let d = store.loadAll(), x = d.hands.find(h => h.id === h1);
  ok(st.state === 'ok', 'забрано без ошибок');
  ok(d.hands.length === 2, 'у Саши 2 раздачи Димы');
  ok(x && x.notes[0]?.text === 'коммент Димы' && x.att.length === 1, 'комментарий и скрин Димы на месте');
  ok(d.people[A.id]?.name === 'Дима', 'имя и цвет Димы пришли');

  console.log('3. Саша комментирует и добавляет свою раздачу');
  store.setNote(h1, B.id, 'ответ Саши'); store.setRanges(h1, B.id, { BTN: { t: '77+', f: {} } });
  store.setSeen(h1, B.id);
  const h3 = store.addHand({ author: B.id, buf: png, ext: 'png', title: 'раздача Саши' });
  st = await run(sB);
  ok(st.state === 'ok', 'выложено');

  console.log('4. Дима забирает');
  on(path.join(T, 'A'), A);
  await run(sA);
  d = store.loadAll(); x = d.hands.find(h => h.id === h1);
  ok(x.notes.some(n => n.author === B.id && n.text === 'ответ Саши'), 'комментарий Саши у Димы');
  ok(d.hands.some(h => h.id === h3), 'раздача Саши у Димы');
  ok(x.seen[B.id] > 0, 'видно, что Саша открыл раздачу');
  ok(x.ranges[B.id]?.BTN?.t === '77+', 'диапазон Саши у Димы');

  console.log('5. Дима удаляет свою раздачу и скрин, правит комментарий');
  store.delHand(h2, A.id);
  store.delMedia('att', h1, att, A.id);
  store.setNote(h1, A.id, 'коммент Димы, исправлен');
  await run(sA);
  on(path.join(T, 'B'), B);
  await run(sB);
  d = store.loadAll(); x = d.hands.find(h => h.id === h1);
  ok(!d.hands.some(h => h.id === h2), 'удалённая раздача пропала у Саши');
  ok(x.att.length === 0, 'удалённый скрин пропал у Саши');
  ok(x.notes.find(n => n.author === A.id)?.text === 'коммент Димы, исправлен', 'исправленный комментарий пришёл');
  ok(d.hands.some(h => h.id === h3), 'своя раздача Саши на месте');

  console.log('6. Повторный проход ничего не гоняет');
  ok((await sB.push()) === false, 'нечего выкладывать');
  ok((await sB.pull()) === 0, 'нечего забирать');

  console.log('7. Дима на новом компьютере (пустая папка)');
  const sA2 = mk(path.join(T, 'A2'), A.id);
  on(path.join(T, 'A2'), A);
  await run(sA2);
  d = store.loadAll(); x = d.hands.find(h => h.id === h1);
  ok(d.hands.length === 2, 'обе раздачи на новом компьютере');
  ok(x?.notes.length === 2, 'оба комментария на новом компьютере');
  ok((await sA2.push()) === false, 'своё не выкладывается заново');

  console.log('8. Неверный пароль');
  st = await run(mk(path.join(T, 'B'), B.id, 'wrong'));
  ok(st.state === 'err' && st.code === 401, 'сообщение: ' + st.msg);

  server.stop(() => {});
  console.log(fails ? `\nОШИБОК: ${fails}` : '\nВсё сходится');
  fs.rmSync(T, { recursive: true, force: true });
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
