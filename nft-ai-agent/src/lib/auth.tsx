// Authentication context.
//
// Supabase mode → real email/password auth (register, login, logout, password
// reset, session refresh). Roles come from the `profiles` table which is
// written only by a server trigger — clients can never assign themselves
// admin (enforced by RLS + trigger in supabase/schema.sql).
//
// Local demo mode → accounts stored in this browser only, clearly labelled.
// Demo passwords are salted-hashed with SHA-256 (still not real security —
// it is a UI demonstration, and the UI says so).

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Profile, Role } from './types';
import { nowIso, uid } from './format';
import { supabase, supabaseConfigured } from './supabase';
import { DEMO_CREDENTIALS } from './demoData';

const USERS_KEY = 'nftai:users_v1';
const SESSION_KEY = 'nftai:session_v1';

interface LocalUserRecord extends Profile {
  passwordHash: string;
  salt: string;
}

export interface AuthResult {
  ok: boolean;
  error?: string;
  info?: string;
}

interface AuthCtx {
  user: Profile | null;
  loading: boolean;
  mode: 'supabase' | 'local';
  error: string | null;
  signIn(email: string, password: string): Promise<AuthResult>;
  signUp(email: string, password: string, displayName: string): Promise<AuthResult>;
  signOut(): Promise<void>;
  requestPasswordReset(email: string): Promise<AuthResult>;
  updatePassword(newPassword: string): Promise<AuthResult>;
  updateProfile(patch: Pick<Profile, 'displayName' | 'bio' | 'avatarUrl'>): Promise<AuthResult>;
  quickDemoSignIn(which: 'admin' | 'user'): Promise<AuthResult>;
  clearError(): void;
}

const Ctx = createContext<AuthCtx | null>(null);

