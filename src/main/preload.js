'use strict';

/** 安全桥：渲染进程只能通过这里访问主进程能力（contextIsolation: true） */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('moody', {
  /* 本地持久化 */
  load: () => ipcRenderer.invoke('data:load'),
  save: (state) => ipcRenderer.invoke('data:save', state),
  flush: () => ipcRenderer.invoke('data:flush'),

  /* 窗口控制 */
  collapse: () => ipcRenderer.send('win:collapse'),
  expand: () => ipcRenderer.send('win:expand'),
  toggleCollapse: () => ipcRenderer.send('win:toggle-collapse'),
  hideToTray: () => ipcRenderer.send('win:hide'),
  setAlwaysOnTop: (flag) => ipcRenderer.send('win:pin', flag),
  quit: () => ipcRenderer.send('app:quit'),
  info: () => ipcRenderer.invoke('app:info'),
  notify: (title, body) => ipcRenderer.send('notify', { title, body }),

  /* 主进程状态推送 */
  onState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('moody:state', handler);
    return () => ipcRenderer.removeListener('moody:state', handler);
  }
});
