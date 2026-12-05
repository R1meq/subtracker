// Фронтенд трекера підписок. Дані зберігаються на сервері (REST API), у браузері лише анонімний ідентифікатор.
(function () {
  const RATE = { UAH: 1, USD: 42, EUR: 49 };
  const SYM = { UAH: 'грн', USD: '$', EUR: '€' };
  const BRANDS = { netflix: ['N', '#E50914'], youtube: ['▶', '#FF0000'], spotify: ['S', '#1DB954'], chatgpt: ['AI', '#10A37F'],
    icloud: ['☁', '#3B82F6'], 'apple music': ['♪', '#FA2D55'], megogo: ['M', '#7B2FF7'], 'google one': ['G', '#4285F4'], duolingo: ['D', '#58CC02'] };
  const CAT = { netflix: 'Відео', youtube: 'Відео', megogo: 'Відео', spotify: 'Музика', 'apple music': 'Музика', chatgpt: 'AI', icloud: 'Хмара', 'google one': 'Хмара', duolingo: 'Навчання' };
  const POPULAR = [['Netflix', 260, 'UAH'], ['YouTube Premium', 179, 'UAH'], ['Spotify', 4.99, 'USD'], ['ChatGPT Plus', 20, 'USD'],
    ['iCloud+', 0.99, 'USD'], ['Apple Music', 5.99, 'USD'], ['Megogo', 129, 'UAH'], ['Duolingo', 6.99, 'USD']];

  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const dayIn = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getDate(); };
  const isoIn = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const EXAMPLES = [
    { id: 'e1', name: 'Netflix', amount: 260, cur: 'UAH', day: dayIn(2), example: true },
    { id: 'e2', name: 'YouTube Premium Family', amount: 299, cur: 'UAH', day: dayIn(9), shared: true, people: ['Я', 'Олена', 'Марко', 'Ірина', 'Андрій', 'Софія'], paid: ['Я', 'Олена', 'Марко'], pay: 'send.monobank.ua/jar/приклад', example: true },
    { id: 'e3', name: 'ChatGPT Plus', amount: 20, cur: 'USD', day: dayIn(17), example: true },
    { id: 'e4', name: 'Spotify', amount: 4.99, cur: 'USD', day: dayIn(24), trial: isoIn(2), example: true }
  ];

  let uid = ls.get('uid');
  let subs = [];
  let tab = 'home';
  let test = { active: false, start: null, doneAt: null, added: 0, name: '' }, timer = null;
  let results = [];

  // ---------- API ----------
  // Два режими: "server" (є бекенд /api) і "local" (статичний хостинг, напр. GitHub Pages: дані в браузері).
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
      if (!String(body.name || '').trim() || !(Number(body.amount) > 0)) throw new Error('Перевірте назву й суму');
      const people = Array.isArray(body.people) && body.people.length >= 2 ? body.people : undefined;
      const s = { id: rid(), name: String(body.name).trim().slice(0, 80), amount: Number(body.amount), cur: body.currency || 'UAH', day: body.day,
        trial: body.trial || null, shared: !!people, people, paid: people ? (body.paid || [people[0]]) : undefined, pay: body.pay || '' };
      all[uid] = mineList().concat(s); db.write('subs', all); return s;
    }
    let m = url.match(/^\/api\/subscriptions\/([^/]+)\/paid$/);
    if (m && method === 'PUT') { const s = mineList().find(x => x.id === m[1]); if (!s) throw new Error('Не знайдено'); s.paid = (body.paid || []).filter(p => s.people.includes(p)); db.write('subs', all); return s; }
    m = url.match(/^\/api\/subscriptions\/([^/]+)$/);
    if (m && method === 'DELETE') { all[uid] = mineList().filter(x => x.id !== m[1]); db.write('subs', all); return null; }
    if (url === '/api/test-results' && method === 'POST') { const r = db.read('results', []); r.push({ participant: body.participant, seconds: body.seconds, subs_count: body.count, useful: body.useful, surprise: body.surprise, would_use: body.would, note: body.note }); db.write('results', r); return { id: r.length }; }
    if (url === '/api/test-results' && method === 'GET') return db.read('results', []);
    throw new Error('Невідомий запит');
  }
  async function api(method, url, body) {
    if (mode === 'local') return localApi(method, url, body);
    const res = await fetch(url.slice(1), { method, headers: { 'Content-Type': 'application/json', 'X-User-Id': uid || '' }, body: body ? JSON.stringify(body) : undefined });
    if (res.status === 401 && url !== '/api/users') { await newUser(); return api(method, url, body); }
    if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.error || 'Сервер недоступний'); }
    return res.status === 204 ? null : res.json();
  }
  async function newUser(label) { const r = await api('POST', '/api/users', { label }); uid = r.id; ls.set('uid', uid); }
  async function load() {
    try {
      await detectMode();
      if (!uid) await newUser();
      subs = await api('GET', '/api/subscriptions');
      if (!subs.length && !ls.get('started')) subs = EXAMPLES.slice();
      offline(false);
    } catch (e) { offline(true); subs = EXAMPLES.slice(); }
    render();
  }
  function offline(on) {
    let el = document.getElementById('offline');
    if (on && !el) { el = document.createElement('div'); el.id = 'offline'; el.className = 'offline'; el.textContent = 'Немає зв\'язку із сервером. Показано приклад даних.'; $('view').before(el); }
    if (!on && el) el.remove();
  }

  // ---------- helpers ----------
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => n.toLocaleString('uk-UA', { maximumFractionDigits: n < 100 ? 2 : 0 });
  const uah = s => s.amount * RATE[s.cur];
  const cnt = s => Array.isArray(s.people) ? s.people.length : 1;
  const mine = s => s.shared ? uah(s) / Math.max(2, cnt(s)) : uah(s);
  const key = n => Object.keys(BRANDS).find(k => n.toLowerCase().includes(k));
  const brand = n => { const k = key(n); return k ? BRANDS[k] : [(n.trim()[0] || '?').toUpperCase(), '#17836F']; };
  const cat = n => CAT[key(n)] || 'Інше';
  const logo = n => { const [t, c] = brand(n); return `<div class="logo" style="background:${c}">${esc(t)}</div>`; };
  function plural(n, a, b, c) { n = Math.abs(n) % 100; const n1 = n % 10; if (n > 10 && n < 20) return c; if (n1 > 1 && n1 < 5) return b; if (n1 === 1) return a; return c; }
  function next(day) { const now = new Date(); now.setHours(0, 0, 0, 0); const mk = (y, m) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate())); let d = mk(now.getFullYear(), now.getMonth()); if (d < now) d = mk(now.getFullYear(), now.getMonth() + 1); return { date: d, days: Math.round((d - now) / 864e5) }; }
  function daysTo(s) { if (!s) return null; const now = new Date(); now.setHours(0, 0, 0, 0); return Math.round((new Date(s) - now) / 864e5); }
  const when = d => d === 0 ? 'сьогодні' : d === 1 ? 'завтра' : `через ${d} ${plural(d, 'день', 'дні', 'днів')}`;
  const dstr = d => d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
  const isEx = () => subs.some(s => s.example);

  function parse(t) {
    t = t.trim(); const m = t.match(/(\d+(?:[.,]\d+)?)/); if (!m) return null;
    const name = t.slice(0, m.index).replace(/[-:,]+$/, '').trim(); if (!name) return null;
    const amount = parseFloat(m[1].replace(',', '.')); const rest = t.slice(m.index + m[1].length).toLowerCase();
    let cur = 'UAH'; if (/\$|usd|дол/.test(rest) || /\$/.test(t)) cur = 'USD'; else if (/€|eur|євро/.test(rest)) cur = 'EUR';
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
      toast(s.name, `Додано. Нагадаємо ${when(Math.max(0, nc.days - 3))}, за 3 дні до списання ${dstr(nc.date)}.`);
      render();
    } catch (e) {
      const h = $('qh'); if (h) { h.textContent = e.message; h.classList.add('err'); }
      if (btn) btn.disabled = false;
    }
  }
  function toast(name, text) {
    const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = `${logo(name)}<div><b>Трекер підписок</b><div>${esc(text)}</div></div>`;
    $('screen').appendChild(el); setTimeout(() => el.remove(), 3200);
  }

  // ---------- views ----------
  const sorted = () => subs.slice().sort((a, b) => next(a.day).days - next(b.day).days);
  function itemHTML(s) {
    const nc = next(s.day), td = daysTo(s.trial);
    let chips = ''; if (s.example) chips += '<span class="chip ex">приклад</span> ';
    if (td !== null && td >= 0) chips += `<span class="chip soon">пробний ${when(td)}</span> `;
    else chips += `<span class="chip ${nc.days <= 3 ? 'soon' : ''}">${dstr(nc.date)} · ${when(nc.days)}</span> `;
    if (s.shared) chips += `<span class="chip share">на ${cnt(s)}</span>`;
    const part = s.shared ? `моя частка ${fmt(Math.round(mine(s)))} грн` : (s.cur !== 'UAH' ? `≈ ${fmt(Math.round(uah(s)))} грн` : cat(s.name));
    return `<div class="item" data-id="${s.id}">${logo(s.name)}<div class="mid"><div class="nm">${esc(s.name)}</div><div>${chips}</div></div><div class="rt"><b>${fmt(s.amount)} ${SYM[s.cur]}</b><span class="sub">${part}</span></div></div>`;
  }
  function viewHome() {
    const total = subs.reduce((a, s) => a + mine(s), 0); const up = sorted().filter(s => next(s.day).days <= 7);
    const alerts = [];
    sorted().forEach(s => {
      const td = daysTo(s.trial); if (td !== null && td >= 0 && td <= 3) alerts.push(['!', `Пробний період ${s.name} закінчується ${when(td)}`, `Далі спишеться ${fmt(s.amount)} ${SYM[s.cur]}. Скасуйте, якщо не потрібен.`]);
      const d = next(s.day).days; if (d <= 3) alerts.push(['₴', `${when(d)[0].toUpperCase() + when(d).slice(1)} спишеться ${s.name}`, `${fmt(s.amount)} ${SYM[s.cur]}${s.shared ? ` · ваша частка ${fmt(Math.round(mine(s)))} грн` : ''}`]);
    });
    const bycat = {}; subs.forEach(s => { bycat[cat(s.name)] = (bycat[cat(s.name)] || 0) + mine(s); }); const maxc = Math.max(1, ...Object.values(bycat));
    const n = subs.length;
    return `<section class="hero"><div class="hi"><div><div class="label">Добрий день</div><h2 style="color:inherit">Ваші підписки</h2></div><div class="avatar">Я</div></div>
      <div><div class="label">Платите щомісяця${isEx() ? ' (приклад)' : ''}</div><div class="big">${fmt(Math.round(total))} <small>грн</small></div></div>
      <div class="stats"><div class="stat"><b>${fmt(Math.round(total * 12))}</b><span>грн на рік</span></div><div class="stat"><b>${n}</b><span>${plural(n, 'підписка', 'підписки', 'підписок')}</span></div><div class="stat"><b>${subs.filter(s => s.shared).length}</b><span>спільних</span></div></div></section>
    <div class="pad home-grid"><div>
      ${alerts.slice(0, 2).map(a => `<div class="alert"><div class="ic">${a[0]}</div><div><b>${esc(a[1])}</b><span>${esc(a[2])}</span></div></div>`).join('')}
      <div class="sec"><h3>Найближчі списання</h3><button class="textbtn" data-go="subs" type="button">Усі</button></div>
      <div class="card">${up.length ? up.map(itemHTML).join('') : '<div class="empty small">Найближчого тижня списань немає</div>'}</div></div>
      <div>${n ? `<div class="sec"><h3>За категоріями</h3></div><div class="card bars">${Object.entries(bycat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar"><span>${k}</span><div class="tr"><div class="fl" style="width:${v / maxc * 100}%"></div></div><span class="vl">${fmt(Math.round(v))} грн</span></div>`).join('')}</div>` : ''}</div>
    </div>`;
  }
  function viewSubs() {
    return `<div class="top"><h2>Підписки</h2><button class="btn sm" data-add type="button">Додати</button></div><div class="pad">
      ${subs.length ? `<div class="card">${sorted().map(itemHTML).join('')}</div><p class="hint" style="margin-top:10px">Натисніть на підписку, щоб видалити її.</p>` :
        `<div class="empty"><div class="logo">+</div><b>Ще немає підписок</b><p class="small">Додайте першу одним рядком, наприклад «Netflix 260 грн 5 числа».</p><button class="btn sm" data-add type="button">Додати підписку</button></div>`}</div>`;
  }
  function viewGroups() {
    const g = subs.filter(s => s.shared);
    return `<div class="top"><h2>Спільні підписки</h2></div><div class="pad group">
      ${g.length ? g.map(s => {
        const ppl = s.people, paid = s.paid || []; const part = Math.round(uah(s) / ppl.length * 100) / 100; const nc = next(s.day);
        const msg = `${dstr(nc.date)} спишеться ${s.name}: ${fmt(s.amount)} ${SYM[s.cur]}.\nЧастка кожного: ${fmt(part)} грн.\nОплатити: ${s.pay || 'додайте посилання на банку'}`;
        return `<div class="card group" data-gid="${s.id}"><div class="row">${logo(s.name)}<div style="flex:1;min-width:0"><b>${esc(s.name)}</b><div class="small muted">${fmt(s.amount)} ${SYM[s.cur]} · ${dstr(nc.date)} · по ${fmt(part)} грн</div></div></div>
          <div><div class="row small" style="justify-content:space-between;margin-bottom:6px"><span>Сплатили ${paid.length} з ${ppl.length}</span><span class="muted">натисніть на друга, щоб позначити</span></div><div class="progress"><div style="width:${paid.length / ppl.length * 100}%"></div></div></div>
          <div class="members">${ppl.map(p => `<button type="button" class="mem ${paid.includes(p) ? 'paid' : ''}" data-mem="${esc(p)}"><i>${esc(p[0])}</i>${esc(p)}</button>`).join('')}</div>
          <div class="msg">${esc(msg)}</div><button class="btn sec2" data-copy="${esc(msg)}" type="button">Скопіювати повідомлення для чату</button></div>`;
      }).join('') :
        `<div class="empty"><div class="logo">2+</div><b>Немає спільних підписок</b><p class="small">Додайте підписку й позначте «Ділю з друзями»: застосунок порахує частку кожного.</p><button class="btn sm" data-add type="button">Додати спільну</button></div>`}</div>`;
  }
  function viewMe() {
    return `<div class="top"><h2>Профіль</h2></div><div class="pad" style="display:grid;gap:14px">
      <div class="prem"><div class="small" style="opacity:.8">Premium назавжди</div><div class="price">$9,99 <span class="small" style="opacity:.8">один раз</span></div><div class="small" style="opacity:.85">Без реклами, необмежені спільні підписки, AI-розпізнавання скрінів, PDF-звіт. Без ще однієї підписки.</div><button class="btn" type="button" data-prem style="background:#fff;color:#14201C">Купити Premium</button></div>
      <div class="card"><div class="setrow"><span>Нагадувати за</span><b>3 дні</b></div><div class="setrow"><span>Валюта</span><b>гривня</b></div><div class="setrow"><span>Telegram-бот</span><b class="muted">скоро</b></div><div class="setrow"><span>Мова</span><b>українська</b></div></div>
      <div class="card" style="display:grid;gap:10px"><h3>Режим тестування</h3>
        <div class="hint">Для модератора. Натисніть «Новий учасник», дайте телефон і скажіть лише: «Додай 3 свої підписки й подивись, скільки ти платиш на місяць». Секундомір стартує з першої дії, а результат зберігається на сервері.</div>
        <div class="row"><input id="tName" placeholder="Учасник ${results.length + 1}"><button class="btn sm" id="newP" type="button">Новий учасник</button></div>
        <div><div class="clock" id="clock">0:00</div><div class="small muted" id="clockSt"></div></div>
        <div id="rate"></div>
        <div class="tw"><table><thead><tr><th>Учасник</th><th>Час</th><th>Підп.</th><th>Корисн.</th><th>Сума більша</th><th>Корист.</th><th>Коментар</th></tr></thead><tbody id="resBody"><tr><td colspan="7" class="muted">Завантаження…</td></tr></tbody></table></div>
        <div class="row"><button class="btn sec2 sm" id="copyRes" type="button">Скопіювати результати</button></div>
      </div></div>`;
  }
  async function loadResults() {
    try { results = await api('GET', '/api/test-results'); } catch (e) { results = []; }
    const tb = $('resBody'); if (!tb) return;
    tb.innerHTML = results.length ? results.map(r => `<tr><td>${esc(r.participant)}</td><td>${r.seconds == null ? 'не виконав' : Math.floor(r.seconds / 60) + ':' + String(r.seconds % 60).padStart(2, '0')}</td><td>${r.subs_count}</td><td>${r.useful ?? ''}</td><td>${esc(r.surprise || '')}</td><td>${esc(r.would_use || '')}</td><td>${esc(r.note || '')}</td></tr>`).join('')
      : '<tr><td colspan="7" class="muted">Поки немає результатів</td></tr>';
  }
  function renderTestClock() {
    if (!$('clock')) return; const ms = test.start ? ((test.doneAt || Date.now()) - test.start) : 0, s = Math.floor(ms / 1000);
    $('clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    $('clockSt').textContent = !test.active ? 'Тест не запущено' : !test.start ? 'Чекає на першу дію' : test.doneAt ? `Готово: 3 підписки за ${Math.floor(s / 60)} хв ${s % 60} с` : `Додано ${test.added} з 3`;
    if (test.active && test.doneAt && !$('rateForm')) {
      $('rate').innerHTML = `<div id="rateForm" style="display:grid;gap:8px"><div class="done">Спитайте учасника:</div>
        <label>Наскільки корисно, 1-5<select id="tU"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label>
        <label>Сума більша, ніж думав?<select id="tS"><option>так</option><option>ні</option><option>не знаю</option></select></label>
        <label>Користувався б замість нотаток або нічого?<select id="tW"><option>так</option><option>можливо</option><option>ні</option></select></label>
        <label>Коментар<input id="tN" placeholder="що було незрозуміло"></label><button class="btn" id="saveR" type="button">Зберегти результат</button></div>`;
      $('saveR').onclick = async () => {
        $('saveR').disabled = true;
        await api('POST', '/api/test-results', { userId: uid, participant: test.name, seconds: Math.round((test.doneAt - test.start) / 1000), count: subs.filter(x => !x.example).length,
          useful: $('tU').value, surprise: $('tS').value, would: $('tW').value, note: $('tN').value.trim() }).catch(() => {});
        test.active = false; render();
      };
    }
  }

  function render() {
    const v = $('view'); v.innerHTML = tab === 'home' ? viewHome() : tab === 'subs' ? viewSubs() : tab === 'groups' ? viewGroups() : viewMe();
    $('status').classList.toggle('light', tab !== 'home');
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    v.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    v.querySelectorAll('[data-add]').forEach(b => b.onclick = openSheet);
    v.querySelectorAll('.item').forEach(el => el.onclick = () => confirmDel(el.dataset.id));
    v.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
      try { navigator.clipboard.writeText(b.dataset.copy).then(() => { b.textContent = 'Скопійовано'; }, () => {}); } catch (e) {}
      toast('Трекер', 'Повідомлення з часткою й посиланням на оплату скопійовано. Вставте його в груповий чат.');
    });
    v.querySelectorAll('[data-gid]').forEach(card => card.querySelectorAll('[data-mem]').forEach(m => m.onclick = async () => {
      const s = subs.find(x => x.id === card.dataset.gid); const p = m.dataset.mem;
      const paid = (s.paid || []).includes(p) ? s.paid.filter(x => x !== p) : (s.paid || []).concat(p);
      if (s.example) { s.paid = paid; return render(); }
      try { Object.assign(s, await api('PUT', `/api/subscriptions/${s.id}/paid`, { paid })); } catch (e) {}
      render();
    }));
    v.querySelectorAll('[data-prem]').forEach(b => b.onclick = () => toast('Premium', 'У POC оплата вимкнена. У застосунку покупка пройде через App Store або Google Play.'));
    if (tab === 'me') {
      $('newP').onclick = async () => {
        clearInterval(timer);
        const name = $('tName').value.trim() || `Учасник ${results.length + 1}`;
        await newUser(name).catch(() => {}); ls.set('started', '1');
        test = { active: true, start: null, doneAt: null, added: 0, name }; subs = []; go('home');
      };
      $('copyRes').onclick = e => {
        const t = 'Учасник\tЧас, с\tПідписок\tКорисність\tСума більша\tКористувався б\tКоментар\n' + results.map(r => [r.participant, r.seconds == null ? 'не виконав' : r.seconds, r.subs_count, r.useful, r.surprise, r.would_use, r.note].join('\t')).join('\n');
        try { navigator.clipboard.writeText(t).then(() => e.target.textContent = 'Скопійовано', () => {}); } catch (_) {}
      };
      renderTestClock(); loadResults();
    }
  }
  function go(t) { tab = t; render(); $('view').scrollTop = 0; }
  function closeSheet() { $('overlay').innerHTML = ''; }
  function confirmDel(id) {
    const s = subs.find(x => x.id === id); if (!s) return;
    $('overlay').innerHTML = `<div class="sheet-bg" id="bg"></div><div class="sheet"><div class="grab"></div><div class="row">${logo(s.name)}<div><b>${esc(s.name)}</b><div class="small muted">${fmt(s.amount)} ${SYM[s.cur]} щомісяця</div></div></div>
      <button class="btn danger" id="delY" type="button">Видалити підписку</button><button class="btn sec2" id="delN" type="button">Скасувати</button></div>`;
    $('bg').onclick = closeSheet; $('delN').onclick = closeSheet;
    $('delY').onclick = async () => {
      if (!s.example) { try { await api('DELETE', `/api/subscriptions/${id}`); } catch (e) { return; } }
      subs = subs.filter(x => x.id !== id); closeSheet(); render();
    };
  }
  function openSheet() {
    touch();
    $('overlay').innerHTML = `<div class="sheet-bg" id="bg"></div><div class="sheet" role="dialog" aria-label="Додати підписку"><div class="grab"></div><h3>Нова підписка</h3>
      <label for="q">Напишіть одним рядком<input id="q" placeholder="Netflix 260 грн 5 числа" autocomplete="off"></label>
      <div class="hint" id="qh">Назва, сума, валюта (грн, $, €) і день списання</div><button class="btn" id="qb" type="button">Додати</button>
      <div class="hint">Популярні</div><div class="pop">${POPULAR.map((p, i) => `<button type="button" data-p="${i}">${logo(p[0])}${esc(p[0].split(' ')[0])}</button>`).join('')}</div>
      <details id="man"><summary class="small">Детальніше: пробний період, спільна підписка</summary><form id="f" style="display:grid;gap:10px;margin-top:10px">
        <div class="grid3"><label for="fN">Назва<input id="fN" required></label><label for="fA">Сума<input id="fA" inputmode="decimal" required></label><label for="fC">Валюта<select id="fC"><option value="UAH">грн</option><option value="USD">$</option><option value="EUR">€</option></select></label></div>
        <div class="grid2"><label for="fD">День списання<input id="fD" type="number" min="1" max="31" value="${new Date().getDate()}"></label><label for="fT">Пробний до<input id="fT" type="date"></label></div>
        <label class="check" for="fS"><input id="fS" type="checkbox"> Ділю з друзями</label>
        <div class="grid2" id="sf" hidden><label for="fP">Скільки людей<input id="fP" type="number" min="2" max="10" value="4"></label><label for="fL">Посилання на оплату<input id="fL" placeholder="send.monobank.ua/jar/..."></label></div>
        <button class="btn" id="fB" type="submit">Зберегти</button></form></details></div>`;
    $('bg').onclick = closeSheet;
    const q = $('q'); setTimeout(() => q.focus(), 50);
    $('qb').onclick = () => { const r = parse(q.value); if (!r) { $('qh').textContent = 'Не вдалося розпізнати. Спробуйте: «Spotify 4.99$ 12»'; $('qh').classList.add('err'); return; } add(r, $('qb')); };
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('qb').click(); } };
    document.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const p = POPULAR[+b.dataset.p]; $('man').open = true; $('fN').value = p[0]; $('fA').value = p[1]; $('fC').value = p[2]; $('fA').focus(); });
    $('fS').onchange = () => { $('sf').hidden = !$('fS').checked; };
    $('f').onsubmit = e => {
      e.preventDefault(); const a = parseFloat(String($('fA').value).replace(',', '.')); if (!$('fN').value.trim() || !(a > 0)) return;
      const n = $('fS').checked ? Math.max(2, parseInt($('fP').value, 10) || 2) : 0;
      const people = n ? Array.from({ length: n }, (_, i) => i ? `Друг ${i}` : 'Я') : undefined;
      add({ name: $('fN').value.trim(), amount: a, cur: $('fC').value, day: Math.min(31, Math.max(1, parseInt($('fD').value, 10) || 1)),
        trial: $('fT').value || null, shared: !!n, people, paid: n ? ['Я'] : undefined, pay: $('fL').value.trim() }, $('fB'));
    };
  }

  document.querySelectorAll('.tab').forEach(b => b.onclick = () => go(b.dataset.tab));
  $('fab').onclick = openSheet;
  const t = new Date(); $('sbTime').textContent = t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0');
  load();
})();
