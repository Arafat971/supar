// Sign in / register / forgot password — real Supabase Auth when configured,
// clearly-labelled local demo mode otherwise. Includes a client-side attempt
// cooldown (Supabase enforces its own server-side limits too).

import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { supabaseConfigured } from '../lib/supabase';
import { Button, Card, ErrorNote, Field, Icon, InfoNote, Input, cx } from '../components/ui';
import { DEMO_CREDENTIALS } from '../lib/demoData';
import { useLang } from '../i18n';

type Mode = 'signin' | 'signup' | 'forgot';

const MAX_ATTEMPTS = 5;
const COOLDOWN_SECONDS = 30;

export default function AuthPage() {
  const { user, loading, signIn, signUp, requestPasswordReset, quickDemoSignIn, error, clearError } = useAuth();
  const { t, lang, setLang } = useLang();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [fails, setFails] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const nav = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const next = location.state?.from || '/';

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  if (!loading && user) return <Navigate to={next} replace />;

  const err = localError || error;
  const locked = cooldown > 0;
  const setMode2 = (m: Mode) => {
    setMode(m);
    setLocalError(null);
    setInfo(null);
    clearError();
  };

  function noteFailure(message: string) {
    setLocalError(message);
    setFails((f) => {
      const n = f + 1;
      if (n >= MAX_ATTEMPTS) {
        setCooldown(COOLDOWN_SECONDS);
        return 0;
      }
      return n;
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (locked) return;
    setLocalError(null);
    setInfo(null);
    clearError();
    setBusy(true);
    try {
      if (mode === 'signin') {
        const res = await signIn(email, password);
        if (!res.ok) noteFailure(res.error ?? 'Sign in failed.');
        else {
          setFails(0);
          nav(next, { replace: true });
        }
      } else if (mode === 'signup') {
        const res = await signUp(email, password, name);
        if (!res.ok) noteFailure(res.error ?? 'Registration failed.');
        else if (res.info && !user) {
          setInfo(res.info);
          setMode('signin');
        } else nav(next, { replace: true });
      } else {
        const res = await requestPasswordReset(email);
        if (!res.ok) noteFailure(res.error ?? 'Request failed.');
        else setInfo(res.info ?? 'Reset email sent.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function demoSignIn(which: 'admin' | 'user') {
    setBusy(true);
    setLocalError(null);
    try {
      const res = await quickDemoSignIn(which);
      if (!res.ok) setLocalError(res.error ?? 'Demo sign in failed.');
      else nav(next, { replace: true });
    } finally {
      setBusy(false);
    }
  }

  const bullets = [
    'Dashboard with your real saved records (or labelled demo data)',
    'AI assistant with conversation history and categories',
    'Creator studio: prompts, traits, metadata export',
    'Market research with honest sources — no invented prices',
    'Agent automation with approvals and execution logs',
  ];

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <div className="relative hidden overflow-hidden border-r border-white/[0.07] bg-ink-900 lg:flex lg:flex-col lg:justify-between lg:p-10 rtl:border-l rtl:border-r-0">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-neon-purple/25 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-electric/15 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-neon-purple via-neon-blue to-electric-deep">
            <Icon name="spark" size={22} className="text-white" />
          </div>
          <div>
            <div className="font-display text-lg font-bold text-white">NFT AI AGENT</div>
            <div className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-electric/80">{t('AI Workspace')}</div>
          </div>
        </div>
        <div className="relative max-w-lg">
          <h1 className="font-display text-4xl font-bold leading-[1.1] text-white xl:text-5xl">
            {t('Research, create and organize')} <span className="grad-text">NFT projects</span>{' '}
            {t('with an AI-assisted workspace.')}
          </h1>
          <ul className="mt-7 space-y-3.5 text-[14.5px] text-white/65">
            {bullets.map((b) => (
              <li key={b} className="flex gap-2.5 rtl:flex-row-reverse">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-electric/15 text-electric">
                  <Icon name="check" size={12} strokeWidth={2.6} />
                </span>
                <span className="rtl:text-right">{t(b)}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-[12px] text-white/40">
          {t('Educational workspace · demo figures are labelled · no wallets, keys, trades or financial advice.')}
        </p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fadeUp">
          <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-neon-purple via-neon-blue to-electric-deep">
                <Icon name="spark" size={20} className="text-white" />
              </div>
              <div className="font-display text-lg font-bold text-white">NFT AI AGENT</div>
            </div>
            <button
              onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
              aria-label={t('Language')}
              className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[12px] font-bold text-white/60 hover:bg-white/10 hover:text-white"
            >
              {lang === 'en' ? 'ع' : 'EN'}
            </button>
          </div>

          <div className="mb-5 flex gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {(
              [
                ['signin', t('Sign in')],
                ['signup', t('Create account')],
                ['forgot', t('Forgot password')],
              ] as [Mode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => setMode2(m)}
                className={cx(
                  'flex-1 rounded-lg px-3 py-2 text-[13px] font-bold transition-all',
                  mode === m ? 'bg-gradient-to-r from-neon-purple/80 to-neon-blue/80 text-white shadow' : 'text-white/50 hover:text-white',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {supabaseConfigured ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    {t('● Supabase connected')}
                  </span>
                  <span className="text-[11.5px] text-white/45">{t('Real email/password accounts')}</span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                    {t('◆ Local demo mode')}
                  </span>
                  <span className="text-[11.5px] text-white/45">{t('No backend configured')}</span>
                </>
              )}
            </div>

            {err && <div className="mb-4"><ErrorNote>{err}</ErrorNote></div>}
            {info && <div className="mb-4"><InfoNote>{info}</InfoNote></div>}
            {locked && (
              <div className="mb-4">
                <ErrorNote>{t('Too many attempts — try again in {s} seconds.').replace('{s}', String(cooldown))}</ErrorNote>
              </div>
            )}

            <form onSubmit={submit} className="space-y-4">
              {mode === 'signup' && (
                <Field label={t('Display name')}>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Your name')} autoComplete="name" required minLength={2} />
                </Field>
              )}
              <Field label={t('Email address')}>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </Field>
              {mode !== 'forgot' && (
                <Field label={t('Password')} hint={mode === 'signup' ? t('At least 8 characters.') : undefined}>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={mode === 'signup' ? 8 : 1}
                  />
                </Field>
              )}
              <Button type="submit" loading={busy} disabled={locked} className="w-full" size="lg">
                {mode === 'signin' ? t('Sign in') : mode === 'signup' ? t('Create account') : t('Send reset email')}
              </Button>
            </form>

            {!supabaseConfigured && mode === 'signin' && (
              <div className="mt-5 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3.5">
                <div className="mb-2 text-[11.5px] font-bold uppercase tracking-wider text-amber-300">
                  {t('◆ Demo access (this browser only)')}
                </div>
                <p className="mb-2.5 text-[12px] leading-relaxed text-white/55">
                  {t('No email can be sent and no server exists in this mode. Accounts live in browser storage only.')}
                </p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button variant="ghost" size="sm" onClick={() => demoSignIn('user')} disabled={busy} className="flex-1">
                    {t('Continue as demo user')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => demoSignIn('admin')} disabled={busy} className="flex-1">
                    {t('Continue as demo admin')}
                  </Button>
                </div>
                <p className="mt-2.5 font-mono text-[11px] text-white/40">
                  {DEMO_CREDENTIALS.user.email} · {DEMO_CREDENTIALS.user.password}
                </p>
              </div>
            )}
          </Card>

          <p className="mt-4 text-center text-[11.5px] leading-relaxed text-white/35">
            {t('By continuing you agree this is an educational demo workspace. No private keys or seed phrases are ever requested or stored.')}
          </p>
          <p className="mt-3 flex items-center justify-center gap-3 text-[11.5px] text-white/35">
            <Link to="/privacy" className="underline transition-colors hover:text-white/70">
              {t('Privacy Policy')}
            </Link>
            <span aria-hidden>·</span>
            <Link to="/terms" className="underline transition-colors hover:text-white/70">
              {t('Terms of Service')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
