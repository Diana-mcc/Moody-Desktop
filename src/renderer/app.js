/* ===========================================================
   Moody · 渲染进程逻辑
   心情打卡 / 碎碎念 / 待办 / 治愈短句 / 倒计时
   全部数据通过 preload 桥写入 %APPDATA%\Moody\moody-data.json
   =========================================================== */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const api = window.moody;

  const MOODS = [
    { key: 'calm',  emoji: '😌', label: '平静' },
    { key: 'nice',  emoji: '🙂', label: '还不错' },
    { key: 'happy', emoji: '🥰', label: '开心' },
    { key: 'down',  emoji: '😔', label: '低落' },
    { key: 'tired', emoji: '😣', label: '疲惫' }
  ];

  const QUOTES = [
    { text: '今天也辛苦啦，先给自己倒一杯温水吧。', from: '给自己的一句话' },
    { text: '不必着急，花开各有其时。', from: '慢慢来' },
    { text: '你已经做得很好了，真的。', from: '轻轻说给你听' },
    { text: '允许自己偶尔什么都不做，也是一种本事。', from: '关于休息' },
    { text: '风会记得每一朵花的香，日子也会记得你的努力。', from: '小札记' },
    { text: '把今天过好，就是对明天最温柔的交代。', from: '今日份' },
    { text: '情绪只是路过，不用急着请它坐下。', from: '云朵便签' },
    { text: '慢一点没关系，方向还在就好。', from: '散步时想到' },
    { text: '你不需要发光，安静地存在也很可爱。', from: '夜灯' },
    { text: '深呼吸一次，肩膀就松一点点。', from: '呼吸练习' },
    { text: '小小的进步，也值得被认真庆祝。', from: '给今天' },
    { text: '世界有点吵，先照顾好自己的心跳。', from: '耳边风' },
    { text: '下雨天也可以是好天气，看你带没带伞。', from: '窗边' },
    { text: '别和昨天的自己较劲，你们都在长大。', from: '旧日记' },
    { text: '累了就靠一会儿，我在这儿陪你。', from: 'Moody' },
    { text: '把烦恼写在纸上，然后让它随风吹走。', from: '碎碎念' },
    { text: '一杯热茶的时间，足够把心捂暖。', from: '午后' },
    { text: '你值得一段不被催促的时光。', from: '给自己' },
    { text: '月亮不赶路，也照样照亮了整片夜空。', from: '晚安' },
    { text: '没关系的，明天还可以重新开始。', from: '临睡前' },
    { text: '把注意力放回呼吸上，此刻就是安全的。', from: '安静一会儿' },
    { text: '喜欢的东西慢慢收集，日子慢慢变甜。', from: '小收藏' },
    { text: '你比自己想象的要更有力气一点。', from: '悄悄话' },
    { text: '晴天晒被子，阴天晒心情，都很好。', from: '生活笔记' }
  ];

  const PRESETS = [5, 10, 15, 25];
  const RING_C = 2 * Math.PI * 68;
  const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

  let state = null;
  let collapsed = false;
  let alwaysOnTop = true;
  let toastTimer = null;
  let lastTimerPersist = 0;
  let lastFinishHandled = false;

  /* ---------------- 工具 ---------------- */
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function shiftDay(key, delta) {
    const [y, m, d] = key.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta);
    return dateKey(dt);
  }
  function hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmtTime(ts) {
    const d = new Date(ts);
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function fmtClock(sec) {
    sec = Math.max(0, Math.ceil(sec));
    if (sec >= 3600) return `${pad(Math.floor(sec / 3600))}:${pad(Math.floor(sec % 3600 / 60))}:${pad(sec % 60)}`;
    return `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
  }
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1900);
  }
  function save() { api.save(state); }
  function chime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [0, 0.28].forEach((delay, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = i === 0 ? 660 : 880;
        gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + delay + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.65);
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.7);
      });
      setTimeout(() => ctx.close(), 1600);
    } catch (_) { /* 静音环境下忽略 */ }
  }

  /* ---------------- 数据初始化 ---------------- */
  function normalize(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    return {
      version: 1,
      moods: s.moods && typeof s.moods === 'object' ? s.moods : {},
      notes: Array.isArray(s.notes) ? s.notes.slice(0, 30) : [],
      todos: Array.isArray(s.todos) ? s.todos.slice(0, 20) : [],
      quote: s.quote || null,
      quoteDate: s.quoteDate || '',
      timer: Object.assign({ duration: 300, remaining: 300, endAt: 0, running: false, label: '5 分钟' }, s.timer || {}),
      tab: ['today', 'notes', 'todos', 'focus'].includes(s.tab) ? s.tab : 'today'
    };
  }

  async function init() {
    state = normalize(await api.load());
    try {
      const info = await api.info();
      collapsed = !!info.collapsed;
      alwaysOnTop = info.alwaysOnTop !== false;
      $('#footInfo').textContent = `Moody v${info.version} · 数据只保存在这台电脑上`;
    } catch (_) { /* 浏览器调试模式兜底 */ }

    api.onState((s) => {
      collapsed = !!s.collapsed;
      alwaysOnTop = s.alwaysOnTop !== false;
      applyWindowState();
    });

    ensureQuote();
    bindEvents();
    applyWindowState();
    switchTab(state.tab, true);
    renderHeader();
    renderAll();
    resumeTimer();
    setInterval(tick, 200);
    setInterval(renderHeader, 60000);
  }

  /* ---------------- 顶部问候 ---------------- */
  function renderHeader() {
    const now = new Date();
    $('#helloDate').textContent = `${now.getMonth() + 1}月${now.getDate()}日 · ${WEEKDAYS[now.getDay()]}`;
    const h = now.getHours();
    const words = h < 6 ? '夜深了，早点休息呀。' : h < 11 ? '早上好，今天也慢慢来。'
      : h < 14 ? '午安，记得好好吃饭。' : h < 18 ? '下午好，歇一小会儿吧。'
      : h < 22 ? '晚上好，今天辛苦啦。' : '夜安，把心事放一放。';
    $('#helloWord').textContent = words;
    $('#brandSub').textContent = h < 11 ? '早呀' : h < 18 ? '陪你慢慢来' : '晚安';
  }

  /* ---------------- 治愈短句 ---------------- */
  function ensureQuote() {
    const today = dateKey();
    if (state.quoteDate !== today || !state.quote) {
      state.quote = QUOTES[hash(today) % QUOTES.length];
      state.quoteDate = today;
      save();
    }
  }
  function renderQuote() {
    $('#quoteText').textContent = state.quote.text;
    $('#quoteFrom').textContent = '— ' + state.quote.from;
  }
  function nextQuote() {
    let q = state.quote;
    while (q.text === state.quote.text) q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    state.quote = q;
    state.quoteDate = dateKey();
    save();
    renderQuote();
  }

  /* ---------------- 心情打卡 ---------------- */
  function streakCount() {
    let key = dateKey();
    if (!state.moods[key]) key = shiftDay(key, -1);
    let n = 0;
    while (state.moods[key] && n < 3650) { n++; key = shiftDay(key, -1); }
    return n;
  }
  function renderMoods() {
    const today = dateKey();
    const cur = state.moods[today];
    $('#moods').innerHTML = MOODS.map(m => `
      <button class="mood ${cur && cur.key === m.key ? 'selected' : ''}" data-key="${m.key}" title="${m.label}">
        <span class="m-emoji">${m.emoji}</span><span class="m-label">${m.label}</span>
      </button>`).join('');
    $$('#moods .mood').forEach(btn => btn.addEventListener('click', () => pickMood(btn.dataset.key)));
    $('#moodHint').textContent = cur ? `今天是「${cur.label}」，可以再改哦` : '轻轻点一下就好';
    const streak = streakCount();
    $('#streakText').textContent = `已连续打卡 ${streak} 天`;
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const k = shiftDay(today, -i);
      const m = state.moods[k];
      days.push(`<div class="day ${m ? 'has' : ''} ${i === 0 ? 'today' : ''}" title="${k}${m ? ' · ' + m.label : ''}">${m ? m.emoji : ''}</div>`);
    }
    $('#week').innerHTML = days.join('');
  }
  function pickMood(key) {
    const m = MOODS.find(x => x.key === key);
    if (!m) return;
    const today = dateKey();
    const same = state.moods[today] && state.moods[today].key === key;
    if (same) delete state.moods[today];
    else state.moods[today] = { key, emoji: m.emoji, label: m.label, ts: Date.now() };
    save();
    renderMoods();
    renderOverview();
    renderMini();
    toast(same ? '已取消今天的打卡' : `记下啦，${m.label}的一天 ♡`);
  }

  /* ---------------- 碎碎念 ---------------- */
  function renderNotes() {
    $('#noteTotal').textContent = `共 ${state.notes.length} 条`;
    const list = $('#noteList');
    if (!state.notes.length) {
      list.innerHTML = '<div class="empty">还没有碎碎念 🫧<br/>想到什么，就写一句吧</div>';
      return;
    }
    list.innerHTML = state.notes.map(n => `
      <div class="item" data-id="${n.id}">
        <div class="note-text">${esc(n.text)}</div>
        <div class="note-foot"><span class="note-time">${fmtTime(n.ts)}</span>
          <button class="del" title="删掉" aria-label="删掉"><svg><use href="#i-trash"/></svg></button></div>
      </div>`).join('');
    $$('#noteList .del').forEach(b => b.addEventListener('click', () => {
      const id = b.closest('.item').dataset.id;
      state.notes = state.notes.filter(n => n.id !== id);
      save(); renderNotes(); renderOverview();
      toast('轻轻放下了这一句');
    }));
  }
  function addNote() {
    const input = $('#noteInput');
    const text = input.value.trim();
    if (!text) { toast('先写点什么吧～'); input.focus(); return; }
    state.notes.unshift({ id: uid(), text: text.slice(0, 140), ts: Date.now() });
    state.notes = state.notes.slice(0, 30);
    input.value = '';
    $('#noteCount').textContent = '0 / 140';
    save(); renderNotes(); renderOverview();
    toast('记下啦，只有你看得到 ♡');
  }

  /* ---------------- 待办清单 ---------------- */
  function renderTodos() {
    const total = state.todos.length;
    const done = state.todos.filter(t => t.done).length;
    $('#todoTotal').textContent = `${total} 件`;
    $('#todoProgressText').textContent = total
      ? `完成 ${done} / ${total}${done === total ? ' · 全都做好啦 🎉' : ''}`
      : '还没有待办，轻松一下';
    $('#progressFill').style.width = total ? `${Math.round(done / total * 100)}%` : '0%';
    const list = $('#todoList');
    if (!total) {
      list.innerHTML = '<div class="empty">清单空空的 🌱<br/>加一件小小的事试试</div>';
      return;
    }
    list.innerHTML = state.todos.map(t => `
      <div class="item todo-item" data-id="${t.id}">
        <button class="check ${t.done ? 'done' : ''}" title="${t.done ? '取消完成' : '完成'}"><svg><use href="#i-check"/></svg></button>
        <span class="todo-text ${t.done ? 'done' : ''}">${esc(t.text)}</span>
        <button class="del" title="删掉"><svg><use href="#i-trash"/></svg></button>
      </div>`).join('');
    $$('#todoList .check').forEach(b => b.addEventListener('click', () => {
      const id = b.closest('.item').dataset.id;
      const t = state.todos.find(x => x.id === id);
      if (t) { t.done = !t.done; save(); renderTodos(); renderOverview(); renderMini(); }
    }));
    $$('#todoList .del').forEach(b => b.addEventListener('click', () => {
      const id = b.closest('.item').dataset.id;
      state.todos = state.todos.filter(t => t.id !== id);
      save(); renderTodos(); renderOverview(); renderMini();
    }));
  }
  function addTodo() {
    const input = $('#todoInput');
    const text = input.value.trim();
    if (!text) { toast('写一件小事吧～'); input.focus(); return; }
    if (state.todos.length >= 20) { toast('清单满啦，先完成几件吧'); return; }
    state.todos.push({ id: uid(), text: text.slice(0, 60), done: false, ts: Date.now() });
    input.value = '';
    save(); renderTodos(); renderOverview(); renderMini();
  }

  /* ---------------- 倒计时 ---------------- */
  function remainingSec() {
    const t = state.timer;
    if (t.running && t.endAt) return Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000));
    return Math.max(0, Math.ceil(t.remaining));
  }
  function renderTimer() {
    const t = state.timer;
    const r = remainingSec();
    $('#timeText').textContent = fmtClock(r);
    $('#ringFill').style.strokeDashoffset = String(RING_C * (1 - Math.max(0, Math.min(1, r / (t.duration || 1)))));
    $('#ringFill').style.stroke = r === 0 ? '#F6B7CF' : '#A7C7E7';
    $('#timeSub').textContent = t.running ? '专注中 · 慢慢来'
      : r === 0 ? '完成啦，休息一下' : (r < t.duration ? '已暂停' : '准备开始');
    $('#timerLabel').textContent = t.label;
    const start = $('#btnStart');
    start.querySelector('use').setAttribute('href', t.running ? '#i-pause' : '#i-play');
    start.querySelector('span').textContent = t.running ? '暂停' : (r < t.duration && r > 0 ? '继续' : '开始');
    $$('#presets .chip').forEach(c => c.classList.toggle('on', Number(c.dataset.min) * 60 === t.duration));
  }
  function renderPresets() {
    $('#presets').innerHTML = PRESETS.map(m => `<button class="chip" data-min="${m}">${m} 分钟</button>`).join('');
    $$('#presets .chip').forEach(c => c.addEventListener('click', () => setDuration(Number(c.dataset.min))));
  }
  function setDuration(min) {
    min = Math.max(1, Math.min(180, Math.round(min)));
    state.timer = { duration: min * 60, remaining: min * 60, endAt: 0, running: false, label: `${min} 分钟` };
    save(); renderTimer(); renderOverview(); renderMini();
    toast(`设定为 ${min} 分钟`);
  }
  function toggleTimer() {
    const t = state.timer;
    if (t.running) {
      t.remaining = remainingSec();
      t.running = false; t.endAt = 0;
    } else {
      if (t.remaining <= 0) t.remaining = t.duration;
      t.running = true;
      t.endAt = Date.now() + t.remaining * 1000;
      lastFinishHandled = false;
    }
    save(); renderTimer(); renderOverview(); renderMini();
  }
  function finishTimer(fromResume) {
    const t = state.timer;
    t.running = false; t.remaining = 0; t.endAt = 0;
    save(); renderTimer(); renderOverview(); renderMini();
    if (!fromResume) { chime(); toast('时间到啦，起来动一动吧 ♡'); }
    else toast('上次的专注已经完成啦');
    try { api.notify('Moody · 该休息一下啦', '做得很好，起身喝口水、看看远处吧 ♡'); } catch (_) { }
  }
  function resumeTimer() {
    const t = state.timer;
    if (t.running && t.endAt && t.endAt <= Date.now()) finishTimer(true);
    else if (t.running) { lastFinishHandled = false; renderTimer(); }
  }
  function tick() {
    const t = state.timer;
    if (!t.running) return;
    const r = remainingSec();
    if (r <= 0) { if (!lastFinishHandled) { lastFinishHandled = true; finishTimer(false); } return; }
    renderTimer();
    renderMini();
    if (Date.now() - lastTimerPersist > 5000) {
      lastTimerPersist = Date.now();
      t.remaining = r;
      save();
    }
  }

  /* ---------------- 概览 / 折叠窄条 ---------------- */
  function renderOverview() {
    $('#ovTodo').textContent = state.todos.filter(t => !t.done).length;
    $('#ovNote').textContent = state.notes.length;
    $('#ovTimer').textContent = state.timer.running ? fmtClock(remainingSec())
      : (state.timer.remaining === 0 ? '完成' : '休息中');
  }
  function renderMini() {
    const m = state.moods[dateKey()];
    $('#miniMood').textContent = m ? m.emoji : '🌿';
    $('#miniTimer').textContent = state.timer.running ? fmtClock(remainingSec())
      : (state.timer.remaining < state.timer.duration ? '暂停' : `${Math.round(state.timer.duration / 60)}分`);
    $('#miniTodo').textContent = state.todos.filter(t => !t.done).length;
    $('#miniStreak').textContent = `${streakCount()}天`;
  }
  function renderAll() {
    renderMoods(); renderQuote(); renderNotes(); renderTodos();
    renderPresets(); renderTimer(); renderOverview(); renderMini();
  }

  /* ---------------- 窗口 / 导航 ---------------- */
  function applyWindowState() {
    document.body.classList.toggle('collapsed', collapsed);
    $('#btnPin').classList.toggle('on', alwaysOnTop);
    $('#btnPin').title = alwaysOnTop ? '取消置顶' : '窗口置顶';
  }
  function switchTab(tab, silent) {
    if (!['today', 'notes', 'todos', 'focus'].includes(tab)) return;
    $$('.view').forEach(v => v.classList.toggle('active', v.dataset.view === tab));
    $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    $('#content').scrollTop = 0;
    if (state.tab !== tab) { state.tab = tab; save(); }
    if (!silent) $('#content').scrollTop = 0;
  }
  function bindEvents() {
    $('#btnPin').addEventListener('click', () => api.setAlwaysOnTop(!alwaysOnTop));
    $('#btnCollapse').addEventListener('click', () => api.collapse());
    $('#btnExpand').addEventListener('click', () => api.expand());
    $('#btnMin').addEventListener('click', () => api.hideToTray());
    $('#btnClose').addEventListener('click', () => api.hideToTray());
    $('#btnQuote').addEventListener('click', nextQuote);
    $$('.tab').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

    $('#btnNote').addEventListener('click', addNote);
    $('#noteInput').addEventListener('input', (e) => { $('#noteCount').textContent = `${e.target.value.length} / 140`; });
    $('#noteInput').addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); addNote(); }
    });
    $('#btnTodo').addEventListener('click', addTodo);
    $('#todoInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') addTodo(); });

    $('#btnStart').addEventListener('click', toggleTimer);
    $('#btnReset').addEventListener('click', () => setDuration(Math.round(state.timer.duration / 60)));
    $('#btnCustom').addEventListener('click', () => setDuration(Number($('#customMin').value) || 8));
  }

  init();
})();
