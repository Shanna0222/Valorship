-- Valorship — how the teacher pronounces each student's name
-- Run in the Supabase SQL editor (Dashboard > SQL Editor > New query).
-- Safe to re-run.
--
-- Adds students.name_pronunciation (text): the parent's respelling of the
-- student's first name for the teacher voice, e.g. Rhea -> "Rayuh" (RAY-uh, one smooth word).
-- Display names never change. Until this runs, the app keeps each
-- pronunciation on the device where it was set (localStorage) and still
-- works; after it runs, pronunciations follow the student across devices.

alter table public.students
  add column if not exists name_pronunciation text;

comment on column public.students.name_pronunciation is
  'How the AI Teacher pronounces the student''s first name, spelled as it sounds (e.g. Rayuh). Null = say the name as written.';

-- Migrate the earlier Rhea respelling: "Ray-ah" made voices pause
-- ("ray a"); "Rayuh" is one smooth word. Safe to re-run.
update public.students
set name_pronunciation = 'Rayuh'
where lower(first_name) = 'rhea'
  and lower(trim(name_pronunciation)) in ('ray-ah', 'ray ah');

-- RLS + grants already cover students (schema.sql); nothing else needed.
