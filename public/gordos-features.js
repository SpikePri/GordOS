(() => {
  'use strict';

  // ── Helpers ────────────────────────────────────────────────────────────────
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  function timeAgo(date) {
    const s = Math.max(0, (Date.now() - date) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
    return date.toLocaleDateString();
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // ── Boot screen ────────────────────────────────────────────────────────────
  const boot = document.getElementById('bootScreen');
  if (boot) {
    const dismiss = () => boot.classList.add('done');
    setTimeout(dismiss, 2800);
    document.addEventListener('click', dismiss, { once: true });
    document.addEventListener('keydown', dismiss, { once: true });
  }

  // ── Toast system ──────────────────────────────────────────────────────────
  function toast(message, type = 'info', duration = 3500) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    const t = el('div', `toast ${type}`);
    t.innerHTML = `<span class="toast-icon" aria-hidden="true">${icons[type] || 'ℹ'}</span><span class="toast-text">${esc(message)}</span>`;
    container.appendChild(t);
    const remove = () => {
      t.classList.add('exit');
      t.addEventListener('animationend', () => t.remove(), { once: true });
    };
    const timer = setTimeout(remove, duration);
    t.addEventListener('click', () => { clearTimeout(timer); remove(); });
  }
  window.toast = toast;

  // ── Custom cursor ─────────────────────────────────────────────────────────
  const glowEl = document.getElementById('cursor-glow');
  const dotEl = document.getElementById('cursor-dot');
  if (glowEl && dotEl && window.matchMedia('(pointer: fine)').matches) {
    let mx = -200, my = -200, gx = -200, gy = -200;
    document.addEventListener('mousemove', e => {
      mx = e.clientX; my = e.clientY;
      dotEl.style.left = mx + 'px';
      dotEl.style.top = my + 'px';
    });
    (function loop() {
      gx += (mx - gx) * 0.1;
      gy += (my - gy) * 0.1;
      glowEl.style.left = gx + 'px';
      glowEl.style.top = gy + 'px';
      requestAnimationFrame(loop);
    })();
    const addHover = (el) => {
      if (el.dataset.chBound) return;
      el.dataset.chBound = '1';
      el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'));
      el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'));
    };
    document.querySelectorAll('button, a, input, textarea, [role="button"]').forEach(addHover);
    new MutationObserver(() => {
      document.querySelectorAll('button:not([data-ch-bound]), a:not([data-ch-bound]), [role="button"]:not([data-ch-bound])').forEach(addHover);
    }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('mousedown', () => document.body.classList.add('cursor-click'));
    document.addEventListener('mouseup', () => document.body.classList.remove('cursor-click'));
  }

  // ── Clock & greeting ───────────────────────────────────────────────────────
  function updateClock() {
    const clockEl = document.getElementById('clockDisplay');
    const dateEl = document.getElementById('dateDisplay');
    const greetEl = document.getElementById('greetingDisplay');
    if (!clockEl) return;
    const now = new Date();
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    clockEl.textContent = `${h}:${m}:${s}`;
    if (dateEl) {
      const days = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
      const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
      dateEl.textContent = `${days[now.getDay()]} · ${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
    }
    if (greetEl) {
      const hr = now.getHours();
      const firstName = (window._gordosDisplayName || '').split(' ')[0];
      const suffix = firstName ? `, ${firstName}` : '';
      greetEl.textContent =
        hr < 5  ? `Still up${suffix}?` :
        hr < 12 ? `Good morning${suffix}` :
        hr < 17 ? `Good afternoon${suffix}` :
        hr < 21 ? `Good evening${suffix}` :
                  `Good night${suffix}`;
    }
  }
  setInterval(updateClock, 1000);
  updateClock();

  // ── Announcements ─────────────────────────────────────────────────────────
  let _announcements = [];

  async function loadAnnouncements() {
    try {
      const r = await fetch('/api/announcements');
      if (!r.ok) return;
      const { announcements } = await r.json();
      _announcements = announcements || [];
      renderAnnouncements();
      updateNotifBadge();
    } catch { /* non-critical */ }
  }

  function renderAnnouncements() {
    const list = document.getElementById('announceList');
    const badge = document.getElementById('announceBadge');
    if (!list) return;
    const unread = _announcements.filter(a => !a.read);
    if (badge) {
      if (unread.length) { badge.textContent = unread.length; badge.hidden = false; }
      else badge.hidden = true;
    }
    if (!_announcements.length) {
      list.innerHTML = '<div class="announce-empty">No announcements yet.</div>';
      return;
    }
    list.replaceChildren(..._announcements.map(a => {
      const div = el('div', `announce-item${a.read ? '' : ' unread'}${a.pinned ? ' pinned' : ''}`);
      div.innerHTML = `<div class="announce-title">${esc(a.title)}</div><div class="announce-body">${esc(a.body)}</div><div class="announce-meta"><span>${timeAgo(new Date(a.created_at))}</span>${a.pinned ? '<span>Pinned</span>' : ''}</div>`;
      if (!a.read) {
        div.addEventListener('click', () => markRead(a, div));
      }
      return div;
    }));
  }

  async function markRead(announcement, divEl) {
    if (announcement.read) return;
    divEl?.classList.remove('unread');
    announcement.read = true;
    updateNotifBadge();
    try {
      await fetch('/api/announcements?action=read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: announcement.id }),
      });
    } catch { /* best-effort */ }
  }

  function updateNotifBadge() {
    const count = document.getElementById('notifCount');
    const unread = _announcements.filter(a => !a.read).length;
    if (count) {
      if (unread > 0) { count.textContent = unread; count.hidden = false; }
      else count.hidden = true;
    }
    renderNotifDrawer();
  }

  function renderNotifDrawer() {
    const list = document.getElementById('notifList');
    if (!list) return;
    if (!_announcements.length) {
      list.innerHTML = '<div class="notif-empty">Nothing here yet.</div>';
      return;
    }
    list.replaceChildren(..._announcements.map(a => {
      const div = el('div', `notif-item${a.read ? '' : ' unread'}`);
      div.innerHTML = `<div class="notif-item-title">${a.read ? '' : '<span class="unread-dot"></span>'}<span>${esc(a.title)}</span></div><div class="notif-item-body">${esc(a.body)}</div><div class="notif-item-time">${timeAgo(new Date(a.created_at))}</div>`;
      if (!a.read) {
        div.addEventListener('click', () => {
          div.classList.remove('unread');
          div.querySelector('.unread-dot')?.remove();
          markRead(a, null);
          // also update home list
          renderAnnouncements();
        });
      }
      return div;
    }));
  }

  // Notification bell toggle
  document.getElementById('notifBell')?.addEventListener('click', e => {
    e.stopPropagation();
    const nd = document.getElementById('notifDrawer');
    const pd = document.getElementById('profileDrawer');
    if (pd && !pd.hidden) pd.hidden = true;
    if (nd) nd.hidden = !nd.hidden;
  });

  document.getElementById('markAllRead')?.addEventListener('click', async () => {
    const unread = _announcements.filter(a => !a.read);
    for (const a of unread) {
      a.read = true;
      try {
        await fetch('/api/announcements?action=read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: a.id }),
        });
      } catch { /* best-effort */ }
    }
    updateNotifBadge();
    renderNotifDrawer();
    renderAnnouncements();
  });

  // ── User profile ──────────────────────────────────────────────────────────
  let _profile = {};
  window._gordosDisplayName = '';
  const ACCENTS = ['#477dff','#a855f7','#e45dba','#3dd6f5','#63ffb7','#ff6b6b','#ffd166'];

  // Restore preferences from localStorage immediately
  try {
    const savedAccent = localStorage.getItem('gordos_accent');
    if (savedAccent && /^#[0-9a-fA-F]{6}$/.test(savedAccent)) applyAccent(savedAccent, false);
    if (localStorage.getItem('gordos_compact') === '1') {
      document.body.classList.add('compact');
    }
  } catch { /* private browsing */ }

  async function loadProfile() {
    try {
      const r = await fetch('/api/profile');
      if (!r.ok) return;
      const { profile } = await r.json();
      _profile = profile || {};
      window._gordosDisplayName = _profile.display_name || '';
      applyProfile();
    } catch { /* non-critical */ }
  }

  function applyProfile() {
    const whoEl = document.getElementById('who');
    const email = whoEl?.textContent || '';
    const name = _profile.display_name || email.split('@')[0] || '';

    const displayNameEl = document.getElementById('profileDisplayName');
    const emailEl = document.getElementById('profileEmail');
    const statusEl = document.getElementById('profileStatusDisplay');
    const nameInput = document.getElementById('profileNameInput');
    const statusInput = document.getElementById('profileStatusInput');

    if (displayNameEl) displayNameEl.textContent = name || '—';
    if (emailEl) emailEl.textContent = email;
    if (statusEl) statusEl.textContent = _profile.status_message || '';
    if (nameInput) nameInput.value = _profile.display_name || '';
    if (statusInput) statusInput.value = _profile.status_message || '';

    if (_profile.accent_color) applyAccent(_profile.accent_color, true);
    if (_profile.layout_compact) {
      document.body.classList.add('compact');
      document.getElementById('layoutCompact')?.classList.add('active');
      document.getElementById('layoutComfort')?.classList.remove('active');
    }

    buildSwatches();
    window._gordosDisplayName = _profile.display_name || '';
  }

  function buildSwatches() {
    const swatches = document.getElementById('colorSwatches');
    if (!swatches) return;
    swatches.replaceChildren(...ACCENTS.map(c => {
      const s = el('button', `color-swatch${_profile.accent_color === c ? ' active' : ''}`);
      s.style.background = c;
      s.type = 'button';
      s.title = c;
      s.setAttribute('aria-label', `Accent ${c}`);
      s.onclick = () => {
        document.querySelectorAll('.color-swatch').forEach(x => x.classList.remove('active'));
        s.classList.add('active');
        _profile.accent_color = c;
        applyAccent(c, true);
      };
      return s;
    }));
  }

  function applyAccent(color, save) {
    document.documentElement.style.setProperty('--accent-override', color);
    if (save) { try { localStorage.setItem('gordos_accent', color); } catch {} }
  }

  document.getElementById('profileBtn')?.addEventListener('click', e => {
    e.stopPropagation();
    const pd = document.getElementById('profileDrawer');
    const nd = document.getElementById('notifDrawer');
    if (nd && !nd.hidden) nd.hidden = true;
    if (pd) {
      pd.hidden = !pd.hidden;
      if (!pd.hidden) applyProfile();
    }
  });

  document.getElementById('layoutComfort')?.addEventListener('click', () => {
    document.body.classList.remove('compact');
    _profile.layout_compact = false;
    document.getElementById('layoutComfort')?.classList.add('active');
    document.getElementById('layoutCompact')?.classList.remove('active');
    try { localStorage.setItem('gordos_compact', '0'); } catch {}
  });
  document.getElementById('layoutCompact')?.addEventListener('click', () => {
    document.body.classList.add('compact');
    _profile.layout_compact = true;
    document.getElementById('layoutComfort')?.classList.remove('active');
    document.getElementById('layoutCompact')?.classList.add('active');
    try { localStorage.setItem('gordos_compact', '1'); } catch {}
  });

  document.getElementById('saveProfile')?.addEventListener('click', async () => {
    const name = document.getElementById('profileNameInput')?.value.trim() || '';
    const status = document.getElementById('profileStatusInput')?.value.trim() || '';
    try {
      const r = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: name || null,
          status_message: status || null,
          accent_color: _profile.accent_color || null,
          layout_compact: !!_profile.layout_compact,
        }),
      });
      if (r.ok) {
        _profile.display_name = name || null;
        _profile.status_message = status || null;
        window._gordosDisplayName = name;
        toast('Profile saved!', 'success');
        applyProfile();
        document.getElementById('profileDrawer').hidden = true;
      } else {
        toast('Could not save profile.', 'error');
      }
    } catch { toast('Could not save profile.', 'error'); }
  });

  // ── Online count (admin only; non-admins see –) ───────────────────────────
  async function updateOnlineCount() {
    const countEl = document.getElementById('onlineCount');
    if (!countEl) return;
    try {
      const r = await fetch('/api/stats');
      if (!r.ok) return; // non-admins silently get –
      const data = await r.json();
      countEl.textContent = data.online?.length ?? '–';
    } catch { /* non-critical */ }
  }

  // ── Admin announcements ───────────────────────────────────────────────────
  async function loadAdminAnnouncements() {
    const listEl = document.getElementById('adminAnnounceList');
    if (!listEl) return;
    try {
      const r = await fetch('/api/announcements');
      if (!r.ok) return;
      const { announcements } = await r.json();
      if (!announcements.length) {
        listEl.innerHTML = '<div class="announce-empty">No announcements yet.</div>';
        return;
      }
      listEl.replaceChildren(...announcements.map(a => {
        const row = el('div', 'admin-announce-row');
        const body = el('div', 'admin-announce-row-body');
        body.innerHTML = `<div class="admin-announce-row-title">${esc(a.title)}${a.pinned ? ' 📌' : ''}</div><div class="admin-announce-row-preview">${esc(a.body)}</div><div class="admin-announce-row-meta">${timeAgo(new Date(a.created_at))}${a.expires_at ? ' · expires ' + timeAgo(new Date(a.expires_at)) : ''}</div>`;
        const btns = el('div', 'row-btns');
        const pinBtn = el('button', 'btn secondary', a.pinned ? 'Unpin' : 'Pin');
        pinBtn.type = 'button';
        pinBtn.onclick = async () => {
          await fetch('/api/announcements', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id, pinned: !a.pinned }) });
          toast(`${a.pinned ? 'Unpinned' : 'Pinned'}.`, 'success');
          loadAdminAnnouncements();
          loadAnnouncements();
        };
        const delBtn = el('button', 'btn quiet', 'Delete');
        delBtn.type = 'button';
        delBtn.onclick = async () => {
          if (!confirm('Delete this announcement?')) return;
          await fetch('/api/announcements', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.id }) });
          toast('Deleted.', 'info');
          loadAdminAnnouncements();
          loadAnnouncements();
        };
        btns.append(pinBtn, delBtn);
        row.append(body, btns);
        return row;
      }));
    } catch { /* non-critical */ }
  }

  document.getElementById('postAnnounce')?.addEventListener('click', async () => {
    const title = document.getElementById('newAnnounceTitle')?.value.trim();
    const body = document.getElementById('newAnnounceBody')?.value.trim();
    const pinned = document.getElementById('newAnnouncePinned')?.checked;
    const expiresRaw = document.getElementById('newAnnounceExpires')?.value;
    if (!title || !body) { toast('Title and body are required.', 'error'); return; }
    try {
      const r = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body, pinned, expires_at: expiresRaw ? new Date(expiresRaw).toISOString() : null }),
      });
      if (!r.ok) { const d = await r.json().catch(() => ({})); toast(d.error || 'Failed to post.', 'error'); return; }
      document.getElementById('newAnnounceTitle').value = '';
      document.getElementById('newAnnounceBody').value = '';
      document.getElementById('newAnnouncePinned').checked = false;
      document.getElementById('newAnnounceExpires').value = '';
      toast('Announcement posted!', 'success');
      loadAdminAnnouncements();
      loadAnnouncements();
    } catch { toast('Failed to post.', 'error'); }
  });

  // ── User search in dev panel ──────────────────────────────────────────────
  document.getElementById('userSearch')?.addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll('#people .person').forEach(row => {
      const text = row.querySelector('.who')?.textContent?.toLowerCase() || '';
      row.style.display = text.includes(q) ? '' : 'none';
    });
  });

  // ── AI: typing indicator + new chat ───────────────────────────────────────
  function showTypingIndicator() {
    const aiMessages = document.getElementById('aiMessages');
    if (!aiMessages || document.getElementById('aiTyping')) return;
    const t = el('div', 'ai-message assistant');
    t.id = 'aiTyping';
    t.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
    aiMessages.appendChild(t);
    aiMessages.scrollTop = aiMessages.scrollHeight;
  }
  function hideTypingIndicator() {
    document.getElementById('aiTyping')?.remove();
  }

  // Patch submit button observer to show/hide typing indicator
  const aiForm = document.getElementById('aiForm');
  const submitBtn = aiForm?.querySelector('button[type="submit"]');
  if (aiForm && submitBtn) {
    aiForm.addEventListener('submit', () => {
      // Show typing after a brief delay (after app.js adds the user message)
      setTimeout(() => {
        if (submitBtn.disabled) showTypingIndicator();
      }, 80);
    }, true);
    new MutationObserver(() => {
      if (!submitBtn.disabled) hideTypingIndicator();
    }).observe(submitBtn, { attributes: true, attributeFilter: ['disabled'] });
  }

  // New chat button — clears the visible message thread
  document.getElementById('aiNewChat')?.addEventListener('click', () => {
    const aiMessages = document.getElementById('aiMessages');
    if (aiMessages) {
      aiMessages.replaceChildren();
      const welcome = el('div', 'ai-message assistant', "Hey! I'm the GordOS assistant. What can I help you with?");
      aiMessages.appendChild(welcome);
    }
    document.getElementById('aiAttachments')?.replaceChildren();
    // Note: app.js's internal aiHistory closure cannot be cleared from here,
    // so the AI still has context. A page reload fully resets it.
    toast('Visual chat cleared. Reload for a fully fresh context.', 'info', 4000);
  });

  // ── Command palette ───────────────────────────────────────────────────────
  const COMMANDS = [
    { icon:'⌂', label:'Go home',           desc:'Back to main screen',          section:'Navigate', action:() => { const b = $('[data-view="doc"] .back, [data-view="dev"] .back, [data-view="users"] .back'); b?.click(); }},
    { icon:'▤', label:'Open document',     desc:'View your private document',    section:'Navigate', action:() => document.getElementById('viewDoc')?.click() },
    { icon:'◎', label:'AI assistant',      desc:'Chat with the AI, attach files', section:'Navigate', action:() => document.getElementById('viewAI')?.click() },
    { icon:'◬', label:'Group chat',        desc:'Message everyone online',        section:'Navigate', action:() => document.getElementById('viewChat')?.click() },
    { icon:'＋', label:'New AI chat',       desc:'Clear visible conversation',    section:'AI',       action:() => document.getElementById('aiNewChat')?.click() },
    { icon:'◉', label:'Attach file',       desc:'Attach a file to AI chat',      section:'AI',       action:() => document.getElementById('aiFileInput')?.click() },
    { icon:'🔔', label:'Notifications',    desc:'Open notification panel',       section:'View',     action:() => document.getElementById('notifBell')?.click() },
    { icon:'◈', label:'Profile',           desc:'Edit name, status, colors',     section:'View',     action:() => document.getElementById('profileBtn')?.click() },
    { icon:'◫', label:'Dev dashboard',     desc:'Open admin dashboard',          section:'Admin',    action:() => document.getElementById('dev')?.click() },
    { icon:'＋', label:'Manage users',     desc:'Add or remove users',           section:'Admin',    action:() => document.getElementById('manage')?.click() },
    { icon:'→', label:'Sign out',          desc:'End your session',              section:'Account',  action:() => $('[data-view="home"] .signOut, .signOut')?.click() },
  ];
  let _cmdSel = 0, _cmdFiltered = COMMANDS;

  function openCmd() {
    const p = document.getElementById('cmdPalette');
    if (!p) return;
    p.hidden = false;
    document.getElementById('cmdInput')?.focus();
    _cmdSel = 0;
    renderCmd('');
  }
  function closeCmd() {
    const p = document.getElementById('cmdPalette');
    if (p) p.hidden = true;
  }
  function renderCmd(query) {
    const results = document.getElementById('cmdResults');
    if (!results) return;
    const q = query.toLowerCase().trim();
    _cmdFiltered = q
      ? COMMANDS.filter(c => c.label.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || c.section.toLowerCase().includes(q))
      : COMMANDS;
    if (!_cmdFiltered.length) { results.innerHTML = '<div class="cmd-section-label">No results</div>'; return; }
    const sections = [...new Set(_cmdFiltered.map(c => c.section))];
    results.replaceChildren(...sections.flatMap(sec => {
      const header = el('div', 'cmd-section-label', sec);
      return [header, ..._cmdFiltered
        .filter(c => c.section === sec)
        .map(c => {
          const idx = _cmdFiltered.indexOf(c);
          const item = el('div', `cmd-item${idx === _cmdSel ? ' selected' : ''}`);
          item.setAttribute('role', 'option');
          item.innerHTML = `<div class="cmd-item-icon">${c.icon}</div><div class="cmd-item-text"><span>${esc(c.label)}</span><small>${esc(c.desc)}</small></div>`;
          item.addEventListener('click', () => { c.action(); closeCmd(); });
          item.addEventListener('mouseenter', () => { _cmdSel = idx; renderCmd(document.getElementById('cmdInput')?.value || ''); });
          return item;
        })];
    }));
  }

  document.getElementById('cmdInput')?.addEventListener('input', e => { _cmdSel = 0; renderCmd(e.target.value); });
  document.getElementById('cmdInput')?.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); _cmdSel = Math.min(_cmdSel + 1, _cmdFiltered.length - 1); renderCmd(e.target.value); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); _cmdSel = Math.max(_cmdSel - 1, 0); renderCmd(e.target.value); }
    else if (e.key === 'Enter') { e.preventDefault(); _cmdFiltered[_cmdSel]?.action(); closeCmd(); }
    else if (e.key === 'Escape') closeCmd();
  });

  // ── Global keyboard shortcuts ─────────────────────────────────────────────
  document.addEventListener('keydown', e => {
    const typing = ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);

    // Ctrl+K / Cmd+K — command palette
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const p = document.getElementById('cmdPalette');
      p?.hidden ? openCmd() : closeCmd();
      return;
    }

    // Escape closes any open overlay
    if (e.key === 'Escape') {
      closeCmd();
      document.getElementById('notifDrawer') && (document.getElementById('notifDrawer').hidden = true);
      document.getElementById('profileDrawer') && (document.getElementById('profileDrawer').hidden = true);
      document.getElementById('easterEgg') && (document.getElementById('easterEgg').hidden = true);
      return;
    }

    if (typing) return;

    // N — notifications
    if (e.key === 'n' && !e.ctrlKey && !e.metaKey) document.getElementById('notifBell')?.click();
    // P — profile
    if (e.key === 'p' && !e.ctrlKey && !e.metaKey) document.getElementById('profileBtn')?.click();
  });

  // ── Click-outside to close drawers ────────────────────────────────────────
  document.addEventListener('click', e => {
    const nd = document.getElementById('notifDrawer');
    const pd = document.getElementById('profileDrawer');
    const cp = document.getElementById('cmdPalette');
    if (nd && !nd.hidden && !nd.contains(e.target) && e.target.id !== 'notifBell') nd.hidden = true;
    if (pd && !pd.hidden && !pd.contains(e.target) && e.target.id !== 'profileBtn') pd.hidden = true;
    if (cp && !cp.hidden && !cp.contains(e.target)) closeCmd();
  });

  // ── Easter egg: Konami code ────────────────────────────────────────────────
  const KONAMI = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
  let _konamiIdx = 0;
  document.addEventListener('keydown', e => {
    if (e.key === KONAMI[_konamiIdx]) {
      _konamiIdx++;
      if (_konamiIdx === KONAMI.length) {
        _konamiIdx = 0;
        const egg = document.getElementById('easterEgg');
        if (egg) { egg.hidden = false; toast('🎮 Achievement unlocked!', 'success', 3000); }
      }
    } else { _konamiIdx = 0; }
  });
  document.getElementById('closeEgg')?.addEventListener('click', () => {
    document.getElementById('easterEgg').hidden = true;
  });

  // ── Home view watcher — trigger loads when home becomes visible ────────────
  let _homeWasVisible = false;
  let _devWasVisible = false;

  function watchViews() {
    const homeView = document.getElementById('homeView');
    const devView = document.getElementById('devView');
    if (homeView) {
      const homeVisible = !homeView.hidden;
      if (homeVisible && !_homeWasVisible) {
        _homeWasVisible = true;
        loadAnnouncements();
        loadProfile();
        updateOnlineCount();
        // Refresh announcements periodically while home is active
        setTimeout(function refresh() {
          if (!homeView.hidden) { loadAnnouncements(); setTimeout(refresh, 60000); }
        }, 60000);
      } else if (!homeVisible) {
        _homeWasVisible = false;
      }
    }
    if (devView) {
      const devVisible = !devView.hidden;
      if (devVisible && !_devWasVisible) {
        _devWasVisible = true;
        setTimeout(loadAdminAnnouncements, 300);
      } else if (!devVisible) {
        _devWasVisible = false;
      }
    }
  }

  // Poll visibility every 300ms (cheapest reliable cross-browser approach for
  // attribute-toggled hidden without modifying app.js)
  setInterval(watchViews, 300);
  watchViews();

})();
