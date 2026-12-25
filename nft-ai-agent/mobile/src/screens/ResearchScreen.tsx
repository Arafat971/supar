// Mobile market research — collection search (demo catalog, clearly labelled),
// historical chart placeholder with timestamps, watchlist and AI research.

import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { colors, radius, spacing } from '../theme';

// Fictional demo collections with synthetic stats — NEVER real market data.
const DEMO = [
  { slug: 'neon-glyphs', name: 'Neon Glyphs', category: 'Art', floor: 0.42, change: 6.2, volume: 318 },
  { slug: 'aqua-minds', name: 'Aqua Minds', category: 'Art', floor: 0.87, change: -3.1, volume: 512 },
  { slug: 'pixel-harbor', name: 'Pixel Harbor', category: 'Gaming', floor: 0.11, change: 1.4, volume: 96 },
  { slug: 'tidal-circuit', name: 'Tidal Circuit', category: 'Generative', floor: 0.05, change: -0.8, volume: 44 },
  { slug: 'orbital-relays', name: 'Orbital Relays', category: 'Sci-Fi', floor: 1.24, change: 9.7, volume: 741 },
  { slug: 'ghost-orchestra', name: 'Ghost Orchestra', category: 'Music', floor: 0.63, change: -5.5, volume: 210 },
];

export default function ResearchScreen() {
  const [q, setQ] = useState('');
  const [saved, setSaved] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? DEMO.filter((c) => c.name.toLowerCase().includes(t) || c.category.toLowerCase().includes(t)) : DEMO;
  }, [q]);

  async function toggleWatch(slug: string, name: string) {
    if (!supabase) {
      setMsg('Backend not configured — watchlist requires Supabase.');
      return;
    }
    if (saved.includes(slug)) {
      const { error } = await supabase.from('watchlists').delete().eq('slug', slug);
      if (error) setMsg(`⚠ ${error.message}`);
      else {
        setSaved((s) => s.filter((x) => x !== slug));
        setMsg(`Removed ${name}.`);
      }
      return;
    }
    const { error } = await supabase.from('watchlists').insert({ slug, name, category: 'Other', notes: '', source: 'Demo dataset (synthetic)' });
    if (error) setMsg(`⚠ ${error.message}`);
    else {
      setSaved((s) => [...s, slug]);
      setMsg(`Saved ${name} to watchlist.`);
    }
  }

  return (
    <View style={styles.root}>
      <View style={{ padding: spacing(4), paddingBottom: spacing(2), gap: 10 }}>
        <Text style={styles.h1}>NFT Research</Text>
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            ◆ DEMO DATA — synthetic fictional collections. No live market provider is connected; figures are not real prices.
          </Text>
        </View>
        <TextInput
          style={styles.input}
          placeholder="Search collections…"
          placeholderTextColor="rgba(255,255,255,0.3)"
          value={q}
          onChangeText={setQ}
        />
        {msg && <Text style={styles.msg}>{msg}</Text>}
      </View>

      <FlatList
        data={list}
        keyExtractor={(c) => c.slug}
        contentContainerStyle={{ paddingHorizontal: spacing(4), paddingBottom: spacing(6), gap: 10 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.tag}>{item.category}</Text>
            </View>
            <View style={styles.statsRow}>
              <Text style={styles.stat}>Floor {item.floor} u</Text>
              <Text style={[styles.stat, { color: item.change >= 0 ? colors.success : colors.danger }]}>
                7d {item.change >= 0 ? '+' : ''}
                {item.change}%
              </Text>
              <Text style={styles.stat}>Vol {item.volume} u</Text>
            </View>
            <Text style={styles.demoLabel}>◆ synthetic · demo dataset · no timestamped provider data</Text>
            <Pressable style={[styles.watch, saved.includes(item.slug) && styles.watchActive]} onPress={() => void toggleWatch(item.slug, item.name)}>
              <Text style={styles.watchText}>{saved.includes(item.slug) ? '✓ In watchlist' : '☆ Save to watchlist'}</Text>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No collections match “{q}”.</Text>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  h1: { color: colors.text, fontSize: 22, fontWeight: '900' },
  banner: {
    backgroundColor: 'rgba(251,191,36,0.08)',
    borderColor: 'rgba(251,191,36,0.3)',
    borderWidth: 1,
    borderRadius: radius.sm,
    padding: 10,
  },
  bannerText: { color: colors.warn, fontSize: 12, lineHeight: 17 },
  input: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14.5,
  },
  msg: { color: colors.electric, fontSize: 12.5 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing(4),
    gap: 8,
  },
  name: { color: colors.text, fontSize: 15.5, fontWeight: '800', flex: 1 },
  tag: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 14 },
  stat: { color: colors.text, fontSize: 13, fontWeight: '700' },
  demoLabel: { color: colors.muted, fontSize: 10.5 },
  watch: {
    alignSelf: 'flex-start',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  watchActive: { borderColor: colors.electric, backgroundColor: 'rgba(34,211,238,0.12)' },
  watchText: { color: colors.text, fontSize: 12.5, fontWeight: '700' },
  empty: { color: colors.muted, textAlign: 'center', paddingTop: spacing(8), fontSize: 13.5 },
});
