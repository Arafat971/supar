// The online shop accounts: a Cloudflare D1 (SQLite) database behind a few functions. Times are milliseconds, money is halalas.
// Who may call what:
//   anyone   platform_info, sign_up, sign_in
//   owner    a signed-in email account: my_account, create_shop, link_till, remove_till, set_password, claim_admin
//   admin    the owner of FAST POS (users.admin): admin_*
//   till     a random key made when the device was linked: till_pull, till_push
// Only hashes of keys, sign-ins and passwords are stored.
const DAY = 864e5, GRACE = 3 * DAY, SIGNED_IN = DAY / 2;
const TABLES = [
  `create table if not exists users (id text primary key, email text not null unique, salt text not null, hash text not null, admin integer not null default 0, created integer not null) without rowid`,
  `create table if not exists sessions (hash text primary key, user text not null references users, until integer not null) without rowid`,
  `create table if not exists tries (k text not null, at integer not null)`,
  `create index if not exists tries_k on tries (k, at)`,
  `create table if not exists shops (id text primary key, owner text not null references users, name text not null check (length(name) between 1 and 80), plan text not null default 'trial' check (plan in ('trial', 'paid')),
    ends integer not null, blocked integer not null default 0,
    seq integer not null default 0,    -- goes up by one with every changed record
    push text not null default '',     -- mark of the last accepted push, see till_push
    tills integer not null default 0,  -- last till number given out; never reused
    created integer not null) without rowid`,
  `create index if not exists shops_owner on shops (owner)`,
  `create table if not exists tills (hash text primary key, shop text not null references shops, n integer not null, label text not null, seen integer not null, removed integer, unique (shop, n)) without rowid`,
  // One row for each product, sale, customer and so on, as the app keeps it on the device. No data = deleted.
  `create table if not exists records (shop text not null references shops, store text not null check (store in ('meta', 'products', 'customers', 'sales', 'returns', 'purchases', 'expenses', 'registers', 'staff', 'suppliers', 'counts', 'offers', 'zdocs')),
    id text not null check (length(id) between 1 and 80), v integer not null, data text check (data is null or (json_type(data) = 'object' and data ->> 'id' is id)), till integer not null, at integer not null, primary key (shop, store, id)) without rowid`,
  `create index if not exists records_v on records (shop, v)`,
  `create index if not exists records_sales on records (shop, at) where store = 'sales'`,
  `create table if not exists payments (id integer primary key, shop text not null references shops, months integer not null, amount integer not null default 0, note text not null default '', ends integer not null, by_user text not null, at integer not null)`,
  `create index if not exists payments_shop on payments (shop)`,
  // month and year are prices; 0 = not set.
  `create table if not exists platform (id integer primary key check (id = 1), month integer not null, year integer not null, trial integer not null, contact text not null)`,
  `insert or ignore into platform values (1, 5000, 0, 14, '')`,
];

export class CloudError extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }
const no = (code, status) => { throw new CloudError(code, status); };
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const whole = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : no('bad_value'));
const uuid = v => (/^[0-9a-f-]{36}$/i.test(v) ? v : no('bad_value'));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));
/** The same day of a later month, or its last day when that month is shorter. */
const addMonths = (ms, n) => { const d = new Date(ms), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return +d; };
const state = (s, now) => ({ name: s.name, plan: s.plan, ends: s.ends, blocked: !!s.blocked, now, open: !s.blocked && now < s.ends + GRACE });

let ready = new WeakMap();
const setUp = db => { if (!ready.has(db)) ready.set(db, db.prepare(`select 1 from sqlite_master where name = 'platform'`).first().then(x => x || db.batch(TABLES.map(q => db.prepare(q)))).catch(e => { ready.delete(db); throw e; })); return ready.get(db); };

/** Runs one function. `who` is { token, ip }. Returns a value, or a string that is already JSON. */
export async function run(db, name, a, who) {
  if (!Object.hasOwn(CALLS, name)) no('no_function', 404);
  await setUp(db);
  const now = Date.now(), one = (q, ...v) => db.prepare(q).bind(...v).first(), all = async (q, ...v) => (await db.prepare(q).bind(...v).all()).results, st = (q, ...v) => db.prepare(q).bind(...v);
  const c = { db, a: a && typeof a === 'object' ? a : {}, now, one, all, st, ip: who.ip || '' };
  const [level, f] = CALLS[name];
  if (level === 'owner' || level === 'admin') {
    c.mark = await sha(who.token || '');
    c.user = await one(`select u.* from sessions s join users u on u.id = s.user where s.hash = ? and s.until > ?`, c.mark, now) || no('sign_in', 401);
    if (level === 'admin' && !c.user.admin) no('not_admin', 403);
  }
  return f(c);
}

