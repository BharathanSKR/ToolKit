-- 001: track where a tool came from, so the CSV importer never touches admin-approved tools.
-- Run once in Supabase SQL Editor on an existing database. (Already included in schema.sql for fresh setups.)
alter table tools
  add column if not exists source text not null default 'csv'
  check (source in ('csv', 'admin'));
