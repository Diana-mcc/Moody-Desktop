'use strict';

/**
 * Moody 主进程
 * 无边框圆角悬浮窗 / 拖动 / 折叠收窄 / 最小化到托盘 / 本地数据文件
 */
const { app, BrowserWindow, ipcMain, Tray, Menu, Notification,
        nativeImage, screen, shell } = require('electron');
const path = require('path');
const { Store, DEFAULT_DATA, DEFAULT_WINDOW } = require('./store');

const EXPANDED = { width: 320, height: 420 };
const COLLAPSED = { width: 76, height: 320 };

const ASSETS = path.join(__dirname, '..', '..', 'assets');
const ICON_ICO = path.join(ASSETS, 'icon.ico');
const ICON_PNG = path.join(ASSETS, 'icon.png');
const TRAY_PNG = path.join(ASSETS, 'tray.png');

app.setAppUserModelId('com.moody.desktop');

let win = null;
let tray = null;
let dataStore = null;
let windowStore = null;
let collapsed = false;
let alwaysOnTop = true;
let isQuitting = false;
let resizeAnim = null;
let tipShown = false;

/* ---------------- 单实例 ---------------- */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
  app.whenReady().then(bootstrap);
}

app.on('before-quit', () => {
  isQuitting = true;
  if (dataStore) dataStore.flush();
  if (windowStore) windowStore.flush();
});
app.on('activate', () => showWindow());

/* ---------------- 启动 ---------------- */
function bootstrap() {
  const userData = app.getPath('userData');
  dataStore = new Store(path.join(userData, 'moody-data.json'), DEFAULT_DATA);
  windowStore = new Store(path.join(userData, 'moody-window.json'), DEFAULT_WINDOW);

  const ws = windowStore.get();
  collapsed = !!ws.collapsed;
  alwaysOnTop = ws.alwaysOnTop !== false;

  createWindow();
  createTray();
  registerIpc();
}

function createWindow() {
  const size = collapsed ? COLLAPSED : EXPANDED;
  const ws = windowStore.get();
  const area = screen.getPrimaryDisplay().workArea;
  const x = Number.isInteger(ws.x) ? ws.x : area.x + area.width - size.width - 26;
  const y = Number.isInteger(ws.y) ? ws.y : area.y + area.height - size.height - 26;

  win = new BrowserWindow({
    width: size.width,
    height: size.height,
    x, y,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    minimizable: true,
    hasShadow: true,
    alwaysOnTop,
    skipTaskbar: false,
    backgroundColor: '#00000000',
    icon: ICON_ICO,
    title: 'Moody',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: false
    }
  });

  win.setAlwaysOnTop(alwaysOnTop, 'floating');
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => {
    win.show();
    pushState();
    // 开发期自检：设置 MOODY_SCREENSHOT=<png路径> 可抓取界面截图后自动退出
    if (process.env.MOODY_SCREENSHOT) {
      setTimeout(async () => {
        try {
          const img = await win.webContents.capturePage();
          require('fs').writeFileSync(process.env.MOODY_SCREENSHOT, img.toPNG());
        } catch (err) { console.error('[Moody] 截图失败：', err); }
        isQuitting = true;
        app.quit();
      }, 1600);
    }
  });

  // 关闭按钮 = 藏到托盘，托盘菜单「退出」才真正退出
  win.on('close', (e) => {
    if (!isQuitting) { e.preventDefault(); hideToTray(); }
  });
  win.on('minimize', (e) => { e.preventDefault(); hideToTray(); });
  win.on('move', () => {
    if (!win || win.isDestroyed() || resizeAnim) return;
    const b = win.getBounds();
    windowStore.patch({ x: b.x, y: b.y });
  });
  win.on('closed', () => { win = null; });

  // 外部链接交给系统浏览器
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

/* ---------------- 系统托盘 ---------------- */
function createTray() {
  let image = nativeImage.createFromPath(TRAY_PNG);
  if (image.isEmpty()) image = nativeImage.createFromPath(ICON_PNG);
  tray = new Tray(image);
  tray.setToolTip('Moody · 陪你慢慢来');
  refreshTrayMenu();
  tray.on('click', toggleWindow);
  tray.on('double-click', showWindow);
  tray.on('right-click', () => tray.popUpContextMenu());
}

