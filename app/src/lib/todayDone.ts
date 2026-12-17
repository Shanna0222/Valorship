import { supabase } from './supabaseClient';
import { listAutosaveKeys, loadAutosave } from './autosave';
import type { GradebookEntry, PracticeSession, Subject } from './types';

/* ---------------------------------------------------------------------------
   "Done today" — a subject Rhea finished today must stay finished today.

   Root cause of the Dec 17 bug: Today's Lessons and the teacher queue
   are built purely from mastery levels (recommendQueue). Finishing a
   lesson/practice does NOT change a mastery level (only the parent
   approves mastery), so the exact same skill was recommended again
   immediately — it looked like her progress never saved and the subject
   "went back in her list to complete."

   A subject counts as done today when ANY of these happened today
   (student's local calendar day, so it resets tomorrow morning):
   - a practice session finished (practice_sessions, Supabase),
   - a grade was posted (gradebook_entries dated today, Supabase),
   - a lesson was marked finished (lesson_progress, Supabase — once
     schema-lesson-progress.sql runs — or the device lesson save).
   All sources are read fresh, so done state survives refresh and
   follows her across devices wherever the record lives in Supabase.
--------------------------------------------------------------------------- */

export interface SubjectDoneToday {
  subject: Subject;
  /** Skills completed today in this subject (when known). */
  skillIds: Set<string>;
  /** Human label of the strongest evidence, e.g. "Practice finished". */
  evidence: string;
}

export type DoneTodayMap = Map<Subject, SubjectDoneToday>;

/** Local yyyy-mm-dd (the school day boundary is local midnight). */
export function localDateStr(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export function isTodayLocal(iso: string | null | undefined, now = new Date()): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  return !Number.isNaN(d.getTime()) && localDateStr(d) === localDateStr(now);
}

function mark(
  map: DoneTodayMap,
  subject: string,
  skillId: string | null,
  evidence: string,
): void {
  const key = subject as Subject;
  const existing = map.get(key);
  if (existing) {
    if (skillId) existing.skillIds.add(skillId);
    return;
  }
  map.set(key, {
    subject: key,
    skillIds: new Set(skillId ? [skillId] : []),
    evidence,
  });
}

/** Done-today map from already-loaded sessions + grades (StudentHome). */
export function doneTodayFromRecords(
  sessions: PracticeSession[],
  grades: GradebookEntry[],
  now = new Date(),
): DoneTodayMap {
  const map: DoneTodayMap = new Map();
  const today = localDateStr(now);
  sessions.forEach((s) => {
    if (isTodayLocal(s.created_at, now)) {
      mark(map, s.subject, s.skill_id, 'Practice finished today');
    }
  });
  grades.forEach((g) => {
    if (g.date === today) mark(map, g.subject, null, 'Grade posted today');
  });
  return map;
}

interface LessonSaveShape {
  skillId: string;
  subject: Subject;
  status: 'in-progress' | 'done';
  updatedAt: string;
}

/**
 * Skill ids with an unfinished workbook practice on this device.
 * Starting practice marks the lesson done, but the subject is NOT done
 * while that practice is unfinished — never hide unfinished work.
 */
function unfinishedPracticeSkillIds(studentId: string): Set<string> {
  const ids = new Set<string>();
  listAutosaveKeys('workbook', studentId).forEach((key) => {
    const save = loadAutosave<{ skillId?: string }>(key);
    if (save?.skillId) ids.add(save.skillId);
  });
  return ids;
}

/** Lessons marked finished today on THIS device (localStorage saves). */
export function doneTodayFromDeviceLessons(studentId: string, now = new Date()): DoneTodayMap {
  const map: DoneTodayMap = new Map();
  const unfinished = unfinishedPracticeSkillIds(studentId);
  listAutosaveKeys('lesson', studentId).forEach((key) => {
    const save = loadAutosave<LessonSaveShape>(key);
    if (
      save?.status === 'done' &&
      isTodayLocal(save.updatedAt, now) &&
      !unfinished.has(save.skillId)
    ) {
      mark(map, save.subject, save.skillId, 'Lesson finished today');
    }
  });
  return map;
}

