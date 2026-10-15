-- Fixes a real information-leak bug found by RLS testing 0002's jobs
-- policies directly against the live database (simulating each role via
-- request.jwt.claims, not just reading the SQL and assuming it was
-- right): "jobs: mechanic reads open pool" and "jobs: mechanic claims
-- open job" both gated only on (status = 'requested' and mechanic_id is
-- null) — with no check that the requester is actually a mechanic. Any
-- authenticated driver could therefore see, and even self-assign
-- (mechanic_id = their own id) as "mechanic", another driver's open job
-- request. Confirmed with a direct test: an unrelated driver got 1 row
-- back from a query that should have returned 0.
--
-- Fix: add current_role() = 'mechanic' to both policies' USING (and the
-- claim policy's WITH CHECK, so a driver can't claim a job as themself
-- even if they somehow matched the row).

drop policy "jobs: mechanic reads open pool" on public.jobs;
drop policy "jobs: mechanic claims open job" on public.jobs;

create policy "jobs: mechanic reads open pool"
  on public.jobs for select
  using (status = 'requested' and mechanic_id is null and public.current_role() = 'mechanic');

create policy "jobs: mechanic claims open job"
  on public.jobs for update
  using (status = 'requested' and mechanic_id is null and public.current_role() = 'mechanic')
  with check (mechanic_id = auth.uid() and public.current_role() = 'mechanic');
