'use strict';
/* Рисует значок программы icon.png (512×512): npm run icon */
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34d399"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>
  <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#g)"/>
  <path fill="#06120d" d="M256 92c-40 62-150 118-150 196 0 46 36 78 78 78 27 0 49-12 62-30-4 42-22 70-54 88h128c-32-18-50-46-54-88 13 18 35 30 62 30 42 0 78-32 78-78 0-78-110-134-150-196z"/>
</svg>`;
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, useContentSize: true,
    webPreferences: { offscreen: true } });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(
    `<html><body style="margin:0;background:transparent;overflow:hidden">${svg}</body></html>`));
  await new Promise(r => setTimeout(r, 400));
  const img = (await w.webContents.capturePage()).resize({ width: 512, height: 512, quality: 'best' });
  fs.writeFileSync(path.join(__dirname, 'icon.png'), img.toPNG());
  console.log('icon.png готов');
  app.quit();
});
