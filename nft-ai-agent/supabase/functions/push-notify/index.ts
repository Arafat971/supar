// NFT AI AGENT — push-notify edge function (daily workspace digest)
// ----------------------------------------------------------------------------
// Sends honest, count-based push notifications through the Expo Push API
// (https://exp.host/--/api/v2/push/send — no provider key required).
// Content is derived from the user's OWN saved records; nothing is invented.
//
// Behaviour:
//   * Guards with x-cron-secret = AGENT_CRON_SECRET (same secret as
//     agent-scheduler). Deploy with --no-verify-jwt (cron has no user JWT).
//   * Respects per-user prefs stored at platform_settings key
//     'notifications_<uid>' (reportReady / savedUpdates / announcements).
//     Missing prefs → reportReady + announcements on, savedUpdates off.
//   * Removes tokens Expo reports as DeviceNotRegistered (honest cleanup).
//   * Caps: 500 tokens read, 100 users notified per run (demo scale).
//
// Schedule (SQL editor, requires pg_cron):
//   select cron.schedule('nft-push-digest', '30 8 * * *', $sql$
//     select net.http_post(
//       url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/push-notify',
//       headers := '{"Content-Type":"application/json","Authorization":"Bearer <ANON_KEY>","x-cron-secret":"<AGENT_CRON_SECRET>"}'::jsonb,
//       body    := '{}'::jsonb);
//   $sql$);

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

interface TokenRow {
  user_id: string;
  token: string;
}

interface Prefs {
  reportReady: boolean;
  announcements: boolean;
  savedUpdates: boolean;
}

const DEFAULT_PREFS: Prefs = { reportReady: true, announcements: true, savedUpdates: false };

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const secret = Deno.env.get('AGENT_CRON_SECRET');
  if (!secret) {
    return json(
      { error: 'Push sender not configured. Set the AGENT_CRON_SECRET edge secret.', code: 'push_not_configured' },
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

  const since24h = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const errors: string[] = [];
  let sent = 0;
  let skipped = 0;
  let removedTokens = 0;

  const { data: tokens, error: tokErr } = await rest<TokenRow[]>(
    env,
    'push_tokens?select=user_id,token&limit=500',
  );
  if (tokErr) return json({ error: `push_tokens read failed: ${tokErr}` }, 500);

  const byUser = new Map<string, string[]>();
  for (const t of tokens ?? []) {
    const list = byUser.get(t.user_id) ?? [];
    list.push(t.token);
    byUser.set(t.user_id, list);
  }

  const users = [...byUser.entries()].slice(0, 100);
  const deadTokens: string[] = [];

  for (const [userId, userTokens] of users) {
    try {
      // Per-user notification preferences (own key only).
      let prefs = DEFAULT_PREFS;
      const prefRes = await rest<{ value: Prefs }[]>(
        env,
        `platform_settings?select=value&key=eq.notifications_${userId}`,
      );
      if (prefRes.data?.[0]?.value) prefs = { ...DEFAULT_PREFS, ...prefRes.data[0].value };

      // Real counts from the user's own rows (RLS bypassed via service role).
      const [art, rep] = await Promise.all([
        rest<unknown[]>(env, `artworks?select=id&user_id=eq.${userId}&created_at=gte.${since24h}&limit=1000`),
        rest<unknown[]>(env, `research_reports?select=id&user_id=eq.${userId}&created_at=gte.${since24h}&limit=1000`),
      ]);
      const artworkCount = art.data?.length ?? 0;
      const reportCount = rep.data?.length ?? 0;

      const parts: string[] = [];
      if (prefs.savedUpdates && artworkCount > 0) parts.push(`${artworkCount} new artwork${artworkCount === 1 ? '' : 's'}`);
      if (prefs.reportReady && reportCount > 0) parts.push(`${reportCount} new research report${reportCount === 1 ? '' : 's'}`);
      if (parts.length === 0) {
        skipped++;
        continue;
      }

      const body = `${parts.join(' and ')} in your workspace in the last 24 hours.`;
      const pushRes = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: userTokens.map((to) => ({
            to,
            title: 'NFT AI AGENT — daily digest',
            body,
            sound: 'default',
            data: { path: '/' },
          })),
        }),
      });
      const pushData = (await pushRes.json().catch(() => null)) as
        | { data?: { status?: string; details?: { error?: string } }[] }
        | null;
      if (pushData?.data) {
        for (let i = 0; i < pushData.data.length; i++) {
          const item = pushData.data[i];
          if (item?.details?.error === 'DeviceNotRegistered') deadTokens.push(userTokens[i]);
        }
        if (pushData.data.some((d) => d?.status === 'ok')) sent++;
        else skipped++;
      } else {
        errors.push(`expo_push: unexpected response for user ${userId}`);
      }
    } catch (e) {
      errors.push(`user ${userId}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // Remove tokens the Expo API reports as unregistered.
  for (const token of deadTokens) {
    const del = await rest<unknown>(env, `push_tokens?token=eq.${encodeURIComponent(token)}`, { method: 'DELETE' });
    if (!del.error) removedTokens++;
  }

  return json(
    {
      ok: errors.length === 0,
      ran_at: new Date().toISOString(),
      users_total: byUser.size,
      users_notified: sent,
      users_skipped: skipped,
      tokens_removed: removedTokens,
      ...(errors.length ? { errors: errors.slice(0, 10) } : {}),
    },
    errors.length ? 207 : 200,
  );
});
