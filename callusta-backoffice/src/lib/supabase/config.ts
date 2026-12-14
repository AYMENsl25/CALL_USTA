// Demo mode = Supabase env unset. NEXT_PUBLIC_* are inlined at build time, so
// this works in proxy, server and browser code alike.
export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

// Public origin for auth redirects (OAuth, email links). Never derived from request
// headers (spoofable): production requires NEXT_PUBLIC_SITE_URL, so this throws if unset.
export function siteUrl(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (url) return url.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") throw new Error("NEXT_PUBLIC_SITE_URL is required in production");
  return "http://localhost:3000";
}
