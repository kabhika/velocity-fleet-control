-- Velocity Fleet Control: core schema.
-- Source of truth (phase A) is the SharePoint workbook. The sync job replaces
-- the register tables in one transaction through public.replace_fleet_data().
-- Only signed in users listed in public.app_users can read anything.

create extension if not exists pgcrypto;

-- Who may use the app ---------------------------------------------------------
create table public.app_users (
  email      text primary key check (email = lower(email)),
  full_name  text,
  role       text not null default 'viewer' check (role in ('admin','manager','workshop','accounts','viewer')),
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.app_users u
    where u.active and u.email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  );
$$;
revoke all on function public.is_member() from public;
grant execute on function public.is_member() to authenticated;

-- Registers (mirror the workbook tabs) ---------------------------------------
create table public.assets (
  id text primary key,                 -- Asset ID from the sheet
  rego text not null,
  type text not null,
  make text, model text, year text, vin text, unit text, depot text,
  in_service date, odometer numeric, engine_hours numeric,
  interval_km numeric, interval_months numeric,
  tyre_size text, notes text,
  sheet_row int
);

create table public.services (
  id text primary key,                 -- stable hash of date, asset, job type, description
  date date, asset_id text not null, odometer numeric,
  job_type text not null, description text, workshop text,
  labour numeric, parts numeric, other numeric, total numeric,
  ref text, notes text, sheet_row int
);
create index services_asset_idx on public.services (asset_id, date desc);

create table public.tyres (
  id text primary key,
  date date, asset_id text not null, position text, brand text, model_size text,
  serial text, action text, odometer numeric, cost numeric, supplier text,
  reason text, tread_mm numeric, tyre_type text, invoice_ref text, notes text,
  sheet_row int
);
create index tyres_asset_idx on public.tyres (asset_id, date desc);

create table public.defects (
  id text primary key,
  reported date, asset_id text, reported_by text, location text,
  description text not null, severity text, off_road boolean not null default false,
  action text, status text, assigned_to text, target date, closed date,
  cost numeric, ref text, notes text, sheet_row int
);
create index defects_asset_idx on public.defects (asset_id);

create table public.invoices (
  id text primary key,
  invoice_date date, supplier text, number text, asset_id text,
  category text, description text, ex_gst numeric, gst numeric,
  approved_by text, status text, due date, paid date, doc_ref text, notes text,
  sheet_row int
);

-- Every source row exactly as read, for lineage and re-parsing ----------------
create table public.raw_rows (
  id bigint generated always as identity primary key,
  file text not null, sheet text not null, row int not null,
  cells jsonb not null, fill jsonb
);
create index raw_rows_file_idx on public.raw_rows (file, sheet, row);

-- Sync log, also used as the realtime "data changed" signal -------------------
create table public.sync_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  ok boolean,
  source text,
  source_etag text,
  source_modified timestamptz,
  sources jsonb,              -- per file: name, eTag, last modified, rows
  counts jsonb,
  warnings jsonb,
  error text
);

-- App only state: actions someone has marked handled --------------------------
create table public.action_handled (
  action_id  text primary key,
  handled_by text not null,
  note       text,
  handled_at timestamptz not null default now()
);

-- RLS --------------------------------------------------------------------------
alter table public.app_users      enable row level security;
alter table public.assets         enable row level security;
alter table public.services       enable row level security;
alter table public.tyres          enable row level security;
alter table public.defects        enable row level security;
alter table public.invoices       enable row level security;
alter table public.sync_runs      enable row level security;
alter table public.action_handled enable row level security;
alter table public.raw_rows       enable row level security;

create policy members_read on public.assets    for select to authenticated using ((select public.is_member()));
create policy members_read on public.services  for select to authenticated using ((select public.is_member()));
create policy members_read on public.tyres     for select to authenticated using ((select public.is_member()));
create policy members_read on public.defects   for select to authenticated using ((select public.is_member()));
create policy members_read on public.invoices  for select to authenticated using ((select public.is_member()));
create policy members_read on public.raw_rows  for select to authenticated using ((select public.is_member()));
create policy members_read on public.sync_runs for select to authenticated using ((select public.is_member()));
create policy self_read on public.app_users for select to authenticated
  using (email = lower(coalesce((select auth.jwt() ->> 'email'), '')));

create policy members_read on public.action_handled for select to authenticated using ((select public.is_member()));
create policy members_insert on public.action_handled for insert to authenticated
  with check ((select public.is_member()) and handled_by = lower((select auth.jwt() ->> 'email')));
create policy members_delete on public.action_handled for delete to authenticated using ((select public.is_member()));

revoke all on all tables in schema public from anon;

-- Atomic replace used by the sync job (service role only) ---------------------
create or replace function public.replace_fleet_data(payload jsonb, p_source text, p_etag text, p_modified timestamptz, p_warnings jsonb, p_sources jsonb default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare run_id bigint;
begin
  insert into public.sync_runs (source, source_etag, source_modified, warnings, sources) values (p_source, p_etag, p_modified, p_warnings, p_sources)
  returning id into run_id;

  delete from public.services where true;
  delete from public.tyres where true;
  delete from public.defects where true;
  delete from public.invoices where true;
  delete from public.assets where true;
  delete from public.raw_rows where true;

  insert into public.assets    select * from jsonb_populate_recordset(null::public.assets,   payload -> 'assets');
  insert into public.services  select * from jsonb_populate_recordset(null::public.services, payload -> 'services');
  insert into public.tyres     select * from jsonb_populate_recordset(null::public.tyres,    payload -> 'tyres');
  insert into public.defects   select * from jsonb_populate_recordset(null::public.defects,  payload -> 'defects');
  insert into public.invoices  select * from jsonb_populate_recordset(null::public.invoices, payload -> 'invoices');
  insert into public.raw_rows (file, sheet, row, cells, fill)
    select r.file, r.sheet, r.row, r.cells, r.fill
    from jsonb_to_recordset(coalesce(payload -> 'raw', '[]')) as r(file text, sheet text, row int, cells jsonb, fill jsonb);

  update public.sync_runs set finished_at = now(), ok = true,
    counts = jsonb_build_object(
      'assets',   jsonb_array_length(coalesce(payload -> 'assets',   '[]')),
      'services', jsonb_array_length(coalesce(payload -> 'services', '[]')),
      'tyres',    jsonb_array_length(coalesce(payload -> 'tyres',    '[]')),
      'defects',  jsonb_array_length(coalesce(payload -> 'defects',  '[]')),
      'invoices', jsonb_array_length(coalesce(payload -> 'invoices', '[]')),
      'raw',      jsonb_array_length(coalesce(payload -> 'raw',      '[]')))
  where id = run_id;
  return run_id;
end;
$$;
revoke all on function public.replace_fleet_data(jsonb, text, text, timestamptz, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.replace_fleet_data(jsonb, text, text, timestamptz, jsonb, jsonb) to service_role;

-- Realtime: clients listen for new sync runs and handled toggles
alter publication supabase_realtime add table public.sync_runs, public.action_handled;
