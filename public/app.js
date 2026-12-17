(() => {
  const $ = (s) => document.querySelector(s);
  const views = ['login', 'home', 'denied', 'users', 'doc'];
  const status = (text = '') => { $('#status').textContent = text; };
  const show = (name) => {
    views.forEach((v) => { $(`#${v}View`).hidden = v !== name; });
    if (name !== 'doc') $('#docBody').replaceChildren();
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

  async function openDoc() {
    status('Loading…');
    const doc = await api('/api/doc');
    const frame = document.createElement('iframe');
    frame.title = 'Document';
    if (doc.html) {
      // Scripts stay disabled; same-origin only lets this page block copy and right-click.
      frame.sandbox = 'allow-same-origin';
      frame.onload = () => {
        for (const type of ['copy', 'cut', 'contextmenu', 'dragstart', 'selectstart']) {
          frame.contentDocument.addEventListener(type, (e) => e.preventDefault());
        }
      };
      frame.srcdoc = doc.html + '<style>body{margin:0 auto!important;padding:24px!important;max-width:100%!important;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}img{max-width:100%}@media print{body{display:none}}</style>';
    } else {
      frame.sandbox = 'allow-scripts allow-same-origin';
      frame.src = doc.url;
    }
    show('doc');
    $('#docBody').replaceChildren(frame);
  }

  function enter(me) {
    if (!me.role) {
      $('#deniedWho').textContent = `${me.email} no longer has access.`;
      return show('denied');
    }
    $('#who').textContent = me.email;
    $('#manage').hidden = me.role !== 'admin';
    show('home');
  }

  function resetLogin() {
    $('#emailForm').hidden = false;
    $('#codeForm').hidden = true;
    $('#code').value = '';
    status();
  }

  $('#emailForm').onsubmit = run(async () => {
    await api('/api/auth', 'POST', { email: $('#loginEmail').value });
    $('#emailForm').hidden = true;
    $('#codeForm').hidden = false;
    status('If that email has access, a code is on its way.');
  });
  $('#codeForm').onsubmit = run(async () => {
    const me = await api('/api/auth', 'POST', { email: $('#loginEmail').value, code: $('#code').value });
    resetLogin();
    enter(me);
  });
  $('#restart').onclick = resetLogin;

  $('#viewDoc').onclick = run(openDoc);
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
