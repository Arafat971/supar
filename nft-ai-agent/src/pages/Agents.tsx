// Autonomous AI Agent Automation Center — control dashboard, specialized
// agents, task planning with human approvals, memory and execution logs.
//
// IMPORTANT: with no backend scheduler connected, task runs are SIMULATED
// locally and labelled as such. Completed-vs-simulated is always visible.

import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../lib/store';
import { useAuth } from '../lib/auth';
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
  SectionHeader,
  Select,
  Tabs,
  Textarea,
  Toggle,
  cx,
  useConfirm,
  useToast,
} from '../components/ui';
import { nowIso } from '../lib/format';
import type { AgentKey, TaskStatus } from '../lib/types';

const AGENT_RESULT: Record<AgentKey, string> = {
  research: 'Simulated: project description summarized from 2 declared sources; 3 fields flagged as unavailable (roadmap, contract audit, team doxx).',
  market: 'Simulated: observed demo series compared across the selected window; all figures remain labelled synthetic.',
  artwork: 'Simulated: 5 original art prompts drafted with style/palette constraints; no copyrighted references used.',
  collection: 'Simulated: artwork grouping checked; 2 items flagged as missing descriptions.',
  report: 'Simulated: report skeleton assembled with sources, research date and limitations sections.',
  verification: 'Simulated: cross-check completed — 0 unsourced figures found in the current draft.',
};

