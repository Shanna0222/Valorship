import { supabase } from './supabaseClient';
import {
  ATTENDED_STATUSES,
  percentage,
  type AttendanceRecord,
  type GradebookEntry,
  type PracticeSession,
  type Student,
  type StudentBadge,
  type StudentSkill,
} from './types';

/* ---------------------------------------------------------------------------
   Badges (P8). Definitions live here in the app; earned badges are rows in
   student_badges (supabase/schema-v2.sql), one per student + badge_key.

   Everything here is graceful pre-schema: if schema-v2.sql has not been run
   yet, fetchBadges reports `unavailable` and checkAndAwardBadges returns []
   instead of throwing — badges must never break lessons or record-keeping.
   Parents can turn badges off per student (students.badges_enabled); when
   off, no new badges are awarded (earned ones are kept, just not shown).
--------------------------------------------------------------------------- */

export interface BadgeDef {
  key: string;
  title: string;
  emoji: string;
  description: string;
}

export const BADGE_DEFS: BadgeDef[] = [
  {
    key: 'first-mastery',
    title: 'First Mastery',
    emoji: '🌱',
    description: 'Master your first skill.',
  },
  {
    key: 'mastered-10',
    title: 'Skill Builder',
    emoji: '🧱',
    description: 'Master 10 skills.',
  },
  {
    key: 'mastered-25',
    title: 'Mastery Champion',
    emoji: '🏆',
    description: 'Master 25 skills.',
  },
  {
    key: 'perfect-score',
    title: 'Perfect Score',
    emoji: '💯',
    description: 'Score 100% on an assignment or practice session.',
  },
  {
    key: 'friday-star',
    title: 'Friday Star',
    emoji: '⭐',
    description: 'Score 90% or higher on a Friday Test.',
  },
  {
    key: 'attendance-streak-5',
    title: 'On a Roll',
    emoji: '🔥',
    description: 'Attend 5 recorded school days in a row.',
  },
  {
    key: 'attendance-20',
    title: 'Steady Scholar',
    emoji: '📅',
    description: 'Attend 20 school days.',
  },
  {
    key: 'subject-explorer',
    title: 'Subject Explorer',
    emoji: '🧭',
    description: 'Practice in 4 or more different subjects.',
  },
  {
    key: 'coin-100',
    title: 'Coin Collector',
    emoji: '🪙',
    description: 'Earn 100 Valor Coins all-time.',
  },
  {
    key: 'coin-500',
    title: 'Valor Vault',
    emoji: '👑',
    description: 'Earn 500 Valor Coins all-time.',
  },
  {
    key: 'spelling-star',
    title: 'Spelling Star',
    emoji: '✏️',
    description: 'Score 90% or higher in Spelling.',
  },
  {
    key: 'math-whiz',
    title: 'Math Whiz',
    emoji: '🧮',
    description: 'Score 90% or higher in Math three times.',
  },
];

export function badgeDef(key: string): BadgeDef | undefined {
  return BADGE_DEFS.find((def) => def.key === key);
}

/** True when an error just means schema-v2.sql has not been run yet. */
export function isMissingBadgeSchema(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  const message = error.message ?? '';
  return (
    error.code === '42P01' ||
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    error.code === 'PGRST205' ||
    /does not exist|schema cache|could not find the (table|column)/i.test(message)
  );
}

/**
 * Earned badges for a student. `unavailable` is true when the badge tables
 * are not in the database yet (schema-v2.sql not run) or Supabase is not
 * configured — callers show a friendly setup note instead of an error.
 */
export async function fetchBadges(
  studentId: string,
): Promise<{ badges: StudentBadge[]; unavailable: boolean }> {
  if (!supabase || !studentId) return { badges: [], unavailable: true };
  try {
    const { data, error } = await supabase
      .from('student_badges')
      .select('*')
      .eq('student_id', studentId)
      .order('earned_at', { ascending: false });
    if (error) return { badges: [], unavailable: true };
    return { badges: (data as StudentBadge[]) ?? [], unavailable: false };
  } catch {
    return { badges: [], unavailable: true };
  }
}

function gradePct(entry: GradebookEntry): number {
  return percentage(Number(entry.score), Number(entry.points_possible));
}

/**
 * Longest run of attended days among recorded days, in date order.
 * Weekends / unrecorded days do not break the run — only a recorded
 * Absent or Excused day does. Multiple records on one date count once.
 */
