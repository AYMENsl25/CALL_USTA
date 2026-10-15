-- Closes the gap flagged at the end of the fleet-gating/towing work
-- (docs/callusta-complete-job-workflow.md §13): "jobs: driver manages own"
-- (0002) has no status restriction, so a fleet driver could move their
-- own job straight to 'accepted'/'range_accepted' themselves, bypassing
-- the fleet manager entirely — confirmed live, not theoretical. The
-- original plan for this class of problem (0002's own comment) was "move
-- status transitions into a service-role Edge Function" — no Edge
-- Function tooling is set up in this environment yet (no Supabase CLI/
-- linked project), so this uses the same trigger-guard mechanism this
-- project already relies on for the equivalent profiles/mechanic_profiles
-- self-write problems (0003's prevent_profiles_self_privilege_escalation,
-- prevent_mechanic_rating_self_update) — same pattern, not a lesser fix.
--
-- Rule: once a job is sitting at one of the three real fleet-approval
-- gates, only a fleet_manager/support_agent/admin can move it forward —
-- everyone else can only cancel it (a driver backing out of their own
-- request while a decision is pending stays allowed, matching §14's
-- "nothing owed yet" billing row for these statuses).

create function public.prevent_fleet_gate_bypass()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  -- Trusted, non-user contexts (service-role calls, a future Edge
  -- Function) skip this check — same convention as the two existing
  -- self-write guards.
  if auth.uid() is null then
    return new;
  end if;
  if public.current_role() in ('fleet_manager', 'support_agent', 'admin') then
    return new;
  end if;
  if old.status in ('range_pending_fleet_approval', 'fleet_approval_pending', 'tow_pending_fleet_approval')
     and new.status is distinct from old.status
     and new.status <> 'cancelled' then
    raise exception 'This job is awaiting a fleet manager decision — only they can move it forward.';
  end if;
  return new;
end;
$$;

create trigger before_jobs_fleet_gate_guard
  before update on public.jobs
  for each row execute function public.prevent_fleet_gate_bypass();
