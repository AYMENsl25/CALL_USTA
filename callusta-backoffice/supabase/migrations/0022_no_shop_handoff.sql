-- ADR-12 / docs/callusta-complete-job-workflow.md §7.4 (Sep 8, second pass) —
-- the no-shop edge case: a purely mobile mechanic (no `mechanic_profiles.
-- shop_address`) discovers on-site that a truck needs a shop they don't
-- have. Resolved as a straight reuse of §7.3's priority-2 machinery
-- (migrations 0019-0021) — this function's whole job is converting the
-- job into the exact state that machinery already expects, not building
-- a second dispatch mechanism.
--
-- Scope: same "has their own shop" branch this document's §7.4 admits is
-- NOT built (still the old towPartner/towFeeDefault fixture) is
-- deliberately untouched here — that's real, separate follow-up work.

-- ============================================================
-- 1. jobs.handoff_mechanic_id / handoff_notes — once released,
--    jobs.mechanic_id moves on to whichever shop-based mechanic claims
--    the sight-unseen pool, so the original on-site mechanic (owed a
--    travel fee + a diagnostic-handoff cut, §7.4) needs to be remembered
--    somewhere else. handoff_notes carries their actual on-site findings
--    forward — real information for the next mechanic, not a cold
--    sight-unseen guess off the driver's photos/video/description alone.
-- ============================================================

alter table public.jobs
  add column handoff_mechanic_id uuid references public.profiles(id) on delete set null,
  add column handoff_notes text;

-- ============================================================
-- 2. release_to_shop_handoff — converts an on-site repair job into the
--    same shape §7.3's priority-2 fallback already dispatches through:
--    request_type -> tow_and_repair, released_to_towing_companies -> true
--    (this migration's own family already repurposed that flag to mean
--    "open to the sight-unseen pool," 0021), mechanic_id cleared, status
--    back to 'requested' so the existing "mechanic reads open pool" RLS
--    policy's sight-unseen branch (0021) picks it up unchanged — nothing
--    downstream of this function needed to change at all.
--
--    Security-definer for the same reason as this project's other
--    privileged single-purpose functions (create_followup_repair_job,
--    create_tow_for_remote_estimate): the caller (the on-site mechanic)
--    isn't the driver, so jobs' normal driver-only write pattern doesn't
--    apply, and this does its own authorization check rather than
--    widening any existing policy.
-- ============================================================

create function public.release_to_shop_handoff(job_id uuid, notes text)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  orig public.jobs%rowtype;
  caller_shop_address text;
begin
  select * into orig from public.jobs where id = job_id;
  if orig.id is null then
    raise exception 'Job not found';
  end if;
  if orig.request_type <> 'repair' then
    raise exception 'Not a plain repair job — nothing to hand off';
  end if;
  if orig.status <> 'on_site_assessment' then
    raise exception 'On-site assessment has not started yet';
  end if;
  if auth.uid() is null or not coalesce(orig.mechanic_id = auth.uid(), false) then
    raise exception 'Only the assigned on-site mechanic can release this job';
  end if;
  if notes is null or length(trim(notes)) = 0 then
    raise exception 'On-site findings are required before releasing to another mechanic';
  end if;

  select shop_address into caller_shop_address from public.mechanic_profiles where id = auth.uid();
  if caller_shop_address is not null then
    raise exception 'You have a shop on file — tow the truck there directly instead of releasing it to the network';
  end if;

  update public.jobs
    set request_type = 'tow_and_repair',
        released_to_towing_companies = true,
        status = 'requested',
        mechanic_id = null,
        handoff_mechanic_id = orig.mechanic_id,
        handoff_notes = notes
    where id = job_id;
end;
$$;

revoke all on function public.release_to_shop_handoff(uuid, text) from public;
grant execute on function public.release_to_shop_handoff(uuid, text) to authenticated;
