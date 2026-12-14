import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/demo/constants";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { updateSession } from "@/lib/supabase/proxy-session";

// /api/agents is called by the phone app (no cookie); it has its own bearer-JWT
// guard in src/lib/agents/guard.ts.
const PUBLIC_PATHS = ["/login", "/forgot-password", "/kvkk", "/hesap", "/api/agents"];

// Next.js 16 renamed `middleware.ts` to `proxy.ts` (same mechanism, new
// file/export name). Coarse gate only (signed in / not) — which *role* may
// enter a section is checked in that section's layout.tsx (requireRole).
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // "/" is the public landing page — exact match, or every path would be public.
  const isPublic = pathname === "/" || PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"));
  // Supabase configured: refresh its session cookies. The demo cookie still
  // counts as signed in until the login pages move to Supabase (P1-02/P1-03).
  let response = NextResponse.next();
  let signedIn = request.cookies.has(SESSION_COOKIE);
  if (isSupabaseConfigured()) {
    const s = await updateSession(request);
    response = s.response;
    signedIn ||= Boolean(s.user);
  }
  if (!signedIn && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
