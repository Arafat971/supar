// The Cloudflare Worker: /api/cloud/<function> is the online database, /api/zatca/ passes requests to ZATCA.
// Everything else is a file of this folder and is served without running this code (see wrangler.jsonc).
import { run, CloudError } from './cloud.mjs';
import { POST as zatca } from '../api/zatca.mjs';

const reply = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname, name = path.match(/^\/api\/cloud\/(\w+)$/)?.[1];
    if (!name && !/^\/api\/zatca\/?$/.test(path)) return reply(404, { error: 'not_found' });
    if (request.method !== 'POST') return reply(405, { error: 'method' });
    if (!name) return zatca(request);
    try {
      const body = await request.text(); if (body.length > 25e5) throw new CloudError('too_much', 413);
      let a; try { a = JSON.parse(body || '{}'); } catch { throw new CloudError('bad_value'); }
      return reply(200, await run(env.DB, name, a, { token: (request.headers.get('authorization') || '').replace('Bearer ', ''), ip: request.headers.get('cf-connecting-ip') }));
    } catch (e) {
      if (e instanceof CloudError) return reply(e.status, { error: e.code });
      if (/constraint|malformed JSON/i.test(e.message)) return reply(400, { error: 'bad_record' });
      console.error(name, e.message); return reply(500, { error: 'server' });
    }
  },
};
