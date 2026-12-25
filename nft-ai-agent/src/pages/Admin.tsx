// Advanced Admin Control Center — overview, users, AI config, API management,
// usage & cost, plans, website settings, security, monitoring and reports.
// All admin mutations are permission-checked in the store (and server-side by
// RLS + admin RPCs in Supabase mode) — hidden buttons are not the boundary.

import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/store';
import { useAuth } from '../lib/auth';
import { checkSupabaseConnection, supabaseConfigured, invokeEdge } from '../lib/supabase';
import { AreaChart, BarChart, DonutChart } from '../components/charts';
import {
  Badge,
  Button,
  Card,
  DemoBadge,
  EmptyState,
  Field,
  Icon,
  InfoNote,
  Input,
  Modal,
  SearchInput,
  SectionHeader,
  Select,
  Tabs,
  Textarea,
  Toggle,
  cx,
  useConfirm,
  useToast,
} from '../components/ui';
import { downloadCsv, downloadFile } from '../lib/csv';
import { formatCompact, formatNumber, nowIso } from '../lib/format';
import type { ApiConnection, Plan, Profile } from '../lib/types';

export default function Admin() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') ?? 'overview');

  function switchTab(k: string) {
    setTab(k);
    setParams({ tab: k }, { replace: true });
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Admin Control Center"
        sub="Users, AI configuration, API connections, usage, plans, website settings and system health."
        actions={<Badge tone="info">Server-verified admin role</Badge>}
      />
      <Tabs
        items={[
          { key: 'overview', label: 'Overview', icon: '📊' },
          { key: 'users', label: 'Users', icon: '👥' },
          { key: 'ai', label: 'AI config', icon: '✦' },
          { key: 'api', label: 'API management', icon: '🔌' },
          { key: 'usage', label: 'Usage & cost', icon: '🧮' },
          { key: 'plans', label: 'Plans', icon: '💳' },
          { key: 'website', label: 'Website', icon: '🌐' },
          { key: 'security', label: 'Security', icon: '🛡️' },
          { key: 'monitoring', label: 'Monitoring', icon: '📈' },
          { key: 'reports', label: 'Reports', icon: '📑' },
        ]}
        active={tab}
        onChange={switchTab}
      />

      {tab === 'overview' && <Overview onGo={switchTab} />}
      {tab === 'users' && <Users />}
      {tab === 'ai' && <AiConfig />}
      {tab === 'api' && <ApiManagement />}
      {tab === 'usage' && <UsageCost />}
      {tab === 'plans' && <Plans />}
      {tab === 'website' && <WebsiteSettings />}
      {tab === 'security' && <Security />}
      {tab === 'monitoring' && <Monitoring />}
      {tab === 'reports' && <AdminReports />}
    </div>
  );
}

/* ------------------------------- overview ------------------------------- */