function refreshTrayMenu() {
  if (!tray) return;
  const menu = Menu.buildFromTemplate([
    { label: '显示 / 隐藏 Moody', click: toggleWindow },
    { type: 'separator' },
    {
      label: '窗口置顶', type: 'checkbox', checked: alwaysOnTop,
      click: (item) => setAlwaysOnTop(item.checked)
    },
    {
      label: '开机自启', type: 'checkbox',
      checked: app.getLoginItemSettings().openAtLogin,
      click: (item) => app.setLoginItemSettings({ openAtLogin: item.checked })
    },
    { type: 'separator' },
    { label: '打开数据文件夹', click: () => shell.openPath(app.getPath('userData')) },
    { type: 'separator' },
    { label: '退出 Moody', click: () => { isQuitting = true; app.quit(); } }
  ]);
  tray.setContextMenu(menu);
}

function showWindow() {
  if (!win || win.isDestroyed()) { createWindow(); return; }
  win.setSkipTaskbar(false);
  win.show();
  win.focus();
  pushState();
}

function hideToTray() {
  if (!win || win.isDestroyed()) return;
  win.hide();
  win.setSkipTaskbar(true);
  if (!tipShown) {
    tipShown = true;
    try {
      tray.displayBalloon({
        title: 'Moody 在这里',
        content: '我没有关闭哦，点击托盘小图标就可以再见面～',
        icon: nativeImage.createFromPath(ICON_PNG)
      });
    } catch (_) { /* 部分系统不支持气泡提示，忽略 */ }
  }
}

function toggleWindow() {
  if (win && !win.isDestroyed() && win.isVisible()) hideToTray();
  else showWindow();
}

function setAlwaysOnTop(flag) {
  alwaysOnTop = !!flag;
  if (win && !win.isDestroyed()) win.setAlwaysOnTop(alwaysOnTop, 'floating');
  if (windowStore) windowStore.patch({ alwaysOnTop });
  refreshTrayMenu();
  pushState();
}

function pushState() {
  if (win && !win.isDestroyed()) {
    win.webContents.send('moody:state', { collapsed, alwaysOnTop, version: app.getVersion() });
  }
}

/* ---------------- 折叠 / 展开动画（保持右边缘与垂直中心） ---------------- */
function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

function animateTo(w, h, done) {
  if (!win || win.isDestroyed()) return;
  if (resizeAnim) { clearInterval(resizeAnim); resizeAnim = null; }
  const start = win.getBounds();
  const right = start.x + start.width;
  const midY = start.y + start.height / 2;
  const steps = 12;
  let i = 0;
  resizeAnim = setInterval(() => {
    if (!win || win.isDestroyed()) { clearInterval(resizeAnim); resizeAnim = null; return; }
    i += 1;
    const k = easeOut(Math.min(1, i / steps));
    const nw = Math.round(start.width + (w - start.width) * k);
    const nh = Math.round(start.height + (h - start.height) * k);
    win.setSize(nw, nh);
    win.setPosition(Math.round(right - nw), Math.round(midY - nh / 2));
    if (i >= steps) {
      clearInterval(resizeAnim);
      resizeAnim = null;
      const b = win.getBounds();
      windowStore.patch({ x: b.x, y: b.y });
      if (done) done();
    }
  }, 14);
}

function setCollapsed(next) {
  collapsed = !!next;
  const size = collapsed ? COLLAPSED : EXPANDED;
  animateTo(size.width, size.height);
  windowStore.patch({ collapsed });
  pushState();
}

/* ---------------- IPC ---------------- */
function registerIpc() {
  ipcMain.handle('data:load', () => dataStore.get());
  ipcMain.handle('data:save', (_e, state) => { dataStore.set(state); return true; });
  ipcMain.handle('data:flush', () => { dataStore.flush(); return true; });

  ipcMain.on('win:collapse', () => setCollapsed(true));
  ipcMain.on('win:expand', () => setCollapsed(false));
  ipcMain.on('win:toggle-collapse', () => setCollapsed(!collapsed));
  ipcMain.on('win:hide', () => hideToTray());
  ipcMain.on('win:pin', (_e, flag) => setAlwaysOnTop(flag));
  ipcMain.on('app:quit', () => { isQuitting = true; app.quit(); });
  ipcMain.handle('app:info', () => ({
    collapsed, alwaysOnTop, version: app.getVersion(),
    dataDir: app.getPath('userData'), platform: process.platform
  }));

  ipcMain.on('notify', (_e, { title, body }) => {
    try {
      if (Notification.isSupported()) {
        new Notification({ title: title || 'Moody', body: body || '', icon: ICON_PNG }).show();
      }
      tray.displayBalloon({ title: title || 'Moody', content: body || '', icon: nativeImage.createFromPath(ICON_PNG) });
    } catch (_) { /* ignore */ }
  });
}
