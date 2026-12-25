// Mobile dashboard — welcome, profile summary, counts of saved records,
// AI usage note and research reports. Reads from Supabase (RLS-scoped) when
// configured; otherwise shows a clear "backend not configured" state.

import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { colors, radius, spacing } from '../theme';

interface Stats {
  projects: number;
  collections: number;
  artworks: number;
  reports: number;
}

export default function HomeScreen() {
  const [stats, setStats] = useState<Stats>({ projects: 0, collections: 0, artworks: 0, reports: 0 });
  const [profile, setProfile] = useState<{ display_name?: string; email?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) {
      setError('Backend not configured — set EXPO_PUBLIC_SUPABASE_URL / ANON_KEY and apply supabase/schema.sql.');
      return;
    }
    setError(null);
    const count = async (table: string) => {
      const { count, error: err } = await supabase.from(table).select('*', { count: 'exact', head: true });
      if (err) throw new Error(`${table}: ${err.message}`);
      return count ?? 0;
    };
    try {
      const [projects, collections, artworks, reports] = await Promise.all([
        count('nft_projects'),
        count('collections'),
        count('artworks'),
        count('research_reports'),
      ]);
      setStats({ projects, collections, artworks, reports });
      const { data: userData } = await supabase.auth.getUser();
      if (userData.user) {
        const { data: prof } = await supabase.from('profiles').select('display_name, email').eq('id', userData.user.id).maybeSingle();
        setProfile(prof ?? { email: userData.user.email });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ padding: spacing(4), gap: spacing(4) }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.electric} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
    >
      <View style={styles.hero}>
        <Text style={styles.heroBadge}>DEMO-FRIENDLY WORKSPACE</Text>
        <Text style={styles.heroTitle}>Welcome to NFT AI AGENT.</Text>
        <Text style={styles.heroSub}>
          {profile?.display_name ? `Hello, ${profile.display_name}. ` : ''}Your saved records at a glance — no market figures are shown without a
          labelled source.
        </Text>
      </View>

      {error && <Text style={styles.error}>⚠ {error}</Text>}

      <View style={styles.grid}>
        {(
          [
            ['NFT projects', stats.projects],
            ['Collections', stats.collections],
            ['Artworks', stats.artworks],
            ['Research reports', stats.reports],
          ] as [string, number][]
        ).map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <Text style={styles.statValue}>{value}</Text>
            <Text style={styles.statLabel}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>AI usage</Text>
        <Text style={styles.cardBody}>
          Daily request limits are enforced server-side when the ai-chat function is connected. Your plan usage appears here once the backend is
          linked.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Safety</Text>
        <Text style={styles.cardBody}>
          No private keys · no seed phrases · no blockchain transactions · demo data always labelled.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing(5),
    gap: spacing(2),
  },
  heroBadge: { color: colors.electric, fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  heroTitle: { color: colors.text, fontSize: 24, fontWeight: '900' },
  heroSub: { color: colors.muted, fontSize: 13.5, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing(3) },
  stat: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing(4),
    minWidth: '46%',
    flexGrow: 1,
  },
  statValue: { color: colors.text, fontSize: 30, fontWeight: '900' },
  statLabel: { color: colors.muted, fontSize: 12.5, marginTop: 4 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing(4),
    gap: 6,
  },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '800' },
  cardBody: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  error: { color: '#fca5a5', fontSize: 13, lineHeight: 19 },
});
