-- ADR-12 / docs/callusta-complete-job-workflow.md §7.2/§7.3/§7.6/§23 (Sep 8) —
-- ADR-11 shipped towing as a first-class role but never actually gave a
-- tow a real destination: there was no drop-off address anywhere in the
-- schema. This migration adds the two pieces of state that were missing;
-- 0020 covers the RLS/dispatch-logic changes that depend on them.
--
-- Scope of this migration: schema only, same split 0011 used (schema+RLS
-- vs. the app-side wiring landing separately).

-- ============================================================
-- 1. Mechanic — a real shop destination, not the old towPartner fixture.
--    Null for a purely mobile mechanic who never receives a towed truck;
--    a mechanic can be mobile_capable AND have a shop (both), but only a
--    mechanic WITH a shop_address is eligible for either of §7.3's two
--    mechanic-side towing-dispatch branches (priority-1's towing-capable
--    pool, and priority-2's sight-unseen remote-quote fallback) — see
--    0020's RLS policies.
-- ============================================================

alter table public.mechanic_profiles
  add column shop_address text,
  add column shop_lat numeric(9, 6),
  add column shop_lng numeric(9, 6);

-- ============================================================
-- 2. Jobs — the drop-off itself. Driver-entered for tow_only (§7.2, at
--    request time — nobody else could know where an undiagnosed, immobile
--    truck should go); copied from the assigned mechanic's shop_address/
--    shop_lat/shop_lng for tow_and_repair once a mechanic is assigned
--    (§7.3, either priority branch) — the app is responsible for that
--    copy at claim/assignment time, consistent with this project's
--    existing stance that this kind of derived-at-write-time value is
--    app-enforced, not DB-enforced (see 0011's released_to_towing_
--    companies comment for the same stance).
-- ============================================================

alter table public.jobs
  add column dropoff_address text,
  add column dropoff_lat numeric(9, 6),
  add column dropoff_lng numeric(9, 6);

-- No NOT NULL / check constraint tying dropoff presence to request_type:
-- a repair job never has one, tow_only should always have one by the time
-- it's submitted, and tow_and_repair only gains one once a mechanic is
-- assigned — three different "when is this required" rules the app layer
-- already has to enforce at the right moment (e.g. blocking tow-only
-- submission client-side without a drop-off picked), not something a
-- single column constraint could express cleanly.
