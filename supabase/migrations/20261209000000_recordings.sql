-- Call recordings go to a private bucket, one folder per signed-in (anonymous) device.
insert into storage.buckets (id, name, public, file_size_limit)
values ('recordings', 'recordings', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "recordings: own folder read" on storage.objects;
drop policy if exists "recordings: own folder insert" on storage.objects;
drop policy if exists "recordings: own folder update" on storage.objects;
drop policy if exists "recordings: own folder delete" on storage.objects;

create policy "recordings: own folder read" on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "recordings: own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "recordings: own folder update" on storage.objects for update to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "recordings: own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- One transcript per call. Written only by the transcribe function (service role); devices read their own.
create table if not exists public.transcripts (
  user_id uuid not null references auth.users (id) on delete cascade,
  call_id text not null,
  path text not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'error')),
  language text,
  segments jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, call_id)
);

alter table public.transcripts enable row level security;

drop policy if exists "transcripts: read own" on public.transcripts;
create policy "transcripts: read own" on public.transcripts for select to authenticated
  using (user_id = (select auth.uid()));
