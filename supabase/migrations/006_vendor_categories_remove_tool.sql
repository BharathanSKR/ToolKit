-- 006: vendors say which kinds of tools they offer (picked at sign-up), and vendors can ask to
-- remove a tool (reviewed like every other vendor change).
alter table vendors add column if not exists categories text[] not null default '{}';

alter table review_requests drop constraint if exists review_requests_type_check;
alter table review_requests add constraint review_requests_type_check
  check (type in ('add_tool', 'update_tool', 'remove_tool', 'claim_vendor', 'add_vendor', 'update_vendor'));