/* ---------- accounts ---------- */
const address = v => { const e = text(v, 200).toLowerCase(); return e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : no('bad_email'); };
// The browser turns the password into this with PBKDF2 (see app/js/api.js), so the password itself never arrives here.
const proof = v => (/^[0-9a-f]{64}$/.test(v) ? v : no('bad_value'));
async function limit(c, k, max, ms) { if ((await c.one(`select count(*) n from tries where k = ? and at > ?`, k, c.now - ms)).n >= max) no('slow_down', 429); }
const tried = (c, ...k) => c.db.batch([...k.map(x => c.st(`insert into tries values (?, ?)`, x, c.now)), c.st(`delete from tries where at < ?`, c.now - DAY)]);
async function open(c, u) {
  const token = secret();
  await c.db.batch([c.st(`insert into sessions values (?, ?, ?)`, await sha(token), u.id, c.now + SIGNED_IN), c.st(`delete from sessions where until < ?`, c.now)]);
  return { token, email: u.email };
}
async function sign_up(c) {
  const email = address(c.a.email), p = proof(c.a.proof), salt = secret(), u = { id: crypto.randomUUID(), email }, k = `new ${c.ip}`;
  await limit(c, k, 10, DAY / 24);
  const r = await c.one(`insert into users (id, email, salt, hash, created) values (?, ?, ?, ?, ?) on conflict (email) do nothing returning id`, u.id, email, salt, await sha(salt + p), c.now);
  await tried(c, k); if (!r) no('email_taken');
  return open(c, u);
}
async function sign_in(c) {
  const email = address(c.a.email), p = proof(c.a.proof), k = `in ${c.ip} ${email}`, k2 = `in ${c.ip}`, k3 = `in ${email}`;
  await limit(c, k, 10, DAY / 96); await limit(c, k2, 50, DAY / 96); await limit(c, k3, 200, DAY / 24);
  const u = await c.one(`select * from users where email = ?`, email);
  if (!u || await sha(u.salt + p) !== u.hash) { await tried(c, k, k2, k3); no('wrong_login'); }
  return open(c, u);
}
const passwordFor = async (c, user, p, keep = '') => { const salt = secret(); return c.db.batch([c.st(`update users set salt = ?, hash = ? where id = ?`, salt, await sha(salt + proof(p)), user), c.st(`delete from sessions where user = ? and hash <> ?`, user, keep)]); };
const set_password = async c => { await passwordFor(c, c.user.id, c.a.proof, c.mark); return {}; };
/** The first account that asks becomes the admin. After that nobody can. */
const claim_admin = async c => { await c.st(`update users set admin = 1 where id = ? and not exists (select 1 from users where admin = 1)`, c.user.id).run(); if (!(await c.one(`select admin from users where id = ?`, c.user.id)).admin) no('not_admin', 403); return {}; };

const platform_info = c => c.one(`select month, year, trial, contact, exists (select 1 from users where admin = 1) as claimed from platform`);

