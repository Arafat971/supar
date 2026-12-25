// Research Reports — generate, view, export and delete research reports
// (each report carries sources, research date and data limitations).

import React, { useMemo, useState } from 'react';
import { useApp } from '../lib/store';
import { DEMO_COLLECTIONS, DEMO_SOURCE } from '../lib/market';
import { Markdown } from '../lib/markdown';
import { askAssistant } from '../lib/ai';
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
  useConfirm,
  useToast,
} from '../components/ui';
import { downloadCsv, downloadFile, downloadJson } from '../lib/csv';
import type { ResearchReport } from '../lib/types';

type NewReport = { title: string; collection: string; focus: string };

export default function Reports() {
  const { data, addReport, removeReport, log } = useApp();
  const toast = useToast();
  const confirm = useConfirm();

  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<ResearchReport | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<NewReport>({ title: '', collection: '', focus: '' });
  const [mode, setMode] = useState<'template' | 'ai'>('template');

  const reports = useMemo(() => {
    const t = search.trim().toLowerCase();
    const list = t
      ? data.reports.filter((r) => r.title.toLowerCase().includes(t) || (r.collection ?? '').toLowerCase().includes(t))
      : data.reports;
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.reports, search]);

  async function generate() {
    if (!form.title.trim()) {
      toast('Report title is required.', 'error');
      return;
    }
    setBusy(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      let content: string;
      let sources: string[];
      let limitations: string[];
      let summary: string;

      if (mode === 'ai') {
        const res = await askAssistant({
          category: 'market',
          question: `Write an educational research report outline titled "${form.title}" about ${form.collection || 'the NFT market structure'} focusing on: ${form.focus || 'general overview'}. Include sources and limitations sections.`,
          history: [],
          supabaseLive: false,
        });
        if (res.error) {
          toast(res.error, 'error');
          return;
        }
        content = res.content;
        sources = [res.mode === 'demo' ? 'Local demo knowledge base (no AI connected)' : 'Connected AI provider'];
        limitations = [
          res.mode === 'demo' ? 'AI provider not connected — demo text used' : 'AI output must be fact-checked',
          'No live market data connected in this environment',
        ];
        summary = `AI-assisted draft for “${form.title}”.`;
      } else {
        const col = DEMO_COLLECTIONS.find((c) => c.name === form.collection);
        content = [
          `# ${form.title}`,
          '',
          '> 🏷️ **Template report** — educational structure, synthetic demo data where statistics appear.',
          '',
          `**Research date:** ${today}`,
          form.collection ? `**Collection:** ${form.collection}` : '**Scope:** market structure (educational)',
          form.focus ? `**Focus:** ${form.focus}` : '',
          '',
          '## 1. Overview',
          form.collection
            ? `${form.collection} is being examined using the workspace's available records. Figures shown are demo values unless a provider is connected.`
            : 'This report walks through how NFT market data is produced, stored and verified.',
          '',
          '## 2. Available statistics',
          col
            ? `- Items: ${col.items} (demo)\n- Floor: ${col.floorNow} demo units\n- 7d volume: ${col.volume7d} demo units\n- Owners: ${col.owners} (demo)`
            : '- No provider-connected statistics in this environment.',
          '',
          '## 3. Historical trends',
          'Open Market Analyzer to inspect the synthetic series for the selected window (24h/7d/30d/90d) — every chart shows its source and timestamp.',
          '',
          '## 4. Observations',
          '- Data availability depends on connected providers; missing fields are shown as missing.',
          '- Demo figures must never be quoted as real market values.',
          '',
          '## 5. Sources',
          `- ${DEMO_SOURCE}`,
          `- Workspace records (${new Date().toISOString()})`,
          '',
          '## 6. Data limitations',
          '- No OpenSea/Reservoir/chain indexer connected at build time.',
          '- No holder distribution, rarity floor or sales history from a real chain.',
          '- Educational content only — not financial advice, no guarantees.',
        ].join('\n');
        sources = [DEMO_SOURCE, 'Workspace records'];
        limitations = ['No live provider connected', 'Synthetic figures only', 'Not financial advice'];
        summary = `Template research report${form.collection ? ` for ${form.collection}` : ''} with sources and limitations.`;
      }

      const res = await addReport({
        title: form.title.trim(),
        collection: form.collection || undefined,
        summary,
        content,
        sources,
        limitations,
      });
      if (!res.ok) {
        toast(res.error ?? 'Could not save report.', 'error');
        return;
      }
      toast('Report created.', 'success');
      log('Report generated', form.title, 'success');
      setCreating(false);
      setForm({ title: '', collection: '', focus: '' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(r: ResearchReport) {
    const ok = await confirm({
      title: 'Delete report?',
      message: `“${r.title}” will be permanently deleted.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    const res = await removeReport(r.id);
    if (!res.ok) toast(res.error ?? 'Delete failed.', 'error');
    else {
      toast('Report deleted.', 'success');
      setOpen(null);
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Research Reports"
        sub="Every report records its sources, research date and data limitations."
        actions={
          <Button onClick={() => setCreating(true)} icon={<Icon name="plus" size={15} />}>
            New report
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search reports…" className="min-w-[220px] flex-1" />
        <Badge tone="muted">{reports.length} report{reports.length === 1 ? '' : 's'}</Badge>
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon="📄"
          title={search ? 'No reports match' : 'No reports yet'}
          desc="Generate a structured research report from a collection or a topic."
          action={!search ? <Button onClick={() => setCreating(true)}>Create first report</Button> : undefined}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {reports.map((r) => (
            <Card key={r.id} hover className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <button onClick={() => setOpen(r)} className="text-left">
                  <h3 className="font-display text-[14.5px] font-bold leading-snug text-white hover:text-electric">{r.title}</h3>
                </button>
                <Badge tone="muted">{new Date(r.createdAt).toLocaleDateString()}</Badge>
              </div>
              {r.collection && <div className="mt-1.5 text-[12px] text-electric/80">Collection: {r.collection}</div>}
              <p className="mt-2 line-clamp-3 flex-1 text-[12.5px] leading-relaxed text-white/50">{r.summary}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Badge tone="info">{r.sources.length} sources</Badge>
                <Badge tone="warn">{r.limitations.length} limitations</Badge>
                {r.sources.some((s) => s.includes('Demo') || s.includes('demo')) && <DemoBadge />}
              </div>
              <div className="mt-3 flex gap-1.5">
                <Button size="sm" variant="ghost" className="flex-1" onClick={() => setOpen(r)}>
                  Read
                </Button>
                <Button
                  size="sm"
                  variant="subtle"
                  onClick={() => downloadFile(`${r.title.replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').toLowerCase()}.md`, r.content, 'text/markdown')}
                >
                  <Icon name="download" size={13} />
                </Button>
                <Button size="sm" variant="danger" onClick={() => remove(r)} aria-label="Delete report">
                  <Icon name="trash" size={13} />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Reader */}
      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open?.title ?? 'Report'} width="max-w-3xl">
        {open && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="info">Research date {new Date(open.createdAt).toLocaleDateString()}</Badge>
              {open.sources.map((s) => (
                <Badge key={s} tone="muted">
                  src: {s}
                </Badge>
              ))}
            </div>
            <InfoNote tone="warn">
              <strong>Data limitations:</strong>
              <ul className="mt-1 list-disc pl-5">
                {open.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </InfoNote>
            <div className="max-h-[55vh] overflow-y-auto rounded-xl border border-white/[0.07] bg-black/30 p-4">
              <Markdown text={open.content} />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="ghost"
                onClick={() => downloadJson(`${open.id}.json`, { ...open, exportedAt: new Date().toISOString() })}
              >
                <Icon name="download" size={14} /> JSON
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  downloadCsv(
                    'reports.csv',
                    ['title', 'collection', 'created', 'sources', 'limitations', 'summary'],
                    data.reports.map((r) => [r.title, r.collection ?? '', r.createdAt, r.sources.join(' | '), r.limitations.join(' | '), r.summary]),
                  )
                }
              >
                Export all CSV
              </Button>
              <Button variant="danger" onClick={() => remove(open)}>
                Delete report
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Create */}
      <Modal open={creating} onClose={() => setCreating(false)} title="Generate research report">
        <div className="space-y-4">
          <Tabs
            items={[
              { key: 'template', label: 'Template builder' },
              { key: 'ai', label: 'AI-assisted draft' },
            ]}
            active={mode}
            onChange={(k) => setMode(k as 'template' | 'ai')}
          />
          <Field label="Report title">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Signal Dunes — monthly review" autoFocus />
          </Field>
          <Field label="Collection (optional)">
            <Select value={form.collection} onChange={(e) => setForm({ ...form, collection: e.target.value })}>
              <option value="">— General topic —</option>
              {DEMO_COLLECTIONS.map((c) => (
                <option key={c.slug} value={c.name}>
                  {c.name} (demo)
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Focus / notes" hint="What should the report emphasize?">
            <Textarea value={form.focus} onChange={(e) => setForm({ ...form, focus: e.target.value })} placeholder="e.g. data availability, trait distribution, source verification" />
          </Field>
          <InfoNote>
            {mode === 'template'
              ? 'Template reports are assembled locally from workspace + demo data, with sources and limitations written explicitly.'
              : 'AI drafts use the connected provider when available; otherwise a clearly labelled local demo draft is produced. Always fact-check AI text.'}
          </InfoNote>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button onClick={generate} loading={busy} disabled={!form.title.trim()}>
              Generate report
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
