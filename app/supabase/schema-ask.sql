-- Valorship — "Ask the Teacher" question log.
-- Run in the Supabase SQL editor (Dashboard > SQL Editor > New query).
-- Safe to re-run: table/index use "if not exists", policies are dropped
-- and recreated, grants are idempotent.
--
-- The app works without this table (questions log to the device), but
-- running it lets parents see help requests from any device and spot
-- confusion patterns on the Dashboard / AI Teacher page.

create table if not exists public.teacher_questions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  skill_id uuid references public.skills (id) on delete set null,
  skill_name text,
  subject text,
  mode text not null default 'lesson'
    check (mode in ('lesson', 'practice', 'multiplication', 'friday-test')),
  kind text not null
    check (kind in ('explain', 'word', 'example', 'hint', 'free-text')),
  question_text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_teacher_questions_student_created
  on public.teacher_questions (student_id, created_at desc);
create index if not exists idx_teacher_questions_parent_created
  on public.teacher_questions (parent_id, created_at desc);

alter table public.teacher_questions enable row level security;

drop policy if exists "Parents manage own teacher questions" on public.teacher_questions;
create policy "Parents manage own teacher questions" on public.teacher_questions
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

-- Data API grants (required on new Supabase projects).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.teacher_questions to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
