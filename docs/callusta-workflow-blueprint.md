
**Updated Sep 5 (ADR-10):** pricing/cancellation/dispute policy layered in — new gates in §3, firm pricing in §4, cancellation billing in §5a, and rationale notes at the bottom. Full detail: `docs/callusta-pricing-cancellation-dispute-policy.md`. The published [`Call Usta Workflow Blueprint`](https://claude.ai/code/artifact/afcda181-4a3f-4e33-a603-533be995d170) artifact and `docs/callusta-workflow-blueprint.html` have not been re-rendered with this update yet — this `.md` file is currently ahead of both.

**Legend**

| Symbol | Meaning |
|---|---|
| 🔴 | Event — enters or exits the graph |
| 🔵 | Step — an action or screen |
| 🟡 | Decision — a real branch, labeled outcomes |
| 🟢 | Money moving |
| ⚫ | Dead end — job doesn't continue |
| → | default control flow |
| ⇒ | non-default branch taken |
| ⇢ | data feed, no screen change |
| ↩ | loop back — retry / renegotiate |

---

## 1. Account & Onboarding

🔴 **App Opened**
→ 🔵 **Select Role**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Driver** → 🔵 **Driver Sign Up**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Name / Phone
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Driver's License → photo
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Employment Type
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Mechanic** → 🔵 **Mechanic Sign Up**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Name / Phone
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Categories Offered
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Service Radius
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· ASE / Trade Cert → photo
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Years Experience
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Mobile-Capable?
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;→ 🔵 **Mechanic Account Created** — joins on-duty dispatch pool
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;⇢ *(data feed: pool availability reaches Broadcast to Nearest Mechanics, §3)*

**Driver Sign Up** → 🟡 **Employment Type = Company Driver?**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Yes** → 🔵 **Link Fleet / Carrier**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Fleet or Carrier Name
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· MC / DOT #
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;→ 🔵 **Driver Account Created**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **No** (owner-operator, no fleet) → 🔵 **Driver Account Created**

Both `Driver Account Created` and returning users converge here:

🔴 **Log In (Returning User)** ⇢ also lands directly on the dashboard
→ 🔵 **Home / Dashboard** *(role-aware)*

---

## 2. Order Creation

🔵 **Home / Dashboard** → 🔵 **Tap: Request Repair** → 🔵 **Create Job Request**
&nbsp;&nbsp;&nbsp;&nbsp;· GPS Location — auto ⇢
&nbsp;&nbsp;&nbsp;&nbsp;· Problem Category — chips
&nbsp;&nbsp;&nbsp;&nbsp;· Description — free text
&nbsp;&nbsp;&nbsp;&nbsp;· Photos — multi-attach ⇢
&nbsp;&nbsp;&nbsp;&nbsp;· Videos — multi-attach ⇢
&nbsp;&nbsp;&nbsp;&nbsp;· Truck Blocking Traffic?

→ 🔵 **Submit Request → Job: Requested**

---

## 3. Dispatch, Assessment & Repair — Mobile or Shop

**Submit Request** → 🔵 **Broadcast to Nearest Mechanics** *(radius + category match; fed by the on-duty mechanic pool, §1)*

→ 🟡 **Mechanic Accepted?**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Yes** → 🔵 **Mechanic Discloses Price Range** *(below)*
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **No — retry ≤ 3×** ↩ loops back to **Broadcast to Nearest Mechanics** (wider pool retried)
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;⇒ retries exhausted → ⚫ **No Mechanic Available**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Expand Radius
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Call Emergency Tow

🔵 **Mechanic Discloses Price Range**
&nbsp;&nbsp;&nbsp;&nbsp;· Range (min–max), based on the reported issue only — never a platform estimate
&nbsp;&nbsp;&nbsp;&nbsp;· Comment explaining the range's variables (e.g. "could be just a fuse, could be the harness")
→ 🟡 **Driver/Fleet Manager Accepts Range?**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Yes** → 🔵 **Mechanic En Route** *(live ETA countdown)*
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **No** → 🔵 **Cancel — see §5a** *(nothing owed on either side — see Cancellation Billing table)*

**Mechanic En Route** → 🔵 **On-Site Assessment**
&nbsp;&nbsp;&nbsp;&nbsp;· Visual Inspection
&nbsp;&nbsp;&nbsp;&nbsp;· Diagnostic Fault-Code Scan

→ 🟡 **Repairable On-Site?** *(the mechanic's read after arriving — not a question the app asks the driver up front)*

&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Yes — Mobile** → 🔵 **Build Quote — Mobile**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Parts · Labor · Service-Call Fee · = Itemized Total
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;→ 🔵 **Send Quote to Driver**

&nbsp;&nbsp;&nbsp;&nbsp;⇒ **No — Needs Shop** → 🔵 **Arrange Tow**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Tow Partner or Mechanic's Flatbed · Tow Fee
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;→ 🔵 **Transport to Shop**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;→ 🔵 **Shop Diagnostic + Build Quote**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;· Parts · Labor · Tow Fee · = Itemized Total
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;→ 🔵 **Send Quote to Driver**

Both paths (mobile quote and shop quote) converge into the same next step.

---

## 4. Approval, Payment & Closeout

**Send Quote to Driver** (either path) → 🟡 **Fleet-Sponsored, Over Threshold?**

&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Yes** → 🔵 **Route to Fleet Manager** *(notify fleet contact for approval)*
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;→ 🟡 **Fleet Approves?**
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Yes** → continues to **Driver Accepts Quote?** below
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;⇒ **No** → ⚫ **Job Cancelled — Driver Notified**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **No** *(below threshold — fleet pre-authorized, or not fleet-sponsored)* → continues to **Driver Accepts Quote?** directly

→ 🟡 **Driver Accepts Quote?** *(price is firm — no negotiation, per ADR-10)*
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Yes** → 🔵 **Repair Performed**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **No — Decline** → 🔵 **Cancel — see §5a** *(no ↩ loop back to the quote step anymore — a declined firm price ends the job, not a renegotiation; see "Where this departs from the Sep 1 graph" below)*

**Repair Performed**
&nbsp;&nbsp;&nbsp;&nbsp;· Status: On the way → Arrived → Repairing → Completed
&nbsp;&nbsp;&nbsp;&nbsp;· A genuinely new, unrelated issue found here does not reopen this price — it's a separate job, back to §2 **Create Job Request**, quoted independently (ADR-10)

→ 🟡 **Payment Method?**

&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Card — Stripe** → 🟢 **Charge Card — Stripe**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **ComCheck / EFS Code** → 🟢 **Verify & Cash ComCheck/EFS** *(code relayed, mechanic verifies)*
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Fleet Net-Terms Bill** → 🟢 **Route to Fleet Net-Terms Invoice** *(no in-app charge — billed to fleet)*

All three converge → 🟢 **Generate Invoice**
&nbsp;&nbsp;&nbsp;&nbsp;· Labor + Parts + Tow + Platform Fee
&nbsp;&nbsp;&nbsp;&nbsp;· Copy → fleet back office

→ 🟡 **Payout Hold** *(24–72h, or until driver rates — ADR-10; not an instant transfer)*
→ 🔵 **Driver Rates Mechanic**
&nbsp;&nbsp;&nbsp;&nbsp;⇒ **Dispute raised within the hold/warranty window** → 🔵 **Support Ticket (quality)** → adjudicated outcome (full refund / partial refund / mechanic redoes it / no fault) → Call Usta's fee refunds proportionally on any refunded amount
→ 🟢 **Mechanic Payout — Stripe Connect** *(fee split applied, fires after the hold clears with no dispute)*
→ 🔴 **Job Closed**

---

## 5a. Cancellation Billing (ADR-10)

What's owed is read off which gate above was last *accepted*, never inferred — see `docs/callusta-pricing-cancellation-dispute-policy.md` §4 for the full table and the schema behind it. Summary:

| Cancelled at | Driver owes | Why |
|---|---|---|
| Before range accepted | Nothing | Nothing committed yet |
| Range accepted / mechanic en route | Travel fee | Mechanic committed to travel |
| On-site, before the firm price is accepted | Travel fee only | No binding price exists yet |
| Firm price accepted, before repair starts | Travel fee only | No labor/parts committed yet |
| Mid-repair | Prorated off the accepted itemized price | Real committed cost |

If the **mechanic** is the one who cancels (not a legitimate branch like "needs a shop"), the driver owes nothing beyond parts already installed — the cost lands on the mechanic's dispatch standing, not the driver's bill.

---

## Where the demo now goes further than this graph draws

**Cancellation isn't only a decline path.** The graph above draws several dead-end exits — Driver Accepts Quote? → Decline, Range Accepted? → No, and Fleet Approves? → No — all landing on the same **Cancel** outcome (§5a). In practice a driver backs out earlier than that just as often: someone else shows up first, a shop calls back, or they simply change their mind while still on **Broadcast to Nearest Mechanics** or during **Mechanic En Route**. The demo now offers a real cancel-with-reason exit from those points too, not only from the branches drawn here — same dead end, reachable from more of the graph, and now billed per the §5a table instead of uniformly free.

## Where this departs from the pitch-deck version

**Mobile or shop isn't the driver's call.**
Real dispatch coordinators run a field triage first: is it safe to work where the truck sits, does the fix need a lift or specialized equipment, is it tires/battery/air-brake/minor-electrical (mobile territory) or engine-internal/transmission/clutch/differential/axle (shop territory). That's the **On-Site Assessment → Repairable On-Site?** branch — it's the mechanic's read after arriving, not a question the app asks the driver up front.

**Company drivers don't pay.**
An owner-operator approves and pays for their own repair. A company driver — most of the market — carries no spending authority at all: the fleet's back office does. That's why the graph forks on **employment type** at signup and again on **fleet-sponsored & over threshold** before a quote can proceed — below the threshold the fleet has pre-authorized it; above it, a human at the carrier has to say yes.

**ComCheck / EFS, not just a card.**
Comdata ComCheck and EFS/TCheck drafts are the money instrument most carriers actually hand drivers for on-road expenses, repairs included — a code the driver reads to the shop, which the shop calls in to verify before the job is considered paid. It's why **Payment Method** is a real three-way branch: card in-app, a ComCheck/EFS code to verify, or nothing changes hands at all because it's billed straight to the fleet on net terms.

**The mechanic gets paid before the fleet settles.**
On the card and ComCheck paths, Stripe Connect pays the mechanic out same-day (updated by ADR-10: same-day means as soon as the payout-hold window clears with no dispute raised, §5a — not literally the instant of `Completed`). On the fleet net-terms path, Call Usta still owes the mechanic promptly — the platform is the one carrying the float until the carrier's invoice clears, not the mechanic. Not drawn as its own node; it's a liability the Payments module has to own once this leaves the demo.

**The on-site price is firm, and mid-job renegotiation is gone on purpose.**
The Sep 1 amendment gave **Driver Accepts Quote? → No** a real Negotiate/counter-offer loop back to the quote step. ADR-10 (Sep 5) retires that: the on-site price, once disclosed, is accept-or-decline only. This isn't a step backward — a firm price removes the one thing that made mid-repair holdup possible ("pay more or I stop here"), because there's no supported mechanism for changing an accepted price. It's paired with an earlier accept gate (**Mechanic Discloses Price Range**, §3) so the driver isn't seeing a number cold — expectations are set before the mechanic even travels, which is what makes removing the later negotiation safe to do.

**Threats and personal conduct are not this graph's problem to solve.**
Nothing in this graph — support ticket, dispute, refund — is meant to adjudicate a threat or a safety incident between a driver and a mechanic. That's civil/criminal, referred to local authorities, not mediated by Call Usta. The dispute path (§4, **Support Ticket (quality)**) exists strictly for transactional disputes: price, cancellation, workmanship. See `docs/callusta-pricing-cancellation-dispute-policy.md` §9.

-