// Market dataset module.
//
// ⚠️ Everything in this file is SYNTHETIC. Fictional collections, generated
// series, no real prices. When a real provider (OpenSea / Reservoir / chain
// indexer) is connected server-side, replace `loadSeries` with the provider
// call and keep the `source` + `updatedAt` labels honest.

export const DEMO_DATA_LABEL = 'DEMO DATA — synthetic, not live market data';
export const DEMO_SOURCE = 'Demo dataset (synthetic, generated in-browser)';

export type Range = '24h' | '7d' | '30d' | '90d';

export const RANGES: { key: Range; label: string; points: number; stepMs: number }[] = [
  { key: '24h', label: '24 hours', points: 24, stepMs: 3600_000 },
  { key: '7d', label: '7 days', points: 7 * 4, stepMs: 6 * 3600_000 },
  { key: '30d', label: '30 days', points: 30, stepMs: 86400_000 },
  { key: '90d', label: '90 days', points: 90, stepMs: 86400_000 },
];

export interface MarketPoint {
  t: number;
  floor: number;
  volume: number;
  sales: number;
  holders: number;
}

export interface MarketSeries {
  slug: string;
  range: Range;
  points: MarketPoint[];
  source: string;
  updatedAt: string;
  synthetic: true;
}

export interface DemoCollection {
  slug: string;
  name: string;
  chain: string;
  category: string;
  description: string;
  /** Synthetic values — never presented as real. */
  items: number;
  floorNow: number;
  changePct: number;
  volume7d: number;
  owners: number;
}

/** Fictional collections so no real brand is ever paired with invented numbers. */
export const DEMO_COLLECTIONS: DemoCollection[] = [
  {
    slug: 'neon-glyphs',
    name: 'Neon Glyphs',
    chain: 'demo-chain',
    category: 'Art',
    description: 'Fictional generative glyph series exploring light refraction. Demo entry — synthetic statistics only.',
    items: 4444,
    floorNow: 0.42,
    changePct: 6.2,
    volume7d: 318,
    owners: 1876,
  },
  {
    slug: 'aqua-minds',
    name: 'Aqua Minds',
    chain: 'demo-chain',
    category: 'Art',
    description: 'Fictional portraits of synthetic ocean intelligences. Demo entry — synthetic statistics only.',
    items: 3333,
    floorNow: 0.87,
    changePct: -3.1,
    volume7d: 512,
    owners: 1440,
  },
  {
    slug: 'pixel-harbor',
    name: 'Pixel Harbor',
    chain: 'demo-chain',
    category: 'Gaming',
    description: 'Fictional 16-bit harbor creature set with a shipped mini-game. Demo entry only.',
    items: 5000,
    floorNow: 0.11,
    changePct: 1.4,
    volume7d: 96,
    owners: 2903,
  },
  {
    slug: 'tidal-circuit',
    name: 'Tidal Circuit',
    chain: 'demo-chain',
    category: 'Generative',
    description: 'Fictional long-form generative coral circuits. Demo entry — synthetic statistics only.',
    items: 10000,
    floorNow: 0.05,
    changePct: -0.8,
    volume7d: 44,
    owners: 3610,
  },
  {
    slug: 'orbital-relays',
    name: 'Orbital Relays',
    chain: 'demo-chain',
    category: 'Sci-Fi',
    description: 'Fictional satellite-relay station collectibles. Demo entry — synthetic statistics only.',
    items: 2222,
    floorNow: 1.24,
    changePct: 9.7,
    volume7d: 741,
    owners: 902,
  },
  {
    slug: 'ghost-orchestra',
    name: 'Ghost Orchestra',
    chain: 'demo-chain',
    category: 'Music',
    description: 'Fictional spectral musician profiles. Demo entry — synthetic statistics only.',
    items: 1111,
    floorNow: 0.63,
    changePct: -5.5,
    volume7d: 210,
    owners: 640,
  },
  {
    slug: 'verdant-mechs',
    name: 'Verdant Mechs',
    chain: 'demo-chain',
    category: 'Characters',
    description: 'Fictional overgrown mech characters. Demo entry — synthetic statistics only.',
    items: 6000,
    floorNow: 0.28,
    changePct: 2.9,
    volume7d: 155,
    owners: 2210,
  },
  {
    slug: 'signal-dunes',
    name: 'Signal Dunes',
    chain: 'demo-chain',
    category: 'Abstract',
    description: 'Fictional desert signal-tower abstractions. Demo entry — synthetic statistics only.',
    items: 777,
    floorNow: 0.95,
    changePct: 0.2,
    volume7d: 88,
    owners: 415,
  },
];

function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic synthetic series for a fictional collection slug. */
export function loadSeries(slug: string, range: Range): MarketSeries {
  const meta = RANGES.find((r) => r.key === range) ?? RANGES[2];
  const col = DEMO_COLLECTIONS.find((c) => c.slug === slug);
  const base = col?.floorNow ?? 0.5;
  const rand = mulberry32(hashSeed(`${slug}:${range}`));
  const points: MarketPoint[] = [];
  const now = Date.now();
  let floor = base * (0.82 + rand() * 0.2);
  let holders = Math.round((col?.owners ?? 1000) * (0.94 + rand() * 0.05));
  for (let i = meta.points - 1; i >= 0; i--) {
    const drift = (rand() - 0.48) * 0.045;
    floor = Math.max(0.005, floor * (1 + drift));
    const volume = Math.round((col?.volume7d ?? 100) * (0.04 + rand() * 0.06) * (range === '24h' ? 0.35 : 1));
    const sales = Math.max(0, Math.round(volume / Math.max(0.01, floor) / 40));
    holders += Math.round((rand() - 0.45) * 6);
    points.push({
      t: now - i * meta.stepMs,
      floor: Number(floor.toFixed(4)),
      volume,
      sales,
      holders: Math.max(50, holders),
    });
  }
  // Pin the last point to the catalogued synthetic floor so cards and charts agree.
  if (points.length) points[points.length - 1].floor = base;
  return {
    slug,
    range,
    points,
    source: DEMO_SOURCE,
    updatedAt: new Date().toISOString(),
    synthetic: true,
  };
}

export function trendSummary(series: MarketSeries): string {
  const pts = series.points;
  if (pts.length < 2) return 'Not enough points in the selected window.';
  const first = pts[0].floor;
  const last = pts[pts.length - 1].floor;
  const chg = ((last - first) / first) * 100;
  const vol = pts.reduce((a, p) => a + p.volume, 0);
  const dir = chg > 1 ? 'higher' : chg < -1 ? 'lower' : 'roughly flat';
  return `Over the selected ${RANGES.find((r) => r.key === series.range)?.label ?? series.range} window the synthetic floor moved ${dir} (${chg >= 0 ? '+' : ''}${chg.toFixed(1)}%) with ${vol.toLocaleString()} demo volume units across ${pts.length} points. This is generated demo data, not an observation of any real market.`;
}

/** Aggregate market overview from the synthetic catalog (always labeled). */
export function marketOverview() {
  const volume = DEMO_COLLECTIONS.reduce((a, c) => a + c.volume7d, 0);
  return {
    tracked: DEMO_COLLECTIONS.length,
    volume7d: volume,
    avgChange: DEMO_COLLECTIONS.reduce((a, c) => a + c.changePct, 0) / DEMO_COLLECTIONS.length,
    source: DEMO_SOURCE,
    updatedAt: new Date().toISOString(),
    synthetic: true as const,
  };
}

export function findCollection(slug: string): DemoCollection | undefined {
  return DEMO_COLLECTIONS.find((c) => c.slug === slug);
}
