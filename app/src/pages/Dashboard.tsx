import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import {
  Avatar,
  EmptyState,
  IconArrowRight,
  IconCalendar,
  IconGradebook,
  IconSkills,
  IconStudents,
  LoadingState,
} from '../components/ui';
import BreakBanner from '../components/BreakBanner';
import ProgressOverview from '../components/ProgressOverview';
import { RecommendationsQueue } from '../components/RecommendationsQueue';
import { BadgeShelf } from '../components/BadgeShelf';
import RecentTeacherQuestions from '../components/RecentTeacherQuestions';
import MasteryEngine from '../components/MasteryEngine';
import RecentAnswerDrawings from '../components/AnswerDrawings';
import type { Skill } from '../lib/types';

interface Stats {
  students: number;
  attendanceDays: number;
  gradeEntries: number;
  masteredSkills: number;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard() {
  const { user, configured } = useAuth();
  const { students, selectedStudent, selectStudent, currentStudent } = useStudents();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  // Bumped when a recommendation is decided so the progress overview
  // (mastered count, pending approvals) refetches.
  const [progressRefresh, setProgressRefresh] = useState(0);

  useEffect(() => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      const [attendanceRes, gradesRes, masteredRes, skillsRes] = await Promise.all([
        supabase!.from('attendance_records').select('id', { count: 'exact', head: true }),
        supabase!.from('gradebook_entries').select('id', { count: 'exact', head: true }),
        supabase!
          .from('student_skills')
          .select('id', { count: 'exact', head: true })
          .eq('level', 'Mastered'),
        supabase!.from('skills').select('*').order('sort_order'),
      ]);
      if (cancelled) return;
      // Skills feed the approval queue + progress overview; a failure here
      // just leaves them empty rather than breaking the dashboard.
      setSkills((skillsRes.data as Skill[]) ?? []);
      const firstError =
        attendanceRes.error ?? gradesRes.error ?? masteredRes.error;
      if (firstError) setError(firstError.message);
      setStats({
        students: 0,
        attendanceDays: attendanceRes.count ?? 0,
        gradeEntries: gradesRes.count ?? 0,
        masteredSkills: masteredRes.count ?? 0,
      });
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!configured) return <SetupNotice />;

  const cards = [
    {
      label: 'Students',
      value: students.length,
      to: '/students',
      hint: 'Profiles you manage',
      Icon: IconStudents,
      tint: 'bg-royal-600/10 text-royal-700 ring-royal-600/15',
    },
    {
      label: 'Attendance days',
      value: stats?.attendanceDays ?? 0,
      to: '/attendance',
      hint: 'Logged across all students',
      Icon: IconCalendar,
      tint: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20',
    },
    {
      label: 'Gradebook entries',
      value: stats?.gradeEntries ?? 0,
      to: '/gradebook',
      hint: 'Assignments graded',
      Icon: IconGradebook,
      tint: 'bg-sky-500/10 text-sky-700 ring-sky-500/20',
    },
    {
      label: 'Skills mastered',
      value: stats?.masteredSkills ?? 0,
      to: '/skills',
      hint: 'Parent-approved mastery',
      Icon: IconSkills,
      tint: 'bg-gold-500/15 text-gold-700 ring-gold-500/25',
    },
  ];

  const today = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div>
      {/* Hero band -------------------------------------------------------- */}
      <section className="navy-panel animate-fade-up overflow-hidden rounded-4xl px-7 py-9 text-white shadow-lift sm:px-10 sm:py-11">
        <div className="relative max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold-300">
            {today}
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            {greeting()}, <span className="gold-text italic">teacher.</span>
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-navy-100">
            Your homeschool at a glance. You approve every advancement — Valorship just
            keeps the records straight, so you can keep your eyes on your kids.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/attendance" className="btn-primary">
              <IconCalendar className="h-4 w-4" />
              Log today's attendance
            </Link>
            <Link
              to="/skills"
              className="btn border border-white/25 bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              Review skill mastery
              <IconArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {error && <div className="alert-error mt-6">{error}</div>}
      <BreakBanner showUpcoming />

      {loading ? (
        <LoadingState label="Loading your dashboard…" />
      ) : (
        <>
          {/* Stat cards --------------------------------------------------- */}
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card, i) => (
              <Link
                key={card.label}
                to={card.to}
                className="card card-hover animate-fade-up group p-6"
                style={{ animationDelay: `${80 + i * 70}ms` }}
              >
                <div className="flex items-start justify-between">
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ring-inset ${card.tint}`}
                  >
                    <card.Icon className="h-6 w-6" />
                  </span>
                  <IconArrowRight className="h-4 w-4 text-navy-300 transition duration-200 group-hover:translate-x-1 group-hover:text-gold-600" />
                </div>
                <div className="mt-5 font-display text-[2.6rem] font-semibold leading-none tracking-tight text-navy-900">
                  {card.value}
                </div>
                <div className="mt-2 font-semibold text-navy-800">{card.label}</div>
                <div className="mt-0.5 text-sm text-navy-500">{card.hint}</div>
                <div className="gold-rule mt-4 w-10 transition-all duration-300 group-hover:w-16" />
              </Link>
            ))}
          </div>

          {/* Selected student's progress + approvals ----------------------- */}
          {currentStudent && (
            <>
              <ProgressOverview
                student={currentStudent}
                variant="parent"
                skills={skills}
                refreshKey={progressRefresh}
              />
              <MasteryEngine student={currentStudent} skills={skills} refreshKey={progressRefresh} />
              <div id="recommendations-queue" className="scroll-mt-24">
                <RecommendationsQueue
                  student={currentStudent}
                  skills={skills}
                  onDecided={() => setProgressRefresh((n) => n + 1)}
                />
              </div>
              <BadgeShelf student={currentStudent} compact />
              <RecentTeacherQuestions student={currentStudent} compact />
              <RecentAnswerDrawings student={currentStudent} compact />
            </>
          )}

          {/* Students ----------------------------------------------------- */}
          <section
            className="card animate-fade-up mt-8 overflow-hidden"
            style={{ animationDelay: '380ms' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-50 px-6 py-5 sm:px-8">
              <div>
                <h2 className="section-title">Your students</h2>
                <p className="mt-0.5 text-sm text-navy-500">
                  The learners at the heart of it all.
                </p>
              </div>
              <Link to="/students" className="btn-ghost btn-sm">
                Manage students
                <IconArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {students.length === 0 ? (
              <EmptyState
                icon={<IconStudents className="h-8 w-8" />}
                title="No student profiles yet"
                actionTo="/students"
                actionLabel="Add your first student"
              >
                Add each child you homeschool and Valorship will keep their attendance,
                grades, and skill mastery organized from day one.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-navy-50 px-3 py-2 sm:px-5">
                {students.map((s) => (
                  <li
                    key={s.id}
                    className="flex items-center gap-4 rounded-2xl px-3 py-3.5 transition-colors hover:bg-cream-50"
                  >
                    <Avatar firstName={s.first_name} lastName={s.last_name} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-navy-900">
                        {s.first_name} {s.last_name}
                      </div>
                      <div className="text-sm text-navy-500">
                        {s.notes ? s.notes : 'Ready for a great school day'}
                      </div>
                    </div>
                    <span className="pill shrink-0 bg-gold-50 text-gold-700 ring-gold-200">
                      {s.grade_level ?? 'Grade not set'}
                    </span>
                    {s.id === selectedStudent ? (
                      <span className="pill shrink-0 bg-emerald-50 text-emerald-700 ring-emerald-200">
                        ✓ Current student
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => selectStudent(s.id)}
                        className="btn-navy btn-sm shrink-0"
                      >
                        Switch to {s.first_name}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
