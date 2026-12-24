// NFT AI AGENT — agent-scheduler edge function (maintenance cron)
// ----------------------------------------------------------------------------
// Jobs (all safe, non-financial, non-blockchain):
//   1) Recover tasks stuck in 'running' for > 24 h → mark failed with reason.
//   2) Aggregate yesterday's activity_logs per user into api_usage so the
//      admin Usage page shows real server-side counts (merge-duplicates).
//
// Deploy:
//   supabase secrets set AGENT_CRON_SECRET=...   # long random value
//   supabase functions deploy agent-scheduler --no-verify-jwt
//
// Schedule (SQL editor, requires pg_cron extension):
//   select cron.schedule('nft-agent-scheduler', '15 0 * * *', $sql$
//     select net.http_post(
//       url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/agent-scheduler',
//       headers := '{"Content-Type":"application/json","Authorization":"Bearer <ANON_KEY>","x-cron-secret":"<AGENT_CRON_SECRET>"}'::jsonb,
//       body    := '{}'::jsonb);
//   $sql$);
//
// Auth: the x-cron-secret header must match AGENT_CRON_SECRET
// (cron invocations carry no end-user JWT, hence --no-verify-jwt).

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

interface Env {
  serviceKey: string;
  supabaseUrl: string;
}

async function rest<T>(env: Env, path: string, init: RequestInit = {}): Promise<{ data: T | null; error: string | null }> {
  try {
    const res = await fetch(`${env.supabaseUrl}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: env.serviceKey,
        Authorization: `Bearer ${env.serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return { data: null, error: `${res.status}: ${text.slice(0, 300)}` };
    }
    const data = (await res.json().catch(() => null)) as T;
    return { data, error: null };
  } catch (e) {
    return { data: null, error: e instanceof Error ? e.message : String(e) };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const secret = Deno.env.get('AGENT_CRON_SECRET');
  if (!secret) {
    return json(
      { error: 'Scheduler not configured. Set the AGENT_CRON_SECRET edge secret.', code: 'scheduler_not_configured' },
      503,
    );
  }
  if (req.headers.get('x-cron-secret') !== secret) {
    return json({ error: 'Invalid cron secret' }, 401);
  }

  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  if (!serviceKey || !supabaseUrl) {
    return json({ error: 'Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in function env' }, 503);
  }
  const env: Env = { serviceKey, supabaseUrl };

  const jobs: Record<string, unknown> = {};
  const errors: string[] = [];

  // Job 1 — recover tasks with no heartbeat for over 24 hours.
  {
    const cutoff = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data, error } = await rest<Record<string, unknown>[]>(
      env,
      `agent_tasks?status=eq.running&updated_at=lt.${cutoff}&select=id`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          status: 'failed',
          error: 'Scheduler: no heartbeat for over 24 hours — marked failed.',
          finished_at: new Date().toISOString(),
        }),
      },
    );
    if (error) errors.push(`stuck_tasks: ${error}`);
    else jobs['stuck_tasks_recovered'] = data?.length ?? 0;
  }

  // Job 2 — roll up yesterday's activity per user (demo scale; cap 1000 rows).
  {
    const yesterday = new Date(Date.now() - 24 * 3600 * 1000).toISOString().slice(0, 10);
    const since = `${yesterday}T00:00:00.000Z`;
    const { data: rows, error } = await rest<{ user_id: string | null }[]>(
      env,
      `activity_logs?created_at=gte.${since}&select=user_id&limit=1000`,
    );
    if (error) {
      errors.push(`activity_read: ${error}`);
    } else {
      const counts = new Map<string, number>();
      for (const r of rows ?? []) {
        if (!r.user_id) continue;
        counts.set(r.user_id, (counts.get(r.user_id) ?? 0) + 1);
      }
      const payload = [...counts.entries()].map(([user_id, requests]) => ({
        user_id,
        date: yesterday,
        feature: 'daily-activity',
        requests,
      }));
      if (payload.length > 0) {
        const up = await rest<unknown>(env, 'api_usage', {
          method: 'POST',
          headers: { Prefer: 'resolution=merge-duplicates' },
          body: JSON.stringify(payload),
        });
        if (up.error) errors.push(`usage_upsert: ${up.error}`);
        else jobs['usage_rollup_users'] = payload.length;
      } else {
        jobs['usage_rollup_users'] = 0;
      }
    }
  }

  return json(
    { ok: errors.length === 0, ran_at: new Date().toISOString(), jobs, ...(errors.length ? { errors } : {}) },
    errors.length ? 207 : 200,
  );
});
