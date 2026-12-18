# Call Usta: Weekly Progress Reports (10 weeks)

**Team:** Aymen Slimani (Aymen) and Abdulrhman Elkzuri (Bidu)
**Period:** 9 October to 18 December 2026
**Source:** git history of `CALL_USTA` (177 commits), the plans in `brain/plans/` and `docs/plans/`, and the decision notes.

> Weeks 5, 6, 8 and 9 have no commits in the repository. For those weeks the reports describe the planning and research work that the documents from the following week depend on. Correct them if your memory differs.

---

## How we worked (applies to every week)

### Agentic workflow

```mermaid
flowchart TD
    H[Aymen / Bidu<br/>decide scope, approve plans, merge] --> O[Orchestrator<br/>main Claude Code session<br/>owns the plan, hands out one task card at a time]
    O --> R[Researcher<br/>checks facts that may be out of date]
    O --> C[Coder<br/>builds exactly one card<br/>in its own git worktree]
    C --> T[Tester<br/>Vitest, pgTAP, tsc, lint, build]
    T -- fails, max 2x --> C
    T -- passes --> V[Reviewer<br/>read-only, ranks P0 to P2]
    V -- P0/P1 found --> C
    V -- clean --> I[Integrator<br/>merges worktrees, runs full CI]
    I --> PR[Pull request<br/>Copilot second review + 5 CI checks]
    PR --> H
    B[(brain/ vault<br/>lessons across sessions)] -. loaded by hook at session start .-> O
    O -. writes lessons .-> B
```

Agents never talk to each other directly. Every hand-off goes through the orchestrator.

### Spec-driven pipeline

```mermaid
flowchart LR
    S[Spec<br/>docs/specs] --> P[Plan<br/>docs/plans] --> K[Task cards] --> F[Failing test first] --> CODE[Code] --> REV[Review] --> M[Merge]
```

### Division of responsibilities

| Area | Aymen | Bidu |
|---|---|---|
| Product plan and specs | Final plan, phase plans, ADRs | Turkey and AI build plan, status docs |
| Mobile app | Turkish flow, design, AI assistant, Google sign-in, maps | Real-data job flow, pricing screens, payments, fixes |
| Website (back office) | Brand, landing page, fleet dashboard, role dashboards, admin | Build fixes, invite links |
| Database | Migrations 0025 to 0029, RLS tests, atomic RPCs | Job-state rules, price lock, review and fleet privacy rules |
| AI agents | Intake agent, guards, PII masking, prompt-injection tests | Storing AI summary on the job, login token fix |
| Testing / CI | pgTAP in CI, migration workflow, backups | Mobile tests in CI, end-to-end whole-system test |
| Presentation | Deck, screenshots, scripts | Story, security attack demo |

---

## Week 1 (9 to 15 October): Research and first direction

**Goal:** choose the problem and the market.

**Plan:** study the truck-repair market on the Istanbul to Ankara corridor, review the existing fleet-management project (SOTRUK) and try a quick prototype.

| Task | Owner |
|---|---|
| Market research: Turkish fleets, ustas, towing, pricing habits | Aymen |
| Review of SOTRUK technical document and the fleet codebase to reuse | Bidu |
| Django prototype (later discarded) | Aymen |
| TÜBİTAK proposal draft | Aymen + Bidu |

```mermaid
flowchart LR
    A[Problem: driver stranded 3 to 4 h] --> B[Research: market + existing code] --> C{Django prototype<br/>or adapt existing app?} --> D[Decision: adapt the Expo + Next.js codebase]
```

**Agentic work:** research agents for market facts; Codex review of the prototype.
**Result:** decision to drop the Django prototype and adapt the existing app.

---

## Week 2 (16 to 22 October): Repository and final plan

**Goal:** one repository and one written plan.

| Task | Owner |
|---|---|
| Initial commit: driver/mechanic app + fleet back office | Bidu |
| Replace Supabase with in-memory demo data in both apps | Bidu |
| Turkey + AI agents build plan | Bidu |
| Final product and delivery plan (two price gates, cancellation rules) | Aymen |

```mermaid
flowchart LR
    Repo[Initial commit] --> Demo[Demo data seam] --> Plan[Final plan:<br/>request > range > Gate 1 > quote > Gate 2 > repair]
```

**Agentic work:** Plan agent drafted the delivery plan; human review of rules.
**Result:** `CALL_USTA-FINAL-PLAN.md`, working demo build.

---

## Week 3 (23 to 29 October): Turkey localisation and brand

**Goal:** make the app Turkish-first.

| Task | Owner |
|---|---|
| Upgrade Expo to SDK 58 | Aymen |
| Turkish-first i18n (tr, en, ar, ru, fa) | Aymen |
| TRY money with KDV-inclusive totals | Aymen |
| Usta Çağır brand: icons, splash, motion kit | Aymen |
| Back-office brand, landing page with 3D corridor, KVKK notice | Aymen |
| Turkish demo scenarios, driver location fix | Bidu (testing) + Aymen |
| Decisions log, Codex code reviews, PM technical report | Aymen |

```mermaid
flowchart LR
    I18n[i18n] --> Money[TRY + KDV] --> Brand[Brand + motion] --> Web[Landing + fleet map]
```

**Agentic work:** Codex used as plan/code/back-office reviewer; parallel coder sessions for app and web.
**Result:** every screen speaks Turkish; branded website.

---

## Week 4 (30 October to 5 November): "Sol" redesign

**Goal:** a cleaner design system and better onboarding.

| Task | Owner |
|---|---|
| Sol typography and shared components | Aymen |
| Animated welcome, role and service selection | Aymen |
| Driver help request on the map with bottom sheet | Aymen |
| Fleet routes, Marmara seed data, translated fleet dashboard | Aymen |
| Replace fleet self-signup with account requests | Aymen |
| Business ideas and research constraints, user testing of screens | Bidu |

