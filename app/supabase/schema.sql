-- Valorship — Phase 1 database schema
-- Run this in your Supabase project's SQL editor (Dashboard > SQL Editor > New query).
-- Safe to re-run: tables use "if not exists" and seed rows use "on conflict do nothing".

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Profiles: one row per signed-up parent (created automatically on signup)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'parent' check (role in ('parent', 'student')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Students: profiles a parent creates for their children
-- ---------------------------------------------------------------------------
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  first_name text not null,
  last_name text not null,
  birth_date date,
  grade_level text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Attendance
-- ---------------------------------------------------------------------------
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  date date not null,
  status text not null check (status in ('Present', 'Absent', 'Excused', 'Educational Activity')),
  activity text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Gradebook
-- ---------------------------------------------------------------------------
create table if not exists public.gradebook_entries (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  assignment_name text not null,
  subject text not null check (subject in ('Math', 'Reading / Language Arts', 'Science', 'Social Studies')),
  date date not null,
  score numeric not null,
  points_possible numeric not null check (points_possible > 0),
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Skills catalog (shared, seeded below) + per-student mastery + history
-- Learning paths: prerequisite_skill_id -> skill -> next_skill_id
-- ---------------------------------------------------------------------------
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (subject in ('Math', 'Reading / Language Arts', 'Science', 'Social Studies')),
  name text not null,
  description text,
  grade_band text,
  prerequisite_skill_id uuid references public.skills (id) on delete set null,
  next_skill_id uuid references public.skills (id) on delete set null,
  mastery_requirement text,
  sort_order int not null default 0
);

create table if not exists public.student_skills (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  level text not null default 'Not Introduced'
    check (level in ('Not Introduced', 'Learning', 'Practicing', 'Near Mastery', 'Mastered')),
  -- Parent-controlled advancement: mastery requires explicit parent approval.
  parent_approved boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (student_id, skill_id)
);

create table if not exists public.skill_history (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  previous_level text check (previous_level in ('Not Introduced', 'Learning', 'Practicing', 'Near Mastery', 'Mastered')),
  new_level text not null check (new_level in ('Not Introduced', 'Learning', 'Practicing', 'Near Mastery', 'Mastered')),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_students_parent on public.students (parent_id);
create index if not exists idx_attendance_student_date on public.attendance_records (student_id, date);
create index if not exists idx_gradebook_student_date on public.gradebook_entries (student_id, date);
create index if not exists idx_student_skills_student on public.student_skills (student_id);
create index if not exists idx_skill_history_student on public.skill_history (student_id, created_at);

-- ---------------------------------------------------------------------------
-- Row Level Security: parents can only access their own rows.
-- The skills catalog is readable by any signed-in user.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.attendance_records enable row level security;
alter table public.gradebook_entries enable row level security;
alter table public.skills enable row level security;
alter table public.student_skills enable row level security;
alter table public.skill_history enable row level security;

drop policy if exists "Parents read own profile" on public.profiles;
create policy "Parents read own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Parents update own profile" on public.profiles;
create policy "Parents update own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Parents manage own students" on public.students;
create policy "Parents manage own students" on public.students
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

drop policy if exists "Parents manage own attendance" on public.attendance_records;
create policy "Parents manage own attendance" on public.attendance_records
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

drop policy if exists "Parents manage own gradebook" on public.gradebook_entries;
create policy "Parents manage own gradebook" on public.gradebook_entries
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

drop policy if exists "Signed-in users read skills catalog" on public.skills;
create policy "Signed-in users read skills catalog" on public.skills
  for select using (auth.role() = 'authenticated');

drop policy if exists "Parents manage own student skills" on public.student_skills;
create policy "Parents manage own student skills" on public.student_skills
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

drop policy if exists "Parents manage own skill history" on public.skill_history;
create policy "Parents manage own skill history" on public.skill_history
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

-- ---------------------------------------------------------------------------
-- Seed: skill catalog for the four subjects (learning-path order per subject)
-- ---------------------------------------------------------------------------
insert into public.skills (id, subject, name, prerequisite_skill_id, next_skill_id, sort_order) values
  ('00000000-0000-0000-0000-000000000001','Math','Counting', null, '00000000-0000-0000-0000-000000000002', 1),
  ('00000000-0000-0000-0000-000000000002','Math','Addition', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', 2),
  ('00000000-0000-0000-0000-000000000003','Math','Subtraction', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004', 3),
  ('00000000-0000-0000-0000-000000000004','Math','Multiplication', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000005', 4),
  ('00000000-0000-0000-0000-000000000005','Math','Division', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000006', 5),
  ('00000000-0000-0000-0000-000000000006','Math','Fractions', '00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000007', 6),
  ('00000000-0000-0000-0000-000000000007','Math','Decimals', '00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000008', 7),
  ('00000000-0000-0000-0000-000000000008','Math','Geometry', '00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000009', 8),
  ('00000000-0000-0000-0000-000000000009','Math','Algebra', '00000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000010', 9),
  ('00000000-0000-0000-0000-000000000010','Math','Advanced Mathematics', '00000000-0000-0000-0000-000000000009', null, 10),
  ('00000000-0000-0000-0000-000000000011','Reading / Language Arts','Phonics', null, '00000000-0000-0000-0000-000000000012', 1),
  ('00000000-0000-0000-0000-000000000012','Reading / Language Arts','Reading Fluency', '00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000013', 2),
  ('00000000-0000-0000-0000-000000000013','Reading / Language Arts','Comprehension', '00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-000000000014', 3),
  ('00000000-0000-0000-0000-000000000014','Reading / Language Arts','Grammar', '00000000-0000-0000-0000-000000000013', '00000000-0000-0000-0000-000000000015', 4),
  ('00000000-0000-0000-0000-000000000015','Reading / Language Arts','Vocabulary', '00000000-0000-0000-0000-000000000014', '00000000-0000-0000-0000-000000000016', 5),
  ('00000000-0000-0000-0000-000000000016','Reading / Language Arts','Writing', '00000000-0000-0000-0000-000000000015', '00000000-0000-0000-0000-000000000017', 6),
  ('00000000-0000-0000-0000-000000000017','Reading / Language Arts','Literature', '00000000-0000-0000-0000-000000000016', null, 7),
  ('00000000-0000-0000-0000-000000000018','Science','Earth Science', null, '00000000-0000-0000-0000-000000000019', 1),
  ('00000000-0000-0000-0000-000000000019','Science','Life Science', '00000000-0000-0000-0000-000000000018', '00000000-0000-0000-0000-000000000020', 2),
  ('00000000-0000-0000-0000-000000000020','Science','Physical Science', '00000000-0000-0000-0000-000000000019', '00000000-0000-0000-0000-000000000021', 3),
  ('00000000-0000-0000-0000-000000000021','Science','Biology', '00000000-0000-0000-0000-000000000020', '00000000-0000-0000-0000-000000000022', 4),
  ('00000000-0000-0000-0000-000000000022','Science','Chemistry', '00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000023', 5),
  ('00000000-0000-0000-0000-000000000023','Science','Physics', '00000000-0000-0000-0000-000000000022', null, 6),
  ('00000000-0000-0000-0000-000000000024','Social Studies','Geography', null, '00000000-0000-0000-0000-000000000025', 1),
  ('00000000-0000-0000-0000-000000000025','Social Studies','History', '00000000-0000-0000-0000-000000000024', '00000000-0000-0000-0000-000000000026', 2),
  ('00000000-0000-0000-0000-000000000026','Social Studies','Civics', '00000000-0000-0000-0000-000000000025', '00000000-0000-0000-0000-000000000027', 3),
  ('00000000-0000-0000-0000-000000000027','Social Studies','Government', '00000000-0000-0000-0000-000000000026', '00000000-0000-0000-0000-000000000028', 4),
  ('00000000-0000-0000-0000-000000000028','Social Studies','Economics', '00000000-0000-0000-0000-000000000027', null, 5)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Data API grants (IMPORTANT).
-- New Supabase projects do NOT automatically grant table access to the
-- `authenticated` role for tables created in the SQL editor. Without these
-- grants the app gets "permission denied for table ..." even with correct
-- RLS policies. Family data is full CRUD (still fenced by RLS above);
-- the skills catalog is read-only for signed-in users.
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.students,
  public.attendance_records,
  public.gradebook_entries,
  public.student_skills,
  public.skill_history
to authenticated;

grant select on public.skills to authenticated;

-- Future tables created by this role inherit access automatically.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
