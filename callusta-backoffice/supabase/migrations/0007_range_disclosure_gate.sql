-- ADR-10 range-disclosure gate (docs/callusta-pricing-cancellation-dispute-policy.md
-- §2/§3/§10) — a mechanic must disclose a price range + reasoning at the
-- moment they claim a job; the driver must accept that range before the
-- mechanic is considered "en route." Two new job_status values, inserted
-- ahead of mechanic_en_route, plus the range fields and a `cancelled_by`
-- attribution column. No real charging exists yet (Stripe is deferred to
-- the end of the build, §20) — this is the data model catching up to the
-- policy, not money moving; `cancel_reason_code`'s fuller vocabulary and
-- the actual billing-amount calculation stay open for when that lands.

alter type public.job_status add value if not exists 'range_proposed' before 'mechanic_en_route';
alter type public.job_status add value if not exists 'range_accepted' before 'mechanic_en_route';

alter table public.jobs
  add column price_range_min numeric(10, 2),
  add column price_range_max numeric(10, 2),
  add column range_comment text,
  add column range_accepted_at timestamptz;

create type public.job_cancelled_by as enum ('driver', 'mechanic', 'system');

alter table public.jobs
  add column cancelled_by public.job_cancelled_by;