**Agentic work:** design explorations (Sol, Astra) kept as reference screens; validation recorded in docs.
**Result:** redesigned app and web.

---

## Week 5 (6 to 12 November): Feedback and scope

**Goal:** decide what the MVP is and what waits.

| Task | Owner |
|---|---|
| Review of plan with supervisor feedback | Aymen + Bidu |
| Deferred list: tow bargaining, all vehicles, parts shop | Bidu |
| First look at AI intake ideas | Aymen |

**Result:** post-launch feature list; MVP = repair + tow + two price gates.

---

## Week 6 (13 to 19 November): AI agent design

**Goal:** design the AI assistant safely before coding it.

| Task | Owner |
|---|---|
| Agent rules: AI never sets a price, data never treated as command | Aymen + Bidu |
| Provider research: OpenAI vs Groq, speech-to-text | Aymen |
| Usta Bot mascot design decisions | Aymen |

```mermaid
flowchart LR
    Driver[Driver voice/text] --> STT[Speech to text] --> LLM[LLM extraction] --> Val[Code-side validation<br/>no price field] --> Form[Pre-filled request]
```

**Result:** agent spec ready for implementation.

---

## Week 7 (20 to 26 November): AI agents built

**Goal:** working "Yol Asistanı" intake.

| Task | Owner |
|---|---|
| Implementation plan for agent backbone | Aymen |
| Swappable model + STT providers (OpenAI default) | Aymen |
| Intake extraction, route, guard, run log, decision endpoint | Aymen |
| Voice intake in app behind a flag; Turkish summary on mechanic card | Aymen |
| Usta Bot hands-free, draggable FAB, price reference | Aymen |
| Intake eval script and scope decision; testing the assistant | Bidu + Aymen |

**Agentic work:** spec → plan → cards with TDD; reviewer caught mic race and lost driver picks.
**Result:** AI fills the form; safety flags shown to the usta.

---

## Week 8 (27 November to 3 December): Production plan

**Goal:** plan the move from demo to real backend.

| Task | Owner |
|---|---|
| Production plan: monolith + BFF, $0 web-first stack | Aymen |
| Vendor free-tier limits research | Aymen (researcher agent) |
| Security self-test plan (modified app attacks) | Bidu |

**Result:** phased production plan (P0 to P2).

---

## Week 9 (4 to 10 December): Threat model and preparation

**Goal:** know the risks before going live.

| Task | Owner |
|---|---|
| Threat model, ADRs 001 to 004, runbook drafts | Aymen |
| Agent team definitions (.claude/agents) and board protocol | Aymen |
| Price-tampering attack research (₺6,750 to ₺1) | Bidu |

```mermaid
flowchart LR
    Threats[Threat model] --> ADR[ADRs] --> Agents[Agent team defs] --> Board[Task board]
```

**Result:** ready to execute production phases with the agent team.

---

## Week 10 (11 to 18 December): Production, testing and delivery

**Goal:** live website with real login, rules in the database, full test, presentation.

| Task | Owner |
|---|---|
| P0: migrations 0025/0026, JWT guard, quotas, LLM fallback, PII masking, CSP, 12 prompt-injection tests | Aymen |
| P1: Supabase SSR login (Google + email), fleet dashboard on real data, pgTAP RLS tests, migrate workflow, backups | Aymen |
| P2: mobile Supabase client, Google sign-in, MapLibre maps, push notifications, atomic claim/accept RPCs | Aymen |
| Web role dashboards, admin user management, fleet vehicles, live truck positions | Aymen |
| DB rules: legal job moves per role, quote price lock, private fleet data, reviews only on finished jobs | Bidu |
| App fixes: real data on receipt, usta types final price, cash payment, ongoing jobs, password reset | Bidu |
| Job carries vehicle + AI summary; usta sees photo before pricing | Bidu |
| Whole-system end-to-end test (13 jobs, cheater) in CI; mobile tests in CI | Bidu |
| Website build fix (maplibre-gl 5), docs: status, Google setup, agents guide | Bidu |
| PR review fixes (Copilot), repo organisation, READMEs | Aymen |
| Presentation deck, screenshots, speaker scripts | Aymen + Bidu |

```mermaid
gantt
    dateFormat YYYY-MM-DD
    title Week 10
    section Aymen
    P0 security + AI hardening   :2026-12-13, 1d
    P1 web + DB + CI             :2026-12-14, 1d
    P2 mobile real backend       :2026-12-14, 1d
    Role dashboards + admin      :2026-12-17, 1d
    Deck                         :2026-12-18, 1d
    section Bidu
    DB rules + app fixes         :2026-12-16, 1d
    End-to-end test + CI         :2026-12-17, 1d
    Docs + build fix             :2026-12-17, 1d
```

**Agentic work:** full orchestrator → coder → tester → reviewer → integrator loop in parallel worktrees; Copilot as second reviewer on PRs.
**Result:** 217 database checks and 13 full jobs green in CI; website live; all six cheater attacks refused.

---

## Summary

| Week | Main output | Lead |
|---|---|---|
| 1 | Research, direction | Both |
| 2 | Repo + final plan | Bidu (repo), Aymen (plan) |
| 3 | Turkish app + brand | Aymen |
| 4 | Sol redesign | Aymen |
| 5 | MVP scope | Both |
| 6 | AI agent design | Aymen |
| 7 | AI intake built | Aymen |
| 8 | Production plan | Aymen |
| 9 | Threat model, agent team | Aymen, Bidu (security) |
| 10 | Real backend, DB rules, E2E tests, deck | Both |
