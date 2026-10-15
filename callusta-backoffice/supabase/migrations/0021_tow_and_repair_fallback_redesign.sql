-- ADR-12 / docs/callusta-complete-job-workflow.md §7.2/§7.3/§23 (Sep 8) —
-- the actual dispatch-logic half of the redesign; 0019 added the schema
-- (shop_address, dropoff_*) this depends on, 0020 added the
-- awaiting_tow_for_repair status this depends on (split into its own
-- migration deliberately — see 0020's own comment).
--
-- Two real, separate things land here:
--
-- (A) The tow_and_repair priority-2 fallback never had anywhere to send a
--     tow to (0011's own comment admitted `released_to_towing_companies`
--     for tow_and_repair was "meant to be flipped by whatever eventually
--     implements the retry-then-fallback dispatch logic" — nothing ever
--     did, so any tow_and_repair job with no towing-capable mechanic
--     available was permanently stuck, not just imperfect). Fixed by
--     repurposing that same flag: once true on a tow_and_repair job, it
--     now means "priority-1 exhausted, open to a sight-unseen remote
--     quote from a shop-based mechanic" instead of "open to towing
--     companies" — towing companies are narrowed to tow_only jobs only
--     (below), since post-redesign they only ever receive a tow_and_repair
--     job's TRUCK via an auto-created tow_only child, never the parent.
--
-- (B) The tow-only fallback to towing-capable mechanics (§7.2, §23 item 2)
--     needs its own flag, since tow_only already starts fully released to
--     the towing-company pool from creation — a second, distinct signal
--     is needed for "the towing-company pool also gave up."
--
-- The actual timeout/retry-exhaustion trigger for both flags is a client
-- update (driver's own MatchingScreen, same self-service pattern §13.5's
-- fleet-escalation clock already uses — "jobs: driver manages own" already
-- permits it, no new policy needed), not built in this migration.

-- ============================================================
-- 1. jobs.released_to_towing_mechanics — tow-only's second-stage fallback
--    flag (§7.2/§23 item 2). Independent of released_to_towing_companies,
--    which stays true for tow_only from creation (0011).
-- ============================================================

alter table public.jobs
  add column released_to_towing_mechanics boolean not null default false;

-- ============================================================
-- 2. Towing company pool — narrowed to tow_only only. Post-redesign, a
--    towing company never receives a tow_and_repair job directly; it only
--    ever gets the truck via an auto-created tow_only child job
--    (create_tow_for_remote_estimate, below), which is a tow_only row
--    like any other. Drop + recreate, same pattern 0011 itself used.
-- ============================================================

drop policy "jobs: towing_company reads open tow pool" on public.jobs;
drop policy "jobs: towing_company claims open tow job" on public.jobs;

create policy "jobs: towing_company reads open tow pool"
  on public.jobs for select
  using (
    status = 'requested'
    and towing_company_id is null
    and request_type = 'tow_only'
    and released_to_towing_companies = true
    and public.current_role() = 'towing_company'
  );

create policy "jobs: towing_company claims open tow job"
  on public.jobs for update
  using (
    status = 'requested'
    and towing_company_id is null
    and request_type = 'tow_only'
    and released_to_towing_companies = true
    and public.current_role() = 'towing_company'
  )
  with check (towing_company_id = auth.uid() and public.current_role() = 'towing_company');

-- ============================================================
-- 3. Mechanic open pool — two additions to 0011's policy:
--    (a) tow_and_repair's priority-2 fallback: released_to_towing_companies
--        = true now means "open to a sight-unseen remote quote," not
--        "open to towing companies" (see the migration header) — any
--        mechanic with a shop_address can give a repair range on it,
--        deliberately NOT radius-filtered, since this mechanic never
--        travels to the truck (the truck travels to them, §7.3/§7.6).
--        offers_towing is irrelevant here — this mechanic tows nothing,
--        they just repair once the truck arrives.
--    (b) tow_only's fallback to towing-capable mechanics (§7.2/§23 item 2)
--        once released_to_towing_mechanics is set and no towing company
--        has claimed it — same offers_towing gate as priority-1 already
--        uses, since this mechanic DOES need to actually go get the truck.
-- ============================================================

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
        and exists (select 1 from public.mechanic_profiles mp where mp.id = auth.uid() and mp.offers_towing = true)
      )
      or (
        request_type = 'tow_and_repair'
        and released_to_towing_companies = true
        and exists (select 1 from public.mechanic_profiles mp where mp.id = auth.uid() and mp.shop_address is not null)
      )
      or (
        request_type = 'tow_only'
        and towing_company_id is null
        and released_to_towing_mechanics = true
        and exists (select 1 from public.mechanic_profiles mp where mp.id = auth.uid() and mp.offers_towing = true)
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
        and exists (select 1 from public.mechanic_profiles mp where mp.id = auth.uid() and mp.offers_towing = true)
      )
      or (
        request_type = 'tow_and_repair'
        and released_to_towing_companies = true
        and exists (select 1 from public.mechanic_profiles mp where mp.id = auth.uid() and mp.shop_address is not null)
      )
      or (
        request_type = 'tow_only'
        and towing_company_id is null
        and released_to_towing_mechanics = true
        and exists (select 1 from public.mechanic_profiles mp where mp.id = auth.uid() and mp.offers_towing = true)
      )
    )
  )
  with check (mechanic_id = auth.uid() and public.current_role() = 'mechanic');

