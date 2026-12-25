// Best-effort push-token registration for the mobile app.
// Requires expo-notifications (declared in package.json) and a signed-in
// Supabase session. Every failure is reported honestly — never faked.

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { supabase } from './supabase';

export type PushResult = { ok: true } | { ok: false; error: string };

export async function registerForPush(): Promise<PushResult> {
  if (!supabase) {
    return { ok: false, error: 'Backend not configured — set EXPO_PUBLIC_SUPABASE_URL / ANON_KEY first.' };
  }
  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let status = existing;
    if (existing !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== 'granted') {
      return { ok: false, error: 'Notification permission denied — enable it in device settings.' };
    }

    const token = (await Notifications.getExpoPushTokenAsync()).data;

    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return { ok: false, error: 'You must be signed in to register a push token.' };

    const platform = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
    const { error } = await supabase.from('push_tokens').upsert(
      { user_id: auth.user.id, token, platform, last_seen_at: new Date().toISOString() },
      { onConflict: 'token' },
    );
    if (error) return { ok: false, error: error.message };

    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
