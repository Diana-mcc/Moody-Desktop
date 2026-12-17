'use strict';

/**
 * 极简 JSON 本地持久化（零依赖）
 * - 写入采用「临时文件 + 原子重命名」，避免断电/退出时写坏数据
 * - 120ms 合并写入，减少频繁 IO
 * - 所有数据落在 app.getPath('userData')，即 %APPDATA%\Moody
 */
const fs = require('fs');
const path = require('path');

class Store {
  constructor(file, defaults) {
    this.file = file;
    this.tmp = file + '.tmp';
    this.defaults = JSON.parse(JSON.stringify(defaults));
    this.data = JSON.parse(JSON.stringify(defaults));
    this.timer = null;
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.file)) {
        const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
        this.data = Object.assign({}, this.defaults, parsed);
      }
    } catch (err) {
      console.error('[Moody] 数据读取失败，使用默认值：', err);
      // 保留一份损坏文件便于排查，不让应用崩溃
      try { fs.copyFileSync(this.file, this.file + '.bak'); } catch (_) { /* ignore */ }
      this.data = JSON.parse(JSON.stringify(this.defaults));
    }
    return this.data;
  }

  get() {
    return this.data;
  }

  set(next) {
    this.data = next;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 120);
  }

  /** 读写单个字段 */
  patch(partial) {
    this.set(Object.assign({}, this.data, partial));
  }

  flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.tmp, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(this.tmp, this.file);
    } catch (err) {
      // Windows 上文件被占用时退化为直写
      try { fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8'); }
      catch (e) { console.error('[Moody] 数据写入失败：', e); }
    }
  }
}

const DEFAULT_DATA = {
  version: 1,
  moods: {},            // { 'YYYY-MM-DD': { key, emoji, label, ts } }
  notes: [],            // [{ id, text, ts }]
  todos: [],            // [{ id, text, done, ts }]
  quote: null,          // { text, from }
  quoteDate: '',
  timer: { duration: 300, remaining: 300, endAt: 0, running: false, label: '5 分钟' },
  tab: 'today'
};

const DEFAULT_WINDOW = {
  x: null,
  y: null,
  collapsed: false,
  alwaysOnTop: true
};

module.exports = { Store, DEFAULT_DATA, DEFAULT_WINDOW };
