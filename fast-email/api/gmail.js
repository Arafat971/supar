// Shared Gmail addresses. Needs two environment variables: GMAIL_USER (a Gmail
// address used for nothing else) and GMAIL_APP_PASSWORD. Without them the site
// works as before and simply doesn't offer these addresses.

import { createMailbox } from '../server/mailbox.js';

export const maxDuration = 30;

const mailbox = createMailbox({
  user: process.env.GMAIL_USER,
  password: process.env.GMAIL_APP_PASSWORD,
});

const STATUS = { setup: 503, login: 503, offline: 502, busy: 429, expired: 410, gone: 404, large: 413 };
const NO_STORE = { 'Cache-Control': 'no-store' };
const json = (data, status = 200) => Response.json(data, { status, headers: NO_STORE });
const bytes = (data) =>
  new Response(data, { headers: { ...NO_STORE, 'Content-Type': 'application/octet-stream' } });

export async function GET() {
  return json({ status: await mailbox.status() });
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const { action, token = '', id = '' } = body || {};
  try {
    if (action === 'create') return json(await mailbox.create(request.headers.get('x-real-ip') || ''));
    if (action === 'list') return json({ messages: await mailbox.list(token) });
    if (action === 'read') return json(await mailbox.read(token, String(id)));
    if (action === 'source') return bytes(await mailbox.source(token, String(id)));
    if (action === 'file') return bytes(await mailbox.file(token, String(id), Number(body.file)));
    if (action === 'remove' && Array.isArray(body.ids)) {
      await mailbox.remove(token, body.ids.map(String));
      return json({ done: true });
    }
    return json({ error: 'invalid' }, 400);
  } catch (err) {
    if (!STATUS[err.code]) console.error(err);
    else if (err.code === 'offline' || err.code === 'login') console.error(err.code, err.message);
    return json({ error: err.code || 'server' }, STATUS[err.code] || 500);
  }
}
