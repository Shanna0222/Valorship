import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import BreakBanner from '../components/BreakBanner';
import ProgressOverview from '../components/ProgressOverview';
import { BadgeShelf } from '../components/BadgeShelf';
import AskTeacher from '../components/teacher/AskTeacher';
import { generateLesson } from '../lib/lessons';
import { loadVoiceURI } from '../lib/speech';
import {
  Avatar,
  IconArrowRight,
  IconBook,
  IconRewards,
  IconTeacher,
  LoadingState,
  ValorCoin,
} from '../components/ui';
import { normalizeGrade, recommendQueue } from '../lib/teacher';
import {
  doneSkillIdsToday,
  doneTodayFromDeviceLessons,
  doneTodayFromRecords,
  fetchDoneToday,
  mergeDoneToday,
  passedSkillIdsFromSessions,
  type DoneTodayMap,
} from '../lib/todayDone';
import { learningStreak } from '../lib/mastery';
import { calmClearClass, syncCalmClear, useCalmClear } from '../lib/calmClear';
import { BreakButton, VisualSchedule } from '../components/CalmClear';
import StudentMasteryCards from '../components/StudentMasteryCards';
import { SUBJECTS, SUBJECT_META, subjectsForGrade, type AttendanceRecord, type GradebookEntry, type PracticeSession, type Skill, type StudentSkill, type Subject } from '../lib/types';

const SUBJECT_EMOJI: Record<Subject, string> = Object.fromEntries(
  SUBJECTS.map((s) => [s, SUBJECT_META[s].emoji]),
) as Record<Subject, string>;

/**
 * Student Portal home — kid-friendly, read-only progress, big tap targets.
 * The student sees only themselves; switching students happens in the
 * Parent Portal. No grade editing, mastery approval, or admin here.
 */
