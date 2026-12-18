-- Complete-lesson objective text (Dec 17, 2026): objectives now state the
-- full set taught. Safe to re-run. Lessons themselves are generated in the
-- app from courseCatalog.ts, so this only syncs displayed objective text.
update public.skills set teaching_objective = 'Name 8 colors and count from 1 to 20 in Spanish.'
  where skill_code = 'SPA-3-02';
update public.skills set teaching_objective = 'Name family members and 8 rooms and objects at home.'
  where skill_code = 'SPA-4-01';
update public.skills set teaching_objective = 'Use 8 classroom phrases: I don’t understand, repeat, slower, help, and more.'
  where skill_code = 'SPA-4-02';
update public.skills
  set teaching_objective = 'Type all 50 most common words accurately, in five groups of ten.',
      mastery_requirement = 'Type the full 50-word common-word list at 95% accuracy.'
  where skill_code = 'TYP-4-02';
