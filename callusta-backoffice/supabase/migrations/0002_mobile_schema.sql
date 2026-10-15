-- Call Usta mobile-app schema — "Step 0" referenced in this repo's README and
-- SAD.md §7 (Core Data Model). Adds the entities callusta-app's screens are
-- built against (via JobsRepository, ADR-4) but that only exist as local
-- fixtures today: jobs, quotes, payments, reviews, chat, mechanic profiles,
-- vehicles. Same project as 0001_init_backoffice.sql (ADR-9: one shared
-- Supabase project for both clients).
--
-- Enum/field naming matches what's already live in callusta-app's code, not
-- invented fresh:
--   - issue categories: src/data/issues.ts IssueCategoryId
--   - employment type: src/data/fixtures.ts EmploymentType ('owner-operator'/'company-driver')
--   - payment methods: SAD ADR-6/ADR-7 canonical ids ('card' | 'comcheck_efs' |
--     'fleet_direct_bill') — note callusta-app's fixtures.ts currently uses the
--     shorter 'card'/'comcheck'/'fleet'; that's a real mismatch to resolve
--     when SupabaseJobsRepository is written (map short ids -> canonical),
--     not fixed here since this is schema, not app code.
--
-- RLS follows the pattern already established in 0001: security-definer
-- current_role()/current_fleet_id() helpers, owner-reads-own, support/admin
-- full access. A few policies are deliberately simple V1 cuts, flagged
-- inline with what a pre-launch hardening pass should tighten.

-- ============================================================
-- profiles: add the fields signup already collects but the schema didn't
-- have a home for yet (0001 only modeled fleet_id).
-- ============================================================

create type public.employment_type as enum ('owner-operator', 'company-driver');

alter table public.profiles
  add column employment_type public.employment_type,
  add column phone text;

-- ============================================================
-- Mechanic profiles — one row per mechanic (SAD §7 MechanicProfile).
-- ============================================================

create table public.mechanic_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  services text[] not null default '{}', -- issue_category ids offered
  service_radius_mi integer not null default 25,
  mobile_capable boolean not null default true,
  certifications text[] not null default '{}',
  years_experience integer,
  availability boolean not null default false, -- "on duty" toggle
  rating_avg numeric(3, 2),
  rating_count integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.mechanic_profiles enable row level security;

create policy "mechanic_profiles: owner manages own"
  on public.mechanic_profiles for all
  using (id = auth.uid())
  with check (id = auth.uid());

-- (A driver-reads-matched-mechanic policy belongs here logically, but it
-- references public.jobs, which doesn't exist until further down this
-- file — see "mechanic_profiles: matched driver reads" right after the
-- jobs table is created.)

create policy "mechanic_profiles: support/admin full access"
  on public.mechanic_profiles for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

-- ============================================================
-- Vehicles — driver's truck (SAD §7, not analyzed in V1 beyond storage).
-- ============================================================

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  make text,
  model text,
  year integer,
  plate text,
  created_at timestamptz not null default now()
);

alter table public.vehicles enable row level security;

create policy "vehicles: owner manages own"
  on public.vehicles for all
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid());

create policy "vehicles: support/admin full access"
  on public.vehicles for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

-- ============================================================
-- Jobs — the center of the data model (SAD §7 Job).
-- ============================================================

create type public.issue_category as enum
  ('electrical', 'engine', 'brakes', 'tire', 'diesel', 'transmission', 'trailer', 'reefer');

create type public.repair_location as enum ('mobile', 'shop');

-- Deliberately not exhaustive of every UI micro-state (e.g. "negotiating"
-- lives on the quote, not the job) — this tracks job-level lifecycle per
-- the workflow blueprint (docs/callusta-workflow-blueprint.md §3-4), which is
-- what dispatch/fleet/support need to query on.
create type public.job_status as enum (
  'requested',
  'no_mechanic_available',
  'mechanic_en_route',
  'on_site_assessment',
  'quoted',
  'fleet_approval_pending',
  'accepted',
  'repairing',
  'completed',
  'cancelled'
);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references public.profiles(id) on delete cascade,
  mechanic_id uuid references public.profiles(id) on delete set null,
  status public.job_status not null default 'requested',
  category public.issue_category,
  subcategory text, -- issues.ts subissue id, e.g. 'wontStart'
  description text,
  photos text[] not null default '{}', -- Supabase Storage object paths
  videos text[] not null default '{}',
  blocking_traffic boolean not null default false,
  lat numeric(9, 6),
  lng numeric(9, 6),
  repair_location public.repair_location,
  tow_partner text,
  tow_fee numeric(10, 2),
  -- Snapshotted at request time from the driver's profile — a later fleet_id
  -- change on profiles shouldn't retroactively change who's billed for an
  -- already-created job.
  fleet_id uuid references public.fleets(id) on delete set null,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index jobs_driver_id_idx on public.jobs(driver_id);
