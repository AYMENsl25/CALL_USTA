import { createClient } from "@/lib/supabase/server";

export type Role = "driver" | "mechanic" | "fleet_manager" | "support_agent" | "admin";

export type Profile = {
  id: string;
  role: Role;
  full_name: string | null;
  email: string | null;
  fleet_id: string | null;
};

/**
 * Server-side: the logged-in user's profile row, or null if not logged in
 * (proxy.ts already redirects that case to /login before this ever runs
 * inside /fleet, but callers outside that tree should still handle null).
 * Fetched fresh per request — no caching across requests.
 */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name, email, fleet_id")
    .eq("id", user.id)
    .single();

  return (profile as Profile) ?? null;
}
