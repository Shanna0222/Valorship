import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import {
  ATTENDANCE_STATUSES,
  MASTERY_LEVELS,
  SUBJECTS,
  letterGrade,
  percentage,
  type AttendanceRecord,
  type GradebookEntry,
  type MasteryLevel,
  type StudentSkill,
} from '../lib/types';

type Period = 'all' | 'week' | 'month' | 'nine-weeks' | 'semester' | 'year';

const PERIODS: { value: Period; label: string; days: number | null }[] = [
  { value: 'week', label: 'This week', days: 7 },
  { value: 'month', label: 'This month', days: 30 },
  { value: 'nine-weeks', label: 'Nine weeks', days: 63 },
  { value: 'semester', label: 'Semester', days: 126 },
  { value: 'year', label: 'School year', days: 365 },
  { value: 'all', label: 'All time', days: null },
];

function inPeriod(dateStr: string, period: Period): boolean {
  const days = PERIODS.find((p) => p.value === period)?.days;
  if (!days) return true;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return new Date(dateStr + 'T00:00:00') >= cutoff;
}

export default function Reports() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading } = useStudents();
  const [selectedStudent, setSelectedStudent] = useState('');
  const [period, setPeriod] = useState<Period>('nine-weeks');
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradebookEntry[]>([]);
  const [studentSkills, setStudentSkills] = useState<StudentSkill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedStudent && students.length > 0) setSelectedStudent(students[0].id);
  }, [students, selectedStudent]);

  const reload = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [attRes, gradeRes, skillRes] = await Promise.all([
      supabase.from('attendance_records').select('*').order('date'),
      supabase.from('gradebook_entries').select('*').order('date'),
      supabase.from('student_skills').select('*'),
    ]);
    const firstError = attRes.error ?? gradeRes.error ?? skillRes.error;
    if (firstError) setError(firstError.message);
    setAttendance((attRes.data as AttendanceRecord[]) ?? []);
    setGrades((gradeRes.data as GradebookEntry[]) ?? []);
    setStudentSkills((skillRes.data as StudentSkill[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  const student = students.find((s) => s.id === selectedStudent);

  const report = useMemo(() => {
    const att = attendance.filter((r) => r.student_id === selectedStudent && inPeriod(r.date, period));
    const attCounts = Object.fromEntries(ATTENDANCE_STATUSES.map((s) => [s, 0])) as Record<string, number>;
    att.forEach((r) => {
      attCounts[r.status] += 1;
    });
    const attended = attCounts['Present'] + attCounts['Educational Activity'];
    const attendancePct = att.length ? Math.round((attended / att.length) * 1000) / 10 : null;

    const gr = grades.filter((e) => e.student_id === selectedStudent && inPeriod(e.date, period));
    const subjectAverages = SUBJECTS.map((subject) => {
      const rows = gr.filter((e) => e.subject === subject);
      const average = rows.length
        ? Math.round(
            (rows.reduce((sum, e) => sum + percentage(Number(e.score), Number(e.points_possible)), 0) /
              rows.length) *
              10,
          ) / 10
        : null;
      return { subject, average, count: rows.length };
    });
    const overall = gr.length
      ? Math.round(
          (gr.reduce((sum, e) => sum + percentage(Number(e.score), Number(e.points_possible)), 0) /
            gr.length) *
            10,
        ) / 10
      : null;

    const masteryCounts = Object.fromEntries(MASTERY_LEVELS.map((l) => [l, 0])) as Record<MasteryLevel, number>;
    studentSkills
      .filter((ss) => ss.student_id === selectedStudent)
      .forEach((ss) => {
        masteryCounts[ss.level] += 1;
      });

    return { attCounts, attTotal: att.length, attendancePct, subjectAverages, overall, gradeCount: gr.length, masteryCounts };
  }, [attendance, grades, studentSkills, selectedStudent, period]);

  if (!configured) return <SetupNotice />;

  return (
    <div>
      <div className="no-print">
        <h1 className="font-serif text-3xl font-bold text-navy-900">Progress Reports</h1>
        <p className="mt-1 text-navy-600">
          Attendance, grade averages, and mastery at a glance. Print this page for your records —
          PDF export is coming in Phase 2.
        </p>
      </div>

      {error && <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {studentsLoading || loading ? (
        <p className="mt-8 text-navy-600">Loading…</p>
      ) : students.length === 0 ? (
        <p className="mt-8 rounded-xl border border-navy-100 bg-white p-6 text-navy-600">
          Add a student first on the Students page, then come back for reports.
        </p>
      ) : (
        <>
          <div className="no-print mt-8 flex flex-wrap items-end gap-4">
            <label className="block text-sm font-medium text-navy-700">
              Student
              <select
                value={selectedStudent}
                onChange={(e) => setSelectedStudent(e.target.value)}
                className="mt-1 block rounded-lg border border-navy-200 px-3 py-2"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => setPeriod(p.value)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                    period === p.value
                      ? 'bg-navy-800 text-white'
                      : 'border border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => window.print()}
              className="rounded-lg bg-gold-500 px-4 py-2 font-semibold text-navy-900 hover:bg-gold-400"
            >
              Print report
            </button>
          </div>

          <section className="mt-8 rounded-2xl border border-navy-100 bg-white p-8 shadow-sm">
            <div className="border-b-2 border-gold-500 pb-4">
              <div className="font-serif text-2xl font-bold text-navy-900">
                Valor<span className="text-gold-600">ship</span> Progress Report
              </div>
              <div className="mt-1 text-navy-600">
                {student ? `${student.first_name} ${student.last_name}` : ''}
                {student?.grade_level ? ` · ${student.grade_level}` : ''} ·{' '}
                {PERIODS.find((p) => p.value === period)?.label} ·{' '}
                {new Date().toLocaleDateString()}
              </div>
            </div>

            <h2 className="mt-6 font-serif text-xl font-bold text-navy-900">Attendance</h2>
            {report.attTotal === 0 ? (
              <p className="mt-2 text-navy-600">No attendance recorded in this period.</p>
            ) : (
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-navy-50 p-4">
                  <div className="text-3xl font-bold text-navy-900">
                    {report.attendancePct !== null ? `${report.attendancePct}%` : '—'}
                  </div>
                  <div className="text-sm text-navy-600">Attendance rate (present + educational activity)</div>
                </div>
                <div className="rounded-xl bg-navy-50 p-4">
                  <div className="text-3xl font-bold text-navy-900">{report.attTotal}</div>
                  <div className="text-sm text-navy-600">Days recorded</div>
                </div>
                <div className="rounded-xl bg-navy-50 p-4 text-sm text-navy-700">
                  {ATTENDANCE_STATUSES.map((s) => (
                    <div key={s} className="flex justify-between py-0.5">
                      <span>{s}</span>
                      <span className="font-semibold">{report.attCounts[s]}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <h2 className="mt-8 font-serif text-xl font-bold text-navy-900">Grades</h2>
            {report.gradeCount === 0 ? (
              <p className="mt-2 text-navy-600">No grades recorded in this period.</p>
            ) : (
              <table className="mt-3 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-navy-100 text-navy-500">
                    <th className="py-2 pr-4 font-medium">Subject</th>
                    <th className="py-2 pr-4 font-medium">Entries</th>
                    <th className="py-2 pr-4 font-medium">Average</th>
                    <th className="py-2 font-medium">Letter grade</th>
                  </tr>
                </thead>
                <tbody>
                  {report.subjectAverages.map((s) => (
                    <tr key={s.subject} className="border-b border-navy-50">
                      <td className="py-2 pr-4 font-medium text-navy-900">{s.subject}</td>
                      <td className="py-2 pr-4">{s.count}</td>
                      <td className="py-2 pr-4">{s.average !== null ? `${s.average}%` : '—'}</td>
                      <td className="py-2 font-semibold">{s.average !== null ? letterGrade(s.average) : '—'}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold text-navy-900">
                    <td className="py-2 pr-4">Overall</td>
                    <td className="py-2 pr-4">{report.gradeCount}</td>
                    <td className="py-2 pr-4">{report.overall !== null ? `${report.overall}%` : '—'}</td>
                    <td className="py-2">{report.overall !== null ? letterGrade(report.overall) : '—'}</td>
                  </tr>
                </tbody>
              </table>
            )}

            <h2 className="mt-8 font-serif text-xl font-bold text-navy-900">Skill mastery</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-5">
              {MASTERY_LEVELS.map((level) => (
                <div key={level} className="rounded-xl bg-navy-50 p-4 text-center">
                  <div className="text-3xl font-bold text-navy-900">{report.masteryCounts[level]}</div>
                  <div className="mt-1 text-xs font-medium text-navy-600">{level}</div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-navy-500">
              Mastery levels are set and approved by the parent. Valorship never advances a
              student automatically.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
