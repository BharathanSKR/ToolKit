-- 003: accounts & roles (admin / vendor / business), business profiles with tool lists and
-- history, vendor ownership, a generic review-request queue, and tool-to-tool connections.
-- Run once in Supabase SQL Editor.

-- ---------- roles ----------
create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'business' check (role in ('admin', 'vendor', 'business')),
  display_name text,
  created_at timestamptz not null default now()
);

-- ---------- businesses ----------
create table if not exists businesses (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid unique references auth.users(id) on delete set null,
  name text,
  business_type text,
  team_size text,
  budget text,
  software text[] not null default '{}',
  problems text[] not null default '{}',
  problem_text text,                 -- the owner's own words from "What's eating your time?"
  zip text,
  contact_name text,
  contact_email text,
  contact_phone text,
  source text not null default 'self' check (source in ('self', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- current state of each tool for a business
create table if not exists business_tools (
  business_id uuid not null references businesses(id) on delete cascade,
  tool_id text not null references tools(id) on delete cascade,
  list text not null check (list in ('shortlist', 'using', 'stopped')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (business_id, tool_id)
);

-- full history (never updated, only appended); tool_id has no FK so history survives tool removal
create table if not exists business_tool_events (
  id bigint generated always as identity primary key,
  business_id uuid not null references businesses(id) on delete cascade,
  tool_id text not null,
  event text not null check (event in (
    'shortlisted', 'unshortlisted', 'started_using', 'stopped_using',
    'clicked_try', 'requested_help', 'viewed'
  )),
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists business_tool_events_business_idx on business_tool_events (business_id, created_at desc);

-- ---------- vendors: ownership + status ----------
alter table vendors
  add column if not exists owner_user_id uuid references auth.users(id) on delete set null,
  add column if not exists claimed_at timestamptz,
  add column if not exists status text not null default 'published' check (status in ('published', 'pending')),
  add column if not exists source text not null default 'csv' check (source in ('csv', 'admin', 'vendor', 'discovery')),
  add column if not exists contact_email text,
  add column if not exists updated_at timestamptz not null default now();

-- ---------- tools: more sources ----------
alter table tools drop constraint if exists tools_source_check;
alter table tools add constraint tools_source_check check (source in ('csv', 'admin', 'vendor', 'discovery'));

-- ---------- review requests (was tool_submissions) ----------
-- One queue for everything an admin approves. Add new request types to the check below.
alter table if exists tool_submissions rename to review_requests;
alter table review_requests rename column extracted_json to payload;
alter table review_requests rename column tool_id to target_tool_id;
alter table review_requests
  add column if not exists type text not null default 'add_tool'
    check (type in ('add_tool', 'update_tool', 'claim_vendor', 'add_vendor', 'update_vendor')),
  add column if not exists target_vendor_id uuid references vendors(id) on delete set null,
  add column if not exists submitted_by uuid references auth.users(id) on delete set null,
  add column if not exists reviewed_by uuid references auth.users(id) on delete set null,
  add column if not exists review_note text,
  add column if not exists diff jsonb;
alter table review_requests drop constraint if exists tool_submissions_origin_check;
alter table review_requests add constraint review_requests_origin_check
  check (origin in ('admin_url', 'discovery', 'refresh', 'vendor', 'admin'));
create index if not exists review_requests_type_status_idx on review_requests (type, status, submitted_at desc);

-- ---------- which tools work together ----------
create table if not exists tool_connections (
  id uuid primary key default gen_random_uuid(),
  tool_id text not null references tools(id) on delete cascade,
  target_tool_id text references tools(id) on delete cascade,  -- another tool we list
  target_software text,                                         -- or a software id from config/integrations.json
  method text not null check (method in ('native', 'marketplace_addon', 'zapier', 'make', 'api', 'mcp')),
  direction text check (direction in ('one_way', 'two_way')),
  source_url text,
  notes text,
  created_at timestamptz not null default now(),
  check (target_tool_id is not null or target_software is not null)
);
create index if not exists tool_connections_tool_idx on tool_connections (tool_id);

-- ---------- help requests: link to a business ----------
alter table help_requests add column if not exists business_id uuid references businesses(id) on delete set null;

-- ---------- access control ----------
alter table profiles enable row level security;
alter table businesses enable row level security;
alter table business_tools enable row level security;
alter table business_tool_events enable row level security;
alter table tool_connections enable row level security;

grant select on profiles, businesses, business_tools, business_tool_events, review_requests to authenticated;
grant select on tool_connections to anon, authenticated;
grant all on profiles, businesses, business_tools, business_tool_events, tool_connections, review_requests to service_role;
grant usage, select on all sequences in schema public to service_role;

-- signed-in users read their own rows; all writes go through server routes (service role)
drop policy if exists "read own profile" on profiles;
create policy "read own profile" on profiles for select to authenticated using (user_id = auth.uid());

drop policy if exists "read own business" on businesses;
create policy "read own business" on businesses for select to authenticated using (owner_user_id = auth.uid());

drop policy if exists "read own business tools" on business_tools;
create policy "read own business tools" on business_tools for select to authenticated
  using (business_id in (select id from businesses where owner_user_id = auth.uid()));

drop policy if exists "read own business history" on business_tool_events;
create policy "read own business history" on business_tool_events for select to authenticated
  using (business_id in (select id from businesses where owner_user_id = auth.uid()));

drop policy if exists "read own requests" on review_requests;
create policy "read own requests" on review_requests for select to authenticated using (submitted_by = auth.uid());

drop policy if exists "public can read connections" on tool_connections;
create policy "public can read connections" on tool_connections for select to anon, authenticated using (true);

-- vendors: public sees published ones; a vendor also sees its own pending entity
drop policy if exists "public can read vendors" on vendors;
create policy "read published or own vendors" on vendors for select to anon, authenticated
  using (status = 'published' or owner_user_id = auth.uid());
