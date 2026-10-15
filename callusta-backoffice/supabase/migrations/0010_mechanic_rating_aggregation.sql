-- Mechanic rating aggregation — docs/callusta-technical-blueprint.md §20 item
-- 7. `mechanic_profiles.rating_avg`/`rating_count` have existed since
-- 0002, self-write-blocked since 0003 ("computed from reviews, not
-- directly editable") — but nothing has ever actually computed them.
-- Reviews are real now (SupabaseJobsRepository.submitReview, Sep 5), so
-- this closes a real, now-live gap rather than a theoretical one.
--
-- A plain trigger, not an Edge Function — this is pure aggregation with
-- no privileged external call involved, so a trigger is simpler and has
-- one less moving part to deploy/monitor (SAD's solo-maintainer
-- principle: prefer the boring option with fewer things to operate).

-- 0003's self-write guard blocks ANY change to these columns unless the
-- actor is support/admin — which would also block this trigger's own
-- legitimate update, since auth.uid()/current_role() reflect the
-- original client's JWT throughout the transaction regardless of which
-- function is executing. Fix: allow a nested trigger-driven update
-- (pg_trigger_depth() > 1 — i.e. not a direct client UPDATE) through,
-- while still blocking a mechanic's own direct self-write exactly as before.
create or replace function public.prevent_mechanic_rating_self_update()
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
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  if new.rating_avg is distinct from old.rating_avg or new.rating_count is distinct from old.rating_count then
    raise exception 'rating_avg/rating_count are computed from reviews, not directly editable.';
  end if;
  return new;
end;
$$;

create function public.recompute_mechanic_rating()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  target_mechanic_id uuid;
begin
  select mechanic_id into target_mechanic_id from public.jobs where id = new.job_id;
  if target_mechanic_id is not null then
    update public.mechanic_profiles
    set
      rating_avg = (
        select round(avg(r.rating), 2) from public.reviews r
        join public.jobs j on j.id = r.job_id
        where j.mechanic_id = target_mechanic_id
      ),
      rating_count = (
        select count(*) from public.reviews r
        join public.jobs j on j.id = r.job_id
        where j.mechanic_id = target_mechanic_id
      )
    where id = target_mechanic_id;
  end if;
  return new;
end;
$$;

create trigger after_review_insert_recompute_rating
  after insert on public.reviews
  for each row execute function public.recompute_mechanic_rating();
