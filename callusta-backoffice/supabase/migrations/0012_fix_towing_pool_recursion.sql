-- Fixes a real bug found by RLS testing 0011's new mechanic open-pool
-- policy directly against the live database (same "simulate the role for
-- real, don't just read the SQL" method that caught 0004's bug): checking
-- mechanic_profiles.offers_towing from inside a jobs policy triggers
-- mechanic_profiles' own "matched driver reads" policy, which queries back
-- into jobs — Postgres surfaced this immediately as "infinite recursion
-- detected in policy for relation jobs" rather than silently misbehaving,
-- which is how it was caught before anything was built on top of it.
--
-- Fix: the same security-definer-helper pattern already used for
-- current_role()/current_fleet_id() (SAD.md, 0002's comments) to dodge
-- exactly this class of self-referencing-policy recursion — a function
-- that reads mechanic_profiles directly, running as the function's owner
-- rather than the calling role, so it never re-enters mechanic_profiles'
-- own RLS.

create function public.mechanic_offers_towing(check_id uuid)
returns boolean
language sql security definer
set search_path = public
stable
as $$
  select coalesce(
    (select offers_towing from public.mechanic_profiles where id = check_id),
    false
  );
$$;

drop policy "jobs: mechanic reads open pool" on public.jobs;
drop policy "jobs: mechanic claims open job" on public.jobs;

create policy "jobs: mechanic reads open pool"
  on public.jobs for select
  using (
    status = 'requested'
    and mechanic_id is null
    and public.current_role() = 'mechanic'
    and (
      request_type = 'repair'
      or (
        request_type = 'tow_and_repair'
        and released_to_towing_companies = false
        and public.mechanic_offers_towing(auth.uid())
      )
    )
  );

create policy "jobs: mechanic claims open job"
  on public.jobs for update
  using (
    status = 'requested'
    and mechanic_id is null
    and public.current_role() = 'mechanic'
    and (
      request_type = 'repair'
      or (
        request_type = 'tow_and_repair'
        and released_to_towing_companies = false
        and public.mechanic_offers_towing(auth.uid())
      )
    )
  )
  with check (mechanic_id = auth.uid() and public.current_role() = 'mechanic');
