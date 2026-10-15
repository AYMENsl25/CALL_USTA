-- Self-serve fleet-manager onboarding, per the Sep 18 design discussion:
-- a fleet manager signs up directly (company info + payment method), a
-- fleet row is created in 'pending' status, and support/admin approve it
-- manually via Supabase Studio for now (no admin UI exists yet — that
-- portal was pulled out of callusta-backoffice to become its own app later,
-- see docs/... and archive/callusta-backoffice-support-portal/). While
-- pending, the fleet can't request jobs (usage gate) but the fleet manager
-- can already generate driver join-links so onboarding runs in parallel
-- with review, not serially.
--
-- 0001 deliberately gave `fleets` no insert policy ("admin/ops-provisioned,
-- on purpose"). That stays true here — nothing gets a raw insert policy on
-- fleets. The only door in is the security-definer function below, which
-- also has to promote the caller's own profiles.role to 'fleet_manager' and
-- set fleet_id, both of which 0003's prevent_profiles_self_privilege_
-- escalation trigger blocks for a normal self-update. Rather than weaken
-- that guard, this adds a narrow, function-scoped bypass: the trusted
-- function sets a transaction-local GUC right before making the change,
-- and the trigger only relaxes for that one transaction. A client can't
-- set this GUC directly (no raw-SQL RPC is exposed), so the guard still
-- holds for every other write path.

-- ============================================================
-- 1. Fleet status + payment method + review trail
-- ============================================================

create type public.fleet_status as enum ('pending', 'approved', 'blocked');

-- Deliberately minimal reference table, not a full config CRUD — the real
-- supported-methods list is still an open question with the client (see
-- project memory, Sep 16 triage). Seed rows below are placeholders so the
-- signup form and this migration aren't blocked on that decision; edit
-- directly in Studio once the real list is confirmed, same as everything
-- else that's manual-only right now.
create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.payment_methods enable row level security;

create policy "payment_methods: anyone reads active methods"
  on public.payment_methods for select
  using (is_active);

create policy "payment_methods: support/admin full access"
  on public.payment_methods for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

insert into public.payment_methods (name) values
  ('ComCheck / EFS'),
  ('Fleet fuel & maintenance card'),
  ('ACH / bank transfer'),
  ('Credit or debit card (Stripe)');

alter table public.fleets
  add column status public.fleet_status not null default 'pending',
  add column rejection_count integer not null default 0,
  add column payment_method_id uuid references public.payment_methods(id),
  add column reviewed_by uuid references public.profiles(id) on delete set null,
  add column reviewed_at timestamptz;

-- ============================================================
-- 2. Self-serve fleet creation: sign up as a normal driver first (via the
-- existing auth flow — role defaults 'driver', 'fleet_manager' stays
-- impossible to self-grant via signup metadata, unchanged), then call this
-- to create the company + promote yourself, atomically.
-- ============================================================

create function public.create_fleet_self_serve(
  p_fleet_name text,
  p_mc_dot_number text,
  p_billing_contact_name text,
  p_billing_contact_email text,
  p_payment_method_id uuid
)
returns public.fleets
language plpgsql security definer
set search_path = public
as $$
declare
  new_fleet public.fleets;
begin
  if auth.uid() is null then
    raise exception 'Must be signed in to create a fleet.';
  end if;

  if (select role from public.profiles where id = auth.uid()) <> 'driver' then
    raise exception 'This account is already a fleet manager, or another role — cannot create a second fleet.';
  end if;

  if (select fleet_id from public.profiles where id = auth.uid()) is not null then
    raise exception 'This account is already linked to a fleet.';
  end if;

  insert into public.fleets (
    name, mc_dot_number, billing_contact_name, billing_contact_email, payment_method_id, status
  ) values (
    p_fleet_name, p_mc_dot_number, p_billing_contact_name, p_billing_contact_email, p_payment_method_id, 'pending'
  ) returning * into new_fleet;

  perform set_config('callusta.internal_trusted_call', 'true', true);

  update public.profiles
  set role = 'fleet_manager', fleet_id = new_fleet.id
  where id = auth.uid();

  return new_fleet;
end;
$$;

-- Narrow, transaction-scoped bypass for the guard added in 0003. Everything
-- else about that guard (blocking a normal client-side self-update of role/
-- fleet_id) is unchanged.
create or replace function public.prevent_profiles_self_privilege_escalation()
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
  if current_setting('callusta.internal_trusted_call', true) = 'true' then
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

-- ============================================================
-- 3. Driver join-links: a fleet manager generates a token, a driver
-- redeems it after their own normal driver signup (same signup screen,
-- same truck-info step as an independent driver — only fleet_id linking is
-- different). Usable while the fleet is still 'pending', so onboarding
-- doesn't wait on review.
-- ============================================================

create table public.fleet_invites (
  id uuid primary key default gen_random_uuid(),
  fleet_id uuid not null references public.fleets(id) on delete cascade,
  token uuid not null default gen_random_uuid() unique,
  created_by uuid not null references public.profiles(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '14 days'),
  used_by uuid references public.profiles(id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.fleet_invites enable row level security;

create policy "fleet_invites: fleet_manager reads own fleet's invites"
  on public.fleet_invites for select
  using (fleet_id = public.current_fleet_id());

create policy "fleet_invites: support/admin read all"
  on public.fleet_invites for select
  using (public.current_role() in ('support_agent', 'admin'));

create function public.create_fleet_invite()
returns public.fleet_invites
language plpgsql security definer
set search_path = public
as $$
declare
  new_invite public.fleet_invites;
begin
  if public.current_role() <> 'fleet_manager' then
    raise exception 'Only a fleet manager can generate a driver join-link.';
  end if;

  insert into public.fleet_invites (fleet_id, created_by)
  values (public.current_fleet_id(), auth.uid())
  returning * into new_invite;

  return new_invite;
end;
$$;

create function public.redeem_fleet_invite(p_token uuid)
returns public.profiles
language plpgsql security definer
set search_path = public
as $$
declare
  invite public.fleet_invites;
  updated_profile public.profiles;
begin
  if auth.uid() is null then
    raise exception 'Must be signed in to join a fleet.';
  end if;

  select * into invite from public.fleet_invites where token = p_token;
  if invite is null then
    raise exception 'Invalid join link.';
  end if;
  if invite.used_by is not null then
    raise exception 'This join link has already been used.';
  end if;
  if invite.expires_at < now() then
    raise exception 'This join link has expired — ask your fleet manager for a new one.';
  end if;
  if (select fleet_id from public.profiles where id = auth.uid()) is not null then
    raise exception 'This account is already linked to a fleet.';
  end if;

  perform set_config('callusta.internal_trusted_call', 'true', true);

  update public.profiles
  set fleet_id = invite.fleet_id
  where id = auth.uid()
  returning * into updated_profile;

  update public.fleet_invites
  set used_by = auth.uid(), used_at = now()
  where id = invite.id;

  return updated_profile;
end;
$$;

-- ============================================================
-- 4. Usage gate: a fleet-linked driver can't request a job while their
-- fleet is 'pending'/'blocked' — mirrors 0015's prevent_fleet_gate_bypass
-- trigger-guard pattern. Setup (joining, adding a vehicle) stays open the
-- whole time; only new job requests are gated.
-- ============================================================

create function public.prevent_unapproved_fleet_job_request()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  driver_fleet_id uuid;
  v_fleet_status public.fleet_status;
begin
  if auth.uid() is null then
    return new;
  end if;

  select fleet_id into driver_fleet_id from public.profiles where id = new.driver_id;
  if driver_fleet_id is null then
    return new;
  end if;

  select status into v_fleet_status from public.fleets where id = driver_fleet_id;
  if v_fleet_status <> 'approved' then
    raise exception 'Your fleet''s account is still being reviewed — you can''t request a job until it''s approved.';
  end if;

  return new;
end;
$$;

create trigger before_jobs_fleet_approval_gate
  before insert on public.jobs
  for each row execute function public.prevent_unapproved_fleet_job_request();
