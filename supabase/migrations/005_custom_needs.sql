-- 005: owners can describe their business and problems in their own words when nothing in our
-- lists fits. Those words are kept on the business and logged as "unmet needs" for the admin,
-- which then drive what discovery searches for next.
alter table businesses
  add column if not exists business_description text,
  add column if not exists custom_problems text[] not null default '{}';

create table if not exists unmet_needs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('problem', 'business_type')),
  text text not null,
  business_type text,
  status text not null default 'new' check (status in ('new', 'searched', 'covered', 'dismissed')),
  created_at timestamptz not null default now()
);
create index if not exists unmet_needs_status_idx on unmet_needs (status, created_at desc);

alter table unmet_needs enable row level security;
grant all on unmet_needs to service_role;
-- no public access: inserts go through POST /api/needs, reads through the admin API
