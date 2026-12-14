-- 007: saved plans: a simple reminder of a search: what the owner looked for, and which tools we
-- suggested, in setup order. No prices or reasons (those go stale); "open these results again"
-- re-runs the search live. Deleting a plan never touches the owner's saved tools.
create table if not exists saved_plans (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  title text not null,
  looked_for jsonb not null default '[]'::jsonb,  -- task labels, incl. the owner's own words
  tools jsonb not null default '[]'::jsonb,       -- [{order, tool_id, tool_name}]: name kept even if the tool is removed later
  profile jsonb not null default '{}'::jsonb,     -- the search answers, to re-run it live
  created_at timestamptz not null default now()
);
create index if not exists saved_plans_business_idx on saved_plans (business_id, created_at desc);

alter table saved_plans enable row level security;
grant select on saved_plans to authenticated;
grant all on saved_plans to service_role;

drop policy if exists "read own plans" on saved_plans;
create policy "read own plans" on saved_plans for select to authenticated
  using (business_id in (select id from businesses where owner_user_id = auth.uid()));
