'use strict';
/* Шапка на разной ширине окна: всё в одну строку, ничего не вылезает. SHOT=папка — снимки. Окно за экраном, данные — во временной папке. */
const { app, BrowserWindow } = require('electron');
const path = require('path'), os = require('os'), fs = require('fs');
const T = path.join(os.tmpdir(), 'razbor-head');
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(path.join(T, 'user'), { recursive: true });
app.setPath('userData', path.join(T, 'user'));
fs.writeFileSync(path.join(T, 'user', 'settings.json'), JSON.stringify({ me: { id: 'userAAA1', name: 'Kumar1k', color: '#34d399' }, root: path.join(T, 'root'), migrated: true }));
/* раздача стрима — чтобы был виден переключатель «Мои / Стрим» */
const store = require('./store.cjs'); store.setRoot(path.join(T, 'root')); store.addStream({ id: 'strm-1', author: 'userAAA1', srcPath: path.join(__dirname, 'icon.png'), created: 1, title: 'Т', tag: 'pre', stream: { name: 'З', t: 1 } });
BrowserWindow.prototype.maximize = function () {};
BrowserWindow.prototype.show = function () { this.setPosition(-6000, 0); this.showInactive(); };
const JS = `(() => { const h = document.querySelector('header'), H = h.getBoundingClientRect(), bad = [];
  const vis = [...h.children].filter(e => e.offsetWidth);
  vis.forEach((e, i) => { const r = e.getBoundingClientRect();
    if (r.top < H.top || r.bottom > H.bottom || r.right > H.right || r.height > 44) bad.push('вылез ' + (e.id || e.className));
    if (i && r.left < vis[i - 1].getBoundingClientRect().right) bad.push('наехал ' + (e.id || e.className)); });
  if (h.scrollWidth > h.clientWidth) bad.push('шире окна');
  const q = document.querySelector('.search').offsetWidth;
  return { окно: innerWidth, поиск: q, лишнее: h.scrollWidth - h.clientWidth, ошибки: bad }; })()`;
app.on('browser-window-created', (_, win) => win.webContents.once('did-finish-load', async () => {
  win.setMinimumSize(300, 300);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(1200);
  for (const txt of ['Без связи', 'Друг на связи · 23:59']) for (const w of [1900, 1520, 1480, 1333, 1250, 1230, 1110, 1090, 990, 970, 884]) {
    win.webContents.enableDeviceEmulation({ screenPosition: 'desktop', viewSize: { width: w, height: 500 }, screenSize: { width: w, height: 500 } }); await wait(250);
    await win.webContents.executeJavaScript(`$('#syncTxt').textContent = '${txt}'; $('#count').textContent = '1 250 раздач'; $('#cNew b').textContent = '128'; $('#cWait b').textContent = '1250'; $('#feedF b').textContent = '256'; 1`);
    console.log(JSON.stringify(await win.webContents.executeJavaScript(JS)));
    if (process.env.SHOT && txt !== 'Без связи') fs.writeFileSync(path.join(process.env.SHOT, 'H' + w + '.png'), (await win.webContents.capturePage({ x: 0, y: 0, width: w, height: 200 })).toPNG());
  }
  win.close();
}));
require('./main.cjs');
