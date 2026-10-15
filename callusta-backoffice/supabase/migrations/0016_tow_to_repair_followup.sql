-- §7.3/§7.5 (docs/callusta-complete-job-workflow.md) — once a tow_and_repair
-- job's TOW LEG completes, the actual repair is a brand-new job (tow and
-- repair are always separately priced, confirmed directly), dispatched
-- through the normal open pool so any mechanic can pick it up — not a
-- special same-provider shortcut, matching ADR-5's "no optimization
-- engine" stance. This is the automatic part: the driver doesn't have to
-- manually re-request from scratch even though it's technically a new job.
--
-- Implemented as a security-definer function, same reasoning as this
-- project's other privileged-action functions (current_role(),
-- current_fleet_id(), the prevent_* trigger guards): the function does
-- its own authorization check internally (must be the assigned provider
-- on a completed tow_and_repair job) and performs the insert as its
-- owner, rather than widening jobs' normal RLS INSERT policy (which is
-- driver-only, correctly, for every other case) to cover this one
-- narrow exception.

create function public.create_followup_repair_job(completed_tow_job_id uuid)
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
  if auth.uid() is not null and not (orig.mechanic_id = auth.uid() or orig.towing_company_id = auth.uid()) then
    raise exception 'Only the assigned provider can trigger the follow-up repair job';
  end if;
  -- Idempotency: don't create a second follow-up if this is called twice
  -- for the same tow job (e.g. a retried client call).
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

revoke all on function public.create_followup_repair_job(uuid) from public;
grant execute on function public.create_followup_repair_job(uuid) to authenticated;
