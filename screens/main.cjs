'use strict';
/* Разбор раздач — окно программы. Раздачи и скрины хранятся в папке программы
   %APPDATA%\Разбор раздач (переустановка и удаление программы их не стирают).
   Запуск без установки: npm start; установщик: npm run dist → dist\Razbor-razdach-Setup-*.exe */
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

app.setAppUserModelId('local.razbor.razdach');
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;
function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 900, minHeight: 600,
    title: 'Разбор раздач', backgroundColor: '#0a0c0f', show: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  // ссылки и попытки открыть новые окна — не открываем внутри программы
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
