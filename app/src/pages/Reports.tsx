import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import {
  Avatar,
  EmptyState,
  IconPrinter,
  IconReports,
  IconStudents,
  LoadingState,
  PageHeader,
  ShieldMark,
} from '../components/ui';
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
  type Subject,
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

const SUBJECT_DOTS: Record<Subject, string> = {
  Math: 'bg-indigo-500',
  'Reading / Language Arts': 'bg-rose-500',
  Science: 'bg-teal-500',
  'Social Studies': 'bg-amber-500',
};

const MASTERY_BARS: Record<MasteryLevel, string> = {
  'Not Introduced': 'bg-navy-200',
  Learning: 'bg-gradient-to-t from-sky-500 to-sky-300',
  Practicing: 'bg-gradient-to-t from-amber-500 to-amber-300',
  'Near Mastery': 'bg-gradient-to-t from-gold-600 to-gold-300',
  Mastered: 'bg-gradient-to-t from-emerald-600 to-emerald-400',
};

function inPeriod(dateStr: string, period: Period): boolean {
  const days = PERIODS.find((p) => p.value === period)?.days;
  if (!days) return true;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return new Date(dateStr + 'T00:00:00') >= cutoff;
}

function gradeBadge(pct: number): string {
  if (pct >= 90) return 'bg-emerald-500 text-white';
  if (pct >= 80) return 'bg-teal-500 text-white';
  if (pct >= 70) return 'bg-amber-400 text-navy-950';
  if (pct >= 60) return 'bg-orange-400 text-white';
  return 'bg-rose-500 text-white';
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

  const maxMastery = Math.max(1, ...MASTERY_LEVELS.map((l) => report.masteryCounts[l]));

  return (
    <div>
      <div className="no-print">
        <PageHeader
          eyebrow="Records"
          title="Progress Reports"
          subtitle="Attendance, grade averages, and mastery at a glance. Print this page for your records — PDF export is coming in Phase 2."
        />
      </div>

      {error && <div className="alert-error mt-6">{error}</div>}

      {studentsLoading || loading ? (
        <LoadingState label="Building your report…" />
      ) : students.length === 0 ? (
        <div className="card animate-fade-up mt-8">
          <EmptyState
            icon={<IconStudents className="h-8 w-8" />}
            title="Add a student first"
            actionTo="/students"
            actionLabel="Go to Students"
          >
            Reports are built per child from attendance, grades, and skill mastery. Add a
            student profile and your first report will be ready here.
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Controls ----------------------------------------------------- */}
          <div className="card no-print animate-fade-up mt-8 p-5 sm:p-6" style={{ animationDelay: '80ms' }}>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              <label className="label">
                Student
                <select
                  value={selectedStudent}
                  onChange={(e) => setSelectedStudent(e.target.value)}
                  className="input w-auto min-w-[200px] rounded-full font-semibold"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </label>
              <div className="flex flex-wrap gap-2 pb-0.5">
                {PERIODS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => setPeriod(p.value)}
                    className={`chip-filter ${
                      period === p.value
                        ? 'bg-navy-900 text-white shadow-soft'
                        : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <button onClick={() => window.print()} className="btn-primary ml-auto">
                <IconPrinter className="h-4 w-4" />
                Print report
              </button>
            </div>
          </div>

          {/* Report sheet ------------------------------------------------- */}
          <section className="card animate-fade-up mt-8 overflow-hidden" style={{ animationDelay: '160ms' }}>
            <div className="navy-panel print-exact overflow-hidden px-7 py-8 text-white sm:px-10">
              <div className="relative flex flex-wrap items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <ShieldMark className="h-14 w-14 shrink-0 drop-shadow-[0_6px_16px_rgba(211,161,61,0.45)]" />
                  <div>
                    <div className="font-display text-3xl font-semibold tracking-tight">
                      Valor<span className="gold-text">ship</span>
                      <span className="ml-2.5 font-display text-xl font-medium italic text-navy-100">
                        Progress Report
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.28em] text-gold-300">
                      Learning With Purpose
                    </p>
                  </div>
                </div>
                {student && (
                  <div className="flex items-center gap-3.5 rounded-3xl border border-white/10 bg-white/[0.07] py-2.5 pl-3 pr-5 backdrop-blur-sm">
                    <Avatar firstName={student.first_name} lastName={student.last_name} size="h-11 w-11 text-sm" />
                    <div>
                      <div className="font-display text-lg font-semibold leading-tight">
                        {student.first_name} {student.last_name}
                      </div>
                      <div className="text-[13px] text-navy-200">
                        {student.grade_level ? `${student.grade_level} · ` : ''}
                        {PERIODS.find((p) => p.value === period)?.label} ·{' '}
                        {new Date().toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-7 py-8 sm:px-10">
              {/* Attendance */}
              <h2 className="section-title flex items-center gap-3">
                Attendance
                <span className="gold-rule w-14" aria-hidden="true" />
              </h2>
              {report.attTotal === 0 ? (
                <p className="mt-3 text-navy-600">No attendance recorded in this period.</p>
              ) : (
                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-3xl bg-gradient-to-br from-emerald-50 to-cream-100 p-6 ring-1 ring-inset ring-emerald-100">
                    <div className="font-display text-5xl font-semibold leading-none tracking-tight text-navy-900">
                      {report.attendancePct !== null ? `${report.attendancePct}%` : '—'}
                    </div>
                    <div className="mt-2.5 text-sm font-medium text-navy-600">
                      Attendance rate
                      <span className="block text-xs font-normal text-navy-500">
                        Present + educational activity
                      </span>
                    </div>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-white ring-1 ring-inset ring-emerald-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-700"
                        style={{ width: `${Math.min(report.attendancePct ?? 0, 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="rounded-3xl bg-cream-100 p-6 ring-1 ring-inset ring-navy-50">
                    <div className="font-display text-5xl font-semibold leading-none tracking-tight text-navy-900">
                      {report.attTotal}
                    </div>
                    <div className="mt-2.5 text-sm font-medium text-navy-600">
                      Days recorded
                      <span className="block text-xs font-normal text-navy-500">
                        In the selected period
                      </span>
                    </div>
                  </div>
                  <div className="rounded-3xl bg-cream-100 p-6 ring-1 ring-inset ring-navy-50">
                    {ATTENDANCE_STATUSES.map((s) => (
                      <div key={s} className="flex items-center justify-between py-1 text-sm text-navy-700">
                        <span className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              s === 'Present'
                                ? 'bg-emerald-500'
                                : s === 'Absent'
                                  ? 'bg-rose-500'
                                  : s === 'Excused'
                                    ? 'bg-amber-500'
                                    : 'bg-sky-500'
                            }`}
                          />
                          {s}
                        </span>
                        <span className="font-display text-base font-bold text-navy-900">
                          {report.attCounts[s]}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Grades */}
              <h2 className="section-title mt-10 flex items-center gap-3">
                Grades
                <span className="gold-rule w-14" aria-hidden="true" />
              </h2>
              {report.gradeCount === 0 ? (
                <p className="mt-3 text-navy-600">No grades recorded in this period.</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="data-table min-w-[560px]">
                    <thead>
                      <tr>
                        <th>Subject</th>
                        <th>Entries</th>
                        <th className="w-2/5">Average</th>
                        <th>Letter grade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.subjectAverages.map((s) => (
                        <tr key={s.subject}>
                          <td>
                            <span className="flex items-center gap-2.5 font-semibold text-navy-900">
                              <span className={`h-2 w-2 shrink-0 rounded-full ${SUBJECT_DOTS[s.subject]}`} />
                              {s.subject}
                            </span>
                          </td>
                          <td className="text-navy-600">{s.count}</td>
                          <td>
                            <span className="flex items-center gap-3">
                              <span className="font-display text-lg font-bold text-navy-900">
                                {s.average !== null ? `${s.average}%` : '—'}
                              </span>
                              <span className="h-2 flex-1 overflow-hidden rounded-full bg-navy-50">
                                <span
                                  className="block h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-600 transition-all duration-700"
                                  style={{ width: `${Math.min(s.average ?? 0, 100)}%` }}
                                />
                              </span>
                            </span>
                          </td>
                          <td>
                            {s.average !== null ? (
                              <span className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold ${gradeBadge(s.average)}`}>
                                {letterGrade(s.average)}
                              </span>
                            ) : (
                              <span className="text-navy-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-cream-100/70 font-semibold text-navy-900">
                        <td className="rounded-l-2xl">Overall</td>
                        <td>{report.gradeCount}</td>
                        <td>
                          <span className="font-display text-lg font-bold">
                            {report.overall !== null ? `${report.overall}%` : '—'}
                          </span>
                        </td>
                        <td className="rounded-r-2xl">
                          {report.overall !== null ? (
                            <span className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold ${gradeBadge(report.overall)}`}>
                              {letterGrade(report.overall)}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* Skill mastery */}
              <h2 className="section-title mt-10 flex items-center gap-3">
                Skill mastery
                <span className="gold-rule w-14" aria-hidden="true" />
              </h2>
              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
                {MASTERY_LEVELS.map((level) => (
                  <div
                    key={level}
                    className="flex flex-col items-center rounded-3xl bg-cream-100 px-3 pb-5 pt-6 text-center ring-1 ring-inset ring-navy-50"
                  >
                    <div className="flex h-20 items-end" aria-hidden="true">
                      <div
                        className={`w-9 rounded-t-xl transition-all duration-700 ${MASTERY_BARS[level]}`}
                        style={{
                          height: `${Math.max(10, (report.masteryCounts[level] / maxMastery) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="mt-3 font-display text-3xl font-semibold leading-none text-navy-900">
                      {report.masteryCounts[level]}
                    </div>
                    <div className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-navy-500">
                      {level}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 flex items-start gap-3 rounded-3xl border border-gold-200 bg-gold-50 px-5 py-4">
                <IconReports className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" />
                <p className="text-sm leading-relaxed text-navy-700">
                  Mastery levels are set and approved by the parent. Valorship never advances
                  a student automatically — this report simply reflects the records you've kept.
                </p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
