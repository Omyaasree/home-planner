-- Cloud storage for the 3D house app's projects.
-- Run this once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Each row is one project (its layouts, room names, settings). Row Level Security makes sure
-- a signed-in person can only ever see and change their own projects.

create table if not exists public.projects (
  user_id  uuid    not null default auth.uid() references auth.users (id) on delete cascade,
  id       text    not null,                  -- the app's project id
  name     text    not null default '',
  updated  bigint  not null default 0,        -- last change, ms since 1970 (newest wins when syncing)
  deleted  boolean not null default false,    -- deleted on one device → removed on the others; the app clears these markers after 90 days
  data     jsonb,                             -- { created, count, thumb, store: { …project data… } }
  primary key (user_id, id)
);

alter table public.projects enable row level security;

drop policy if exists "read own projects"   on public.projects;
drop policy if exists "add own projects"    on public.projects;
drop policy if exists "change own projects" on public.projects;
drop policy if exists "remove own projects" on public.projects;

create policy "read own projects"   on public.projects for select using (auth.uid() = user_id);
create policy "add own projects"    on public.projects for insert with check (auth.uid() = user_id);
create policy "change own projects" on public.projects for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "remove own projects" on public.projects for delete using (auth.uid() = user_id);
