// Advanced dashboard: stats, interactive analytics, quick actions, activity.
// Localised (EN/AR) via useLang.

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/store';
import { useAuth } from '../lib/auth';
import { AreaChart, Sparkline, type SeriesPoint } from '../components/charts';
import { Badge, Button, Card, DemoBadge, EmptyState, Field, Icon, Input, Modal, SectionHeader, Select, Textarea, useToast } from '../components/ui';
import { DEMO_SOURCE } from '../lib/market';
import { nowIso } from '../lib/format';
import { useLang } from '../i18n';

type Range = '7d' | '30d' | '90d';

function daysAgoIso(days: number): number {
  return Date.now() - days * 86400_000;
}

export default function Dashboard() {
  const { data, mode, saveProject, log } = useApp();
  const { user } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const toast = useToast();
  const [range, setRange] = useState<Range>('30d');
  const [newProject, setNewProject] = useState(false);
  const [pname, setPname] = useState('');
  const [pdesc, setPdesc] = useState('');
  const [pstatus, setPstatus] = useState<'idea' | 'draft' | 'in_progress' | 'complete'>('idea');
  const [saving, setSaving] = useState(false);

  const isDemo = mode === 'demo';

  const stats = useMemo(() => {
    const creations = [...data.artworks.map((a) => a.createdAt), ...data.projects.map((p) => p.createdAt), ...data.reports.map((r) => r.createdAt)];
    const sorted = [...creations].sort();
    return {
      projects: data.projects.length,
      collections: data.collections.length,
      artworks: data.artworks.length,
      reports: data.reports.length,
      activities: data.activities.length,
      all: sorted,
    };
  }, [data]);

  const analytics = useMemo(() => {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const start = daysAgoIso(days);
    const buckets = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const d = new Date(start + i * 86400_000);
      buckets.set(d.toISOString().slice(0, 10), 0);
    }
    const bump = (iso: string) => {
      const key = iso.slice(0, 10);
      if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
    };
    data.artworks.forEach((a) => bump(a.createdAt));
    data.projects.forEach((p) => bump(p.createdAt));
    data.reports.forEach((r) => bump(r.createdAt));
    const points: SeriesPoint[] = [...buckets.entries()].map(([date, v]) => ({ t: new Date(date).getTime(), v }));
    return points;
  }, [data.artworks, data.projects, data.reports, range]);

  const spark = useMemo(() => {
    const vals = analytics.map((p) => p.v);
    return vals.length >= 2 ? vals : [0, 0];
  }, [analytics]);

  const recent = useMemo(() => [...data.activities].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8), [data.activities]);

  const sourceLabel = isDemo
    ? 'Local demo workspace records (synthetic seed + your local actions)'
    : 'Your Supabase workspace records (RLS-scoped)';

  async function createProject() {
    setSaving(true);
    try {
      const res = await saveProject({ name: pname, description: pdesc, status: pstatus, tags: [] });
      if (!res.ok) {
        toast(res.error ?? t('Could not save project.'), 'error');
        return;
      }
      toast(t('Project created.'), 'success');
      setNewProject(false);
      setPname('');
      setPdesc('');
      log('Project created', pname, 'success');
    } finally {
      setSaving(false);
    }
  }

  const statCards = [
    { label: 'Total NFT Projects', value: stats.projects, icon: 'layers', tint: 'from-neon-purple/25 to-neon-purple/5', go: '/collections' },
    { label: 'Saved Collections', value: stats.collections, icon: 'star', tint: 'from-neon-blue/25 to-neon-blue/5', go: '/collections' },
    { label: 'Artworks Created', value: stats.artworks, icon: 'image', tint: 'from-electric/25 to-electric/5', go: '/creator' },
    { label: 'AI Research Reports', value: stats.reports, icon: 'doc', tint: 'from-emerald-400/25 to-emerald-400/5', go: '/reports' },
  ] as const;

  const quickActions = [
    { icon: 'spark', label: 'Generate with AI Assistant', go: '/assistant' },
    { icon: 'image', label: 'Create artwork & metadata', go: '/creator' },
    { icon: 'search', label: 'Research a collection', go: '/research' },
    { icon: 'chart', label: 'Open market analyzer', go: '/market' },
    { icon: 'star', label: 'Manage watchlist', go: '/watchlist' },
    { icon: 'bot', label: 'Agent automation center', go: '/agents' },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-ink-800 via-ink-900 to-[#0b1026] p-5 sm:p-7">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-neon-purple/25 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-electric/15 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center gap-2">
              <Badge tone="info">{isDemo ? t('Local demo mode') : t('Supabase live')}</Badge>
              {isDemo && <DemoBadge />}
            </div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              {t('Welcome to')} <span className="grad-text">{data.platform.siteName}</span>.
            </h1>
            <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-white/55">
              {user?.displayName ? `${t('Hello')}, ${user.displayName}. ` : ''}
              {data.platform.homepageHero && user?.displayName ? '' : data.platform.homepageHero}{' '}
              {t('Your workspace at a glance — everything below comes from your saved records, not from live market feeds.')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setNewProject(true)} icon={<Icon name="plus" size={15} />}>{t('New project')}</Button>
            <Button variant="ghost" onClick={() => nav('/assistant')} icon={<Icon name="chat" size={15} />}>{t('Ask AI')}</Button>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((s) => (
          <Card key={s.label} hover className="group p-4 sm:p-5">
            <button onClick={() => nav(s.go)} className="w-full text-left">
              <div className="flex items-start justify-between">
                <div className={`grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br ${s.tint} text-white`}>
                  <Icon name={s.icon} size={18} />
                </div>
                <Sparkline points={spark} color="#22d3ee" className="opacity-70 transition-opacity group-hover:opacity-100" />
              </div>
              <div className="mt-3.5 font-display text-3xl font-bold text-white">{s.value}</div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-[12.5px] text-white/50">{t(s.label)}</span>
                <Icon name="arrow" size={13} className="text-white/25 transition-transform group-hover:translate-x-1 group-hover:text-electric" />
              </div>
            </button>
          </Card>
        ))}
      </div>

      {/* Analytics + quick actions */}
      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <Card className="p-4 sm:p-5">
          <SectionHeader
            title={t('Workspace analytics')}
            sub={`${t('Creation activity over time')} · source: ${sourceLabel}`}
            actions={
              <div className="flex gap-1 rounded-lg border border-white/10 bg-black/30 p-1">
                {(['7d', '30d', '90d'] as Range[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRange(r)}
                    className={`rounded-md px-2.5 py-1 text-[11.5px] font-bold transition-colors ${
                      range === r ? 'bg-neon-purple/30 text-white' : 'text-white/45 hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            }
          />
          <AreaChart
            points={analytics}
            label="Creations per day"
            source={sourceLabel}
            updatedAt={nowIso()}
            color="#38bdf8"
            fillFrom="rgba(56,189,248,0.3)"
            format={(v) => String(Math.round(v))}
            unit="items"
          />
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionHeader title={t('Quick actions')} sub={t('Jump straight into a workflow')} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
            {quickActions.map((a) => (
              <button
                key={a.label}
                onClick={() => nav(a.go)}
                className="group flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3 text-left text-[13px] font-semibold text-white/70 transition-all hover:border-electric/40 hover:bg-white/[0.07] hover:text-white"
              >
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-neon-purple/30 to-electric/20 text-white">
                  <Icon name={a.icon} size={15} />
                </span>
                <span className="flex-1">{t(a.label)}</span>
                <Icon name="arrow" size={13} className="text-white/25 transition-transform group-hover:translate-x-1" />
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent activities + pending approvals */}
      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <Card className="p-4 sm:p-5">
          <SectionHeader
            title={t('Recent activities')}
            sub={t('Everything your workspace has done lately')}
            actions={
              <Button variant="subtle" size="sm" onClick={() => nav('/settings')}>
                {t('Data & privacy')}
              </Button>
            }
          />
          {recent.length === 0 ? (
            <EmptyState icon="🕓" title={t('No activity yet')} desc={t('Actions you take will appear here.')} />
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {recent.map((a) => (
                <li key={a.id} className="flex items-start gap-3 py-3">
                  <span
                    className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                      a.kind === 'success' ? 'bg-emerald-400' : a.kind === 'error' ? 'bg-red-400' : a.kind === 'warn' ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-semibold text-white/90">{a.action}</div>
                    <div className="truncate text-[12px] text-white/45">{a.detail}</div>
                  </div>
                  <span className="shrink-0 text-[11px] text-white/35">{new Date(a.at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionHeader
            title={t('Pending approvals')}
            sub={t('Agents never act on these without you')}
            actions={
              <Button variant="subtle" size="sm" onClick={() => nav('/agents')}>
                {t('Open center')}
              </Button>
            }
          />
          {data.approvals.filter((a) => a.status === 'pending').length === 0 ? (
            <EmptyState icon="✅" title={t('Nothing pending')} desc={t('Approval requests from agents will wait here.')} />
          ) : (
            <ul className="space-y-2.5">
              {data.approvals
                .filter((a) => a.status === 'pending')
                .slice(0, 4)
                .map((a) => (
                  <li key={a.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="warn">{a.type}</Badge>
                      <span className="text-[11px] text-white/35">{new Date(a.createdAt).toLocaleDateString()}</span>
                    </div>
                    <div className="mt-2 text-[13.5px] font-semibold text-white">{a.title}</div>
                    <div className="mt-1 line-clamp-2 text-[12px] text-white/50">{a.detail}</div>
                  </li>
                ))}
            </ul>
          )}
        </Card>
      </div>

      {/* New project modal */}
      <Modal open={newProject} onClose={() => setNewProject(false)} title={t('New NFT project')}>
        <div className="space-y-4">
          <Field label={t('Project name')}>
            <Input value={pname} onChange={(e) => setPname(e.target.value)} placeholder={t('e.g. Neon Glyphs')} autoFocus />
          </Field>
          <Field label={t('Description')}>
            <Textarea value={pdesc} onChange={(e) => setPdesc(e.target.value)} placeholder={t('What is this project about?')} />
          </Field>
          <Field label={t('Status')}>
            <Select value={pstatus} onChange={(e) => setPstatus(e.target.value as typeof pstatus)}>
              <option value="idea">{t('Idea')}</option>
              <option value="draft">{t('Draft')}</option>
              <option value="in_progress">{t('In progress')}</option>
              <option value="complete">{t('Complete')}</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewProject(false)}>
              {t('Cancel')}
            </Button>
            <Button onClick={createProject} loading={saving} disabled={!pname.trim()}>
              {t('Create project')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
