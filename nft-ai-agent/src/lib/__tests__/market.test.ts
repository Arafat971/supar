import { DEMO_COLLECTIONS, DEMO_DATA_LABEL, DEMO_SOURCE, RANGES, loadSeries, marketOverview, trendSummary } from '../market';

describe('demo market dataset', () => {
  it('is explicitly labelled as demo data', () => {
    expect(DEMO_DATA_LABEL).toMatch(/DEMO/);
    expect(DEMO_SOURCE).toMatch(/synthetic/i);
  });

  it('uses fictional collections only (no real brands)', () => {
    const realBrands = ['bored ape', 'cryptopunks', 'azuki', 'doodles', 'opensea'];
    for (const c of DEMO_COLLECTIONS) {
      for (const b of realBrands) {
        expect(c.name.toLowerCase()).not.toContain(b);
        expect(c.slug).not.toContain(b.replace(/\s+/g, '-'));
      }
    }
  });

  it('returns the requested number of points for every range', () => {
    for (const r of RANGES) {
      const s = loadSeries(DEMO_COLLECTIONS[0].slug, r.key);
      expect(s.points).toHaveLength(r.points);
      expect(s.synthetic).toBe(true);
      expect(s.source).toBe(DEMO_SOURCE);
      expect(s.updatedAt).toBeTruthy();
      for (const p of s.points) {
        expect(Number.isFinite(p.floor)).toBe(true);
        expect(Number.isFinite(p.volume)).toBe(true);
        expect(p.floor).toBeGreaterThan(0);
      }
    }
  });

  it('produces deterministic series for the same slug+range', () => {
    const a = loadSeries('neon-glyphs', '7d');
    const b = loadSeries('neon-glyphs', '7d');
    expect(a.points.map((p) => p.floor)).toEqual(b.points.map((p) => p.floor));
  });

  it('writes trend summaries that disclaim synthetic data', () => {
    const t = trendSummary(loadSeries('aqua-minds', '30d'));
    expect(t).toMatch(/demo data/i);
  });

  it('computes an overview from the demo catalog', () => {
    const o = marketOverview();
    expect(o.tracked).toBe(DEMO_COLLECTIONS.length);
    expect(o.synthetic).toBe(true);
    expect(o.volume7d).toBeGreaterThan(0);
  });
});
