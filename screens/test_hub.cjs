'use strict';
/* Проверка подключения по IP: node test_hub.cjs
   Дима — главная программа (Hub на порту 1921), Саша подключается к нему (Sync), плюс второй компьютер Саши.
   Всё во временной папке. */
const fs = require('fs'), path = require('path'), os = require('os');
const store = require('./store.cjs');
const { Sync } = require('./sync.cjs');
const { Hub } = require('./hub.cjs');

const T = path.join(os.tmpdir(), 'razbor-hub-test');
fs.rmSync(T, { recursive: true, force: true });
for (const d of ['A', 'B', 'B2']) fs.mkdirSync(path.join(T, d), { recursive: true });
let fails = 0;
const ok = (c, m) => { console.log((c ? '  ок   ' : '  ОШИБКА ') + m); if (!c) fails++; };
const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');

(async () => {
  const A = { id: 'userAAA1', name: 'Дима', color: '#34d399' }, B = { id: 'userBBB2', name: 'Саша', color: '#60a5fa' };
  const RA = path.join(T, 'A'), RB = path.join(T, 'B');
  let changed = 0;
  const hub = new Hub({ root: RA, me: A.id, port: 1921, pass: 'секрет-123', onChanged: () => changed++ });
  ok(await hub.start(), 'главная программа ждёт подключения');
  const mk = (root, pass = 'секрет-123') => new Sync({ root, me: B.id, url: 'http://127.0.0.1:1921', login: 'razbor', pass, folder: '' });
  const on = (root, me) => { store.setRoot(root); store.savePerson(me); };
  const run = async s => { await s.run(); return s.last; };
  const sB = mk(RB);

  console.log('1. Дима добавляет раздачи у себя');
  on(RA, A);
  const h1 = store.addHand({ author: A.id, buf: png, ext: 'png', title: 'KQs' });
  const h2 = store.addHand({ author: A.id, buf: png, ext: 'png', title: 'на удаление' });
  store.setNote(h1, A.id, 'коммент Димы');
  const att = store.addMedia('att', h1, { author: A.id, buf: png, ext: 'png' });

  console.log('2. Саша подключается');
  on(RB, B);
  let st = await run(sB);
  let d = store.loadAll(), x = d.hands.find(h => h.id === h1);
  ok(st.state === 'ok', 'подключился: ' + (st.msg || 'ок'));
  ok(d.hands.length === 2, 'у Саши 2 раздачи Димы');
  ok(x && x.notes[0]?.text === 'коммент Димы' && x.att.length === 1, 'комментарий и скрин Димы на месте');
  ok(d.people[A.id]?.name === 'Дима', 'имя и цвет Димы');

  console.log('3. Саша отвечает и добавляет свою раздачу');
  store.setNote(h1, B.id, 'ответ Саши'); store.setSeen(h1, B.id);
  const h3 = store.addHand({ author: B.id, buf: png, ext: 'png', title: 'раздача Саши' });
  const batt = store.addMedia('att', h1, { author: B.id, buf: png, ext: 'png' });
  await run(sB);
  on(RA, A); d = store.loadAll(); x = d.hands.find(h => h.id === h1);
  ok(x.notes.some(n => n.author === B.id && n.text === 'ответ Саши'), 'у Димы — комментарий Саши');
  ok(d.hands.some(h => h.id === h3 && h.title === 'раздача Саши'), 'у Димы — раздача Саши');
  ok(x.att.length === 2, 'у Димы — скрин Саши');
  ok(d.people[B.id]?.name === 'Саша', 'у Димы — имя Саши');
  await new Promise(r => setTimeout(r, 800));
  ok(changed > 0, 'окно Димы получает сигнал обновиться');

  console.log('4. Дима удаляет и правит своё, Саша удаляет своё');
  store.delHand(h2, A.id); store.delMedia('att', h1, att, A.id); store.setNote(h1, A.id, 'исправлен');
  on(RB, B); store.delMedia('att', h1, batt, B.id);
  await run(sB);
  d = store.loadAll(); x = d.hands.find(h => h.id === h1);
  ok(!d.hands.some(h => h.id === h2), 'удалённая раздача Димы пропала у Саши');
  ok(x.att.length === 0, 'скрины удалены у Саши');
  ok(x.notes.find(n => n.author === A.id)?.text === 'исправлен', 'исправленный комментарий Димы');
  on(RA, A); x = store.loadAll().hands.find(h => h.id === h1);
  ok(x.att.length === 0, 'скрин Саши удалён и у Димы');

  console.log('5. Защита: Саша не может менять и удалять моё');
  const auth = 'Basic ' + Buffer.from('razbor:секрет-123').toString('base64'), U = 'http://127.0.0.1:1921/';
  let r = await fetch(U + `hands/${h1}/hand.json`, { method: 'PUT', body: '{}', headers: { Authorization: auth } });
  ok(r.status === 403, 'перезаписать раздачу Димы — запрещено');
  r = await fetch(U + `hands/${h1}/notes/${A.id}.json`, { method: 'DELETE', headers: { Authorization: auth } });
  ok(r.status === 403, 'удалить комментарий Димы — запрещено');
  r = await fetch(U + '..%2F..%2Fsecret.txt', { method: 'PUT', body: 'x', headers: { Authorization: auth } });
  ok(r.status === 403 && !fs.existsSync(path.join(T, 'secret.txt')), 'выйти за папку раздач — запрещено');
  ok(fs.existsSync(path.join(RA, 'hands', h1, 'hand.json')), 'раздача Димы цела');

  console.log('6. Повторный проход ничего не гоняет');
  on(RB, B);
  ok((await sB.push()) === false, 'нечего отправлять');
  ok((await sB.pull()) === 0, 'нечего забирать');

  console.log('7. Саша на новом компьютере');
  const RB2 = path.join(T, 'B2'), sB2 = mk(RB2);
  on(RB2, B); await run(sB2);
  d = store.loadAll();
  ok(d.hands.length === 2 && d.hands.find(h => h.id === h1)?.notes.length === 2, 'все раздачи и оба комментария');

  console.log('8. Неверный пароль');
  st = await run(mk(RB, 'неверный'));
  ok(st.state === 'err' && st.code === 401, 'сообщение: ' + st.msg);

  hub.stop();
  console.log(fails ? `\nОШИБОК: ${fails}` : '\nВсё сходится');
  fs.rmSync(T, { recursive: true, force: true });
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
