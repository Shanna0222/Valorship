-- Valorship — lesson progress that follows the student across devices.
-- Run in the Supabase SQL editor (Dashboard > SQL Editor > New query).
-- Safe to re-run: table/index use "if not exists", policies are dropped
-- and recreated, grants are idempotent.
--
-- The app works without this table (lesson progress saves on the device
-- only), but running it means guided answers, finished lessons, scroll
-- place, and "which lesson was she on" survive a new device/browser or
-- cleared site data.

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  subject text,
  guided_state jsonb not null default '{}'::jsonb,
  status text not null default 'in-progress'
    check (status in ('in-progress', 'done')),
  scroll_y integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (student_id, skill_id)
);

create index if not exists idx_lesson_progress_student_updated
  on public.lesson_progress (student_id, updated_at desc);

alter table public.lesson_progress enable row level security;

drop policy if exists "Parents manage own lesson progress" on public.lesson_progress;
create policy "Parents manage own lesson progress" on public.lesson_progress
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

-- Data API grants (required on new Supabase projects).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.lesson_progress to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