/* ---------- shop owner ---------- */
async function my_account(c) {
  const [shops, tills] = (await c.db.batch([c.st(`select * from shops where owner = ? order by created`, c.user.id), c.st(`select t.* from tills t join shops s on s.id = t.shop where s.owner = ? and t.removed is null order by t.n`, c.user.id)])).map(r => r.results);
  return { shops: shops.map(s => ({ id: s.id, ...state(s, c.now), tills: tills.filter(t => t.shop === s.id).map(t => ({ n: t.n, label: t.label, seen: t.seen })) })) };
}
// The app chooses the id, so a repeated request after a lost answer does not make a second shop. One free trial for each account.
async function create_shop(c) {
  const id = uuid(c.a.shop), u = c.user.id, name = text(c.a.shop_name, 80) || no('bad_value');
  await c.st(`insert into shops (id, owner, name, ends, created) select ?1, ?2, ?3, ?4 + case when exists (select 1 from shops where owner = ?2) then 0 else trial * ${DAY} end, ?4 from platform where (select count(*) from shops where owner = ?2) < 10 on conflict (id) do nothing`, id, u, name, c.now).run();
  const s = await c.one(`select owner from shops where id = ?`, id) || no('too_many_shops');
  if (s.owner !== u) no('not_yours', 403);
  return {};
}
async function link_till(c) {
  const id = uuid(c.a.shop), key = secret(), h = await sha(key);
  const [r] = await c.db.batch([c.st(`update shops set tills = tills + 1 where id = ? and owner = ? returning *`, id, c.user.id),
    c.st(`insert into tills (hash, shop, n, label, seen) select ?, id, tills, ?, ? from shops where id = ? and owner = ?`, h, text(c.a.label, 60), c.now, id, c.user.id)]);
  const s = r.results[0] || no('not_yours', 403);
  return { ...state(s, c.now), key, till: s.tills };
}
async function remove_till(c) {
  const id = uuid(c.a.shop); if (!await c.one(`select 1 from shops where id = ? and owner = ?`, id, c.user.id)) no('not_yours', 403);
  await c.st(`update tills set removed = ? where shop = ? and n = ? and removed is null`, c.now, id, whole(c.a.num, 1, 1e6)).run(); return {};
}

/* ---------- a linked till ---------- */
const MINE = `select s.*, t.n, t.seen from tills t join shops s on s.id = t.shop where t.hash = ? and t.removed is null`;
const seen = (c, h, s) => (c.now - s.seen > 3e5 ? c.st(`update tills set seen = ? where hash = ?`, c.now, h).run() : null); // at most every 5 minutes: free plans count writes
/** Records changed after `since`, oldest change first, about 600 KB at a time. Signed e-invoices are only kept, not sent to other tills. */
async function till_pull(c) {
  const h = await sha(text(c.a.till_key, 100)), since = whole(c.a.since, 0, 2 ** 52), from = `from records where shop = (select shop from tills where hash = ?1 and removed is null) and v > ?2 and store <> 'zdocs'`;
  const [me, got, last] = (await c.db.batch([c.st(MINE, h),
    c.st(`with a as (select store, id, v, data, sum(coalesce(length(data), 0)) over (order by v) as size from (select * ${from} order by v limit 500)) select store, id, v, data from a where size <= 600000 or v = (select min(v) from a) order by v`, h, since),
    c.st(`select v ${from} order by v desc limit 1`, h, since)])).map(r => r.results);
  const s = me[0] || no('removed', 401); await seen(c, h, s);
  const rows = s.blocked ? [] : got, at = rows.length ? rows.at(-1).v : 0, seq = s.blocked ? since : at && at < last[0].v ? at : s.seq;
  // The records are already JSON text: they are passed on without reading them.
  return `${JSON.stringify({ ...state(s, c.now), seq, more: !s.blocked && seq < s.seq }).slice(0, -1)},"rows":[${rows.map(r => `{"store":${JSON.stringify(r.store)},"id":${JSON.stringify(r.id)},"data":${r.data ?? 'null'},"del":${r.data === null}}`).join(',')}]}`;
}
/** Accepted only when the till has already seen everything, so a change from another till is never overwritten unseen. `changes` is JSON text and is read by the database. */
async function till_push(c) {
  const h = await sha(text(c.a.till_key, 100)), since = whole(c.a.since, 0, 2 ** 52), rows = c.a.changes, mark = secret();
  if (typeof rows !== 'string' || new TextEncoder().encode(rows).length > 19e5) no('too_much', 413);
  // One transaction: the first statement takes the next numbers only if nothing changed since; the second writes only if the first did.
  const [, , me] = await c.db.batch([
    c.st(`update shops set push = ?1, seq = seq + json_array_length(?2), name = coalesce((select substr(nullif(trim(value ->> '$.data.name'), ''), 1, 80) from json_each(?2) where value ->> '$.store' = 'meta' and value ->> '$.id' = 'shop' limit 1), name)
      where id = (select shop from tills where hash = ?3 and removed is null) and seq = ?4 and blocked = 0 and ends + ${GRACE} > ?5 and json_type(?2) = 'array' and json_array_length(?2) <= 500`, mark, rows, h, since, c.now),
    c.st(`insert into records (shop, store, id, v, data, till, at) select s.id, e.value ->> '$.store', e.value ->> '$.id', ?2 + e.key + 1, e.value ->> '$.data', t.n, ?3 from json_each(?1) e join shops s on s.push = ?4 join tills t on t.hash = ?5 and t.shop = s.id where true
      on conflict (shop, store, id) do update set v = excluded.v, data = excluded.data, till = excluded.till, at = excluded.at`, rows, since, c.now, mark, h),
    c.st(MINE, h)]);
  const s = me.results[0] || no('removed', 401), r = state(s, c.now);
  await seen(c, h, s);
  return s.push === mark ? { ...r, seq: s.seq } : !r.open ? { ...r, refused: true } : s.seq !== since ? { ...r, retry: true } : no('too_much', 413);
}

