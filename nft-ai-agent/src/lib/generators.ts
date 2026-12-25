// Local template generators — deterministic-ish combinatorial helpers.
// These are NOT an AI model. The UI labels every result "local template
// generator". When the ai-chat edge function is configured, the app offers a
// real AI path instead.

import type { Trait } from './types';

function pick<T>(arr: readonly T[], seed?: number): T {
  const i =
    seed !== undefined
      ? Math.abs(Math.floor(seed)) % arr.length
      : Math.floor(Math.random() * arr.length);
  return arr[i];
}

function titleCase(s: string): string {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

const ADJ = ['Neon', 'Astral', 'Verdant', 'Tidal', 'Quantum', 'Echo', 'Prism', 'Solar', 'Umbral', 'Cipher', 'Lumen', 'Rift'];
const NOUN = ['Glyphs', 'Minds', 'Harbor', 'Circuit', 'Relays', 'Orchestra', 'Mechs', 'Dunes', 'Archives', 'Signals', 'Bloom', 'Atlas'];
const THEME_HINTS = ['cyberpunk', 'ocean', 'forest', 'space', 'retro', 'minimal', 'fantasy', 'desert'];

export function generateCollectionName(theme = ''): string {
  const t = theme.toLowerCase();
  if (t.includes('ocean') || t.includes('sea') || t.includes('water')) return pick(['Aqua Minds', 'Tidal Circuit', 'Coral Protocol', 'Sonar Ghosts']);
  if (t.includes('space') || t.includes('cosmic')) return pick(['Orbital Relays', 'Lunar Archives', 'Stellar Bloom', 'Void Cartographers']);
  if (t.includes('cyber') || t.includes('neon')) return pick(['Neon Glyphs', 'Cipher District', 'Rift Runners', 'Lumen Grid']);
  if (t.includes('forest') || t.includes('nature')) return pick(['Verdant Mechs', 'Moss Circuit', 'Wildwood Signals', 'Fern Protocols']);
  if (t.includes('retro') || t.includes('pixel')) return pick(['Pixel Harbor', 'Arcade Ghosts', 'CRT Dreams', '8-Bit Atelier']);
  return `${pick(ADJ)} ${pick(NOUN)}`;
}

export function generateNftTitle(collection = ''): string {
  const c = collection.trim() || 'Piece';
  const kinds = ['Genesis', 'Fragment', 'Echo', 'Prototype', 'Variant', 'Study', 'Manifest', 'Signal'];
  const n = String(Math.floor(Math.random() * 9000) + 1000);
  return `${c} — ${pick(kinds)} #${n}`;
}

export function generateDescription(name: string, theme = ''): string {
  const t = theme.trim() || pick(THEME_HINTS);
  const variants = [
    `${name} is a ${t}-inspired piece from an original demo collection concept. It pairs a deep navy field with electric light accents to create a high-contrast, screen-first composition.`,
    `An original study in ${t} aesthetics — ${name} explores layered geometry and violet-to-cyan gradients. Created as part of a personal collection workflow (demo data, no chain activity).`,
    `${name} continues a ${t} series focused on silhouette, rhythm and glow. Traits were organized with the in-app rarity tool; final rarity always depends on the complete collection dataset.`,
  ];
  return pick(variants);
}

export function generateArtPrompt(style: string, subject = ''): string {
  const subj = subject.trim() || pick(['a lighthouse made of glass', 'a mechanical hummingbird', 'an abandoned orbital station', 'a forest of circuit trees', 'a deep-sea explorer suit']);
  const light = pick(['electric blue rim light', 'violet volumetric glow', 'cyan bioluminescence', 'warm amber backlight', 'stark monochrome key light']);
  const comps = pick(['centered symmetrical composition', 'dynamic diagonal composition', 'close-up portrait framing', 'wide cinematic framing']);
  return `${style}: ${subj}, ${light}, deep navy and black palette with purple and electric blue accents, ${comps}, rich texture detail, high contrast, original design — no copyrighted characters`;
}

export const TRAIT_CATEGORIES = [
  'Background',
  'Character',
  'Eyes',
  'Clothing',
  'Accessories',
  'Headwear',
  'Special Features',
] as const;

const TRAIT_VALUES: Record<string, string[]> = {
  Background: ['Void Black', 'Deep Navy', 'Nebula Violet', 'Coral Sunset', 'Grid Cyan', 'Static Grey'],
  Character: ['Humanoid', 'Automaton', 'Spirit', 'Marine', 'Mech', 'Apparition'],
  Eyes: ['Laser Cyan', 'Soft Violet', 'Hypno Ring', 'Starlit', 'Visor', 'Hollow'],
  Clothing: ['Tech Jacket', 'Ritual Robe', 'Diver Suit', 'Neon Hoodie', 'Armor Set', 'Silk Wrap'],
  Accessories: ['Data Orb', 'Coral Blade', 'Signal Antenna', 'Glass Wings', 'Chain Locket', 'Jetpack'],
  Headwear: ['Crown of Light', 'Bucket Hat', 'Halo Ring', 'Circuit Helm', 'None', 'Tidal Crown'],
  'Special Features': ['Glow Outline', 'Double Exposure', 'Glitch Pass', 'Aurora Field', 'Pixel Dust', 'Prism Halo'],
};

export function generateTraits(): Trait[] {
  return TRAIT_CATEGORIES.map((cat) => ({
    category: cat,
    name: titleCase(cat),
    value: pick(TRAIT_VALUES[cat] ?? ['Default']),
  }));
}

export interface RarityRow {
  category: string;
  name: string;
  value: string;
  count: number;
}

export interface RarityResult extends RarityRow {
  supply: number;
  rarityPct: number;
  rank: number;
}

/**
 * Rarity from a SUPPLIED attribute count table. The result is only as
 * complete as the dataset the user enters — the UI states this explicitly.
 */
export function calculateRarity(rows: RarityRow[]): RarityResult[] {
  const supply = rows.reduce((a, r) => a + Math.max(0, r.count), 0);
  if (supply <= 0) return [];
  const withPct = rows.map((r) => ({
    ...r,
    supply,
    rarityPct: (Math.max(0, r.count) / supply) * 100,
  }));
  withPct.sort((a, b) => a.rarityPct - b.rarityPct);
  return withPct.map((r, i) => ({ ...r, rank: i + 1 }));
}

export const DEMO_STYLES = [
  '3D Digital Art',
  'Pixel Art',
  'Abstract Art',
  'Fantasy Characters',
  'Futuristic Art',
  'Minimalist Art',
  'Cartoon Illustration',
  'Cyberpunk Art',
  'Space Art',
  'Original Generative Art',
] as const;

export const DEMO_PALETTES = [
  { name: 'Void & Neon', colors: ['#04050c', '#8b5cf6', '#22d3ee'] },
  { name: 'Deep Sea', colors: ['#071026', '#3b82f6', '#34d399'] },
  { name: 'Sunset Circuit', colors: ['#1a0b2e', '#f472b6', '#fbbf24'] },
  { name: 'Monochrome', colors: ['#0a0a0a', '#737373', '#f5f5f5'] },
  { name: 'Aurora', colors: ['#0b1026', '#a855f7', '#22d3ee', '#34d399'] },
] as const;

export const ASPECT_RATIOS = ['1:1', '3:4', '4:3', '16:9', '9:16'] as const;
