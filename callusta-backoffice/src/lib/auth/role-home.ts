import type { Role } from "./profile";

/**
 * Where each role lands after login / on a role mismatch.
 *
 * `fleetId` disambiguates the two "driver" cases: a fresh driver-role
 * account with no fleet yet is either an independent driver (mistakenly
 * here — the create-fleet form is harmless, they just won't finish it) or
 * mid self-serve fleet signup (this *is* their next step). A driver who
 * already has a fleet_id (joined via invite link) is a real fleet driver
 * and, like any driver, belongs in the app, not here.
 */
export function roleHome(role: Role, fleetId: string | null = null): string {
  switch (role) {
    case "fleet_manager":
      return "/fleet";
    case "driver":
      return fleetId ? "/no-access" : "/create-fleet";
    case "support_agent":
    case "admin":
      // The support portal (ticket queue + lookup) was pulled out of this
      // repo to become its own app/line later — archived, not deleted, at
      // /archive/callusta-backoffice-support-portal. Until that app exists,
      // these roles have no home here.
      return "/no-access";
    default:
      // mechanic has no business in the back office — they live in the
      // Expo app. Land them somewhere that says so, not a 404.
      return "/no-access";
  }
}