export default function StudentHome() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading, currentStudent: student } = useStudents();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [studentSkills, setStudentSkills] = useState<StudentSkill[]>([]);
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradebookEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase || !user || !student) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      const [skillsRes, ssRes, sessRes, attRes, gradeRes] = await Promise.all([
        supabase!.from('skills').select('*').order('sort_order'),
        supabase!.from('student_skills').select('*').eq('student_id', student!.id),
        supabase!.from('practice_sessions').select('*').eq('student_id', student!.id)
          .order('created_at', { ascending: false }).limit(500),
        supabase!.from('attendance_records').select('*').eq('student_id', student!.id)
          .order('date', { ascending: false }).limit(1000),
        supabase!.from('gradebook_entries').select('*').eq('student_id', student!.id)
          .order('date', { ascending: false }).limit(500),
      ]);
      if (cancelled) return;
      setSkills((skillsRes.data as Skill[]) ?? []);
      setStudentSkills((ssRes.data as StudentSkill[]) ?? []);
      setSessions(sessRes.error ? [] : ((sessRes.data as PracticeSession[]) ?? []));
      setAttendance(attRes.error ? [] : ((attRes.data as AttendanceRecord[]) ?? []));
      setGrades(gradeRes.error ? [] : ((gradeRes.data as GradebookEntry[]) ?? []));
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [user, student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Subjects finished TODAY (practice session / grade posted / lesson
  // finished) stay marked done for the rest of the day and reset
  // tomorrow. Without this, finishing never changed the mastery level,
  // so the same subject came straight back as "to complete" (Dec 17).
  const [remoteDoneToday, setRemoteDoneToday] = useState<DoneTodayMap>(new Map());
  useEffect(() => {
    if (!student) return;
    let cancelled = false;
    fetchDoneToday(student.id).then((map) => {
      if (!cancelled) setRemoteDoneToday(map);
    });
    return () => {
      cancelled = true;
    };
  }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const doneToday = useMemo(
    () =>
      student
        ? mergeDoneToday(
            doneTodayFromRecords(sessions, grades),
            doneTodayFromDeviceLessons(student.id),
            remoteDoneToday,
          )
        : new Map(),
    [student, sessions, grades, remoteDoneToday],
  );

  const todaysLessons = useMemo(() => {
    if (!student || skills.length === 0) return [];
    const gradeBand = normalizeGrade(student.grade_level);
    const gradeNum = gradeBand === 'Kindergarten' ? 0 : Number(gradeBand.replace('Grade ', ''));
    // Exclude done-today AND already-passed skills: next lesson in a
    // subject is the next skill, never a repeat of a passed lesson.
    const doneIds = new Set([
      ...doneSkillIdsToday(doneToday),
      ...passedSkillIdsFromSessions(sessions),
    ]);
    return subjectsForGrade(gradeNum).map((subject) => {
      const done = doneToday.get(subject);
      const completedSkill = done
        ? skills.find((s) => done.skillIds.has(s.id))
        : undefined;
      return {
        subject,
        done,
        completedSkill,
        // Next skill excludes anything completed today, so a finished
        // subject never points back at the skill she just did.
        next: recommendQueue(skills, studentSkills, subject, gradeBand, 1, doneIds)[0],
      };
    }).filter((entry) => entry.next || entry.done);
  }, [student, skills, studentSkills, doneToday, sessions]);

  const remainingToday = todaysLessons.filter((entry) => !entry.done);

  const calm = useCalmClear(student?.id);
  useEffect(() => { if (student) syncCalmClear(student.id, student.calm_clear); }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const isFriday = new Date().getDay() === 5;
  const streak = useMemo(() => learningStreak(attendance, sessions), [attendance, sessions]);
  // Ask-the-Teacher context for this page: the first of today's lessons
  // (floating button + banner under Today's lessons).
  const askSkill = remainingToday[0]?.next?.skill ?? todaysLessons[0]?.next?.skill ?? null;
  const askContext = student
    ? {
        parentId: user?.id ?? '',
        studentId: student.id,
        studentName: student.first_name,
        skill: askSkill,
        lesson: askSkill ? generateLesson(askSkill, student.first_name) : null,
        question: null,
        mode: 'lesson' as const,
        attempts: 0,
        completed: false,
      }
    : null;

  if (!configured) return <SetupNotice />;
  if (studentsLoading || loading) return <LoadingState label="Loading your portal…" />;

  if (!student) {
    return (
      <div className="card mt-8 p-8 text-center">
        <p className="font-display text-2xl font-semibold text-navy-900">No student yet</p>
        <p className="mt-2 text-navy-600">
          Ask your parent to add a student in the Parent Portal, then come back here.
        </p>
      </div>
    );
  }

  return (
    <div className={`pb-24 sm:pb-20 ${calmClearClass(calm)}`}>
      <BreakBanner studentId={student.id} studentName={student.first_name} showUpcoming />

      {/* Greeting ------------------------------------------------------- */}
      <section className="navy-panel animate-fade-up relative mt-2 overflow-hidden rounded-4xl px-6 py-8 text-white shadow-lift sm:px-10">
        <div className="relative flex flex-wrap items-center gap-5">
          <Avatar firstName={student.first_name} lastName={student.last_name} size="h-20 w-20 text-2xl" />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold-200">
              Student Portal
            </p>
            <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Hi, {student.first_name}! 👋
            </h1>
            <p className="mt-2 text-[15px] text-navy-100">
              {student.grade_level ?? 'Ready to learn'} ·{' '}
              {student.reward_world === 'garage' ? 'The Garage' : 'Avatar Studio'}
            </p>
          </div>
          {!(calm.enabled && calm.hideStreaks) && (
          <div className="flex items-center gap-3 rounded-3xl bg-white/10 px-5 py-4 ring-1 ring-white/20 backdrop-blur-sm">
            <span className="text-4xl" aria-hidden="true">🔥</span>
            <span>
              <span className="block font-display text-3xl font-bold leading-none text-gold-200">
                {streak.current}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wide text-navy-100">
                Day streak{streak.activeToday ? ' ✓' : ''}
              </span>
            </span>
          </div>
          )}
          <div className="flex items-center gap-3 rounded-3xl bg-white/10 px-5 py-4 ring-1 ring-white/20 backdrop-blur-sm">
            <ValorCoin className="h-12 w-12" />
            <span>
              <span className="block font-display text-3xl font-bold leading-none text-gold-200">
                {student.coins ?? 0}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wide text-navy-100">
                Valor Coins
              </span>
            </span>
          </div>
        </div>
      </section>

      {calm.enabled && calm.visualSchedule && (
        <VisualSchedule
          now={remainingToday[0] ? `${remainingToday[0].subject}: ${remainingToday[0].next?.skill.name ?? ''}` : null}
          next={remainingToday[1] ? `${remainingToday[1].subject}: ${remainingToday[1].next?.skill.name ?? ''}` : null}
          done={todaysLessons.filter((e) => e.done).map((e) => e.subject)}
        />
      )}
      {calm.enabled && calm.breakButton && (
        <div className="mt-4 flex justify-center">
          <BreakButton minutes={calm.breakMinutes} showCards={calm.sensoryCards} />
        </div>
      )}

      {/* ✅💪🎯 Centerpiece: know / practicing / learning next ------------- */}
      <StudentMasteryCards
        studentFirstName={student.first_name}
        gradeLevel={student.grade_level}
        skills={skills}
        studentSkills={studentSkills}
        sessions={sessions}
        grades={grades}
      />

      {/* Today's lessons -------------------------------------------------- */}
      <section className="animate-fade-up mt-8" style={{ animationDelay: '80ms' }}>
        <h2 className="section-title flex items-center gap-2">
          <IconTeacher className="h-6 w-6 text-gold-600" /> Today's lessons
        </h2>
        <p className="mt-1 text-sm text-navy-500">
          Your teacher teaches first, then you practice what you learned.
          {todaysLessons.length > 0 && remainingToday.length === 0
            ? ' 🎉 All done for today — great work!'
            : remainingToday.length < todaysLessons.length
              ? ` ${remainingToday.length} left today.`
              : ''}
        </p>
        {askContext && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-3xl border-2 border-dashed border-gold-300 bg-gold-50/70 px-5 py-4">
            <p className="min-w-[200px] flex-1 text-[16px] font-semibold leading-relaxed text-navy-800">
              Confused about anything, {student.first_name}? Raise your hand — tap the gold
              button and ask your teacher. It stays in the corner of your screen, too.
            </p>
            <AskTeacher voiceURI={loadVoiceURI()} context={askContext} />
          </div>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(calm.enabled && calm.twoChoices && !showAllSubjects ? todaysLessons.slice(0, 2) : todaysLessons).map(({ subject, next, done, completedSkill }) =>
            done ? (
              <div
                key={subject}
                className="card block border-2 border-emerald-200 bg-emerald-50/60 p-6"
                aria-label={`${subject} done today`}
              >
                <div className="flex items-start gap-4">
                  <span className="text-4xl" aria-hidden="true">✅</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">
                      {subject} · Done today
                    </p>
                    <p className="mt-1 font-display text-xl font-semibold leading-snug text-navy-900">
                      {completedSkill ? completedSkill.name : `${subject} finished`}
                    </p>
                    <p className="mt-1 text-sm text-navy-500">
                      {done.evidence}. This subject is finished for today
                      {next ? ` — next time: ${next.skill.name}.` : '.'}
                    </p>
                  </div>
                </div>
                <Link
                  to={`/teacher?subject=${encodeURIComponent(subject)}`}
                  className="btn-ghost mt-5 w-full justify-center py-3 text-base"
                >
                  <IconBook className="h-5 w-5" /> Review again (optional)
                </Link>
              </div>
            ) : (
              <Link
                key={subject}
                to={`/teacher?subject=${encodeURIComponent(subject)}`}
                className="card card-hover group block p-6"
              >
                <div className="flex items-start gap-4">
                  <span className="text-4xl" aria-hidden="true">{SUBJECT_EMOJI[subject]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-700">
                      {subject}
                    </p>
                    <p className="mt-1 font-display text-xl font-semibold leading-snug text-navy-900">
                      {next!.skill.name}
                    </p>
                    <p className="mt-1 text-sm text-navy-500">{next!.reason}</p>
                  </div>
                </div>
                <span className="btn-primary mt-5 w-full justify-center py-3 text-base">
                  <IconBook className="h-5 w-5" /> Start lesson
                  <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ),
          )}
        </div>
        {calm.enabled && calm.twoChoices && todaysLessons.length > 2 && (
          <div className="mt-4 text-center">
            <p className="text-[16px] font-semibold text-navy-700">
              {showAllSubjects ? 'Here are all of today’s subjects.' : 'Pick one of these two to start. The others will wait.'}
            </p>
            <button type="button" onClick={() => setShowAllSubjects((v) => !v)}
              className="btn-ghost mt-2 min-h-[52px] px-6 py-3 text-[16px]">
              {showAllSubjects ? 'Show only 2 choices' : 'Show all subjects'}
            </button>
          </div>
        )}
      </section>

      {/* Big shortcuts ------------------------------------------------------ */}
      <section className="animate-fade-up mt-8 grid gap-4 sm:grid-cols-3" style={{ animationDelay: '160ms' }}>
        <Link to="/teacher?tab=multiplication" className="card card-hover block p-6 text-center">
          <span className="text-4xl" aria-hidden="true">✖️</span>
          <p className="mt-2 font-display text-xl font-semibold text-navy-900">Multiplication</p>
          <p className="mt-1 text-sm text-navy-500">Table, practice & drawing board</p>
        </Link>
        <Link
          to="/teacher?tab=friday"
          className={`card card-hover block p-6 text-center ${isFriday ? 'ring-4 ring-gold-300' : ''}`}
        >
          <span className="text-4xl" aria-hidden="true">📝</span>
          <p className="mt-2 font-display text-xl font-semibold text-navy-900">
            Friday Test{isFriday ? ' — today!' : ''}
          </p>
          <p className="mt-1 text-sm text-navy-500">On what you learned this week</p>
        </Link>
        <Link to="/rewards" className="card card-hover block p-6 text-center">
          <IconRewards className="mx-auto h-10 w-10 text-gold-600" />
          <p className="mt-2 font-display text-xl font-semibold text-navy-900">
            {student.reward_world === 'garage' ? 'My Garage' : 'Avatar Studio'}
          </p>
          <p className="mt-1 text-sm text-navy-500">Spend your Valor Coins</p>
        </Link>
      </section>

      {/* My progress (read-only) + badges ------------------------------- */}
      <ProgressOverview student={student} variant="student" skills={skills} />
      {(student.lifetime_coins ?? 0) > 0 && (
        <p className="mt-4 text-center text-sm font-semibold text-navy-500">
          🪙 {student.lifetime_coins} Valor Coins earned all-time — nice work!
        </p>
      )}
      <BadgeShelf student={student} />

      {students.length > 1 && (
        <p className="mt-6 text-center text-sm text-navy-400">
          This is {student.first_name}'s portal. A parent can switch students in the Parent Portal.
        </p>
      )}

      {/* Floating Ask the Teacher lives in Layout (always visible here). */}
    </div>
  );
}
