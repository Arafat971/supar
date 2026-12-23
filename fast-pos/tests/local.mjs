// The whole site on this computer, without Cloudflare: server/worker.mjs with SQLite from Node in place of D1.
//   node tests/local.mjs   then open http://localhost:4180/     (nothing is kept; DB=file.sqlite keeps it)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import worker from '../server/worker.mjs';

const root = new URL('../', import.meta.url).pathname;
/** The part of the D1 interface that server/cloud.mjs uses. */
export function d1(file = ':memory:') {
  const sql = new DatabaseSync(file); sql.exec('pragma foreign_keys = on');
  const all = s => { const q = sql.prepare(s.q); return { results: q.all(...s.v).map(r => ({ ...r })), meta: { size_after: sql.prepare('select page_count * page_size n from pragma_page_count, pragma_page_size').get().n } }; };
  const make = (q, v = []) => { const s = { q, v, bind: (...x) => make(q, x), all: async () => all(s), run: async () => all(s), first: async () => all(s).results[0] ?? null }; return s; };
  return { sql, prepare: q => make(q), batch: async l => { sql.exec('begin immediate'); try { const r = l.map(all); sql.exec('commit'); return r; } catch (e) { sql.exec('rollback'); throw e; } } };
}

const TYPE = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', webp: 'image/webp', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
export async function serve(port, { zatca, db = d1(process.env.DB) } = {}) {
  const s = http.createServer(async (q, r) => {
    const url = new URL(q.url, `http://${q.headers.host}`), send = (c, b) => r.writeHead(c, { 'content-type': 'application/json' }).end(JSON.stringify(b));
    if (url.pathname.startsWith('/api/')) {
      let body = ''; for await (const c of q) body += c;
      if (zatca && url.pathname.startsWith('/api/zatca')) return send(200, await zatca(JSON.parse(body)));
      const x = await worker.fetch(new Request(url, { method: q.method, headers: q.headers, ...(q.method === 'POST' ? { body } : {}) }), { DB: db });
      return r.writeHead(x.status, Object.fromEntries(x.headers)).end(await x.text());
    }
    let f = path.join(root, decodeURIComponent(url.pathname)); if (f.endsWith('/')) f += 'index.html';
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return send(404, {});
    r.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(fs.readFileSync(f));
  });
  await new Promise(ok => s.listen(port, '0.0.0.0', ok));
  return { s, db };
}
if (process.argv[1] === new URL(import.meta.url).pathname) { const p = Number(process.env.PORT) || 4180; await serve(p); console.log(`http://localhost:${p}/app/`); }
