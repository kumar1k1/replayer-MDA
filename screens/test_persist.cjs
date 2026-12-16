'use strict';
/* Проверка сохранения: npx electron test_persist.cjs 1, потом npx electron test_persist.cjs 2
   (отдельная папка данных, раздачи владельца не трогает) */
const { app, BrowserWindow } = require('electron');
const path = require('path'), os = require('os');
app.setPath('userData', path.join(os.tmpdir(), 'razbor-test-data'));
const phase = process.argv[process.argv.length - 1];
app.on('browser-window-created', (_, win) => {
  win.webContents.once('did-finish-load', async () => {
    await new Promise(r => setTimeout(r, 800));
    const js = phase === '1' ? `(async () => {
      const mk = t => new Promise(r => { const c = document.createElement('canvas'); c.width = 400; c.height = 300;
        const g = c.getContext('2d'); g.fillStyle = '#264'; g.fillRect(0, 0, 400, 300); g.fillStyle = '#fff'; g.fillText(t, 50, 150);
        c.toBlob(b => r(new File([b], 'a.png', { type: 'image/png' }))); });
      await addHands([await mk('раздача')]);
      await attach([await mk('доп')]);
      const ac = new AudioContext(), o = ac.createOscillator(), d = ac.createMediaStreamDestination(); o.connect(d); o.start();
      const mr = new MediaRecorder(d.stream), ch = []; mr.ondataavailable = e => ch.push(e.data); mr.start();
      await new Promise(r => setTimeout(r, 1000)); mr.stop(); await new Promise(r => mr.onstop = r);
      cur.voice = [{ id: uid(), blob: new Blob(ch, { type: mr.mimeType }), dur: 1, created: Date.now() }]; await dbPut(cur);
      $('#title').value = 'тест названия'; $('#note').value = 'комментарий набран прямо перед закрытием'; changed();
      return spots.length;
    })()` : `(async () => spots.map(s => ({ title: s.title, comment: s.comment, att: s.att.length,
        voice: (s.voice || []).map(v => v.blob.size) })))()`;
    const res = await win.webContents.executeJavaScript(js);
    console.log('ФАЗА ' + phase + ':', JSON.stringify(res));
    win.close();
  });
});
require('./main.cjs');
