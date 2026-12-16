import { Hono } from 'hono';
import { normalizeProperty, validateProperty } from './listing.js';

const app = new Hono();
const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 10);
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
const MAX_BYTES = 5 * 1024 * 1024;

const allProperties = async (db) =>
  (await db.prepare('SELECT data FROM properties').all()).results.map((r) => JSON.parse(r.data));
const getProperty = async (db, id) => {
  const row = await db.prepare('SELECT data FROM properties WHERE id = ?1').bind(id).first();
  return row ? JSON.parse(row.data) : null;
};
const saveProperty = (db, p) =>
  db.prepare('INSERT OR REPLACE INTO properties (id, data) VALUES (?1, ?2)').bind(p.id, JSON.stringify(p)).run();
const readJson = async (c) => {
  const body = await c.req.json().catch(() => null);
  return body && typeof body === 'object' ? body : {};
};

// Per-IP counters for failed admin logins and lead submissions.
const bucketFor = (c, kind) => `${kind}:${c.req.header('CF-Connecting-IP') || 'local'}`;
async function overLimit(c, kind, max, windowMs) {
  const row = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM hits WHERE bucket = ?1 AND ts > ?2')
    .bind(bucketFor(c, kind), Date.now() - windowMs).first();
  return row.n >= max;
}
async function record(c, kind) {
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM hits WHERE ts < ?1').bind(Date.now() - 86400000),
    c.env.DB.prepare('INSERT INTO hits (bucket, ts) VALUES (?1, ?2)').bind(bucketFor(c, kind), Date.now()),
  ]);
}

// Security headers + a generous per-IP limit (mobile carriers share IPs). No database writes.
// (Static assets get the same headers from public/_headers; this covers /api/* responses.)
app.use('/api/*', async (c, next) => {
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('X-Frame-Options', 'DENY');
  c.header('X-XSS-Protection', '1; mode=block');
  const ip = c.req.header('CF-Connecting-IP') || 'local';
  if (c.env.API_LIMITER && !(await c.env.API_LIMITER.limit({ key: ip })).success) {
    return c.json({ error: 'Too many requests. Try again in a minute.' }, 429);
  }
  await next();
});

// Fails closed: with no ADMIN_KEY secret set, nothing is accepted.
async function keyMatches(env, given) {
  if (!env.ADMIN_KEY || typeof given !== 'string') return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([given, env.ADMIN_KEY].map((s) => crypto.subtle.digest('SHA-256', enc.encode(s))));
  return crypto.subtle.timingSafeEqual(a, b);
}
async function checkAdmin(c, given) {
  if (await overLimit(c, 'auth', 10, 15 * 60000)) return c.json({ error: 'Too many attempts. Try again later.' }, 429);
  if (await keyMatches(c.env, given)) return null;
  await record(c, 'auth');
  return c.json({ error: 'Unauthorized. Provide a valid admin key.' }, 401);
}

// ---- public API ----
app.get('/api/properties', async (c) => {
  let items = await allProperties(c.env.DB);
  const { q, location, type, status, minPrice, maxPrice, minBeds, minBaths, minArea, sort, featured } = c.req.query();
  if (q) {
    const term = q.toLowerCase();
    items = items.filter((p) => [p.title, p.location, p.address, p.description, p.type, p.status, ...(p.features || [])]
      .join(' ').toLowerCase().includes(term));
  }
  if (location) items = items.filter((p) => (p.location || '').toLowerCase().includes(location.toLowerCase()));
  if (type) items = items.filter((p) => p.type.toLowerCase() === type.toLowerCase());
  if (status) items = items.filter((p) => p.status.toLowerCase() === status.toLowerCase());
  if (featured === 'true') items = items.filter((p) => p.featured);
  const bound = (raw, test) => {
    const n = Number(raw);
    if (raw !== '' && Number.isFinite(n)) items = items.filter((p) => test(p, n));
  };
  bound(minPrice, (p, n) => p.price >= n);
  bound(maxPrice, (p, n) => p.price <= n);
  bound(minBeds, (p, n) => (p.bedrooms || 0) >= n);
  bound(minBaths, (p, n) => (p.bathrooms || 0) >= n);
  bound(minArea, (p, n) => (p.area || 0) >= n);
  const newest = (a, b) => new Date(b.createdAt) - new Date(a.createdAt);
  const sorters = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    'area-desc': (a, b) => (b.area || 0) - (a.area || 0),
    newest,
  };
  items.sort(sorters[sort] || ((a, b) => (b.featured === a.featured ? newest(a, b) : b.featured ? 1 : -1)));
  return c.json({ items, total: items.length });
});

app.get('/api/properties/:id', async (c) => {
  const item = await getProperty(c.env.DB, c.req.param('id'));
  return item ? c.json(item) : c.json({ error: 'Property not found.' }, 404);
});

app.get('/api/meta', async (c) => {
  const all = await allProperties(c.env.DB);
  const uniq = (k) => [...new Set(all.map((p) => p[k]))].sort();
  return c.json({ locations: uniq('location'), types: uniq('type'), statuses: uniq('status') });
});

