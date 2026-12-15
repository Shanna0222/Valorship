import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import {
  areasNeedingPractice,
  attendanceRate,
  averagePct,
  averagesBySubject,
  entryPct,
} from '../lib/progress';
import { fetchPendingCount } from '../lib/recommendations';
import {
  ATTENDED_STATUSES,
  SUBJECT_META,
  letterGrade,
  type AttendanceRecord,
  type GradebookEntry,
  type PracticeSession,
  type Skill,
  type Student,
  type StudentSkill,
  type Subject,
} from '../lib/types';
import { IconArrowRight, IconCheck, IconSparkle } from './ui';

/* ---------------------------------------------------------------------------
   Student progress overview (P2) — one self-fetching card used by both the
   Parent Dashboard (variant="parent") and the Student Portal home
   (variant="student", kid-friendly wording, no approval internals).

   Shows: overall grade average (+ letter), attendance %, mastered skills,
   current learning level (grade + in-progress skills by subject), recent
   assignments, areas needing practice (deep-links into the AI Teacher),
   and parent-approval status.

   Every query degrades gracefully: a missing table/column (e.g. before
   schema-v2 runs) renders as "nothing yet" instead of an error.
--------------------------------------------------------------------------- */

export interface ProgressOverviewProps {
  student: Student;
  variant: 'parent' | 'student';
  /** Optional pre-fetched catalog, to avoid re-fetching skills the page already has. */
  skills?: Skill[];
  /** Bump to refetch (e.g. after a parent approves a recommendation). */
  refreshKey?: number;
}

interface OverviewData {
  grades: GradebookEntry[];
  attendance: AttendanceRecord[];
  studentSkills: StudentSkill[];
  skills: Skill[];
  sessions: PracticeSession[];
  pendingCount: number;
}

const EMPTY: OverviewData = {
  grades: [],
  attendance: [],
  studentSkills: [],
  skills: [],
  sessions: [],
  pendingCount: 0,
};

const IN_PROGRESS_LEVELS = ['Learning', 'Practicing', 'Near Mastery'] as const;

function fmtPct(pct: number): string {
  return `${Number.isInteger(pct) ? pct : pct.toFixed(1)}%`;
}

function fmtDate(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

/** Run a Supabase query, treating any failure (missing table, network) as empty. */
async function safeRows<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await query;
    if (error || !Array.isArray(data)) return [];
    return data as T[];
  } catch {
    return [];
  }
}

