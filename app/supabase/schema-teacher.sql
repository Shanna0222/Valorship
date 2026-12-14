-- Valorship — AI Teacher + workbook practice (Phase 2)
-- Run AFTER supabase/schema.sql (and schema-rewards.sql) in the Supabase
-- SQL editor (Dashboard > SQL Editor > New query).
-- Safe to re-run: table/index use "if not exists", policies are dropped
-- and recreated, grants are idempotent.
--
-- Practice sessions are evidence of student work. They never change a
-- grade or a mastery level by themselves — parents approve advancement.

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  subject text not null check (subject in ('Math', 'Reading / Language Arts', 'Science', 'Social Studies')),
  total int not null check (total > 0),
  correct int not null check (correct >= 0),
  score_pct numeric not null check (score_pct >= 0 and score_pct <= 100),
  created_at timestamptz not null default now()
);

create index if not exists idx_practice_sessions_student
  on public.practice_sessions (student_id, created_at desc);
create index if not exists idx_practice_sessions_skill
  on public.practice_sessions (skill_id);

-- Row Level Security: parents can only access their own family's rows.
alter table public.practice_sessions enable row level security;

drop policy if exists "Parents manage own practice sessions" on public.practice_sessions;
create policy "Parents manage own practice sessions" on public.practice_sessions
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

-- ---------------------------------------------------------------------------
-- Data API grants (IMPORTANT).
-- New Supabase projects do NOT automatically grant table access to the
-- `authenticated` role for tables created in the SQL editor. Without these
-- grants the app gets "permission denied for table ..." even with correct
-- RLS policies. This section covers the practice table plus every existing
-- Valorship table so this file is self-sufficient on any install.
-- Catalogs (skills, reward_items) are read-only for signed-in users;
-- family data is full CRUD, still fenced by the RLS policies above.
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.students,
  public.attendance_records,
  public.gradebook_entries,
  public.student_skills,
  public.skill_history,
  public.student_unlocks,
  public.student_loadout,
  public.coin_ledger,
  public.practice_sessions
to authenticated;

grant select on public.skills, public.reward_items to authenticated;

-- Future tables created by this role inherit access automatically.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
