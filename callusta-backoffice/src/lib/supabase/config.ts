// Demo mode = Supabase env unset. NEXT_PUBLIC_* are inlined at build time, so
// this works in proxy, server and browser code alike.
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}