/* ---------- the owner of FAST POS ---------- */
async function admin_overview(c) {
  const from = c.now - 30 * DAY;
  const [p, shops, pays] = await c.db.batch([c.st(`select month, year, trial, contact from platform`),
    c.st(`select s.*, u.email, (select count(*) from tills t where t.shop = s.id and t.removed is null) as devices, (select max(t.seen) from tills t where t.shop = s.id) as seen,
      (select count(*) from records r where r.shop = s.id and r.store = 'sales' and r.at > ?1 and r.data ->> 'type' = 'sale' and r.data ->> 'ts' > ?1) as sales_30 from shops s join users u on u.id = s.owner order by s.created desc`, from),
    c.st(`select * from payments order by at desc, id desc`)]);
  return { platform: p.results[0], paid_30: pays.results.reduce((n, x) => n + (x.at > from ? x.amount : 0), 0), bytes: p.meta?.size_after || 0,
    shops: shops.results.map(s => ({ id: s.id, ...state(s, c.now), email: s.email, created: s.created, tills: s.devices, seen: s.seen, sales_30: s.sales_30,
      payments: pays.results.filter(x => x.shop === s.id).map(({ at, months, amount, note, ends }) => ({ at, months, amount, note, ends })) })) };
}
const theShop = async c => await c.one(`select * from shops where id = ?`, uuid(c.a.shop)) || no('no_shop');
const paid = (c, s, months, amount, note, ends) => c.st(`insert into payments (shop, months, amount, note, ends, by_user, at) values (?, ?, ?, ?, ?, ?, ?)`, s.id, months, amount, note, ends, c.user.id, c.now);
async function admin_extend(c) {
  const n = whole(c.a.add_months, 1, 36), amount = whole(c.a.paid, 0, 1e9), s = await theShop(c), ends = addMonths(Math.max(s.ends, c.now), n);
  await c.db.batch([c.st(`update shops set ends = ?, plan = 'paid' where id = ?`, ends, s.id), paid(c, s, n, amount, text(c.a.memo, 200), ends)]); return {};
}
async function admin_shop(c) {
  const s = await theShop(c), ends = c.a.new_end == null ? s.ends : whole(Date.parse(c.a.new_end), 0, 4e12), blocked = c.a.is_blocked == null ? s.blocked : Number(!!c.a.is_blocked);
  await c.db.batch([c.st(`update shops set ends = ?, blocked = ? where id = ?`, ends, blocked, s.id), ...(ends === s.ends ? [] : [paid(c, s, 0, 0, 'end date changed', ends)])]); return {};
}
async function admin_platform(c) { await c.st(`update platform set month = ?, year = ?, trial = ?, contact = ?`, whole(c.a.month, 0, 1e9), whole(c.a.year, 0, 1e9), whole(c.a.trial, 0, 365), text(c.a.contact_to, 60)).run(); return {}; }
/** For a shop owner who forgot the password: there are no emails, so the admin gives a new one. */
async function admin_password(c) { await passwordFor(c, (await theShop(c)).owner, c.a.proof); return {}; }

const CALLS = {
  platform_info: ['', platform_info], sign_up: ['', sign_up], sign_in: ['', sign_in], till_pull: ['', till_pull], till_push: ['', till_push],
  my_account: ['owner', my_account], create_shop: ['owner', create_shop], link_till: ['owner', link_till], remove_till: ['owner', remove_till], set_password: ['owner', set_password], claim_admin: ['owner', claim_admin],
  admin_overview: ['admin', admin_overview], admin_extend: ['admin', admin_extend], admin_shop: ['admin', admin_shop], admin_platform: ['admin', admin_platform], admin_password: ['admin', admin_password],
};
