-- Fixes a real, pre-existing bug found while smoke-testing 0023: ANY
-- authenticated SELECT against `jobs` currently fails with "infinite
-- recursion detected in policy for relation jobs" — confirmed live,
-- reproduces for a brand-new independent driver reading their own empty
-- job list, nothing to do with fleets.
--
-- Root cause: jobs' own SELECT policies ("mechanic reads open pool",
-- "mechanic claims open job") contain an inline EXISTS subquery against
-- mechanic_profiles. mechanic_profiles' "matched driver reads" policy
-- (0005) contains an inline EXISTS subquery against jobs. Postgres's RLS
-- rewriter can't expand that cycle. 0012 already fixed a *different*
-- recursion in the towing pool; this one slipped in later when 0011+'s
-- towing-eligibility checks added the mechanic_profiles subquery to jobs'
-- own policies, creating a cycle with 0005's pre-existing policy that
-- didn't exist when 0005 shipped.
--
-- Same fix already proven throughout this schema (current_role(),
-- current_fleet_id()): wrap the cross-table check in a SECURITY DEFINER
-- function. The RLS rewriter treats a function call opaquely instead of
-- recursively substituting the policy it's defined against — this is
-- exactly why current_role() querying profiles has never recursed despite
-- profiles having its own RLS policies that also call current_role().

create function public.driver_has_matched_job_with_mechanic(p_mechanic_id uuid)
returns boolean
language sql security definer stable
set search_path = public
as $$
  select exists (
    select 1 from public.jobs
    where jobs.mechanic_id = p_mechanic_id and jobs.driver_id = auth.uid()
  );
$$;

alter policy "mechanic_profiles: matched driver reads"
  on public.mechanic_profiles
  using (public.driver_has_matched_job_with_mechanic(id));
