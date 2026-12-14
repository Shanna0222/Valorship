-- Valorship — School breaks (holidays, vacations, family time)
-- Run in the Supabase SQL editor (Dashboard > SQL Editor > New query).
-- Safe to re-run: table/index use "if not exists", policies are dropped
-- and recreated, grants are idempotent.
--
-- A break can be for one student (student_id set) or the whole family
-- (student_id null). Dates are inclusive: a Christmas break of
-- 2026-12-19 through 2027-01-03 means school resumes 2027-01-04.

create table if not exists public.school_breaks (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid references public.students (id) on delete cascade,
  name text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  created_at timestamptz not null default now()
);

create index if not exists idx_school_breaks_parent_dates
  on public.school_breaks (parent_id, start_date, end_date);
create index if not exists idx_school_breaks_student
  on public.school_breaks (student_id);

alter table public.school_breaks enable row level security;

drop policy if exists "Parents manage own school breaks" on public.school_breaks;
create policy "Parents manage own school breaks" on public.school_breaks
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

-- Data API grants (required on new Supabase projects).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.school_breaks to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
