-- AI Tool Finder: database schema (full snapshot, for a FRESH database).
-- Paste into Supabase: SQL Editor -> New query -> Run.
-- WARNING: drops and recreates every table: all data is lost. For an existing database,
-- run only the new files in supabase/migrations/ instead. See SCHEMA.md.
-- The shape of a tool is defined in lib/schema.ts. Filterable fields are real columns;
-- everything else lives in tools.details (jsonb), so new fields need no migration.

drop table if exists outcome_checkins cascade;
drop table if exists help_requests cascade;
drop table if exists tool_submissions cascade;
drop table if exists tools cascade;
drop table if exists vendors cascade;

-- ---------- vendors ----------
create table vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  website_url text,
  hq_country text,                -- null = unknown
  founded_year int,               -- null = unknown
  verification_source_url text,   -- null = none found
  created_at timestamptz not null default now()
);

-- ---------- tools ----------
create table tools (
  id text primary key,            -- slug, e.g. 'jobber'
  vendor_id uuid not null references vendors(id) on delete cascade,
  name text not null,
  status text not null default 'pending' check (status in ('published', 'pending', 'stale')),
  source text not null default 'csv' check (source in ('csv', 'admin')),  -- csv importer only manages 'csv' rows
  tool_kind text not null,
  host_platform text,
  business_types text[] not null default '{}',
  problem_categories text[] not null default '{}',
  integrations text[] not null default '{}',
  data_access text[] not null default '{}',
  price_monthly_min_usd numeric,
  price_monthly_max_usd numeric,
  setup_cost_usd numeric,
  setup_difficulty text,
  last_verified date,
  details jsonb not null default '{}'::jsonb,       -- all other ToolSchema fields
  explanations jsonb not null default '{}'::jsonb,  -- {business_type_id: "why this fits you" sentence}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tools_problem_categories_idx on tools using gin (problem_categories);
create index tools_business_types_idx on tools using gin (business_types);

-- ---------- add-a-tool pipeline ----------
create table tool_submissions (
  id uuid primary key default gen_random_uuid(),
  source_url text,
  extracted_json jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- ---------- "Get help setting this up" ----------
create table help_requests (
  id uuid primary key default gen_random_uuid(),
  tool_ids text[] not null default '{}',
  business_type_id text,
  contact_name text not null,
  contact_method text not null,
  best_time text,
  message text,
  created_at timestamptz not null default now()
);

-- ---------- 30-day check-ins (stub for MVP) ----------
create table outcome_checkins (
  id uuid primary key default gen_random_uuid(),
  tool_id text references tools(id) on delete cascade,
  business_type_id text,
  hours_saved_per_week numeric,
  would_recommend boolean,
  created_at timestamptz not null default now()
);

-- ---------- access control ----------
-- "Automatically expose new tables" is OFF, so grant explicitly.
-- Public (anon) key: read published catalog only. Server (service_role): everything.
alter table vendors enable row level security;
alter table tools enable row level security;
alter table tool_submissions enable row level security;
alter table help_requests enable row level security;
alter table outcome_checkins enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant select on vendors, tools to anon, authenticated;
grant all on vendors, tools, tool_submissions, help_requests, outcome_checkins to service_role;

create policy "public can read vendors" on vendors
  for select to anon, authenticated using (true);

create policy "public can read published tools" on tools
  for select to anon, authenticated using (status in ('published', 'stale'));

-- tool_submissions, help_requests, outcome_checkins: no anon policies => no public access.
-- service_role bypasses RLS for server-side writes.
