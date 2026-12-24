// Mobile AI chat — conversation list, message input, send button, suggested
// questions, loading indicator, copy response. Live replies come from the
// ai-chat edge function; demo replies are labelled.

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { colors, radius, spacing } from '../theme';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  demo?: boolean;
}

const SUGGESTIONS = [
  'Explain how NFT minting works step by step',
  'What is a floor price and why does it move?',
  'Suggest 5 original collection names',
  'Write a cyberpunk art prompt for a lighthouse',
];

export default function ChatScreen() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, [messages.length, busy]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    setError(null);
    setInput('');
    const userMsg: Msg = { id: `u${Date.now()}`, role: 'user', content };
    setMessages((m) => [...m, userMsg]);
    setBusy(true);
    try {
      if (!supabase) {
        setMessages((m) => [
          ...m,
          { id: `a${Date.now()}`, role: 'assistant', content: '⚠ Backend not configured. Set EXPO_PUBLIC_SUPABASE_* and deploy the ai-chat function.', demo: true },
        ]);
        return;
      }
      const { data, error: fnError } = await supabase.functions.invoke('ai-chat', {
        body: {
          category: 'education',
          messages: [...messages, userMsg].map((m) => ({ role: m.role, content: m.content })),
        },
      });
      if (fnError) {
        const detail = (fnError as { context?: Response }).context ? await (fnError as { context: Response }).context.text().catch(() => fnError.message) : fnError.message;
        let msg = detail;
        try {
          const parsed = JSON.parse(detail);
          msg = parsed.error ?? detail;
        } catch {
          /* keep */
        }
        setMessages((m) => [...m, { id: `a${Date.now()}`, role: 'assistant', content: `⚠ ${msg}`, demo: true }]);
        return;
      }
      if (data?.content) {
        setMessages((m) => [...m, { id: `a${Date.now()}`, role: 'assistant', content: data.content, demo: Boolean(data.demo) }]);
      } else {
        setMessages((m) => [...m, { id: `a${Date.now()}`, role: 'assistant', content: '⚠ Empty response from provider.', demo: true }]);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing(4), gap: spacing(3) }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Ask the assistant anything</Text>
            <Text style={styles.emptySub}>Replies without a connected provider are clearly labelled as demo output.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.bubbleRow, item.role === 'user' && { justifyContent: 'flex-end' }]}>
            <View style={[styles.bubble, item.role === 'user' ? styles.bubbleUser : styles.bubbleAi]}>
              {item.role === 'assistant' && item.demo && <Text style={styles.demoTag}>◆ DEMO REPLY — no AI model contacted</Text>}
              <Text style={styles.bubbleText}>{item.content}</Text>
              {item.role === 'assistant' && (
                <Pressable onPress={() => navigator?.clipboard?.writeText?.(item.content)} style={styles.copyBtn}>
                  <Text style={styles.copyText}>⧉ Copy</Text>
                </Pressable>
              )}
            </View>
          </View>
        )}
      />

      {error && <Text style={styles.error}>⚠ {error}</Text>}

      <View style={styles.suggestions}>
        {SUGGESTIONS.map((s) => (
          <Pressable key={s} style={styles.chip} onPress={() => void send(s)} disabled={busy}>
            <Text style={styles.chipText}>{s}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Message…"
          placeholderTextColor="rgba(255,255,255,0.3)"
          multiline
        />
        <Pressable style={[styles.send, (busy || !input.trim()) && { opacity: 0.5 }]} onPress={() => void send(input)} disabled={busy || !input.trim()}>
          {busy ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.sendText}>Send</Text>}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  empty: { padding: spacing(8), alignItems: 'center', gap: 8 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  emptySub: { color: colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  bubbleRow: { flexDirection: 'row' },
  bubble: { maxWidth: '88%', borderRadius: radius.md, padding: spacing(3.5), gap: 8 },
  bubbleUser: { backgroundColor: 'rgba(59,130,246,0.35)' },
  bubbleAi: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
  bubbleText: { color: colors.text, fontSize: 14, lineHeight: 21 },
  demoTag: { color: colors.warn, fontSize: 10.5, fontWeight: '900', letterSpacing: 0.5 },
  copyBtn: { alignSelf: 'flex-end' },
  copyText: { color: colors.electric, fontSize: 12, fontWeight: '700' },
  error: { color: '#fca5a5', fontSize: 12.5, paddingHorizontal: spacing(4) },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: spacing(4),
    paddingBottom: spacing(2),
  },
  chip: {
    borderColor: colors.border,
    borderWidth: 1,
    backgroundColor: colors.card,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipText: { color: colors.muted, fontSize: 11.5 },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    padding: spacing(4),
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: '#0a0e20',
  },
  input: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    maxHeight: 110,
  },
  send: {
    backgroundColor: colors.violet,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  sendText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