create index jobs_mechanic_id_idx on public.jobs(mechanic_id);
create index jobs_status_idx on public.jobs(status);
create index jobs_fleet_id_idx on public.jobs(fleet_id);

alter table public.jobs enable row level security;

-- Driver: full access to their own jobs. NOTE (pre-launch hardening item,
-- not solved here): this lets a driver update any column on their own row,
-- including status/mechanic_id — fine for a solo-dev V1 where the app is
-- the only client, but before a real launch this should move status
-- transitions and mechanic assignment into a service-role Edge Function
-- (or Postgres check constraints on legal transitions) so a compromised or
-- modified client can't self-assign a mechanic or skip straight to
-- 'completed'. Flagged, not fixed, same honesty standard as fleet_invoices
-- below and 0001's own comments.
create policy "jobs: driver manages own"
  on public.jobs for all
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid());

-- Mechanic: sees the open broadcast pool (unassigned, still requested) so
-- the accept flow works, plus any job already assigned to them. Not
-- radius/category filtered at the RLS layer (SAD ADR-5's "simple
-- nearest-available" matching is app/Edge-Function logic, not a DB
-- constraint) — a mechanic can see every open request platform-wide, not
-- just nearby ones. Fine for a single-metro pilot; revisit if that ever
-- becomes a real information-leak concern at multi-metro scale.
--
-- current_role() = 'mechanic' is load-bearing, not decorative: without it
-- ANY authenticated user (a driver included) matches status='requested'
-- and mechanic_id is null on someone else's job — caught by direct RLS
-- testing against the live db (0004_fix_open_pool_role_check.sql), fixed
-- here so this file is correct on its own, not just patched after.
create policy "jobs: mechanic reads open pool"
  on public.jobs for select
  using (status = 'requested' and mechanic_id is null and public.current_role() = 'mechanic');

create policy "jobs: mechanic reads/updates assigned"
  on public.jobs for select
  using (mechanic_id = auth.uid());

create policy "jobs: mechanic updates assigned"
  on public.jobs for update
  using (mechanic_id = auth.uid())
  with check (mechanic_id = auth.uid());

-- Mechanic claiming an open job: this is an UPDATE where mechanic_id goes
-- from null -> self, so it can't be covered by the "assigned" policies
-- above (which require mechanic_id = auth.uid() on the *existing* row).
-- Same current_role() = 'mechanic' fix as the select policy above — the
-- WITH CHECK's mechanic_id = auth.uid() alone doesn't verify auth.uid()
-- actually belongs to a mechanic, so without this a driver could
-- self-assign as "mechanic" on their own or someone else's open job.
create policy "jobs: mechanic claims open job"
  on public.jobs for update
  using (status = 'requested' and mechanic_id is null and public.current_role() = 'mechanic')
  with check (mechanic_id = auth.uid() and public.current_role() = 'mechanic');

create policy "jobs: fleet_manager reads own fleet's jobs"
  on public.jobs for select
  using (fleet_id = public.current_fleet_id());

create policy "jobs: support/admin full access"
  on public.jobs for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

-- Now that jobs exists, give fleet_invoices.job_id (0001) a real FK.
alter table public.fleet_invoices
  add constraint fleet_invoices_job_id_fkey foreign key (job_id) references public.jobs(id) on delete set null;

-- Deferred from mechanic_profiles above: needs public.jobs to exist first.
create policy "mechanic_profiles: matched driver reads"
  on public.mechanic_profiles for select
  using (
    exists (
      select 1 from public.jobs
      where jobs.mechanic_id = mechanic_profiles.id
        and jobs.driver_id = auth.uid()
    )
  );