app.post('/api/leads', async (c) => {
  if (await overLimit(c, 'lead', 5, 10 * 60000)) return c.json({ errors: ['Too many submissions. Try again later.'] }, 429);
  const { name, email, phone, message, propertyId, type } = await readJson(c);
  const text = (v, max) => String(v || '').trim().slice(0, max);
  const errors = [];
  if (text(name, 100).length < 2) errors.push('Name is required.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(email, 254))) errors.push('A valid email is required.');
  if (text(message, 5000).length < 5) errors.push('Message is required.');
  if (errors.length) return c.json({ errors }, 400);
  const property = propertyId ? await getProperty(c.env.DB, String(propertyId)) : null;
  const lead = {
    id: newId(), name: text(name, 100), email: text(email, 254), phone: text(phone, 40), message: text(message, 5000),
    propertyId: property ? property.id : null, propertyTitle: property ? property.title : null,
    type: ['inquiry', 'viewing', 'valuation'].includes(type) ? type : 'inquiry',
    status: 'new', createdAt: new Date().toISOString(),
  };
  await c.env.DB.prepare('INSERT INTO leads (id, data, created_at) VALUES (?1, ?2, ?3)')
    .bind(lead.id, JSON.stringify(lead), lead.createdAt).run();
  await record(c, 'lead');
  return c.json({ ok: true, lead }, 201);
});

// ---- admin API ----
app.post('/api/admin/login', async (c) => {
  const { key } = await readJson(c);
  return (await checkAdmin(c, key)) || c.json({ ok: true });
});
app.use('/api/admin/*', async (c, next) => {
  const denied = await checkAdmin(c, c.req.header('x-admin-key'));
  if (denied) return denied;
  await next();
});

app.get('/api/admin/properties', async (c) => {
  const items = (await allProperties(c.env.DB)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return c.json({ items });
});
app.post('/api/admin/properties', async (c) => {
  const property = normalizeProperty({ ...(await readJson(c)), id: undefined });
  const errors = validateProperty(property);
  if (errors.length) return c.json({ errors }, 400);
  await saveProperty(c.env.DB, property);
  return c.json(property, 201);
});
app.put('/api/admin/properties/:id', async (c) => {
  const existing = await getProperty(c.env.DB, c.req.param('id'));
  if (!existing) return c.json({ error: 'Property not found.' }, 404);
  const property = normalizeProperty(await readJson(c), existing);
  const errors = validateProperty(property);
  if (errors.length) return c.json({ errors }, 400);
  await saveProperty(c.env.DB, property);
  return c.json(property);
});
app.delete('/api/admin/properties/:id', async (c) => {
  const id = c.req.param('id');
  const r = await c.env.DB.prepare('DELETE FROM properties WHERE id = ?1').bind(id).run();
  return r.meta.changes ? c.json({ ok: true, removedId: id }) : c.json({ error: 'Property not found.' }, 404);
});

app.post('/api/admin/upload', async (c) => {
  const form = await c.req.formData().catch(() => null);
  const files = form ? form.getAll('images').filter((f) => typeof f !== 'string') : [];
  if (files.length > 10) return c.json({ error: 'Upload at most 10 images at a time.' }, 400);
  if (files.some((f) => !IMAGE_TYPES.includes(f.type))) return c.json({ error: 'Only JPEG, PNG, WebP, GIF or AVIF images are allowed.' }, 400);
  if (files.some((f) => f.size > MAX_BYTES)) return c.json({ error: 'Each image must be 5 MB or smaller.' }, 400);
  const saved = [];
  for (const f of files) {
    const key = `${Date.now()}-${newId()}-${f.name.replace(/[^a-zA-Z0-9.\-_]/g, '_').slice(-60)}`;
    await c.env.UPLOADS.put(key, await f.arrayBuffer(), { metadata: { type: f.type } });
    saved.push({ url: '/uploads/' + key, name: f.name, size: f.size });
  }
  return c.json({ files: saved }, 201);
});

app.get('/api/admin/leads', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT data FROM leads ORDER BY created_at DESC').all();
  return c.json({ items: results.map((r) => JSON.parse(r.data)) });
});
app.patch('/api/admin/leads/:id', async (c) => {
  const row = await c.env.DB.prepare('SELECT data FROM leads WHERE id = ?1').bind(c.req.param('id')).first();
  if (!row) return c.json({ error: 'Lead not found.' }, 404);
  const lead = JSON.parse(row.data);
  const { status } = await readJson(c);
  if (['new', 'contacted', 'closed'].includes(status)) lead.status = status;
  await c.env.DB.prepare('UPDATE leads SET data = ?1 WHERE id = ?2').bind(JSON.stringify(lead), lead.id).run();
  return c.json(lead);
});
app.delete('/api/admin/leads/:id', async (c) => {
  const r = await c.env.DB.prepare('DELETE FROM leads WHERE id = ?1').bind(c.req.param('id')).run();
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'Lead not found.' }, 404);
});
app.all('/api/*', (c) => c.json({ error: 'not found' }, 404));

// ---- uploads and pretty URLs ----
app.get('/uploads/:key', async (c) => {
  const { value, metadata } = await c.env.UPLOADS.getWithMetadata(c.req.param('key'), 'arrayBuffer');
  if (!value) return c.text('Not found', 404);
  return c.body(value, 200, {
    'Content-Type': metadata?.type || 'application/octet-stream',
    'Cache-Control': 'public, max-age=604800',
    'X-Content-Type-Options': 'nosniff',
  });
});
app.get('/property/:id', (c) => c.env.ASSETS.fetch(new URL('/property', c.req.url)));
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

app.onError((err, c) => {
  console.error(err.message);
  return c.json({ error: 'Something went wrong.' }, 500);
});

export default app;
