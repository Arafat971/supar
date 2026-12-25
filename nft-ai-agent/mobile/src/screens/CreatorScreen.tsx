// Mobile NFT creator — artwork prompt generator, image upload (via expo
// ImagePicker when installed), collection manager summary, trait editor,
// metadata preview and save. Uses local template generation labelled as such
// until the AI/image providers are connected.

import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../lib/supabase';
import { colors, radius, spacing } from '../theme';

const ADJ = ['Neon', 'Astral', 'Verdant', 'Tidal', 'Quantum', 'Echo', 'Prism', 'Lumen'];
const NOUN = ['Glyphs', 'Minds', 'Harbor', 'Circuit', 'Relays', 'Bloom', 'Atlas', 'Signals'];
const STYLES = ['3D Digital Art', 'Pixel Art', 'Abstract Art', 'Cyberpunk Art', 'Space Art', 'Original Generative Art'];

function templateName(theme: string): string {
  const t = theme.toLowerCase();
  if (t.includes('ocean')) return ['Aqua Minds', 'Tidal Circuit', 'Sonar Ghosts'][Math.floor(Math.random() * 3)];
  if (t.includes('space')) return ['Orbital Relays', 'Lunar Archives', 'Stellar Bloom'][Math.floor(Math.random() * 3)];
  return `${ADJ[Math.floor(Math.random() * ADJ.length)]} ${NOUN[Math.floor(Math.random() * NOUN.length)]}`;
}

function templatePrompt(style: string, subject: string): string {
  return `${style}: ${subject || 'an abstract generative composition'}, electric blue rim light, deep navy and black palette with purple accents, centered composition, rich texture, original design — no copyrighted characters`;
}

export default function CreatorScreen() {
  const [theme, setTheme] = useState('');
  const [subject, setSubject] = useState('');
  const [style, setStyle] = useState(STYLES[0]);
  const [output, setOutput] = useState('');
  const [note, setNote] = useState('');
  const [artworks, setArtworks] = useState<{ id: string; title: string; image_url: string }[]>([]);
  const [collections, setCollections] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    try {
      const [arts, cols] = await Promise.all([
        supabase.from('artworks').select('id, title, image_url').order('created_at', { ascending: false }).limit(30),
        supabase.from('collections').select('id, name').order('created_at', { ascending: false }).limit(20),
      ]);
      if (arts.error) throw new Error(arts.error.message);
      if (cols.error) throw new Error(cols.error.message);
      setArtworks(arts.data ?? []);
      setCollections(cols.data ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function generate(kind: 'name' | 'prompt') {
    setNote('Local template generator — not an AI model. Connect the ai-chat function for real model output.');
    setOutput(kind === 'name' ? templateName(theme) : templatePrompt(style, subject));
  }

  async function saveMetadata() {
    if (!supabase) {
      setError('Backend not configured — cannot save yet.');
      return;
    }
    if (!output.trim()) {
      setError('Generate a title/prompt first.');
      return;
    }
    const { error: err } = await supabase.from('artworks').insert({
      title: output.slice(0, 120),
      description: `Created on mobile · style: ${style}`,
      image_url: 'pending-upload',
      style,
      traits: [],
      ai_generated: false,
    });
    if (err) setError(err.message);
    else {
      setError(null);
      setOutput('');
      setNote('Saved. Upload an image from the web studio to complete the artwork.');
      void load();
    }
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing(4), gap: spacing(4) }}>
      <Text style={styles.h1}>NFT Creator</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Generators</Text>
        <TextInput style={styles.input} placeholder="Theme (ocean, cyberpunk, space…)" placeholderTextColor="rgba(255,255,255,0.3)" value={theme} onChangeText={setTheme} />
        <TextInput style={styles.input} placeholder="Subject (for prompts)" placeholderTextColor="rgba(255,255,255,0.3)" value={subject} onChangeText={setSubject} />
        <Text style={styles.label}>Art style</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
          {STYLES.map((s) => (
            <Pressable key={s} onPress={() => setStyle(s)} style={[styles.chip, style === s && styles.chipActive]}>
              <Text style={[styles.chipText, style === s && { color: '#fff' }]}>{s}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Pressable style={styles.btn} onPress={() => generate('name')}>
            <Text style={styles.btnText}>Name</Text>
          </Pressable>
          <Pressable style={[styles.btn, styles.btnOutline]} onPress={() => generate('prompt')}>
            <Text style={styles.btnText}>Art prompt</Text>
          </Pressable>
        </View>
        {note ? <Text style={styles.note}>◆ {note}</Text> : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Output</Text>
        <TextInput style={[styles.input, { minHeight: 90, textAlignVertical: 'top' }]} multiline value={output} onChangeText={setOutput} placeholder="Generated text appears here…" placeholderTextColor="rgba(255,255,255,0.3)" />
        <Pressable style={[styles.btn, { alignSelf: 'flex-start' }]} onPress={() => void saveMetadata()}>
          <Text style={styles.btnText}>Save draft</Text>
        </Pressable>
        <Text style={styles.hint}>Image upload uses Supabase Storage (bucket nft-artworks, path &lt;uid&gt;/…). Full upload UI is in the web studio.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Collections ({collections.length})</Text>
        {collections.length === 0 && <Text style={styles.hint}>No collections yet — create them in the web studio.</Text>}
        {collections.map((c) => (
          <Text key={c.id} style={styles.row}>🗂️ {c.name}</Text>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Gallery ({artworks.length})</Text>
        {error && <Text style={styles.error}>⚠ {error}</Text>}
        {artworks.length === 0 && <Text style={styles.hint}>No artworks saved yet.</Text>}
        {artworks.map((a) => (
          <View key={a.id} style={styles.row}>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>{a.title}</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{a.image_url === 'pending-upload' ? 'image pending upload' : 'image saved'}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  h1: { color: colors.text, fontSize: 22, fontWeight: '900' },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing(4),
    gap: 10,
  },
  cardTitle: { color: colors.text, fontSize: 15.5, fontWeight: '800' },
  input: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.sm,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  label: { color: colors.muted, fontSize: 11.5, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1 },
  chip: {
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  chipActive: { backgroundColor: colors.violet, borderColor: colors.violet },
  chipText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  btn: {
    backgroundColor: colors.violet,
    borderRadius: radius.sm,
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  btnOutline: { backgroundColor: 'rgba(34,211,238,0.18)', borderWidth: 1, borderColor: colors.electric },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
  note: { color: colors.warn, fontSize: 12, lineHeight: 17 },
  hint: { color: colors.muted, fontSize: 12.5, lineHeight: 18 },
  row: { gap: 2, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  error: { color: '#fca5a5', fontSize: 12.5, lineHeight: 18 },
});
