// NFT AI AGENT — generate-artwork edge function
// ----------------------------------------------------------------------------
// Server-side image generation proxy. IMAGE_API_KEY stays in Edge secrets.
//
// Deploy:
//   supabase secrets set IMAGE_API_KEY=...   # optional IMAGE_MODEL, IMAGE_BASE_URL
//   supabase functions deploy generate-artwork
//
// If no key is configured the function returns 503 with a clear message —
// the client NEVER fabricates a generated image.

import { CORS_HEADERS, json, preflight, withCors } from '../_shared/cors.ts';

const MAX_PROMPT = 2000;

async function handle(req: Request): Promise<Response> {
  const pre = preflight(req);
  if (pre) return pre;

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return json({ error: 'Missing authorization' }, 401);
  }

  const apiKey = Deno.env.get('IMAGE_API_KEY');
  if (!apiKey) {
    return json(
      {
        error:
          'Image generation API not configured. Set the IMAGE_API_KEY edge secret and redeploy — this app will not fake generated images.',
        code: 'image_not_configured',
      },
      503,
    );
  }

  let body: { prompt?: unknown; style?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, MAX_PROMPT) : '';
  const style = typeof body.style === 'string' ? body.style.trim().slice(0, 80) : '';
  if (prompt.length < 10) {
    return json({ error: 'prompt must be at least 10 characters' }, 400);
  }

  const model = Deno.env.get('IMAGE_MODEL') ?? 'gpt-image-1';
  const baseUrl = (Deno.env.get('IMAGE_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  const size = Deno.env.get('IMAGE_SIZE') ?? '1024x1024';

  try {
    const upstream = await fetch(`${baseUrl}/images/generations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        prompt: `${prompt}${style ? ` Style: ${style}.` : ''} Original design, no copyrighted characters.`,
        n: 1,
        size,
      }),
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '');
      console.error('generate-artwork provider error', upstream.status, detail.slice(0, 500));
      return json({ error: `Image provider returned ${upstream.status}. Check IMAGE_API_KEY and model.` }, 502);
    }

    const data = await upstream.json();
    const b64 = data?.data?.[0]?.b64_json;
    const url = data?.data?.[0]?.url;
    if (typeof b64 === 'string') {
      return json({ image: `data:image/png;base64,${b64}`, model });
    }
    if (typeof url === 'string') {
      return json({ image: url, model });
    }
    return json({ error: 'Image provider returned no image data' }, 502);
  } catch (e) {
    console.error('generate-artwork fetch failed', e);
    return json({ error: 'Could not reach the image provider (network error).' }, 502);
  }
}

Deno.serve((req: Request) => withCors(req, handle(req)));
