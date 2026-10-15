-- Job-context photo/video Storage — docs/callusta-technical-blueprint.md §20
-- item 2. Distinct from verification-docs (identity/credential documents,
-- deliberately deferred to the end of the build per the Sep 5 sequencing
-- decision — see that doc's §11/§20): this is what's wrong with the
-- truck, no government-API dependency blocks it.
--
-- Path convention: <job_id>/<photo|video>.<ext>. RLS scopes access to the
-- job's own driver/mechanic (once assigned), same participant pattern
-- already used for quotes/payments/reviews/chat_messages.

insert into storage.buckets (id, name, public)
values ('job-media', 'job-media', false)
on conflict (id) do nothing;

create policy "job-media: driver uploads own job's media"
  on storage.objects for insert
  with check (
    bucket_id = 'job-media'
    and exists (
      select 1 from public.jobs j
      where j.id::text = (storage.foldername(name))[1] and j.driver_id = auth.uid()
    )
  );

create policy "job-media: job participants read"
  on storage.objects for select
  using (
    bucket_id = 'job-media'
    and exists (
      select 1 from public.jobs j
      where j.id::text = (storage.foldername(name))[1]
        and (j.driver_id = auth.uid() or j.mechanic_id = auth.uid())
    )
  );

create policy "job-media: support/admin read all"
  on storage.objects for select
  using (
    bucket_id = 'job-media'
    and public.current_role() in ('support_agent', 'admin')
  );
