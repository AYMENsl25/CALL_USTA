# Call Usta Back Office

Fleet + Support, one Next.js app (ADR-9 in the [Chassis doc](https://claude.ai/code/artifact/4c1de010-9aa9-41b1-ad67-fe1ba0f2456f)). Not for drivers or mechanics — that's the Expo app in `../callusta-app/`.

**Status: skeleton.** Auth, role-based routing, and RLS schema are wired and build-clean. No real Supabase project connected yet, and neither `/fleet` nor `/support` has real features — just a role-gated placeholder each, ready to build into.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript
- Supabase (`@supabase/ssr` + `@supabase/supabase-js`) — Postgres, Auth, RLS
- **Node 22+ required** (Supabase's client libraries dropped Node 20 support) — this repo pins it via `.nvmrc`; the rest of the Call Usta portfolio stays on Node 20, this is the one exception

## Setup

```bash
nvm use          # picks up Node 22 from .nvmrc
cp .env.local.example .env.local
```

1. Create a free Supabase project at supabase.com — no cost until you explicitly upgrade past the free tier.
2. Project Settings → API → copy the Project URL and `anon` public key into `.env.local`.
3. SQL Editor → paste and run `supabase/migrations/0001_init_backoffice.sql`.
4. Create your first fleet_manager/support_agent test accounts: Authentication → Add user (email + password), then in the SQL Editor:
   ```sql
   update public.profiles set role = 'support_agent' where email = 'you@example.com';
   ```
   (New signups default to `role = 'driver'` — nobody self-elevates; see the migration's comments.)
5. `npm run dev`, sign in at `/login`.

## How the pieces fit

- `src/proxy.ts` — Next.js 16 renamed `middleware.ts` → `proxy.ts`. Refreshes the Supabase session every request and redirects anyone unauthenticated to `/login` (coarse gate — logged in or not).
- `src/lib/auth/require-role.ts` — the fine-grained gate, called from each section's `layout.tsx` (`/fleet` requires `fleet_manager`/`admin`, `/support` requires `support_agent`/`admin`). A logged-in user with the wrong role gets redirected to *their* home, not a 403 page.
- `supabase/migrations/0001_init_backoffice.sql` — `profiles` (role, linked 1:1 to `auth.users`, auto-created by a trigger on signup) + the new Fleet/Support entities from the Chassis doc §05 (`fleets`, `fleet_drivers`, `fleet_invoices`, `support_tickets`, `verification_reviews`), all with Row-Level Security policies — the database itself enforces who can see what, not just app code.

## What's deliberately not here yet

- The full mobile-app schema (`jobs`, `quotes`, `payments`, `reviews`, `chat_messages` — SAD §7) — that's Step 0 of the Chassis doc's work order, wiring `callusta-app`'s fixture-backed `JobsRepository` to real Supabase calls. Written as its own migration when that starts, not bundled in here.
- Any actual Fleet or Support *features* (dashboards, ticket queues, invoice views) — Chassis doc §06 has the planned page inventory; build order (which one first) is still an open call.
- Visual polish — this skeleton uses plain inline styles, not the Call Usta brand system, on purpose. Styling is separate work from making auth/RBAC real.
