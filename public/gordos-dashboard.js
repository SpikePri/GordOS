/**
 * GordOS Dashboard Engine
 * Drag-and-drop widget grid on the home view.
 * Saves/loads layout from /api/profile (dashboard_layout JSON column).
 */
(() => {
  'use strict';

  // ── Helpers ────────────────────────────────────────────────────────────────
  const $ = s => document.querySelector(s);
  const esc = s => String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  function timeAgo(date) {
    const s = Math.max(0, (Date.now() - date) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s/60)}m ago`;
    if (s < 86400) return `${Math.floor(s/3600)}h ago`;
    return `${Math.floor(s/86400)}d ago`;
  }
  function mk(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // ── Widget catalogue ───────────────────────────────────────────────────────
  const DEFS = {
    welcome:      { title: 'Welcome',        icon: '◈', size: 'md', build: buildWelcome },
    clock:        { title: 'Clock',          icon: '◷', size: 'sm', build: buildClock },
    quickactions: { title: 'Quick Actions',  icon: '▤', size: 'md', build: buildQuickActions },
    announcements:{ title: 'Announcements',  icon: '📢', size: 'md', build: buildAnnouncements },
    notes:        { title: 'Notes',          icon: '◻', size: 'md', build: buildNotes },
    activity:     { title: 'Activity',       icon: '◬', size: 'md', build: buildActivity },
    weather:      { title: 'Weather',        icon: '☁', size: 'sm', build: buildWeather },
    status:       { title: 'System Status',  icon: '◉', size: 'sm', build: buildStatus },
  };

  // ── Presets ────────────────────────────────────────────────────────────────
  const PRESETS = {
    minimal:      [{ id:'clock', size:'sm' }, { id:'quickactions', size:'md' }],
    productivity: [{ id:'welcome', size:'md' }, { id:'clock', size:'sm' }, { id:'notes', size:'lg' }, { id:'activity', size:'md', compact:true }, { id:'quickactions', size:'md' }],
    gaming:       [{ id:'clock', size:'sm' }, { id:'status', size:'sm' }, { id:'quickactions', size:'lg' }, { id:'activity', size:'md', compact:true }],
    personal:     [{ id:'welcome', size:'lg' }, { id:'announcements', size:'md' }, { id:'notes', size:'md' }, { id:'clock', size:'sm', compact:true }],
    full:         Object.keys(DEFS).map(id => ({ id, size: DEFS[id].size })),
  };
  const DEFAULT = PRESETS.productivity;

  // ── State ──────────────────────────────────────────────────────────────────
  let _layout = null;
  let _editMode = false;
  let _dragSrc = null;
  let _saveTimer = null;
  let _clockTick = null;
  let _weatherDone = false;
  let _notesTimer = null;
  let _editIdx = null;
  let _announcements = [];
  let _activity = [];
  let _notes = '';

  // ── Entry point called by app.js after sign-in ────────────────────────────
  window._gordosDashboardInit = async function () {
    _editMode = false;
    _weatherDone = false;
    document.body.classList.remove('dash-editing');

    const isAdmin = window._gordosUserRole === 'admin';
    const devBtn = document.getElementById('dev');
    const manageBtn = document.getElementById('manage');
    if (devBtn) devBtn.hidden = !isAdmin;
    if (manageBtn) manageBtn.hidden = !isAdmin;

    wireButtons();
    await Promise.all([loadLayout(), loadData()]);
    render();
    updateGreeting();
    setInterval(updateGreeting, 60000);
  };

  // ── Wire topbar / modal buttons ────────────────────────────────────────────
  function wireButtons() {
    bind('dashEditBtn',     toggleEdit);
    bind('dashDoneBtn',     toggleEdit);
    bind('dashResetBtn',    resetLayout);
    bind('dashPresetBtn',   () => { document.getElementById('presetModal').hidden = false; });
    bind('presetModalClose',() => { document.getElementById('presetModal').hidden = true; });
    bind('wmodalClose',     closeModal);
    bind('wmodalSave',      saveModal);
    bind('wmodalHide',      hideWidget);

    // Click-outside for modals
    for (const id of ['widgetModal', 'presetModal']) {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', e => { if (e.target === el) el.hidden = true; });
    }

    // Preset chips (both in edit bar and in preset modal)
    document.querySelectorAll('[data-preset]').forEach(b => {
      b.addEventListener('click', () => applyPreset(b.dataset.preset));
    });

    // Size buttons in modal
    document.querySelectorAll('[data-size]').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('[data-size]').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
      });
    });
  }

  function bind(id, fn) {
    document.getElementById(id)?.addEventListener('click', fn);
  }

  // ── Load / save layout ─────────────────────────────────────────────────────
  async function loadLayout() {
    try {
      const r = await fetch('/api/profile');
      if (!r.ok) { _layout = clone(DEFAULT); return; }
      const { profile } = await r.json();
      _notes = profile.notes || '';
      const saved = profile.dashboard_layout;
      _layout = Array.isArray(saved) && saved.length
        ? saved.filter(w => DEFS[w.id])
        : clone(DEFAULT);
      if (!_layout.length) _layout = clone(DEFAULT);
    } catch { _layout = clone(DEFAULT); }
  }

  function clone(arr) { return arr.map(w => ({ ...w })); }

  async function loadData() {
    try {
      const r = await fetch('/api/announcements');
      if (r.ok) { const d = await r.json(); _announcements = d.announcements || []; }
    } catch {}
    try {
      const r = await fetch('/api/stats');
      if (r.ok) { const d = await r.json(); _activity = d.recent || []; }
    } catch {}
  }

  function scheduleSave() {
    clearTimeout(_saveTimer);
    _saveTimer = setTimeout(async () => {
      try {
        await fetch('/api/profile', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dashboard_layout: _layout }),
        });
      } catch {}
    }, 1400);
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  function render() {
    const grid = document.getElementById('widgetGrid');
    if (!grid) return;
    clearInterval(_clockTick);
    grid.replaceChildren();
    _layout.forEach((item, idx) => {
      const def = DEFS[item.id];
      if (!def) return;
      grid.appendChild(mkWidget(item, idx));
    });
    startClock();
    if (!_weatherDone) loadWeather();
  }

  function mkWidget(item, idx) {
    const def = DEFS[item.id];
    const wrap = mk('div', `widget widget-${item.size || 'md'}${item.compact ? ' compact' : ''}`);
    wrap.dataset.idx = idx;
    wrap.dataset.wid = item.id;

    // Header — only show settings button in edit mode
    const head = mk('div', 'widget-head');
    const title = mk('div', 'widget-title');
    title.innerHTML = `<span class="widget-title-icon" aria-hidden="true">${def.icon}</span>${esc(item.title || def.title)}`;
    const cfg = mk('button', 'widget-settings-btn');
    cfg.type = 'button';
    cfg.textContent = '⚙';
    cfg.setAttribute('aria-label', 'Widget settings');
    cfg.title = 'Configure widget';
    cfg.addEventListener('click', e => { e.stopPropagation(); openModal(idx); });
    head.append(title, cfg);
    wrap.append(head);

    // Body
    const body = mk('div', 'widget-body');
    def.build(body, item);
    wrap.append(body);

    // Drag
    wrap.setAttribute('draggable', 'true');
    wrap.addEventListener('dragstart', dragStart);
    wrap.addEventListener('dragover',  dragOver);
    wrap.addEventListener('dragleave', dragLeave);
    wrap.addEventListener('drop',      dragDrop);
    wrap.addEventListener('dragend',   dragEnd);

    return wrap;
  }

  // ── Widget builders ────────────────────────────────────────────────────────

  function buildWelcome(body) {
    const name = window._gordosDisplayName || (window._gordosUserEmail || '').split('@')[0] || 'friend';
    const nameEl = mk('div', 'w-welcome-name');
    nameEl.id = 'w-welcome-name';
    nameEl.innerHTML = `Welcome back, <span>${esc(name)}</span>.`;
    const emailEl = mk('div', 'w-welcome-status');
    emailEl.textContent = window._gordosUserEmail || '';
    const pill = mk('span', 'w-welcome-pill');
    pill.innerHTML = `<i></i><span id="w-online-count">${document.getElementById('onlineCount')?.textContent || '–'}</span>&nbsp;ONLINE`;
    body.append(nameEl, emailEl, pill);
  }

  function buildClock(body) {
    const time = mk('div', 'w-clock-time');
    time.innerHTML = '<span id="w-clock-hm">00:00</span><span class="w-clock-secs" id="w-clock-s">:00</span>';
    const date = mk('div', 'w-clock-date');
    date.id = 'w-clock-date';
    body.append(time, date);
  }

  function buildQuickActions(body) {
    const grid = mk('div', 'w-actions-grid');
    const actions = [
      { icon: '▤', label: 'Document',      fn: () => window._gordosNav?.doc?.() },
      { icon: '◎', label: 'AI',            fn: () => window._gordosNav?.ai?.() },
      { icon: '◬', label: 'Group Chat',    fn: () => window._gordosNav?.chat?.() },
      { icon: '🔔', label: 'Notifications', fn: () => document.getElementById('notifBell')?.click() },
    ];
    actions.forEach(a => {
      const btn = mk('button', 'w-action-btn');
      btn.type = 'button';
      btn.innerHTML = `<span class="w-action-icon">${a.icon}</span><span class="w-action-label">${esc(a.label)}</span>`;
      btn.addEventListener('click', a.fn);
      grid.append(btn);
    });
    body.append(grid);
  }

  function buildAnnouncements(body) {
    const list = mk('div', 'w-announce-list');
    list.id = 'w-announce-list';
    if (!_announcements.length) {
      list.append(mk('div', 'announce-empty', 'No announcements yet.'));
    } else {
      _announcements.slice(0, 4).forEach(a => {
        const item = mk('div', `w-announce-item${a.read ? '' : ' unread'}`);
        item.innerHTML = `<div class="w-announce-item-title">${esc(a.title)}</div><div class="w-announce-item-time">${timeAgo(new Date(a.created_at))}</div>`;
        if (!a.read) {
          item.addEventListener('click', () => {
            item.classList.remove('unread');
            a.read = true;
            fetch('/api/announcements?action=read', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id }) }).catch(() => {});
          });
        }
        list.append(item);
      });
    }
    body.append(list);
  }

  function buildNotes(body) {
    const area = mk('textarea', 'w-notes-area');
    area.placeholder = 'Your private notes…';
    area.value = _notes;
    area.addEventListener('input', () => {
      _notes = area.value;
      clearTimeout(_notesTimer);
      _notesTimer = setTimeout(() => saveNotes(area.value), 1600);
    });
    body.append(area);
  }

  async function saveNotes(text) {
    try {
      await fetch('/api/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notes: text }) });
    } catch {}
  }

  function buildActivity(body) {
    const list = mk('div', 'w-activity-list');
    const kinds = { login: 'sign-in', doc_view: 'viewed doc' };
    if (!_activity.length) {
      list.append(mk('div', 'announce-empty', 'No activity yet.'));
    } else {
      _activity.slice(0, 5).forEach(r => {
        const row = mk('div', 'w-activity-item');
        row.append(
          mk('span', `w-activity-kind ${r.kind}`, kinds[r.kind] || r.kind),
          mk('span', 'w-activity-email', r.email),
          mk('span', 'w-activity-when', timeAgo(new Date(r.at)))
        );
        list.append(row);
      });
    }
    body.append(list);
  }

  function buildWeather(body) {
    const wrap = mk('div');
    wrap.id = 'w-weather-wrap';
    wrap.innerHTML = '<div class="w-weather-loading">Fetching weather…</div>';
    body.append(wrap);
  }

  function buildStatus(body) {
    const list = mk('div', 'w-status-list');
    [
      { label: 'GordOS API', key: 'api' },
      { label: 'AI Service', key: 'ai' },
      { label: 'Database',   key: 'db' },
    ].forEach(r => {
      const row = mk('div', 'w-status-row');
      const dot = mk('span', 'w-status-dot ok');
      dot.id = `w-status-dot-${r.key}`;
      const lbl = mk('span', 'w-status-label', r.label);
      const val = mk('span', 'w-status-value', 'Online');
      val.id = `w-status-val-${r.key}`;
      row.append(dot, lbl, val);
      list.append(row);
    });
    body.append(list);
    setTimeout(checkStatus, 500);
  }

  async function checkStatus() {
    try {
      const r = await fetch('/api/auth');
      const ok = r.ok || r.status === 401;
      setStatus('api', ok ? 'ok' : 'err', ok ? 'Online' : 'Error');
      setStatus('ai',  ok ? 'ok' : 'warn', ok ? 'Online' : 'Unknown');
      setStatus('db',  ok ? 'ok' : 'warn', ok ? 'Online' : 'Unknown');
    } catch {
      setStatus('api', 'err', 'Offline');
    }
  }

  function setStatus(key, state, val) {
    const dot = document.getElementById(`w-status-dot-${key}`);
    const valEl = document.getElementById(`w-status-val-${key}`);
    if (dot) dot.className = `w-status-dot ${state}`;
    if (valEl) valEl.textContent = val;
  }

  // ── Clock ──────────────────────────────────────────────────────────────────
  function startClock() {
    clearInterval(_clockTick);
    tick();
    _clockTick = setInterval(tick, 1000);
  }

  function tick() {
    const now = new Date();
    const hm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const s = pad(now.getSeconds());
    const DAYS   = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
    const MONTHS = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
    const dateStr = `${DAYS[now.getDay()]} · ${MONTHS[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
    const hmEl = document.getElementById('w-clock-hm');
    const sEl  = document.getElementById('w-clock-s');
    const dEl  = document.getElementById('w-clock-date');
    if (hmEl) hmEl.textContent = hm;
    if (sEl)  sEl.textContent  = ':' + s;
    if (dEl)  dEl.textContent  = dateStr;
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  // ── Greeting ───────────────────────────────────────────────────────────────
  function updateGreeting() {
    const h    = new Date().getHours();
    const name = window._gordosDisplayName || (window._gordosUserEmail || '').split('@')[0] || 'friend';
    const first = name.split(' ')[0];
    const prefix = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 21 ? 'Good evening' : 'Good night';
    const greet = document.getElementById('dashGreeting');
    const sub   = document.getElementById('dashSubGreeting');
    if (greet) greet.innerHTML = `${prefix}, <span>${esc(first)}</span>.`;
    if (sub) {
      const now = new Date();
      const DAYS   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
      const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      sub.textContent = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;
    }
    // Also refresh welcome widget name
    const wn = document.getElementById('w-welcome-name');
    if (wn) wn.innerHTML = `Welcome back, <span>${esc(first)}</span>.`;
  }

  // Called by gordos-features.js after profile save
  window._gordosDashboardOnProfileUpdate = updateGreeting;

  // ── Weather via Open-Meteo (no API key) ────────────────────────────────────
  // Uses IP geolocation (wtfismyip) as fallback if browser geolocation denied
  async function loadWeather() {
    _weatherDone = true;
    const wrap = document.getElementById('w-weather-wrap');
    if (!wrap) return;

    async function fetchWeatherFor(lat, lon) {
      const r = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&current_weather=true&temperature_unit=celsius`
      );
      if (!r.ok) throw new Error('weather');
      return (await r.json()).current_weather;
    }

    async function getIPLocation() {
      // ipapi.co returns JSON with lat/lon, no key needed, 1000 req/day free
      const r = await fetch('https://ipapi.co/json/');
      if (!r.ok) throw new Error('ip');
      const d = await r.json();
      if (!d.latitude || !d.longitude) throw new Error('ip');
      return { lat: d.latitude, lon: d.longitude, city: d.city || '' };
    }

    wrap.innerHTML = '<div class="w-weather-loading">Loading weather…</div>';

    let lat, lon, locationLabel = '';

    // Try browser geolocation first (silent — don't block on permission prompt)
    if (navigator.geolocation) {
      try {
        const pos = await new Promise((res, rej) => {
          navigator.geolocation.getCurrentPosition(res, rej, { timeout: 4000, maximumAge: 300000 });
        });
        lat = pos.coords.latitude;
        lon = pos.coords.longitude;
        locationLabel = `${lat.toFixed(1)}°, ${lon.toFixed(1)}°`;
      } catch {
        // Geolocation denied or timed out — fall through to IP
      }
    }

    // IP fallback
    if (lat === undefined) {
      try {
        const ip = await getIPLocation();
        lat = ip.lat; lon = ip.lon; locationLabel = ip.city;
      } catch {
        wrap.innerHTML = '<div class="w-weather-loading">Weather unavailable.</div>';
        return;
      }
    }

    try {
      const cw = await fetchWeatherFor(lat, lon);
      const ICONS = { 0:'☀️',1:'🌤',2:'⛅',3:'☁️',45:'🌫',48:'🌫',51:'🌦',53:'🌦',55:'🌧',61:'🌧',63:'🌧',65:'🌧',71:'🌨',73:'🌨',75:'❄️',80:'🌦',81:'🌧',82:'⛈',95:'⛈',99:'⛈' };
      const DESCS = { 0:'Clear',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Foggy',51:'Drizzle',61:'Rain',71:'Snow',80:'Showers',95:'Thunderstorm' };
      const icon = ICONS[cw.weathercode] || '🌡';
      const desc = DESCS[cw.weathercode] || 'Unknown';
      const temp = Math.round(cw.temperature);
      const wind = Math.round(cw.windspeed);
      wrap.innerHTML = `
        <div class="w-weather-main">
          <span class="w-weather-icon">${icon}</span>
          <div>
            <div class="w-weather-temp">${temp}°C</div>
            <div class="w-weather-desc">${esc(desc)}</div>
          </div>
        </div>
        <div class="w-weather-loc">📍 ${esc(locationLabel)} · 💨 ${wind} km/h</div>`;
    } catch {
      wrap.innerHTML = '<div class="w-weather-loading">Weather unavailable.</div>';
    }
  }

  // ── Drag and drop ──────────────────────────────────────────────────────────
  function dragStart(e) {
    if (!_editMode) { e.preventDefault(); return; }
    _dragSrc = this;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dataset.idx);
  }
  function dragOver(e) {
    if (!_editMode || !_dragSrc || this === _dragSrc) return;
    e.preventDefault();
    this.classList.add('drag-over');
  }
  function dragLeave() { this.classList.remove('drag-over'); }
  function dragDrop(e) {
    if (!_editMode || !_dragSrc || this === _dragSrc) return;
    e.preventDefault();
    this.classList.remove('drag-over');
    const from = parseInt(_dragSrc.dataset.idx, 10);
    const to   = parseInt(this.dataset.idx, 10);
    if (isNaN(from) || isNaN(to) || from === to) return;
    const [moved] = _layout.splice(from, 1);
    _layout.splice(to, 0, moved);
    render();
    scheduleSave();
  }
  function dragEnd() {
    this.classList.remove('dragging');
    document.querySelectorAll('.widget').forEach(w => w.classList.remove('drag-over'));
    _dragSrc = null;
  }

  // ── Edit mode ──────────────────────────────────────────────────────────────
  function toggleEdit() {
    _editMode = !_editMode;
    document.body.classList.toggle('dash-editing', _editMode);
    const btn = document.getElementById('dashEditBtn');
    if (btn) { btn.textContent = _editMode ? '✦ Editing' : '✦ Edit'; btn.setAttribute('aria-pressed', String(_editMode)); }
    document.getElementById('dashEditBar').hidden = !_editMode;
  }

  function resetLayout() {
    _layout = clone(DEFAULT);
    render();
    scheduleSave();
    if (_editMode) toggleEdit();
    window.toast?.('Layout reset.', 'info');
  }

  function applyPreset(name) {
    const preset = PRESETS[name];
    if (!preset) return;
    _layout = clone(preset);
    render();
    scheduleSave();
    document.getElementById('presetModal').hidden = true;
    document.getElementById('dashEditBar').hidden = true;
    if (_editMode) { _editMode = false; document.body.classList.remove('dash-editing'); const b = document.getElementById('dashEditBtn'); if (b) { b.textContent = '✦ Edit'; b.setAttribute('aria-pressed','false'); } }
    window.toast?.(`Layout: ${name}.`, 'success');
  }

  // ── Widget modal ───────────────────────────────────────────────────────────
  function openModal(idx) {
    _editIdx = idx;
    const item = _layout[idx];
    const def  = DEFS[item.id];
    document.getElementById('wmodalTitle').textContent = def.title + ' settings';
    document.getElementById('wmodalTitleInput').value = item.title || '';
    document.getElementById('wmodalCompact').checked  = !!item.compact;
    document.querySelectorAll('[data-size]').forEach(b => b.classList.toggle('active', b.dataset.size === (item.size || 'md')));
    document.getElementById('widgetModal').hidden = false;
  }

  function closeModal() { document.getElementById('widgetModal').hidden = true; _editIdx = null; }

  function saveModal() {
    if (_editIdx === null) return;
    const item   = _layout[_editIdx];
    const title  = document.getElementById('wmodalTitleInput').value.trim();
    const compact= document.getElementById('wmodalCompact').checked;
    const sizeEl = document.querySelector('[data-size].active');
    item.title   = title || undefined;
    item.compact = compact;
    item.size    = sizeEl?.dataset.size || 'md';
    render();
    scheduleSave();
    closeModal();
  }

  function hideWidget() {
    if (_editIdx === null) return;
    _layout.splice(_editIdx, 1);
    render();
    scheduleSave();
    closeModal();
    window.toast?.('Widget hidden. Reset layout to restore it.', 'info');
  }

  // ── Notes persistence through profile API ──────────────────────────────────
  // The /api/profile PUT already handles arbitrary fields we pass.
  // We added `notes` column in migration 003 — if not yet run, it silently ignores.

  // ── Refresh widget data when returning to home ─────────────────────────────
  let _prevHidden = true;
  setInterval(() => {
    const home = document.getElementById('homeView');
    if (!home) return;
    if (!home.hidden && _prevHidden) {
      _prevHidden = false;
      loadData().then(() => {
        // Re-render announcement widget in-place
        const awl = document.getElementById('w-announce-list');
        if (awl) {
          const tmp = mk('div');
          buildAnnouncements(tmp, {});
          awl.replaceWith(tmp.firstChild);
        }
      });
      updateGreeting();
    } else if (home.hidden) {
      _prevHidden = true;
    }
  }, 500);

})();