export function mergeDoneToday(...maps: DoneTodayMap[]): DoneTodayMap {
  const out: DoneTodayMap = new Map();
  maps.forEach((map) =>
    map.forEach((entry) =>
      entry.skillIds.size > 0
        ? entry.skillIds.forEach((id) => mark(out, entry.subject, id, entry.evidence))
        : mark(out, entry.subject, null, entry.evidence),
    ),
  );
  return out;
}

/**
 * Done-today map straight from Supabase (+ device lesson saves).
 * Every query degrades quietly: a missing table just means that source
 * contributes nothing, never an error screen.
 */
export async function fetchDoneToday(studentId: string): Promise<DoneTodayMap> {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let map = doneTodayFromDeviceLessons(studentId, now);
  if (!supabase) return map;
  try {
    const [sessRes, gradeRes, lessonRes] = await Promise.all([
      supabase
        .from('practice_sessions')
        .select('skill_id, subject, created_at')
        .eq('student_id', studentId)
        .gte('created_at', midnight.toISOString()),
      supabase
        .from('gradebook_entries')
        .select('subject, date')
        .eq('student_id', studentId)
        .eq('date', localDateStr(now)),
      supabase
        .from('lesson_progress')
        .select('skill_id, subject, status, updated_at')
        .eq('student_id', studentId)
        .eq('status', 'done')
        .gte('updated_at', midnight.toISOString()),
    ]);
    const remote: DoneTodayMap = new Map();
    ((sessRes.data as { skill_id: string; subject: string; created_at: string }[] | null) ?? [])
      .filter((s) => isTodayLocal(s.created_at, now))
      .forEach((s) => mark(remote, s.subject, s.skill_id, 'Practice finished today'));
    ((gradeRes.data as { subject: string }[] | null) ?? []).forEach((g) =>
      mark(remote, g.subject, null, 'Grade posted today'),
    );
    if (!lessonRes.error) {
      const unfinished = unfinishedPracticeSkillIds(studentId);
      ((lessonRes.data as { skill_id: string; subject: string; updated_at: string }[] | null) ?? [])
        .filter((l) => isTodayLocal(l.updated_at, now) && !unfinished.has(l.skill_id))
        .forEach((l) => mark(remote, l.subject, l.skill_id, 'Lesson finished today'));
    }
    map = mergeDoneToday(remote, map);
  } catch {
    /* device evidence still applies */
  }
  return map;
}

/** Every skill id completed today, across subjects. */
export function doneSkillIdsToday(map: DoneTodayMap): Set<string> {
  const ids = new Set<string>();
  map.forEach((entry) => entry.skillIds.forEach((id) => ids.add(id)));
  return ids;
}

/* ---------------------------------------------------------------------------
   Passed-skill advancement (Dec 17): if she PASSES a skill's practice,
   the next lesson in that subject must be a different/next skill — not
   the same lesson again tomorrow. Passing does NOT auto-master (mastery
   stays the parent's decision); it only stops the queue reassigning a
   lesson she already passed. A failed/low latest score keeps the skill
   in the queue for reteaching. Latest session per skill decides, so a
   later low score brings it back and a later pass advances again.
--------------------------------------------------------------------------- */

/** Practice score that counts as passed (matches recommendation bar). */
export const PASS_SCORE_PCT = 80;

export function passedSkillIdsFromSessions(
  sessions: Pick<PracticeSession, 'skill_id' | 'score_pct' | 'created_at'>[],
): Set<string> {
  const latest = new Map<string, { score: number; at: string }>();
  sessions.forEach((s) => {
    if (!s.skill_id) return;
    const prev = latest.get(s.skill_id);
    if (!prev || String(s.created_at) > prev.at) {
      latest.set(s.skill_id, { score: Number(s.score_pct), at: String(s.created_at) });
    }
  });
  const passed = new Set<string>();
  latest.forEach((entry, skillId) => {
    if (entry.score >= PASS_SCORE_PCT) passed.add(skillId);
  });
  return passed;
}

/** Passed skill ids straight from Supabase (newest sessions first). */
export async function fetchPassedSkillIds(studentId: string): Promise<Set<string>> {
  if (!supabase) return new Set();
  try {
    const { data, error } = await supabase
      .from('practice_sessions')
      .select('skill_id, score_pct, created_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(500);
    if (error || !data) return new Set();
    return passedSkillIdsFromSessions(
      data as Pick<PracticeSession, 'skill_id' | 'score_pct' | 'created_at'>[],
    );
  } catch {
    return new Set();
  }
}
