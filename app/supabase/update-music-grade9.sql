-- Valorship — Grade 9 Music skill (Dec 18, 2026 all-grades audit).
-- Music had K, 1–8, 10–12 but no Grade 9 skill, so a Grade 9 student's
-- Music queue fell back to earlier grades. Safe to re-run.
insert into public.skills (id, skill_code, subject, name, description, grade_band, domain, teaching_objective, mastery_requirement, sort_order)
values (
  '7c9e2a41-5b6d-4f08-9a31-2e8d5c6b7a90',
  'MUS-9-01', 'Music', 'Reading music and ensemble skills',
  'Ensemble & Theory', 'Grade 9', 'Ensemble & Theory',
  'Read rhythms and melodies in treble and bass clef and hold an independent part in an ensemble.',
  'Sight-read a short melody and perform an independent ensemble part.',
  4111
)
on conflict (id) do nothing;

update public.skills
set prerequisite_skill_id = (select id from public.skills where skill_code = 'MUS-8-01'),
    next_skill_id = (select id from public.skills where skill_code = 'MUS-10-01')
where skill_code = 'MUS-9-01';

update public.skills
set next_skill_id = (select id from public.skills where skill_code = 'MUS-9-01')
where skill_code = 'MUS-8-01';

update public.skills
set prerequisite_skill_id = (select id from public.skills where skill_code = 'MUS-9-01')
where skill_code = 'MUS-10-01';
