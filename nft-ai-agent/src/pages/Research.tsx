// NFT Research — collection explorer, comparison, watchlist saving and
// research-report generation with sources, dates and limitations.

import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/store';
import { AreaChart } from '../components/charts';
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
  Textarea,
  cx,
  useToast,
} from '../components/ui';
import { DEMO_COLLECTIONS, DEMO_SOURCE, loadSeries, type DemoCollection } from '../lib/market';
import { askAssistant } from '../lib/ai';
import { useAuth } from '../lib/auth';
import { formatCompact, formatNumber, formatPercent } from '../lib/format';

export default function Research() {
  const { data, addWatch, addReport, log } = useApp();
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<'name' | 'floor' | 'volume' | 'change'>('volume');
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<DemoCollection | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [reportBusy, setReportBusy] = useState(false);

  const openSlug = params.get('collection');
  React.useEffect(() => {
    if (openSlug) {
      const c = DEMO_COLLECTIONS.find((x) => x.slug === openSlug);
      if (c) setDetail(c);
      params.delete('collection');
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSlug]);

  const categories = useMemo(() => ['all', ...new Set(DEMO_COLLECTIONS.map((c) => c.category))], []);

  const list = useMemo(() => {
    let rows = [...DEMO_COLLECTIONS];
    if (search.trim()) {
      const t = search.trim().toLowerCase();
      rows = rows.filter((c) => c.name.toLowerCase().includes(t) || c.description.toLowerCase().includes(t));
    }
    if (category !== 'all') rows = rows.filter((c) => c.category === category);
    rows.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'floor') return b.floorNow - a.floorNow;
      if (sort === 'change') return b.changePct - a.changePct;
      return b.volume7d - a.volume7d;
    });
    return rows;
  }, [search, category, sort]);

  const compared = DEMO_COLLECTIONS.filter((c) => selected.includes(c.slug));

  function toggleCompare(slug: string) {
    setSelected((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length >= 3 ? prev : [...prev, slug]));
  }

  async function saveToWatchlist(c: DemoCollection) {
    const res = await addWatch({ slug: c.slug, name: c.name, category: c.category, notes: '', source: DEMO_SOURCE });
    if (!res.ok) toast(res.error ?? 'Could not save.', 'error');
    else {
      toast(`${c.name} saved to watchlist.`, 'success');
      log('Watchlist updated', `Saved ${c.name} from explorer`, 'success');
    }
  }

  async function aiSummaryFor(c: DemoCollection) {
    setAiBusy(true);
    setAiSummary(null);
    try {
      const res = await askAssistant({
        category: 'market',
        question: `Summarize the demo collection ${c.name} and list what data is missing.`,
        history: [],
        supabaseLive: false,
      });
      if (res.error) {
        setAiSummary(`⚠️ ${res.error}`);
        return;
      }
      setAiSummary(res.content);
    } finally {
      setAiBusy(false);
    }
  }

  async function createReport(c: DemoCollection) {
    setReportBusy(true);
    try {
      const series = loadSeries(c.slug, '30d');
      const first = series.points[0];
      const last = series.points[series.points.length - 1];
      const chg = ((last.floor - first.floor) / first.floor) * 100;
      const title = `${c.name} — research report (demo)`;
      const content = [
        `# ${c.name} — Research Report`,
        '',
        '> 🏷️ **Demonstration report** built from the synthetic demo dataset. Not financial advice.',
        '',
        '## Collection overview',
        `- **Name:** ${c.name}`,
        `- **Category:** ${c.category}`,
        `- **Chain:** ${c.chain} (demo label)`,
        `- **Description:** ${c.description}`,
        '',
        '## Available statistics (demo)',
        `- Items: ${formatNumber(c.items)} (synthetic)`,
        `- Floor: ${c.floorNow} demo units (synthetic)`,
        `- 7d volume: ${formatCompact(c.volume7d)} demo units (synthetic)`,
        `- Owners: ${formatNumber(c.owners)} (synthetic)`,
        '',
        '## Historical trends (30d demo window)',
        `- Window floor: ${first.floor.toFixed(3)} → ${last.floor.toFixed(3)} (${chg >= 0 ? '+' : ''}${chg.toFixed(1)}%)`,
        `- Points: ${series.points.length}`,
        '',
        '## Data sources',
        `- ${DEMO_SOURCE}`,
        `- Research date: ${new Date().toISOString().slice(0, 10)}`,
        '',
        '## Data limitations',
        ...[
          'No public NFT data provider (OpenSea/Reservoir/chain indexer) is connected in this environment.',
          'All statistics are synthetic and must never be quoted as real market figures.',
          'Holder distribution, rarity and sales history are unavailable.',
          'This report is educational content, not investment advice.',
        ].map((l) => `- ${l}`),
      ].join('\n');

      const res = await addReport({
        title,
        collection: c.name,
        summary: `Demo research report for ${c.name} with sources, date and explicit limitations.`,
        content,
        sources: [DEMO_SOURCE, 'User-entered notes'],
        limitations: [
          'No live provider connected',
          'Synthetic figures only',
          'No holder/rarity distribution',
        ],
      });
      if (!res.ok) toast(res.error ?? 'Could not save report.', 'error');
      else {
        toast('Research report created — open it in Reports.', 'success');
        setDetail(null);
      }
    } finally {
      setReportBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="NFT Research"
        sub="Explore demo collections, compare statistics and generate research reports with honest limitations."
        actions={<DemoBadge label="Demo catalog" />}
      />

      <InfoNote tone="demo">
        Collection entries below are <strong>fictional demo records</strong> with synthetic statistics, so no real brand
        is ever paired with invented numbers. Connect a public data provider (Admin → API management) to replace them
        with sourced, timestamped data.
      </InfoNote>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search collections…" className="min-w-[220px] flex-1" />
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-auto" aria-label="Category filter">
          {categories.map((c) => (
            <option key={c} value={c}>
              {c === 'all' ? 'All categories' : c}
            </option>
          ))}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="w-auto" aria-label="Sort">
          <option value="volume">Sort: 7d volume</option>
          <option value="floor">Sort: floor</option>
          <option value="change">Sort: 7d change</option>
          <option value="name">Sort: name</option>
        </Select>
      </div>

      {/* Explorer grid */}
      {list.length === 0 ? (
        <EmptyState icon="🔍" title="No collections match" desc="Try a different search or category." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {list.map((c) => {
            const watched = data.watchlist.some((w) => w.slug === c.slug);
            const isCompared = selected.includes(c.slug);
            return (
              <Card key={c.slug} hover className="flex flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <button onClick={() => setDetail(c)} className="text-left">
                    <h3 className="font-display text-[15px] font-bold text-white hover:text-electric">{c.name}</h3>
                  </button>
                  <Badge tone="muted">{c.category}</Badge>
                </div>
                <p className="mt-1.5 line-clamp-2 flex-1 text-[12.5px] leading-relaxed text-white/50">{c.description}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white/[0.04] py-1.5">
                    <div className="text-[10.5px] text-white/40">Floor</div>
                    <div className="text-[13px] font-bold text-white">{c.floorNow.toFixed(2)}</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.04] py-1.5">
                    <div className="text-[10.5px] text-white/40">7d Δ</div>
                    <div className={cx('text-[13px] font-bold', c.changePct >= 0 ? 'text-emerald-300' : 'text-red-300')}>
                      {formatPercent(c.changePct)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/[0.04] py-1.5">
                    <div className="text-[10.5px] text-white/40">Vol</div>
                    <div className="text-[13px] font-bold text-white">{formatCompact(c.volume7d)}</div>
                  </div>
                </div>
                <div className="mt-3 flex gap-1.5">
                  <Button size="sm" variant="ghost" className="flex-1" onClick={() => setDetail(c)}>
                    Details
                  </Button>
                  <Button size="sm" variant={watched ? 'outline' : 'subtle'} onClick={() => saveToWatchlist(c)} disabled={watched}>
                    {watched ? '✓ Saved' : '☆ Watch'}
                  </Button>
                  <Button
                    size="sm"
                    variant={isCompared ? 'outline' : 'subtle'}
                    onClick={() => toggleCompare(c.slug)}
                    title="Add to comparison"
                  >
                    {isCompared ? '✓' : '+ Compare'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Comparison */}
      <Card className="p-4 sm:p-5">
        <SectionHeader
          title="Project comparison"
          sub={`Select up to 3 collections (${selected.length}/3 selected)`}
          actions={
            selected.length > 0 && (
              <Button size="sm" variant="subtle" onClick={() => setSelected([])}>
                Clear selection
              </Button>
            )
          }
        />
        {compared.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-white/40">Tap “+ Compare” on collection cards to build a comparison table.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-white/40">
                  <th className="py-2 pr-4">Metric</th>
                  {compared.map((c) => (
                    <th key={c.slug} className="py-2 pr-4">
                      {c.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="text-white/75">
                {[
                  ['Category', (c: DemoCollection) => c.category],
                  ['Items', (c: DemoCollection) => formatNumber(c.items)],
                  ['Floor (demo)', (c: DemoCollection) => c.floorNow.toFixed(3)],
                  ['7d change (demo)', (c: DemoCollection) => formatPercent(c.changePct)],
                  ['7d volume (demo)', (c: DemoCollection) => formatCompact(c.volume7d)],
                  ['Owners (demo)', (c: DemoCollection) => formatNumber(c.owners)],
                  ['Data source', () => 'Synthetic demo dataset'],
                ].map(([label, fn]) => (
                  <tr key={String(label)} className="border-b border-white/[0.05]">
                    <td className="py-2.5 pr-4 text-[12.5px] text-white/45">{label as string}</td>
                    {compared.map((c) => (
                      <td key={c.slug} className="py-2.5 pr-4 font-semibold text-white">
                        {(fn as (x: DemoCollection) => string)(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[11.5px] text-white/40">All compared figures are synthetic demo values (source: {DEMO_SOURCE}).</p>
          </div>
        )}
      </Card>

      {/* Detail modal */}
      <Modal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail?.name ?? 'Collection'} width="max-w-3xl">
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge tone="muted">{detail.category}</Badge>
              <Badge tone="muted">{detail.chain}</Badge>
              <DemoBadge />
            </div>
            <p className="text-sm leading-relaxed text-white/70">{detail.description}</p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Items', formatNumber(detail.items)],
                ['Floor', `${detail.floorNow.toFixed(3)} u`],
                ['7d volume', `${formatCompact(detail.volume7d)} u`],
                ['Owners', formatNumber(detail.owners)],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-center">
                  <div className="text-[10.5px] uppercase tracking-wider text-white/40">{l} (demo)</div>
                  <div className="mt-1 font-display text-lg font-bold text-white">{v}</div>
                </div>
              ))}
            </div>

            <div>
              <div className="mb-1.5 text-[12.5px] font-bold text-white/70">30-day floor history (demo)</div>
              <AreaChart
                points={loadSeries(detail.slug, '30d').points.map((p) => ({ t: p.t, v: p.floor }))}
                label="Floor"
                source={DEMO_SOURCE}
                updatedAt={new Date().toISOString()}
                color="#a855f7"
                fillFrom="rgba(168,85,247,0.3)"
                unit="units"
              />
            </div>

            {aiSummary && (
              <div className="rounded-xl border border-white/10 bg-black/40 p-4 text-[13.5px] leading-relaxed text-white/75">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/40">AI summary</span>
                  <Button size="sm" variant="subtle" onClick={() => setAiSummary(null)}>
                    Dismiss
                  </Button>
                </div>
                <div className="whitespace-pre-wrap">{aiSummary}</div>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" onClick={() => aiSummaryFor(detail)} loading={aiBusy}>
                ✦ Summarize with AI
              </Button>
              <Button variant="ghost" onClick={() => saveToWatchlist(detail)} disabled={data.watchlist.some((w) => w.slug === detail.slug)}>
                {data.watchlist.some((w) => w.slug === detail.slug) ? '✓ In watchlist' : '☆ Save to watchlist'}
              </Button>
              <Button onClick={() => createReport(detail)} loading={reportBusy} icon={<Icon name="doc" size={14} />}>
                Create research report
              </Button>
            </div>
            <p className="text-[11.5px] text-white/40">
              Generated for: {user?.displayName ?? 'guest'} · {new Date().toISOString().slice(0, 10)} · AI summary uses
              the connected provider or a labelled demo reply.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