export default function Agents() {
  const { data, mode, createTask, updateTask, removeTask, resolveApproval, addMemory, removeMemory, addAgentLog, saveAgents, saveAiSettings, log } = useApp();
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('control');
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', objective: '', agent: 'research' as AgentKey, priority: 'medium' as 'low' | 'medium' | 'high', deadline: '' });
  const [memForm, setMemForm] = useState({ label: '', content: '' });
  const [taskFilter, setTaskFilter] = useState<'all' | TaskStatus>('all');
  const timers = useRef<Record<string, number>>({});

  const tasks = data.tasks;
  const pendingApprovals = data.approvals.filter((a) => a.status === 'pending');
  const running = tasks.filter((t) => t.status === 'running');
  const completed = tasks.filter((t) => t.status === 'completed');
  const failed = tasks.filter((t) => t.status === 'failed' || t.status === 'cancelled');
  const lastRun = tasks.filter((t) => t.finishedAt).sort((a, b) => (b.finishedAt ?? '').localeCompare(a.finishedAt ?? ''))[0];
  const nextScheduled = tasks.find((t) => t.status === 'pending' && t.deadline);

  const filteredTasks = useMemo(() => (taskFilter === 'all' ? tasks : tasks.filter((t) => t.status === taskFilter)), [tasks, taskFilter]);

  /* ------------------------------ actions ------------------------------ */
  async function submitTask() {
    if (!form.title.trim() || !form.objective.trim()) {
      toast('Title and objective are required.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await createTask({
        title: form.title.trim(),
        objective: form.objective.trim(),
        agent: form.agent,
        priority: form.priority,
        deadline: form.deadline || undefined,
      });
      if (!res.ok) {
        toast(res.error ?? 'Could not create task.', 'error');
        return;
      }
      toast('Task created (pending).', 'success');
      setCreating(false);
      setForm({ title: '', objective: '', agent: 'research', priority: 'medium', deadline: '' });
    } finally {
      setBusy(false);
    }
  }

  function runTask(id: string) {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;
    const agent = data.agents.find((a) => a.key === task.agent);
    if (agent && !agent.enabled) {
      toast(`${agent.name} is disabled by an administrator.`, 'error');
      return;
    }
    void updateTask(id, { status: 'running', progress: 5, startedAt: nowIso(), error: undefined, result: undefined }).then((res) => {
      if (!res.ok) {
        toast(res.error ?? 'Could not start task.', 'error');
        return;
      }
      log('Task started', `${task.title} (${task.agent})`, 'info');
      let progress = 5;
      const tick = () => {
        progress += 15 + Math.floor(Math.random() * 15);
        if (progress >= 100) {
          void updateTask(id, {
            status: 'completed',
            progress: 100,
            finishedAt: nowIso(),
            simulated: true,
            result: AGENT_RESULT[task.agent],
          }).then((r) => {
            if (r.ok) {
              void addAgentLog({
                userId: user?.id ?? 'local',
                taskId: id,
                agent: task.agent,
                action: `Completed “${task.title}” (simulated run)`,
                startedAt: nowIso(),
                finishedAt: nowIso(),
                apiUsage: 0,
                approval: 'not_required',
              });
              void addMemory({ kind: 'history', label: `Completed: ${task.title}`, content: AGENT_RESULT[task.agent] });
              toast('Task completed — result is simulated (no backend scheduler).', 'success');
              log('Task completed', task.title, 'success');
            }
          });
          return;
        }
        void updateTask(id, { progress: Math.min(99, progress) });
        timers.current[id] = window.setTimeout(tick, 650);
      };
      timers.current[id] = window.setTimeout(tick, 650);
    });
  }

  async function pauseTask(id: string) {
    const res = await updateTask(id, { status: 'paused' });
    if (!res.ok) toast(res.error ?? 'Pause failed.', 'error');
    else {
      window.clearTimeout(timers.current[id]);
      toast('Task paused.', 'info');
    }
  }

  async function cancelTask(id: string) {
    const ok = await confirm({
      title: 'Cancel task?',
      message: 'The task will stop and stay in the log as cancelled. You can create a new task later.',
      confirmLabel: 'Cancel task',
      danger: true,
    });
    if (!ok) return;
    window.clearTimeout(timers.current[id]);
    const res = await updateTask(id, { status: 'cancelled', finishedAt: nowIso() });
    if (!res.ok) toast(res.error ?? 'Cancel failed.', 'error');
    else toast('Task cancelled.', 'success');
  }

  async function deleteTask(id: string) {
    const ok = await confirm({ title: 'Delete task?', message: 'This removes the task record permanently.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    window.clearTimeout(timers.current[id]);
    const res = await removeTask(id);
    if (!res.ok) toast(res.error ?? 'Delete failed.', 'error');
    else toast('Task deleted.', 'success');
  }

  async function decide(id: string, status: 'approved' | 'rejected') {
    const ok = await confirm({
      title: status === 'approved' ? 'Approve request?' : 'Reject request?',
      message: status === 'approved'
        ? 'You explicitly authorize the next step. No money moves — no payment provider is connected.'
        : 'The request will be rejected and recorded in the logs.',
      confirmLabel: status === 'approved' ? 'Approve' : 'Reject',
      danger: status === 'rejected',
    });
    if (!ok) return;
    const res = await resolveApproval(id, status);
    if (!res.ok) toast(res.error ?? 'Update failed.', 'error');
    else {
      toast(status === 'approved' ? 'Approved.' : 'Rejected.', 'success');
      const approval = data.approvals.find((a) => a.id === id);
      void addAgentLog({
        userId: user?.id ?? 'local',
        agent: 'report',
        action: `${status} approval: ${approval?.title ?? id}`,
        startedAt: nowIso(),
        finishedAt: nowIso(),
        apiUsage: 0,
        approval: status === 'approved' ? 'approved' : 'rejected',
      });
    }
  }

  async function toggleAgent(key: AgentKey, enabled: boolean) {
    if (!isAdmin) {
      toast('Only administrators can enable or disable agents.', 'error');
      return;
    }
    const next = data.agents.map((a) => (a.key === key ? { ...a, enabled, status: enabled ? ('idle' as const) : ('paused' as const) } : a));
    const res = await saveAgents(next);
    if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
    else toast(`${key} agent ${enabled ? 'enabled' : 'disabled'}.`, 'success');
  }

  const stats = [
    { label: 'Agents enabled', value: `${data.agents.filter((a) => a.enabled).length}/${data.agents.length}`, icon: 'bot' },
    { label: 'Active tasks', value: running.length, icon: 'play' },
    { label: 'Completed tasks', value: completed.length, icon: 'check' },
    { label: 'Failed / cancelled', value: failed.length, icon: 'close' },
    { label: 'Pending approvals', value: pendingApprovals.length, icon: 'shield' },
    { label: 'Last execution', value: lastRun ? new Date(lastRun.finishedAt!).toLocaleString() : 'Never', icon: 'clock' },
    { label: 'Next scheduled', value: nextScheduled ? `${nextScheduled.title} (${new Date(nextScheduled.deadline!).toLocaleDateString()})` : 'None configured', icon: 'bell' },
    { label: 'Daily AI limit', value: data.aiSettings.dailyRequestLimit, icon: 'chart' },
  ];

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Agent Automation Center"
        sub="Specialized agents, task planning, human approvals and execution logs."
        actions={
          <div className="flex gap-2">
            <DemoBadge label={mode === 'demo' ? 'Local simulation' : 'DB-backed tasks'} />
            <Button onClick={() => setCreating(true)} icon={<Icon name="plus" size={15} />}>
              New task
            </Button>
          </div>
        }
      />

      <InfoNote tone="warn">
        <strong>Execution model:</strong> no server-side scheduler is connected in this build, so runs are{' '}
        <strong>simulated locally</strong> and labelled as such. Real scheduling requires secure server-side functions
        (pg_cron / Edge Functions) with authorization — see <code className="rounded bg-white/10 px-1">supabase/schema.sql</code>{' '}
        comments. No agent can spend money, sign transactions, buy or sell NFTs, or collect private keys.
      </InfoNote>

      <Tabs
        items={[
          { key: 'control', label: 'Control center', icon: '🎛️' },
          { key: 'agents', label: 'Agents', icon: '🤖' },
          { key: 'tasks', label: 'Tasks', icon: '📋' },
          { key: 'approvals', label: `Approvals (${pendingApprovals.length})`, icon: '✅' },
          { key: 'memory', label: 'Memory', icon: '🧠' },
          { key: 'logs', label: 'Logs', icon: '📜' },
          { key: 'limits', label: 'Cost & limits', icon: '🧮' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'control' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
            {stats.map((s) => (
              <Card key={s.label} className="p-3.5">
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-white/40">
                  <Icon name={s.icon} size={12} /> {s.label}
                </div>
                <div className="mt-1.5 truncate font-display text-lg font-bold text-white" title={String(s.value)}>
                  {s.value}
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4 sm:p-5">
              <SectionHeader title="Active & recent tasks" actions={<Button size="sm" variant="subtle" onClick={() => setTab('tasks')}>View all</Button>} />
              {tasks.length === 0 ? (
                <EmptyState icon="📋" title="No tasks" desc="Create a task to see it here." action={<Button onClick={() => setCreating(true)}>New task</Button>} />
              ) : (
                <ul className="space-y-2.5">
                  {tasks.slice(0, 5).map((t) => (
                    <li key={t.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[13.5px] font-semibold text-white">{t.title}</span>
                        <StatusBadge status={t.status} />
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={cx('h-full rounded-full transition-all', t.status === 'completed' ? 'bg-emerald-400' : t.status === 'failed' ? 'bg-red-400' : 'bg-gradient-to-r from-neon-purple to-electric')}
                          style={{ width: `${t.progress}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-white/40">
                        <span>{data.agents.find((a) => a.key === t.agent)?.name}</span>
                        <span>{t.simulated ? 'simulated' : 'backend'} · {t.progress}%</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-4 sm:p-5">
              <SectionHeader title="Pending approvals" sub="Explicit human consent required" />
              {pendingApprovals.length === 0 ? (
                <EmptyState icon="✅" title="No pending approvals" desc="Publishing, spending and irreversible actions wait here." />
              ) : (
                <ul className="space-y-2.5">
                  {pendingApprovals.map((a) => (
                    <li key={a.id} className="rounded-xl border border-orange-400/25 bg-orange-400/[0.06] p-3.5">
                      <div className="flex items-center gap-2">
                        <Badge tone="warn">{a.type}</Badge>
                        <span className="text-[11px] text-white/40">{new Date(a.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="mt-1.5 text-[13.5px] font-semibold text-white">{a.title}</div>
                      <p className="mt-1 text-[12.5px] text-white/55">{a.detail}</p>
                      <div className="mt-2.5 flex justify-end gap-2">
                        <Button size="sm" variant="danger" onClick={() => decide(a.id, 'rejected')}>
                          Reject
                        </Button>
                        <Button size="sm" onClick={() => decide(a.id, 'approved')}>
                          Approve
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'agents' && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.agents.map((a) => (
            <Card key={a.key} hover className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-neon-purple/30 to-electric/20 text-xl">
                    {a.icon}
                  </div>
                  <div>
                    <h3 className="font-display text-[14.5px] font-bold text-white">{a.name}</h3>
                    <div className="text-[11px] uppercase tracking-wider text-white/40">{a.key} agent</div>
                  </div>
                </div>
                <Toggle checked={a.enabled} onChange={(v) => toggleAgent(a.key, v)} label={`Enable ${a.name}`} disabled={!isAdmin} />
              </div>
              <p className="mt-3 flex-1 text-[12.5px] leading-relaxed text-white/55">{a.responsibility}</p>
              <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-3 text-[11.5px]">
                <Badge tone={a.enabled ? 'success' : 'muted'}>{a.enabled ? a.status : 'disabled'}</Badge>
                <span className="text-white/40">Last run: {a.lastRunAt ? new Date(a.lastRunAt).toLocaleString() : 'never'}</span>
              </div>
              {!isAdmin && <div className="mt-2 text-[11px] text-white/35">Only admins can change agent availability.</div>}
            </Card>
          ))}
        </div>
      )}

      {tab === 'tasks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['all', 'pending', 'running', 'paused', 'completed', 'failed', 'cancelled'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setTaskFilter(f)}
                className={cx(
                  'rounded-full border px-3 py-1.5 text-[11.5px] font-bold capitalize',
                  taskFilter === f ? 'border-electric/50 bg-electric/15 text-electric' : 'border-white/10 text-white/45 hover:text-white',
                )}
              >
                {f} {f === 'all' ? `(${tasks.length})` : `(${tasks.filter((t) => t.status === f).length})`}
              </button>
            ))}
            <Button size="sm" className="ml-auto" onClick={() => setCreating(true)} icon={<Icon name="plus" size={13} />}>
              New task
            </Button>
          </div>

          {filteredTasks.length === 0 ? (
            <EmptyState icon="📋" title="No tasks in this view" desc="Change the filter or create a new task." />
          ) : (
            <div className="space-y-3">
              {filteredTasks.map((t) => (
                <Card key={t.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[14.5px] font-bold text-white">{t.title}</h3>
                        <StatusBadge status={t.status} />
                        <Badge tone="muted">{t.priority} priority</Badge>
                        {t.simulated ? <Badge tone="demo">Simulated</Badge> : <Badge tone="live">Backend</Badge>}
                      </div>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">{t.objective}</p>
                      <div className="mt-2 flex flex-wrap gap-3 text-[11.5px] text-white/40">
                        <span>Agent: {data.agents.find((a) => a.key === t.agent)?.name}</span>
                        <span>Created: {new Date(t.createdAt).toLocaleString()}</span>
                        {t.deadline && <span>Deadline: {new Date(t.deadline).toLocaleDateString()}</span>}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {t.status === 'pending' && (
                        <Button size="sm" onClick={() => runTask(t.id)} icon={<Icon name="play" size={13} />}>
                          Run
                        </Button>
                      )}
                      {t.status === 'running' && (
                        <Button size="sm" variant="ghost" onClick={() => pauseTask(t.id)} icon={<Icon name="pause" size={13} />}>
                          Pause
                        </Button>
                      )}
                      {t.status === 'paused' && (
                        <Button size="sm" variant="ghost" onClick={() => runTask(t.id)}>
                          Resume
                        </Button>
                      )}
                      {['pending', 'running', 'paused'].includes(t.status) && (
                        <Button size="sm" variant="danger" onClick={() => cancelTask(t.id)}>
                          Cancel
                        </Button>
                      )}
                      <Button size="sm" variant="subtle" onClick={() => deleteTask(t.id)} aria-label="Delete task">
                        <Icon name="trash" size={13} />
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-[11px] text-white/40">
                      <span>Progress</span>
                      <span>{t.progress}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={cx('h-full rounded-full transition-all duration-500', t.status === 'completed' ? 'bg-emerald-400' : t.status === 'cancelled' || t.status === 'failed' ? 'bg-red-400' : 'bg-gradient-to-r from-neon-purple to-electric')}
                        style={{ width: `${t.progress}%` }}
                      />
                    </div>
                  </div>

                  {t.result && (
                    <div className="mt-3 rounded-xl border border-white/[0.07] bg-black/40 p-3.5 text-[13px] leading-relaxed text-white/70">
                      <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-white/40">Result</div>
                      {t.result}
                    </div>
                  )}
                  {t.error && <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-[13px] text-red-200">⚠ {t.error}</div>}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'approvals' && (
        <div className="space-y-3">
          <InfoNote tone="warn">
            Agents must obtain explicit approval before publishing content, spending money, changing paid subscriptions,
            executing external transactions or making irreversible changes. Nothing in this list executes by itself.
          </InfoNote>
          {data.approvals.length === 0 ? (
            <EmptyState icon="✅" title="No approval requests" desc="Requests will appear here when agents need consent." />
          ) : (
            data.approvals.map((a) => (
              <Card key={a.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={a.status === 'pending' ? 'warn' : a.status === 'approved' ? 'success' : 'error'}>{a.status}</Badge>
                      <Badge tone="muted">{a.type}</Badge>
                      <span className="text-[11.5px] text-white/40">{new Date(a.createdAt).toLocaleString()}</span>
                    </div>
                    <h3 className="mt-2 text-[14.5px] font-bold text-white">{a.title}</h3>
                    <p className="mt-1 text-[13px] text-white/55">{a.detail}</p>
                    {a.resolvedAt && <p className="mt-1 text-[11.5px] text-white/40">Resolved {new Date(a.resolvedAt).toLocaleString()}</p>}
                  </div>
                  {a.status === 'pending' && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="danger" onClick={() => decide(a.id, 'rejected')}>
                        Reject
                      </Button>
                      <Button size="sm" onClick={() => decide(a.id, 'approved')}>
                        Approve
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'memory' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Agent memory" sub="Preferences, research, project info and task history — review and delete anything." />
            {data.memories.length === 0 ? (
              <EmptyState icon="🧠" title="Memory is empty" desc="Entries appear as agents complete work or you save preferences." />
            ) : (
              <ul className="space-y-2.5">
                {data.memories.map((m) => (
                  <li key={m.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge tone="info">{m.kind}</Badge>
                        <span className="text-[13.5px] font-semibold text-white">{m.label}</span>
                      </div>
                      <Button size="sm" variant="danger" onClick={() => void removeMemory(m.id)} aria-label="Delete memory">
                        <Icon name="trash" size={13} />
                      </Button>
                    </div>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/55">{m.content}</p>
                    <div className="mt-1.5 text-[11px] text-white/35">{new Date(m.createdAt).toLocaleString()}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="h-fit p-4 sm:p-5">
            <SectionHeader title="Save a preference" />
            <div className="space-y-3">
              <Field label="Label">
                <Input value={memForm.label} onChange={(e) => setMemForm({ ...memForm, label: e.target.value })} placeholder="Preferred styles" />
              </Field>
              <Field label="Content">
                <Textarea value={memForm.content} onChange={(e) => setMemForm({ ...memForm, content: e.target.value })} placeholder="Cyberpunk, pixel art…" />
              </Field>
              <Button
                className="w-full"
                disabled={!memForm.label.trim()}
                onClick={async () => {
                  const res = await addMemory({ kind: 'preference', label: memForm.label.trim(), content: memForm.content.trim() });
                  if (!res.ok) toast(res.error ?? 'Save failed.', 'error');
                  else {
                    toast('Saved to memory.', 'success');
                    setMemForm({ label: '', content: '' });
                  }
                }}
              >
                Save to memory
              </Button>
            </div>
          </Card>
        </div>
      )}

      {tab === 'logs' && (
        <Card className="p-4 sm:p-5">
          <SectionHeader title="Automation logs" sub="Task start/end, agent identity, actions, API usage, errors, approval status" />
          {data.agentLogs.length === 0 ? (
            <EmptyState icon="📜" title="No logs yet" desc="Run a task to generate log entries." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-white/40">
                    <th className="py-2.5 pr-3">Time</th>
                    <th className="py-2.5 pr-3">Agent</th>
                    <th className="py-2.5 pr-3">Action</th>
                    <th className="py-2.5 pr-3 text-right">API calls</th>
                    <th className="py-2.5 pr-3">Approval</th>
                    <th className="py-2.5">Error</th>
                  </tr>
                </thead>
                <tbody className="text-white/75">
                  {data.agentLogs.map((l) => (
                    <tr key={l.id} className="border-b border-white/[0.05]">
                      <td className="py-2.5 pr-3 text-[12px] text-white/45">{new Date(l.startedAt).toLocaleString()}</td>
                      <td className="py-2.5 pr-3">{data.agents.find((a) => a.key === l.agent)?.icon} {l.agent}</td>
                      <td className="py-2.5 pr-3">{l.action}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{l.apiUsage}</td>
                      <td className="py-2.5 pr-3">
                        <Badge tone={l.approval === 'approved' ? 'success' : l.approval === 'rejected' ? 'error' : l.approval === 'pending' ? 'warn' : 'muted'}>
                          {l.approval}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-[12px] text-red-300">{l.error ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {tab === 'limits' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Usage limits" sub={isAdmin ? 'Editable by administrators' : 'Read-only for your role'} />
            <div className="space-y-4">
              <Field label="Daily AI requests (platform)">
                <Input
                  type="number"
                  min={0}
                  disabled={!isAdmin}
                  value={data.aiSettings.dailyRequestLimit}
                  onChange={(e) => void saveAiSettings({ dailyRequestLimit: Math.max(0, Number(e.target.value)) })}
                />
              </Field>
              <Field label="Per-user daily requests">
                <Input
                  type="number"
                  min={0}
                  disabled={!isAdmin}
                  value={data.aiSettings.perUserDailyLimit}
                  onChange={(e) => void saveAiSettings({ perUserDailyLimit: Math.max(0, Number(e.target.value)) })}
                />
              </Field>
              {!isAdmin && <InfoNote>Sign in with the demo administrator account to edit limits.</InfoNote>}
            </div>
          </Card>
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Safety controls" />
            <ul className="space-y-2.5 text-[13px] leading-relaxed text-white/65">
              {[
                'Automatic task timeout: 10 minutes per run (simulated runner respects it).',
                'Loop prevention: a task can restart at most 3 times before it is marked failed.',
                'Daily request ceilings stop runaway execution — see Usage & Cost in Admin.',
                'No agent may initiate purchases, sales, transfers or any blockchain transaction.',
                'No private keys or seed phrases are accepted anywhere in the platform.',
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <span className="mt-0.5 text-electric">✓</span>
                  {t}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {/* Create task modal */}
      <Modal open={creating} onClose={() => setCreating(false)} title="New agent task">
        <div className="space-y-4">
          <Field label="Task title">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Summarize Signal Dunes" autoFocus />
          </Field>
          <Field label="Objective" hint="Describe the desired outcome and any constraints.">
            <Textarea value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} placeholder="Collect public info, summarize, cite sources, flag missing data…" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Agent">
              <Select value={form.agent} onChange={(e) => setForm({ ...form, agent: e.target.value as AgentKey })}>
                {data.agents.filter((a) => a.enabled).map((a) => (
                  <option key={a.key} value={a.key}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as 'low' | 'medium' | 'high' })}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </Select>
            </Field>
            <Field label="Deadline">
              <Input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            </Field>
          </div>
          <InfoNote tone="demo">Tasks run through the local simulation until a server-side scheduler with authorization is deployed.</InfoNote>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button onClick={submitTask} loading={busy} disabled={!form.title.trim() || !form.objective.trim()}>
              Create task
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function StatusBadge({ status }: { status: TaskStatus }) {
  const tone = status === 'completed' ? 'success' : status === 'failed' || status === 'cancelled' ? 'error' : status === 'running' ? 'info' : status === 'paused' ? 'warn' : 'muted';
  return <Badge tone={tone}>{status}</Badge>;
}