-- ============================================================
-- 4. create_followup_repair_job — two fixes, both real gaps this
--    redesign exposed rather than caused (the function was correct for a
--    schema that had no drop-off/shop concept at all):
--    (a) the new job's location is now dropoff_lat/dropoff_lng (where the
--        truck actually IS after being towed), not the original lat/lng
--        (where it broke down) — using the pickup point here was always
--        wrong, just never visible before drop-off existed as real data.
--    (b) pre-assign mechanic_id when the tow leg was handled by a
--        towing-capable mechanic (priority-1, §7.3): "this mechanic then
--        ALSO becomes the one who diagnoses and repairs" was always the
--        documented design (§7.3) but the original function never actually
--        assigned them — it silently sent the follow-up job back to the
--        open pool for ANY mechanic to claim instead. `mechanic_id =
--        auth.uid()` already grants full read/update access regardless of
--        status (0002's "jobs: mechanic reads/updates assigned"), so this
--        needs no new RLS. A towing-company-handled tow (only possible via
--        the auto-created tow_only child below, which is never itself
--        request_type = 'tow_and_repair') never reaches this branch.
-- ============================================================

create or replace function public.create_followup_repair_job(completed_tow_job_id uuid)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  orig public.jobs%rowtype;
  new_id uuid;
begin
  select * into orig from public.jobs where id = completed_tow_job_id;
  if orig.id is null then
    raise exception 'Job not found';
  end if;
  if orig.request_type <> 'tow_and_repair' then
    raise exception 'Not a tow_and_repair job — nothing to follow up';
  end if;
  if orig.status <> 'completed' then
    raise exception 'Tow leg is not completed yet';
  end if;
  if auth.uid() is not null
     and not (coalesce(orig.mechanic_id = auth.uid(), false) or coalesce(orig.towing_company_id = auth.uid(), false)) then
    raise exception 'Only the assigned provider can trigger the follow-up repair job';
  end if;
  select id into new_id from public.jobs where related_job_id = orig.id limit 1;
  if new_id is not null then
    return new_id;
  end if;

  insert into public.jobs (
    driver_id, fleet_id, status, category, subcategory, description,
    photos, videos, blocking_traffic, mobility, request_type,
    related_job_id, lat, lng, mechanic_id
  )
  values (
    orig.driver_id, orig.fleet_id, 'requested', orig.category, orig.subcategory, orig.description,
    orig.photos, orig.videos, false, 'moves', 'repair',
    orig.id, coalesce(orig.dropoff_lat, orig.lat), coalesce(orig.dropoff_lng, orig.lng), orig.mechanic_id
  )
  returning id into new_id;

  return new_id;
end;
$$;

revoke all on function public.create_followup_repair_job(uuid) from public;
grant execute on function public.create_followup_repair_job(uuid) to authenticated;

-- ============================================================
-- 5. create_tow_for_remote_estimate — the priority-2 fallback's other
--    new half: once a sight-unseen mechanic's range is accepted (by the
--    driver, or a fleet manager per §13), auto-create the tow job that
--    actually moves the truck to that mechanic's shop, and park the
--    repair job at `awaiting_tow_for_repair` until it arrives.
--    Security-definer for the same reason as create_followup_repair_job:
--    jobs' normal INSERT policy is driver-only, correctly, everywhere
--    else — this is the one narrow exception, and it does its own
--    authorization check rather than widening that policy.
-- ============================================================

