-- Dispatch and fuel from the weekly Daily Dispatch Advice workbooks.
-- Those are many files, so they sync file by file (only changed files), not as one replace.

create table public.source_files (
  item_id       text primary key,          -- Graph driveItem id
  kind          text not null,             -- 'dispatch'
  path          text not null,
  name          text not null,
  etag          text,
  last_modified timestamptz,
  parsed_at     timestamptz,
  rows          int,
  warnings      jsonb
);

create table public.dispatch_jobs (
  id          text primary key,            -- file item id + sheet + row
  file_id     text not null references public.source_files(item_id) on delete cascade,
  date        date,
  region      text,                        -- section heading, e.g. EX NSW
  customer    text, bookie text, equipment text, job_id text,
  truck       text, driver text, run_type text, destination text,
  trailer_a   text, trailer_b text, carrier text,
  prestart    text, departure text, delivery text, notes text,
  sheet text, sheet_row int
);
create index dispatch_jobs_date_idx on public.dispatch_jobs (date);
create index dispatch_jobs_truck_idx on public.dispatch_jobs (truck, date);
create index dispatch_jobs_file_idx on public.dispatch_jobs (file_id);

create table public.fuel_entries (
  id        text primary key,
  file_id   text not null references public.source_files(item_id) on delete cascade,
  date      date, truck text, driver text, amount numeric, location text,
  litres    numeric, adblue text, paid numeric, balance numeric,
  sheet text, sheet_row int
);
create index fuel_entries_truck_idx on public.fuel_entries (truck, date);
create index fuel_entries_file_idx on public.fuel_entries (file_id);

alter table public.source_files  enable row level security;
alter table public.dispatch_jobs enable row level security;
alter table public.fuel_entries  enable row level security;
create policy members_read on public.source_files  for select to authenticated using ((select public.is_member()));
create policy members_read on public.dispatch_jobs for select to authenticated using ((select public.is_member()));
create policy members_read on public.fuel_entries  for select to authenticated using ((select public.is_member()));
revoke all on public.source_files, public.dispatch_jobs, public.fuel_entries from anon;

-- Replace one file's rows atomically (service role only).
create or replace function public.replace_source_file(p_file jsonb, p_jobs jsonb, p_fuel jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.source_files (item_id, kind, path, name, etag, last_modified, parsed_at, rows, warnings)
  values (p_file->>'item_id', p_file->>'kind', p_file->>'path', p_file->>'name', p_file->>'etag',
          (p_file->>'last_modified')::timestamptz, now(), (p_file->>'rows')::int, p_file->'warnings')
  on conflict (item_id) do update set path = excluded.path, name = excluded.name, etag = excluded.etag,
    last_modified = excluded.last_modified, parsed_at = now(), rows = excluded.rows, warnings = excluded.warnings;
  delete from public.dispatch_jobs where file_id = p_file->>'item_id';
  delete from public.fuel_entries  where file_id = p_file->>'item_id';
  insert into public.dispatch_jobs select * from jsonb_populate_recordset(null::public.dispatch_jobs, coalesce(p_jobs, '[]'));
  insert into public.fuel_entries  select * from jsonb_populate_recordset(null::public.fuel_entries,  coalesce(p_fuel, '[]'));
end;
$$;
revoke all on function public.replace_source_file(jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.replace_source_file(jsonb, jsonb, jsonb) to service_role;
