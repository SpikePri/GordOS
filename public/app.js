(() => {
  const $ = (s) => document.querySelector(s);
  const views = ['login', 'home', 'denied', 'users', 'dev', 'doc'];
  let pinger, refresher;
  const status = (text = '') => { $('#status').textContent = text; };
  const show = (name) => {
    document.body.dataset.view = name;
    views.forEach((v) => { $(`#${v}View`).hidden = v !== name; });
    if (name !== 'doc') { $('#docBody').replaceChildren(); clearInterval(pinger); }
    if (name !== 'dev') clearInterval(refresher);
    status();
  };
  async function api(path, method = 'GET', body) {
    const r = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || 'Request failed.'), { status: r.status });
    return data;
  }

  const run = (fn) => async (event) => {
    event?.preventDefault();
    const button = event?.submitter;
    if (button) button.disabled = true;
    try { status(); await fn(); } catch (e) { status(e.message); }
    if (button) button.disabled = false;
  };

  async function loadUsers() {
    const { users } = await api('/api/users');
    $('#list').replaceChildren(...users.map(({ email }) => {
      const li = document.createElement('li');
      const name = document.createElement('span');
      const remove = document.createElement('button');
      name.textContent = email;
      remove.textContent = 'Remove';
      remove.className = 'btn quiet';
      remove.onclick = run(async () => { await api('/api/users', 'DELETE', { email }); await loadUsers(); });
      li.append(name, remove);
      return li;
    }));
    if (!users.length) $('#list').textContent = 'No one added yet.';
  }

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const ago = (iso) => {
    if (!iso) return 'never';
    const s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  };

  async function loadDev() {
    try {
      const d = await api('/api/stats');
      const me = $('#who').textContent;
      const online = new Set(d.online);
      $('#liveTag').classList.remove('off');
      $('#liveText').textContent = 'Live';
      $('#tOnline').textContent = online.size;
      $('#tLogins24').textContent = d.totals.logins24;
      $('#tViews24').textContent = d.totals.views24;
      $('#tActive7').textContent = d.totals.active7;
      $('#totals').textContent = `${d.totals.logins} sign-ins · ${d.totals.views} views all time`;

      const peak = Math.max(1, ...d.days.flatMap((x) => [x.logins, x.views]));
      $('#chart').replaceChildren(...d.days.map((x) => {
        const day = el('div', 'day');
        day.title = `${x.day}: ${x.logins} sign-ins, ${x.views} views`;
        const bars = el('div', 'bars');
        for (const [cls, n] of [['a', x.logins], ['b', x.views]]) {
          const bar = el('i', cls);
          bar.style.height = `${(n / peak) * 100}%`;
          bars.append(bar);
        }
        day.append(bars, el('small', '', x.day.slice(8)));
        return day;
      }));

      $('#people').replaceChildren(...d.users.map((u) => {
        const row = el('div', 'person');
        const who = el('div', 'who');
        who.append(el('span', online.has(u.email) ? 'dot on' : 'dot'), el('span', '', u.email));
        if (u.email === me) who.append(el('span', 'tag', 'you'));
        else if (!u.allowed) who.append(el('span', 'tag', 'removed'));
        row.append(who,
          el('div', 'seen', online.has(u.email) ? 'online now' : ago(u.last_seen)),
          el('div', 'stats', `${u.logins} sign-ins · ${u.views} views · ${Math.round(u.pings / 2)} min reading`));
        return row;
      }));
      if (!d.users.length) $('#people').textContent = 'No one yet.';

      const names = { login: 'sign-in', doc_view: 'viewed doc' };
      $('#recent').replaceChildren(...d.recent.map((r) => {
        const li = el('li');
        li.append(el('span', `kind ${r.kind}`, names[r.kind] || r.kind), el('span', '', r.email), el('span', 'when', ago(r.at)));
        return li;
      }));
      if (!d.recent.length) $('#recent').textContent = 'Nothing yet.';
    } catch (e) {
      $('#liveTag').classList.add('off');
      $('#liveText').textContent = 'Offline';
      if (e.status === 403) throw e;
    }
  }

  let activeDocFrame;

  function showDocumentFrame() {
    if (!activeDocFrame) return;
    $('#docBody').replaceChildren(activeDocFrame, watermark());
  }

  function googleEmbedURL(url) {
    const host = url.hostname.toLowerCase();
    let match;
    if (host === 'docs.google.com' && (match = url.pathname.match(/^\/(document|presentation|spreadsheets)\/d\/([\w-]+)/))) {
      const [, kind, id] = match;
      const view = kind === 'presentation' ? 'embed' : kind === 'spreadsheets' ? 'preview' : 'preview';
      return new URL(`https://docs.google.com/${kind}/d/${id}/${view}`);
    }
    if ((host === 'drive.google.com' || host === 'docs.google.com') && (match = url.pathname.match(/\/(?:file|document)\/d\/([\w-]+)/))) {
      return new URL(`https://drive.google.com/file/d/${match[1]}/preview`);
    }
    return url;
  }

  function showEmbeddedLink(url, label) {
    url = googleEmbedURL(url);
    const toolbar = el('div', 'embedded-toolbar');
    const back = el('button', 'btn secondary embedded-back', '← Back to document');
    back.type = 'button';
    back.onclick = showDocumentFrame;
    const title = el('span', 'embedded-title', label || url.hostname);
    const external = el('a', 'btn secondary embedded-external', 'Open externally ↗');
    external.href = url.href;
    external.target = '_blank';
    external.rel = 'noopener noreferrer';
    const frame = document.createElement('iframe');
    frame.className = 'embedded-link-frame';
    frame.title = label || url.hostname;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    const isGoogleEmbed = url.hostname === 'docs.google.com' || url.hostname === 'drive.google.com';
    frame.sandbox = isGoogleEmbed
      ? 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox'
      : 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox';
    frame.src = url.href;

    const note = el('p', 'embedded-note', 'If the site blocks embedded viewing, use “Open externally” to view it in a new tab.');
    $('#docBody').replaceChildren(toolbar, frame, note);
    toolbar.append(back, title, external);
  }

  function openLinksInside(page) {
    page.addEventListener('click', (event) => {
      const link = event.target.closest?.('a[href]');
      if (!link) return;
      const raw = link.getAttribute('href') || '';
      if (raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:')) return;
      let url;
      try { url = new URL(raw, page.baseURI); } catch { return; }
      // Unwrap Google's redirect URLs, then open every web link in a new tab.
      if (url.hostname === 'www.google.com' && url.pathname === '/url' && url.searchParams.get('q')) {
        try { url = new URL(url.searchParams.get('q')); } catch { /* keep original link */ }
      }
      if (!['https:', 'http:'].includes(url.protocol)) return;
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }, true);
  }

  // The viewer's email across the page, so a screenshot shows who took it.
  function watermark() {
    const text = $('#who').textContent.replace(/[<>&]/g, '');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="200"><text x="170" y="100" text-anchor="middle" transform="rotate(-28 170 100)" font-family="sans-serif" font-size="15" fill="#000" fill-opacity=".13">${text}</text></svg>`;
    const mark = document.createElement('div');
    mark.className = 'watermark';
    mark.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    return mark;
  }

  // Hide the document while another window or tab is in front.
  const veil = (on) => $('#docBody').classList.toggle('veiled', on);
  addEventListener('blur', () => setTimeout(() => veil(!document.hasFocus()), 0));
  addEventListener('focus', () => veil(false));
  document.addEventListener('visibilitychange', () => veil(document.hidden));
  $('#docBody').addEventListener('click', () => veil(false));
  addEventListener('keydown', (e) => {
    if (!$('#docView').hidden && (e.ctrlKey || e.metaKey) && ['p', 's'].includes(e.key.toLowerCase())) e.preventDefault();
  });

  async function openDoc() {
    status('Loading…');
    const doc = await api('/api/doc');
    const frame = document.createElement('iframe');
    frame.title = 'Document';
    if (doc.html) {
      // Scripts stay disabled; same-origin only lets this page block copy and right-click.
      frame.sandbox = 'allow-same-origin allow-popups allow-popups-to-escape-sandbox';
      frame.onload = () => {
        openLinksInside(frame.contentDocument);
        for (const type of ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart']) {
          frame.contentDocument.addEventListener(type, (e) => e.preventDefault());
        }
      };
      frame.srcdoc = doc.html + '<style>body{margin:0 auto!important;padding:24px!important;max-width:100%!important;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}img{max-width:100%}@media print{body{display:none}}</style>';
    } else {
      frame.sandbox = 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox';
      frame.src = doc.url;
    }
    activeDocFrame = frame;
    show('doc');
    showDocumentFrame();
    // Reading time: one ping per 30 seconds while this window is in front.
    pinger = setInterval(() => { if (document.hasFocus() && !document.hidden) api('/api/doc', 'POST').catch(() => {}); }, 30000);
  }

  function enter(me) {
    if (!me.role) {
      $('#deniedWho').textContent = `${me.email} no longer has access.`;
      return show('denied');
    }
    $('#who').textContent = me.email;
    $('#manage').hidden = $('#dev').hidden = me.role !== 'admin';
    show('home');
  }

  function resetLogin() {
    $('#emailForm').hidden = false;
    $('#codeForm').hidden = true;
    $('#code').value = '';
    window.redrawCode?.();
    status();
  }

  $('#emailForm').onsubmit = run(async () => {
    await api('/api/auth', 'POST', { email: $('#loginEmail').value });
    $('#emailForm').hidden = true;
    $('#codeForm').hidden = false;
    status('If that email has access, a code is on its way.');
    $('#code').focus();
  });
  $('#codeForm').onsubmit = run(async () => {
    const me = await api('/api/auth', 'POST', { email: $('#loginEmail').value, code: $('#code').value });
    resetLogin();
    enter(me);
  });
  $('#restart').onclick = resetLogin;

  $('#helpBtn').onclick = () => {
    $('#supportPanel').hidden = false;
    $('#emailForm').hidden = true;
    $('#codeForm').hidden = true;
    status();
    $('#supportName').focus();
  };
  $('#closeSupport').onclick = () => {
    $('#supportPanel').hidden = true;
    $('#emailForm').hidden = false;
    status();
  };
  $('#supportForm').onsubmit = run(async () => {
    await api('/api/support', 'POST', {
      name: $('#supportName').value,
      email: $('#supportEmail').value,
      reason: $('#supportReason').value,
      website: $('#supportWebsite').value,
    });
    $('#supportForm').reset();
    $('#supportPanel').hidden = true;
    $('#emailForm').hidden = false;
    status('Request sent. The administrator has been notified.');
  });

  const aiHistory = [];
  const aiMessages = $('#aiMessages');
  const aiFiles = [];
  const fileInput = $('#aiFileInput');
  const attachmentList = $('#aiAttachments');
  function addAiMessage(role, content) {
    const node = el('div', `ai-message ${role}`, content);
    aiMessages.append(node);
    aiMessages.scrollTop = aiMessages.scrollHeight;
    return node;
  }
  function renderAttachments() {
    attachmentList.replaceChildren(...aiFiles.map((file, index) => {
      const chip = el('span', 'ai-file-chip', `▤ ${file.name}`);
      const remove = el('button', '', '×');
      remove.type = 'button'; remove.setAttribute('aria-label', `Remove ${file.name}`);
      remove.onclick = () => { aiFiles.splice(index, 1); renderAttachments(); };
      chip.append(remove); return chip;
    }));
  }
  async function extractAttachment(file) {
    if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} is over the 5 MB limit.`);
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'pdf') {
      const pdfjs = await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      let text = '';
      for (let page = 1; page <= Math.min(pdf.numPages, 30); page++) {
        const content = await (await pdf.getPage(page)).getTextContent();
        text += content.items.map(item => item.str || '').join(' ') + '\\n';
        if (text.length >= 12000) break;
      }
      return text.slice(0, 12000);
    }
    if (['txt','md','csv','json','html','css','js','ts','py','xml','yaml','yml','log'].includes(ext)) {
      return (await file.text()).slice(0, 12000);
    }
    throw new Error(`${file.name}: unsupported file type.`);
  }
  $('#aiAttach').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    for (const file of Array.from(fileInput.files || [])) {
      if (aiFiles.length >= 4) { status('You can attach up to 4 files per message.'); break; }
      try {
        const content = await extractAttachment(file);
        if (!content.trim()) throw new Error(`${file.name} has no extractable text.`);
        aiFiles.push({ name: file.name, content });
      } catch (error) { status(error.message); }
    }
    fileInput.value = '';
    renderAttachments();
  };
  $('#aiForm').onsubmit = async (event) => {
    event.preventDefault();
    const input = $('#aiInput');
    const button = $('#aiForm button[type="submit"]');
    const question = input.value.trim();
    if ((!question && !aiFiles.length) || button.disabled) return;
    const attachments = aiFiles.splice(0);
    const attachmentContext = attachments.map(file => `\\n\\n[Attached file: ${file.name}]\\n${file.content}`).join('');
    const message = question + attachmentContext;
    const display = question + (attachments.length ? `\\n\\nAttached: ${attachments.map(f => f.name).join(', ')}` : '');
    input.value = '';
    renderAttachments();
    addAiMessage('user', display);
    aiHistory.push({ role: 'user', content: message });
    button.disabled = true;
    const reply = addAiMessage('assistant', '');
    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: aiHistory.slice(-12) })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'The assistant is unavailable right now.');
      }
      if (!response.body) throw new Error('Streaming is not supported by this browser.');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = line.slice(6);
          if (payload === '[DONE]') continue;
          try {
            const data = JSON.parse(payload);
            const text = data.choices?.[0]?.delta?.content;
            if (text) { reply.textContent += text; aiMessages.scrollTop = aiMessages.scrollHeight; }
          } catch { /* ignore incomplete event */ }
        }
      }
      if (!reply.textContent) reply.textContent = 'I did not receive a response. Please try again.';
      else aiHistory.push({ role: 'assistant', content: reply.textContent });
    } catch (error) {
      reply.textContent = error.message;
      reply.classList.add('error');
      aiHistory.pop();
    } finally {
      button.disabled = false;
      input.focus();
    }
  };

  $('#viewDoc').onclick = run(openDoc);
  $('#dev').onclick = run(async () => {
    show('dev');
    await loadDev();
    refresher = setInterval(loadDev, 15000);
  });
  $('#manage').onclick = run(async () => { show('users'); await loadUsers(); });
  document.querySelectorAll('.back').forEach((b) => { b.onclick = () => show('home'); });
  document.querySelectorAll('.signOut').forEach((b) => {
    b.onclick = run(async () => { await api('/api/auth', 'DELETE'); show('login'); });
  });
  $('#addForm').onsubmit = run(async () => {
    await api('/api/users', 'POST', { email: $('#email').value });
    $('#email').value = '';
    await loadUsers();
  });

  run(async () => {
    try {
      enter(await api('/api/auth'));
    } catch (e) {
      if (e.status !== 401) throw e;
    }
  })();
})();
