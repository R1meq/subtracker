// Subscription Tracker frontend. Data lives on the server (REST API) or, on static hosting, in the browser.
(function () {
  const RATE = { USD: 1, EUR: 1.17, UAH: 1 / 42 };
  const SYM = { USD: '$', EUR: '€', UAH: '₴' };
  const BRANDS = { netflix: ['N', '#E50914'], youtube: ['▶', '#FF0000'], spotify: ['S', '#1DB954'], chatgpt: ['AI', '#10A37F'],
    icloud: ['☁', '#3B82F6'], 'apple music': ['♪', '#FA2D55'], disney: ['D+', '#113CCF'], 'google one': ['G', '#4285F4'], duolingo: ['D', '#58CC02'] };
  const CAT = { netflix: 'Video', youtube: 'Video', disney: 'Video', spotify: 'Music', 'apple music': 'Music', chatgpt: 'AI', icloud: 'Cloud', 'google one': 'Cloud', duolingo: 'Learning' };
  const POPULAR = [['Netflix', 15.49, 'USD'], ['YouTube Premium', 13.99, 'USD'], ['Spotify', 11.99, 'USD'], ['ChatGPT Plus', 20, 'USD'],
    ['iCloud+', 0.99, 'USD'], ['Apple Music', 10.99, 'USD'], ['Disney+', 9.99, 'USD'], ['Duolingo', 6.99, 'USD']];
  const ORDER = ['home', 'subs', 'groups', 'me'];
  const ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-6 6.5-6s5.9 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c1.9.8 3.1 2.8 3.5 5.6"/></svg>'
  };

  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  let uid = ls.get('uid');
  let subs = [];
  let tab = 'home';
  let test = { active: false, start: null, doneAt: null, added: 0, name: '' }, timer = null;
  let results = [];

  // ---------- API ----------
  // Two modes: "server" (backend with /api) and "local" (static hosting such as GitHub Pages, data in the browser).
  let mode = 'server';
  async function detectMode() {
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch('api/health', { signal: ctl.signal }); clearTimeout(t);
      const j = r.ok ? await r.json().catch(() => null) : null;
      mode = j && j.ok ? 'server' : 'local';
    } catch (e) { mode = 'local'; }
  }
  const db = {
    read(k, d) { try { const v = localStorage.getItem('st_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    write(k, v) { try { localStorage.setItem('st_' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const rid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(16) + Math.random().toString(16).slice(2));
  async function localApi(method, url, body) {
    const all = db.read('subs', {});
    const mineList = () => all[uid] || [];
    if (url === '/api/users' && method === 'POST') return { id: rid() };
    if (url === '/api/subscriptions' && method === 'GET') return mineList();
    if (url === '/api/subscriptions' && method === 'POST') {
      if (!String(body.name || '').trim() || !(Number(body.amount) > 0)) throw new Error('Check the name and price');
      const people = Array.isArray(body.people) && body.people.length >= 2 ? body.people : undefined;
      const s = { id: rid(), name: String(body.name).trim().slice(0, 80), amount: Number(body.amount), cur: body.currency || 'USD', day: body.day,
        trial: body.trial || null, shared: !!people, people, paid: people ? (body.paid || [people[0]]) : undefined, pay: body.pay || '' };
      all[uid] = mineList().concat(s); db.write('subs', all); return s;
    }
    let m = url.match(/^\/api\/subscriptions\/([^/]+)\/paid$/);
    if (m && method === 'PUT') { const s = mineList().find(x => x.id === m[1]); if (!s) throw new Error('Not found'); s.paid = (body.paid || []).filter(p => s.people.includes(p)); db.write('subs', all); return s; }
    m = url.match(/^\/api\/subscriptions\/([^/]+)$/);
    if (m && method === 'DELETE') { all[uid] = mineList().filter(x => x.id !== m[1]); db.write('subs', all); return null; }
    if (url === '/api/test-results' && method === 'POST') { const r = db.read('results', []); r.push({ participant: body.participant, seconds: body.seconds, subs_count: body.count, useful: body.useful, surprise: body.surprise, would_use: body.would, note: body.note }); db.write('results', r); return { id: r.length }; }
    if (url === '/api/test-results' && method === 'GET') return db.read('results', []);
    throw new Error('Unknown request');
  }
  async function api(method, url, body) {
    if (mode === 'local') return localApi(method, url, body);
    const res = await fetch(url.slice(1), { method, headers: { 'Content-Type': 'application/json', 'X-User-Id': uid || '' }, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 401 && url !== '/api/users') { await newUser(); return api(method, url, body); }
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || 'Server unavailable'); }
    return res.status === 204 ? null : res.json();
  }
  async function newUser(label) { const r = await api('POST', '/api/users', { label }); uid = r.id; ls.set('uid', uid); }
  async function load() {
    try {
      await detectMode();
      if (!uid) await newUser();
      subs = await api('GET', '/api/subscriptions');
      offline(false);
    } catch (e) { offline(true); subs = []; }
    render(' in');
  }
  function offline(on) {
    let el = $('offline');
    if (on && !el) { el = document.createElement('div'); el.id = 'offline'; el.className = 'offline'; el.textContent = 'No connection to the server. Changes will not be saved.'; $('view').before(el); }
    if (!on && el) el.remove();
  }

  // ---------- helpers ----------
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (n, fixed) => n.toLocaleString('en-US', { minimumFractionDigits: fixed || n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const money = (n, cur = 'USD', fixed) => SYM[cur] + num(Math.round(n * 100) / 100, fixed);
  const usd = s => s.amount * RATE[s.cur];
  const cnt = s => Array.isArray(s.people) ? s.people.length : 1;
  const mine = s => s.shared ? usd(s) / Math.max(2, cnt(s)) : usd(s);
  const key = n => Object.keys(BRANDS).find(k => n.toLowerCase().includes(k));
  const PALETTE = ['#3557E6', '#0F9D6B', '#C2410C', '#7C3AED', '#0E7490', '#BE185D'];
  const brand = n => { const k = key(n); if (k) return BRANDS[k]; const h = [...n].reduce((a, c) => a + c.charCodeAt(0), 0); return [(n.trim()[0] || '?').toUpperCase(), PALETTE[h % PALETTE.length]]; };
  const cat = n => CAT[key(n)] || 'Other';
  const logo = n => { const [t, c] = brand(n); return `<div class="logo" style="background:${c}">${esc(t)}</div>`; };
  const plural = (n, one, many) => n === 1 ? one : many;
  function next(day) { const now = new Date(); now.setHours(0, 0, 0, 0); const mk = (y, m) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate())); let d = mk(now.getFullYear(), now.getMonth()); if (d < now) d = mk(now.getFullYear(), now.getMonth() + 1); return { date: d, days: Math.round((d - now) / 864e5) }; }
  function daysTo(s) { if (!s) return null; const now = new Date(); now.setHours(0, 0, 0, 0); const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return Math.round((new Date(y, m - 1, d) - now) / 864e5); }
  const when = d => d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`;
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const dstr = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const isEx = () => subs.some(s => s.example);
  const empty = (icon, title, text, btn) => `<div class="empty"><div class="icon">${icon}</div><b>${title}</b><div class="small">${text}</div>${btn ? `<button class="btn sm" data-add type="button" style="margin-top:6px">${btn}</button>` : ''}</div>`;

  function parse(t) {
    t = t.trim(); const m = t.match(/(\d+(?:[.,]\d+)?)/); if (!m) return null;
    const name = t.slice(0, m.index).replace(/[-:,$€₴\s]+$/, '').trim(); if (!name) return null;
    const amount = parseFloat(m[1].replace(',', '.')); const rest = t.slice(m.index + m[1].length).toLowerCase();
    let cur = 'USD';
    if (/₴|uah|hrn|грн/.test(t.toLowerCase())) cur = 'UAH'; else if (/€|eur/.test(t.toLowerCase())) cur = 'EUR';
    const dm = rest.match(/(\d{1,2})/); const day = dm ? Math.min(31, Math.max(1, parseInt(dm[1], 10))) : new Date().getDate();
    return { name, amount, cur, day };
  }

  function touch() { if (test.active && !test.start) { test.start = Date.now(); timer = setInterval(() => { if (tab === 'me') renderTestClock(); }, 500); } }
  async function add(s, btn) {
    touch();
    if (btn) btn.disabled = true;
    try {
      const saved = await api('POST', '/api/subscriptions', { name: s.name, amount: s.amount, currency: s.cur, day: s.day, trial: s.trial, people: s.people, paid: s.paid, pay: s.pay });
      ls.set('started', '1');
      if (isEx()) subs = subs.filter(x => !x.example);
      subs.push(saved);
      if (test.active) { test.added++; if (test.added >= 3 && !test.doneAt) { test.doneAt = Date.now(); clearInterval(timer); } }
      closeSheet(); const nc = next(s.day);
      toast(s.name, `Added. We'll remind you ${when(Math.max(0, nc.days - 3))}, 3 days before it renews on ${dstr(nc.date)}.`);
      render();
    } catch (e) {
      const h = $('qh'); if (h) { h.textContent = e.message; h.classList.add('err'); }
      if (btn) btn.disabled = false;
    }
  }
  function toast(name, text) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = `${logo(name)}<div><b>Subscription Tracker</b><div>${esc(text)}</div></div>`;
    $('screen').appendChild(el);
    setTimeout(() => { el.classList.add('hide'); setTimeout(() => el.remove(), 320); }, 3200);
  }

  // ---------- views ----------
  const sorted = () => subs.slice().sort((a, b) => next(a.day).days - next(b.day).days);
  function rowHTML(s) {
    const nc = next(s.day), td = daysTo(s.trial);
    let meta = td !== null && td >= 0 ? `<span class="soon">Trial ends ${when(td)}</span>` : `<span class="${nc.days <= 3 ? 'soon' : ''}">${dstr(nc.date)} · ${when(nc.days)}</span>`;
    if (s.shared) meta += ` · split ${cnt(s)} ways`;
    const sub = s.shared ? `you ${money(mine(s))}` : (s.cur !== 'USD' ? `≈ ${money(usd(s))}` : cat(s.name));
    return `<button class="row" data-id="${s.id}" type="button">${logo(s.name)}<div class="mid"><div class="nm">${esc(s.name)}${s.example ? '<span class="pill-ex">sample</span>' : ''}</div><div class="meta">${meta}</div></div><div class="rt"><b>${money(s.amount, s.cur)}</b><span>${sub}</span></div></button>`;
  }
  function viewHome() {
    const total = subs.reduce((a, s) => a + mine(s), 0); const up = sorted().filter(s => next(s.day).days <= 7);
    const notes = [];
    sorted().forEach(s => {
      const td = daysTo(s.trial); if (td !== null && td >= 0 && td <= 3) notes.push([ICON.clock, `${s.name} trial ends ${when(td)}`, `Then ${money(s.amount, s.cur)} per month. Cancel if you don't need it.`]);
      const d = next(s.day).days; if (d <= 3) notes.push([ICON.bell, `${s.name} renews ${when(d)}`, `${money(s.amount, s.cur)}${s.shared ? ` · your share ${money(mine(s))}` : ''}`]);
    });
    const bycat = {}; subs.forEach(s => { bycat[cat(s.name)] = (bycat[cat(s.name)] || 0) + mine(s); }); const maxc = Math.max(1, ...Object.values(bycat));
    const n = subs.length, today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    return `<div><div class="eyebrow">${today}</div><h1 class="large">Overview</h1></div>
      <section class="summary"><div><div class="eyebrow">You pay every month${isEx() ? '<span class="pill-ex">sample data</span>' : ''}</div>
        <div class="total"><b>${money(total, 'USD', true)}</b><span>/ month</span></div></div>
        <div class="kpis"><div class="kpi"><b>${money(Math.round(total * 12))}</b><span>per year</span></div><div class="kpi"><b>${n}</b><span>${plural(n, 'subscription', 'subscriptions')}</span></div><div class="kpi"><b>${subs.filter(s => s.shared).length}</b><span>shared</span></div></div></section>
      ${!n ? empty(ICON.plus, 'Start with your first subscription', 'Type it in one line, like “Netflix 15.49 on the 5th”, or pick a popular service.', 'Add subscription') : `<div class="home-grid"><div style="display:grid;gap:22px">
        ${notes.length ? `<div><div class="section-title"><h3>Reminders</h3></div><div class="list">${notes.slice(0, 3).map(a => `<div class="notice"><div class="dot">${a[0]}</div><div><b>${esc(a[1])}</b><span>${esc(a[2])}</span></div></div>`).join('')}</div></div>` : ''}
        <div><div class="section-title"><h3>Next 7 days</h3><button class="link" data-go="subs" type="button">See all</button></div>
        ${up.length ? `<div class="list">${up.map(rowHTML).join('')}</div>` : `<div class="list"><div class="empty small" style="padding:20px">No renewals this week</div></div>`}</div></div>
        <div>${n ? `<div class="section-title"><h3>By category</h3></div><div class="list cats">${Object.entries(bycat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="cat"><span>${k}</span><div class="track"><i style="width:${v / maxc * 100}%"></i></div><span class="v">${money(v)}</span></div>`).join('')}</div>` : ''}</div>
      </div>`}`;
  }
  function viewSubs() {
    const total = subs.reduce((a, s) => a + mine(s), 0);
    return `<div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div class="eyebrow">${subs.length} active · ${money(total, 'USD', true)} / month</div><h1 class="large">Subscriptions</h1></div><button class="link" data-add type="button" style="margin-bottom:4px">Add</button></div>
      ${subs.length ? `<div><div class="list">${sorted().map(rowHTML).join('')}</div><p class="hint" style="margin:10px 4px 0">Tap a subscription to remove it.</p></div>` :
        empty(ICON.plus, 'No subscriptions yet', 'Add the first one in a single line, for example “Netflix 15.49 on the 5th”.', 'Add subscription')}`;
  }
  function groupHTML(s) {
    const ppl = s.people, paid = s.paid || []; const part = s.amount / ppl.length; const nc = next(s.day);
    const msg = `${s.name} renews on ${dstr(nc.date)}: ${money(s.amount, s.cur)}.\nYour share: ${money(part, s.cur)}.\nPay here: ${s.pay || 'add a payment link'}`;
    return `<div class="group" data-gid="${s.id}"><div class="ghead">${logo(s.name)}<div class="mid"><div class="nm" style="font-weight:600">${esc(s.name)}</div><div class="small muted">${money(s.amount, s.cur)} · ${dstr(nc.date)} · ${money(part, s.cur)} each</div></div></div>
      <div><div class="small" style="display:flex;justify-content:space-between;margin-bottom:8px"><b class="paidc">Paid ${paid.length} of ${ppl.length}</b><span class="muted">Tap a friend to mark</span></div><div class="progress"><i style="width:${paid.length / ppl.length * 100}%"></i></div></div>
      <div class="members">${ppl.map(p => `<button type="button" class="mem ${paid.includes(p) ? 'paid' : ''}" data-mem="${esc(p)}"><i>${esc(p[0])}</i>${esc(p)}</button>`).join('')}</div>
      <div class="msg">${esc(msg)}</div><button class="btn tinted" data-copy="${esc(msg)}" type="button">Copy message for group chat</button></div>`;
  }
  function viewGroups() {
    const g = subs.filter(s => s.shared);
    return `<div><div class="eyebrow">Split shared plans with friends</div><h1 class="large">Groups</h1></div>
      ${g.length ? g.map(groupHTML).join('') : empty(ICON.people, 'No shared subscriptions', 'Add a subscription and turn on “Split with friends”. The app works out everyone’s share.', 'Add shared plan')}`;
  }
  function viewMe() {
    return `<div><div class="eyebrow">${mode === 'server' ? 'Synced with server' : 'Stored on this device'}</div><h1 class="large">Profile</h1></div>
      <div class="prem"><div class="small" style="opacity:.85">Premium forever</div><div class="price">$9.99 <span class="small" style="opacity:.85;font-weight:500;letter-spacing:0">one-time</span></div>
        <div class="small" style="opacity:.9">No ads, unlimited shared plans, AI screenshot import, PDF report. Not another subscription.</div><button class="btn" type="button" data-prem>Get Premium</button></div>
      <div class="list"><div class="setting">Remind me<span>3 days before</span></div><div class="setting">Currency<span>US dollar</span></div><div class="setting">Telegram bot<span>Coming soon</span></div><div class="setting">Language<span>English</span></div></div>
      <button class="btn plain" id="reset" type="button" style="color:var(--danger)">Start over (clear my subscriptions)</button>
      <div><div class="section-title"><h3>Test mode</h3></div><div class="testcard">
        <div class="hint">For the moderator. Tap “New participant”, hand over the phone and say only: “Add 3 of your subscriptions and see how much you pay per month.” The timer starts on the first action, the result is saved.</div>
        <div class="inline"><input id="tName" placeholder="Participant ${results.length + 1}" aria-label="Participant name"><button class="btn sm" id="newP" type="button">New participant</button></div>
        <div><div class="clock" id="clock">0:00</div><div class="small muted" id="clockSt"></div></div>
        <div id="rate"></div>
        <div class="tw"><table><thead><tr><th>Participant</th><th>Time</th><th>Subs</th><th>Useful</th><th>Higher</th><th>Would use</th><th>Comment</th></tr></thead><tbody id="resBody"><tr><td colspan="7" class="muted">Loading…</td></tr></tbody></table></div>
        <div><button class="btn plain sm" id="copyRes" type="button">Copy results</button></div>
      </div></div>`;
  }
  async function loadResults() {
    try { results = await api('GET', '/api/test-results'); } catch (e) { results = []; }
    const tb = $('resBody'); if (!tb) return;
    tb.innerHTML = results.length ? results.map(r => `<tr><td>${esc(r.participant)}</td><td>${r.seconds == null ? 'not done' : Math.floor(r.seconds / 60) + ':' + String(r.seconds % 60).padStart(2, '0')}</td><td>${r.subs_count}</td><td>${r.useful ?? ''}</td><td>${esc(r.surprise || '')}</td><td>${esc(r.would_use || '')}</td><td>${esc(r.note || '')}</td></tr>`).join('')
      : '<tr><td colspan="7" class="muted">No results yet</td></tr>';
  }
  function renderTestClock() {
    if (!$('clock')) return; const ms = test.start ? ((test.doneAt || Date.now()) - test.start) : 0, s = Math.floor(ms / 1000);
    $('clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('clockSt').textContent = !test.active ? 'No test running' : !test.start ? 'Waiting for the first action' : test.doneAt ? `Done: 3 subscriptions in ${Math.floor(s / 60)} min ${s % 60} s` : `Added ${test.added} of 3`;
    if (test.active && test.doneAt && !$('rateForm')) {
      $('rate').innerHTML = `<div id="rateForm" style="display:grid;gap:10px"><div class="done">Now ask the participant:</div>
        <label>How useful is this, 1 to 5<select id="tU"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>
        <label>Is the total higher than you thought?<select id="tS"><option>yes</option><option>no</option><option>not sure</option></select></label>
        <label>Would you use it instead of notes or nothing?<select id="tW"><option>yes</option><option>maybe</option><option>no</option></select></label>
        <label>Comment<input id="tN" placeholder="what was unclear"></label><button class="btn" id="saveR" type="button">Save result</button></div>`;
      $('saveR').onclick = async () => {
        $('saveR').disabled = true;
        await api('POST', '/api/test-results', { userId: uid, participant: test.name, seconds: Math.round((test.doneAt - test.start) / 1000), count: subs.filter(x => !x.example).length,
          useful: $('tU').value, surprise: $('tS').value, would: $('tW').value, note: $('tN').value.trim() }).catch(() => {});
        test.active = false; toast('Test', 'Result saved.'); render();
      };
    }
  }

  // anim: '' = re-render in place, ' in' = slide from right, ' in left' = slide from left
  function render(anim = '') {
    const v = $('view');
    v.innerHTML = `<div class="page${anim}">${tab === 'home' ? viewHome() : tab === 'subs' ? viewSubs() : tab === 'groups' ? viewGroups() : viewMe()}</div>`;
    document.querySelectorAll('.tab').forEach(b => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
    v.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    v.querySelectorAll('[data-add]').forEach(b => b.onclick = openSheet);
    v.querySelectorAll('.row[data-id]').forEach(el => el.onclick = () => confirmDel(el.dataset.id));
    v.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
      try { navigator.clipboard.writeText(b.dataset.copy).then(() => { b.textContent = 'Copied'; }, () => {}); } catch (e) {}
      toast('Groups', 'Message with the share and payment link copied. Paste it into your group chat.');
    });
    v.querySelectorAll('[data-gid]').forEach(card => card.querySelectorAll('[data-mem]').forEach(m => m.onclick = async () => {
      const s = subs.find(x => x.id === card.dataset.gid); const p = m.dataset.mem;
      const paid = (s.paid || []).includes(p) ? s.paid.filter(x => x !== p) : (s.paid || []).concat(p);
      s.paid = paid; paintGroup(card, s);
      if (s.example) return;
      try { Object.assign(s, await api('PUT', `/api/subscriptions/${s.id}/paid`, { paid })); } catch (e) {}
      paintGroup(card, s);
    }));
    v.querySelectorAll('[data-prem]').forEach(b => b.onclick = () => toast('Premium', 'Payments are off in this POC. In the app, the purchase goes through the App Store or Google Play.'));
    if (tab === 'me') {
      $('newP').onclick = async () => {
        clearInterval(timer);
        const name = $('tName').value.trim() || `Participant ${results.length + 1}`;
        await newUser(name).catch(() => {}); ls.set('started', '1');
        test = { active: true, start: null, doneAt: null, added: 0, name }; subs = []; go('home');
      };
      $('reset').onclick = () => {
        showSheet(`<h3>Start over?</h3><div class="hint">All your subscriptions will be removed. Test results stay.</div>
          <button class="btn danger" id="rsY" type="button">Clear everything</button><button class="btn plain" id="rsN" type="button">Cancel</button>`, 'Start over');
        $('rsN').onclick = closeSheet;
        $('rsY').onclick = async () => {
          clearInterval(timer); test = { active: false, start: null, doneAt: null, added: 0, name: '' };
          await newUser().catch(() => {}); subs = []; closeSheet(); toast('Profile', 'All clear. Add your first subscription.'); go('home');
        };
      };
      $('copyRes').onclick = e => {
        const t = 'Participant\tTime, s\tSubscriptions\tUseful\tHigher than thought\tWould use\tComment\n' + results.map(r => [r.participant, r.seconds == null ? 'not done' : r.seconds, r.subs_count, r.useful, r.surprise, r.would_use, r.note].join('\t')).join('\n');
        try { navigator.clipboard.writeText(t).then(() => e.target.textContent = 'Copied', () => {}); } catch (_) {}
      };
      renderTestClock(); loadResults();
    }
  }
  // Update a group card without re-rendering, so the progress bar animates
  function paintGroup(card, s) {
    const paid = s.paid || [];
    card.querySelectorAll('[data-mem]').forEach(m => m.classList.toggle('paid', paid.includes(m.dataset.mem)));
    card.querySelector('.progress i').style.width = paid.length / s.people.length * 100 + '%';
    card.querySelector('.paidc').textContent = `Paid ${paid.length} of ${s.people.length}`;
  }
  function go(t) {
    if (t === tab) { $('view').scrollTo({ top: 0, behavior: 'smooth' }); return; }
    const dir = ORDER.indexOf(t) < ORDER.indexOf(tab) ? ' in left' : ' in';
    tab = t; render(dir); $('view').scrollTop = 0;
  }

  // ---------- sheets ----------
  let closing = null;
  function showSheet(html, label) {
    clearTimeout(closing); const o = $('overlay'); o.classList.remove('closing');
    o.innerHTML = `<div class="backdrop" id="bg"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${label}"><div class="grab"></div>${html}</div>`;
    $('bg').onclick = closeSheet;
  }
  function closeSheet() {
    const o = $('overlay'); if (!o.innerHTML) return;
    o.classList.add('closing');
    closing = setTimeout(() => { o.innerHTML = ''; o.classList.remove('closing'); }, 280);
  }
  function confirmDel(id) {
    const s = subs.find(x => x.id === id); if (!s) return;
    showSheet(`<div class="ghead">${logo(s.name)}<div class="mid"><b>${esc(s.name)}</b><div class="small muted">${money(s.amount, s.cur)} per month</div></div></div>
      <button class="btn danger" id="delY" type="button">Remove subscription</button><button class="btn plain" id="delN" type="button">Cancel</button>`, 'Remove subscription');
    $('delN').onclick = closeSheet;
    $('delY').onclick = async () => {
      if (!s.example) { try { await api('DELETE', `/api/subscriptions/${id}`); } catch (e) { return; } }
      subs = subs.filter(x => x.id !== id); closeSheet(); render();
    };
  }
  function openSheet() {
    touch();
    showSheet(`<h3>New subscription</h3>
      <label for="q">Type it in one line<input id="q" placeholder="Netflix 15.49 on the 5th" autocomplete="off"></label>
      <div class="hint" id="qh">Name, price, currency ($, €, ₴) and billing day</div><button class="btn" id="qb" type="button">Add</button>
      <div class="section-title" style="margin:4px 0 0"><h3>Popular</h3></div><div class="pop">${POPULAR.map((p, i) => `<button type="button" data-p="${i}">${logo(p[0])}${esc(p[0].split(' ')[0])}</button>`).join('')}</div>
      <details id="man"><summary>More options: free trial, shared plan</summary><form id="f" style="display:grid;gap:12px;margin-top:12px">
        <div class="grid3"><label for="fN">Name<input id="fN" required></label><label for="fA">Price<input id="fA" inputmode="decimal" required></label><label for="fC">Currency<select id="fC"><option value="USD">$</option><option value="EUR">€</option><option value="UAH">₴</option></select></label></div>
        <div class="grid2"><label for="fD">Billing day<input id="fD" type="number" min="1" max="31" value="${new Date().getDate()}"></label><label for="fT">Trial ends<input id="fT" type="date"></label></div>
        <label class="check" for="fS"><input id="fS" type="checkbox"> Split with friends</label>
        <div class="grid2" id="sf" hidden><label for="fP">People<input id="fP" type="number" min="2" max="10" value="4"></label><label for="fL">Payment link<input id="fL" placeholder="paypal.me/..."></label></div>
        <button class="btn" id="fB" type="submit">Save</button></form></details>`, 'Add subscription');
    const q = $('q'); setTimeout(() => q.focus(), 60);
    $('qb').onclick = () => { const r = parse(q.value); if (!r) { $('qh').textContent = 'Couldn’t read that. Try: “Spotify 11.99 on the 12th”'; $('qh').classList.add('err'); return; } add(r, $('qb')); };
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('qb').click(); } };
    document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = POPULAR[+b.dataset.p]; $('man').open = true; $('fN').value = p[0]; $('fA').value = p[1]; $('fC').value = p[2]; $('fA').focus(); });
    $('fS').onchange = () => { $('sf').hidden = !$('fS').checked; };
    $('f').onsubmit = e => {
      e.preventDefault(); const a = parseFloat(String($('fA').value).replace(',', '.')); if (!$('fN').value.trim() || !(a > 0)) return;
      const n = $('fS').checked ? Math.max(2, parseInt($('fP').value, 10) || 2) : 0;
      const people = n ? Array.from({ length: n }, (_, i) => i ? `Friend ${i}` : 'Me') : undefined;
      add({ name: $('fN').value.trim(), amount: a, cur: $('fC').value, day: Math.min(31, Math.max(1, parseInt($('fD').value, 10) || 1)),
        trial: $('fT').value || null, shared: !!n, people, paid: n ? ['Me'] : undefined, pay: $('fL').value.trim() }, $('fB'));
    };
  }

  document.querySelectorAll('.tab').forEach(b => b.onclick = () => go(b.dataset.tab));
  $('fab').onclick = openSheet;
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  const t = new Date(); $('sbTime').textContent = t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0');
  load();
})();