function Overview({ onGo }: { onGo: (tab: string) => void }) {
  const { data, mode, adminUsers } = useApp();
  const users = adminUsers();
  const totalAi = data.usage.reduce((a, u) => a + u.requests, 0);
  const statusRows = [
    { label: 'Database', state: mode === 'supabase' ? 'ok' : 'unknown', note: mode === 'supabase' ? 'Supabase connected' : 'Local demo mode — no DB' },
    { label: 'Storage', state: mode === 'supabase' ? 'unknown' : 'unknown', note: 'Bucket policies ship in schema.sql' },
    { label: 'Edge functions', state: 'unknown', note: 'ai-chat / generate-artwork deployed separately' },
    { label: 'Market provider', state: 'error', note: 'Not connected — demo dataset in use' },
  ];

  const cards = [
    { label: 'Total registered users', value: users.length, note: mode === 'demo' ? 'demo accounts' : 'profiles rows' },
    { label: 'Active users', value: users.filter((u) => u.status === 'active').length, note: 'not suspended' },
    { label: 'Total AI requests', value: formatNumber(totalAi), note: mode === 'demo' ? 'demo counter' : 'api_usage rows' },
    { label: 'Artwork generations', value: data.artworks.length, note: 'saved artworks' },
    { label: 'Research reports', value: data.reports.length, note: 'generated reports' },
    { label: 'Database usage', value: mode === 'supabase' ? 'live' : 'local', note: 'see Supabase dashboard for bytes' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map((c) => (
          <Card key={c.label} className="p-4">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/40">{c.label}</div>
            <div className="mt-1.5 font-display text-2xl font-bold text-white">{c.value}</div>
            <div className="mt-0.5 text-[11px] text-white/40">{c.note}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <SectionHeader title="System status" actions={<Button size="sm" variant="ghost" onClick={() => onGo('monitoring')}>Details</Button>} />
          <ul className="space-y-2.5">
            {statusRows.map((s) => (
              <li key={s.label} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] px-3.5 py-2.5">
                <span className="text-[13.5px] font-semibold text-white/85">{s.label}</span>
                <div className="flex items-center gap-2 text-right">
                  <span className="text-[12px] text-white/45">{s.note}</span>
                  <Badge tone={s.state === 'ok' ? 'success' : s.state === 'error' ? 'warn' : 'muted'}>{s.state}</Badge>
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Quick administration" />
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              ['users', 'Manage users', '👥'],
              ['ai', 'AI configuration', '✦'],
              ['api', 'API credentials', '🔌'],
              ['plans', 'Subscription plans', '💳'],
              ['website', 'Website settings', '🌐'],
              ['reports', 'Export reports', '📑'],
            ].map(([k, label, icon]) => (
              <button
                key={k}
                onClick={() => onGo(k)}
                className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-left text-[13px] font-semibold text-white/70 transition-colors hover:border-electric/40 hover:text-white"
              >
                <span>{icon}</span> {label}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* -------------------------------- users -------------------------------- */

function Users() {
  const { data, mode, setRole, setUserStatus, adminUsers, log } = useApp();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [view, setView] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => {
    let list = adminUsers();
    if (roleFilter !== 'all') list = list.filter((u) => u.role === roleFilter);
    if (q.trim()) {
      const t = q.trim().toLowerCase();
      list = list.filter((u) => u.email.toLowerCase().includes(t) || u.displayName.toLowerCase().includes(t));
    }
    return list;
  }, [adminUsers, q, roleFilter]);

  async function changeRole(u: Profile, role: Profile['role']) {
    if (u.id === user?.id && role !== 'admin') {
      const ok = await confirm({
        title: 'Demote yourself?',
        message: 'You will lose access to this admin center immediately.',
        confirmLabel: 'Demote me',
        danger: true,
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const res = await setRole(u.id, role);
      if (!res.ok) toast(res.error ?? 'Role change failed.', 'error');
      else toast(res.info ?? 'Role updated.', 'success');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(u: Profile, status: 'active' | 'suspended') {
    const ok = await confirm({
      title: status === 'suspended' ? `Suspend ${u.displayName}?` : `Reactivate ${u.displayName}?`,
      message:
        status === 'suspended'
          ? 'The user will be blocked from signing in and from all protected routes. Their data is preserved.'
          : 'The user will be able to sign in again.',
      confirmLabel: status === 'suspended' ? 'Suspend account' : 'Reactivate',
      danger: status === 'suspended',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await setUserStatus(u.id, status);
      if (!res.ok) toast(res.error ?? 'Status change failed.', 'error');
      else toast(res.info ?? 'Status updated.', 'success');
      log('Admin user action', `${u.email} → ${status}`, 'warn');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <InfoNote tone="warn">
        Role and status changes are enforced server-side (<code className="rounded bg-white/10 px-1">admin_set_role</code> /
        <code className="rounded bg-white/10 px-1">admin_set_status</code> RPCs + RLS). Users can never promote themselves —
        there is no client endpoint for that.
      </InfoNote>
      <div className="flex flex-wrap gap-3">
        <SearchInput value={q} onChange={setQ} placeholder="Search users by name or email…" className="min-w-[240px] flex-1" />
        <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-auto" aria-label="Role filter">
          <option value="all">All roles</option>
          <option value="admin">Admins</option>
          <option value="user">Users</option>
        </Select>
        <DemoBadge label={mode === 'demo' ? 'Demo accounts' : 'Profiles'} />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13.5px]">
            <thead>
              <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-white/40">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Last active</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-white/40">
                    No users match.
                  </td>
                </tr>
              )}
              {rows.map((u) => (
                <tr key={u.id} className="border-b border-white/[0.05] transition-colors hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-neon-purple/40 to-electric/30 text-[13px] font-black text-white">
                        {u.displayName.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-white">
                          {u.displayName} {u.id === user?.id && <span className="text-[11px] text-white/35">(you)</span>}
                        </div>
                        <div className="truncate text-[12px] text-white/45">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Select
                      value={u.role}
                      disabled={busy}
                      onChange={(e) => changeRole(u, e.target.value as Profile['role'])}
                      className="w-[110px] py-1.5 text-[12.5px]"
                      aria-label={`Role for ${u.displayName}`}
                    >
                      <option value="user">user</option>
                      <option value="admin">admin</option>
                    </Select>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={u.status === 'active' ? 'success' : 'error'}>{u.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-[12.5px] text-white/50">{u.lastActiveAt ? new Date(u.lastActiveAt).toLocaleString() : '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="subtle" onClick={() => setView(u)}>
                        View
                      </Button>
                      <Button
                        size="sm"
                        variant={u.status === 'active' ? 'danger' : 'ghost'}
                        disabled={u.id === user?.id}
                        onClick={() => changeStatus(u, u.status === 'active' ? 'suspended' : 'active')}
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={Boolean(view)} onClose={() => setView(null)} title="User profile">
        {view && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-neon-purple to-electric-deep text-xl font-black text-white">
                {view.displayName.slice(0, 1).toUpperCase()}
              </span>
              <div>
                <div className="font-display text-base font-bold text-white">{view.displayName}</div>
                <div className="text-[13px] text-white/50">{view.email}</div>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-[13px]">
              {[
                ['Role', view.role],
                ['Status', view.status],
                ['Created', new Date(view.createdAt).toLocaleString()],
                ['Last active', view.lastActiveAt ? new Date(view.lastActiveAt).toLocaleString() : '—'],
                ['Source', view.local ? 'local demo' : 'supabase'],
                ['ID', view.id.slice(0, 18) + '…'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/[0.07] p-3">
                  <dt className="text-[11px] uppercase tracking-wider text-white/40">{k}</dt>
                  <dd className="mt-1 font-semibold text-white/85">{v}</dd>
                </div>
              ))}
            </dl>
            <InfoNote>Activity detail is recorded in activity_logs (RLS-scoped to the owner; admins read all).</InfoNote>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ------------------------------- AI config ------------------------------ */

function AiConfig() {
  const { data, saveAiSettings } = useApp();
  const toast = useToast();
  const s = data.aiSettings;
  const [draft, setDraft] = useState(s);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await saveAiSettings(draft);
      if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
      else toast('AI configuration saved.', 'success');
    } finally {
      setBusy(false);
    }
  }

  const features = [
    ['assistant', 'AI Assistant chat'],
    ['researchSummary', 'Research summaries'],
    ['generators', 'Creator generators'],
    ['imageGeneration', 'Image generation'],
    ['agentAutomation', 'Agent automation'],
  ] as const;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-4 sm:p-5">
        <SectionHeader title="Provider & model" sub="Keys themselves live in Edge Function secrets — never here" />
        <div className="space-y-4">
          <Field label="AI provider">
            <Select value={draft.provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value })}>
              <option>Not configured</option>
              <option>OpenAI-compatible</option>
              <option>Anthropic-compatible</option>
              <option>Local / self-hosted</option>
            </Select>
          </Field>
          <Field label="Model">
            <Input value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} placeholder="e.g. gpt-4o-mini" />
          </Field>
          <Field label={`Max response length (${draft.maxResponseLength} chars)`}>
            <input
              type="range"
              min={300}
              max={4000}
              step={100}
              value={draft.maxResponseLength}
              onChange={(e) => setDraft({ ...draft, maxResponseLength: Number(e.target.value) })}
              className="w-full accent-violet-500"
            />
          </Field>
          <Field label={`Temperature (${draft.temperature.toFixed(1)})`}>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.1}
              value={draft.temperature}
              onChange={(e) => setDraft({ ...draft, temperature: Number(e.target.value) })}
              className="w-full accent-violet-500"
            />
          </Field>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Feature switches" />
          <div className="space-y-1">
            {features.map(([k, label]) => (
              <div key={k} className="flex items-center justify-between border-b border-white/[0.06] py-3">
                <span className="text-[13.5px] text-white/80">{label}</span>
                <Toggle
                  checked={Boolean(draft.features[k])}
                  label={label}
                  onChange={(v) => setDraft({ ...draft, features: { ...draft.features, [k]: v } })}
                />
              </div>
            ))}
          </div>
        </Card>
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Request limits" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Daily platform limit">
              <Input type="number" min={0} value={draft.dailyRequestLimit} onChange={(e) => setDraft({ ...draft, dailyRequestLimit: Number(e.target.value) })} />
            </Field>
            <Field label="Per-user daily limit">
              <Input type="number" min={0} value={draft.perUserDailyLimit} onChange={(e) => setDraft({ ...draft, perUserDailyLimit: Number(e.target.value) })} />
            </Field>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-[12px] text-white/45">
              Limits are enforced by the ai-chat edge function when deployed; this UI stores the configuration.
            </p>
            <Button onClick={save} loading={busy}>
              Save config
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* ---------------------------- API management ---------------------------- */

function ApiManagement() {
  const { data, saveApiConnections, log } = useApp();
  const toast = useToast();
  const [testing, setTesting] = useState<string | null>(null);
  const [updating, setUpdating] = useState<ApiConnection | null>(null);
  const [note, setNote] = useState('');

  async function testConn(c: ApiConnection) {
    setTesting(c.id);
    try {
      if (!supabaseConfigured) {
        const next = data.apiConnections.map((x) => (x.id === c.id ? { ...x, status: 'missing' as const, lastCheckedAt: nowIso(), configured: false, note: 'Supabase not configured — server function unavailable.' } : x));
        await saveApiConnections(next);
        toast('Supabase is not configured — server function unreachable.', 'error');
        return;
      }
      // Real probe: invoke the server function that depends on this credential.
      const fn = c.kind === 'image' ? 'generate-artwork' : c.kind === 'ai' ? 'ai-chat' : null;
      if (!fn) {
        const next = data.apiConnections.map((x) => (x.id === c.id ? { ...x, status: 'unknown' as const, lastCheckedAt: nowIso(), note: 'Provider probe not implemented for this integration yet.' } : x));
        await saveApiConnections(next);
        toast('No public probe exists for this integration — deploy a health function first.', 'info');
        return;
      }
      const res = await invokeEdge(fn, { probe: true });
      const okRes = res.ok;
      const status = okRes ? ('ok' as const) : res.error.toLowerCase().includes('not configured') ? ('missing' as const) : ('error' as const);
      const next = data.apiConnections.map((x) =>
        x.id === c.id
          ? {
              ...x,
              status,
              configured: status === 'ok',
              lastCheckedAt: nowIso(),
              note: okRes ? 'Server function responded successfully.' : res.ok ? '' : res.error.slice(0, 140),
            }
          : x,
      );
      await saveApiConnections(next);
      toast(okRes ? `${c.label}: OK` : `${c.label}: ${status === 'missing' ? 'credential missing' : 'error'}`, okRes ? 'success' : 'error');
      log('API tested', `${c.label} → ${status}`, okRes ? 'success' : 'warn');
    } finally {
      setTesting(null);
    }
  }

  return (
    <div className="space-y-4">
      <InfoNote tone="warn">
        <strong>Secrets policy:</strong> credentials are entered as server-side secrets (
        <code className="rounded bg-white/10 px-1">supabase secrets set KEY=…</code>) and are never displayed, stored or
        transmitted to the browser. This page only tracks configuration status.
      </InfoNote>

      <div className="grid gap-4 md:grid-cols-2">
        {data.apiConnections.map((c) => (
          <Card key={c.id} className="p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-[14.5px] font-bold text-white">{c.label}</h3>
                <div className="mt-1 text-[11.5px] font-mono text-white/40">{c.envVar}</div>
              </div>
              <Badge tone={c.status === 'ok' ? 'success' : c.status === 'missing' ? 'warn' : c.status === 'error' ? 'error' : 'muted'}>
                {c.status}
              </Badge>
            </div>
            <div className="mt-3 space-y-1.5 text-[12.5px] text-white/55">
              <div>📍 {c.secretLocation}</div>
              <div>ℹ️ {c.note}</div>
              {c.lastCheckedAt && <div>🕒 Last checked {new Date(c.lastCheckedAt).toLocaleString()}</div>}
            </div>
            <div className="mt-3.5 flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" loading={testing === c.id} onClick={() => testConn(c)}>
                Test connection
              </Button>
              <Button
                size="sm"
                variant="subtle"
                onClick={() => {
                  setUpdating(c);
                  setNote('');
                }}
              >
                Update notes
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-4 sm:p-5">
        <SectionHeader title="Recent API errors" sub={supabaseConfigured ? 'From edge function responses' : 'Local log (Supabase not configured)'} />
        <ul className="space-y-2">
          {data.activities
            .filter((a) => a.kind === 'error' || /failed|unavailable|not configured/i.test(a.detail))
            .slice(0, 6)
            .map((a) => (
              <li key={a.id} className="flex items-start gap-3 rounded-xl border border-white/[0.06] px-3.5 py-2.5 text-[13px]">
                <Badge tone={a.kind === 'error' ? 'error' : 'warn'}>{a.kind}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-white/85">{a.action}</div>
                  <div className="truncate text-white/45">{a.detail}</div>
                </div>
                <span className="shrink-0 text-[11px] text-white/35">{new Date(a.at).toLocaleString()}</span>
              </li>
            ))}
          {data.activities.filter((a) => a.kind === 'error' || /failed|unavailable|not configured/i.test(a.detail)).length === 0 && (
            <li className="py-4 text-center text-[13px] text-white/40">No recent API errors. ✓</li>
          )}
        </ul>
      </Card>

      <Modal open={Boolean(updating)} onClose={() => setUpdating(null)} title={`Update — ${updating?.label ?? ''}`}>
        <div className="space-y-4">
          <Field label="Operator note" hint="Stored in workspace config — never a secret value.">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Key rotated on 2026-12-01 by ops" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setUpdating(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!updating) return;
                const res = await saveApiConnections(
                  data.apiConnections.map((x) => (x.id === updating.id ? { ...x, note: note || x.note } : x)),
                );
                if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
                else {
                  toast('Note saved.', 'success');
                  setUpdating(null);
                }
              }}
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ----------------------------- usage & cost ----------------------------- */

function UsageCost() {
  const { data, mode } = useApp();
  const [unitPrice, setUnitPrice] = useState('0.00');
  const [rateNote, setRateNote] = useState('');

  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    data.usage.forEach((u) => map.set(u.date, (map.get(u.date) ?? 0) + u.requests));
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([d, v]) => ({ t: new Date(d).getTime(), v }));
  }, [data.usage]);

  const byFeature = useMemo(() => {
    const map = new Map<string, number>();
    data.usage.forEach((u) => map.set(u.feature, (map.get(u.feature) ?? 0) + u.requests));
    const colors = ['#a855f7', '#38bdf8', '#34d399', '#fbbf24', '#f472b6'];
    return [...map.entries()].map(([label, value], i) => ({ label, value, color: colors[i % colors.length] }));
  }, [data.usage]);

  const total = data.usage.reduce((a, u) => a + u.requests, 0);
  const price = Number(unitPrice);
  const estimated = Number.isFinite(price) && price > 0 ? (total / 1000) * price : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <DemoBadge label={mode === 'demo' ? 'Demo usage counters' : 'api_usage rows'} />
        <span className="text-[12.5px] text-white/45">Total requests on record: {formatNumber(total)}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Daily API requests" sub="Source: workspace usage records" />
          <AreaChart points={byDay} label="Requests per day" source={mode === 'demo' ? 'Demo usage counters' : 'Supabase api_usage'} updatedAt={nowIso()} color="#38bdf8" fillFrom="rgba(56,189,248,0.3)" format={(v) => String(Math.round(v))} unit="req" />
        </Card>
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Usage by feature" />
          {byFeature.length === 0 ? (
            <EmptyState icon="🧮" title="No usage yet" desc="Usage appears as features are exercised." />
          ) : (
            <DonutChart segments={byFeature} centerValue={formatCompact(total)} centerLabel="requests" />
          )}
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <SectionHeader title="Cost estimation" sub="Only computed from rates an administrator enters — no invented prices" />
        <InfoNote tone="warn">
          {rateNote ||
            'No provider pricing is configured, so no cost is shown. Enter your provider’s real per-1k-request rate (from their official pricing page) to compute an estimate.'}
        </InfoNote>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Your provider rate (currency per 1,000 requests)" className="max-w-xs flex-1">
            <Input value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} placeholder="0.00" inputMode="decimal" />
          </Field>
          <Button
            variant="ghost"
            onClick={() => {
              const p = Number(unitPrice);
              if (!Number.isFinite(p) || p <= 0) {
                setRateNote('Enter a real rate from your provider’s pricing page — the app will not guess one.');
                return;
              }
              setRateNote(`Estimate based on YOUR entered rate (${p}/1k): ${formatNumber(total)} requests ≈ ${((total / 1000) * p).toFixed(2)} currency units. This is an estimate from your input, not an invoice.`);
            }}
          >
            Compute estimate
          </Button>
        </div>
        {estimated !== null && (
          <div className="mt-4 rounded-xl border border-electric/30 bg-electric/10 p-4">
            <div className="text-[11.5px] uppercase tracking-wider text-electric/80">Estimated cost (admin-entered rate)</div>
            <div className="mt-1 font-display text-2xl font-bold text-white">{estimated.toFixed(2)}</div>
          </div>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionHeader title="User usage statistics" />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-white/40">
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Feature</th>
                <th className="py-2 text-right">Requests</th>
              </tr>
            </thead>
            <tbody className="text-white/75">
              {[...data.usage]
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 12)
                .map((u, i) => (
                  <tr key={`${u.date}-${u.feature}-${i}`} className="border-b border-white/[0.05]">
                    <td className="py-2 pr-3">{u.date}</td>
                    <td className="py-2 pr-3">{u.feature}</td>
                    <td className="py-2 text-right font-mono">{u.requests}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

/* -------------------------------- plans -------------------------------- */

function Plans() {
  const { data, savePlans } = useApp();
  const toast = useToast();
  const [draft, setDraft] = useState<Plan[]>(data.plans);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await savePlans(draft);
      if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
      else toast('Plans saved.', 'success');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <InfoNote tone="warn">
        <strong>Billing is disabled.</strong> No payment provider is connected, so no plan can charge anyone. Prices
        shown are configuration placeholders only.
      </InfoNote>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {draft.map((p, i) => (
          <Card key={p.id} className={cx('flex flex-col p-4', p.active && 'border-neon-purple/40')}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-white">{p.name}</h3>
              <Toggle
                checked={p.active}
                label={`Activate ${p.name}`}
                onChange={(v) => setDraft(draft.map((x, j) => (j === i ? { ...x, active: v } : x)))}
              />
            </div>
            <div className="mt-2 font-display text-2xl font-bold grad-text">{p.priceLabel}</div>
            <p className="mt-1.5 text-[12.5px] text-white/50">{p.description}</p>
            <ul className="mt-3 flex-1 space-y-1.5 text-[12.5px] text-white/65">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2">
                  <span className="text-electric">✓</span>
                  {f}
                </li>
              ))}
            </ul>
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.07] pt-3 text-[11.5px] text-white/45">
              <div>AI/day: <b className="text-white/80">{p.aiRequestsPerDay}</b></div>
              <div>Art/day: <b className="text-white/80">{p.artworksPerDay}</b></div>
            </div>
            <Button size="sm" variant="ghost" className="mt-3" onClick={() => setEditing(p)}>
              Edit plan
            </Button>
          </Card>
        ))}
      </div>
      <div className="flex justify-end">
        <Button onClick={save} loading={busy}>
          Save plan configuration
        </Button>
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={`Edit ${editing?.name ?? ''}`}>
        {editing && (
          <div className="space-y-4">
            <Field label="Plan name">
              <Input
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </Field>
            <Field label="Price label (placeholder only — billing disabled)">
              <Input value={editing.priceLabel} onChange={(e) => setEditing({ ...editing, priceLabel: e.target.value })} />
            </Field>
            <Field label="Description">
              <Textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </Field>
            <Field label="Features (one per line)">
              <Textarea value={editing.features.join('\n')} onChange={(e) => setEditing({ ...editing, features: e.target.value.split('\n').filter(Boolean) })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="AI requests/day">
                <Input type="number" min={0} value={editing.aiRequestsPerDay} onChange={(e) => setEditing({ ...editing, aiRequestsPerDay: Number(e.target.value) })} />
              </Field>
              <Field label="Artworks/day">
                <Input type="number" min={0} value={editing.artworksPerDay} onChange={(e) => setEditing({ ...editing, artworksPerDay: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setDraft(draft.map((x) => (x.id === editing.id ? editing : x)));
                  setEditing(null);
                }}
              >
                Apply
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* --------------------------- website settings --------------------------- */

function WebsiteSettings() {
  const { data, savePlatform } = useApp();
  const toast = useToast();
  const [draft, setDraft] = useState(data.platform);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const res = await savePlatform(draft);
      if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
      else toast('Website settings saved and applied.', 'success');
    } finally {
      setBusy(false);
    }
  }

  const navLabels: Record<string, string> = {
    dashboard: 'Dashboard',
    assistant: 'AI Assistant',
    creator: 'NFT Creator',
    research: 'NFT Research',
    market: 'Market Analyzer',
    collections: 'Collection Manager',
    watchlist: 'Watchlist',
    reports: 'Reports',
    agents: 'Agent Center',
    settings: 'Settings',
    admin: 'Admin',
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-4 sm:p-5">
        <SectionHeader title="Site identity" />
        <div className="space-y-4">
          <Field label="Website name">
            <Input value={draft.siteName} onChange={(e) => setDraft({ ...draft, siteName: e.target.value })} />
          </Field>
          <Field label="Tagline">
            <Input value={draft.tagline} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} />
          </Field>
          <Field label="Homepage hero text">
            <Input value={draft.homepageHero} onChange={(e) => setDraft({ ...draft, homepageHero: e.target.value })} />
          </Field>
          <Field label="Announcement bar" hint="Shown under the top bar on every page.">
            <Textarea value={draft.announcement} onChange={(e) => setDraft({ ...draft, announcement: e.target.value })} className="min-h-[60px]" />
          </Field>
          <Field label="Logo URL" hint="PNG/JPG/WEBP URL. Local file upload falls back to this URL field.">
            <Input value={draft.logoUrl} onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })} placeholder="https://…" />
          </Field>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Contact & footer" />
          <div className="space-y-4">
            <Field label="Contact email">
              <Input type="email" value={draft.contactEmail} onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })} />
            </Field>
            <Field label="Support phone (optional)">
              <Input value={draft.supportPhone} onChange={(e) => setDraft({ ...draft, supportPhone: e.target.value })} placeholder="+966…" />
            </Field>
            <Field label="Footer text">
              <Textarea value={draft.footerText} onChange={(e) => setDraft({ ...draft, footerText: e.target.value })} className="min-h-[60px]" />
            </Field>
            <Field label="Content language" hint="English and Arabic content fields are supported; full Arabic UI is on the roadmap.">
              <Select value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.target.value as 'en' | 'ar' })}>
                <option value="en">English</option>
                <option value="ar">العربية</option>
              </Select>
            </Field>
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionHeader title="Navigation visibility" />
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.keys(navLabels).map((k) => (
              <div key={k} className="flex items-center justify-between rounded-xl border border-white/[0.06] px-3 py-2.5">
                <span className="text-[13px] text-white/75">{navLabels[k]}</span>
                <Toggle
                  checked={draft.navVisibility[k] !== false}
                  label={`Show ${navLabels[k]}`}
                  onChange={(v) => setDraft({ ...draft, navVisibility: { ...draft.navVisibility, [k]: v } })}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl border border-white/[0.06] px-3 py-2.5">
            <span className="text-[13px] text-white/75">Show demo-data banner</span>
            <Toggle checked={draft.showDemoBanner} label="Show demo banner" onChange={(v) => setDraft({ ...draft, showDemoBanner: v })} />
          </div>
        </Card>

        <div className="flex justify-end">
          <Button onClick={save} loading={busy}>
            Save website settings
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- security ------------------------------- */

function Security() {
  const { data } = useApp();
  const { user } = useAuth();
  const [ack, setAck] = useState<string[]>([]);

  const loginEvents = data.activities.filter((a) => /sign|login|session|password/i.test(a.action + a.detail));
  const adminEvents = data.activities.filter((a) => /role|status|settings|admin|suspend/i.test(a.action + a.detail));
  const failed = data.activities.filter((a) => a.kind === 'error' || /failed|incorrect|invalid/i.test(a.detail));

  const matrix = [
    ['View own data', '✓', '✓'],
    ['Edit own profile', '✓', '✓'],
    ['Create projects/artworks/reports', '✓', '✓'],
    ['Manage other users', '—', '✓'],
    ['Change roles (server RPC)', '—', '✓'],
    ['AI/API/plan configuration', '—', '✓'],
    ['Read all rows (RLS)', '—', '✓'],
    ['Promote self to admin', '—', '—'],
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Login activity" />
          <ul className="space-y-2.5">
            {loginEvents.slice(0, 6).map((a) => (
              <li key={a.id} className="border-b border-white/[0.06] pb-2.5 text-[13px]">
                <div className="font-semibold text-white/85">{a.action}</div>
                <div className="text-white/45">{a.detail}</div>
                <div className="text-[11px] text-white/35">{new Date(a.at).toLocaleString()}</div>
              </li>
            ))}
            {loginEvents.length === 0 && <li className="text-[13px] text-white/40">No login events recorded yet.</li>}
          </ul>
        </Card>
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Admin activity log" />
          <ul className="space-y-2.5">
            {adminEvents.slice(0, 6).map((a) => (
              <li key={a.id} className="border-b border-white/[0.06] pb-2.5 text-[13px]">
                <div className="font-semibold text-white/85">{a.action}</div>
                <div className="text-white/45">{a.detail}</div>
                <div className="text-[11px] text-white/35">{new Date(a.at).toLocaleString()}</div>
              </li>
            ))}
            {adminEvents.length === 0 && <li className="text-[13px] text-white/40">No admin actions yet.</li>}
          </ul>
        </Card>
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Failed login monitoring" />
          {failed.length === 0 ? (
            <EmptyState icon="🛡️" title="No failures recorded" desc="Failed sign-ins and errors appear here." />
          ) : (
            <ul className="space-y-2.5">
              {failed.slice(0, 6).map((a) => (
                <li key={a.id} className="rounded-xl border border-red-500/20 bg-red-500/[0.06] p-3 text-[13px]">
                  <div className="font-semibold text-red-200">{a.action}</div>
                  <div className="text-white/50">{a.detail}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-white/35">
                    {new Date(a.at).toLocaleString()}
                    <button
                      onClick={() => setAck([...ack, a.id])}
                      className="text-electric hover:underline"
                      disabled={ack.includes(a.id)}
                    >
                      {ack.includes(a.id) ? 'acknowledged ✓' : 'acknowledge'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Role permission matrix" sub="Enforced by RLS + server functions, not by hidden buttons" />
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-white/40">
                  <th className="py-2 pr-3">Capability</th>
                  <th className="py-2 pr-3 text-center">User</th>
                  <th className="py-2 text-center">Admin</th>
                </tr>
              </thead>
              <tbody className="text-white/75">
                {matrix.map(([cap, u, a]) => (
                  <tr key={cap} className="border-b border-white/[0.05]">
                    <td className="py-2.5 pr-3">{cap}</td>
                    <td className={cx('py-2.5 pr-3 text-center font-bold', u === '✓' ? 'text-emerald-300' : 'text-white/30')}>{u}</td>
                    <td className={cx('py-2.5 text-center font-bold', a === '✓' ? 'text-emerald-300' : 'text-white/30')}>{a}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Session management" />
          <dl className="space-y-3 text-[13.5px]">
            <div className="flex justify-between border-b border-white/[0.06] pb-3">
              <dt className="text-white/45">Current user</dt>
              <dd className="font-semibold text-white/85">{user?.email}</dd>
            </div>
            <div className="flex justify-between border-b border-white/[0.06] pb-3">
              <dt className="text-white/45">Role</dt>
              <dd>
                <Badge tone="info">{user?.role}</Badge>
              </dd>
            </div>
            <div className="flex justify-between border-b border-white/[0.06] pb-3">
              <dt className="text-white/45">Session mode</dt>
              <dd className="font-semibold text-white/85">{supabaseConfigured ? 'Supabase JWT (auto-refresh)' : 'Local browser session'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-white/45">Storage of secrets client-side</dt>
              <dd className="font-semibold text-emerald-300">None ✓</dd>
            </div>
          </dl>
          <InfoNote tone="warn">
            Security alerts: review this page regularly. In Supabase mode, enable Auth log retention and failed-login
            monitoring in the project dashboard.
          </InfoNote>
        </Card>
      </div>
    </div>
  );
}

/* ------------------------------ monitoring ------------------------------ */

function Monitoring() {
  const { data, mode } = useApp();
  const errors = useMemo(() => data.activities.filter((a) => a.kind === 'error').slice(0, 10), [data.activities]);
  const [check, setCheck] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    try {
      const res = await checkSupabaseConnection();
      setCheck(`${res.ok ? '✓' : '✗'} ${res.message} (${new Date(res.checkedAt).toLocaleString()})`);
    } finally {
      setBusy(false);
    }
  }

  const rows = [
    { label: 'Database status', value: mode === 'supabase' ? 'Connected (verify live)' : 'Local mode', state: mode === 'supabase' ? 'ok' : 'muted' },
    { label: 'API connection status', value: 'See API management tab', state: 'muted' },
    { label: 'Storage usage', value: 'Available in Supabase dashboard', state: 'muted' },
    { label: 'Background tasks', value: 'No server scheduler deployed', state: 'warn' },
    { label: 'Edge functions', value: 'ai-chat, generate-artwork (deploy separately)', state: 'muted' },
    { label: 'Application errors', value: 'See activity log (error kind)', state: 'muted' },
  ];

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <SectionHeader
          title="System health"
          sub="Live checks run on demand — nothing here is simulated as healthy"
          actions={
            <Button size="sm" variant="ghost" loading={busy} onClick={run} icon={<Icon name="refresh" size={13} />}>
              Run checks
            </Button>
          }
        />
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.label} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] px-3.5 py-3">
              <span className="text-[13.5px] font-semibold text-white/85">{r.label}</span>
              <div className="flex items-center gap-3">
                <span className="text-right text-[12.5px] text-white/50">{r.value}</span>
                <Badge tone={r.state === 'ok' ? 'success' : r.state === 'warn' ? 'warn' : 'muted'}>{r.state === 'ok' ? 'ok' : r.state === 'warn' ? 'attention' : 'info'}</Badge>
              </div>
            </li>
          ))}
        </ul>
        {check && <div className="mt-4 rounded-xl border border-white/10 bg-black/40 p-3.5 font-mono text-[12.5px] text-white/70">{check}</div>}
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionHeader title="Application error feed" />
        <ul className="space-y-2">
          {errors.map((a) => (
            <li key={a.id} className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/[0.05] px-3.5 py-2.5 text-[13px]">
              <Badge tone="error">{a.kind}</Badge>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-white/85">{a.action}</div>
                <div className="truncate text-white/50">{a.detail}</div>
              </div>
              <span className="shrink-0 text-[11px] text-white/35">{new Date(a.at).toLocaleString()}</span>
            </li>
          ))}
          {errors.length === 0 && <li className="py-4 text-center text-[13px] text-white/40">No application errors recorded. ✓</li>}
        </ul>
      </Card>
    </div>
  );
}

/* ------------------------------- reports ------------------------------- */

function AdminReports() {
  const { data, adminUsers, mode } = useApp();
  const [type, setType] = useState('user_activity');

  const datasets: Record<string, { headers: string[]; rows: unknown[][]; name: string }> = {
    user_activity: {
      name: 'user-activity',
      headers: ['time', 'user', 'action', 'detail', 'kind'],
      rows: data.activities.map((a) => [a.at, a.userId ?? 'system', a.action, a.detail, a.kind]),
    },
    ai_usage: {
      name: 'ai-usage',
      headers: ['date', 'feature', 'requests'],
      rows: data.usage.map((u) => [u.date, u.feature, u.requests]),
    },
    artwork_generation: {
      name: 'artwork-generation',
      headers: ['created', 'title', 'style', 'ai_generated', 'collection'],
      rows: data.artworks.map((a) => [
        a.createdAt,
        a.title,
        a.style ?? '',
        a.aiGenerated ? 'yes' : 'no',
        data.collections.find((c) => c.id === a.collectionId)?.name ?? '',
      ]),
    },
    research_activity: {
      name: 'research-activity',
      headers: ['created', 'title', 'collection', 'sources', 'limitations'],
      rows: data.reports.map((r) => [r.createdAt, r.title, r.collection ?? '', r.sources.join(' | '), r.limitations.join(' | ')]),
    },
    system_performance: {
      name: 'system-performance',
      headers: ['metric', 'value', 'note'],
      rows: [
        ['registered_users', adminUsers().length, mode],
        ['projects', data.projects.length, mode],
        ['collections', data.collections.length, mode],
        ['artworks', data.artworks.length, mode],
        ['reports', data.reports.length, mode],
        ['tasks_total', data.tasks.length, 'agent tasks'],
        ['tasks_completed', data.tasks.filter((t) => t.status === 'completed').length, 'simulated runs'],
        ['activity_events', data.activities.length, 'activity_logs'],
      ],
    },
  };

  const ds = datasets[type];

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <SectionHeader
          title="Admin reports"
          sub="Generate CSV exports from live workspace data"
          actions={
            <div className="flex gap-2">
              <Select value={type} onChange={(e) => setType(e.target.value)} className="w-auto" aria-label="Report type">
                <option value="user_activity">User activity</option>
                <option value="ai_usage">AI usage</option>
                <option value="artwork_generation">Artwork generation</option>
                <option value="research_activity">Research activity</option>
                <option value="system_performance">System performance</option>
              </Select>
              <Button onClick={() => downloadCsv(`${ds.name}.csv`, ds.headers, ds.rows)} icon={<Icon name="download" size={14} />}>
                Export CSV
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  downloadFile(
                    'admin-snapshot.json',
                    JSON.stringify(
                      {
                        generatedAt: new Date().toISOString(),
                        mode,
                        counts: {
                          users: adminUsers().length,
                          projects: data.projects.length,
                          collections: data.collections.length,
                          artworks: data.artworks.length,
                          reports: data.reports.length,
                          tasks: data.tasks.length,
                          activities: data.activities.length,
                        },
                        note: mode === 'demo' ? 'Local demo dataset — synthetic seed included' : 'Supabase-backed workspace rows',
                      },
                      null,
                      2,
                    ),
                    'application/json',
                  )
                }
              >
                Snapshot JSON
              </Button>
            </div>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-white/40">
                {ds.headers.map((h) => (
                  <th key={h} className="py-2.5 pr-4">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-white/75">
              {ds.rows.slice(0, 25).map((row, i) => (
                <tr key={i} className="border-b border-white/[0.05]">
                  {row.map((cell, j) => (
                    <td key={j} className="py-2.5 pr-4">
                      {String(cell).slice(0, 90)}
                    </td>
                  ))}
                </tr>
              ))}
              {ds.rows.length === 0 && (
                <tr>
                  <td colSpan={ds.headers.length} className="py-6 text-center text-white/40">
                    No data to export yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[11.5px] text-white/40">
          Showing {Math.min(25, ds.rows.length)} of {ds.rows.length} rows · exports contain every row · {mode === 'demo' ? 'demo data included and labelled' : 'live workspace data'}.
        </p>
      </Card>
    </div>
  );
}
