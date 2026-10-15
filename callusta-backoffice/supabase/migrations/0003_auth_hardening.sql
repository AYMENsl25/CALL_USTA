-- Auth/security hardening ahead of wiring real auth into callusta-app.
-- Three real gaps this closes, found while building the mobile auth flow:
--
-- 1. 0001's handle_new_user() always defaulted role='driver' and never
--    read anything from signup — fine while nothing wrote to it, but
--    callusta-app's role picker (Welcome screen) needs driver/mechanic
--    self-selection to actually reach the profile row. Fix: read role
--    from auth signUp's metadata, allowlisted to 'driver'/'mechanic' only
--    — fleet_manager/support_agent/admin remain impossible to self-grant
--    via signup, exactly as 0001's own comment intended.
--
-- 2. 0001 never added an UPDATE policy on profiles at all — meaning a
--    logged-in user could not update their own full_name/phone/
--    employment_type, RLS silently denies all writes with no policy
--    present. Fix: add an owner-update policy, guarded by a trigger that
--    blocks a non-admin from changing their own `role` or `fleet_id` —
--    the two columns that would be a real privilege-escalation path if
--    left open (a driver setting their own role to 'admin').
--
-- 3. mechanic_profiles.rating_avg/rating_count are meant to be computed
--    from reviews, not self-reported — the "owner manages own" policy in
--    0002 would otherwise let a mechanic write their own 5.0 rating. Fix:
--    same trigger-guard pattern, applied to those two columns.
--
-- 4. Adds profiles.declared_fleet_name / declared_fleet_mc_dot — what a
--    company-driver signup actually captures per SAD §7 ("a declaration,
--    not a fleet account"): free text the driver typed, not a row in
--    public.fleets (which stays admin/ops-provisioned — 0001 gives it no
--    insert policy at all, on purpose). A support/admin can later link a
--    verified profiles.fleet_id once they've matched the declaration to a
--    real fleets row.

-- ============================================================
-- 1. handle_new_user(): read role from signup metadata, allowlisted.
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  requested_role public.app_role;
begin
  if new.raw_user_meta_data ->> 'role' in ('driver', 'mechanic') then
    requested_role := (new.raw_user_meta_data ->> 'role')::public.app_role;
  else
    requested_role := 'driver';
  end if;

  insert into public.profiles (id, email, role, full_name)
  values (new.id, new.email, requested_role, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;

-- ============================================================
-- 2. profiles: declaration columns, owner-update policy, self-elevation guard.
-- ============================================================

alter table public.profiles
  add column declared_fleet_name text,
  add column declared_fleet_mc_dot text;

create policy "profiles: owner updates own"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create function public.prevent_profiles_self_privilege_escalation()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  -- auth.uid() is null outside a user JWT context (service-role calls,
  -- e.g. a future admin ops tool or Edge Function) — those are trusted
  -- and skip this check. Everything else is a user updating through RLS,
  -- where "owner updates own" (above) already means old.id = auth.uid().
  if auth.uid() is null then
    return new;
  end if;
  if public.current_role() in ('support_agent', 'admin') then
    return new;
  end if;
  if new.role <> old.role then
    raise exception 'Cannot change your own role.';
  end if;
  if new.fleet_id is distinct from old.fleet_id then
    raise exception 'Cannot change your own fleet_id directly — contact support to link a fleet.';
  end if;
  return new;
end;
$$;

create trigger before_profiles_self_update
  before update on public.profiles
  for each row execute function public.prevent_profiles_self_privilege_escalation();

-- ============================================================
-- 3. mechanic_profiles: block self-writing rating fields.
-- ============================================================

create function public.prevent_mechanic_rating_self_update()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if public.current_role() in ('support_agent', 'admin') then
    return new;
  end if;
  if new.rating_avg is distinct from old.rating_avg or new.rating_count is distinct from old.rating_count then
    raise exception 'rating_avg/rating_count are computed from reviews, not directly editable.';
  end if;
  return new;
end;
$$;

create trigger before_mechanic_profiles_self_update
  before update on public.mechanic_profiles
  for each row execute function public.prevent_mechanic_rating_self_update();
