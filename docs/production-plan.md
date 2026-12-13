# Usta Çağır: Production Plan (2026-12-13)

This plan was written after the analysis and research done on 2026-12-10 and 2026-12-13.
Status: **draft. The owner must approve it before any code changes.**

## 0. Where we are

- The current branch `Aymen-USTA` is a **demo build**. Commit `1232e4a` (2026-10-21) removed Supabase. Both apps now run on in-memory data, with fake login and a fake session cookie.
- The old Supabase project was not ours. **There is no backend project.**
- The 24 migrations in `callusta-backoffice/supabase/migrations` are still valid. The `main` branch still has the old Supabase client code, which we can reuse.
- Builds, type checks and lint all pass. Turkish UI text is complete (573 keys in each language).

## 1. Architecture decision

**Modular monolith, built as a BaaS-centric hybrid.**

| Considered | Verdict |
|---|---|
| Microservices | No. Cost and operations burden are too high for 1–2 developers. Startups widely report regretting going this way early. |
| Pure serverless functions | No. Real-time dispatch would have no persistent connections and would suffer cold starts. |
| Event-driven as the whole system | No. A message broker adds operations work. We use events *inside Postgres* instead. |
| Hexagonal | Yes, but **only at external-provider edges** (LLM, STT, payments, push, SMS, maps). The code already does this for the LLM and STT. |
| Separate FastAPI service | No. It would add a second language, a second deployment and duplicated auth. There is no Python-only workload. |
| **Chosen:** Supabase (Postgres + RLS + Auth + Storage + Realtime) + the Next.js app as the single server/BFF | Lowest cost, fewest deployment units, and fastest to launch. |

The deployment has 3 units: **Supabase**, the **Next.js web app/BFF** and the **Expo app** (built later).

Rules:
- **Job state machine:** it lives in Postgres, in `security definer` RPCs. Claiming a job is atomic: `UPDATE … WHERE status='open' RETURNING`. This avoids the double-dispatch bug Uber hit early on.
- **Events:** Postgres triggers write each event to a `domain_events`/outbox table. A pg_net webhook or cron then calls Next.js routes (for push and similar work).
- **Live location:** sent over Realtime **Broadcast**. Points are saved to the database only every 10–15 seconds while a job is active.
- **Chat:** a `messages` table protected by RLS, with Realtime updates.
- **Module boundaries:** modules call each other through exported functions or RPCs only, never by reading each other's tables. An ESLint import-boundary rule enforces this.

Modules (`src/modules/*` plus their table groups):
- identity (includes fleets and KYC)
- jobs
- dispatch
- location
- messaging (includes push and SMS)
- pricing
- payments
- agents
- reviews/trust
- fleet
- admin
- platform (outbox, audit, rate limits, flags)

When to extract a service later, only if one of these happens:
- More than 5,000 concurrent Realtime clients, or more than 2,000 location writes per second.
- LLM jobs exceed the function time limits.
- A payment or PCI requirement forces isolation.
- The team grows past 5–6 engineers.

## 2. API plan (both clients)

**(a) Direct to Supabase, under RLS.** Both the mobile app and the web use the same calls.
- **PostgREST tables:** profiles, vehicles, jobs, quotes, messages, ratings, rate_cards, push_tokens.
- **RPCs:**
  - `rpc_nearby_jobs`
  - `rpc_claim_job`
  - `rpc_accept_quote`
  - `rpc_decide_run`
  - `rpc_my_ai_quota`
  - `set_initial_role` (one-time role choice after Google sign-in; only driver, mechanic or towing company)
  - `create_fleet` (already exists)
- **Realtime:** `jobs:driver=<uid>`, `jobs:nearby`, `quotes:job=<id>`, `messages:job=<id>`, and broadcast `loc:job=<id>`.
- **Storage:** private buckets `job-media` and `usta-docs`, accessed through signed URLs. **There is never an audio bucket.**

**(b) Next.js route handlers.** All take `Authorization: Bearer <supabase access_token>`, verified with `auth.getUser`. This replaces the demo token and the production block in `guard.ts`.

| Route | Auth | Limit | maxDuration |
|---|---|---|---|
| POST `/api/agents/intake` (text or audio) | JWT | 20 per user per day, 5 per minute | 30s |
| POST `/api/agents/transcribe` | JWT | 200 per mechanic per day, 20 per minute | 20s |
| POST `/api/agents/runs/[id]/decision` | JWT | 60 per minute | 10s |
| POST `/api/push/register` | JWT | 10 per minute | 10s |
| POST `/api/push/send` | server secret or DB webhook signature | internal | 30s |
| POST `/api/payments/webhook` | provider HMAC, idempotent on event id | none | 30s |
| GET `/auth/callback` | OAuth code exchange | per IP | 10s |
| GET `/api/health` | none | none | 5s |

When a user's quota runs out, the agent routes return `{status:"fallback",reason:"quota"}`. The app already falls back to the manual form in that case.

## 3. AI / voice plan (Groq, free tier first)

