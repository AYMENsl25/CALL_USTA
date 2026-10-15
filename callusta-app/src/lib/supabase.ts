// Supabase client for callusta-app. Counterpart to callusta-backoffice's
// src/lib/supabase/{client,server}.ts, but React Native has neither
// cookies nor a DOM, so the setup differs in three ways from that repo:
//  - session persistence uses AsyncStorage, not cookies
//  - detectSessionInUrl is off — there's no URL bar for supabase-js to
//    read a session out of; the password-reset deep link is handled
//    manually instead (see App.tsx's Linking listener)
//  - auto token refresh has to be started/stopped by hand off app
//    foreground/background state (Supabase's own RN guidance) — nothing
//    drives that automatically the way a browser tab does
import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY — copy .env.example to .env.'
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Only refresh the session while the app is actually in the foreground —
// stops a background app from silently spending refresh calls, and per
// Supabase's docs, without this the client won't reliably know a token
// needs refreshing when the app is later foregrounded again.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
