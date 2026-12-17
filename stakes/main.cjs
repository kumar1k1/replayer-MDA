'use strict';
/* Результаты игры (раньше «Продажа долей») — учёт продажи долей в турнирах.
   Записи: дата, бай-ин, коэффициент (наценка), процент проданной доли, входов, турнир, заметка.
   Данные — %APPDATA%\Продажа долей\data.json; пишется сразу после каждого изменения (через временный файл),
   раз в день — копия в backups\ (хранится 60 последних). Запуск: npm start; установщик: npm run dist. */
const { app, BrowserWindow, Menu, ipcMain, dialog } = require('electron');
const fs = require('fs'), path = require('path');

app.setAppUserModelId('local.prodazha.doley');
/* программа называется «Результаты игры», а данные — в прежней папке «Продажа долей» (чтобы ничего не потерялось) */
if (!process.env.STAKES_TEST) app.setPath('userData', path.join(app.getPath('appData'), 'Продажа долей'));
if (!app.requestSingleInstanceLock()) app.quit();

const dir = () => app.getPath('userData');
const dataFile = () => path.join(dir(), 'data.json');
function readData() {
  for (const f of [dataFile(), dataFile() + '.bak']) {
    try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); if (d && Array.isArray(d.entries)) return d; } catch {}
  }
  return { entries: [], settings: {} };
}
function writeData(d) {
  fs.mkdirSync(dir(), { recursive: true });
  const f = dataFile(), t = f + '.tmp';
  fs.writeFileSync(t, JSON.stringify(d));
  if (fs.existsSync(f)) try { fs.copyFileSync(f, f + '.bak'); } catch {}
  fs.renameSync(t, f);
  backup(d);
}
function backup(d) {
  const b = path.join(dir(), 'backups'), day = new Date().toISOString().slice(0, 10), f = path.join(b, 'data-' + day + '.json');
  try {
    fs.mkdirSync(b, { recursive: true });
    fs.writeFileSync(f, JSON.stringify(d));
    const old = fs.readdirSync(b).filter(x => /^data-\d{4}-\d\d-\d\d\.json$/.test(x)).sort();
    for (const x of old.slice(0, Math.max(0, old.length - 60))) fs.unlinkSync(path.join(b, x));
  } catch {}
}

ipcMain.handle('load', () => readData());
ipcMain.handle('save', (_, d) => { writeData(d); return true; });
ipcMain.handle('exportCsv', async (_, csv, name) => {
  const r = await dialog.showSaveDialog(win, { title: 'Сохранить для Excel', defaultPath: path.join(app.getPath('documents'), name),
    filters: [{ name: 'Таблица CSV', extensions: ['csv'] }] });
  if (r.canceled) return false;
  fs.writeFileSync(r.filePath, '\ufeff' + csv);   // метка UTF-8: Excel открывает кириллицу правильно
  return r.filePath;
});
ipcMain.handle('dataDir', () => dir());
/* курс валют: сколько долларов стоит евро и сколько рублей стоит доллар (бесплатный открытый источник, без ключа) */
ipcMain.handle('rates', async () => {
  try {
    const j = await (await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(8000) })).json();
    const eur = 1 / j.rates.EUR, rub = j.rates.RUB, cny = j.rates.CNY;
    return eur > 0.3 && eur < 3 && rub > 10 && rub < 1000 && cny > 2 && cny < 20 ? { eur, rub, cny } : null;
  } catch { return null; }
});

let win;
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 1050, minHeight: 680, show: false, backgroundColor: '#0b0d12',
    title: 'Результаты игры', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true }
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  let closing = false;
  win.on('close', e => {   // перед закрытием дописать то, что ещё набирается
    if (closing) return;
    e.preventDefault(); closing = true;
    const done = () => win.destroy();
    win.webContents.executeJavaScript('window.flushAll ? window.flushAll() : true').then(done, done);
    setTimeout(done, 3000);
  });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
