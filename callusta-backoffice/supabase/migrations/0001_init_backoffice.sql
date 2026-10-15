-- Call Usta back-office skeleton schema.
-- Matches Chassis doc §04 (roles) + §05 (data model additions). Scope is
-- deliberately narrow: profiles/RBAC + the new Fleet/Support entities that
-- didn't exist before this pass. The full mobile-app schema (jobs, quotes,
-- payments, reviews, chat — SAD §7) is Step 0's migration, written when
-- that work starts, not here.
--
-- Run this against a real Supabase project once one exists (Supabase
-- dashboard → SQL Editor, or `supabase db push` if you set up the CLI).

create extension if not exists "pgcrypto";

-- ============================================================
-- Roles
-- ============================================================

create type public.app_role as enum ('driver', 'mechanic', 'fleet_manager', 'support_agent', 'admin');

-- ============================================================
-- Profiles (one row per auth.users row)
-- ============================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'driver',
  full_name text,
  email text,
  fleet_id uuid, -- FK added below, once public.fleets exists
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Auto-create a profile row on signup. Role always starts 'driver' — no
-- one grants themselves fleet_manager/support_agent by signing up; an
-- admin (or a manual SQL statement, for now) has to raise it explicitly.
create function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- security definer helpers so RLS policies elsewhere can check "what's my
-- role / my fleet" without re-triggering RLS on profiles itself (the
-- classic self-referencing-policy recursion trap).
create function public.current_role()
returns public.app_role
language sql security definer stable
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create function public.current_fleet_id()
returns uuid
language sql security definer stable
set search_path = public
as $$
  select fleet_id from public.profiles where id = auth.uid();
$$;

create policy "profiles: read own row"
  on public.profiles for select
  using (id = auth.uid());

create policy "profiles: support/admin read all"
  on public.profiles for select
  using (public.current_role() in ('support_agent', 'admin'));

create policy "profiles: fleet_manager reads their fleet's drivers"
  on public.profiles for select
  using (public.current_role() = 'fleet_manager' and fleet_id = public.current_fleet_id());

-- ============================================================
-- Fleets — real entity, replacing today's bare driverAccount.fleetName
-- string in the mobile app's fixtures.
-- ============================================================

create table public.fleets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mc_dot_number text,
  billing_contact_name text,
  billing_contact_email text,
  approval_threshold numeric(10, 2) not null default 150.00, -- SAD ADR-7's $150 default
  net_terms_days integer not null default 30,
  created_at timestamptz not null default now()
);

alter table public.fleets enable row level security;

alter table public.profiles
  add constraint profiles_fleet_id_fkey foreign key (fleet_id) references public.fleets(id) on delete set null;

create policy "fleets: fleet_manager reads own fleet"
  on public.fleets for select
  using (id = public.current_fleet_id());

create policy "fleets: support/admin read all"
  on public.fleets for select
  using (public.current_role() in ('support_agent', 'admin'));

-- ============================================================
-- Fleet ↔ driver membership — the real link that never existed before
-- (a company driver could only self-declare a fleet name, nothing tied
-- them to an actual fleet record).
-- ============================================================

create table public.fleet_drivers (
  fleet_id uuid not null references public.fleets(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  role_in_fleet text not null default 'driver',
  joined_at timestamptz not null default now(),
  primary key (fleet_id, driver_id)
);

alter table public.fleet_drivers enable row level security;

create policy "fleet_drivers: fleet_manager reads own fleet"
  on public.fleet_drivers for select
  using (fleet_id = public.current_fleet_id());

create policy "fleet_drivers: support/admin read all"
  on public.fleet_drivers for select
  using (public.current_role() in ('support_agent', 'admin'));

-- ============================================================
-- Fleet invoices — the real other end of ADR-7's fleet_direct_bill rail.
-- Fleet managers can see their own; only support/admin can write (invoice
-- creation is expected to run through a service-role Edge Function once
-- Step 0's jobs table exists — job_id has no FK yet for that reason).
-- ============================================================

create type public.invoice_status as enum ('open', 'paid', 'disputed');

create table public.fleet_invoices (
  id uuid primary key default gen_random_uuid(),
  fleet_id uuid not null references public.fleets(id) on delete cascade,
  job_id uuid, -- FK added once public.jobs exists (Step 0)
  amount numeric(10, 2) not null,
  status public.invoice_status not null default 'open',
  issued_at timestamptz not null default now(),
  due_at timestamptz
);

alter table public.fleet_invoices enable row level security;

create policy "fleet_invoices: fleet_manager reads own fleet's invoices"
  on public.fleet_invoices for select
  using (fleet_id = public.current_fleet_id());

create policy "fleet_invoices: support/admin full access"
  on public.fleet_invoices for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

-- ============================================================
-- Support tickets — didn't exist before this pass.
-- ============================================================

create type public.ticket_subject as enum ('job', 'user');
create type public.ticket_status as enum ('open', 'in_progress', 'resolved', 'closed');
create type public.ticket_priority as enum ('low', 'normal', 'high', 'urgent');

create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  subject_type public.ticket_subject not null,
  subject_id uuid not null, -- polymorphic (a job id or a profiles.id) — no single FK fits
  status public.ticket_status not null default 'open',
  priority public.ticket_priority not null default 'normal',
  assigned_agent_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.support_tickets enable row level security;

create policy "support_tickets: support/admin full access"
  on public.support_tickets for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

-- ============================================================
-- Verification reviews — closes a real gap: today a signup document is
-- uploaded and shown back to the uploader, and nothing ever reviews it.
-- ============================================================

create type public.verification_status as enum ('pending', 'approved', 'rejected');

create table public.verification_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_type text not null, -- e.g. 'drivers_license', 'ase_certification'
  status public.verification_status not null default 'pending',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.verification_reviews enable row level security;

create policy "verification_reviews: owner reads own"
  on public.verification_reviews for select
  using (user_id = auth.uid());

create policy "verification_reviews: support/admin full access"
  on public.verification_reviews for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));
