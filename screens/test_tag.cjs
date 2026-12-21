'use strict';
/* Тег раздачи: поставить, сменить, снять; хранение на диске; чужую раздачу не меняем. SHOT=папка — снимок. Окно за экраном. */
const { app, BrowserWindow } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs');
const T = path.join(os.tmpdir(), 'razbor-tag'), root = path.join(T, 'root');
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(path.join(T, 'user'), { recursive: true });
app.setPath('userData', path.join(T, 'user'));
fs.writeFileSync(path.join(T, 'user', 'settings.json'), JSON.stringify({ me: { id: 'userAAA1', name: 'Kumar1k', color: '#34d399' }, root, migrated: true }));
const store = require('./store.cjs'); store.setRoot(root);
const pic = path.join(__dirname, 'icon.png');
store.savePerson({ id: 'userBBB2', name: 'Саша', color: '#60a5fa' });
const foreign = store.addHand({ author: 'userBBB2', srcPath: pic, ext: 'png', created: 1000 });
store.setTag(foreign, 'post', 'userBBB2');
const mine = store.addHand({ author: 'userAAA1', srcPath: pic, ext: 'png', created: 2000 });
BrowserWindow.prototype.maximize = function () {};
BrowserWindow.prototype.show = function () { this.setPosition(-6000, 0); this.showInactive(); };
const disk = id => JSON.parse(fs.readFileSync(path.join(root, 'hands', id, 'hand.json'), 'utf8')).tag;
let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log((v ? 'да   ' : 'НЕТ  ') + n); };
app.on('browser-window-created', (_, win) => win.webContents.once('did-finish-load', async () => {
  const js = c => win.webContents.executeJavaScript(c), wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(1500);
  const E = id => `document.querySelector('.hand[data-id="${id}"]')`;
  const pick = async t => { await js(`${E(mine)}.querySelector('.tgb').click(); ${E(mine)}.querySelector('.tgm [data-t="${t}"]').click(); 1`); await wait(300); };
  ok('у новой раздачи кнопка «Тег»', await js(`${E(mine)}.querySelector('.tgb').textContent`) === 'Тег');
  await js(`${E(mine)}.querySelector('.tgb').click(); 1`);
  ok('меню открылось, раздача не открылась', await js(`!!document.querySelector('.tg.open') && !cur`));
  if (process.env.SHOT) { await wait(200); fs.writeFileSync(path.join(process.env.SHOT, 'TAG.png'), (await win.webContents.capturePage()).toPNG()); }
  await js(`document.body.click(); 1`);
  ok('нажатие мимо закрывает меню', await js(`!document.querySelector('.tg.open')`));
  await pick('pre'); ok('префлоп на диске и на кнопке', disk(mine) === 'pre' && await js(`${E(mine)}.querySelector('.tgb').textContent`) === 'Префлоп');
  await pick('post'); ok('смена на постфлоп', disk(mine) === 'post');
  await js(`$('#q').value = 'префлоп'; filter(); 1`);
  ok('поиск «префлоп» — раздача с тегом постфлоп скрыта', await js(`${E(mine)}.style.display`) === 'none');
  await js(`$('#q').value = 'постфлоп'; filter(); 1`);
  ok('поиск «постфлоп» — обе видны', await js(`${E(mine)}.style.display + ${E(foreign)}.style.display`) === '');
  await js(`$('#q').value = ''; filter(); select('${mine}'); $('#title').value = 'KK UTG'; $('#title').dispatchEvent(new Event('input')); flushAll()`); await wait(300);
  ok('название не стирает тег', disk(mine) === 'post');
  if (process.env.SHOT) { await wait(700); fs.writeFileSync(path.join(process.env.SHOT, 'TAG2.png'), (await win.webContents.capturePage()).toPNG()); }
  await pick(''); ok('тег снят', disk(mine) === undefined);
  ok('тег друга виден, меню нет', await js(`${E(foreign)}.querySelector('.tgb').textContent === 'Постфлоп' && !${E(foreign)}.querySelector('.tgm')`));
  ok('чужой тег не меняется', await js(`api.setTag('${foreign}', 'pre')`) === false && disk(foreign) === 'post');
  /* переключатель вверху: только префлоп / только постфлоп, «Следующая» идёт по ним */
  await pick('pre'); await js("select(null); $('#tagF [data-t=\"post\"]').click(); 1"); await wait(200);
  ok('вверху «Постфлоп»: видна только раздача друга', await js(`${E(foreign)}.style.display === '' && ${E(mine)}.style.display === 'none' && $('#tagF .post b').textContent === '1' && $('#tagF .pre b').textContent === '1' && !$('#fbar').hidden`));
  await js("$('#tagF [data-t=\"pre\"]').click(); $('#fNext').click(); 1"); await wait(300); ok('«Префлоп» и «Следующая» — открылась префлоп-раздача', await js(`cur === '${mine}' && ${E(foreign)}.style.display === 'none'`));
  await js("$('#fOff').click(); 1"); await wait(200); ok('«Все раздачи» снимает переключатель', await js(`${E(foreign)}.style.display === '' && ${E(mine)}.style.display === '' && $('#fbar').hidden && $('#tagF [data-t=\"\"]').classList.contains('on')`));
  console.log(bad ? 'ОШИБОК: ' + bad : 'ВСЁ СОШЛОСЬ');
  win.close();
}));
require('./main.cjs');
