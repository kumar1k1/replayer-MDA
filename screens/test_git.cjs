'use strict';
/* Обмен через закрытое хранилище на подставном GitHub, без интернета и без денег. node test_git.cjs */
const fs = require('fs'), path = require('path'), os = require('os');
const { fake } = require('./fake_github.cjs'), T = fs.mkdtempSync(path.join(os.tmpdir(), 'razbor-git-'));
let bad = 0; const ok = (n, v, x) => { if (!v) bad++; console.log((v ? 'да   ' : 'НЕТ  ') + n + (v ? '' : ' → ' + JSON.stringify(x))); };
(async () => {
  const g = fake(); process.env.RAZBOR_TEST_GH = await g.listen(); process.env.RAZBOR_TEST_BEAT = '3000';
  const store = require('./store.cjs'), { GitSync, open, pack } = require('./github.cjs');
  const A = 'userAAA1', B = 'userBBB2', C = 'userCCC3', dir = n => path.join(T, n), last = {};
  const mk = (n, me, tok = g.token) => new GitSync({ root: dir(n), me, repo: g.repo, token: tok, onStatus: s => { last[n] = s; }, onPeers: p => { last[n + 'p'] = p; } });
  const on = (n, me, name) => { store.setRoot(dir(n)); store.savePerson({ id: me, name, color: '#fff' }); };
  const img = fs.readFileSync(path.join(__dirname, 'icon.png')), add = (me, t) => store.addHand({ author: me, buf: img, ext: 'png', created: Date.now(), title: t });
  const er = async t => { try { await open(t); return ''; } catch (e) { return e.message; } };
  let r = await open(g.token); ok('ключ владельца принят', r.owner && r.repo === g.repo, r);
  r = await open('  ' + pack(g.repo, g.token) + '\n'); ok('код друга принят', !r.owner && r.token === g.token, r);
  ok('ключ от всего GitHub — отказ', /весь ваш/.test(await er('ghp_aaaaaaaaaaaaaaaaaaaaaaaaaaaa')));
  ok('неверный ключ, обрезанный код, мусор — отказ', /не подходит/.test(await er('github_pat_badbadbadbadbadbadbadbad')) && /полностью/.test(await er(pack(g.repo, g.token).slice(0, 30))) && /не похоже/.test(await er('привет')));
  g.st.priv = false; ok('открытое хранилище — отказ', /открыто/.test(await er(g.token)) && /открыто/.test(await er(pack(g.repo, g.token)))); g.st.priv = true;
  g.st.extra = true; ok('ключ открывает лишнее — отказ', /другие/.test(await er(g.token))); g.st.extra = false;

  const sA = mk('A', A), sB = mk('B', B), sC = mk('C', C);
  on('A', A, 'Дима'); const h1 = add(A, 'первая'); for (let i = 0; i < 20; i++) add(A, 'р' + i); await sA.run(); ok('А выложил 21 раздачу', last.A.state === 'ok' && g.files().filter(f => /hand\.json$/.test(f)).length === 21, last.A);
  on('B', B, 'Саша'); await sB.run(); let d = store.loadAll(); ok('Б получил все со скринами', d.hands.length === 21 && d.hands.every(h => fs.statSync(h.imgPath).size === img.length), d.hands.length);
  store.setNote(h1, B, 'текст Саши: ёж «кавычки»'); store.addMedia('att', h1, { author: B, buf: img, ext: 'png', created: Date.now() });
  on('C', C, 'Петя'); await sC.run(); store.setNote(h1, C, 'текст Пети'); g.st.race = 2;
  await Promise.all([sB.run(), sC.run()]); ok('одновременная запись — ничего не потеряно', last.B.state === 'ok' && last.C.state === 'ok' && g.files().filter(f => f.startsWith(`hands/${h1}/notes/`)).length === 2, [last.B, last.C]);
  await sA.run(); store.setRoot(dir('A')); let h = store.loadAll().hands.find(x => x.id === h1); ok('А видит оба комментария и скрин', h.notes.length === 2 && h.att.length === 1 && h.notes.some(n => n.text === 'текст Саши: ёж «кавычки»'), h.notes);
  store.setRoot(dir('B')); { const m = store.loadAll().hands.find(x => x.id === h1).att[0]; store.setAttCap(h1, m.id, B, 'подпись Саши к скрину'); } await sB.run(); await sA.run(); store.setRoot(dir('A'));
  ok('подпись к скрину дошла до А', store.loadAll().hands.find(x => x.id === h1).att[0].cap === 'подпись Саши к скрину');
  store.delHand(h1, A); await sA.run(); await sB.run(); store.setRoot(dir('B')); ok('удалённая раздача пропала у Б', !store.loadAll().hands.some(x => x.id === h1));
  await sB.run(); await sA.run(); const n0 = g.commits.size, c0 = g.st.calls, m0 = g.st.n304; await sA.run(); ok('без правок — ни одной записи, ответы «не изменилось»', g.commits.size === n0 && g.st.calls - c0 <= 2 && g.st.n304 - m0 === g.st.calls - c0, [g.commits.size - n0, g.st.calls - c0, g.st.n304 - m0]);
  ok('видно, кто в сети', last.Ap.filter(p => p.on).length === 2, last.Ap); await sB.leave(); await sA.run(); ok('Б вышел — не в сети', last.Ap.find(p => p.id === B).on === false, last.Ap);
  await new Promise(z => setTimeout(z, 4500)); await sA.run(); ok('В пропал без прощания — не в сети', last.Ap.find(p => p.id === C).on === false, last.Ap);
  g.st.off = true; await sA.run(); ok('нет интернета — понятная ошибка', /интернет/.test(last.A.msg), last.A); g.st.off = false; await sA.run(); ok('интернет вернулся', last.A.state === 'ok');
  g.st.limit = 1; await sA.run(); const c1 = g.st.calls; await sA.run(); ok('просят подождать — ждём', /подождать/.test(last.A.msg) && g.st.calls === c1, last.A); await new Promise(z => setTimeout(z, 1100)); await sA.run(); ok('и продолжаем сами', last.A.state === 'ok', last.A);
  const x = mk('X', 'userXXX9', 'github_pat_bad'); await x.run(); ok('ключ отозван — код 401', last.X.code === 401, last.X);
  const a2 = mk('A2', A); on('A2', A, 'Дима'); await a2.run(); store.setRoot(dir('A2')); ok('А на новом компьютере — всё на месте', store.loadAll().hands.length === 20, store.loadAll().hands.length);
  g.srv.close(); fs.rmSync(T, { recursive: true, force: true }); console.log(bad ? 'ОШИБОК: ' + bad : 'ВСЁ СОШЛОСЬ'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ОШИБКА', e); process.exit(1); });