export function ProgressOverview({ student, variant, skills: providedSkills, refreshKey = 0 }: ProgressOverviewProps) {
  const isParent = variant === 'parent';
  const [data, setData] = useState<OverviewData>(EMPTY);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    async function load() {
      const [grades, attendance, studentSkills, fetchedSkills, sessions, pendingCount] =
        await Promise.all([
          safeRows<GradebookEntry>(
            supabase!
              .from('gradebook_entries')
              .select('*')
              .eq('student_id', student.id)
              .order('date', { ascending: false }),
          ),
          safeRows<AttendanceRecord>(
            supabase!
              .from('attendance_records')
              .select('*')
              .eq('student_id', student.id)
              .order('date', { ascending: false }),
          ),
          safeRows<StudentSkill>(
            supabase!.from('student_skills').select('*').eq('student_id', student.id),
          ),
          providedSkills
            ? Promise.resolve(providedSkills)
            : safeRows<Skill>(supabase!.from('skills').select('*').order('sort_order')),
          safeRows<PracticeSession>(
            supabase!
              .from('practice_sessions')
              .select('*')
              .eq('student_id', student.id)
              .order('created_at', { ascending: false })
              .limit(500),
          ),
          fetchPendingCount(student.id).catch(() => 0),
        ]);
      if (cancelled) return;
      setData({ grades, attendance, studentSkills, skills: fetchedSkills, sessions, pendingCount });
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
    // providedSkills is intentionally not a dependency: when a page passes
    // its catalog (possibly still loading as []), we skip fetching skills
    // and pick the catalog up in `derived` once it arrives — no refetch
    // of grades/attendance just because the catalog landed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id, refreshKey]);

  const derived = useMemo(() => {
    const effectiveSkills = providedSkills ?? data.skills;
    const overall = averagePct(data.grades);
    const subjectAverages = averagesBySubject(data.grades);
    const rate = attendanceRate(data.attendance);
    const attended = data.attendance.filter((r) => ATTENDED_STATUSES.includes(r.status)).length;
    const absent = data.attendance.filter((r) => r.status === 'Absent').length;
    const excused = data.attendance.filter((r) => r.status === 'Excused').length;
    const mastered = data.studentSkills.filter((ss) => ss.level === 'Mastered').length;

    const skillById = new Map(effectiveSkills.map((s) => [s.id, s]));
    const inProgressBySubject = new Map<Subject, { total: number; nearMastery: number }>();
    let inProgress = 0;
    for (const ss of data.studentSkills) {
      if (!(IN_PROGRESS_LEVELS as readonly string[]).includes(ss.level)) continue;
      inProgress += 1;
      const subject = skillById.get(ss.skill_id)?.subject;
      if (!subject) continue;
      const entry = inProgressBySubject.get(subject) ?? { total: 0, nearMastery: 0 };
      entry.total += 1;
      if (ss.level === 'Near Mastery') entry.nearMastery += 1;
      inProgressBySubject.set(subject, entry);
    }

    const recent = [...data.grades]
      .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
      .slice(0, 5);
    const practiceAreas = areasNeedingPractice(data.sessions, data.studentSkills, effectiveSkills);

    return {
      overall,
      subjectAverages,
      rate,
      attended,
      absent,
      excused,
      mastered,
      inProgress,
      inProgressBySubject: [...inProgressBySubject.entries()].sort((a, b) => b[1].total - a[1].total),
      recent,
      practiceAreas,
    };
  }, [data, providedSkills]);

  const firstName = student.first_name;

  return (
    <section
      className="card animate-fade-up mt-8 p-6 sm:p-8"
      aria-label={isParent ? `Progress overview for ${firstName}` : 'My progress'}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title flex items-center gap-2">
            <IconSparkle className="h-6 w-6 text-gold-600" />
            {isParent ? `${firstName}'s progress` : 'My progress 🌟'}
          </h2>
          <p className="mt-1 text-sm text-navy-500">
            {isParent
              ? 'Grades, attendance, mastery, and what to practice next — at a glance.'
              : 'Look how far you have come. Keep going!'}
          </p>
        </div>
        {isParent && !loading && (
          <a
            href="#recommendations-queue"
            className={`pill shrink-0 transition hover:brightness-95 ${
              data.pendingCount > 0
                ? 'bg-amber-50 text-amber-800 ring-amber-300'
                : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            }`}
          >
            {data.pendingCount > 0
              ? `⏳ ${data.pendingCount} approval${data.pendingCount === 1 ? '' : 's'} waiting — review`
              : '✓ No approvals waiting'}
          </a>
        )}
      </div>

      {loading ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="animate-soft-pulse rounded-3xl bg-cream-50 px-4 py-6 ring-1 ring-navy-50">
              <div className="mx-auto h-8 w-16 rounded-full bg-navy-100/70" />
              <div className="mx-auto mt-3 h-3 w-24 rounded-full bg-navy-100/50" />
            </div>
          ))}
          <p className="text-sm font-medium text-navy-500 sm:col-span-2 lg:col-span-4">
            {isParent ? `Loading ${firstName}'s progress…` : 'Loading your progress…'}
          </p>
        </div>
      ) : (
        <>
          {/* Headline stats ------------------------------------------------ */}
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-3xl bg-gold-50 px-4 py-5 text-center ring-1 ring-gold-200">
              <p className="font-display text-3xl font-bold text-gold-700">
                {derived.overall === null ? '—' : fmtPct(derived.overall)}
                {derived.overall !== null && (
                  <span className="ml-1.5 text-xl">({letterGrade(derived.overall)})</span>
                )}
              </p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-gold-700">
                {isParent ? 'Overall grade average' : 'My grade average'}
              </p>
              <p className="mt-1 text-xs text-navy-500">
                {data.grades.length === 0
                  ? isParent
                    ? 'No grades yet'
                    : 'Finish practice to earn your first grade'
                  : `${data.grades.length} assignment${data.grades.length === 1 ? '' : 's'} graded`}
              </p>
            </div>

            <div className="rounded-3xl bg-emerald-50 px-4 py-5 text-center ring-1 ring-emerald-100">
              <p className="font-display text-3xl font-bold text-emerald-700">
                {derived.rate === null ? '—' : fmtPct(derived.rate)}
              </p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-emerald-700">
                Attendance
              </p>
              <p className="mt-1 text-xs text-navy-500">
                {derived.attended + derived.absent === 0
                  ? isParent
                    ? 'No school days logged yet'
                    : 'Your school days will show here'
                  : `${derived.attended} day${derived.attended === 1 ? '' : 's'} attended${
                      derived.absent > 0 ? ` · ${derived.absent} absent` : ''
                    }${derived.excused > 0 ? ` · ${derived.excused} excused` : ''}`}
              </p>
            </div>

            <div className="rounded-3xl bg-sky-50 px-4 py-5 text-center ring-1 ring-sky-100">
              <p className="font-display text-3xl font-bold text-sky-700">{derived.mastered}</p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-sky-700">
                {isParent ? 'Skills mastered' : 'Skills I mastered 🏆'}
              </p>
              <p className="mt-1 text-xs text-navy-500">
                {derived.inProgress > 0
                  ? `${derived.inProgress} more in progress`
                  : isParent
                    ? 'Parent-approved mastery'
                    : 'Every star starts with one lesson'}
              </p>
            </div>

            <div className="rounded-3xl bg-royal-600/5 px-4 py-5 text-center ring-1 ring-royal-600/15">
              <p className="font-display text-2xl font-bold leading-9 text-royal-700">
                {student.grade_level ?? (isParent ? 'Grade not set' : 'Ready to learn')}
              </p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-royal-700">
                {isParent ? 'Current learning level' : 'My level'}
              </p>
              <p className="mt-1 text-xs text-navy-500">
                {derived.inProgress > 0
                  ? isParent
                    ? `Working on ${derived.inProgress} skill${derived.inProgress === 1 ? '' : 's'} now`
                    : `Working on ${derived.inProgress} skill${derived.inProgress === 1 ? '' : 's'} right now`
                  : isParent
                    ? 'No skills in progress yet'
                    : 'Pick a lesson below to get started'}
              </p>
            </div>
          </div>

          {/* Subject averages (only when there's more than one subject) ----- */}
          {derived.subjectAverages.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {derived.subjectAverages.map(({ subject, average, count }) => (
                <span
                  key={subject}
                  className={`pill ${SUBJECT_META[subject]?.pill ?? 'bg-navy-50 text-navy-700 ring-navy-100'}`}
                >
                  {SUBJECT_META[subject]?.emoji} {subject} · {fmtPct(average)} ({count})
                </span>
              ))}
            </div>
          )}

          {/* Current learning level detail --------------------------------- */}
          <h3 className="mt-7 text-sm font-bold uppercase tracking-[0.14em] text-navy-400">
            {isParent ? 'Currently learning' : "What I'm learning now"}
          </h3>
          {derived.inProgressBySubject.length === 0 ? (
            <p className="mt-2 text-[15px] text-navy-600">
              {isParent
                ? `No skills in progress for ${firstName} yet — lessons in the AI Teacher will start filling this in.`
                : 'Nothing here yet — start a lesson and your skills will show up here!'}
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {derived.inProgressBySubject.map(([subject, { total, nearMastery }]) => (
                <li key={subject}>
                  <Link
                    to={`/teacher?subject=${encodeURIComponent(subject)}`}
                    className={`pill transition hover:brightness-95 ${
                      SUBJECT_META[subject]?.pill ?? 'bg-navy-50 text-navy-700 ring-navy-100'
                    }`}
                  >
                    {SUBJECT_META[subject]?.emoji} {subject}: {total} skill{total === 1 ? '' : 's'}
                    {nearMastery > 0 && ` · ${nearMastery} near mastery ⭐`}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-7 grid gap-7 lg:grid-cols-2">
            {/* Recent assignments ------------------------------------------- */}
            <div>
              <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-navy-400">
                {isParent ? 'Recent assignments' : 'My recent grades'}
              </h3>
              {derived.recent.length === 0 ? (
                <p className="mt-3 text-[15px] text-navy-600">
                  {isParent
                    ? 'No assignments graded yet. Practice scores post to the gradebook automatically.'
                    : 'No grades yet — finish a lesson practice and your score will show up here.'}
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-navy-50">
                  {derived.recent.map((g) => {
                    const pct = entryPct(g);
                    return (
                      <li key={g.id} className="flex items-center gap-3 py-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                          <IconCheck className="h-4 w-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-navy-900">{g.assignment_name}</p>
                          <p className="text-xs font-medium text-navy-500">
                            {g.subject} · {fmtDate(g.date)}
                          </p>
                        </div>
                        <span className="pill shrink-0 bg-gold-50 text-gold-700 ring-gold-200">
                          {g.score}/{g.points_possible} · {fmtPct(Math.round(pct))} {letterGrade(pct)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Areas needing practice --------------------------------------- */}
            <div>
              <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-navy-400">
                {isParent ? 'Areas needing practice' : 'Practice these to level up 💪'}
              </h3>
              {derived.practiceAreas.length === 0 ? (
                <p className="mt-3 text-[15px] text-navy-600">
                  {isParent
                    ? `Nothing flagged right now — ${firstName}'s recent practice is holding strong.`
                    : 'Nothing to fix right now — your practice is looking strong. Great job! 🎉'}
                </p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {derived.practiceAreas.map((area) => (
                    <li key={area.skillId ?? area.skillName}>
                      <Link
                        to={
                          area.skillId
                            ? `/teacher?skill=${encodeURIComponent(area.skillId)}`
                            : `/teacher?subject=${encodeURIComponent(area.subject)}`
                        }
                        className="group flex items-start gap-3 rounded-2xl px-3 py-3 ring-1 ring-navy-50 transition hover:bg-cream-50 hover:ring-gold-200"
                      >
                        <span className="text-2xl leading-none" aria-hidden="true">
                          {SUBJECT_META[area.subject as Subject]?.emoji ?? '📚'}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-navy-900">
                            {area.skillName}
                          </span>
                          <span className="block text-sm text-navy-500">
                            {isParent
                              ? area.reason
                              : area.lastScorePct !== null
                                ? `You scored ${area.lastScorePct}% last time — practice again and watch it climb!`
                                : "You're almost there — one more practice could finish this skill!"}
                          </span>
                          <span className="mt-0.5 block text-xs font-semibold uppercase tracking-wide text-gold-700">
                            {area.subject}
                            {area.lastScorePct !== null && ` · last score ${area.lastScorePct}%`}
                          </span>
                        </span>
                        <IconArrowRight className="mt-1 h-4 w-4 shrink-0 text-navy-300 transition group-hover:translate-x-0.5 group-hover:text-gold-600" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Approval status ------------------------------------------------ */}
          {isParent ? (
            <div
              className={`mt-7 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3.5 text-sm font-medium ring-1 ${
                data.pendingCount > 0
                  ? 'bg-amber-50 text-amber-900 ring-amber-200'
                  : 'bg-emerald-50 text-emerald-800 ring-emerald-100'
              }`}
            >
              <span className="flex-1">
                {data.pendingCount > 0
                  ? `${data.pendingCount} advancement recommendation${data.pendingCount === 1 ? '' : 's'} waiting for your approval. Nothing advances until you say so.`
                  : `All caught up — no advancement recommendations waiting for ${firstName}.`}
              </span>
              {data.pendingCount > 0 && (
                <a href="#recommendations-queue" className="btn-navy btn-sm shrink-0">
                  Review now
                  <IconArrowRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          ) : (
            data.pendingCount > 0 && (
              <p className="mt-7 rounded-2xl bg-gold-50 px-4 py-3.5 text-center text-[15px] font-semibold text-gold-800 ring-1 ring-gold-200">
                🌟 {data.pendingCount} skill{data.pendingCount === 1 ? ' is' : 's are'} waiting for
                your parent to celebrate with you — you did the hard work!
              </p>
            )
          )}
        </>
      )}
    </section>
  );
}

export default ProgressOverview;
