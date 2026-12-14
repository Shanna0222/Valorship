import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import SetupNotice from '../components/SetupNotice';
import type { Student } from '../lib/types';

interface Stats {
  students: number;
  attendanceDays: number;
  gradeEntries: number;
  masteredSkills: number;
}

export default function Dashboard() {
  const { user, configured } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    async function load() {
      const [studentsRes, attendanceRes, gradesRes, masteredRes] = await Promise.all([
        supabase!.from('students').select('*').order('created_at'),
        supabase!.from('attendance_records').select('id', { count: 'exact', head: true }),
        supabase!.from('gradebook_entries').select('id', { count: 'exact', head: true }),
        supabase!
          .from('student_skills')
          .select('id', { count: 'exact', head: true })
          .eq('level', 'Mastered'),
      ]);
      if (cancelled) return;
      const firstError =
        studentsRes.error ?? attendanceRes.error ?? gradesRes.error ?? masteredRes.error;
      if (firstError) setError(firstError.message);
      setStudents((studentsRes.data as Student[]) ?? []);
      setStats({
        students: studentsRes.data?.length ?? 0,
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
    { label: 'Students', value: stats?.students ?? 0, to: '/students', hint: 'Profiles you manage' },
    { label: 'Attendance days logged', value: stats?.attendanceDays ?? 0, to: '/attendance', hint: 'Across all students' },
    { label: 'Gradebook entries', value: stats?.gradeEntries ?? 0, to: '/gradebook', hint: 'Assignments graded' },
    { label: 'Skills mastered', value: stats?.masteredSkills ?? 0, to: '/skills', hint: 'Parent-approved mastery' },
  ];

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-navy-900">Dashboard</h1>
      <p className="mt-1 text-navy-600">
        Your homeschool at a glance. You approve every advancement — Valorship just keeps
        the records straight.
      </p>

      {error && (
        <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      {loading ? (
        <p className="mt-8 text-navy-600">Loading your dashboard…</p>
      ) : (
        <>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card) => (
              <Link
                key={card.label}
                to={card.to}
                className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
              >
                <div className="text-4xl font-bold text-navy-900">{card.value}</div>
                <div className="mt-1 font-medium text-navy-800">{card.label}</div>
                <div className="text-sm text-navy-500">{card.hint}</div>
                <div className="mt-3 h-1 w-10 rounded bg-gold-500" />
              </Link>
            ))}
          </div>

          <section className="mt-10 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-navy-900">Your students</h2>
              <Link to="/students" className="text-sm font-semibold text-gold-600 hover:underline">
                Manage students
              </Link>
            </div>
            {students.length === 0 ? (
              <p className="mt-3 text-navy-600">
                No student profiles yet.{' '}
                <Link to="/students" className="font-semibold text-gold-600 hover:underline">
                  Add your first student
                </Link>{' '}
                to get started.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-navy-50">
                {students.map((s) => (
                  <li key={s.id} className="flex items-center justify-between py-3">
                    <span className="font-medium text-navy-900">
                      {s.first_name} {s.last_name}
                    </span>
                    <span className="text-sm text-navy-500">{s.grade_level ?? 'Grade not set'}</span>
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