function longestAttendanceStreak(records: AttendanceRecord[]): number {
  const byDate = new Map<string, boolean>();
  for (const record of records) {
    const attended = ATTENDED_STATUSES.includes(record.status);
    const existing = byDate.get(record.date);
    // An Absent record for a date wins over an attended one.
    byDate.set(record.date, existing === false ? false : attended);
  }
  let best = 0;
  let run = 0;
  for (const date of [...byDate.keys()].sort()) {
    run = byDate.get(date) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

function attendedDayCount(records: AttendanceRecord[]): number {
  const dates = new Set<string>();
  for (const record of records) {
    if (ATTENDED_STATUSES.includes(record.status)) dates.add(record.date);
  }
  return dates.size;
}

/** Badge keys the student's current records qualify for. */
function qualifyingBadgeKeys(input: {
  studentSkills: StudentSkill[];
  grades: GradebookEntry[];
  practice: PracticeSession[];
  attendance: AttendanceRecord[];
  lifetimeCoins: number;
}): Set<string> {
  const { studentSkills, grades, practice, attendance, lifetimeCoins } = input;
  const keys = new Set<string>();

  const mastered = studentSkills.filter((ss) => ss.level === 'Mastered').length;
  if (mastered >= 1) keys.add('first-mastery');
  if (mastered >= 10) keys.add('mastered-10');
  if (mastered >= 25) keys.add('mastered-25');

  const perfectGrade = grades.some((e) => Number(e.points_possible) > 0 && gradePct(e) >= 100);
  const perfectPractice = practice.some((s) => Number(s.score_pct) >= 100);
  if (perfectGrade || perfectPractice) keys.add('perfect-score');

  const fridayStar = grades.some((e) => {
    const haystack = `${e.assignment_name} ${e.notes ?? ''}`.toLowerCase();
    return haystack.includes('friday test') && gradePct(e) >= 90;
  });
  if (fridayStar) keys.add('friday-star');

  if (longestAttendanceStreak(attendance) >= 5) keys.add('attendance-streak-5');
  if (attendedDayCount(attendance) >= 20) keys.add('attendance-20');

  const practiceSubjects = new Set(practice.map((s) => s.subject));
  if (practiceSubjects.size >= 4) keys.add('subject-explorer');

  if (lifetimeCoins >= 100) keys.add('coin-100');
  if (lifetimeCoins >= 500) keys.add('coin-500');

  const spellingStar =
    grades.some((e) => e.subject === 'Spelling' && gradePct(e) >= 90) ||
    practice.some((s) => s.subject === 'Spelling' && Number(s.score_pct) >= 90);
  if (spellingStar) keys.add('spelling-star');

  // AI Teacher work lands in BOTH practice_sessions and the gradebook, so
  // count whichever source has more qualifying Math scores rather than
  // adding them (which would double-count a single session).
  const mathGrades = grades.filter((e) => e.subject === 'Math' && gradePct(e) >= 90).length;
  const mathPractice = practice.filter(
    (s) => s.subject === 'Math' && Number(s.score_pct) >= 90,
  ).length;
  if (Math.max(mathGrades, mathPractice) >= 3) keys.add('math-whiz');

  return keys;
}

/**
 * Check the student's records against every badge definition and award any
 * newly-qualified badges. Returns only the badges earned by THIS call (for
 * celebrations). Respects badges_enabled = false, ignores unique conflicts
 * (already-earned badges), and returns [] pre-schema. Never throws.
 */
export async function checkAndAwardBadges(
  parentId: string,
  student: Student,
): Promise<StudentBadge[]> {
  if (!supabase || !parentId || !student?.id) return [];
  if (student.badges_enabled === false) return [];

  try {
    // Fresh student row: badges_enabled may have been toggled since the
    // caller loaded the student, and lifetime_coins drives the coin badges.
    // Pre-schema the badges_enabled column is missing — fall back to the
    // values the caller passed in rather than giving up.
    let lifetimeCoins = student.lifetime_coins ?? 0;
    const { data: fresh, error: freshErr } = await supabase
      .from('students')
      .select('badges_enabled, lifetime_coins')
      .eq('id', student.id)
      .maybeSingle();
    if (!freshErr && fresh) {
      if (fresh.badges_enabled === false) return [];
      lifetimeCoins = Math.max(lifetimeCoins, fresh.lifetime_coins ?? 0);
    }

    const [existingRes, skillsRes, gradesRes, practiceRes, attendanceRes] = await Promise.all([
      supabase.from('student_badges').select('*').eq('student_id', student.id),
      supabase.from('student_skills').select('*').eq('student_id', student.id),
      supabase.from('gradebook_entries').select('*').eq('student_id', student.id),
      supabase.from('practice_sessions').select('*').eq('student_id', student.id),
      supabase
        .from('attendance_records')
        .select('*')
        .eq('student_id', student.id)
        .order('date'),
    ]);

    // No badge table yet → nothing to award into. Other tables failing
    // (e.g. practice_sessions pre-teacher-schema) just count as empty.
    if (existingRes.error) return [];
    const alreadyEarned = new Set(
      ((existingRes.data as StudentBadge[]) ?? []).map((b) => b.badge_key),
    );

    const qualified = qualifyingBadgeKeys({
      studentSkills: skillsRes.error ? [] : ((skillsRes.data as StudentSkill[]) ?? []),
      grades: gradesRes.error ? [] : ((gradesRes.data as GradebookEntry[]) ?? []),
      practice: practiceRes.error ? [] : ((practiceRes.data as PracticeSession[]) ?? []),
      attendance: attendanceRes.error ? [] : ((attendanceRes.data as AttendanceRecord[]) ?? []),
      lifetimeCoins,
    });

    const newKeys = BADGE_DEFS.map((def) => def.key).filter(
      (key) => qualified.has(key) && !alreadyEarned.has(key),
    );
    if (newKeys.length === 0) return [];

    // ignoreDuplicates: a parallel check (another tab/page) awarding the
    // same badge first is fine — ON CONFLICT DO NOTHING, and only rows
    // this call actually inserted come back for the celebration.
    const { data, error } = await supabase
      .from('student_badges')
      .upsert(
        newKeys.map((badge_key) => ({
          parent_id: parentId,
          student_id: student.id,
          badge_key,
        })),
        { onConflict: 'student_id,badge_key', ignoreDuplicates: true },
      )
      .select('*');
    if (error) return [];
    return (data as StudentBadge[]) ?? [];
  } catch {
    return [];
  }
}
