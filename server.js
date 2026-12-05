// Бекенд POC трекера підписок: Express + PostgreSQL.
// Змінні середовища: DATABASE_URL (рядок підключення PostgreSQL), PORT (за замовчуванням 3000),
// ADMIN_KEY (необов'язково: ключ для перегляду результатів тестування).
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const { Pool, types } = require('pg');
types.setTypeParser(1082, v => v); // DATE as 'YYYY-MM-DD' string, no timezone shift

const PORT = process.env.PORT || 3000;
const DATABASE_URL = process.env.DATABASE_URL || 'postgres://postgres:dev@localhost:55432/subtracker';
const useSSL = /sslmode=require|azure|neon|render|railway/i.test(DATABASE_URL) && !/localhost/.test(DATABASE_URL);
const pool = new Pool({ connectionString: DATABASE_URL, ssl: useSSL ? { rejectUnauthorized: false } : false });

async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      label TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS subscriptions (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
      currency TEXT NOT NULL CHECK (currency IN ('UAH','USD','EUR')),
      charge_day SMALLINT NOT NULL CHECK (charge_day BETWEEN 1 AND 31),
      trial_until DATE,
      people TEXT[],
      paid TEXT[],
      pay_link TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS subscriptions_user ON subscriptions(user_id);
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS period_months SMALLINT NOT NULL DEFAULT 1 CHECK (period_months BETWEEN 1 AND 12);
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS category TEXT;
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS period_unit TEXT NOT NULL DEFAULT 'month' CHECK (period_unit IN ('week','month'));
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS anchor DATE;
    ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS approx BOOLEAN NOT NULL DEFAULT false;
    CREATE TABLE IF NOT EXISTS test_results (
      id SERIAL PRIMARY KEY,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      participant TEXT NOT NULL,
      seconds INTEGER,
      subs_count INTEGER NOT NULL,
      useful SMALLINT,
      surprise TEXT,
      would_use TEXT,
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

const app = express();
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '5m' }));

const isUuid = s => /^[0-9a-f-]{36}$/i.test(String(s || ''));
const wrap = fn => (req, res) => fn(req, res).catch(err => { console.error(err); res.status(500).json({ error: 'Server error' }); });

// Користувач визначається заголовком X-User-Id (анонімний акаунт без пароля).
async function requireUser(req, res) {
  const id = req.get('x-user-id');
  if (!isUuid(id)) { res.status(401).json({ error: 'Missing user id' }); return null; }
  const { rowCount } = await pool.query('SELECT 1 FROM users WHERE id = $1', [id]);
  if (!rowCount) { res.status(401).json({ error: 'User not found' }); return null; }
  return id;
}

function cleanSub(b) {
  const name = String(b.name || '').trim().slice(0, 80);
  const amount = Number(String(b.amount).replace(',', '.'));
  const currency = ['UAH', 'USD', 'EUR'].includes(b.currency) ? b.currency : 'USD';
  const period = Math.min(12, Math.max(1, parseInt(b.period, 10) || 1));
  const category = b.category ? String(b.category).trim().slice(0, 30) : null;
  const unit = b.unit === 'week' ? 'week' : 'month';
  const anchor = validDay(b.anchor);
  const approx = !!b.approx;
  const day = Math.min(31, Math.max(1, parseInt(b.day, 10) || 1));
  const trial = /^\d{4}-\d{2}-\d{2}$/.test(b.trial || '') ? b.trial : null;
  const people = Array.isArray(b.people) && b.people.length >= 2 ? b.people.slice(0, 10).map(p => String(p).slice(0, 30)) : null;
  const paid = people ? (Array.isArray(b.paid) ? b.paid.filter(p => people.includes(p)) : [people[0]]) : null;
  const pay = b.pay ? String(b.pay).trim().slice(0, 200) : null;
  if (!name || !(amount > 0) || amount > 100000) return null;
  return { name, amount, currency, day, trial, people, paid, pay, period, category, unit, anchor, approx };
}
const toClient = r => ({ id: r.id, name: r.name, amount: Number(r.amount), cur: r.currency, day: r.charge_day,
  trial: r.trial_until || null, shared: !!r.people, people: r.people || undefined,
  paid: r.paid || undefined, pay: r.pay_link || '', period: r.period_months || 1, category: r.category || null,
  unit: r.period_unit || 'month', approx: !!r.approx, start: r.anchor || r.created_at.toISOString() });
// Last payment date: YYYY-MM-DD, not in the future, not older than 2 years
function validDay(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return null;
  const d = new Date(v + 'T12:00:00Z'), now = Date.now();
  return isNaN(d) || d > now + 864e5 || d < now - 730 * 864e5 ? null : v;
}

app.get('/api/health', wrap(async (req, res) => { await pool.query('SELECT 1'); res.json({ ok: true }); }));

app.post('/api/users', wrap(async (req, res) => {
  const id = crypto.randomUUID();
  await pool.query('INSERT INTO users (id, label) VALUES ($1, $2)', [id, String(req.body?.label || '').slice(0, 60) || null]);
  res.status(201).json({ id });
}));

