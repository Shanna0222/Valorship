-- Valorship — admin "Tester Statistics" access.
-- Run in the Supabase SQL editor AFTER schema.sql, schema-teacher.sql,
-- schema-v2.sql, schema-rewards.sql and schema-ask.sql.
-- Safe to re-run: table uses "if not exists", policies are dropped and
-- recreated, seed inserts use "on conflict do nothing", grants/revokes
-- are idempotent.
--
-- Purpose: let the Valorship owner (and only the owner) see tester
-- families' usage statistics — who signed up, who added a student, who
-- is practicing, who has gone quiet — so she can follow up with testers
-- and learn what is working. This grants SELECT-only access to the
-- tables the statistics page reads. It does not let an admin edit or
-- delete another family's data, and parents cannot promote themselves:
-- there are deliberately no insert/update/delete policies on
-- app_admins, so admins can only be added here in the SQL editor.
--
-- Privacy minimization: the app only ever selects usage fields (counts,
-- subjects, scores, dates, first names, grade levels). It never selects
-- student last names, birth dates, notes, or the text of questions a
-- student asked the teacher. Keep it that way if you extend this.

-- ---------------------------------------------------------------------------
-- Who is an admin?
-- ---------------------------------------------------------------------------
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;

-- A signed-in user may check only their own admin row (this is how the
-- app decides whether to show the Tester Statistics nav item/page).
drop policy if exists "Users read own admin row" on public.app_admins;
create policy "Users read own admin row" on public.app_admins
  for select to authenticated
  using (auth.uid() = user_id);

-- No insert/update/delete policies on purpose (see header). Revoke the
-- broad grants that default privileges may have handed out, then grant
-- back select only.
revoke all on public.app_admins from anon, authenticated;
grant select on public.app_admins to authenticated;

-- ---------------------------------------------------------------------------
-- Helper used by the admin read policies below. Security definer so the
-- check itself is not blocked by RLS on app_admins.
-- ---------------------------------------------------------------------------
create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.app_admins where user_id = auth.uid()
  );
$$;

revoke all on function public.is_app_admin() from public, anon;
grant execute on function public.is_app_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Admin SELECT-only policies on the tables the statistics page reads.
-- Existing parent policies are untouched; these simply add read access
-- for admins. Tables that do not exist yet (optional schemas not run)
-- are skipped, so this file is safe on a partial install — re-run it
-- after adding those schemas to pick them up.
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles',
    'students',
    'attendance_records',
    'gradebook_entries',
    'student_skills',
    'skill_history',
    'practice_sessions',
    'teacher_questions',
    'recommendations',
    'student_badges'
  ]
  loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format(
        'drop policy if exists %I on public.%I',
        'Admins read all ' || t, t
      );
      execute format(
        'create policy %I on public.%I for select to authenticated '
        || 'using (public.is_app_admin())',
        'Admins read all ' || t, t
      );
      execute format('grant select on public.%I to authenticated', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Seed the owner accounts as admins (matched by profile email).
-- If an account has not signed up yet, re-run this file after it does.
-- ---------------------------------------------------------------------------
insert into public.app_admins (user_id, email)
select id, email
from public.profiles
where lower(email) in ('shannavaughn0@gmail.com', 'shannabrousseau@gmail.com')
on conflict (user_id) do nothing;