-- ============================================================
-- Quotes — job, price, mechanic notes, accept/decline/negotiate (SAD §7).
-- ============================================================

create type public.quote_status as enum ('pending', 'accepted', 'declined', 'negotiating');

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  mechanic_id uuid not null references public.profiles(id),
  line_items jsonb not null default '[]', -- [{key, amount}, ...] — matches LineItem shape in callusta-app's fixtures.ts
  total numeric(10, 2) not null,
  status public.quote_status not null default 'pending',
  counter_offer numeric(10, 2), -- driver's last counter, workflow blueprint §4 renegotiate loop
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index quotes_job_id_idx on public.quotes(job_id);

alter table public.quotes enable row level security;

create policy "quotes: job participants read"
  on public.quotes for select
  using (
    exists (
      select 1 from public.jobs j
      where j.id = quotes.job_id and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  );

create policy "quotes: assigned mechanic writes"
  on public.quotes for insert
  with check (
    exists (select 1 from public.jobs j where j.id = job_id and j.mechanic_id = auth.uid())
  );

create policy "quotes: job participants update"
  on public.quotes for update
  using (
    exists (
      select 1 from public.jobs j
      where j.id = quotes.job_id and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.jobs j
      where j.id = quotes.job_id and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  );

create policy "quotes: support/admin full access"
  on public.quotes for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

-- ============================================================
-- Payments — SAD §7 Payment, ADR-6 (ComCheck/EFS) + ADR-7 (fleet net-terms).
-- ============================================================

create type public.payment_method as enum ('card', 'comcheck_efs', 'fleet_direct_bill');
create type public.payment_status as enum ('pending', 'verified', 'paid', 'failed');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.jobs(id) on delete cascade,
  method public.payment_method not null,
  status public.payment_status not null default 'pending',
  amount numeric(10, 2) not null,
  stripe_payment_intent_id text,
  stripe_transfer_id text, -- mechanic payout reference (Stripe Connect)
  comcheck_code text,
  fleet_invoice_id uuid references public.fleet_invoices(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payments enable row level security;

create policy "payments: job participants read"
  on public.payments for select
  using (
    exists (
      select 1 from public.jobs j
      where j.id = payments.job_id and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  );

-- Writes are support/admin (i.e. service-role) only, same reasoning as
-- fleet_invoices in 0001: real charge/payout creation has to run
-- server-side against Stripe's secret key (a Supabase Edge Function using
-- the service role, which bypasses RLS anyway) — never a client-writable
-- table, so there's deliberately no driver/mechanic insert policy here.
create policy "payments: support/admin full access"
  on public.payments for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

-- ============================================================
-- Reviews — SAD §7 Review.
-- ============================================================

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

create index reviews_job_id_idx on public.reviews(job_id);

alter table public.reviews enable row level security;

create policy "reviews: job participants read"
  on public.reviews for select
  using (
    exists (
      select 1 from public.jobs j
      where j.id = reviews.job_id and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  );

-- Author must be a real participant on the job they're reviewing, and can
-- only write as themselves. No update/delete policy — reviews are
-- immutable once posted (support/admin can still moderate via the policy
-- below).
create policy "reviews: participant inserts own"
  on public.reviews for insert
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.jobs j
      where j.id = job_id and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  );

create policy "reviews: support/admin full access"
  on public.reviews for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));

-- A public "read a mechanic's rating" view (for a future browse/search
-- feature) is intentionally not built here — out of scope until that
-- feature is.

-- ============================================================
-- Chat messages — SAD §7 ChatMessage.
-- ============================================================

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  sender_id uuid not null references public.profiles(id),
  text text not null,
  created_at timestamptz not null default now()
);

create index chat_messages_job_id_created_idx on public.chat_messages(job_id, created_at);

alter table public.chat_messages enable row level security;

create policy "chat_messages: job participants read"
  on public.chat_messages for select
  using (
    exists (
      select 1 from public.jobs j
      where j.id = chat_messages.job_id and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  );

create policy "chat_messages: participant sends as self"
  on public.chat_messages for insert
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.jobs j
      where j.id = job_id and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  );

create policy "chat_messages: support/admin full access"
  on public.chat_messages for all
  using (public.current_role() in ('support_agent', 'admin'))
  with check (public.current_role() in ('support_agent', 'admin'));
