-- 004: "Who will set this up?" (me / someone on my team / I'd like help). Shapes ease scoring
-- and how prominent "Get help" is. Interviews: 3 of 4 owners wanted someone else to set things up.
alter table businesses
  add column if not exists setup_by text check (setup_by in ('self', 'team', 'help'));
