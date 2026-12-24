// Shared CORS helpers for NFT AI AGENT edge functions.
// Origin control: set the ALLOWED_ORIGINS edge secret (comma-separated exact
// origins, e.g. "https://myapp.vercel.app,http://localhost:5173"). When unset,
// '*' is used (development default). withCors() applies the decision per
// request so preflight and actual responses always agree.

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function allowedOrigins(): string[] {
  return (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** CORS headers for one request, honouring the ALLOWED_ORIGINS allow-list. */
export function corsHeadersFor(req: Request): Record<string, string> {
  const base = {
    'Access-Control-Allow-Headers': CORS_HEADERS['Access-Control-Allow-Headers'],
    'Access-Control-Allow-Methods': CORS_HEADERS['Access-Control-Allow-Methods'],
  };
  const allowed = allowedOrigins();
  if (allowed.length === 0) return { ...base, 'Access-Control-Allow-Origin': '*' };
  const origin = req.headers.get('Origin');
  if (origin && allowed.includes(origin)) return { ...base, 'Access-Control-Allow-Origin': origin };
  return base; // no ACAO header → browser blocks the response
}

/** Wrap a handler response with the correct CORS headers for this request. */
export function withCors(req: Request, res: Response | Promise<Response>): Response | Promise<Response> {
  const apply = (r: Response): Response => {
    const headers = new Headers(r.headers);
    for (const [k, v] of Object.entries(corsHeadersFor(req))) headers.set(k, v);
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers });
  };
  return res instanceof Promise ? res.then(apply) : apply(res);
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

export function preflight(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  return null;
}
