'use strict';
/* Рисует значок программы icon.png (512×512): npm run icon */
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbbf24"/><stop offset="1" stop-color="#10b981"/></linearGradient></defs>
  <rect x="16" y="16" width="480" height="480" rx="112" fill="url(#g)"/>
  <g fill="#0b1210"><circle cx="256" cy="256" r="150" fill="none" stroke="#0b1210" stroke-width="34"/><path d="M256 106a150 150 0 0 1 150 150H256z"/><text x="256" y="300" font-family="Segoe UI,Arial" font-weight="800" font-size="150" text-anchor="middle" fill="#0b1210">%</text></g>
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
