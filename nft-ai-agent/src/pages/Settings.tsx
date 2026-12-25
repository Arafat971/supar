// Settings — profile, Supabase connection check, notifications, appearance,
// data & privacy (export / reset), account actions.

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useApp } from '../lib/store';
import { checkSupabaseConnection, supabaseConfigured, type ConnectionCheck } from '../lib/supabase';
import { downloadCsv, downloadFile } from '../lib/csv';
import {
  Badge,
  Button,
  Card,
  ErrorNote,
  Field,
  Icon,
  InfoNote,
  Input,
  SectionHeader,
  Select,
  Tabs,
  Textarea,
  Toggle,
  useConfirm,
  useToast,
} from '../components/ui';

export default function Settings() {
  const { user, updateProfile, signOut, updatePassword, mode } = useAuth();
  const { data, saveNotifications, exportAll, resetDemoData, log } = useApp();
  const toast = useToast();
  const confirm = useConfirm();
  const nav = useNavigate();

  const [tab, setTab] = useState('profile');
  const [name, setName] = useState(user?.displayName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatar, setAvatar] = useState(user?.avatarUrl ?? '');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<ConnectionCheck | null>(null);
  const [checking, setChecking] = useState(false);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await updateProfile({ displayName: name, bio, avatarUrl: avatar || undefined });
      if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
      else toast(res.info ?? 'Profile saved.', 'success');
    } finally {
      setBusy(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await updatePassword(pw);
      if (!res.ok) toast(res.error ?? 'Password change failed.', 'error');
      else {
        toast(res.info ?? 'Password updated.', 'success');
        setPw('');
      }
    } finally {
      setBusy(false);
    }
  }

  async function runCheck() {
    setChecking(true);
    try {
      const res = await checkSupabaseConnection();
      setCheck(res);
      log('Connection checked', res.ok ? 'Supabase OK' : res.message.slice(0, 120), res.ok ? 'success' : 'warn');
    } finally {
      setChecking(false);
    }
  }

  async function handleReset() {
    const ok = await confirm({
      title: 'Reset local demo data?',
      message: 'All local records (projects, artworks, chats, reports) will be replaced with the original synthetic demo seed. This cannot be undone.',
      confirmLabel: 'Reset data',
      danger: true,
    });
    if (!ok) return;
    const res = await resetDemoData();
    if (!res.ok) toast(res.error ?? 'Reset failed.', 'error');
    else toast(res.info ?? 'Demo data reset.', 'success');
  }

  const notif = data.notifications;

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Settings"
        sub="Profile, backend connection, notifications, appearance and your data."
        actions={
          <Button variant="ghost" onClick={async () => { await signOut(); nav('/auth'); }} icon={<Icon name="logout" size={14} />}>
            Sign out
          </Button>
        }
      />

      <Tabs
        items={[
          { key: 'profile', label: 'Profile', icon: '👤' },
          { key: 'connection', label: 'Connection', icon: '🔌' },
          { key: 'notifications', label: 'Notifications', icon: '🔔' },
          { key: 'appearance', label: 'Appearance', icon: '🎨' },
          { key: 'data', label: 'Data & privacy', icon: '🗄️' },
          { key: 'security', label: 'Security', icon: '🔒' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'profile' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Your profile" sub={`Signed in via ${mode === 'supabase' ? 'Supabase Auth' : 'local demo auth'}`} />
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-neon-purple to-electric-deep text-2xl font-black text-white">
                  {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : (user?.displayName ?? '?').slice(0, 1).toUpperCase()}
                </div>
                <div className="flex-1">
                  <Field label="Avatar URL or upload" hint="PNG/JPG/WEBP ≤ 1 MB (stored inline in demo mode)">
                    <Input
                      value={avatar}
                      onChange={(e) => setAvatar(e.target.value)}
                      placeholder="https://… or pick a file"
                    />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="mt-2 block w-full text-[12px] text-white/50 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-[12px] file:font-semibold file:text-white"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        if (f.size > 1024 * 1024) {
                          toast('Avatar must be under 1 MB.', 'error');
                          return;
                        }
                        const r = new FileReader();
                        r.onload = () => setAvatar(String(r.result));
                        r.readAsDataURL(f);
                      }}
                    />
                  </Field>
                </div>
              </div>
              <Field label="Display name">
                <Input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
              </Field>
              <Field label="Bio">
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell the workspace a bit about you…" />
              </Field>
              <div className="flex items-center gap-3">
                <Button type="submit" loading={busy}>
                  Save profile
                </Button>
                <span className="text-[12.5px] text-white/40">{user?.email}</span>
              </div>
            </form>
          </Card>

          <Card className="h-fit p-4 sm:p-5">
            <SectionHeader title="Account" />
            <dl className="space-y-3 text-[13.5px]">
              <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-3">
                <dt className="text-white/45">Role</dt>
                <dd>
                  <Badge tone={user?.role === 'admin' ? 'info' : 'muted'}>{user?.role}</Badge>
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-3">
                <dt className="text-white/45">Status</dt>
                <dd>
                  <Badge tone={user?.status === 'active' ? 'success' : 'error'}>{user?.status}</Badge>
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-b border-white/[0.06] pb-3">
                <dt className="text-white/45">Member since</dt>
                <dd className="text-white/75">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-white/45">Backend mode</dt>
                <dd className="text-white/75">{mode === 'supabase' ? 'Supabase (live)' : 'Local demo (browser storage)'}</dd>
              </div>
            </dl>
            <InfoNote>
              Roles are assigned server-side. There is no form here — or anywhere for regular users — that can promote
              an account to admin.
            </InfoNote>
            <form onSubmit={changePassword} className="mt-4 space-y-3 border-t border-white/[0.07] pt-4">
              <Field label="Change password" hint={mode === 'supabase' ? 'Updates your Supabase Auth password.' : 'Password changes require Supabase Auth.'}>
                <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (min 8 chars)" minLength={8} disabled={mode !== 'supabase'} />
              </Field>
              <Button type="submit" variant="ghost" disabled={mode !== 'supabase' || pw.length < 8}>
                Update password
              </Button>
            </form>
          </Card>
        </div>
      )}

      {tab === 'connection' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Supabase connection" sub="Read-only verification of your backend configuration" />
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge tone={supabaseConfigured ? 'live' : 'warn'}>{supabaseConfigured ? 'Env vars present' : 'Not configured'}</Badge>
                <span className="text-[12.5px] text-white/45">
                  {supabaseConfigured ? 'VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY detected' : 'No publishable key in environment'}
                </span>
              </div>
              <Button onClick={runCheck} loading={checking} icon={<Icon name="refresh" size={14} />}>
                Test connection
              </Button>
              {check && (
                <div className={check.ok ? 'text-[13px] text-emerald-300' : 'text-[13px] text-amber-300'}>
                  <div className="font-semibold">{check.ok ? '✓ Connected' : '✗ Not ready'}</div>
                  <div className="mt-1 text-white/60">{check.message}</div>
                  <div className="mt-1 text-[11.5px] text-white/40">Checked {new Date(check.checkedAt).toLocaleString()} · session: {check.session}</div>
                </div>
              )}
              <div className="rounded-xl border border-white/[0.07] bg-black/40 p-3.5 font-mono text-[12px] leading-relaxed text-white/55">
                <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-white/40">Setup</div>
                1. Copy <span className="text-electric">nft-ai-agent/.env.example</span> → <span className="text-electric">.env</span>
                <br />
                2. Fill project URL + anon/publishable key
                <br />
                3. Apply <span className="text-electric">supabase/schema.sql</span> in the SQL editor
                <br />
                4. Deploy edge functions (ai-chat, generate-artwork)
                <br />
                5. Click “Test connection” again
              </div>
            </div>
          </Card>
          <Card className="h-fit p-4 sm:p-5">
            <SectionHeader title="Integration status" />
            <ul className="space-y-3 text-[13.5px]">
              {[
                ['Authentication', supabaseConfigured ? 'Ready (email/password)' : 'Local demo only'],
                ['Database tables', supabaseConfigured ? 'Verify with Test connection' : 'Not connected'],
                ['Storage (artworks)', supabaseConfigured ? 'Requires bucket setup' : 'Local previews only'],
                ['AI chat function', 'Deploy ai-chat + provider key'],
                ['Image generation', 'Deploy generate-artwork + provider key'],
                ['Market data provider', 'Not connected — demo dataset shown'],
              ].map(([k, v]) => (
                <li key={k} className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-2.5">
                  <span className="text-white/50">{k}</span>
                  <span className="text-right font-semibold text-white/85">{v}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === 'notifications' && (
        <Card className="max-w-2xl p-4 sm:p-5">
          <SectionHeader title="Notification preferences" sub="Control what the platform would notify you about." />
          <div className="space-y-1">
            {(
              [
                ['reportReady', 'Research report ready', 'When a scheduled or generated report finishes.'],
                ['announcements', 'System announcements', 'Maintenance, feature releases and data-source changes.'],
                ['account', 'Account notifications', 'Security events like password changes and new sign-ins.'],
                ['savedUpdates', 'Saved project updates', 'Changes to collections and projects you follow.'],
                ['email', 'Email delivery', 'Requires SMTP configuration on the Supabase project.'],
              ] as const
            ).map(([key, label, desc]) => (
              <div key={key} className="flex items-start justify-between gap-4 border-b border-white/[0.06] py-3.5">
                <div>
                  <div className="text-[14px] font-semibold text-white">{label}</div>
                  <div className="text-[12.5px] text-white/45">{desc}</div>
                </div>
                <Toggle
                  checked={notif[key]}
                  label={label}
                  onChange={(v) => {
                    void saveNotifications({ [key]: v }).then((res) => {
                      if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
                      else toast('Preference saved.', 'success');
                    });
                  }}
                />
              </div>
            ))}
          </div>
          <InfoNote>Push notifications for mobile are prepared in the Expo app (see mobile/ and MOBILE_BUILD.md) and require a native build.</InfoNote>
        </Card>
      )}

      {tab === 'appearance' && (
        <Card className="max-w-2xl p-4 sm:p-5">
          <SectionHeader title="Appearance & language" />
          <div className="space-y-4">
            <Field label="Accent color" hint="Applies to highlights across the workspace.">
              <div className="flex flex-wrap gap-2">
                {['#a855f7', '#3b82f6', '#22d3ee', '#f472b6', '#34d399'].map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      document.documentElement.style.setProperty('--accent-demo', c);
                      toast('Accent preview applied (theme ships the purple/blue default).', 'info');
                    }}
                    aria-label={`Accent ${c}`}
                    className="h-9 w-9 rounded-xl border-2 border-white/20 transition-transform hover:scale-110"
                    style={{ background: c }}
                  />
                ))}
              </div>
            </Field>
            <Field label="Content language" hint="Site content language (admin-configured). Full Arabic UI translation is on the roadmap — see PRODUCTION_REVIEW.md.">
              <Select
                value={data.platform.language}
                disabled
                onChange={() => undefined}
              >
                <option value="en">English</option>
                <option value="ar">العربية (content fields ready, UI translation pending)</option>
              </Select>
            </Field>
            <Field label="Homepage hero text" hint="Shown on the dashboard welcome card.">
              <Input value={data.platform.homepageHero} disabled />
            </Field>
          </div>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Export your data" sub="Download everything this workspace stores about your usage." />
            <div className="space-y-3">
              <Button
                className="w-full justify-start"
                variant="ghost"
                onClick={() => {
                  downloadFile('nft-ai-agent-export.json', exportAll(), 'application/json');
                  toast('Export downloaded.', 'success');
                }}
                icon={<Icon name="download" size={15} />}
              >
                Download full JSON export
              </Button>
              <Button
                className="w-full justify-start"
                variant="ghost"
                onClick={() => {
                  downloadCsv(
                    'activities.csv',
                    ['time', 'action', 'detail', 'kind'],
                    data.activities.map((a) => [a.at, a.action, a.detail, a.kind]),
                  );
                  toast('Activity CSV downloaded.', 'success');
                }}
                icon={<Icon name="download" size={15} />}
              >
                Download activity log CSV
              </Button>
            </div>
            <p className="mt-3 text-[12px] text-white/45">
              In Supabase mode your rows live server-side under RLS; delete individual records from their pages, or
              request account deletion from an administrator.
            </p>
          </Card>
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Danger zone" />
            {mode === 'local' ? (
              <>
                <Button variant="danger" onClick={handleReset} className="w-full">
                  Reset local demo data
                </Button>
                <p className="mt-2.5 text-[12px] text-white/45">
                  Re-seeds the browser workspace with the original synthetic demo dataset.
                </p>
              </>
            ) : (
              <InfoNote tone="warn">
                Data reset is disabled in Supabase mode so live records are never wiped from the client. Delete records
                individually or contact an administrator.
              </InfoNote>
            )}
          </Card>
        </div>
      )}

      {tab === 'security' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Security posture" />
            <ul className="space-y-2.5 text-[13.5px] leading-relaxed text-white/65">
              {[
                'This app never asks for wallet addresses, private keys or seed phrases.',
                'No blockchain transactions, purchases or sales exist in the product.',
                'Provider API keys live only in server-side edge secrets — never in the browser.',
                'Row Level Security scopes every database row to its owner; admins use server-verified functions.',
                'Roles cannot be self-assigned: profile role changes are blocked by trigger + RPC checks.',
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <span className="mt-0.5 text-electric">✓</span>
                  {t}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Recent security-relevant activity" />
            <ul className="space-y-2.5">
              {data.activities
                .filter((a) => /sign|role|status|password|connection/i.test(a.action + a.detail))
                .slice(0, 8)
                .map((a) => (
                  <li key={a.id} className="flex items-start gap-2.5 text-[13px]">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                    <div>
                      <div className="font-semibold text-white/85">{a.action}</div>
                      <div className="text-white/45">{a.detail}</div>
                    </div>
                    <span className="ml-auto shrink-0 text-[11px] text-white/35">{new Date(a.at).toLocaleString()}</span>
                  </li>
                ))}
              {data.activities.filter((a) => /sign|role|status|password|connection/i.test(a.action + a.detail)).length === 0 && (
                <li className="text-[13px] text-white/40">No matching activity yet.</li>
              )}
            </ul>
            <div className="mt-4">
              <ErrorNote>If you ever see an admin action you did not perform, change your password immediately and contact an administrator.</ErrorNote>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
