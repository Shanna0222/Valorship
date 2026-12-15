import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import BreakBanner from '../components/BreakBanner';
import {
  Avatar,
  IconArrowRight,
  IconBook,
  IconCheck,
  IconRewards,
  IconSparkle,
  IconTeacher,
  LoadingState,
  ValorCoin,
} from '../components/ui';
import { normalizeGrade, recommendQueue } from '../lib/teacher';
import { SUBJECTS, SUBJECT_META, subjectsForGrade, percentage, type GradebookEntry, type Skill, type StudentSkill, type Subject } from '../lib/types';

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
  const [grades, setGrades] = useState<GradebookEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase || !user || !student) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      const [skillsRes, ssRes, gradesRes] = await Promise.all([
        supabase!.from('skills').select('*').order('sort_order'),
        supabase!.from('student_skills').select('*').eq('student_id', student!.id),
        supabase!
          .from('gradebook_entries')
          .select('*')
          .eq('student_id', student!.id)
          .order('date', { ascending: false })
          .limit(5),
      ]);
      if (cancelled) return;
      setSkills((skillsRes.data as Skill[]) ?? []);
      setStudentSkills((ssRes.data as StudentSkill[]) ?? []);
      setGrades((gradesRes.data as GradebookEntry[]) ?? []);
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [user, student?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const todaysLessons = useMemo(() => {
    if (!student || skills.length === 0) return [];
    const gradeBand = normalizeGrade(student.grade_level);
    const gradeNum = gradeBand === 'Kindergarten' ? 0 : Number(gradeBand.replace('Grade ', ''));
    return subjectsForGrade(gradeNum).map((subject) => ({
      subject,
      next: recommendQueue(skills, studentSkills, subject, gradeBand, 1)[0],
    })).filter((entry) => entry.next);
  }, [student, skills, studentSkills]);

  const masteredCount = studentSkills.filter((ss) => ss.level === 'Mastered').length;
  const inProgressCount = studentSkills.filter((ss) =>
    ['Learning', 'Practicing', 'Near Mastery'].includes(ss.level),
  ).length;
  const isFriday = new Date().getDay() === 5;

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
    <div>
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

      {/* Today's lessons -------------------------------------------------- */}
      <section className="animate-fade-up mt-8" style={{ animationDelay: '80ms' }}>
        <h2 className="section-title flex items-center gap-2">
          <IconTeacher className="h-6 w-6 text-gold-600" /> Today's lessons
        </h2>
        <p className="mt-1 text-sm text-navy-500">
          Your teacher teaches first, then you practice what you learned.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {todaysLessons.map(({ subject, next }) => (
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
                    {next.skill.name}
                  </p>
                  <p className="mt-1 text-sm text-navy-500">{next.reason}</p>
                </div>
              </div>
              <span className="btn-primary mt-5 w-full justify-center py-3 text-base">
                <IconBook className="h-5 w-5" /> Start lesson
                <IconArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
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

      {/* My progress (read-only) ------------------------------------------- */}
      <section className="card animate-fade-up mt-8 p-6 sm:p-8" style={{ animationDelay: '240ms' }}>
        <h2 className="section-title flex items-center gap-2">
          <IconSparkle className="h-6 w-6 text-gold-600" /> My progress
        </h2>
        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-3xl bg-emerald-50 px-3 py-5 ring-1 ring-emerald-100">
            <p className="font-display text-3xl font-bold text-emerald-700">{masteredCount}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-emerald-700">
              Skills mastered
            </p>
          </div>
          <div className="rounded-3xl bg-sky-50 px-3 py-5 ring-1 ring-sky-100">
            <p className="font-display text-3xl font-bold text-sky-700">{inProgressCount}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-sky-700">
              In progress
            </p>
          </div>
          <div className="rounded-3xl bg-gold-50 px-3 py-5 ring-1 ring-gold-200">
            <p className="font-display text-3xl font-bold text-gold-700">{student.lifetime_coins ?? 0}</p>
            <p className="mt-1 text-xs font-bold uppercase tracking-wide text-gold-700">
              Coins earned all-time
            </p>
          </div>
        </div>

        <h3 className="mt-7 text-sm font-bold uppercase tracking-[0.14em] text-navy-400">
          Recent grades
        </h3>
        {grades.length === 0 ? (
          <p className="mt-3 text-[15px] text-navy-600">
            No grades yet — finish a lesson practice and your score will show up here.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-navy-50">
            {grades.map((g) => {
              const pct = percentage(Number(g.score), Number(g.points_possible));
              return (
                <li key={g.id} className="flex items-center gap-3 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
                    <IconCheck className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-navy-900">{g.assignment_name}</p>
                    <p className="text-xs font-medium text-navy-500">
                      {g.subject} · {g.date}
                    </p>
                  </div>
                  <span className="pill shrink-0 bg-gold-50 text-gold-700 ring-gold-200">
                    {g.score}/{g.points_possible} · {Math.round(pct)}%
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-5 text-sm text-navy-500">
          Grades post by themselves when you finish practice. Ask your parent to mark a skill
          Mastered when you're ready. 💛
        </p>
      </section>

      {students.length > 1 && (
        <p className="mt-6 text-center text-sm text-navy-400">
          This is {student.first_name}'s portal. A parent can switch students in the Parent Portal.
        </p>
      )}
    </div>
  );
}
