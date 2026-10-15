import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/profile";
import { roleHome } from "@/lib/auth/role-home";

// proxy.ts already sends an unauthenticated request to /login before this
// ever renders — by the time we're here, there's a session. This page's
// only job is routing a logged-in user to their role's home.
export default async function RootPage() {
  const profile = await getProfile();
  redirect(profile ? roleHome(profile.role, profile.fleet_id) : "/login");
}
