// Subscription Tracker frontend. Data lives on the server (REST API) or, on static hosting, in the browser.
// Service catalog and regional prices: catalog.js
(function () {
  const C = window.CATALOG;
  const RATE = { USD: 1, EUR: 1.17, UAH: 1 / 42 };   // approximate, USD per unit
  const SYM = { USD: '$', EUR: '€', UAH: '₴' };
  const CUR_NAME = { USD: 'US dollar', EUR: 'Euro', UAH: 'Hryvnia' };
  const CAT_NAME = Object.fromEntries(C.categories.map(c => [c.id, c.name])); CAT_NAME.other = 'Other';
  // Brand tiles by name: [pattern, fallback letters, color, category, Simple Icons slug (icons.js)]
  const BRANDS = [
    [/youtube music/i, '♪', '#FF0000', 'music', 'youtubemusic'], [/youtube/i, '▶', '#FF0000', 'streaming', 'youtube'], [/netflix/i, 'N', '#E50914', 'streaming', 'netflix'],
    [/disney/i, 'D+', '#113CCF', 'streaming'], [/\bhbo\b|^max\b/i, 'M', '#002BE7', 'streaming', 'max'], [/prime video|amazon prime/i, 'P', '#00A8E1', 'streaming'],
    [/megogo/i, 'M', '#6B2BD9', 'streaming'], [/sweet\.?tv/i, 'S', '#00A86B', 'streaming'], [/apple tv/i, 'tv', '#1C1C1E', 'streaming', 'appletv'],
    [/spotify/i, 'S', '#1DB954', 'music', 'spotify'], [/apple music/i, '♪', '#FA2D48', 'music', 'applemusic'], [/deezer/i, 'D', '#A238FF', 'music', 'deezer'], [/tidal/i, 'T', '#1C1C1E', 'music', 'tidal'],
    [/chatgpt|openai/i, 'AI', '#10A37F', 'ai'], [/claude|anthropic/i, 'C', '#D97757', 'ai', 'claude'], [/gemini/i, 'G', '#4E7CF6', 'ai', 'googlegemini'],
    [/perplexity/i, 'P', '#1F8A99', 'ai', 'perplexity'], [/midjourney/i, 'M', '#1C1C1E', 'ai'], [/copilot/i, 'C', '#1C1C1E', 'ai', 'githubcopilot'],
    [/telegram/i, '✈', '#229ED9', 'communities', 'telegram'], [/discord/i, 'D', '#5865F2', 'communities', 'discord'], [/patreon/i, 'P', '#1C1C1E', 'communities', 'patreon'],
    [/icloud/i, '☁', '#3693F3', 'cloud', 'icloud'], [/google one/i, 'G', '#4285F4', 'cloud'], [/microsoft 365|office 365/i, 'M', '#D83B01', 'cloud'],
    [/dropbox/i, 'D', '#0061FF', 'cloud', 'dropbox'], [/notion/i, 'N', '#1C1C1E', 'cloud', 'notion'], [/xbox|game pass/i, 'X', '#107C10', 'gaming'],
    [/playstation|ps plus/i, 'P', '#0070D1', 'gaming', 'playstation'], [/nintendo/i, 'N', '#E60012', 'gaming'], [/apple arcade/i, 'A', '#FF3B30', 'gaming', 'applearcade'],
    [/ea play/i, 'EA', '#FF4747', 'gaming', 'ea'], [/duolingo/i, 'D', '#58CC02', 'learning', 'duolingo'], [/headspace/i, 'H', '#F47D31', 'learning', 'headspace'],
    [/strava/i, 'S', '#FC4C02', 'learning', 'strava'], [/\bcalm\b/i, 'C', '#3A7BD5', 'learning'], [/coursera/i, 'C', '#0056D2', 'learning', 'coursera']
  ];
  // Category colors: muted, harmonious with the green accent
  const CAT_COLOR = { ai: '#3F6FB5', streaming: '#C2453A', music: '#2E8B57', communities: '#2A8CB0', cloud: '#7A8CA3', gaming: '#7A5BA6', learning: '#C9892B', other: '#9A958B' };
  const catColor = id => CAT_COLOR[id] || ['#A0623C', '#5E8C6A', '#8A6E9E', '#B07A2A', '#4F7F8C'][[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % 5];
  const ORDER = ['home', 'subs', 'groups', 'me'];
  const ICON = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-6 6.5-6s5.9 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.4c1.9.8 3.1 2.8 3.5 5.6"/></svg>',
    chev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>'
  };

  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  // Region: saved choice, otherwise guessed from the time zone
  const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })();
  let region = C.regions[ls.get('region')] ? ls.get('region') : /Kyiv|Kiev|Uzhgorod|Zaporozh|Simferopol/.test(tz) ? 'ua' : /^Europe\//.test(tz) ? 'eu' : 'us';
  // Display currency for totals: user's choice, otherwise the region's currency
  let BASE = SYM[ls.get('cur')] ? ls.get('cur') : C.regions[region].cur;
  const regionCur = () => C.regions[region].cur;
  const curSeg = cls => `<span class="seg ${cls || ''}" role="group" aria-label="Currency">${['UAH', 'USD', 'EUR'].map(c => `<button type="button" data-cur="${c}" class="${BASE === c ? 'on' : ''}">${SYM[c]}</button>`).join('')}</span>`;
  // Reminder settings (per device): on/off, days before, trial alerts; muted = subscription ids without reminders
  let notify = (() => { try { return Object.assign({ on: true, days: 3, trials: true }, JSON.parse(ls.get('notify') || '{}')); } catch (e) { return { on: true, days: 3, trials: true }; } })();
  let muted = new Set((() => { try { return JSON.parse(ls.get('muted') || '[]'); } catch (e) { return []; } })());
  const saveNotify = () => ls.set('notify', JSON.stringify(notify));
  const saveMuted = () => ls.set('muted', JSON.stringify([...muted]));
  const dayWord = n => n === 1 ? '1 day' : `${n} days`;
  const remindTxt = id => !notify.on ? 'Reminders are off.' : muted.has(id) ? 'Reminders are off for it.' : `We'll remind you ${dayWord(notify.days)} before.`;
  let myCats = (() => { try { return JSON.parse(ls.get('cats') || '[]'); } catch (e) { return []; } })();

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
        trial: body.trial || null, shared: !!people, people, paid: people ? (body.paid || [people[0]]) : undefined, pay: body.pay || '',
        period: body.period || 1, unit: body.unit || 'month', category: body.category || null, approx: !!body.approx, start: body.anchor || new Date().toISOString() };
      all[uid] = mineList().concat(s); db.write('subs', all); return s;
    }
    const a = url.match(/^\/api\/subscriptions\/([^/]+)\/anchor$/);
    if (a && method === 'PUT') { const s = mineList().find(x => x.id === a[1]); if (!s) throw new Error('Not found'); s.start = body.date; s.approx = false; s.trial = null; db.write('subs', all); return s; }
    let m = url.match(/^\/api\/subscriptions\/([^/]+)\/paid$/);
    if (m && method === 'PUT') { const s = mineList().find(x => x.id === m[1]); if (!s) throw new Error('Not found'); s.paid = (body.paid || []).filter(p => s.people.includes(p)); db.write('subs', all); return s; }
    m = url.match(/^\/api\/subscriptions\/([^/]+)$/);
    if (m && method === 'PUT') {
      const list = mineList(), i = list.findIndex(x => x.id === m[1]); if (i < 0) throw new Error('Not found');
      if (!String(body.name || '').trim() || !(Number(body.amount) > 0)) throw new Error('Check the name and price');
      const people = Array.isArray(body.people) && body.people.length >= 2 ? body.people : undefined, old = list[i];
      list[i] = { id: old.id, name: String(body.name).trim().slice(0, 80), amount: Number(body.amount), cur: body.currency || 'USD', day: body.day,
        trial: body.trial || null, shared: !!people, people, paid: people ? (body.paid || [people[0]]).filter(p => people.includes(p)) : undefined, pay: body.pay || '',
        period: body.period || 1, unit: body.unit || 'month', category: body.category || null, approx: !!body.approx, start: body.anchor || old.start };
      all[uid] = list; db.write('subs', all); return list[i];
    }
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
    render(' in'); pushDue();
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
  // USD amount shown in the region's currency (hryvnia without cents)
  const bm = (usdAmount, fixed) => BASE === 'UAH' ? money(Math.round(usdAmount / RATE.UAH), 'UAH') : money(usdAmount / RATE[BASE], BASE, fixed);
  const per = (n, u) => u === 'week' ? (n === 1 ? 'week' : `${n} weeks`) : n === 1 ? 'month' : n === 12 ? 'year' : `${n} months`;
  const perShort = (n, u) => u === 'week' ? (n === 1 ? 'wk' : `${n} wk`) : n === 1 ? 'mo' : n === 12 ? 'yr' : `${n} mo`;
  const every = (n, u) => u === 'week' ? (n === 1 ? 'weekly' : `every ${n} weeks`) : n === 1 ? 'monthly' : n === 12 ? 'yearly' : `every ${n} months`;
  const isMonthly = s => (s.period || 1) === 1 && s.unit !== 'week';
  const monthly = (amount, cur, n, u) => amount * RATE[cur] * (u === 'week' ? 52 / 12 : 1) / (n || 1);
  const usd = s => monthly(s.amount, s.cur, s.period, s.unit);      // monthly cost in USD
  const cnt = s => Array.isArray(s.people) ? s.people.length : 1;
  const mine = s => s.shared ? usd(s) / Math.max(2, cnt(s)) : usd(s);
  const brandOf = n => BRANDS.find(b => b[0].test(n));
  const PALETTE = ['#3557E6', '#0F9D6B', '#C2410C', '#7C3AED', '#0E7490', '#BE185D'];
  const brand = n => { const b = brandOf(n); if (b) return [b[1], b[2]]; const h = [...n].reduce((a, c) => a + c.charCodeAt(0), 0); return [(n.trim()[0] || '?').toUpperCase(), PALETTE[h % PALETTE.length]]; };
  const catId = s => s.category || (brandOf(s.name) || [])[3] || 'other';
  const catName = s => { const c = catId(s); return CAT_NAME[c] || c; };
  const logo = n => {
    const [t, c] = brand(n), b = brandOf(n), ic = b && b[4] && window.ICONS && window.ICONS[b[4]];
    return `<div class="logo" style="background:${c}">${ic ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ic[1]}"/></svg>` : esc(t)}</div>`;
  };
  const plural = (n, one, many) => n === 1 ? one : many;
  const midnight = d => { d = new Date(d); d.setHours(0, 0, 0, 0); return d; };
  const addMonths = (a, m) => { const y = a.getFullYear(), mo = a.getMonth() + m; return new Date(y, mo, Math.min(a.getDate(), new Date(y, mo + 1, 0).getDate())); };
  const parseDay = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : midnight(v || new Date()); };
  const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const daysAgo = n => { const d = midnight(new Date()); d.setDate(d.getDate() - n); return isoDay(d); };
  // Most recent date with this day of month, not in the future ("paid on the 5th")
  const lastDay = D => { const t = midnight(new Date()); const mk = mo => new Date(t.getFullYear(), mo, Math.min(D, new Date(t.getFullYear(), mo + 1, 0).getDate())); let d = mk(t.getMonth()); if (d > t) d = mk(t.getMonth() - 1); return isoDay(d); };
  // Next payment: after a free trial the first charge is on the trial end date; otherwise last payment + whole periods.
  function next(s) {
    const today = midnight(new Date()), n = s.period || 1;
    let a, k; if (s.trial) { a = parseDay(s.trial); k = 0; } else { a = parseDay(s.start); k = 1; }
    let d; do { d = s.unit === 'week' ? new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7 * n * k) : addMonths(a, n * k); k++; } while (d < today);
    return { date: d, days: Math.round((d - today) / 864e5) };
  }
  function daysTo(s) { if (!s) return null; return Math.round((parseDay(String(s).slice(0, 10)) - midnight(new Date())) / 864e5); }
  const when = d => d === 0 ? 'today' : d === 1 ? 'tomorrow' : d <= 31 ? `in ${d} days` : `in ${Math.round(d / 30.4)} months`;
  const dstr = d => d.toLocaleDateString('en-US', d - new Date() < 300 * 864e5 ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
  const ds = s => (s.approx ? '~' : '') + dstr(next(s).date);
  const empty = (icon, title, text, btn) => `<div class="empty"><div class="icon">${icon}</div><b>${title}</b><div class="small">${text}</div>${btn ? `<button class="btn sm" data-add type="button" style="margin-top:6px">${btn}</button>` : ''}</div>`;

  // ---------- catalog ----------
  function planPrice(svc, p) {
    const v = p[region];
    if (v === false) return null;
    if (Array.isArray(v)) return { amount: v[0], cur: v[1] };
    if (typeof v === 'number') return { amount: v, cur: region === 'eu' ? 'EUR' : 'USD' };
    if (v === null) return { amount: null, cur: BASE };
    if (typeof p.us !== 'number') return null;
    if (region === 'ua') return { amount: svc.vat ? Math.round(p.us * 120) / 100 : p.us, cur: 'USD' };
    return { amount: p.us, cur: region === 'eu' ? 'EUR' : 'USD' };
  }
  const plansFor = svc => (svc.plans || []).map(p => ({ p, price: planPrice(svc, p) })).filter(x => x.price);
  const servicesFor = cat => cat.services.filter(s => s.custom || plansFor(s).length);
  const planName = (svc, p) => p.base ? svc.name : `${svc.name} ${p.n}`;
  const planLabel = p => p.n + (p.per === 12 ? ' yearly' : '');
  const isDef = p => p.def === true || p.def === region;
  const defPlan = ps => ps.find(x => x.p.def === region) || ps.find(x => isDef(x.p)) || ps.find(x => x.p.base) || ps[0];
  const priceText = (x) => x.price.amount == null ? 'enter your price' : `${money(x.price.amount, x.price.cur)} / ${per(x.p.per || 1)}`;
  // Find a catalog service and plan in free text ("claude max", "youtube premium student")
  function lookup(text) {
    const low = text.toLowerCase(); let best = null;
    C.categories.forEach(cat => cat.services.forEach(svc => {
      if (svc.custom || !low.includes(svc.name.toLowerCase())) return;
      const ps = plansFor(svc); if (!ps.length) return;
      const rest = low.replace(svc.name.toLowerCase(), ' '), yearly = /year|annual/.test(rest);
      const named = ps.filter(x => !x.p.base && rest.includes(x.p.n.toLowerCase().split(' ')[0]));
      const hit = named.find(x => !!x.p.per === yearly) || named[0] || (yearly ? ps.find(x => x.p.per === 12 && (isDef(x.p) || x.p.base)) || ps.find(x => x.p.per === 12) : null) || defPlan(ps);
      if (!best || svc.name.length > best.svc.name.length) best = { svc, cat, ...hit };
    }));
    return best;
  }

  // ---------- one-line parser ----------
  // "shevtov telegram channel 15 euro each 3 month" -> { name: 'Shevtov Telegram Channel', amount: 15, cur: 'EUR', period: 3 }
  // "claude pro" (no price) -> typical regional price from the catalog
  const TOKENS = { chatgpt: 'ChatGPT', youtube: 'YouTube', icloud: 'iCloud', 'icloud+': 'iCloud+', ai: 'AI', tv: 'TV', hbo: 'HBO', vpn: 'VPN', ea: 'EA', ps: 'PS', tiktok: 'TikTok', linkedin: 'LinkedIn', github: 'GitHub', playstation: 'PlayStation', '365': '365' };
  const SMALL = ['of', 'and', 'the', 'for', 'in', 'on', 'to', 'a'];
  function prettyName(n) {
    n = String(n || '').replace(/\s+/g, ' ').trim(); if (!n) return '';
    if (/[A-Z]/.test(n)) return n[0].toUpperCase() + n.slice(1);
    const hit = lookup(n); if (hit && hit.svc.name.toLowerCase() === n) return hit.svc.name;
    return n.split(' ').map((w, i) => TOKENS[w] || (/^\d+(gb|tb)$/.test(w) ? w.toUpperCase() : null) || (i && SMALL.includes(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
  }
  function parse(t) {
    let s = ' ' + t.trim().toLowerCase() + ' ';
    if (!s.trim()) return null;
    let period = 1, unit = 'month', setPeriod = true, m;
    const cut = re => { const r = s.match(re); if (r) s = s.replace(r[0], ' '); return r; };
    if ((m = cut(/\b(?:each|every|per)\s+(\d)\s*(?:weeks?|wks?)\b/))) { period = +m[1]; unit = 'week'; }
    else if (cut(/\b(?:weekly|(?:per|a|each|every)\s+week)\b|\/\s*(?:wk|week)\b/)) unit = 'week';
    else if ((m = cut(/\b(?:each|every|per)\s+(\d{1,2})\s*(?:months?|mos?|mths?)\b/))) period = +m[1];
    else if ((m = cut(/\b(?:each|every|per)\s+(\d)\s*(?:years?|yrs?)\b/))) period = 12;
    else if (/\b(?:yearly|annual(?:ly)?|(?:per|a|each|every)\s+year)\b|\/\s*(?:yr|year)\b/.test(s)) period = 12;
    else if (cut(/\b(?:quarterly|(?:per|a|each|every)\s+quarter)\b/)) period = 3;
    else if (!cut(/\b(?:monthly|(?:per|a|each|every)\s+month)\b|\/\s*(?:mo|month)\b/)) setPeriod = false;
    period = Math.min(12, Math.max(1, period));
    let cur = null;
    if (/₴|\buah\b|\bhrn\b|грн|hryvn/.test(s)) cur = 'UAH'; else if (/€|\beuros?\b|\beur\b/.test(s)) cur = 'EUR'; else if (/\$|\busd\b|\bdollars?\b|\bbucks\b/.test(s)) cur = 'USD';
    s = s.replace(/₴|€|\$|\b(?:uah|hrn|hryvnias?|euros?|eur|usd|dollars?|bucks)\b|грн\.?/g, ' ');
    const dm = cut(/\b(?:paid\s+)?on the (\d{1,2})(?:st|nd|rd|th)?\b/) || cut(/\b(?:paid\s+)?on (\d{1,2})(?:st|nd|rd|th)\b/);
    const anchor = dm ? lastDay(Math.min(31, Math.max(1, +dm[1]))) : null;
    // Digits inside a known service name ("Microsoft 365") are not a price
    const known = lookup(s), svcLow = known && /\d/.test(known.svc.name) ? known.svc.name.toLowerCase() : null;
    const masked = svcLow ? s.replace(svcLow, m => m.replace(/\d/g, 'x')) : s;
    const nums = [...masked.matchAll(/(\d+(?:[.,]\d{1,2})?)(?![\d.,]*[a-z+])/g)];
    if (!nums.length) {
      // No price: take the typical price from the catalog
      const hit = lookup(s.replace(/\b(?:yearly|annual(?:ly)?|(?:per|a|each|every)\s+year)\b|\/\s*(?:yr|year)\b/, ' year '));
      if (!hit) return null;
      if (hit.price.amount == null) return { needPrice: true, name: planName(hit.svc, hit.p) };
      return { name: planName(hit.svc, hit.p), amount: hit.price.amount, cur: hit.price.cur, period: hit.p.per || 1, unit: 'month', anchor, approx: !anchor, category: hit.cat.id, typical: true };
    }
    // Prefer a price with cents ("Microsoft 365 9.99"), otherwise the last number ("Microsoft 365 99")
    const pick = nums.find(x => /[.,]/.test(x[1])) || nums[nums.length - 1];
    const amount = parseFloat(pick[1].replace(',', '.'));
    let name = (s.slice(0, pick.index) + ' ' + s.slice(pick.index + pick[1].length)).replace(/\s\d{1,2}\s*$/, ' ');
    name = name.replace(/\b(?:yearly|annual(?:ly)?|(?:per|a|each|every)\s+year)\b|\/\s*(?:yr|year)\b/, ' ').replace(/[-:,]+/g, ' ').replace(/(\s(?:each|every|per|for|at|on|the|a|is))+\s*$/, ' ').trim();
    if (!name || !(amount > 0)) return null;
    // Currency not given: the region's currency; in Ukraine small amounts are usually dollars
    if (!cur) cur = regionCur() === 'UAH' && amount < 50 ? 'USD' : regionCur();
    const hit = lookup(name);
    if (hit && !setPeriod) period = hit.p.per || 1;
    return { name: prettyName(name), amount, cur, period, unit, anchor, approx: !anchor, category: hit ? hit.cat.id : null };
  }

  function touch() { if (test.active && !test.start) { test.start = Date.now(); timer = setInterval(() => { if (tab === 'me') renderTestClock(); }, 500); } }
  const payload = s => ({ name: s.name, amount: s.amount, currency: s.cur, day: parseDay(s.trial || s.anchor).getDate(), period: s.period || 1,
    unit: s.unit || 'month', anchor: s.anchor || null, approx: !!s.approx && !s.trial, trial: s.trial || null,
    category: s.category || (brandOf(s.name) || [])[3] || null, people: s.people, paid: s.paid, pay: s.pay });
  async function save(old, s, btn) {
    btn.disabled = true;
    try {
      const upd = await api('PUT', `/api/subscriptions/${old.id}`, payload(s));
      subs = subs.map(x => x.id === old.id ? upd : x);
      closeSheet(); toast(upd.name, `Saved. ${upd.trial && daysTo(upd.trial) >= 0 ? `Free trial until ${dstr(parseDay(upd.trial))}` : `Next payment ${upd.approx ? 'around ' : ''}${dstr(next(upd).date)}`}.`); render();
    } catch (e) { btn.disabled = false; toast(old.name, e.message); }
  }
  async function add(s, btn) {
    touch();
    if (btn) btn.disabled = true;
    try {
      const saved = await api('POST', '/api/subscriptions', payload(s));
      subs.push(saved);
      if (test.active) { test.added++; if (test.added >= 3 && !test.doneAt) { test.doneAt = Date.now(); clearInterval(timer); } }
      closeSheet(); const nc = next(saved);
      toast(saved.name, saved.trial ? `Free trial until ${dstr(parseDay(saved.trial))}. ${notify.on && notify.trials ? `We'll remind you ${dayWord(notify.days)} before it ends.` : 'Trial alerts are off.'}`
        : saved.approx ? `Added. Next payment around ${dstr(nc.date)}. When it's charged, tap the subscription and choose “Charged today”.`
        : `Added. Next payment ${dstr(nc.date)}. ${remindTxt(saved.id)}`);
      render();
    } catch (e) {
      const h = $('qh'); if (h) { h.textContent = e.message; h.classList.add('err'); }
      if (btn) btn.disabled = false;
    }
  }
  function toast(name, text) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
    el.innerHTML = `${logo(name)}<div><b>${esc(name)}</b><div>${esc(text)}</div></div>`;
    $('screen').appendChild(el);
    setTimeout(() => { el.classList.add('hide'); setTimeout(() => el.remove(), 320); }, 3400);
  }

  // ---------- views ----------
  const sorted = () => subs.slice().sort((a, b) => next(a).days - next(b).days);
  function rowHTML(s) {
    const nc = next(s), td = daysTo(s.trial), p = s.period || 1;
    let meta = td !== null && td >= 0 ? `<span class="${td <= 3 ? 'soon' : ''}">Free trial · ends ${when(td)}</span>` : `<span class="${nc.days <= 3 ? 'soon' : ''}">${ds(s)} · ${s.approx ? when(nc.days).replace(/^in /, 'in about ') : when(nc.days)}</span>`;
    if (s.shared) meta += ` · split ${cnt(s)} ways`;
    if (muted.has(s.id) && notify.on) meta += ' · no reminders';
    const sub = s.shared ? `you ${bm(mine(s))}/mo` : (!isMonthly(s) || s.cur !== BASE) ? `≈ ${bm(usd(s))}/mo` : catName(s);
    return `<button class="row" data-id="${s.id}" type="button">${logo(s.name)}<div class="mid"><div class="nm">${esc(s.name)}</div><div class="meta">${meta}</div></div><div class="rt"><b>${money(s.amount, s.cur)}${!isMonthly(s) ? `<small> / ${perShort(p, s.unit)}</small>` : ''}</b><span>${sub}</span></div></button>`;
  }
  // Reminders due now, respecting the settings and per-subscription mutes: [icon, title, text, subscription id]
  function reminders() {
    if (!notify.on) return [];
    const out = [];
    sorted().forEach(s => {
      if (muted.has(s.id)) return;
      const td = daysTo(s.trial);
      if (td !== null && td >= 0) { if (notify.trials && td <= notify.days) out.push([ICON.clock, `${s.name} trial ends ${when(td)}`, `Then ${money(s.amount, s.cur)} per ${per(s.period || 1, s.unit)}. Cancel if you don't need it.`, s.id]); return; }
      const d = next(s).days; if (d <= notify.days) out.push([ICON.bell, `${s.name} renews ${when(d)}`, `${money(s.amount, s.cur)}${s.shared ? ` · your share ${bm(mine(s))}` : ''}`, s.id]);
    });
    return out;
  }
  // System notifications on this device (shown when the app is opened; real background push needs a server)
  function pushDue() {
    try {
      if (!notify.on || !('Notification' in window) || Notification.permission !== 'granted') return;
      const key = 'sent_' + daysAgo(0), sent = JSON.parse(ls.get(key) || '[]');
      reminders().filter(r => !sent.includes(r[1])).slice(0, 3).forEach(r => { new Notification(r[1], { body: r[2], tag: r[1] }); sent.push(r[1]); });
      ls.set(key, JSON.stringify(sent));
    } catch (e) {}
  }
  function viewHome() {
    const total = subs.reduce((a, s) => a + mine(s), 0); const up = sorted().slice(0, 5);
    const notes = reminders();
    const groups = {}; subs.forEach(s => { (groups[catId(s)] = groups[catId(s)] || []).push(s); });
    const cats = Object.entries(groups).map(([id, list]) => [id, list.sort((a, b) => mine(b) - mine(a)), list.reduce((a, s) => a + mine(s), 0)]).sort((a, b) => b[2] - a[2]);
    const maxc = Math.max(1e-9, ...cats.map(c => c[2]));
    const n = subs.length, today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    return `<div class="pagehead"><div><div class="eyebrow">${today}</div><h1 class="large">Overview</h1></div><button class="bell" id="bellBtn" type="button" aria-label="Notifications${notes.length ? `, ${notes.length} new` : ''}">${ICON.bell}${notes.length ? `<i>${notes.length}</i>` : ''}</button></div>
      <section class="summary"><div><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><div class="eyebrow">You pay every month</div>${curSeg('sm')}</div>
        <div class="total"><b>${bm(total, true)}</b><span>/ month</span></div></div>
        ${n ? `<div class="stack" aria-hidden="true">${cats.map(([id, , v]) => `<i style="flex:${v.toFixed(4)};background:${catColor(id)}"></i>`).join('')}</div>` : ''}
        <div class="kpis"><div class="kpi"><b>${BASE === 'UAH' ? bm(total * 12) : money(Math.round(total * 12 / RATE[BASE]), BASE)}</b><span>per year</span></div><div class="kpi"><b>${n}</b><span>${plural(n, 'subscription', 'subscriptions')}</span></div><div class="kpi"><b>${subs.filter(s => s.shared).length}</b><span>shared</span></div></div></section>
      ${!n ? empty(ICON.plus, 'Start with your first subscription', 'Just type “Claude Pro” or “Netflix”, the typical price for your region is filled in. Or pick a service from the list.', 'Add subscription') : `<div class="home-grid"><div style="display:grid;gap:22px">
        ${notes.length ? `<div><div class="section-title"><h3>Reminders</h3></div><div class="list">${notes.slice(0, 3).map(a => `<div class="notice"><div class="dot">${a[0]}</div><div><b>${esc(a[1])}</b><span>${esc(a[2])}</span></div></div>`).join('')}</div></div>` : ''}
        <div><div class="section-title"><h3>Upcoming payments</h3><button class="link" data-go="subs" type="button">See all</button></div>
        <div class="list">${up.map(rowHTML).join('')}</div></div></div>
        <div><div class="section-title"><h3>By category</h3><span class="hint">tap to see what's inside</span></div><div class="list">${cats.map(([id, list, v]) => `<div class="catrow" data-catrow="${esc(id)}">
          <button class="cathead" type="button" aria-expanded="false"><span class="cdot" style="background:${catColor(id)}"></span><span class="cname">${esc(CAT_NAME[id] || id)}<span class="ccount">${list.length}</span></span><span class="v">${bm(v)}</span><span class="chev">${ICON.chev}</span><span class="track"><i style="width:${v / maxc * 100}%;background:${catColor(id)}"></i></span></button>
          <div class="catdetail"><div>${list.map(s => `<button class="mini" type="button" data-id="${s.id}">${logo(s.name)}<span class="nm">${esc(s.name)}</span><span class="v">${bm(mine(s))}/mo</span></button>`).join('')}</div></div></div>`).join('')}</div></div>
      </div>`}`;
  }
  function viewSubs() {
    const total = subs.reduce((a, s) => a + mine(s), 0);
    return `<div style="display:flex;justify-content:space-between;align-items:flex-end"><div><div class="eyebrow">${subs.length} active · ${bm(total, true)} / month</div><h1 class="large">Subscriptions</h1></div><button class="link" data-add type="button" style="margin-bottom:4px">Add</button></div>
      ${subs.length ? `<div><div class="list">${sorted().map(rowHTML).join('')}</div><p class="hint" style="margin:10px 4px 0">Tap a subscription to fix its date or remove it. ~ means the date is approximate.</p></div>` :
        empty(ICON.plus, 'No subscriptions yet', 'Add the first one in a single line, for example “Spotify 11.99”.', 'Add subscription')}`;
  }
  function groupHTML(s) {
    const ppl = s.people, paid = s.paid || []; const part = s.amount / ppl.length; const nc = next(s);
    const msg = `${s.name} renews ${s.approx ? 'around' : 'on'} ${dstr(nc.date)}:${money(s.amount, s.cur)}.\nYour share: ${money(part, s.cur)}.\nPay here: ${s.pay || 'add a payment link'}`;
    return `<div class="group" data-gid="${s.id}"><div class="ghead">${logo(s.name)}<div class="mid"><div class="nm" style="font-weight:600">${esc(s.name)}</div><div class="small muted">${money(s.amount, s.cur)} ${every(s.period || 1, s.unit)} · next ${ds(s)} · ${money(part, s.cur)} each</div></div></div>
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
      <div class="prem"><div class="small" style="opacity:.85">Premium forever</div><div class="price">${region === 'ua' ? '₴199' : '$9.99'} <span class="small" style="opacity:.85;font-weight:500;letter-spacing:0">one-time</span></div>
        <div class="small" style="opacity:.9">No ads, unlimited shared plans, AI screenshot import, PDF report. Not another subscription.</div><button class="btn" type="button" data-prem>Get Premium</button></div>
      <div class="list"><button class="setting tap" id="regionBtn" type="button">Region and prices<span>${C.regions[region].name} ${ICON.chev}</span></button><div class="setting">Show totals in${curSeg()}</div></div>
      <div><div class="section-title"><h3>Reminders</h3></div><div class="list">
        <label class="setting" for="nOn">Reminders<input type="checkbox" class="switch" id="nOn" ${notify.on ? 'checked' : ''}></label>
        <div class="setting ${notify.on ? '' : 'off'}">Remind me<span class="seg">${[1, 3, 7].map(d => `<button type="button" data-nd="${d}" class="${notify.days === d ? 'on' : ''}">${dayWord(d)}</button>`).join('')}</span></div>
        <label class="setting ${notify.on ? '' : 'off'}" for="nTr">Free trial ending<input type="checkbox" class="switch" id="nTr" ${notify.trials ? 'checked' : ''}></label>
        <button class="setting tap ${notify.on ? '' : 'off'}" id="nPush" type="button">Notifications on this device<span>${!('Notification' in window) ? 'Not supported' : Notification.permission === 'granted' ? 'Allowed' : Notification.permission === 'denied' ? 'Blocked in browser' : 'Turn on'} ${ICON.chev}</span></button>
        <button class="setting tap ${notify.on ? '' : 'off'}" id="nTest" type="button">Send a test reminder<span>${ICON.chev}</span></button>
        <div class="setting">Telegram bot<span>Coming soon</span></div></div>
        <div class="hint" style="margin:8px 4px 0">${muted.size ? `Reminders are off for ${muted.size} ${plural(muted.size, 'subscription', 'subscriptions')}. ` : ''}To turn them off for one subscription, tap it in the list.</div></div>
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
        await api('POST', '/api/test-results', { userId: uid, participant: test.name, seconds: Math.round((test.doneAt - test.start) / 1000), count: subs.length,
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
    if ($('bellBtn')) $('bellBtn').onclick = openInbox;
    v.querySelectorAll('[data-add]').forEach(b => b.onclick = () => openSheet());
    v.querySelectorAll('.row[data-id], .mini[data-id]').forEach(el => el.onclick = () => manage(el.dataset.id));
    v.querySelectorAll('.cathead').forEach(h => h.onclick = () => { const r = h.parentElement, open = !r.classList.contains('open'); r.classList.toggle('open', open); h.setAttribute('aria-expanded', open); });
    v.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => {
      try { navigator.clipboard.writeText(b.dataset.copy).then(() => { b.textContent = 'Copied'; }, () => {}); } catch (e) {}
      toast('Groups', 'Message with the share and payment link copied. Paste it into your group chat.');
    });
    v.querySelectorAll('[data-gid]').forEach(card => card.querySelectorAll('[data-mem]').forEach(m => m.onclick = async () => {
      const s = subs.find(x => x.id === card.dataset.gid); const p = m.dataset.mem;
      const paid = (s.paid || []).includes(p) ? s.paid.filter(x => x !== p) : (s.paid || []).concat(p);
      s.paid = paid; paintGroup(card, s);
      try { Object.assign(s, await api('PUT', `/api/subscriptions/${s.id}/paid`, { paid })); } catch (e) {}
      paintGroup(card, s);
    }));
    v.querySelectorAll('[data-cur]').forEach(b => b.onclick = () => { BASE = b.dataset.cur; ls.set('cur', BASE); render(); });
    v.querySelectorAll('[data-prem]').forEach(b => b.onclick = () => toast('Premium', 'Payments are off in this POC. In the app, the purchase goes through the App Store or Google Play.'));
    if (tab === 'me') {
      $('regionBtn').onclick = openRegion;
      $('nOn').onchange = e => { notify.on = e.target.checked; saveNotify(); render(); };
      $('nTr').onchange = e => { notify.trials = e.target.checked; saveNotify(); };
      v.querySelectorAll('[data-nd]').forEach(b => b.onclick = () => { notify.days = +b.dataset.nd; saveNotify(); v.querySelectorAll('[data-nd]').forEach(x => x.classList.toggle('on', x === b)); });
      // Demo: a real system notification for the nearest payment, 3 s later (time to switch to another window)
      $('nTest').onclick = async () => {
        if (!('Notification' in window)) return toast('Reminders', 'This browser does not support notifications.');
        if (Notification.permission === 'default') { try { await Notification.requestPermission(); } catch (e) {} }
        if (Notification.permission !== 'granted') return toast('Reminders', 'Allow notifications for this site first (browser site settings).');
        const s = sorted().find(x => !muted.has(x.id));
        const td = s && daysTo(s.trial), trial = s && td !== null && td >= 0;
        const title = !s ? 'Netflix renews tomorrow' : trial ? `${s.name} trial ends ${when(td)}` : `${s.name} renews ${when(next(s).days)}`;
        const body = !s ? '$17.99. This is a test reminder.' : `${money(s.amount, s.cur)} on ${dstr(trial ? parseDay(s.trial) : next(s).date)}. Cancel it if you don't need it.`;
        toast('Reminders', 'A test reminder will appear in 3 seconds.');
        setTimeout(() => { try { new Notification(title, { body, tag: 'test-' + Date.now() }); } catch (e) { toast('Reminders', 'On phones, notifications work only from the installed app.'); } }, 3000);
      };
      $('nPush').onclick = async () => {
        if (!('Notification' in window)) return toast('Reminders', 'This browser does not support notifications.');
        if (Notification.permission === 'denied') return toast('Reminders', 'Notifications are blocked. Allow them in the browser site settings.');
        try { await Notification.requestPermission(); } catch (e) {}
        if (Notification.permission === 'granted') { toast('Reminders', 'Notifications are on for this device. They show up when a payment or trial end is near.'); pushDue(); }
        render();
      };
      $('newP').onclick = async () => {
        clearInterval(timer);
        const name = $('tName').value.trim() || `Participant ${results.length + 1}`;
        await newUser(name).catch(() => {});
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
    o.innerHTML = `<div class="backdrop" id="bg"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${label}"><div class="sheet-top"><div class="grab"></div><button class="close" id="sx" type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>${html}</div>`;
    $('bg').onclick = closeSheet; $('sx').onclick = closeSheet;
  }
  function closeSheet() {
    const o = $('overlay'); if (!o.innerHTML) return;
    o.classList.add('closing');
    closing = setTimeout(() => { o.innerHTML = ''; o.classList.remove('closing'); }, 280);
  }
  // Notification center: what is due now (per settings) and everything in the next 30 days
  function openInbox() {
    const due = reminders();
    const soon = sorted().filter(s => !due.some(r => r[3] === s.id)).map(s => {
      const td = daysTo(s.trial), trial = td !== null && td >= 0; return { s, trial, d: trial ? td : next(s).days };
    }).filter(x => x.d <= 30).sort((a, b) => a.d - b.d);
    const item = (icon, title, text, id, hot) => `<button class="row" type="button" data-id="${id}"><div class="dot ${hot ? '' : 'calm'}">${icon}</div><div class="mid"><div class="nm">${esc(title)}</div><div class="meta">${esc(text)}</div></div><span class="muted">${ICON.chev}</span></button>`;
    showSheet(`<h3>Notifications</h3>
      ${!notify.on ? '<div class="hint">Reminders are off. Turn them on in Reminder settings.</div>' : ''}
      <div><div class="section-title"><h3>Due soon</h3><span class="hint">within ${dayWord(notify.days)}</span></div>
        ${due.length ? `<div class="list">${due.map(r => item(r[0], r[1], r[2], r[3], true)).join('')}</div>` : `<div class="list"><div class="empty small" style="padding:18px">${notify.on ? 'Nothing due yet. We will let you know.' : 'Reminders are off.'}</div></div>`}</div>
      ${soon.length ? `<div><div class="section-title"><h3>Next 30 days</h3></div><div class="list">${soon.map(x => item(x.trial ? ICON.clock : ICON.bell, x.trial ? `${x.s.name} trial ends` : `${x.s.name} renews`,
        `${x.s.approx && !x.trial ? '~' : ''}${dstr(x.trial ? parseDay(x.s.trial) : next(x.s).date)} · ${when(x.d)} · ${money(x.s.amount, x.s.cur)}${muted.has(x.s.id) ? ' · reminders off' : ''}`, x.s.id, false)).join('')}</div></div>` : ''}
      <button class="btn plain" id="inSet" type="button">Reminder settings</button>`, 'Notifications');
    document.querySelectorAll('#overlay .row[data-id]').forEach(b => b.onclick = () => manage(b.dataset.id));
    $('inSet').onclick = () => { closeSheet(); go('me'); setTimeout(() => { const el = $('nOn'); if (el) el.closest('.list').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 380); };
  }
  function openRegion() {
    showSheet(`<h3>Region and prices</h3><div class="hint">Typical prices in the catalog depend on your region, and totals are shown in its currency. Prices are approximate (updated ${C.updated}) and change over time, so check your bill.</div>
      <div class="list">${Object.entries(C.regions).map(([k, r]) => `<button class="row" type="button" data-region="${k}"><div class="mid"><div class="nm">${r.name}</div><div class="meta">Totals in ${CUR_NAME[r.cur]}</div></div><span style="color:var(--accent)">${k === region ? ICON.check : ''}</span></button>`).join('')}</div>`, 'Region');
    document.querySelectorAll('[data-region]').forEach(b => b.onclick = () => {
      region = b.dataset.region; BASE = C.regions[region].cur; ls.set('region', region); ls.set('cur', BASE);
      closeSheet(); toast('Profile', `Region: ${C.regions[region].name}. Totals in ${CUR_NAME[BASE]}.`); render();
    });
  }
  function manage(id) {
    const s = subs.find(x => x.id === id); if (!s) return;
    const td = daysTo(s.trial);
    showSheet(`<div class="ghead">${logo(s.name)}<div class="mid"><b>${esc(s.name)}</b><div class="small muted">${money(s.amount, s.cur)} ${every(s.period || 1, s.unit)} · ${esc(catName(s))} · ${td !== null && td >= 0 ? `trial until ${dstr(parseDay(s.trial))}` : `next ${ds(s)}`}</div></div></div>
      ${s.approx ? '<div class="hint">The date is approximate. When the real charge comes, tap “Charged today” and reminders will use the exact date.</div>' : ''}
      <label class="setting boxed" for="mOn">Reminders for this subscription<input type="checkbox" class="switch" id="mOn" ${muted.has(id) ? '' : 'checked'} ${notify.on ? '' : 'disabled'}></label>
      <button class="btn" id="edT" type="button">Edit price, plan or dates</button>
      <button class="btn tinted" id="chT" type="button">Charged today</button>
      <button class="btn plain" id="delY" type="button" style="color:var(--danger)">Remove subscription</button>`, 'Manage subscription');
    $('edT').onclick = () => openEdit(s);
    $('mOn').onchange = e => { if (e.target.checked) muted.delete(id); else muted.add(id); saveMuted(); render(); };
    $('chT').onclick = async () => {
      try { Object.assign(s, await api('PUT', `/api/subscriptions/${id}/anchor`, { date: daysAgo(0) })); } catch (e) { return; }
      closeSheet(); toast(s.name, `Got it. Next payment ${dstr(next(s).date)}. ${remindTxt(s.id)}`); render();
    };
    $('delY').onclick = async () => {
      try { await api('DELETE', `/api/subscriptions/${id}`); } catch (e) { return; }
      subs = subs.filter(x => x.id !== id); closeSheet(); render();
    };
  }

  // ---------- add / edit sheet ----------
  let pickedCat = 'ai';
  const allCats = () => C.categories.map(c => [c.id, c.name]).concat(myCats.map(n => [n, n]));
  function svcList(id) {
    const cat = C.categories.find(x => x.id === id);
    const rows = cat ? servicesFor(cat).map((svc, i) => {
      const ps = plansFor(svc), tags = [];
      if (ps.some(x => x.p.tag === 'student')) tags.push('student plan');
      if (ps.some(x => x.p.trial)) tags.push('free trial');
      const priced = ps.filter(x => x.price.amount != null), monthlyOnly = priced.filter(x => !x.p.per || x.p.per === 1);
      const known = (monthlyOnly.length ? monthlyOnly : priced).sort((a, b) => monthly(a.price.amount, a.price.cur, a.p.per) - monthly(b.price.amount, b.price.cur, b.p.per));
      const meta = svc.custom ? svc.hint : (ps.length > 1 && known.length ? `${ps.length} plans · from ` : '') + priceText(known[0] || ps[0]) + (tags.length ? ' · ' + tags.join(', ') : '');
      return `<button class="row" type="button" data-svc="${i}">${logo(svc.name)}<div class="mid"><div class="nm">${esc(svc.name)}</div><div class="meta">${esc(meta)}</div></div><span class="muted">${ICON.chev}</span></button>`;
    }).join('') : '';
    return rows + `<button class="row" type="button" data-svc="custom"><div class="logo" style="background:var(--fill);color:var(--accent)">${ICON.plus}</div><div class="mid"><div class="nm">Something else</div><div class="meta">${cat ? 'any service with your own price' : `add to “${esc(id)}”`}</div></div><span class="muted">${ICON.chev}</span></button>`;
  }
  const formHTML = edit => `<form id="f" ${edit ? '' : 'hidden'} style="display:grid;gap:14px">
        ${edit ? '' : '<div class="section-title" style="margin:6px 0 0"><h3>Details</h3></div>'}
        <label for="fN">Name<input id="fN" required autocomplete="off"></label>
        <div id="planBox" hidden><div class="flabel">Plan</div><div class="chips wrap" id="plans"></div></div>
        <div class="grid2"><label for="fA">Price<input id="fA" inputmode="decimal" required placeholder="0.00"></label><label for="fC">Currency<select id="fC"><option value="USD">$ US dollar</option><option value="EUR">€ Euro</option><option value="UAH">₴ Hryvnia</option></select></label></div>
        <label for="fR">How often<select id="fR"><option value="w1">Every week</option><option value="w2">Every 2 weeks</option><option value="m1">Every month</option><option value="m3">Every 3 months</option><option value="m6">Every 6 months</option><option value="m12">Every year</option></select></label>
        <div><div class="flabel">Free trial</div><div class="chips wrap" id="tr"></div></div>
        <div id="lpBox"><div class="flabel">Last payment</div><div class="chips wrap" id="lp"></div>
          <input id="fT" type="date" hidden max="${daysAgo(0)}" aria-label="Last payment date" style="margin-top:10px"></div>
        <div class="hint" id="nx"></div>
        <div class="grid2"><label for="fK">Category<select id="fK"></select></label><label for="fKn" id="fKnL" hidden>New category<input id="fKn" placeholder="e.g. Sport" maxlength="30"></label></div>
        <div id="shareBox" style="display:grid;gap:14px"><label class="check" for="fS"><input id="fS" type="checkbox"> <span id="fSl">Split with friends</span></label>
        <div class="grid2" id="sf" hidden><label for="fP">People<input id="fP" type="number" min="2" max="10" value="4"></label><label for="fL">Payment link<input id="fL" placeholder="paypal.me/..."></label></div></div>
        <button class="btn" id="fB" type="submit">${edit ? 'Save changes' : 'Save'}</button></form>`;

  // Form logic shared by "add" and "edit". edit = the subscription being edited, or null.
  function bindForm(edit) {
    const TR = [['0', 'No trial'], ['7', '7 days'], ['14', '14 days'], ['30', '1 month'], ['90', '3 months']];
    const LP = [['0', 'Today'], ['7', '~1 week ago'], ['14', '~2 weeks ago'], ['na', 'Not sure'], ['pick', 'Pick a date']];
    const trialLeft = edit && edit.trial && daysTo(edit.trial) >= 0 ? edit.trial : null;
    let tr = trialLeft ? 'keep' : '0', lp = edit ? 'keep' : '0';
    const chipHTML = (attr, cur) => ([v, l]) => `<button class="chip ${v === cur ? 'on' : ''}" type="button" data-${attr}="${v}">${esc(l)}</button>`;
    $('tr').innerHTML = (trialLeft ? [['keep', `Until ${dstr(parseDay(trialLeft))}`]] : []).concat(TR).map(chipHTML('tr', tr)).join('');
    $('lp').innerHTML = (edit ? [['keep', `Keep (next ${ds(edit)})`]] : []).concat(LP).map(chipHTML('lp', lp)).join('');
    const billing = () => { const v = $('fR').value; return { unit: v[0] === 'w' ? 'week' : 'month', period: +v.slice(1) }; };
    const lastPay = () => lp === 'keep' ? { anchor: isoDay(parseDay(edit.start)), approx: !!edit.approx }
      : lp === 'pick' ? { anchor: $('fT').value || null, approx: !$('fT').value } : lp === 'na' ? { anchor: null, approx: true } : { anchor: daysAgo(+lp), approx: lp !== '0' };
    const trialEnd = () => tr === 'keep' ? trialLeft : +tr ? daysAgo(-tr) : null;
    const nextHint = () => {
      const b = billing(), l = lastPay(), t = trialEnd();
      $('lpBox').hidden = !!t;
      $('nx').textContent = t ? `Free until ${dstr(parseDay(t))}, then the first payment.${notify.on && notify.trials ? ` We'll remind you ${dayWord(notify.days)} before.` : ''}`
        : `Next payment: ${l.approx ? 'about ' : ''}${dstr(next({ ...b, start: l.anchor }).date)}${l.approx ? '. You can fix it later with “Charged today”.' : ''}`;
    };
    const setChip = (attr, val) => document.querySelectorAll(`[data-${attr}]`).forEach(x => x.classList.toggle('on', x.dataset[attr] === val));
    document.querySelectorAll('[data-lp]').forEach(b => b.onclick = () => { lp = b.dataset.lp; setChip('lp', lp); $('fT').hidden = lp !== 'pick'; if (lp === 'pick') $('fT').focus(); nextHint(); });
    document.querySelectorAll('[data-tr]').forEach(b => b.onclick = () => { tr = b.dataset.tr; setChip('tr', tr); nextHint(); });
    $('fR').onchange = nextHint; $('fT').onchange = nextHint;
    const drawCatSelect = sel => {
      const opts = allCats().concat([['other', 'Other']]);
      if (sel && sel !== '__new' && !opts.some(o => o[0] === sel)) opts.push([sel, sel]);   // custom category from another device
      $('fK').innerHTML = opts.map(([id, n]) => `<option value="${esc(id)}">${esc(n)}</option>`).join('') + '<option value="__new">+ New category…</option>';
      $('fK').value = sel || 'other'; $('fKnL').hidden = sel !== '__new';
    };
    $('fK').onchange = () => { $('fKnL').hidden = $('fK').value !== '__new'; if ($('fK').value === '__new') $('fKn').focus(); };
    $('fS').onchange = () => { $('sf').hidden = !$('fS').checked; };
    // Only family / duo plans (and custom services) can be split; max = people the plan allows
    const setShare = max => {
      $('shareBox').hidden = !max;
      if (!max) { $('fS').checked = false; $('sf').hidden = true; return; }
      $('fP').max = max; if (+$('fP').value > max) $('fP').value = max;
      $('fSl').textContent = max < 10 ? `Split with friends · up to ${max} people` : 'Split with friends';
    };
    const setPeriod = (unit, n) => { const v = (unit === 'week' ? 'w' : 'm') + (n || 1); if (![...$('fR').options].some(o => o.value === v)) $('fR').add(new Option(every(n, unit), v)); $('fR').value = v; };

    function openForm(svc, cat) {
      const f = $('f'); f.hidden = false;
      const ps = svc && !svc.custom ? plansFor(svc) : [];
      const applyPlan = x => {
        $('fN').value = planName(svc, x.p); $('fA').value = x.price.amount ?? ''; $('fC').value = x.price.cur; setPeriod('month', x.p.per || 1);
        tr = String(x.p.trial || 0); setChip('tr', tr); setShare(x.p.share || 0); nextHint();
        if (x.price.amount == null) setTimeout(() => $('fA').focus({ preventScroll: true }), 50);
      };
      $('planBox').hidden = ps.length < 2;
      $('plans').innerHTML = ps.map((x, i) => `<button class="chip" type="button" data-plan="${i}">${esc(planLabel(x.p))}${x.p.tag === 'student' ? ' 🎓' : ''} · ${x.price.amount == null ? 'your price' : money(x.price.amount, x.price.cur)}</button>`).join('');
      $('plans').querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { $('plans').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b)); applyPlan(ps[+b.dataset.plan]); });
      drawCatSelect(C.categories.some(c => c.id === cat) || myCats.includes(cat) || cat === '__new' ? cat : 'other');
      lp = '0'; setChip('lp', lp); $('fT').hidden = true;
      if (ps.length) { const d = defPlan(ps); $('plans').querySelector(`[data-plan="${ps.indexOf(d)}"]`)?.classList.add('on'); applyPlan(d); }
      else {
        $('fN').value = svc ? svc.name : ''; $('fA').value = ''; $('fC').value = regionCur(); setPeriod('month', 1); tr = '0'; setChip('tr', tr); setShare(svc && svc.noshare ? 0 : 10); nextHint();
        $('fN').placeholder = svc && /channel|server/i.test(svc.name) ? `e.g. ${svc.name.split(' ')[0]} channel name` : 'Service name';
      }
      f.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const target = cat === '__new' ? $('fKn') : !svc || svc.custom ? $('fN') : $('fA');
      setTimeout(() => { target.focus({ preventScroll: true }); if (target === $('fN') && target.value) target.setSelectionRange(target.value.length, target.value.length); }, 350);
    }
    function fill(s) {
      $('fN').value = s.name; $('fA').value = s.amount; $('fC').value = s.cur; setPeriod(s.unit, s.period || 1);
      drawCatSelect(catId(s));
      // Sharing: allowed if already shared, for custom services, or when the matching catalog plan is a family / duo plan
      const hit = lookup(s.name.toLowerCase()), exact = hit && planName(hit.svc, hit.p).toLowerCase() === s.name.toLowerCase() ? hit.p : null;
      const svcShares = hit && (hit.svc.plans || []).some(p => p.share);
      setShare(s.shared ? Math.max(cnt(s), (exact && exact.share) || 10) : exact ? exact.share || 0 : hit ? (svcShares ? 10 : 0) : 10);
      if (s.shared) { $('fS').checked = true; $('sf').hidden = false; $('fP').value = cnt(s); $('fL').value = s.pay || ''; }
      nextHint();
    }

    $('f').onsubmit = e => {
      e.preventDefault(); const a = parseFloat(String($('fA').value).replace(',', '.')); const nm = prettyName($('fN').value);
      if (!nm || !(a > 0)) { (nm ? $('fA') : $('fN')).focus(); return; }
      let category = $('fK').value;
      if (category === '__new') {
        category = $('fKn').value.trim().replace(/\s+/g, ' ').slice(0, 30);
        if (!category) { $('fKn').focus(); return; }
        const builtIn = C.categories.find(c => c.name.toLowerCase() === category.toLowerCase());
        if (builtIn) category = builtIn.id;
        else if (!myCats.some(c => c.toLowerCase() === category.toLowerCase())) { myCats.push(category); ls.set('cats', JSON.stringify(myCats)); }
      }
      const bl = billing(), lpay = lastPay(), t = trialEnd();
      const n = $('fS').checked && !$('shareBox').hidden ? Math.min(+$('fP').max || 10, Math.max(2, parseInt($('fP').value, 10) || 2)) : 0;
      // Keep friends' names and payment marks when the group size did not change
      const people = !n ? undefined : edit && edit.people && edit.people.length === n ? edit.people : Array.from({ length: n }, (_, i) => edit && edit.people && edit.people[i] || (i ? `Friend ${i}` : 'Me'));
      const paid = people ? ((edit && edit.paid) || [people[0]]).filter(p => people.includes(p)) : undefined;
      const data = { name: nm, amount: a, cur: $('fC').value, period: bl.period, unit: bl.unit, anchor: t ? null : lpay.anchor, approx: t ? false : lpay.approx, trial: t,
        category, shared: !!n, people, paid, pay: $('fL').value.trim() };
      if (edit) save(edit, data, $('fB')); else add(data, $('fB'));
    };
    nextHint();
    return { openForm, fill };
  }

  function openEdit(s) {
    showSheet(`<h3>Edit subscription</h3>${formHTML(true)}`, 'Edit subscription');
    bindForm(s).fill(s);
  }
  function openSheet() {
    touch();
    if (!allCats().some(c => c[0] === pickedCat)) pickedCat = 'ai';
    showSheet(`<h3>New subscription</h3>
      <label for="q">Type it in one line<input id="q" placeholder="Claude Pro, or Telegram channel 15 € every 3 months" autocomplete="off"></label>
      <div class="hint" id="qh"></div>
      <button class="btn" id="qb" type="button">Add</button>
      <div class="section-title" style="margin:6px 0 0"><h3>Or pick a service</h3><span class="hint">prices for ${C.regions[region].name}</span></div>
      <div class="chips" id="catChips"></div>
      <div class="list" id="svc"></div>
      ${formHTML(false)}`, 'Add subscription');
    const F = bindForm(null);
    const q = $('q'); setTimeout(() => q.focus(), 60);
    const DEF_HINT = 'A service name is enough, the typical price is filled in. Or add your own price and “every 3 months”.';
    const preview = () => {
      const h = $('qh'), r = q.value.trim() ? parse(q.value) : null; h.classList.remove('err');
      if (r && r.needPrice) { h.innerHTML = `<b style="color:var(--fg)">${esc(r.name)}</b> · add your price, e.g. “${esc(r.name)} 5.99”`; return; }
      h.innerHTML = r ? `<b style="color:var(--fg)">${esc(r.name)}</b> · ${money(r.amount, r.cur)} ${every(r.period, r.unit)}${r.typical ? ' (typical price)' : ''}${!isMonthly(r) || r.cur !== BASE ? ` ≈ ${bm(monthly(r.amount, r.cur, r.period, r.unit))}/mo` : ''} · next ${r.approx ? '~' : ''}${dstr(next({ ...r, start: r.anchor }).date)}` : DEF_HINT;
    };
    q.oninput = preview; preview();
    $('qb').onclick = () => {
      const r = parse(q.value);
      if (!r || r.needPrice) { $('qh').textContent = r ? `Add your price, e.g. “${r.name} 5.99”` : 'Couldn’t read that. Try “Claude Pro” or “Spotify 11.99”.'; $('qh').classList.add('err'); return; }
      add(r, $('qb'));
    };
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('qb').click(); } };

    // Category chips and service list
    const drawSvc = anim => {
      const l = $('svc'); l.innerHTML = svcList(pickedCat);
      if (anim) { l.classList.remove('fade'); void l.offsetWidth; l.classList.add('fade'); }
      l.querySelectorAll('[data-svc]').forEach(b => b.onclick = () => {
        const cat = C.categories.find(x => x.id === pickedCat);
        F.openForm(b.dataset.svc === 'custom' || !cat ? null : servicesFor(cat)[+b.dataset.svc], pickedCat);
      });
    };
    $('catChips').innerHTML = allCats().map(([id, n]) => `<button class="chip ${id === pickedCat ? 'on' : ''}" type="button" data-cat="${esc(id)}">${esc(n)}</button>`).join('') + '<button class="chip add" type="button" data-cat="__new">+ New category</button>';
    document.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => {
      if (b.dataset.cat === '__new') { F.openForm(null, '__new'); return; }
      pickedCat = b.dataset.cat;
      document.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x === b));
      drawSvc(true);
    });
    drawSvc(false);
  }

  document.querySelectorAll('.tab').forEach(b => b.onclick = () => go(b.dataset.tab));
  $('fab').onclick = () => openSheet();
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  const t = new Date(); $('sbTime').textContent = t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0');
  load();
})();
