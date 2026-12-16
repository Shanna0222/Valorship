-- Valorship — drawings sent with answers
-- Run in the Supabase SQL editor (Dashboard > SQL Editor > New query).
-- Safe to re-run.
--
-- Adds practice_sessions.answers (jsonb): the per-question answers Rhea
-- submitted, including any drawing-board PNG she chose to send with an
-- answer ("📤 Send drawing with my answer"). Until this runs, the app
-- still saves sessions and keeps drawings in a same-device archive.

alter table public.practice_sessions
  add column if not exists answers jsonb not null default '[]'::jsonb;

comment on column public.practice_sessions.answers is
  'Per-question submitted answers with optional drawing-board PNG data URLs sent by the student.';

-- RLS + grants already cover practice_sessions (schema-teacher.sql);
-- restate them so this file is self-sufficient.
alter table public.practice_sessions enable row level security;

drop policy if exists "Parents manage own practice sessions" on public.practice_sessions;
create policy "Parents manage own practice sessions" on public.practice_sessions
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.practice_sessions to authenticated;
