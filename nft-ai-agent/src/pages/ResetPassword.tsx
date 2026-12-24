// Password reset (Supabase recovery flow → set a new password).

import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { supabaseConfigured } from '../lib/supabase';
import { Button, Card, ErrorNote, Field, Icon, InfoNote, Input } from '../components/ui';

export default function ResetPasswordPage() {
  const { user, updatePassword, loading } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const nav = useNavigate();

  const signedIn = Boolean(user);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await updatePassword(password);
      if (!res.ok) setError(res.error ?? 'Password update failed.');
      else {
        setInfo(res.info ?? 'Password updated.');
        setTimeout(() => nav(signedIn ? '/' : '/auth', { replace: true }), 1200);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!loading && !supabaseConfigured) {
    return (
      <div className="grid min-h-screen place-items-center px-4">
        <Card className="w-full max-w-md p-6 text-center">
          <div className="mb-3 text-3xl">🔑</div>
          <h1 className="font-display text-lg font-bold text-white">Password reset</h1>
          <p className="mt-2 text-sm leading-relaxed text-white/55">
            Email-based password reset requires Supabase Auth. This environment runs in local demo mode — use the demo
            credentials on the sign-in screen instead.
          </p>
          <Link to="/auth" className="mt-4 inline-block">
            <Button variant="primary">Back to sign in</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid min-h-screen place-items-center bg-ink-950 px-4">
      <div className="w-full max-w-md animate-fadeUp">
        <div className="mb-5 flex items-center justify-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-neon-purple via-neon-blue to-electric-deep">
            <Icon name="spark" size={20} className="text-white" />
          </div>
          <div className="font-display text-lg font-bold text-white">NFT AI AGENT</div>
        </div>
        <Card className="p-6">
          <h1 className="font-display text-lg font-bold text-white">Set a new password</h1>
          <p className="mt-1.5 text-[13px] text-white/50">
            {signedIn
              ? 'Choose a new password for your account.'
              : 'Open the link from your reset email, then choose a new password here.'}
          </p>
          {error && <div className="mt-4"><ErrorNote>{error}</ErrorNote></div>}
          {info && <div className="mt-4"><InfoNote>{info}</InfoNote></div>}
          <form onSubmit={submit} className="mt-5 space-y-4">
            <Field label="New password" hint="At least 8 characters.">
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            </Field>
            <Field label="Confirm password">
              <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
            </Field>
            <Button type="submit" loading={busy} className="w-full" size="lg">
              Update password
            </Button>
          </form>
          <Link to="/auth" className="mt-4 block text-center text-[13px] text-electric hover:underline">
            Back to sign in
          </Link>
        </Card>
      </div>
    </div>
  );
}
