'use strict';

const { app, BrowserWindow, Menu } = require('electron');

app.setName('Software Factorio');

function openGame() {
  const menu = process.platform === 'darwin'
    ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'windowMenu' }])
    : null;
  Menu.setApplicationMenu(menu);
  const win = new BrowserWindow({
    title: 'Software Factorio',
    width: 1350,
    height: 870,
    minWidth: 820,
    minHeight: 585,
    backgroundColor: '#101819',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.once('ready-to-show', () => win.show());
  win.loadFile('index.html');
  return win;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let game;
  app.on('second-instance', () => {
    if (!game || game.isDestroyed()) return;
    if (game.isMinimized()) game.restore();
    game.focus();
  });

  app.whenReady().then(() => {
    if (process.platform === 'win32') app.setAppUserModelId('Porkstone.SoftwareFactorio');
    game = openGame();
  });

  app.on('window-all-closed', () => app.quit());
}
