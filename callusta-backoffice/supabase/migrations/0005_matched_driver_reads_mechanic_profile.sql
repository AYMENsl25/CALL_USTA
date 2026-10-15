-- Closes a gap found while wiring SupabaseJobsRepository (callusta-app):
-- a driver has no way to see their matched mechanic's name at all. RLS on
-- `profiles` (0001) only lets a user read their own row, or support/admin
-- read all, or a fleet_manager read their own fleet's drivers — nothing
-- lets a driver read *any* other user's profile, even one they're matched
-- with on a job. `mechanic_profiles` already has a "matched driver reads"
-- policy (0002) for services/radius/rating, but the mechanic's display
-- name lives in `profiles.full_name`, a different table.
--
-- Minimal, additive, symmetric with the existing mechanic_profiles policy:
-- a driver can read a profile row only when that profile is the mechanic
-- assigned to one of the driver's own jobs. No new columns, no privilege
-- widening beyond that one relationship.

create policy "profiles: matched driver reads mechanic"
  on public.profiles for select
  using (
    exists (
      select 1 from public.jobs j
      where j.mechanic_id = profiles.id and j.driver_id = auth.uid()
    )
  );