app.get('/api/subscriptions', wrap(async (req, res) => {
  const uid = await requireUser(req, res); if (!uid) return;
  const { rows } = await pool.query('SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY created_at', [uid]);
  res.json(rows.map(toClient));
}));

app.post('/api/subscriptions', wrap(async (req, res) => {
  const uid = await requireUser(req, res); if (!uid) return;
  const s = cleanSub(req.body || {}); if (!s) return res.status(400).json({ error: 'Check the name and price' });
  const { rows } = await pool.query(
    `INSERT INTO subscriptions (id, user_id, name, amount, currency, charge_day, trial_until, people, paid, pay_link, period_months, category, period_unit, anchor, approx)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *`,
    [crypto.randomUUID(), uid, s.name, s.amount, s.currency, s.day, s.trial, s.people, s.paid, s.pay, s.period, s.category, s.unit, s.anchor, s.approx]);
  res.status(201).json(toClient(rows[0]));
}));

// Оновлення списку тих, хто сплатив свою частку
app.put('/api/subscriptions/:id/paid', wrap(async (req, res) => {
  const uid = await requireUser(req, res); if (!uid) return;
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const paid = Array.isArray(req.body?.paid) ? req.body.paid.map(p => String(p).slice(0, 30)) : [];
  const { rows } = await pool.query(
    `UPDATE subscriptions SET paid = ARRAY(SELECT unnest($3::text[]) INTERSECT SELECT unnest(people))
     WHERE id = $1 AND user_id = $2 AND people IS NOT NULL RETURNING *`, [req.params.id, uid, paid]);
  if (!rows.length) return res.status(404).json({ error: 'Not found' });
  res.json(toClient(rows[0]));
}));

// Edit a subscription (same fields as create; the last payment date is kept when not sent)
app.put('/api/subscriptions/:id', wrap(async (req, res) => {
  const uid = await requireUser(req, res); if (!uid) return;
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  const s = cleanSub(req.body || {}); if (!s) return res.status(400).json({ error: 'Check the name and price' });
  const { rows } = await pool.query(
    `UPDATE subscriptions SET name = $3, amount = $4, currency = $5, charge_day = $6, trial_until = $7, people = $8, paid = $9, pay_link = $10,
       period_months = $11, category = $12, period_unit = $13, anchor = COALESCE($14, anchor), approx = $15
     WHERE id = $1 AND user_id = $2 RETURNING *`,
    [req.params.id, uid, s.name, s.amount, s.currency, s.day, s.trial, s.people, s.paid, s.pay, s.period, s.category, s.unit, s.anchor, s.approx]);
  if (!rows.length) return res.status(404).json({ error: 'Not found' });
  res.json(toClient(rows[0]));
}));

// Correct the last payment date (e.g. "Charged today")
app.put('/api/subscriptions/:id/anchor', wrap(async (req, res) => {
  const uid = await requireUser(req, res); if (!uid) return;
  const day = validDay(req.body?.date);
  if (!isUuid(req.params.id) || !day) return res.status(400).json({ error: 'Check the date' });
  const { rows } = await pool.query('UPDATE subscriptions SET anchor = $3, approx = false, trial_until = NULL WHERE id = $1 AND user_id = $2 RETURNING *', [req.params.id, uid, day]);
  if (!rows.length) return res.status(404).json({ error: 'Not found' });
  res.json(toClient(rows[0]));
}));

app.delete('/api/subscriptions/:id', wrap(async (req, res) => {
  const uid = await requireUser(req, res); if (!uid) return;
  if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Not found' });
  await pool.query('DELETE FROM subscriptions WHERE id = $1 AND user_id = $2', [req.params.id, uid]);
  res.status(204).end();
}));

app.post('/api/test-results', wrap(async (req, res) => {
  const b = req.body || {};
  const uid = isUuid(b.userId) ? b.userId : null;
  const { rows } = await pool.query(
    `INSERT INTO test_results (user_id, participant, seconds, subs_count, useful, surprise, would_use, note)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [uid, String(b.participant || 'Participant').slice(0, 60), Number.isFinite(b.seconds) ? Math.round(b.seconds) : null,
     parseInt(b.count, 10) || 0, parseInt(b.useful, 10) || null, String(b.surprise || '').slice(0, 20),
     String(b.would || '').slice(0, 20), String(b.note || '').slice(0, 300)]);
  res.status(201).json({ id: rows[0].id });
}));

app.get('/api/test-results', wrap(async (req, res) => {
  if (process.env.ADMIN_KEY && req.get('x-admin-key') !== process.env.ADMIN_KEY && req.query.key !== process.env.ADMIN_KEY)
    return res.status(403).json({ error: 'Moderator key required' });
  const { rows } = await pool.query('SELECT participant, seconds, subs_count, useful, surprise, would_use, note, created_at FROM test_results ORDER BY id');
  res.json(rows);
}));

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

(async function start() {
  for (let i = 1; i <= 10; i++) {
    try { await migrate(); break; }
    catch (e) { console.log(`База ще недоступна (спроба ${i}): ${e.message}`); if (i === 10) throw e; await new Promise(r => setTimeout(r, 3000)); }
  }
  app.listen(PORT, () => console.log(`Трекер підписок: http://localhost:${PORT}`));
})();

