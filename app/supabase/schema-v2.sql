-- Valorship v2 — Gradebook work types/notes, attendance types,
-- parent-approval recommendations, badges, custom rewards.
-- Run in the Supabase SQL editor. Safe to re-run (idempotent).

-- P1: Work type + teacher notes on gradebook entries.
alter table public.gradebook_entries
  add column if not exists work_type text not null default 'Independent';
alter table public.gradebook_entries
  drop constraint if exists gradebook_entries_work_type_check;
alter table public.gradebook_entries
  add constraint gradebook_entries_work_type_check
  check (work_type in ('Independent', 'Parent Assisted', 'AI Assisted', 'Group Work'));
alter table public.gradebook_entries
  add column if not exists teacher_notes text;

-- P7: More attendance statuses (notes column already exists).
alter table public.attendance_records
  drop constraint if exists attendance_records_status_check;
alter table public.attendance_records
  add constraint attendance_records_status_check
  check (status in ('Present', 'Absent', 'Excused', 'Educational Activity',
                    'Field Trip', 'Learning Videos', 'Reading Day'));

-- P8: Parent can turn badges off per student.
alter table public.students
  add column if not exists badges_enabled boolean not null default true;

-- P4: Parent approval queue. The system recommends; the parent decides.
-- Advancement NEVER happens automatically.
create table if not exists public.recommendations (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  skill_id uuid references public.skills (id) on delete cascade,
  subject text,
  kind text not null default 'mastery'
    check (kind in ('mastery', 'advancement')),
  reason text not null,
  score_pct numeric check (score_pct is null or (score_pct >= 0 and score_pct <= 100)),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'denied')),
  parent_note text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists idx_recommendations_student_status
  on public.recommendations (student_id, status, created_at desc);
-- At most one pending recommendation per student+skill.
create unique index if not exists idx_recommendations_one_pending
  on public.recommendations (student_id, skill_id)
  where status = 'pending' and skill_id is not null;

-- P8: Earned badges (definitions live in the app: src/lib/badges.ts).
create table if not exists public.student_badges (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  badge_key text not null,
  earned_at timestamptz not null default now(),
  unique (student_id, badge_key)
);
create index if not exists idx_student_badges_student
  on public.student_badges (student_id, earned_at desc);

-- P8: Parent-created rewards the student can redeem with Valor Coins.
create table if not exists public.custom_rewards (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid references public.students (id) on delete cascade,
  name text not null,
  description text,
  cost int not null check (cost >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_custom_rewards_parent
  on public.custom_rewards (parent_id, active);

create table if not exists public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  custom_reward_id uuid not null references public.custom_rewards (id) on delete cascade,
  reward_name text not null,
  cost int not null check (cost >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'fulfilled', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists idx_reward_redemptions_student
  on public.reward_redemptions (student_id, status, created_at desc);

-- RLS: parent-only on every new table.
alter table public.recommendations enable row level security;
alter table public.student_badges enable row level security;
alter table public.custom_rewards enable row level security;
alter table public.reward_redemptions enable row level security;

drop policy if exists "Parents manage own recommendations" on public.recommendations;
create policy "Parents manage own recommendations" on public.recommendations
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);
drop policy if exists "Parents manage own student badges" on public.student_badges;
create policy "Parents manage own student badges" on public.student_badges
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);
drop policy if exists "Parents manage own custom rewards" on public.custom_rewards;
create policy "Parents manage own custom rewards" on public.custom_rewards
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);
drop policy if exists "Parents manage own reward redemptions" on public.reward_redemptions;
create policy "Parents manage own reward redemptions" on public.reward_redemptions
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

-- Data API grants (required on new Supabase projects).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.recommendations to authenticated;
grant select, insert, update, delete on public.student_badges to authenticated;
grant select, insert, update, delete on public.custom_rewards to authenticated;
grant select, insert, update, delete on public.reward_redemptions to authenticated;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
