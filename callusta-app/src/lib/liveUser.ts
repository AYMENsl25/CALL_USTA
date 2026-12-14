import { supabase } from './supabase';

// Sync cache of the signed-in Supabase user id, so the repositories can pick
// the live or demo implementation without awaiting getSession on every call.
let uid: string | null = null;
supabase?.auth.onAuthStateChange((_e, s) => {
  uid = s?.user.id ?? null;
});
export const liveUserId = () => uid;