async function hashPassword(password: string, salt: string): Promise<string> {
  const raw = `${salt}:${password}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    /* fall through to the demo-only fallback hash */
  }
  // Demo-only fallback (FNV-1a). Not cryptographic — local UI demonstration.
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

function readLocalUsers(): LocalUserRecord[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) return JSON.parse(raw) as LocalUserRecord[];
  } catch {
    /* ignore corrupt storage */
  }
  return [];
}

function writeLocalUsers(users: LocalUserRecord[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

async function ensureSeededUsers(): Promise<void> {
  const users = readLocalUsers();
  if (users.length > 0) return;
  const mk = async (id: string, email: string, displayName: string, role: Role): Promise<LocalUserRecord> => {
    const salt = uid('s');
    return {
      id,
      email,
      displayName,
      role,
      status: 'active',
      createdAt: nowIso(),
      lastActiveAt: nowIso(),
      local: true,
      salt,
      passwordHash: await hashPassword(DEMO_CREDENTIALS.admin.password, salt),
    };
  };
  const admin = await mk('demo-admin', DEMO_CREDENTIALS.admin.email, 'Demo Administrator', 'admin');
  const user = await mk('demo-user', DEMO_CREDENTIALS.user.email, 'Demo Creator', 'user');
  writeLocalUsers([admin, user]);
}

function stripSecrets(u: LocalUserRecord): Profile {
  const { passwordHash: _h, salt: _s, ...profile } = u;
  return profile;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mode: 'supabase' | 'local' = supabaseConfigured ? 'supabase' : 'local';
  const mounted = useRef(true);

  /* ------------------------------ boot ------------------------------ */
  useEffect(() => {
    mounted.current = true;
    (async () => {
      try {
        if (supabase && supabaseConfigured) {
          const { data } = await supabase.auth.getSession();
          const session = data.session;
          if (session?.user) {
            const profile = await loadSupabaseProfile(session.user.id, session.user.email ?? '');
            if (mounted.current) setUser(profile);
          }
          const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
            if (!mounted.current) return;
            if (session?.user) {
              const profile = await loadSupabaseProfile(session.user.id, session.user.email ?? '');
              setUser(profile);
            } else {
              setUser(null);
            }
          });
          return () => sub.subscription.unsubscribe();
        }
        // Local mode
        await ensureSeededUsers();
        const id = localStorage.getItem(SESSION_KEY);
        if (id) {
          const found = readLocalUsers().find((u) => u.id === id);
          if (found) setUser(stripSecrets(found));
        }
      } finally {
        if (mounted.current) setLoading(false);
      }
    })();
    return () => {
      mounted.current = false;
    };
  }, []);

  async function loadSupabaseProfile(id: string, email: string): Promise<Profile> {
    try {
      const { data, error } = await supabase!.from('profiles').select('*').eq('id', id).maybeSingle();
      if (error) {
        return {
          id,
          email,
          displayName: email.split('@')[0] || 'Creator',
          role: 'user',
          status: 'active',
          createdAt: nowIso(),
        };
      }
      if (!data) {
        // Row may not exist yet (trigger not applied) — degrade gracefully.
        return {
          id,
          email,
          displayName: email.split('@')[0] || 'Creator',
          role: 'user',
          status: 'active',
          createdAt: nowIso(),
        };
      }
      return {
        id: data.id,
        email: data.email ?? email,
        displayName: data.display_name || email.split('@')[0] || 'Creator',
        role: data.role === 'admin' ? 'admin' : 'user',
        status: data.status === 'suspended' ? 'suspended' : 'active',
        avatarUrl: data.avatar_url ?? undefined,
        bio: data.bio ?? undefined,
        createdAt: data.created_at ?? nowIso(),
        lastActiveAt: data.updated_at ?? undefined,
      };
    } catch {
      return {
        id,
        email,
        displayName: email.split('@')[0] || 'Creator',
        role: 'user',
        status: 'active',
        createdAt: nowIso(),
      };
    }
  }

  /* ------------------------------ actions ------------------------------ */

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    setError(null);
    const mail = email.trim().toLowerCase();
    if (!mail.includes('@')) return { ok: false, error: 'Enter a valid email address.' };
    if (!password) return { ok: false, error: 'Password is required.' };

    if (supabase && supabaseConfigured) {
      const { data, error: err } = await supabase.auth.signInWithPassword({ email: mail, password });
      if (err) return { ok: false, error: humanAuthError(err.message) };
      if (!data.user) return { ok: false, error: 'Sign-in returned no user.' };
      const profile = await loadSupabaseProfile(data.user.id, data.user.email ?? mail);
      if (profile.status === 'suspended') {
        await supabase.auth.signOut();
        return { ok: false, error: 'This account is suspended. Contact an administrator.' };
      }
      setUser(profile);
      return { ok: true };
    }

    await ensureSeededUsers();
    const found = readLocalUsers().find((u) => u.email === mail);
    if (!found) return { ok: false, error: 'No local demo account with that email.' };
    const hash = await hashPassword(password, found.salt);
    if (hash !== found.passwordHash) return { ok: false, error: 'Incorrect password for this local demo account.' };
    if (found.status === 'suspended') return { ok: false, error: 'This demo account is suspended.' };
    found.lastActiveAt = nowIso();
    writeLocalUsers(readLocalUsers().map((u) => (u.id === found.id ? found : u)));
    localStorage.setItem(SESSION_KEY, found.id);
    setUser(stripSecrets(found));
    return { ok: true };
  }, []);

  const signUp = useCallback(async (email: string, password: string, displayName: string): Promise<AuthResult> => {
    setError(null);
    const mail = email.trim().toLowerCase();
    const name = displayName.trim();
    if (!mail.includes('@')) return { ok: false, error: 'Enter a valid email address.' };
    if (name.length < 2) return { ok: false, error: 'Display name must be at least 2 characters.' };
    if (password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };

    if (supabase && supabaseConfigured) {
      const { data, error: err } = await supabase.auth.signUp({
        email: mail,
        password,
        options: { data: { display_name: name } },
      });
      if (err) return { ok: false, error: humanAuthError(err.message) };
      if (data.session) {
        const profile = await loadSupabaseProfile(data.user?.id ?? '', mail);
        setUser(profile);
        return { ok: true, info: 'Account created and signed in.' };
      }
      return { ok: true, info: 'Account created. Check your email to confirm your address, then sign in.' };
    }

    // Local demo: role is ALWAYS 'user' — there is no client path to admin.
    await ensureSeededUsers();
    const users = readLocalUsers();
    if (users.some((u) => u.email === mail)) return { ok: false, error: 'A local demo account with that email already exists.' };
    const salt = uid('s');
    const record: LocalUserRecord = {
      id: uid('u'),
      email: mail,
      displayName: name,
      role: 'user',
      status: 'active',
      createdAt: nowIso(),
      lastActiveAt: nowIso(),
      local: true,
      salt,
      passwordHash: await hashPassword(password, salt),
    };
    writeLocalUsers([...users, record]);
    localStorage.setItem(SESSION_KEY, record.id);
    setUser(stripSecrets(record));
    return { ok: true, info: 'Local demo account created (stored in this browser only).' };
  }, []);

  const signOut = useCallback(async () => {
    if (supabase && supabaseConfigured) await supabase.auth.signOut();
    localStorage.removeItem(SESSION_KEY);
    setUser(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<AuthResult> => {
    const mail = email.trim().toLowerCase();
    if (!mail.includes('@')) return { ok: false, error: 'Enter a valid email address.' };
    if (supabase && supabaseConfigured) {
      const { error: err } = await supabase.auth.resetPasswordForEmail(mail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (err) return { ok: false, error: humanAuthError(err.message) };
      return { ok: true, info: 'Password reset email sent. Check your inbox (and spam folder).' };
    }
    await ensureSeededUsers();
    const exists = readLocalUsers().some((u) => u.email === mail);
    if (!exists) return { ok: false, error: 'No local demo account with that email.' };
    return {
      ok: true,
      info: 'Local demo mode: no email can be sent. Use the demo credentials shown on the sign-in card, or recreate a local account.',
    };
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<AuthResult> => {
    if (newPassword.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
    if (supabase && supabaseConfigured) {
      const { error: err } = await supabase.auth.updateUser({ password: newPassword });
      if (err) return { ok: false, error: humanAuthError(err.message) };
      return { ok: true, info: 'Password updated.' };
    }
    return { ok: false, error: 'Local demo mode cannot change passwords of other sessions. Sign in and manage the account in browser storage instead.' };
  }, []);

  const updateProfile = useCallback(
    async (patch: Pick<Profile, 'displayName' | 'bio' | 'avatarUrl'>): Promise<AuthResult> => {
      if (!user) return { ok: false, error: 'Not signed in.' };
      const displayName = patch.displayName?.trim();
      if (!displayName || displayName.length < 2) return { ok: false, error: 'Display name must be at least 2 characters.' };
      // NOTE: role/status are intentionally not part of patch — users can never
      // change their own role from this client.
      if (supabase && supabaseConfigured && !user.local) {
        const { error: err } = await supabase
          .from('profiles')
          .update({
            display_name: displayName,
            bio: patch.bio ?? null,
            avatar_url: patch.avatarUrl ?? null,
            updated_at: nowIso(),
          })
          .eq('id', user.id);
        if (err) return { ok: false, error: `Profile update failed: ${err.message}` };
        setUser({ ...user, ...patch, displayName });
        return { ok: true, info: 'Profile saved.' };
      }
      const users = readLocalUsers();
      const idx = users.findIndex((u) => u.id === user.id);
      if (idx >= 0) {
        users[idx] = { ...users[idx], ...patch, displayName, lastActiveAt: nowIso() };
        writeLocalUsers(users);
      }
      setUser({ ...user, ...patch, displayName });
      return { ok: true, info: 'Profile saved to browser storage (demo).' };
    },
    [user],
  );

  const quickDemoSignIn = useCallback(async (which: 'admin' | 'user'): Promise<AuthResult> => {
    if (supabase && supabaseConfigured) {
      const creds = DEMO_CREDENTIALS[which];
      return signIn(creds.email, creds.password);
    }
    return signIn(DEMO_CREDENTIALS[which].email, DEMO_CREDENTIALS[which].password);
  }, [signIn]);

  const value = useMemo<AuthCtx>(
    () => ({
      user,
      loading,
      mode,
      error,
      signIn,
      signUp,
      signOut,
      requestPasswordReset,
      updatePassword,
      updateProfile,
      quickDemoSignIn,
      clearError: () => setError(null),
    }),
    [user, loading, mode, error, signIn, signUp, signOut, requestPasswordReset, updatePassword, updateProfile, quickDemoSignIn],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function humanAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login')) return 'Incorrect email or password.';
  if (m.includes('email not confirmed')) return 'Email not confirmed yet. Check your inbox for the confirmation link.';
  if (m.includes('already registered')) return 'An account with this email already exists.';
  if (m.includes('rate limit')) return 'Too many attempts. Wait a moment and try again.';
  if (m.includes('password should be at least')) return 'Password must be at least 8 characters.';
  if (m.includes('signup disabled')) return 'Email sign-up is disabled on this Supabase project.';
  return msg;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
