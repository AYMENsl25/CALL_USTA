import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client for Client Components. Session is persisted via cookies
 * (not localStorage) so the server can read the same session — see
 * src/lib/supabase/server.ts and src/proxy.ts.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
