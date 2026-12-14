import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

let lastToken: string | null = null;

/** Registers this device's Expo push token for the signed-in user. Silent no-op on emulators / denied permission. */
export async function registerForPush(): Promise<void> {
  try {
    if (!supabase || !Device.isDevice || Platform.OS === 'web') return;
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', { name: 'default', importance: Notifications.AndroidImportance.MAX });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) return;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    lastToken = token;
    await supabase.from('push_tokens').upsert(
      { user_id: u.user.id, token, platform: Platform.OS, updated_at: new Date().toISOString() },
      { onConflict: 'token' },
    );
  } catch {
    /* push is best-effort */
  }
}

/** Call BEFORE signing out (RLS needs the session). */
export async function unregisterPush(): Promise<void> {
  try {
    if (supabase && lastToken) await supabase.from('push_tokens').delete().eq('token', lastToken);
  } catch { /* best-effort */ }
  lastToken = null;
}
