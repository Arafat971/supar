// The online database: runs schema.sql in PGlite. Skipped when @electric-sql/pglite is not installed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as id } from 'node:crypto';
import { database } from './local-cloud.mjs';

let d; try { d = await database(); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
const skip = d ? false : 'install @electric-sql/pglite to run these';
const user = async email => { const u = id(); await d.pg.query('insert into auth.users values ($1, $2)', [u, email]); return u; };
const row = (store, r) => ({ store, id: r.id, data: r });

test('no table can be read or written directly', { skip }, async () => {
  const { rows } = await d.pg.query("select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'");
  assert.equal(rows.length, 6); assert.ok(rows.every(r => r.relrowsecurity));
  for (const role of ['anon', 'authenticated']) for (const { relname } of rows) for (const q of [`select * from public.${relname}`, `delete from public.${relname}`])
    await assert.rejects(d.pg.transaction(async tx => { await tx.exec(`set local role ${role}`); await tx.query(q); }), /permission denied/);
});
test('helpers and admin functions are closed to outsiders', { skip }, async () => {
  const u = await user('x@x.sa');
  for (const f of ['my_account', 'admin_overview']) await assert.rejects(d.rpc(f), /permission denied/);
  await assert.rejects(d.rpc('admin_overview', {}, u), /not_admin/);
  await assert.rejects(d.rpc('admin_extend', { shop: id(), add_months: 1, paid: 0, memo: '' }, u), /not_admin/);
  await assert.rejects(d.rpc('admin_shop', { shop: id(), new_end: null, is_blocked: false }, u), /not_admin/);
  await assert.rejects(d.rpc('admin_platform', { month: 1, year: 1, trial: 1, contact_to: '' }, u), /not_admin/);
  for (const f of ['fp_till', 'fp_hash']) await assert.rejects(d.rpc(f, { k: 'x' }, u), /permission denied/);
  await assert.rejects(d.rpc('till_pull', { till_key: 'guess', since: 0 }), /removed/);
});
test('each shop sees only its own data', { skip }, async () => {
  const a = await user('a@x.sa'), b = await user('b@x.sa'), sa = id(), sb = id();
  await d.rpc('create_shop', { shop: sa, shop_name: 'A' }, a); await d.rpc('create_shop', { shop: sa, shop_name: 'A' }, a); await d.rpc('create_shop', { shop: sb, shop_name: 'B' }, b);
  assert.equal((await d.rpc('my_account', {}, a)).shops.length, 1);
  for (const f of ['link_till', 'remove_till']) await assert.rejects(d.rpc(f, f === 'link_till' ? { shop: sb, label: '' } : { shop: sb, num: 1 }, a), /not_yours/);
  await assert.rejects(d.rpc('create_shop', { shop: sb, shop_name: 'steal' }, a), /duplicate key/);
  const ka = await d.rpc('link_till', { shop: sa, label: 'till' }, a), kb = await d.rpc('link_till', { shop: sb, label: 'till' }, b);
  await d.rpc('till_push', { till_key: ka.key, since: 0, changes: [row('products', { id: 'p1', name: 'secret' })] });
  assert.deepEqual((await d.rpc('till_pull', { till_key: kb.key, since: 0 })).rows, []);
  assert.equal((await d.rpc('till_pull', { till_key: ka.key, since: 0 })).rows[0].data.name, 'secret');
  const { rows } = await d.pg.query('select key_hash from public.tills'); assert.ok(rows.every(r => r.key_hash !== ka.key && r.key_hash.length === 64));
});
test('two tills: order, conflict, deletion, removal', { skip }, async () => {
  const u = await user('c@x.sa'), s = id(); await d.rpc('create_shop', { shop: s, shop_name: 'C' }, u);
  const one = await d.rpc('link_till', { shop: s, label: '1' }, u), two = await d.rpc('link_till', { shop: s, label: '2' }, u); assert.deepEqual([one.till, two.till], [1, 2]);
  const push = (k, since, changes) => d.rpc('till_push', { till_key: k.key, since, changes }), pull = (k, since) => d.rpc('till_pull', { till_key: k.key, since });
  assert.equal((await push(one, 0, [row('products', { id: 'p', stock: 5 }), row('zdocs', { id: 'z', xml: 'x' })])).seq, 2);
  assert.equal((await push(two, 0, [row('products', { id: 'p', stock: 9 })])).retry, true);
  let r = await pull(two, 0); assert.deepEqual([r.seq, r.more, r.rows.map(x => x.store)], [2, false, ['products']]);
  assert.equal((await push(two, 2, [{ store: 'products', id: 'p', data: null }])).seq, 3);
  r = await pull(one, 2); assert.deepEqual(r.rows, [{ store: 'products', id: 'p', data: null, del: true }]);
  await push(one, 3, Array.from({ length: 5 }, (_, i) => row('products', { id: `b${i}`, img: Array.from({ length: 12000 }, () => id()).join('') })));
  const got = []; let at = 3, n = 0; do { r = await pull(two, at); got.push(...r.rows.map(x => x.id)); at = r.seq; } while (r.more && ++n < 20);
  assert.deepEqual(got, ['b0', 'b1', 'b2', 'b3', 'b4']); assert.ok(n > 0); assert.equal(at, 8);
  await assert.rejects(push(one, 8, [row('nonsense', { id: 'x' })]), /violates check/); await assert.rejects(push(one, 8, [{ store: 'sales', id: 'x', data: { id: 'y' } }]), /bad_record/);
  assert.equal((await push(one, 8, [row('meta', { id: 'shop', name: 'New name' })])).name, 'New name');
  await d.rpc('remove_till', { shop: s, num: 2 }, u); await assert.rejects(pull(two, 0), /removed/);
  assert.equal((await d.rpc('link_till', { shop: s, label: '3' }, u)).till, 3);
});
test('trial, renewal, end and block', { skip }, async () => {
  const u = await user('d@x.sa'), boss = await user('boss@x.sa'), s = id(), s2 = id(); await d.pg.query('insert into public.platform_admins values ($1)', [boss]);
  await d.rpc('create_shop', { shop: s, shop_name: 'D' }, u); await d.rpc('create_shop', { shop: s2, shop_name: 'D2' }, u);
  const day = 864e5, info = async x => (await d.rpc('admin_overview', {}, boss)).shops.find(y => y.id === x);
  assert.ok(Math.abs((await info(s)).ends - Date.now() - 14 * day) < 6e4); assert.ok((await info(s2)).ends - Date.now() < 6e4);
  const k = (await d.rpc('link_till', { shop: s, label: '' }, u)).key, push = () => d.rpc('till_push', { till_key: k, since: 0, changes: [] });
  await d.rpc('admin_extend', { shop: s, add_months: 12, paid: 50000, memo: 'bank' }, boss);
  let i = await info(s); assert.ok(i.ends - Date.now() > 378 * day); assert.deepEqual([i.plan, i.payments[0].amount, i.email], ['paid', 50000, 'd@x.sa']);
  await d.rpc('admin_shop', { shop: s, new_end: new Date(Date.now() - 2 * day).toISOString(), is_blocked: null }, boss); assert.equal((await push()).open, true);
  await d.rpc('admin_shop', { shop: s, new_end: new Date(Date.now() - 4 * day).toISOString(), is_blocked: null }, boss); assert.equal((await push()).refused, true);
  await d.rpc('admin_extend', { shop: s, add_months: 1, paid: 0, memo: '' }, boss); assert.ok((await info(s)).ends > Date.now() + 27 * day); assert.equal((await push()).seq, 0);
  await d.rpc('admin_shop', { shop: s, new_end: null, is_blocked: true }, boss); assert.equal((await push()).refused, true); assert.deepEqual((await d.rpc('till_pull', { till_key: k, since: 0 })).rows, []);
  await d.rpc('admin_platform', { month: 9900, year: 99000, trial: 7, contact_to: '966500000000' }, boss); assert.equal((await d.rpc('platform_info')).month, 9900);
});
