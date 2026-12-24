// Email/password sign-in, registration and password recovery — the same
// Supabase Auth accounts as the web app. Clear error messages, no fake
// success states.

import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { colors, radius, spacing } from '../theme';

type Mode = 'signin' | 'signup' | 'forgot';

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setInfo(null);
    if (!supabase) {
      setError('Supabase is not configured for the mobile app. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env.');
      return;
    }
    if (!email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (err) setError(err.message);
        // session listener in App.tsx navigates on success
      } else if (mode === 'signup') {
        if (password.length < 8) {
          setError('Password must be at least 8 characters.');
          return;
        }
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { display_name: name.trim() } },
        });
        if (err) setError(err.message);
        else if (!data.session) setInfo('Account created. Check your email to confirm, then sign in.');
        // else: session listener navigates
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
        if (err) setError(err.message);
        else setInfo('Password reset email sent — check your inbox.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
      <View style={styles.brand}>
        <View style={styles.logo}>
          <Text style={styles.logoMark}>✦</Text>
        </View>
        <Text style={styles.title}>NFT AI AGENT</Text>
        <Text style={styles.subtitle}>AI workspace for research & creation</Text>
        {!supabaseConfigured && <Text style={styles.warn}>⚠ Backend not configured</Text>}
      </View>

      <View style={styles.card}>
        <View style={styles.tabs}>
          {(
            [
              ['signin', 'Sign in'],
              ['signup', 'Sign up'],
              ['forgot', 'Reset'],
            ] as [Mode, string][]
          ).map(([m, label]) => (
            <Pressable key={m} onPress={() => { setMode(m); setError(null); setInfo(null); }} style={[styles.tab, mode === m && styles.tabActive]}>
              <Text style={[styles.tabText, mode === m && styles.tabTextActive]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {error && <Text style={styles.error}>⚠ {error}</Text>}
        {info && <Text style={styles.info}>ℹ {info}</Text>}

        {mode === 'signup' && (
          <TextInput style={styles.input} placeholder="Display name" placeholderTextColor="rgba(255,255,255,0.3)" value={name} onChangeText={setName} autoCapitalize="words" />
        )}
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="rgba(255,255,255,0.3)"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          textContentType="emailAddress"
        />
        {mode !== 'forgot' && (
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType={mode === 'signup' ? 'newPassword' : 'password'}
          />
        )}

        <Pressable style={[styles.button, busy && { opacity: 0.6 }]} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset email'}</Text>}
        </Pressable>

        <Text style={styles.footnote}>
          Educational workspace · no wallets, private keys or trades.{'\n'}By continuing you agree this is a demo-friendly research tool.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: spacing(5) },
  brand: { alignItems: 'center', marginBottom: spacing(6) },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 18,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing(3),
  },
  logoMark: { fontSize: 30, color: '#fff' },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 4 },
  warn: { color: colors.warn, fontSize: 12, marginTop: 10, fontWeight: '700' },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing(5),
    gap: spacing(3),
  },
  tabs: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: radius.md, padding: 4 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: radius.sm, alignItems: 'center' },
  tabActive: { backgroundColor: colors.violet },
  tabText: { color: colors.muted, fontWeight: '700', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  input: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.md,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
  },
  button: {
    backgroundColor: colors.violet,
    borderRadius: radius.md,
    paddingVertical: 15,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  error: { color: '#fca5a5', fontSize: 13, lineHeight: 18 },
  info: { color: '#93c5fd', fontSize: 13, lineHeight: 18 },
  footnote: { color: 'rgba(255,255,255,0.35)', fontSize: 11, textAlign: 'center', lineHeight: 16 },
});
