// The online database, through the Worker, on SQLite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as id, createHash } from 'node:crypto';
import worker from '../server/worker.mjs';
import { d1 } from './local.mjs';

const DB = d1(), day = 864e5, pw = s => createHash('sha256').update(s).digest('hex');
let ip = 0;
const call = async (name, args = {}, token = '', from = `10.0.0.${++ip}`) => { const r = await worker.fetch(new Request(`https://x/api/cloud/${name}`, { method: 'POST', body: JSON.stringify(args), headers: { authorization: `Bearer ${token}`, 'cf-connecting-ip': from } }), { DB }), j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status }); return j; };
const user = async email => (await call('sign_up', { email, proof: pw(email) })).token;
const row = (store, r) => ({ store, id: r.id, data: r });
const push = (k, since, rows) => call('till_push', { till_key: k.key, since, changes: typeof rows === 'string' ? rows : JSON.stringify(rows) }), pull = (k, since) => call('till_pull', { till_key: k.key, since });
const shop = async (u, name) => { const s = id(); await call('create_shop', { shop: s, shop_name: name }, u); return s; };
const till = (u, s) => call('link_till', { shop: s, label: 'till' }, u);
const boss = await user('boss@x.sa');

test('the first account to ask becomes admin, and only that one', async () => {
  const u = await user('late@x.sa');
  assert.equal((await call('platform_info')).claimed, 0);
  await assert.rejects(call('claim_admin'), /sign_in/); await call('claim_admin', {}, boss); await call('claim_admin', {}, boss);
  await assert.rejects(call('claim_admin', {}, u), /not_admin/); assert.equal((await call('platform_info')).claimed, 1);
  for (const f of ['admin_overview', 'admin_extend', 'admin_shop', 'admin_platform', 'admin_password']) { await assert.rejects(call(f, {}, u), /not_admin/); await assert.rejects(call(f), /sign_in/); await assert.rejects(call(f, {}, 'guess'), /sign_in/); }
  for (const f of ['run', 'toString', 'constructor']) await assert.rejects(call(f, {}, boss), /no_function/);
});
test('sign-up, sign-in, tries and passwords', async () => {
  const a = await call('sign_up', { email: ' Me@X.sa ', proof: pw('1') }); assert.equal(a.email, 'me@x.sa');
  await assert.rejects(call('sign_up', { email: 'me@x.sa', proof: pw('2') }), /email_taken/); await assert.rejects(call('sign_up', { email: 'nope', proof: pw('2') }), /bad_email/); await assert.rejects(call('sign_up', { email: 'z@x.sa', proof: 'plain' }), /bad_value/);
  for (let i = 0; i < 10; i++) await assert.rejects(call('sign_in', { email: 'me@x.sa', proof: pw('wrong') }, '', 'bad'), /wrong_login/);
  await assert.rejects(call('sign_in', { email: 'me@x.sa', proof: pw('1') }, '', 'bad'), /slow_down/);
  const b = await call('sign_in', { email: 'ME@x.sa', proof: pw('1') }); await call('my_account', {}, b.token);
  await call('set_password', { proof: pw('3') }, b.token); await call('my_account', {}, b.token); await assert.rejects(call('my_account', {}, a.token), /sign_in/);
  await assert.rejects(call('sign_in', { email: 'me@x.sa', proof: pw('1') }), /wrong_login/); await call('sign_in', { email: 'me@x.sa', proof: pw('3') });
  const s = await shop(b.token, 'Mine'); await call('admin_password', { shop: s, proof: pw('4') }, boss);
  await assert.rejects(call('my_account', {}, b.token), /sign_in/); await call('sign_in', { email: 'me@x.sa', proof: pw('4') });
  DB.sql.exec('update sessions set until = 1'); await assert.rejects(call('my_account', {}, boss), /sign_in/); DB.sql.exec(`update sessions set until = ${Date.now() + day}`);
  const dump = JSON.stringify([...DB.sql.prepare('select * from users').all(), ...DB.sql.prepare('select * from sessions').all()]); for (const x of [pw('4'), boss, b.token]) assert.ok(!dump.includes(x));
});
test('each shop sees only its own data', async () => {
  const a = await user('a@x.sa'), b = await user('b@x.sa'), sa = await shop(a, 'A'), sb = await shop(b, 'B');
  await call('create_shop', { shop: sa, shop_name: 'A' }, a); assert.equal((await call('my_account', {}, a)).shops.length, 1);
  await assert.rejects(call('link_till', { shop: sb, label: '' }, a), /not_yours/); await assert.rejects(call('remove_till', { shop: sb, num: 1 }, a), /not_yours/); await assert.rejects(call('create_shop', { shop: sb, shop_name: 'steal' }, a), /not_yours/);
  const ka = await till(a, sa), kb = await till(b, sb);
  await push(ka, 0, [row('products', { id: 'p1', name: 'secret' })]);
  assert.deepEqual((await pull(kb, 0)).rows, []); assert.equal((await pull(ka, 0)).rows[0].data.name, 'secret');
  await push(kb, 0, [row('products', { id: 'p1', name: 'other' })]); assert.equal((await pull(ka, 0)).rows[0].data.name, 'secret');
  await assert.rejects(pull({ key: 'guess' }, 0), /removed/); await assert.rejects(push({ key: 'guess' }, 0, []), /removed/);
  assert.ok(DB.sql.prepare('select hash from tills').all().every(r => r.hash !== ka.key && r.hash.length === 64));
  for (let i = 0; i < 9; i++) await shop(a, `A${i}`); await assert.rejects(shop(a, 'too many'), /too_many_shops/);
});
test('two tills: order, conflict, deletion, removal', async () => {
  const u = await user('c@x.sa'), s = await shop(u, 'C'), one = await till(u, s), two = await till(u, s); assert.deepEqual([one.till, two.till], [1, 2]);
  assert.equal((await push(one, 0, [row('products', { id: 'p', stock: 5, name: 'حليب "دسم" দুধ' }), row('zdocs', { id: 'z', xml: 'x' })])).seq, 2);
  assert.equal((await push(two, 0, [row('products', { id: 'p', stock: 9 })])).retry, true);
  let r = await pull(two, 0); assert.deepEqual([r.seq, r.more, r.rows.map(x => x.store), r.rows[0].data.name], [2, false, ['products'], 'حليب "دسم" দুধ']);
  assert.equal((await push(two, 2, [{ store: 'products', id: 'p', data: null }])).seq, 3);
  r = await pull(one, 2); assert.deepEqual(r.rows, [{ store: 'products', id: 'p', data: null, del: true }]);
  await push(one, 3, Array.from({ length: 5 }, (_, i) => row('products', { id: `b${i}`, img: Array.from({ length: 9000 }, () => id()).join('') })));
  const got = []; let at = 3, n = 0; do { r = await pull(two, at); got.push(...r.rows.map(x => x.id)); at = r.seq; } while (r.more && ++n < 20);
  assert.deepEqual(got, ['b0', 'b1', 'b2', 'b3', 'b4']); assert.ok(n > 0); assert.equal(at, 8);
  // Nothing of a refused push may stay, not even its good rows or its numbers.
  for (const bad of [row('nonsense', { id: 'x' }), { store: 'sales', id: 'x', data: { id: 'y' } }, { store: 'sales', id: 'x', data: {} }, { store: 'sales', id: 'x', data: 'text' }, { store: 'sales', data: null }]) await assert.rejects(push(one, 8, [row('sales', { id: 'good' }), bad]), /bad_record/);
  await assert.rejects(push(one, 8, 'not json'), /bad_record/); await assert.rejects(push(one, 8, '{}'), /too_much/); await assert.rejects(push(one, 8, Array.from({ length: 501 }, (_, i) => row('sales', { id: `s${i}` }))), /too_much/); await assert.rejects(push(one, 8, `["${'x'.repeat(19e5)}"]`), /too_much/);
  r = await pull(two, 8); assert.deepEqual([r.seq, r.rows], [8, []]);
  assert.equal((await push(one, 8, [row('meta', { id: 'shop', name: 'New name' })])).name, 'New name');
  await call('remove_till', { shop: s, num: 2 }, u); await assert.rejects(pull(two, 0), /removed/); await assert.rejects(push(two, 9, []), /removed/);
  assert.equal((await till(u, s)).till, 3);
});
test('two pushes at the same moment: one wins, the other must look first', async () => {
  const u = await user('race@x.sa'), s = await shop(u, 'R'), k = [await till(u, s), await till(u, s)];
  const r = await Promise.all(k.map((x, i) => push(x, 0, [row('products', { id: 'p', from: i })]))); assert.deepEqual(r.map(x => !!x.retry).sort(), [false, true]);
  assert.equal((await pull(k[0], 0)).rows[0].data.from, r.findIndex(x => !x.retry));
});
test('trial, renewal, end and block', async () => {
  const u = await user('d@x.sa'), s = await shop(u, 'D'), s2 = await shop(u, 'D2'), info = async x => (await call('admin_overview', {}, boss)).shops.find(y => y.id === x);
  assert.ok(Math.abs((await info(s)).ends - Date.now() - 14 * day) < 6e4); assert.ok((await info(s2)).ends - Date.now() < 6e4);
  const k = await till(u, s), end = (d, b = null) => call('admin_shop', { shop: s, new_end: d === null ? null : new Date(Date.now() + d * day).toISOString(), is_blocked: b }, boss);
  await call('admin_extend', { shop: s, add_months: 12, paid: 50000, memo: 'bank' }, boss);
  const i = await info(s); assert.ok(i.ends - Date.now() > 378 * day); assert.deepEqual([i.plan, i.payments[0].amount, i.email, i.tills], ['paid', 50000, 'd@x.sa', 1]);
  await end(-2); assert.equal((await push(k, 0, [])).open, true); await end(-4); assert.equal((await push(k, 0, [])).refused, true);
  await call('admin_extend', { shop: s, add_months: 1, paid: 0, memo: '' }, boss); assert.ok((await info(s)).ends > Date.now() + 27 * day);
  assert.equal((await push(k, 0, [row('sales', { id: 'x', type: 'sale', ts: Date.now() }), row('sales', { id: 'y', type: 'quote', ts: Date.now() }), row('sales', { id: 'z', type: 'sale', ts: 5 })])).seq, 3); assert.equal((await info(s)).sales_30, 1);
  await end(null, true); assert.equal((await push(k, 3, [])).refused, true); assert.deepEqual((await pull(k, 0)).rows, []); await end(null, false); assert.equal((await pull(k, 0)).rows.length, 3);
  // The last day of a short month, not some day of the next one.
  await call('admin_shop', { shop: s, new_end: '2027-01-31T12:00:00Z', is_blocked: null }, boss); await call('admin_extend', { shop: s, add_months: 1, paid: 5000, memo: '' }, boss); assert.equal(new Date((await info(s)).ends).toISOString(), '2027-02-28T12:00:00.000Z');
  assert.equal((await call('admin_overview', {}, boss)).paid_30, 55000);
  for (const bad of [{ add_months: 0, paid: 0 }, { add_months: 1, paid: -1 }, { add_months: 1.5, paid: 0 }]) await assert.rejects(call('admin_extend', { shop: s, ...bad }, boss), /bad_value/);
  await call('admin_platform', { month: 9900, year: 99000, trial: 7, contact_to: '966500000000' }, boss); assert.deepEqual(await call('platform_info'), { month: 9900, year: 99000, trial: 7, contact: '966500000000', claimed: 1 });
});
test('other addresses and methods are refused', async () => {
  const f = (p, o) => worker.fetch(new Request(`https://x${p}`, o), { DB });
  assert.equal((await f('/api/cloud/platform_info')).status, 405); assert.equal((await f('/api/other', { method: 'POST' })).status, 404); assert.equal((await f('/api/cloud/sign_in', { method: 'POST', body: '{' })).status, 400);
  assert.equal((await f('/api/zatca/', { method: 'POST', body: '{"step":"x"}' })).status, 400);
});
