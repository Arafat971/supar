// Mobile profile — account info, notification preferences, password reset,
// sign out. Uses the same Supabase session as the web app.

import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { colors, radius, spacing } from '../theme';

interface Prefs {
  reportReady: boolean;
  announcements: boolean;
  account: boolean;
  savedUpdates: boolean;
}

export default function ProfileScreen() {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('user');
  const [prefs, setPrefs] = useState<Prefs>({ reportReady: true, announcements: true, account: true, savedUpdates: false });

  useEffect(() => {
    if (!supabase) return;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        setEmail(data.user.email ?? '');
        const { data: prof } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
        setRole(prof?.role ?? 'user');
      }
    })();
  }, []);

  async function toggle(key: keyof Prefs, value: boolean) {
    setPrefs((p) => ({ ...p, [key]: value }));
    if (!supabase) return;
    const next = { ...prefs, [key]: value };
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    const { error } = await supabase.from('platform_settings').upsert(
      { key: `notifications_${data.user.id}`, value: next },
      { onConflict: 'key' },
    );
    if (error) Alert.alert('Could not save', error.message);
  }

  async function resetPassword() {
    if (!supabase) return;
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    Alert.alert(error ? 'Error' : 'Sent', error ? error.message : 'Password reset email sent.');
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing(4), gap: spacing(4) }}>
      <Text style={styles.h1}>Profile</Text>

      <View style={styles.card}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(email || '?').slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text style={styles.email}>{email || 'Not signed in'}</Text>
        <View style={styles.badges}>
          <Text style={styles.badge}>{role}</Text>
          <Text style={[styles.badge, { color: colors.electric }]}>Supabase session</Text>
        </View>
        <Pressable style={styles.btn} onPress={() => void resetPassword()}>
          <Text style={styles.btnText}>Email me a password reset</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Notification preferences</Text>
        {(
          [
            ['reportReady', 'Research report ready'],
            ['announcements', 'System announcements'],
            ['account', 'Account & security'],
            ['savedUpdates', 'Saved project updates'],
          ] as [keyof Prefs, string][]
        ).map(([key, label]) => (
          <View key={key} style={styles.prefRow}>
            <Text style={styles.prefLabel}>{label}</Text>
            <Switch
              value={prefs[key]}
              onValueChange={(v) => void toggle(key, v)}
              trackColor={{ true: colors.violet, false: 'rgba(255,255,255,0.15)' }}
              thumbColor="#fff"
            />
          </View>
        ))}
        <Text style={styles.hint}>
          Push tokens are saved to your account only after you tap the button and grant permission.
        </Text>
        <Pressable
          style={styles.btn}
          onPress={async () => {
            try {
              const { registerForPush } = await import('../lib/notifications');
              const res = await registerForPush();
              if (res.ok) {
                Alert.alert('Push enabled', 'This device will receive report and announcement notifications.');
              } else {
                Alert.alert('Could not enable push', res.error);
              }
            } catch (e) {
              Alert.alert('Could not enable push', e instanceof Error ? e.message : String(e));
            }
          }}
        >
          <Text style={styles.btnText}>Enable push notifications</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Safety</Text>
        <Text style={styles.hint}>
          This app never asks for wallets, private keys or seed phrases, and performs no blockchain transactions.
        </Text>
        <Pressable style={[styles.btn, { backgroundColor: colors.danger }]} onPress={() => void signOut()}>
          <Text style={styles.btnText}>Sign out</Text>
        </Pressable>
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
    padding: spacing(5),
    gap: 12,
    alignItems: 'stretch',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: '900' },
  email: { color: colors.text, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  badges: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  badge: {
    color: colors.muted,
    fontSize: 11.5,
    fontWeight: '800',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  cardTitle: { color: colors.text, fontSize: 15.5, fontWeight: '800' },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
    paddingVertical: 8,
  },
  prefLabel: { color: colors.text, fontSize: 14 },
  hint: { color: colors.muted, fontSize: 12.5, lineHeight: 18 },
  btn: {
    backgroundColor: colors.violet,
    borderRadius: radius.sm,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
