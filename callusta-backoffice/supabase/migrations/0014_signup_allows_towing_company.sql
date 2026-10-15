-- 0003_auth_hardening.sql's handle_new_user() only allowlisted
-- 'driver'/'mechanic' from signup metadata — found while wiring
-- AuthScreen's new towing_company signup path (docs/callusta-complete-job-
-- workflow.md §1/§7): a towing company signing up would have silently
-- landed as role='driver' instead (the function's own fallback), not an
-- error, so this would have gone unnoticed until someone actually tried
-- to use a towing-company account. Caught before that happened, not after.
--
-- Same security posture as before: fleet_manager/support_agent/admin
-- remain impossible to self-grant via this metadata — only the three
-- self-service roles are allowlisted now.

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  requested_role public.app_role;
begin
  if new.raw_user_meta_data ->> 'role' in ('driver', 'mechanic', 'towing_company') then
    requested_role := (new.raw_user_meta_data ->> 'role')::public.app_role;
  else
    requested_role := 'driver';
  end if;

  insert into public.profiles (id, email, role, full_name)
  values (new.id, new.email, requested_role, new.raw_user_meta_data ->> 'full_name');
  return new;
end;
$$;
