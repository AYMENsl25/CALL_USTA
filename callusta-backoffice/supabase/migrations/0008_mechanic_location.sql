-- Real mechanic location tracking — docs/callusta-technical-blueprint.md §20
-- item 4 ("dispatch-broadcast Edge Function + mechanic location
-- tracking"). Single current-position columns on mechanic_profiles, not a
-- history table — V1 only needs "where is my mechanic right now," not a
-- location trail (ADR-5: simple, not an optimization engine).
--
-- No new RLS needed: mechanic_profiles already has "owner manages own"
-- (covers writing these) and "matched driver reads" (covers a driver
-- reading their assigned mechanic's position) from 0002 — RLS policies
-- gate rows, not columns, so both already apply to these new ones.

alter table public.mechanic_profiles
  add column lat numeric(9, 6),
  add column lng numeric(9, 6),
  add column location_updated_at timestamptz;
