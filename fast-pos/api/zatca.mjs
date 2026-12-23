// Passes one request at a time to ZATCA. Browsers cannot call ZATCA directly (no CORS).
// Nothing is stored or logged here: the device sends its own certificate and secret with each call.
const BASE = 'https://gw-fatoora.zatca.gov.sa/e-invoicing/';
const ENV = { sandbox: 'developer-portal', simulation: 'simulation', production: 'core' };
const STEP = {
  compliance: ['/compliance', b => ({ csr: b.csr })],
  check: ['/compliance/invoices', doc],
  production: ['/production/csids', b => ({ compliance_request_id: b.requestId })],
  report: ['/invoices/reporting/single', doc],
  clear: ['/invoices/clearance/single', doc],
};
function doc(b) { return { invoiceHash: b.hash, uuid: b.uuid, invoice: b.xml }; }
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function forward(b) {
  const [path, body] = STEP[b.step], h = { accept: 'application/json', 'accept-language': 'en', 'accept-version': 'V2', 'content-type': 'application/json' };
  if (b.step === 'compliance') h.OTP = b.otp; else h.authorization = `Basic ${btoa(`${b.token}:${b.secret}`)}`;
  if (b.step === 'report') h['clearance-status'] = '0';
  if (b.step === 'clear') h['clearance-status'] = '1';
  const r = await fetch(BASE + ENV[b.env] + path, { method: 'POST', headers: h, body: JSON.stringify(body(b)), signal: AbortSignal.timeout(25000), redirect: 'manual' });
  const text = await r.text(); let json;
  try { json = JSON.parse(text); } catch { json = { message: text.slice(0, 300) }; }
  return { status: r.status, body: json };
}

export async function POST(request) {
  const o = request.headers.get('origin');
  if (o && new URL(o).host !== request.headers.get('host')) return reply(403, { error: 'origin' });
  const text = await request.text(); if (text.length > 1e6) return reply(413, { error: 'size' });
  let b; try { b = JSON.parse(text); } catch { return reply(400, { error: 'json' }); }
  if (!Object.hasOwn(ENV, b?.env ?? '') || !Object.hasOwn(STEP, b?.step ?? '')) return reply(400, { error: 'step' });
  if (b.step === 'compliance' ? !/^\d{6}$/.test(b.otp) || typeof b.csr !== 'string' : typeof b.token !== 'string' || typeof b.secret !== 'string') return reply(400, { error: 'fields' });
  try { return reply(200, await forward(b)); } catch { return reply(502, { error: 'unreachable' }); }
}
