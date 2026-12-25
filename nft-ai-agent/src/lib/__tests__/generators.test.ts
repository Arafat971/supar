import { calculateRarity, generateArtPrompt, generateCollectionName, generateDescription, generateNftTitle, generateTraits, TRAIT_CATEGORIES } from '../generators';

describe('local template generators', () => {
  it('generates a collection name', () => {
    const name = generateCollectionName('ocean');
    expect(name.length).toBeGreaterThan(3);
  });

  it('generates titles and descriptions', () => {
    const title = generateNftTitle('Neon Glyphs');
    expect(title).toContain('Neon Glyphs');
    const desc = generateDescription('Test Piece', 'cyberpunk');
    expect(desc.length).toBeGreaterThan(20);
  });

  it('builds prompts that forbid copyrighted characters', () => {
    const p = generateArtPrompt('Cyberpunk Art', 'a lighthouse');
    expect(p).toContain('Cyberpunk Art');
    expect(p).toContain('no copyrighted characters');
  });

  it('generates one trait per standard category', () => {
    const traits = generateTraits();
    expect(traits).toHaveLength(TRAIT_CATEGORIES.length);
    expect(traits.every((t) => t.value.length > 0)).toBe(true);
  });
});

describe('rarity calculator', () => {
  it('computes percentages from supplied counts', () => {
    const rows = [
      { category: 'Eyes', name: 'Eyes', value: 'Laser', count: 25 },
      { category: 'Eyes', name: 'Eyes', value: 'Soft', count: 75 },
    ];
    const res = calculateRarity(rows);
    expect(res).toHaveLength(2);
    expect(res[0].rarityPct).toBeCloseTo(25, 5); // rarest first
    expect(res[0].rank).toBe(1);
    expect(res[0].supply).toBe(100);
  });

  it('returns empty for zero supply', () => {
    expect(calculateRarity([{ category: 'Eyes', name: 'Eyes', value: 'x', count: 0 }])).toEqual([]);
  });
});
