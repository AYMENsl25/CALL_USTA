import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';
import { notify } from '../components/Toast';

// A driver tapping a fleet join-link may need to confirm their email
// before a session exists (same default-on Supabase behavior AuthScreen
// already handles for normal signup) — the app can be fully closed during
// that gap, so the invite token has to survive it. Route params don't
// survive a cold start; AsyncStorage does.
const PENDING_INVITE_KEY = 'callusta_pending_fleet_invite_token';

export async function setPendingInviteToken(token: string) {
  await AsyncStorage.setItem(PENDING_INVITE_KEY, token);
}

async function getPendingInviteToken(): Promise<string | null> {
  return AsyncStorage.getItem(PENDING_INVITE_KEY);
}

async function clearPendingInviteToken() {
  await AsyncStorage.removeItem(PENDING_INVITE_KEY);
}

/**
 * Call once a session definitely exists (right after login, or right after
 * signup when email confirmation wasn't required) — redeems whatever
 * invite token is pending, if any, and always clears it after one attempt
 * (no silent retries). The account already exists either way; a failed
 * redemption (expired/already-used link) shouldn't block the user from
 * reaching their dashboard, just tell them what happened.
 */
export async function redeemPendingInviteIfAny(): Promise<void> {
  const token = await getPendingInviteToken();
  if (!token) return;

  const { error } = await supabase.rpc('redeem_fleet_invite', { p_token: token });
  await clearPendingInviteToken();

  if (error) {
    console.error('[FleetInvite] redeem failed:', error.message);
    notify(error.message.includes('already been used') || error.message.includes('expired')
      ? 'That fleet join-link is no longer valid — ask your fleet manager for a new one.'
      : "Couldn't join the fleet automatically — ask your fleet manager to check your invite link.");
  } else {
    notify("You're now linked to your fleet.");
  }
}
