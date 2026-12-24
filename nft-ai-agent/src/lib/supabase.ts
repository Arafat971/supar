// Supabase client — only created when publishable environment variables exist.
// Secrets (AI / image / market provider keys) must NEVER live here; they belong
// in Supabase Edge Function secrets on the server.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const supabaseConfigured = Boolean(
  url && anonKey && /^https?:\/\//.test(url) && anonKey.length > 20,
);

export const supabase: SupabaseClient | null = supabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export interface ConnectionCheck {
  ok: boolean;
  message: string;
  checkedAt: string;
  session: 'active' | 'anonymous' | 'n/a';
}

/**
 * Read-only connection verification: a tiny RLS-safe probe plus session state.
 * Never writes anything and never exposes secrets.
 */
export async function checkSupabaseConnection(): Promise<ConnectionCheck> {
  const checkedAt = new Date().toISOString();
  if (!supabase) {
    return {
      ok: false,
      checkedAt,
      session: 'n/a',
      message:
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env (publishable/anon key only), then restart the dev server.',
    };
  }
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData.session ? 'active' : 'anonymous';
    const { error } = await supabase.from('profiles').select('id').limit(1);
    if (error) {
      // Distinguish "schema not applied yet" from "network/auth broken".
      if (error.code === '42P01' || /does not exist|schema cache/i.test(error.message)) {
        return {
          ok: false,
          checkedAt,
          session,
          message: `Connected to Supabase, but the NFT AI AGENT tables are missing (${error.code ?? 'no code'}). Apply nft-ai-agent/supabase/schema.sql in the SQL editor, then re-check.`,
        };
      }
      return { ok: false, checkedAt, session, message: `Query failed: ${error.message}` };
    }
    return {
      ok: true,
      checkedAt,
      session,
      message: `Connected. profiles table reachable (RLS enforced${session === 'active' ? ', session active' : ', anonymous'}).`,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, checkedAt, session: 'n/a', message: `Connection error: ${msg}` };
  }
}

/** Edge-function invocation helper with consistent error surfacing. */
export async function invokeEdge<T = unknown>(
  name: string,
  body: unknown,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status?: number }> {
  if (!supabase) return { ok: false, error: 'Supabase is not configured.' };
  try {
    const { data, error } = await supabase.functions.invoke(name, { body: body as Record<string, unknown> });
    if (error) {
      const anyErr = error as { context?: Response; message?: string };
      let detail = anyErr.message || 'Edge function call failed';
      try {
        const res: Response | undefined = anyErr.context;
        if (res) {
          const text = await res.text();
          if (text) {
            try {
              const json = JSON.parse(text) as { error?: string; message?: string };
              detail = json.error || json.message || text;
            } catch {
              detail = text;
            }
          }
        }
      } catch {
        /* keep default detail */
      }
      return { ok: false, error: detail, status: anyErr.context?.status };
    }
    return { ok: true, data: data as T };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
