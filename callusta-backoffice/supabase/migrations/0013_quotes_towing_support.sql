-- quotes.mechanic_id was `not null references profiles(id)` and its RLS
-- (0002) only ever checked jobs.mechanic_id = auth.uid() — found while
-- wiring the towing-company quote-submission path (docs/callusta-complete-
-- job-workflow.md §7.2/§7.3): a towing company has no assigned column on
-- jobs it could match against, and mechanic_id being NOT NULL leaves no
-- honest place to put a towing company's quote at all. Overloading
-- mechanic_id with a towing company's id would technically satisfy the FK
-- (it references profiles(id), which a towing_company row also is) but
-- the column would then lie about what it holds — same reasoning that
-- already justified tow_pending_fleet_approval getting its own status in
-- 0011 instead of reusing fleet_approval_pending. Mirrors jobs' own
-- mechanic_id/towing_company_id split.

alter table public.quotes
  alter column mechanic_id drop not null,
  add column towing_company_id uuid references public.towing_company_profiles(id);

alter table public.quotes
  add constraint quotes_provider_check check (
    (mechanic_id is not null and towing_company_id is null) or
    (mechanic_id is null and towing_company_id is not null)
  );

drop policy "quotes: job participants read" on public.quotes;
drop policy "quotes: assigned mechanic writes" on public.quotes;
drop policy "quotes: job participants update" on public.quotes;

create policy "quotes: job participants read"
  on public.quotes for select
  using (
    exists (
      select 1 from public.jobs j
      where j.id = quotes.job_id
        and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid() or j.towing_company_id = auth.uid())
    )
  );

create policy "quotes: assigned provider writes"
  on public.quotes for insert
  with check (
    exists (
      select 1 from public.jobs j
      where j.id = job_id
        and (j.mechanic_id = auth.uid() or j.towing_company_id = auth.uid())
    )
  );

create policy "quotes: job participants update"
  on public.quotes for update
  using (
    exists (
      select 1 from public.jobs j
      where j.id = quotes.job_id
        and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid() or j.towing_company_id = auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.jobs j
      where j.id = quotes.job_id
        and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid() or j.towing_company_id = auth.uid())
    )
  );