| Task | Primary | Fallback |
|---|---|---|
| STT (speech to text, Turkish) | Groq `whisper-large-v3-turbo`, `language=tr` | `whisper-large-v3`, then Cloudflare Workers AI Whisper |
| Intake (structured JSON) | Groq `openai/gpt-oss-120b`, strict schema | `gpt-oss-20b` (separate quota), then a paid OpenAI-compatible model |
| Usta Bot conversation | `gpt-oss-20b` | `qwen3.8-27b`, then OpenRouter free (masked text only) |
| TTS (text to speech) | `expo-speech` on the device (free, works offline, no data leaves the phone) | none. Groq has no Turkish TTS. |

**Free-tier capacity:**
- STT allows about 1,400 intakes per day.
- **The LLM is the bottleneck:** 200,000 tokens per day per model is about 100 intakes per day per model, or about 250 per day spread across 3 models. The limit of 8,000 tokens per minute means bursts will hit 429 errors.
- Move to Groq Developer (pay-as-you-go) at about 80 intakes per day. It costs about **$0.001 per intake**, so 1,000 intakes per day is about $1 per day.

**Code changes:**
- Add an ordered `LLM_CHAIN` that is retried on 429 or 5xx (in `callModel.ts`).
- Fix the stale prices in `runLog.ts`: gpt-oss-120b is now $0.33 / $0.71 per 1M tokens.
- Charge unknown models at a high default price instead of 0.
- Replace the in-memory `runLog.ts` with Postgres tables `agent_runs` and `ai_quota`, using an atomic upsert. The daily budget becomes the sum of `cost_usd` for today. A pg_cron job deletes runs older than 30 days.

**KVKK safeguards:**
- Audio is never stored (`KEEP_AUDIO=false`).
- Before sending text to the LLM **and** before storing it, mask plates (`[PLAKA]`), phone numbers (`[TEL]`), TCKN numbers and email addresses.
- Ask for explicit consent for voice processing.
- Disclose transfers abroad (Supabase in the EU, Groq in the US) in the aydınlatma metni.
- Never send user data to Gemini's free tier, which trains on that data.
- Remove the `console.log` calls that log transcripts (`IntakeAssistant.tsx`, `UstaHandsFree.tsx`).

## 4. Free stack: web first

| Need | Pick | Free limit / catch |
|---|---|---|
| Web + BFF hosting | **Cloudflare Workers via OpenNext** | Commercial use is OK, no cold starts. Workers have a 3 MB bundle limit and 10 ms CPU limit on the free plan, so test the build first. **Fallback: Render free** (Frankfurt). It sleeps after 15 minutes idle; UptimeRobot can ping it to keep it awake. Vercel Hobby is **non-commercial**, so use it for previews only. |
| Database / auth / storage | Supabase Free, **Frankfurt** | 500 MB database, 50k monthly active users, 1 GB storage, 5 GB egress, about 200 Realtime connections. It **pauses after 7 days idle** and has **no backups**. Fix both with a GitHub Actions keep-alive and a `pg_dump` cron. Move to Pro ($25/month) when Realtime connections or backups start to matter. |
| Auth email | Resend, used as SMTP in Supabase | 3,000 emails per month, 100 per day |
| Login | Google OAuth + email. Apple sign-in later, when iOS ships. | Free. SMS OTP through Netgsm comes later, because each SMS costs money and it needs a company. |
| Maps | MapLibre + **OpenFreeMap** (no key) | The mobile app moves to `@maplibre/maplibre-react-native`, which needs a dev build and no Google key |
| Push | Expo Push + FCM | Free |
| Errors / analytics / uptime | Sentry Developer, PostHog (EU), UptimeRobot | Free |
| CI/CD | GitHub Actions | Linux runners only |
| Payments | **Cash on site at launch.** Later, iyzico Pazaryeri (sub-merchant). | Stripe does not support Turkish merchants. iyzico needs a şahıs or limited şirket. |
| Domain | Cloudflare Registrar (.com) + free DNS and SSL | About $10 per year |

**Cost:**
- At launch: about **$0 per month**, plus about $10 per year for the domain.
- At about 1,000 users: $0–25 per month. The first upgrade will be Supabase Pro.
- Later, for the stores: Apple $99 per year, Google Play $25 one-time.

## 5. CI/CD

`.github/workflows/ci.yml` runs on pull requests and on pushes to main:
1. `npm ci`, then lint, then `tsc --noEmit`, then build, for both apps.
2. The web app deploys through Cloudflare (Workers Builds with Git integration, or `wrangler deploy`). Pull requests get preview versions.
3. A `migrate` job runs only on main and needs manual approval in the `production` environment. It runs `supabase link` and `supabase db push`.
4. `cron.yml` runs weekly. It runs a Supabase keep-alive query and a `pg_dump`, which is saved to a private artifact or R2.
5. Mobile builds come later, using EAS or `eas build --local`.

## 6. Execution order

