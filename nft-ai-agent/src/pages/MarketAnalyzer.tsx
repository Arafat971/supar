// Market Analyzer — market overview, charts with range selection, trend
// summaries. ALL figures are from the labelled synthetic demo dataset until a
// public data provider is connected server-side.

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AreaChart, BarChart } from '../components/charts';
import { Badge, Button, Card, DemoBadge, Icon, InfoNote, SectionHeader, Select, Tabs } from '../components/ui';
import {
  DEMO_COLLECTIONS,
  DEMO_DATA_LABEL,
  DEMO_SOURCE,
  RANGES,
  loadSeries,
  marketOverview,
  trendSummary,
  type Range,
} from '../lib/market';
import { useApp } from '../lib/store';
import { formatCompact, formatNumber, formatPercent } from '../lib/format';

export default function MarketAnalyzer() {
  const [range, setRange] = useState<Range>('7d');
  const [slug, setSlug] = useState(DEMO_COLLECTIONS[0].slug);
  const [tab, setTab] = useState('overview');
  const { data, addWatch } = useApp();
  const nav = useNavigate();

  const overview = useMemo(() => marketOverview(), []);
  const series = useMemo(() => loadSeries(slug, range), [slug, range]);
  const trend = useMemo(() => trendSummary(series), [series]);
  const watched = data.watchlist.some((w) => w.slug === slug);

  const floorPoints = series.points.map((p) => ({ t: p.t, v: p.floor }));
  const volumePoints = series.points.map((p) => ({ t: p.t, v: p.volume }));
  const salesPoints = series.points.map((p) => ({ t: p.t, v: p.sales }));

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Market Analyzer"
        sub="Market overview, historical charts and trend summaries — provenance always visible."
        actions={
          <Tabs
            items={[
              { key: 'overview', label: 'Overview', icon: '📈' },
              { key: 'charts', label: 'Charts', icon: '📉' },
              { key: 'provider', label: 'Data providers', icon: '🔌' },
            ]}
            active={tab}
            onChange={setTab}
            className="border-0 pb-0"
          />
        }
      />

      <InfoNote tone="demo">
        <strong>{DEMO_DATA_LABEL}.</strong> Every number, chart and trend on this page comes from a synthetic dataset
        generated in your browser for demonstration. No live NFT market data is connected, and nothing here is
        financial advice.
      </InfoNote>

      {tab === 'overview' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4 sm:p-5">
              <div className="text-[11.5px] font-bold uppercase tracking-wider text-white/40">Tracked collections</div>
              <div className="mt-2 font-display text-3xl font-bold text-white">{overview.tracked}</div>
              <div className="mt-1.5 flex items-center gap-2">
                <Badge tone="demo">Demo catalog</Badge>
              </div>
            </Card>
            <Card className="p-4 sm:p-5">
              <div className="text-[11.5px] font-bold uppercase tracking-wider text-white/40">7-day volume (demo)</div>
              <div className="mt-2 font-display text-3xl font-bold text-white">{formatCompact(overview.volume7d)}</div>
              <div className="mt-1.5 text-[11.5px] text-white/40">units · synthetic</div>
            </Card>
            <Card className="p-4 sm:p-5">
              <div className="text-[11.5px] font-bold uppercase tracking-wider text-white/40">Avg. 7d change (demo)</div>
              <div className={cx2('mt-2 font-display text-3xl font-bold', overview.avgChange >= 0 ? 'text-emerald-300' : 'text-red-300')}>
                {formatPercent(overview.avgChange)}
              </div>
              <div className="mt-1.5 text-[11.5px] text-white/40">synthetic sample</div>
            </Card>
            <Card className="p-4 sm:p-5">
              <div className="text-[11.5px] font-bold uppercase tracking-wider text-white/40">Data freshness</div>
              <div className="mt-2 font-display text-[19px] font-bold text-white">{new Date(overview.updatedAt).toLocaleTimeString()}</div>
              <div className="mt-1.5 text-[11.5px] text-white/40">generated on load · no refresh interval</div>
            </Card>
          </div>

          <Card className="p-4 sm:p-5">
            <SectionHeader
              title="Collection activity"
              sub={`Source: ${DEMO_SOURCE}`}
              actions={<Badge tone="demo">Synthetic</Badge>}
            />
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px]">
                <thead>
                  <tr className="border-b border-white/10 text-[10.5px] uppercase tracking-wider text-white/40">
                    <th className="py-2.5 pr-3">Collection</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3 text-right">Items</th>
                    <th className="py-2.5 pr-3 text-right">Floor (demo)</th>
                    <th className="py-2.5 pr-3 text-right">7d Δ (demo)</th>
                    <th className="py-2.5 pr-3 text-right">7d vol (demo)</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {DEMO_COLLECTIONS.map((c) => (
                    <tr key={c.slug} className="border-b border-white/[0.05] text-white/75 transition-colors hover:bg-white/[0.03]">
                      <td className="py-3 pr-3">
                        <button
                          onClick={() => {
                            setSlug(c.slug);
                            setTab('charts');
                          }}
                          className="font-semibold text-white hover:text-electric"
                        >
                          {c.name}
                        </button>
                        <div className="text-[11px] text-white/35">{c.chain}</div>
                      </td>
                      <td className="py-3 pr-3 text-white/60">{c.category}</td>
                      <td className="py-3 pr-3 text-right">{formatNumber(c.items)}</td>
                      <td className="py-3 pr-3 text-right font-mono">{c.floorNow.toFixed(3)}</td>
                      <td className={cx2('py-3 pr-3 text-right font-bold', c.changePct >= 0 ? 'text-emerald-300' : 'text-red-300')}>
                        {formatPercent(c.changePct)}
                      </td>
                      <td className="py-3 pr-3 text-right">{formatCompact(c.volume7d)}</td>
                      <td className="py-3 text-right">
                        <Button size="sm" variant="subtle" onClick={() => nav(`/research?collection=${c.slug}`)}>
                          Research
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[11.5px] text-white/40">
              Values marked “demo” are synthetic. When a provider is connected, replace this table and keep the source +
              timestamp columns.
            </p>
          </Card>
        </>
      )}

      {tab === 'charts' && (
        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="font-display text-[15px] font-bold text-white">Historical charts</h3>
                <p className="mt-1 text-[12.5px] text-white/45">
                  Floor, volume and sales series for a selected demo collection.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={slug} onChange={(e) => setSlug(e.target.value)} className="w-auto min-w-[180px]" aria-label="Collection">
                  {DEMO_COLLECTIONS.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </Select>
                <div className="flex gap-1 rounded-lg border border-white/10 bg-black/30 p-1">
                  {RANGES.map((r) => (
                    <button
                      key={r.key}
                      onClick={() => setRange(r.key)}
                      className={cx2(
                        'rounded-md px-2.5 py-1.5 text-[11.5px] font-bold transition-colors',
                        range === r.key ? 'bg-neon-purple/30 text-white' : 'text-white/45 hover:text-white',
                      )}
                    >
                      {r.key}
                    </button>
                  ))}
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSlug(slug)} icon={<Icon name="refresh" size={13} />}>
                  Refresh
                </Button>
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <DemoBadge label="Demo series" />
              <span className="text-[11.5px] text-white/40">
                Window: {RANGES.find((r) => r.key === range)?.label} · {series.points.length} points · last updated{' '}
                {new Date(series.updatedAt).toLocaleString()}
              </span>
            </div>

            <div className="space-y-5">
              <div>
                <div className="mb-1.5 text-[12.5px] font-bold text-white/70">Floor price (demo units)</div>
                <AreaChart points={floorPoints} label="Floor price" source={series.source} updatedAt={series.updatedAt} color="#38bdf8" fillFrom="rgba(56,189,248,0.3)" unit="units" />
              </div>
              <div>
                <div className="mb-1.5 text-[12.5px] font-bold text-white/70">Trading volume (demo units)</div>
                <BarChart points={volumePoints} label="Volume" source={series.source} updatedAt={series.updatedAt} color="#a855f7" />
              </div>
              <div>
                <div className="mb-1.5 text-[12.5px] font-bold text-white/70">Sales count (demo)</div>
                <AreaChart points={salesPoints} label="Sales" source={series.source} updatedAt={series.updatedAt} color="#34d399" fillFrom="rgba(52,211,153,0.25)" format={(v) => String(Math.round(v))} unit="sales" />
              </div>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <SectionHeader title="Market trend summary" sub="Computed from the selected demo window" actions={<Badge tone="demo">Synthetic</Badge>} />
            <p className="text-sm leading-relaxed text-white/70">{trend}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { label: 'Window start floor', value: series.points[0]?.floor.toFixed(3) ?? '—' },
                { label: 'Window end floor', value: series.points[series.points.length - 1]?.floor.toFixed(3) ?? '—' },
                { label: 'Window volume sum', value: formatCompact(series.points.reduce((a, p) => a + p.volume, 0)) },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-white/40">{s.label}</div>
                  <div className="mt-1 font-display text-xl font-bold text-white">{s.value}</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'provider' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Public data providers" sub="Integrate legitimately — official APIs only" />
            <div className="space-y-3">
              {[
                {
                  name: 'OpenSea API',
                  url: 'https://docs.opensea.io/',
                  desc: 'Official marketplace API for collection metadata and listings. Requires an API key held server-side.',
                },
                {
                  name: 'Reservoir',
                  url: 'https://docs.reservoir.tools/',
                  desc: 'Aggregated NFT orders and sales across marketplaces with historical endpoints.',
                },
                {
                  name: 'Public chain indexers',
                  url: 'https://docs.alchemy.com/',
                  desc: 'On-chain transfer/event data via a public RPC or indexer — verify contracts directly.',
                },
              ].map((p) => (
                <div key={p.name} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-white">{p.name}</span>
                    <Badge tone="warn">Not connected</Badge>
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/55">{p.desc}</p>
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-semibold text-electric hover:underline">
                    Official docs <Icon name="arrow" size={12} />
                  </a>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-4 sm:p-5">
            <SectionHeader title="Integration requirements" />
            <ul className="space-y-2.5 text-[13.5px] leading-relaxed text-white/65">
              {[
                'Credentials live only in Supabase Edge Function secrets — never in the browser bundle.',
                'Respect provider rate limits; cache responses and record refresh timestamps.',
                'Display the provider name and last-updated time next to every figure.',
                'Show unavailable data as unavailable — never interpolate invented prices.',
                'Admins configure providers in Admin → API management; usage is monitored there.',
              ].map((t) => (
                <li key={t} className="flex gap-2.5">
                  <span className="mt-1 grid h-4.5 w-4.5 shrink-0 place-items-center rounded bg-electric/15 text-electric">
                    <Icon name="check" size={11} strokeWidth={2.6} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <Button className="mt-4" variant="ghost" onClick={() => nav('/admin?tab=api')}>
              Open admin API settings <Icon name="arrow" size={14} />
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}

function cx2(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}
