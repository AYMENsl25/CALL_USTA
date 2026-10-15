-- Fleet dashboard (docs/callusta-technical-blueprint.md §20 item 5) needs a
-- fleet manager to actually approve/decline a quote, not just read it —
-- 0001/0002 only ever gave fleet_manager a SELECT policy on `jobs`
-- ("jobs: fleet_manager reads own fleet's jobs"), never an UPDATE one.
-- Scoped to their own fleet and to jobs actually awaiting a decision,
-- same reasoning as the mechanic claim policy's WHERE-clause safety.

create policy "jobs: fleet_manager approves/declines own fleet's jobs"
  on public.jobs for update
  using (
    fleet_id = public.current_fleet_id()
    and status in ('quoted', 'fleet_approval_pending')
  )
  with check (fleet_id = public.current_fleet_id());

-- Same gap on `quotes`: only job participants (driver/mechanic) could
-- read a quote — a fleet manager approving/declining on the dashboard,
-- or just viewing spend, couldn't see the quote total at all.
create policy "quotes: fleet_manager reads own fleet's job quotes"
  on public.quotes for select
  using (
    exists (
      select 1 from public.jobs j
      where j.id = quotes.job_id and j.fleet_id = public.current_fleet_id()
    )
  );