| Phase | Work | Needs |
|---|---|---|
| 0 (no credentials) | Branch `feat/production-rewire`. Migration 0025 (`agent_runs`, `ai_quota`, `role_chosen` + `set_initial_role`, `domain_events`). JWT guard. DB-backed run log. LLM chain + prices + PII masking. Remove PII logs. `.env.example` files. CI workflow. Security headers + `metadataBase`. | none |
| 1 (web first) | Bring back the Supabase clients (`@supabase/ssr`) in the back office. Real login (email + Google) and `/auth/callback`. Replace demo db with Supabase. Apply migrations. RLS tests with 2 users. Deploy to Cloudflare. | Supabase + Google + Cloudflare + Resend |
| 2 (app) | Bring back supabase-js in the app (SecureStore session). Google sign-in. Replace demoDb/jobsRepository. Move to MapLibre. Expo push. | Expo account |
| 3 (launch) | KVKK texts. Sentry and PostHog. Paid Groq once over 80 intakes per day. iyzico. Store builds. | company + store accounts |

## 7. What the owner must provide

**Now (Phase 1, all free):**
1. **Supabase**:
   - Create the project in **Frankfurt (eu-central-1)**.
   - Send: project URL, anon key, project ref, DB password, and a personal access token (for the CLI and CI), or authorize the Supabase connector in claude.ai.
   - Give the service-role key only as a server or CI secret.
2. **Google Cloud**:
   - Set up the OAuth consent screen (in Production mode).
   - Create a **Web OAuth client**. Its redirect URI is `https://<ref>.supabase.co/auth/v1/callback`.
   - Send the client ID and secret.
3. **Cloudflare**:
   - An account and a domain.
   - An API token (Workers edit) and the account ID.
4. **Resend**: an API key, with the sending domain verified (SPF/DKIM).
5. **Groq**: the existing key is fine. **Rotate it** if `.env.local` was ever shared.
6. **GitHub**: add the secrets above to the repo `AYMENsl25/CALL_USTA` (I will list exact names in the workflow).
7. **Decisions**:
   - The domain name.
   - The bundle ID (for example `com.ustacagir.app`).
   - Confirm "cash on site" for launch.

**Later:**
- Sentry DSN.
- PostHog key (EU).
- Expo access token.
- Firebase `google-services.json`.
- Android and iOS OAuth client IDs (Android also needs the SHA-1).
- Apple Developer account and Google Play account.
- iyzico merchant keys.
- Netgsm account.

## 7b. Additions from the resource-library audit (2026-12-13)

The library supports the architecture (Fundamentals of Software Architecture, DDIA, Twelve-Factor). The gaps it found are in practice, not structure.

**P0. Fold these into Phase 0 and Phase 1:**
- **Timeouts and fallback:** add `AbortSignal.timeout` to `callModel.ts:18` (8s) and `transcribe.ts:24` (15s). `LLM_CHAIN` skips a provider for 60s after it fails, as a simple circuit breaker (*Release It!*).
- **Agent tests:** Vitest tests for the guard, PII masking, `LLM_CHAIN`, and 5–10 prompt-injection utterances. The repo already has `providers.test.ts`.
- **RLS tests:** check that one user cannot read or write another user's rows on `jobs`, `messages`, `quotes`, `push_tokens` and `agent_runs`. These run in CI on every migration PR.
- **`security definer` RPCs:** every one gets `set search_path = ''` and its grants are reviewed.
- **CI security checks:** `npm audit --omit=dev`, Dependabot and gitleaks.
- **Rate-limit counters:** stored in Postgres (platform module), not in memory.
- **Threat model** for `/api/agents/*`: injection through the transcript, cost exhaustion, and one user reading another user's runs. It goes in `docs/threat-model.md`.
- **Backup check:** do one restore drill of the `pg_dump` on a scratch project before launch, and alert when the cron job fails.

**P1:**
- **Decision records:** `docs/adr/` with ADR-001 (architecture), 002 (Cloudflare or Render), 003 (Postgres outbox), 004 (cash at launch).
- **Request validation:** a zod schema for each route handler, plus one shared error format.
- **Upload rules for `job-media`:** allowed MIME types and a 10 MB limit.
- **Indexes:** a GiST index for the nearby-jobs query, and a partial index on unprocessed `domain_events`.
- **CI migration smoke test:** apply every migration to an empty local Supabase, then run the RLS tests.
- **Half-page runbook:** Supabase paused, a storm of Groq 429s, rollback by forward migration.
- **Turkish intake eval set** (about 30 utterances) to run before any model swap.
- **Logs:** structured JSON with a request id and no raw PII.

**P2:**
- C4 diagram.
- Account deletion, plus retention rules for location and chat data (KVKK).
- SLOs: p95 intake under 8s, 99% success.
- Playwright smoke test.
- Degraded-mode table for each external dependency.
- ASVS Level 1 self-check.

## 8. To verify before relying on it

Several of these numbers come from memory, not from the vendor page:
- Cloudflare Workers free limits and the bundle limit.
- Vercel Hobby terms.
- Supabase Realtime and Edge Function limits.
- GitHub Actions minutes.
- EAS free build count.
- Turkish payment and SMS fees.
- Stripe availability in Türkiye.
- Whether Groq's free tier allows commercial use.
