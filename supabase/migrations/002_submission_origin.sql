-- 002: tool_submissions can come from the admin paste-a-link flow, the monthly discovery
-- search, or the quarterly refresh job. Track where each came from and why.
alter table tool_submissions
  add column if not exists origin text not null default 'admin_url'
    check (origin in ('admin_url', 'discovery', 'refresh')),
  add column if not exists candidate_name text,
  add column if not exists candidate_domain text,       -- e.g. 'heyrosie.com', used to skip duplicates
  add column if not exists tool_id text,                -- refresh: which existing tool this updates
  add column if not exists query text,                  -- discovery: the search that found it
  add column if not exists citations jsonb not null default '[]'::jsonb,  -- discovery: [{url, title}]
  add column if not exists admin_note text;             -- why it's here + what the checks removed

create index if not exists tool_submissions_domain_idx on tool_submissions (candidate_domain);
create index if not exists tool_submissions_status_idx on tool_submissions (status);
