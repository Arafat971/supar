// A stand-in for Supabase on this computer: the real schema.sql in PGlite, behind the few addresses the app calls.
// Run it with the app to try the online parts without a database:  npm i --no-save @electric-sql/pglite && node tests/local-cloud.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const root = new URL('../', import.meta.url).pathname;
export async function database() {
  const { PGlite } = await import(process.env.PGLITE || '@electric-sql/pglite');
  const pg = new PGlite();
  await pg.exec(`create role anon; create role authenticated; create schema auth; create table auth.users (id uuid primary key, email text unique);
    create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid $$;
    grant usage on schema auth, public to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated; alter default privileges in schema public grant execute on functions to anon, authenticated;`);
  await pg.exec(fs.readFileSync(`${root}db/schema.sql`, 'utf8'));
  /** Calls a function the way PostgREST does: named arguments, as anon or as the signed-in user. */
  const rpc = (name, args = {}, user = null) => pg.transaction(async tx => {
    if (!/^\w+$/.test(name)) throw new Error('name');
    await tx.query("select set_config('request.jwt.claims', $1, true)", [user ? JSON.stringify({ sub: user }) : '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    const k = Object.keys(args), r = await tx.query(`select to_json(public.${name}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')})) as v`, k.map(x => (args[x] && typeof args[x] === 'object' ? JSON.stringify(args[x]) : args[x])));
    return r.rows[0].v;
  });
  return { pg, rpc };
}

export async function serve(port, { api } = {}) {
  const { pg, rpc } = await database(), users = new Map(), tokens = new Map(), log = [];
  const TYPE = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
  const session = u => { const t = randomUUID(); tokens.set(t, u.id); return { access_token: t, user: { id: u.id, email: u.email } }; };
  const s = http.createServer(async (q, r) => {
    const url = new URL(q.url, 'http://x'), send = (c, b) => r.writeHead(c, { 'content-type': 'application/json' }).end(JSON.stringify(b));
    let text = ''; for await (const c of q) text += c;
    const body = q.method === 'GET' ? {} : JSON.parse(text || '{}'), user = tokens.get((q.headers.authorization || '').replace('Bearer ', '')) || null;
    try {
      if (url.pathname === '/cloud/auth/v1/signup') {
        if (users.has(body.email)) return send(422, { error_code: 'user_already_exists', msg: 'User already registered' });
        const u = { id: randomUUID(), email: body.email, password: body.password }; users.set(u.email, u);
        await pg.query('insert into auth.users values ($1, $2)', [u.id, u.email]); return send(200, session(u));
      }
      if (url.pathname === '/cloud/auth/v1/token') { const u = users.get(body.email); return u?.password === body.password ? send(200, session(u)) : send(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }); }
      if (url.pathname.startsWith('/cloud/rest/v1/rpc/')) {
        const name = url.pathname.split('/').pop(); log.push(name);
        try { const v = await rpc(name, body, user); return v === null || v === '' ? r.writeHead(204).end() : send(200, v); } catch (e) { return send(e.code === '28000' || e.code === '42501' ? 403 : 400, { code: e.code, message: e.message }); }
      }
      if (url.pathname === '/api/zatca/' && api) { const x = await api(body); return send(200, x); }
      let f = path.join(root, decodeURIComponent(url.pathname)); if (f.endsWith('/')) f += 'index.html';
      if (url.pathname === '/app/js/config.js') return r.writeHead(200, { 'content-type': TYPE.js }).end("export const CLOUD = { url: `${location.origin}/cloud`, key: 'local' };");
      if (!f.startsWith(root) || !fs.existsSync(f)) return send(404, {});
      r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(fs.readFileSync(f));
    } catch (e) { console.error(e); send(500, { message: e.message }); }
  });
  await new Promise(ok => s.listen(port, '0.0.0.0', ok));
  return { s, pg, rpc, users, log };
}
if (process.argv[1] === new URL(import.meta.url).pathname) { const p = Number(process.env.PORT) || 4180; await serve(p); console.log(`http://localhost:${p}/app/`); }
