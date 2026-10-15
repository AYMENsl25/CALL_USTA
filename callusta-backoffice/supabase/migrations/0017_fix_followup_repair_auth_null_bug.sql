-- Fixes a real bug found by live-testing 0016's create_followup_repair_job:
-- `orig.mechanic_id = auth.uid()` evaluates to NULL (not false) when
-- mechanic_id is null (true for every tow_only/towing-company-handled
-- job, since only one of mechanic_id/towing_company_id is ever set) —
-- three-valued SQL logic then makes `not (NULL or false)` = NULL, and
-- `if NULL then` is treated as false by PL/pgSQL, so the exception never
-- fired. Confirmed live: an unrelated user's call succeeded and created a
-- job under someone else's account. Fixed by coalescing each comparison
-- to false before OR-ing them, same class of gotcha as this project's
-- other "= 'mechanic' is load-bearing, not decorative" null-check notes.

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
    related_job_id, lat, lng
  )
  values (
    orig.driver_id, orig.fleet_id, 'requested', orig.category, orig.subcategory, orig.description,
    orig.photos, orig.videos, false, 'moves', 'repair',
    orig.id, orig.lat, orig.lng
  )
  returning id into new_id;

  return new_id;
end;
$$;
