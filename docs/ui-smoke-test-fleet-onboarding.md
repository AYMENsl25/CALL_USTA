# UI smoke test — fleet self-serve onboarding

**Started:** 2026-09-27 · **Status:** in progress (backoffice side passed, mobile side partly run)
**Covers:** commit `3ac9f2c` — fleet manager signup → create fleet → driver join-link → driver signup/redeem in `callusta-app`. DB layer was already smoke-tested Sep 18 (see `current-account-provisioning-flow.md`); this is the real-UI pass on top of it.

## How to run

```bash
# terminal 1 — backoffice, open http://localhost:3000
cd ~/projects/Call Usta/callusta-backoffice && npm run dev

# terminal 2 — app; --tunnel is required from WSL (phone can't reach WSL's
# internal IP). ngrok sometimes fails with "remote gone away" — just retry.
cd ~/projects/Call Usta/callusta-app && npx expo start --tunnel
```

"Studio" below = Supabase dashboard → the Call Usta project → Table Editor / SQL Editor.
Needs two inboxes: **A** = fleet manager, **B** = driver (plus a third for step 16).

## Checklist & results

### Part 1 — Fleet manager (backoffice) — ✅ PASSED 2026-09-27

| # | Step | Expected | Result |
|---|---|---|---|
| 1 | `/login` → "Create an account" | lands on `/signup` | ✅ |
| 2 | Sign up with email A | "Check your email" screen | ✅ |
| 3 | Confirm email, sign in | lands on `/create-fleet` (not `/no-access`) | ✅ |
| 4 | Submit fleet form | redirects to `/fleet` | ✅ |
| 5 | Studio: `fleets`, `profiles` | fleet `status = pending`; A has `role = fleet_manager` + `fleet_id` | ✅ |
| 6 | Roster section on `/fleet` | "No drivers linked yet…" | ✅ |
| 7 | "Generate driver join-link" | link shown, "not used yet" | ✅ works — but see **Finding #1** |

### Part 2 — Driver (phone, Expo Go) — ⏸ resume here

In Expo Go the real `callusta://` link can't open the app, so for testing build:
`exp://<address shown in terminal 2>/--/join-fleet?token=<TOKEN>` and tap it on the phone.

| # | Step | Expected | Result |
|---|---|---|---|
| 8 | Tap the test join-link | app opens on driver Sign up with fleet-invite notice | ✅ |
| 9 | Sign up with email B | "confirm your email" message | ❌ blocked — **Finding #2** (email rate limit), not an app bug |
| 10 | Confirm B, fully close app, reopen, log in | toast "You're now linked to your fleet." | — |
| 11 | Studio: `profiles` for B | `fleet_id` = A's fleet, `employment_type = company-driver` | — |
| 12 | Refresh `/fleet` | B in roster, link shows "used <date>" | — |

**Before resuming step 9:** check Studio → Authentication → Users for email B; delete it if a half-created user exists. Wait for the email rate limit to reset (~1h) so the real confirm-email path (step 10) gets tested.

### Part 3 — Guards

| # | Step | Expected | Result |
|---|---|---|---|
| 13 | As B, request a job while fleet is pending | blocked | — |
| 14 | Studio SQL: `update fleets set status = 'approved' where id = '<A fleet id>';` | — | — |
| 15 | As B, request a job again | goes through, shows on A's `/fleet` for approval | — |
| 16 | Reuse the same join-link with a third email | toast "That fleet join-link is no longer valid…" | — |
| 17 | (optional) Log into backoffice as a driver | "No back-office profile for this account." | — |

## Findings

### #1 — Join-link isn't usable by a real fleet manager (UX, fix planned)
`/fleet` → "Generate driver join-link" shows a raw `callusta://join-fleet?token=…`. It isn't a web link: WhatsApp/SMS/email won't reliably make it tappable, it only opens a standalone build (never Expo Go), there's no Copy button, and nothing tells the fleet manager what to do with it.
**Planned fix:** show an `https://<backoffice>/join/<token>` link with a Copy button; that page opens the app (`callusta://join-fleet?token=…`) or shows "Download Call Usta" if it isn't installed. Token/redeem logic is unchanged — only the wrapper. Not built yet; do after the smoke test finishes.

### #2 — Supabase built-in email sender hits its rate limit (pre-launch)
Driver signup failed with "email rate limit exceeded". Supabase's default email service is dev-only and allows only a few emails per hour, so real signups will hit this.
**Before launch:** configure custom SMTP on the client's Supabase project (Authentication → Emails → SMTP Settings — e.g. Resend/SendGrid or the company mailbox), which also lets emails come from a Call Usta address. Client-side decision/account.
