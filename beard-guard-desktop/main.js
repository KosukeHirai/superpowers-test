const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// アプリのルートを main.js の場所に固定（作業ディレクトリに依存しない）
const APP_ROOT = path.resolve(__dirname);
const INDEX_PATH = path.join(APP_ROOT, '..', 'beard-guard', 'index.html');

if (!fs.existsSync(INDEX_PATH)) {
  const err = `Beard Guard の index.html が見つかりません: ${INDEX_PATH}\nアプリは beard-guard-desktop フォルダから起動してください。`;
  console.error(err);
  app.on('ready', () => {
    const { dialog } = require('electron');
    dialog.showErrorBox('起動エラー', err + '\n\n例: beard-guard-desktop フォルダで npm start を実行');
    app.quit();
  });
} else {
  function createWindow() {
    const win = new BrowserWindow({
      width: 720,
      height: 900,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        webSecurity: true,
        backgroundThrottling: false,
        preload: path.join(__dirname, 'preload.js'),
      },
    });

    win.loadFile(INDEX_PATH);

    // DevToolsを自動で開く（パフォーマンス測定用）
    // win.webContents.openDevTools();

    win.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
      console.error('load failed:', errorCode, errorDescription);
    });
  }

  app.whenReady().then(createWindow);

  // IPC handler for auto-start settings
  ipcMain.on('set-auto-start', (event, enabled) => {
    try {
      app.setLoginItemSettings({
        openAtLogin: enabled,
        openAsHidden: false  // Normal window, not minimized
      });
      console.log(`Auto-start ${enabled ? 'enabled' : 'disabled'}`);
      event.reply('set-auto-start-result', { success: true });
    } catch (error) {
      console.error('Failed to set auto-start:', error);
      event.reply('set-auto-start-result', {
        success: false,
        error: error.message
      });
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
}
