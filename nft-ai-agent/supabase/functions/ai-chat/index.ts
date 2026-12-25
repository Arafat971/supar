// NFT AI AGENT — ai-chat edge function
// ----------------------------------------------------------------------------
// Server-side proxy for chat completions. The provider key lives ONLY in
// Supabase Edge Function secrets (AI_API_KEY) — never in the browser.
//
// Deploy:
//   supabase secrets set AI_API_KEY=sk-...   # optional AI_MODEL, AI_BASE_URL
//   supabase functions deploy ai-chat
//
// Behaviour:
//   * Requires a valid Supabase JWT (verify_jwt defaults to true).
//   * Validates category + message history strictly.
//   * Enforces a per-user daily request limit (AI_PER_USER_DAILY_LIMIT).
//   * Returns 503 { error: "AI provider not configured..." } when no key is
//     set — the client shows that message instead of faking a reply.

import { CORS_HEADERS, json, preflight, withCors } from '../_shared/cors.ts';

const CATEGORIES = new Set(['education', 'market', 'ideas', 'art', 'blockchain']);

const SYSTEM_PROMPTS: Record<string, string> = {
  education:
    'You are the NFT AI AGENT educator. Explain NFT concepts clearly and accurately. Never give financial advice or price predictions.',
  market:
    'You are the NFT AI AGENT market researcher. Explain market structure and data methodology. Never invent statistics, prices or volumes — if data is unavailable, say so explicitly. Not financial advice.',
  ideas:
    'You are the NFT AI AGENT collection ideation assistant. Help users brainstorm ORIGINAL collection concepts and traits. Never suggest copying existing copyrighted projects.',
  art:
    'You are the NFT AI ART prompt specialist. Produce original art prompts with style, light, palette and composition. Never reference or imitate specific copyrighted artworks or characters.',
  blockchain:
    'You are the NFT AI AGENT blockchain researcher. Explain chains, token standards and public data. Never request or handle private keys or seed phrases, and never initiate transactions.',
};

const SAFETY_FOOTER =
  'Constraints: no financial advice or guaranteed returns; no private keys or seed phrases; original content only; if you lack data, say the data is unavailable.';

interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

async function handle(req: Request): Promise<Response> {
  const pre = preflight(req);
  if (pre) return pre;

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  // JWT is verified by the platform before the handler runs (verify_jwt=true).
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return json({ error: 'Missing authorization' }, 401);
  }

  const apiKey = Deno.env.get('AI_API_KEY');
  if (!apiKey) {
    return json(
      {
        error: 'AI provider not configured. Set the AI_API_KEY edge secret and redeploy — no simulated reply will be returned.',
        code: 'ai_not_configured',
      },
      503,
    );
  }

  let body: { category?: string; messages?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const category = typeof body.category === 'string' && CATEGORIES.has(body.category) ? body.category : 'education';

  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 20) {
    return json({ error: 'messages must be an array of 1–20 turns' }, 400);
  }

  const messages: ChatTurn[] = [];
  for (const m of body.messages) {
    const turn = m as { role?: unknown; content?: unknown };
    if (
      (turn.role !== 'user' && turn.role !== 'assistant') ||
      typeof turn.content !== 'string' ||
      turn.content.length === 0 ||
      turn.content.length > 8000
    ) {
      return json({ error: 'Invalid message turn (role/content)' }, 400);
    }
    messages.push({ role: turn.role, content: turn.content });
  }

  // Per-user daily limit (best-effort; service role optional).
  const perUserLimit = Number(Deno.env.get('AI_PER_USER_DAILY_LIMIT') ?? '50');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  if (serviceKey && supabaseUrl && perUserLimit > 0) {
    try {
      const jwt = authHeader.replace('Bearer ', '');
      const payload = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const userId: string | undefined = payload.sub;
      if (userId) {
        const today = new Date().toISOString().slice(0, 10);
        const check = await fetch(
          `${supabaseUrl}/rest/v1/api_usage?user_id=eq.${userId}&date=eq.${today}&select=requests`,
          { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
        );
        const rows = (await check.json()) as { requests: number }[];
        const used = rows.reduce((a, r) => a + Number(r.requests ?? 0), 0);
        if (used >= perUserLimit) {
          return json({ error: `Daily AI limit reached (${perUserLimit}). Try again tomorrow.` }, 429);
        }
        // Record usage (upsert) — best effort.
        await fetch(`${supabaseUrl}/rest/v1/api_usage`, {
          method: 'POST',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates',
          },
          body: JSON.stringify({
            user_id: userId,
            date: today,
            feature: `chat:${category}`,
            requests: 1,
          }),
        }).catch(() => undefined);
      }
    } catch {
      /* limit check is best-effort; never block on telemetry failure */
    }
  }

  const model = Deno.env.get('AI_MODEL') ?? 'gpt-4o-mini';
  const baseUrl = (Deno.env.get('AI_BASE_URL') ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  const maxTokens = Number(Deno.env.get('AI_MAX_RESPONSE_LENGTH') ?? '1200');
  const temperature = Number(Deno.env.get('AI_TEMPERATURE') ?? '0.7');

  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: `${SYSTEM_PROMPTS[category] ?? SYSTEM_PROMPTS.education}\n\n${SAFETY_FOOTER}` },
          ...messages,
        ],
      }),
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '');
      console.error('ai-chat provider error', upstream.status, detail.slice(0, 500));
      return json(
        { error: `AI provider returned ${upstream.status}. Check the AI_API_KEY and model name.` },
        502,
      );
    }

    const data = await upstream.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || content.length === 0) {
      return json({ error: 'AI provider returned an empty response' }, 502);
    }

    return json({
      content,
      model: data?.model ?? model,
      usage: data?.usage ?? null,
    });
  } catch (e) {
    console.error('ai-chat fetch failed', e);
    return json({ error: 'Could not reach the AI provider (network error).' }, 502);
  }
}

Deno.serve((req: Request) => withCors(req, handle(req)));