create function public.create_tow_for_remote_estimate(repair_job_id uuid)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  orig public.jobs%rowtype;
  shop public.mechanic_profiles%rowtype;
  new_id uuid;
begin
  select * into orig from public.jobs where id = repair_job_id;
  if orig.id is null then
    raise exception 'Job not found';
  end if;
  if orig.request_type <> 'tow_and_repair' then
    raise exception 'Not a tow_and_repair job';
  end if;
  if orig.status <> 'range_accepted' then
    raise exception 'Range has not been accepted yet';
  end if;
  if orig.released_to_towing_companies is not true then
    raise exception 'This job never entered the sight-unseen fallback pool';
  end if;
  if orig.mechanic_id is null then
    raise exception 'No mechanic assigned yet';
  end if;
  if auth.uid() is not null
     and not (coalesce(orig.driver_id = auth.uid(), false) or coalesce(public.current_fleet_id() = orig.fleet_id, false)) then
    raise exception 'Only the driver or their fleet manager can confirm this range';
  end if;

  select * into shop from public.mechanic_profiles where id = orig.mechanic_id;
  if shop.shop_address is null then
    raise exception 'Assigned mechanic has no shop address on file';
  end if;

  -- Idempotency, same reasoning as create_followup_repair_job: don't
  -- create a second tow job if this is called twice for the same job.
  select id into new_id from public.jobs where related_job_id = orig.id and request_type = 'tow_only' limit 1;
  if new_id is not null then
    return new_id;
  end if;

  insert into public.jobs (
    driver_id, fleet_id, status, category, subcategory, description,
    mobility, request_type, related_job_id, lat, lng,
    dropoff_address, dropoff_lat, dropoff_lng, released_to_towing_companies
  )
  values (
    orig.driver_id, orig.fleet_id, 'requested', null, null, orig.description,
    'immobile', 'tow_only', orig.id, orig.lat, orig.lng,
    shop.shop_address, shop.shop_lat, shop.shop_lng, true
  )
  returning id into new_id;

  update public.jobs
    set status = 'awaiting_tow_for_repair',
        dropoff_address = shop.shop_address, dropoff_lat = shop.shop_lat, dropoff_lng = shop.shop_lng
    where id = orig.id;

  return new_id;
end;
$$;

revoke all on function public.create_tow_for_remote_estimate(uuid) from public;
grant execute on function public.create_tow_for_remote_estimate(uuid) to authenticated;

-- ============================================================
-- 6. advance_repair_after_tow_delivery — once the tow job created above
--    completes, the parked repair job resumes at on_site_assessment (§5)
--    with the same mechanic who gave the remote range — preliminary, not
--    final, per §23 item 6: they can still revise it now that they can
--    actually see the truck, before the firm-price gate (§9) locks
--    anything in.
-- ============================================================

create function public.advance_repair_after_tow_delivery(completed_tow_job_id uuid)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  tow public.jobs%rowtype;
  repair_id uuid;
begin
  select * into tow from public.jobs where id = completed_tow_job_id;
  if tow.id is null then
    raise exception 'Job not found';
  end if;
  if tow.request_type <> 'tow_only' or tow.related_job_id is null then
    raise exception 'Not a linked tow-for-repair job';
  end if;
  if tow.status <> 'completed' then
    raise exception 'Tow is not completed yet';
  end if;
  if auth.uid() is not null
     and not (coalesce(tow.mechanic_id = auth.uid(), false) or coalesce(tow.towing_company_id = auth.uid(), false)) then
    raise exception 'Only the assigned provider can confirm delivery';
  end if;

  update public.jobs
    set status = 'on_site_assessment'
    where id = tow.related_job_id and status = 'awaiting_tow_for_repair'
    returning id into repair_id;

  return repair_id;
end;
$$;

revoke all on function public.advance_repair_after_tow_delivery(uuid) from public;
grant execute on function public.advance_repair_after_tow_delivery(uuid) to authenticated;
