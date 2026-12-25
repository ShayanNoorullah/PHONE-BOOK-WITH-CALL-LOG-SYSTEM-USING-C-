(() => {
  const KEY = 'phonebook.v1';
  const $ = s => document.querySelector(s);
  let db = load();
  let letter = '', editing = null;

  function load() {
    try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.contacts) return d; } catch {}
    return structuredClone(window.SEED);
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
  const fmtDur = s => { const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? `${h}h ` : '') + `${m}m ${x}s`; };

  // Tabs
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('.tab').forEach(t => t.hidden = t.id !== b.dataset.tab);
    if (b.dataset.tab === 'log') renderLog();
  });

  function renderLetters() {
    const used = new Set(db.contacts.map(c => c.name[0]?.toUpperCase()));
    const el = $('#letters'); el.innerHTML = '';
    ['All', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].forEach(L => {
      const b = document.createElement('button'); b.textContent = L;
      if (L === 'All') b.style.width = '44px';
      b.classList.toggle('on', (L === 'All' ? '' : L) === letter);
      if (L !== 'All' && !used.has(L)) b.classList.add('empty');
      b.onclick = () => { letter = L === 'All' ? '' : L; render(); };
      el.appendChild(b);
    });
  }

  function render() {
    renderLetters();
    const q = $('#q').value.trim().toLowerCase();
    const list = db.contacts.filter(c => (!letter || c.name[0]?.toUpperCase() === letter) &&
      (!q || [c.name, c.phone, c.email].some(v => v.toLowerCase().includes(q)))).sort(byName);
    const el = $('#clist');
    if (!list.length) { el.innerHTML = `<div class="empty-state">No contacts match.</div>`; return; }
    const groups = {};
    list.forEach(c => (groups[c.name[0].toUpperCase()] ||= []).push(c));
    el.innerHTML = Object.entries(groups).map(([L, cs]) => `<div class="group"><h5>${esc(L)}</h5>${cs.map(c =>
      `<div class="item" data-name="${esc(c.name)}"><div class="avatar">${esc(c.name[0])}</div><div class="meta"><div>${esc(c.name)}</div><small>${esc(c.phone)}${c.email ? ' · ' + esc(c.email) : ''}</small></div></div>`).join('')}</div>`).join('');
    el.querySelectorAll('.item').forEach(i => i.onclick = () => openForm(db.contacts.find(c => c.name === i.dataset.name)));
  }

  const form = $('#cform');
  function openForm(c) {
    editing = c || null;
    form.hidden = false; form.closest('.split').classList.add('form-open');
    $('#ftitle').textContent = c ? 'Edit contact' : 'Add contact';
    ['name', 'phone', 'email', 'address'].forEach(k => form[k].value = c ? c[k] : '');
    $('#del').hidden = !c; form.querySelector('h4').parentElement;
    $('#logCall').disabled = !c;
    form.name.focus();
  }
  function closeForm() { form.hidden = true; form.closest('.split').classList.remove('form-open'); editing = null; }
  $('#addBtn').onclick = () => openForm();
  $('#cancel').onclick = closeForm;
  form.onsubmit = e => {
    e.preventDefault();
    const c = Object.fromEntries(['name', 'phone', 'email', 'address'].map(k => [k, form[k].value.trim()]));
    const clash = db.contacts.find(x => x.name.toLowerCase() === c.name.toLowerCase() && x !== editing);
    if (clash) { alertMsg('A contact with this name already exists.'); return; }
    if (editing) {
      db.calls.forEach(l => { if (l.name === editing.name) l.name = c.name; });
      Object.assign(editing, c);
    } else db.contacts.push(c);
    save(); closeForm(); render();
  };
  $('#del').onclick = () => {
    if (!editing || !confirm(`Delete ${editing.name}? Their calls stay in the log.`)) return;
    db.contacts = db.contacts.filter(c => c !== editing); save(); closeForm(); render();
  };
  $('#logCall').onclick = () => {
    if (!editing) return;
    const now = new Date(); now.setSeconds(0, 0);
    const at = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
    db.calls.push({ name: editing.name, at, dur: Math.max(0, Math.round(+form.mins.value * 60)), dir: form.dir.value });
    save(); alertMsg(`Call with ${editing.name} added to the log.`);
  };
  function alertMsg(m) { const p = document.createElement('p'); p.className = 'muted'; p.textContent = m; form.appendChild(p); setTimeout(() => p.remove(), 2500); }
  $('#q').oninput = render;

  function renderLog() {
    const q = $('#lq').value.trim().toLowerCase(), dir = $('#ldir').value;
    const rows = db.calls.filter(l => (!q || l.name.toLowerCase().includes(q)) && (!dir || l.dir === dir)).sort((a, b) => b.at.localeCompare(a.at));
    const total = rows.reduce((s, l) => s + l.dur, 0);
    $('#lsum').textContent = `${rows.length} calls · ${fmtDur(total)} total`;
    $('#ltable').innerHTML = rows.length ? rows.map(l => `<tr><td>${esc(l.name)}</td><td><span class="pill ${l.dir}">${l.dir === 'out' ? 'Outgoing' : 'Incoming'}</span></td><td>${new Date(l.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td><td>${fmtDur(l.dur)}</td></tr>`).join('')
      : `<tr><td colspan="4" class="empty-state">No calls match.</td></tr>`;
  }
  $('#lq').oninput = renderLog; $('#ldir').onchange = renderLog;
  $('#reset').onclick = () => { if (confirm('Replace your changes with the sample data?')) { db = structuredClone(window.SEED); save(); closeForm(); render(); renderLog(); } };
  render();
})();
