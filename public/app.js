(() => {
  const $ = (s) => document.querySelector(s);
  const views = ['login', 'home', 'denied', 'users', 'dev', 'doc', 'ai', 'chat'];
  let pinger, refresher;
  const status = (text = '') => { $('#status').textContent = text; };
  const show = (name) => {
    if (name !== 'chat') window._gordosChatStop?.();
    document.body.dataset.view = name;
    views.forEach((v) => { $(`#${v}View`).hidden = v !== name; });
    if (name !== 'doc') { $('#docBody').replaceChildren(); clearInterval(pinger); }
    if (name !== 'dev') clearInterval(refresher);
    if (name !== 'chat') window._gordosChatStop?.();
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
    // Let dashboard know the user and their role
    window._gordosUserEmail = me.email;
    window._gordosUserRole = me.role;
    window._gordosDashboardInit?.();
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
  const MAX_FILES = 4;
  const MAX_FILE_SIZE = 10 * 1024 * 1024;
  const MAX_EXTRACTED = 12000;
  const allowedExtensions = new Set(['pdf','docx','txt','md','csv','json','html','css','js','ts','py','xml','yaml','yml','log','xlsx','pptx','png','jpg','jpeg','webp','gif']);

  function addAiMessage(role, content) {
    const node = el('div', `ai-message ${role}`, content);
    aiMessages.append(node);
    aiMessages.scrollTop = aiMessages.scrollHeight;
    return node;
  }
  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }
  function renderAttachments() {
    attachmentList.replaceChildren(...aiFiles.map((file, index) => {
      const chip = el('div', 'ai-file-chip');
      const icon = el('span', 'ai-file-icon', file.kind === 'image' ? '▧' : '▤');
      const meta = el('span', 'ai-file-meta');
      meta.append(el('b', '', file.name), el('small', '', `${formatBytes(file.size)} · ${file.kind === 'image' ? 'Image · OCR ready' : 'Ready to send'}`));
      const remove = el('button', 'ai-file-remove', '×');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove ${file.name}`);
      remove.onclick = () => { aiFiles.splice(index, 1); renderAttachments(); };
      chip.append(icon, meta, remove);
      return chip;
    }));
  }
  async function loadScriptModule(url) {
    return import(url);
  }
  function loadClassicScript(url) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[data-gordos-src="${url}"]`);
      if (existing?.dataset.loaded === 'true') return resolve();
      if (existing) {
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', () => reject(new Error('Could not load script.')), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.dataset.gordosSrc = url;
      script.onload = () => { script.dataset.loaded = 'true'; resolve(); };
      script.onerror = () => { script.remove(); reject(new Error('Could not load script.')); };
      document.head.appendChild(script);
    });
  }
  async function extractAttachment(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (!allowedExtensions.has(ext)) throw new Error(`${file.name}: this file type isn't supported yet.`);
    if (file.size > MAX_FILE_SIZE) throw new Error(`${file.name} is over the 10 MB limit.`);
    if (['png','jpg','jpeg','webp','gif'].includes(ext)) {
      const tesseract = await loadScriptModule('https://cdn.jsdelivr.net/npm/tesseract.js@6/dist/tesseract.esm.min.js');
      const worker = await tesseract.createWorker('eng');
      try {
        const result = await worker.recognize(file);
        const text = result.data.text.trim();
        if (!text) throw new Error('No readable text was found in this image.');
        return { content: `[Image OCR text from ${file.name}]\\n${text.slice(0, MAX_EXTRACTED)}`, kind: 'image' };
      } finally { await worker.terminate(); }
    }
    if (ext === 'pdf') {
      const pdfSources = [
        {
          library: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
          worker: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
        },
        {
          library: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
          worker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
        },
        {
          library: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.min.js',
          worker: 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
        },
      ];
      let pdfjs = window.pdfjsLib;
      let workerUrl = window.__gordosPdfWorkerSrc || '';
      if (!pdfjs) {
        const failures = [];
        for (const source of pdfSources) {
          try {
            await loadClassicScript(source.library);
            pdfjs = window.pdfjsLib;
            if (pdfjs?.getDocument) {
              workerUrl = source.worker;
              window.__gordosPdfWorkerSrc = workerUrl;
              break;
            }
            failures.push('Library loaded but did not expose pdfjsLib');
          } catch (error) {
            failures.push(error?.message || 'Network request failed');
          }
        }
        if (!pdfjs?.getDocument) {
          throw new Error('Could not load the PDF reader from any available source. Check your connection, disable script-blocking extensions for this site, and try again.');
        }
      }
      if (!workerUrl) workerUrl = pdfSources[0].worker;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
      let text = '';
      for (let page = 1; page <= Math.min(pdf.numPages, 35); page++) {
        const pageText = await (await pdf.getPage(page)).getTextContent();
        text += pageText.items.map(item => item.str || '').join(' ') + '\\n';
        if (text.length >= MAX_EXTRACTED) break;
      }
      return { content: text.slice(0, MAX_EXTRACTED), kind: 'document' };
    }
    if (ext === 'docx') {
      const mammoth = await loadScriptModule('https://cdn.jsdelivr.net/npm/mammoth@1.9.0/+esm');
      const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      return { content: result.value.slice(0, MAX_EXTRACTED), kind: 'document' };
    }
    if (ext === 'xlsx') {
      const XLSX = await loadScriptModule('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm');
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const sheets = workbook.SheetNames.map(name => `[Sheet: ${name}]\\n${XLSX.utils.sheet_to_csv(workbook.Sheets[name])}`).join('\\n\\n');
      return { content: sheets.slice(0, MAX_EXTRACTED), kind: 'document' };
    }
    if (ext === 'pptx') {
      const JSZip = (await loadScriptModule('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm')).default;
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const slideNames = Object.keys(zip.files).filter(name => /^ppt\/slides\/slide\d+\.xml$/.test(name)).sort();
      let text = '';
      for (const name of slideNames) {
        const xml = new DOMParser().parseFromString(await zip.file(name).async('text'), 'application/xml');
        text += [...xml.getElementsByTagName('a:t')].map(node => node.textContent).join(' ') + '\\n';
        if (text.length >= MAX_EXTRACTED) break;
      }
      return { content: text.slice(0, MAX_EXTRACTED), kind: 'document' };
    }
    return { content: (await file.text()).slice(0, MAX_EXTRACTED), kind: 'document' };
  }
  async function addFiles(files) {
    for (const file of Array.from(files || [])) {
      if (aiFiles.length >= MAX_FILES) { status('You can attach up to 4 files per message.'); break; }
      if (aiFiles.some(item => item.name === file.name && item.size === file.size)) continue;
      status(`Reading ${file.name}…`);
      try {
        const extracted = await extractAttachment(file);
        if (!extracted.content.trim()) throw new Error(`${file.name} has no extractable text.`);
        aiFiles.push({ name: file.name, size: file.size, content: extracted.content, kind: extracted.kind });
        renderAttachments();
        status();
      } catch (error) {
        status(error.message || `Couldn't read ${file.name}.`);
      }
    }
    renderAttachments();
  }
  $('#aiAttach').onclick = () => fileInput.click();
  fileInput.onchange = async () => { await addFiles(fileInput.files); fileInput.value = ''; };
  $('#aiInput').addEventListener('paste', async event => {
    const pasted = [...(event.clipboardData?.items || [])]
      .filter(item => item.kind === 'file')
      .map(item => item.getAsFile()).filter(Boolean);
    if (pasted.length) { event.preventDefault(); await addFiles(pasted); }
  });
  $('#aiForm').addEventListener('dragover', event => {
    event.preventDefault();
    $('#aiForm').classList.add('drag-over');
  });
  $('#aiForm').addEventListener('dragleave', event => {
    if (!$('#aiForm').contains(event.relatedTarget)) $('#aiForm').classList.remove('drag-over');
  });
  $('#aiForm').addEventListener('drop', async event => {
    event.preventDefault();
    $('#aiForm').classList.remove('drag-over');
    await addFiles(event.dataTransfer?.files);
  });
  $('#aiForm').onsubmit = async event => {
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
    const reply = addAiMessage('assistant', 'Thinking…');
    try {
      const response = await fetch('/api/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: aiHistory.slice(-12) })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || `Assistant request failed (${response.status}).`);
      }
      if (!response.body) throw new Error('Streaming is not supported by this browser.');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let received = '';
      reply.textContent = '';
      const consumeEvent = raw => {
        for (const line of raw.split(/\r?\n/)) {
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const data = JSON.parse(payload);
            const delta = data.choices?.[0]?.delta?.content;
            if (typeof delta === 'string' && delta) received += delta;
            else if (Array.isArray(delta)) received += delta.map(part => part.text || '').join('');
          } catch { /* Ignore non-JSON SSE comments and partial events. */ }
        }
      };
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || '';
        for (const raw of events) consumeEvent(raw);
        if (received) { reply.textContent = received; aiMessages.scrollTop = aiMessages.scrollHeight; }
      }
      buffer += decoder.decode();
      if (buffer.trim()) consumeEvent(buffer);
      if (received) {
        reply.textContent = received;
        aiHistory.push({ role: 'assistant', content: received });
      } else {
        throw new Error('The AI service connected but returned an empty response. Please try again.');
      }
    } catch (error) {
      reply.textContent = error.message || 'I could not get a response. Please try again.';
      reply.classList.add('error');
      aiHistory.pop();
    } finally {
      button.disabled = false;
      input.focus();
    }
  };

  // Nav buttons are now in the widget grid (gordos-dashboard.js) or topbar.
  // Expose nav functions so dashboard widgets and topbar buttons can call them.
  window._gordosNav = {
    doc:   run(openDoc),
    ai:    () => show('ai'),
    chat:  () => { show('chat'); startChat(); },
    dev:   run(async () => { show('dev'); await loadDev(); refresher = setInterval(loadDev, 15000); }),
    users: run(async () => { show('users'); await loadUsers(); }),
  };
  // Wire static buttons that may exist (old views, topbar admin buttons)
  document.getElementById('viewDoc')?.addEventListener('click', run(openDoc));
  document.getElementById('viewAI')?.addEventListener('click', () => show('ai'));
  document.getElementById('viewChat')?.addEventListener('click', () => { show('chat'); startChat(); });
  $('#dev')?.addEventListener('click', run(async () => { show('dev'); await loadDev(); refresher = setInterval(loadDev, 15000); }));
  $('#manage')?.addEventListener('click', run(async () => { show('users'); await loadUsers(); }));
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

  // ── Group chat ─────────────────────────────────────────────────────────────
  let _chatPoller = null;
  let _chatLastId = null;
  let _chatLastDay = null;

  function chatEl(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function formatChatTime(iso) {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function formatChatDay(iso) {
    const d = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Today';
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
  }

  function appendChatMessages(msgs, myEmail) {
    const container = document.getElementById('chatMessages');
    if (!container) return;
    const wasAtBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 60;
    const empty = container.querySelector('.chat-empty');
    if (empty) empty.remove();

    for (const m of msgs) {
      const day = new Date(m.created_at).toDateString();
      if (day !== _chatLastDay) {
        _chatLastDay = day;
        const sep = chatEl('div', 'chat-day-sep', formatChatDay(m.created_at));
        container.appendChild(sep);
      }
      const isMine = m.email === myEmail;
      const wrap = chatEl('div', `chat-msg ${isMine ? 'mine' : 'theirs'}`);
      const header = chatEl('div', 'chat-msg-header');
      const name = chatEl('span', 'chat-msg-name', m.display_name || m.email.split('@')[0]);
      const time = chatEl('span', 'chat-msg-time', formatChatTime(m.created_at));
      header.append(name, time);
      const body = chatEl('div', 'chat-msg-body', m.body);
      wrap.append(header, body);
      container.appendChild(wrap);
      _chatLastId = m.id;
    }
    if (wasAtBottom) container.scrollTop = container.scrollHeight;
  }

  async function pollChat() {
    const myEmail = $('#who')?.textContent || '';
    try {
      // On first load fetch all recent messages; on subsequent polls only fetch
      // messages newer than the highest ID we've already rendered.
      const url = _chatLastId
        ? `/api/chat?after_id=${encodeURIComponent(_chatLastId)}`
        : '/api/chat';
      const r = await fetch(url);
      if (!r.ok) return;
      const { messages, online } = await r.json();
      const countEl = document.getElementById('chatOnlineCount');
      if (countEl) countEl.textContent = online ?? '–';
      if (messages?.length) appendChatMessages(messages, myEmail);
    } catch { /* non-critical */ }
  }

  function startChat() {
    const container = document.getElementById('chatMessages');
    if (container) {
      container.replaceChildren(chatEl('div', 'chat-empty', 'Loading messages…'));
    }
    _chatLastId = null;
    _chatLastDay = null;
    clearInterval(_chatPoller);
    pollChat();
    _chatPoller = setInterval(pollChat, 3000);
  }

  // Stop polling when leaving chat view
  const _origShow = show;
  // Wrap show to stop chat poller when navigating away
  window._gordosChatStop = () => { clearInterval(_chatPoller); _chatPoller = null; };

  document.getElementById('chatForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('chatInput');
    const body = input?.value.trim();
    if (!body) return;
    const btn = document.getElementById('chatForm')?.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    input.value = '';
    try {
      const displayName = window._gordosDisplayName || '';
      await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body, display_name: displayName }),
      });
      await pollChat();
    } catch { /* non-critical */ } finally {
      if (btn) btn.disabled = false;
      input.focus();
    }
  });

})();
