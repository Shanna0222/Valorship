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
  ATTENDED_STATUSES,
  MASTERY_LEVELS,
  SUBJECTS,
  SUBJECT_META,
  letterGrade,
  percentage,
  type AttendanceRecord,
  type GradebookEntry,
  type MasteryLevel,
  type PracticeSession,
  type Skill,
  type StudentBadge,
  type StudentSkill,
  type Subject,
} from '../lib/types';
import {
  QUARTER_HELP,
  areasNeedingPractice,
  attendanceRate,
  averagePct,
  averagesByQuarter,
  averagesBySchoolYear,
  averagesBySemester,
  averagesBySubject,
  schoolPeriodOf,
  type PeriodAverage,
  type SubjectAverage,
} from '../lib/progress';
import { BADGE_DEFS, fetchBadges } from '../lib/badges';

/* ---------------------------------------------------------------------------
   Reports (P6). Seven printable report types built from the same records:
   attendance, gradebook, skill mastery, practice evidence, and badges.
   Print / "Save as PDF" both go through window.print() — the print CSS
   below (plus the global .no-print rules) leaves only the report sheet.
--------------------------------------------------------------------------- */

type ReportType =
  | 'progress'
  | 'report-card'
  | 'attendance'
  | 'mastery'
  | 'conference'
  | 'portfolio'
  | 'end-of-year';

const REPORT_TYPES: { value: ReportType; label: string; emoji: string; blurb: string }[] = [
  { value: 'progress', label: 'Progress Report', emoji: '📈', blurb: 'Attendance, grades, and mastery at a glance.' },
  { value: 'report-card', label: 'Report Card', emoji: '🎓', blurb: 'Subject grades by quarter, semester, or year.' },
  { value: 'attendance', label: 'Attendance Report', emoji: '📅', blurb: 'Days by status, rate, and the full day list.' },
  { value: 'mastery', label: 'Skill Mastery Report', emoji: '⭐', blurb: 'Mastered and in-progress skills by subject.' },
  { value: 'conference', label: 'Parent Conference Report', emoji: '🤝', blurb: 'Summary, practice areas, recent work, notes lines.' },
  { value: 'portfolio', label: 'Homeschool Portfolio Report', emoji: '🗂️', blurb: 'School-year summary with badges and work samples.' },
  { value: 'end-of-year', label: 'End-of-Year Report', emoji: '🏁', blurb: 'Final school-year record: grades, attendance, mastery, badges.' },
];

type Period = 'all' | 'week' | 'month' | 'nine-weeks' | 'semester' | 'year';

const PERIODS: { value: Period; label: string; days: number | null }[] = [
  { value: 'week', label: 'This week', days: 7 },
  { value: 'month', label: 'This month', days: 30 },
  { value: 'nine-weeks', label: 'Nine weeks', days: 63 },
  { value: 'semester', label: 'Semester', days: 126 },
  { value: 'year', label: 'School year', days: 365 },
  { value: 'all', label: 'All time', days: null },
];

type Granularity = 'quarter' | 'semester' | 'year';

const SUBJECT_DOTS: Record<Subject, string> = Object.fromEntries(
  SUBJECTS.map((s) => [s, SUBJECT_META[s].dot]),
) as Record<Subject, string>;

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

function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function todayStr(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`;
}

/* School-period keys for the Report Card / Portfolio selectors ------------- */

function periodKeyOf(dateStr: string, granularity: Granularity): string {
  const period = schoolPeriodOf(dateStr);
  if (granularity === 'year') return period.schoolYear;
  if (granularity === 'semester') return `${period.schoolYear}|S${period.semester}`;
  return `${period.schoolYear}|Q${period.quarter}`;
}

function periodLabelOf(key: string, granularity: Granularity): string {
  if (granularity === 'year') return `School year ${key}`;
  const [schoolYear, part] = key.split('|');
  if (part === 'Qsummer' || part === 'Ssummer') return `Summer · ${schoolYear}`;
  if (granularity === 'semester') return `Semester ${part.slice(1)} · ${schoolYear}`;
  return `Quarter ${part.slice(1)} · ${schoolYear}`;
}

function periodOrder(key: string): number {
  const [schoolYear, part] = key.split('|');
  const startYear = Number(schoolYear.slice(0, 4)) || 0;
  if (!part) return startYear * 10;
  const suffix = part.slice(1);
  const rank = suffix === 'summer' ? 5 : Number(suffix) || 0;
  return startYear * 10 + rank;
}

/** Selectable periods from the student's records, plus the current one. */
function periodOptions(dates: string[], granularity: Granularity): { key: string; label: string }[] {
  const keys = new Set<string>([periodKeyOf(todayStr(), granularity)]);
  dates.forEach((date) => keys.add(periodKeyOf(date, granularity)));
  return [...keys]
    .sort((a, b) => periodOrder(a) - periodOrder(b))
    .map((key) => ({ key, label: periodLabelOf(key, granularity) }));
}

function inSchoolPeriod(dateStr: string, granularity: Granularity, key: string): boolean {
  return periodKeyOf(dateStr, granularity) === key;
}

/* Shared report pieces ----------------------------------------------------- */

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="section-title mt-10 flex items-center gap-3 first:mt-0">
      {children}
      <span className="gold-rule w-14" aria-hidden="true" />
    </h2>
  );
}

function StatCard({
  value,
  label,
  hint,
  accent = false,
}: {
  value: string;
  label: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-3xl p-6 ring-1 ring-inset ${
        accent
          ? 'bg-gradient-to-br from-emerald-50 to-cream-100 ring-emerald-100'
          : 'bg-cream-100 ring-navy-50'
      }`}
    >
      <div className="font-display text-4xl font-semibold leading-none tracking-tight text-navy-900 sm:text-5xl">
        {value}
      </div>
      <div className="mt-2.5 text-sm font-medium text-navy-600">
        {label}
        {hint && <span className="block text-xs font-normal text-navy-500">{hint}</span>}
      </div>
    </div>
  );
}

function AttendanceSummary({ records }: { records: AttendanceRecord[] }) {
  const counts = Object.fromEntries(ATTENDANCE_STATUSES.map((s) => [s, 0])) as Record<string, number>;
  records.forEach((r) => {
    counts[r.status] = (counts[r.status] ?? 0) + 1;
  });
  const rate = attendanceRate(records);
  if (records.length === 0) {
    return <p className="mt-3 text-navy-600">No attendance recorded in this period.</p>;
  }
  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-3">
      <div className="rounded-3xl bg-gradient-to-br from-emerald-50 to-cream-100 p-6 ring-1 ring-inset ring-emerald-100">
        <div className="font-display text-5xl font-semibold leading-none tracking-tight text-navy-900">
          {rate !== null ? `${rate}%` : '—'}
        </div>
        <div className="mt-2.5 text-sm font-medium text-navy-600">
          Attendance rate
          <span className="block text-xs font-normal text-navy-500">
            Attended days ÷ attended + absent (excused excluded)
          </span>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white ring-1 ring-inset ring-emerald-100">
          <div
            className="print-exact h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-700"
            style={{ width: `${Math.min(rate ?? 0, 100)}%` }}
          />
        </div>
      </div>
      <StatCard value={String(records.length)} label="Days recorded" hint="In the selected period" />
      <div className="rounded-3xl bg-cream-100 p-6 ring-1 ring-inset ring-navy-50">
        {ATTENDANCE_STATUSES.map((s) => (
          <div key={s} className="flex items-center justify-between py-1 text-sm text-navy-700">
            <span className="flex items-center gap-2">
              <span
                className={`print-exact h-2 w-2 rounded-full ${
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
            <span className="font-display text-base font-bold text-navy-900">{counts[s]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function GradeTable({
  rows,
  overall,
  totalCount,
}: {
  rows: SubjectAverage[];
  overall: number | null;
  totalCount: number;
}) {
  if (totalCount === 0) {
    return <p className="mt-3 text-navy-600">No grades recorded in this period.</p>;
  }
  const sorted = [...rows].sort(
    (a, b) => SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject),
  );
  return (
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
          {sorted.map((s) => (
            <tr key={s.subject}>
              <td>
                <span className="flex items-center gap-2.5 font-semibold text-navy-900">
                  <span className={`print-exact h-2 w-2 shrink-0 rounded-full ${SUBJECT_DOTS[s.subject]}`} />
                  {s.subject}
                </span>
              </td>
              <td className="text-navy-600">{s.count}</td>
              <td>
                <span className="flex items-center gap-3">
                  <span className="font-display text-lg font-bold text-navy-900">{s.average}%</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-navy-50">
                    <span
                      className="print-exact block h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-600 transition-all duration-700"
                      style={{ width: `${Math.min(s.average, 100)}%` }}
                    />
                  </span>
                </span>
              </td>
              <td>
                <span className={`print-exact flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold ${gradeBadge(s.average)}`}>
                  {letterGrade(s.average)}
                </span>
              </td>
            </tr>
          ))}
          <tr className="bg-cream-100/70 font-semibold text-navy-900">
            <td className="rounded-l-2xl">Overall</td>
            <td>{totalCount}</td>
            <td>
              <span className="font-display text-lg font-bold">
                {overall !== null ? `${overall}%` : '—'}
              </span>
            </td>
            <td className="rounded-r-2xl">
              {overall !== null ? (
                <span className={`print-exact flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold ${gradeBadge(overall)}`}>
                  {letterGrade(overall)}
                </span>
              ) : (
                '—'
              )}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function MasteryBars({ counts }: { counts: Record<MasteryLevel, number> }) {
  const maxMastery = Math.max(1, ...MASTERY_LEVELS.map((l) => counts[l]));
  return (
    <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-5">
      {MASTERY_LEVELS.map((level) => (
        <div
          key={level}
          className="flex flex-col items-center rounded-3xl bg-cream-100 px-3 pb-5 pt-6 text-center ring-1 ring-inset ring-navy-50"
        >
          <div className="flex h-20 items-end" aria-hidden="true">
            <div
              className={`print-exact w-9 rounded-t-xl transition-all duration-700 ${MASTERY_BARS[level]}`}
              style={{ height: `${Math.max(10, (counts[level] / maxMastery) * 100)}%` }}
            />
          </div>
          <div className="mt-3 font-display text-3xl font-semibold leading-none text-navy-900">
            {counts[level]}
          </div>
          <div className="mt-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-navy-500">
            {level}
          </div>
        </div>
      ))}
    </div>
  );
}

function AssignmentTable({
  entries,
  emptyText,
}: {
  entries: GradebookEntry[];
  emptyText: string;
}) {
  if (entries.length === 0) return <p className="mt-3 text-navy-600">{emptyText}</p>;
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="data-table min-w-[620px]">
        <thead>
          <tr>
            <th>Date</th>
            <th>Assignment</th>
            <th>Subject</th>
            <th>Score</th>
            <th>Grade</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const pct = percentage(Number(entry.score), Number(entry.points_possible));
            const note = entry.teacher_notes || entry.notes;
            return (
              <tr key={entry.id}>
                <td className="whitespace-nowrap text-navy-600">{formatDate(entry.date)}</td>
                <td>
                  <span className="font-semibold text-navy-900">{entry.assignment_name}</span>
                  {(entry.work_type || note) && (
                    <span className="block text-xs font-normal text-navy-500">
                      {[entry.work_type, note].filter(Boolean).join(' · ')}
                    </span>
                  )}
                </td>
                <td className="text-navy-600">{entry.subject}</td>
                <td className="whitespace-nowrap text-navy-600">
                  {entry.score}/{entry.points_possible} · {pct}%
                </td>
                <td>
                  <span className={`print-exact flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold ${gradeBadge(pct)}`}>
                    {letterGrade(pct)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function NotesLines({ title, lines = 4 }: { title: string; lines?: number }) {
  return (
    <div className="mt-6">
      <h3 className="font-display text-lg font-semibold text-navy-900">{title}</h3>
      <div aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="h-9 border-b border-navy-200" />
        ))}
      </div>
    </div>
  );
}

/** Print-only CSS: only the report sheet prints, cleanly paginated. */
function ReportPrintStyles() {
  return (
    <style>{`
      @media print {
        @page { margin: 0.5in; }
        main { padding: 0 !important; max-width: none !important; }
        .report-sheet {
          border: none !important;
          box-shadow: none !important;
          border-radius: 0 !important;
          margin-top: 0 !important;
          animation: none !important;
        }
        .report-sheet h2, .report-sheet h3 { break-after: avoid; }
        .report-sheet tr { break-inside: avoid; }
        .report-sheet table { break-inside: auto; }
      }
    `}</style>
  );
}

/* Page --------------------------------------------------------------------- */

export default function Reports() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading, selectedStudent, selectStudent } = useStudents();
  const [reportType, setReportType] = useState<ReportType>('progress');
  const [period, setPeriod] = useState<Period>('nine-weeks');
  const [granularity, setGranularity] = useState<Granularity>('quarter');
  const [reportCardKey, setReportCardKey] = useState<string>('');
  const [portfolioYear, setPortfolioYear] = useState<string>('');
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [grades, setGrades] = useState<GradebookEntry[]>([]);
  const [studentSkills, setStudentSkills] = useState<StudentSkill[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [practice, setPractice] = useState<PracticeSession[]>([]);
  const [badges, setBadges] = useState<StudentBadge[]>([]);
  const [badgesUnavailable, setBadgesUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [attRes, gradeRes, skillRes, catalogRes] = await Promise.all([
      supabase.from('attendance_records').select('*').order('date'),
      supabase.from('gradebook_entries').select('*').order('date'),
      supabase.from('student_skills').select('*'),
      supabase.from('skills').select('*').order('sort_order'),
    ]);
    const firstError = attRes.error ?? gradeRes.error ?? skillRes.error;
    if (firstError) setError(firstError.message);
    setAttendance((attRes.data as AttendanceRecord[]) ?? []);
    setGrades((gradeRes.data as GradebookEntry[]) ?? []);
    setStudentSkills((skillRes.data as StudentSkill[]) ?? []);
    // Skill names are a nice-to-have; a missing catalog just means the
    // mastery report falls back to generic labels.
    setSkills(catalogRes.error ? [] : ((catalogRes.data as Skill[]) ?? []));
    setLoading(false);
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Practice evidence + badges are per-student and both optional
  // (pre-schema tables simply come back empty / unavailable).
  useEffect(() => {
    if (!supabase || !user || !selectedStudent) {
      setPractice([]);
      setBadges([]);
      setBadgesUnavailable(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const [practiceRes, badgeRes] = await Promise.all([
        supabase
          .from('practice_sessions')
          .select('*')
          .eq('student_id', selectedStudent)
          .order('created_at', { ascending: false })
          .limit(500),
        fetchBadges(selectedStudent),
      ]);
      if (cancelled) return;
      setPractice(practiceRes.error ? [] : ((practiceRes.data as PracticeSession[]) ?? []));
      setBadges(badgeRes.badges);
      setBadgesUnavailable(badgeRes.unavailable);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, selectedStudent]);

  const student = students.find((s) => s.id === selectedStudent);
  const reportMeta = REPORT_TYPES.find((r) => r.value === reportType) ?? REPORT_TYPES[0];

  const data = useMemo(() => {
    const studentAtt = attendance.filter((r) => r.student_id === selectedStudent);
    const studentGrades = grades.filter((e) => e.student_id === selectedStudent);
    const studentSS = studentSkills.filter((ss) => ss.student_id === selectedStudent);
    const skillById = new Map(skills.map((s) => [s.id, s]));

    const masteryCounts = Object.fromEntries(MASTERY_LEVELS.map((l) => [l, 0])) as Record<MasteryLevel, number>;
    studentSS.forEach((ss) => {
      masteryCounts[ss.level] += 1;
    });
    const masteredCount = masteryCounts['Mastered'];
    const inProgressCount =
      masteryCounts['Learning'] + masteryCounts['Practicing'] + masteryCounts['Near Mastery'];

    // Rolling-period slices (Progress / Attendance / Conference).
    const rollingAtt = studentAtt.filter((r) => inPeriod(r.date, period));
    const rollingGrades = studentGrades.filter((e) => inPeriod(e.date, period));

    // Report Card period options + effective selection.
    const recordDates = [...studentGrades.map((e) => e.date), ...studentAtt.map((r) => r.date)];
    const rcOptions = periodOptions(recordDates, granularity);
    const rcKey = rcOptions.some((o) => o.key === reportCardKey)
      ? reportCardKey
      : periodKeyOf(todayStr(), granularity);
    const rcGrades = studentGrades.filter((e) => inSchoolPeriod(e.date, granularity, rcKey));
    const rcAtt = studentAtt.filter((r) => inSchoolPeriod(r.date, granularity, rcKey));
    const rcHistory: PeriodAverage[] =
      granularity === 'quarter'
        ? averagesByQuarter(studentGrades)
        : granularity === 'semester'
          ? averagesBySemester(studentGrades)
          : averagesBySchoolYear(studentGrades);

    // Portfolio school-year slice.
    const yearOptions = periodOptions(recordDates, 'year');
    const yearKey = yearOptions.some((o) => o.key === portfolioYear)
      ? portfolioYear
      : periodKeyOf(todayStr(), 'year');
    const yearGrades = studentGrades.filter((e) => inSchoolPeriod(e.date, 'year', yearKey));
    const yearAtt = studentAtt.filter((r) => inSchoolPeriod(r.date, 'year', yearKey));

    const byRecent = (a: GradebookEntry, b: GradebookEntry) =>
      b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at);

    // Mastered / in-progress skills grouped by subject.
    const groupSkills = (rows: StudentSkill[]) => {
      const groups = new Map<string, { skill: Skill | undefined; level: MasteryLevel }[]>();
      rows.forEach((ss) => {
        const skill = skillById.get(ss.skill_id);
        const subject = skill?.subject ?? 'Other';
        const list = groups.get(subject) ?? [];
        list.push({ skill, level: ss.level });
        groups.set(subject, list);
      });
      return [...groups.entries()].sort((a, b) => {
        const ai = SUBJECTS.indexOf(a[0] as Subject);
        const bi = SUBJECTS.indexOf(b[0] as Subject);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });
    };
    const masteredGroups = groupSkills(studentSS.filter((ss) => ss.level === 'Mastered'));
    const inProgressGroups = groupSkills(
      studentSS.filter((ss) => ss.level !== 'Mastered' && ss.level !== 'Not Introduced'),
    );

    return {
      studentAtt,
      studentGrades,
      studentSS,
      masteryCounts,
      masteredCount,
      inProgressCount,
      rollingAtt,
      rollingGrades,
      rcOptions,
      rcKey,
      rcGrades,
      rcAtt,
      rcHistory,
      yearOptions,
      yearKey,
      yearGrades,
      yearAtt,
      recentAssignments: [...studentGrades].sort(byRecent).slice(0, 10),
      yearWorkSamples: [...yearGrades].sort(byRecent).slice(0, 12),
      masteredGroups,
      inProgressGroups,
      practiceAreas: areasNeedingPractice(practice, studentSS, skills),
    };
  }, [
    attendance,
    grades,
    studentSkills,
    skills,
    practice,
    selectedStudent,
    period,
    granularity,
    reportCardKey,
    portfolioYear,
  ]);

  const periodLabel =
    reportType === 'report-card'
      ? periodLabelOf(data.rcKey, granularity)
      : reportType === 'portfolio' || reportType === 'end-of-year'
        ? periodLabelOf(data.yearKey, 'year')
        : reportType === 'mastery'
          ? 'Current mastery'
          : (PERIODS.find((p) => p.value === period)?.label ?? '');

  if (!configured) return <SetupNotice />;

  const earnedBadgeDefs = BADGE_DEFS.filter((def) =>
    badges.some((badge) => badge.badge_key === def.key),
  );

  return (
    <div>
      <ReportPrintStyles />
      <div className="no-print">
        <PageHeader
          eyebrow="Records"
          title="Reports"
          subtitle="Progress reports, report cards, attendance, mastery, conference, and portfolio reports — print any of them, or save as PDF from the print dialog."
        />
      </div>

      {error && <div className="alert-error no-print mt-6">{error}</div>}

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
          {/* Report type selector ------------------------------------------ */}
          <div className="no-print animate-fade-up mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="group" aria-label="Report type">
            {REPORT_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                aria-pressed={reportType === type.value}
                onClick={() => setReportType(type.value)}
                className={`rounded-3xl border p-4 text-left transition duration-200 ${
                  reportType === type.value
                    ? 'border-gold-400 bg-gold-50 shadow-gold ring-1 ring-gold-300'
                    : 'border-navy-100 bg-white shadow-soft hover:border-gold-300 hover:bg-cream-50'
                }`}
              >
                <span className="flex items-center gap-2 font-display text-[17px] font-semibold text-navy-900">
                  <span aria-hidden="true">{type.emoji}</span> {type.label}
                </span>
                <span className="mt-1 block text-[13px] leading-relaxed text-navy-500">
                  {type.blurb}
                </span>
              </button>
            ))}
          </div>

          {/* Controls ----------------------------------------------------- */}
          <div className="card no-print animate-fade-up mt-5 p-5 sm:p-6" style={{ animationDelay: '80ms' }}>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              <label className="label">
                Student
                <select
                  value={selectedStudent}
                  onChange={(e) => selectStudent(e.target.value)}
                  className="input w-auto min-w-[200px] rounded-full font-semibold"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </label>

              {(reportType === 'progress' || reportType === 'attendance' || reportType === 'conference') && (
                <div className="flex flex-wrap gap-2 pb-0.5" role="group" aria-label="Period">
                  {PERIODS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      aria-pressed={period === p.value}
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
              )}

              {reportType === 'report-card' && (
                <>
                  <div className="flex flex-wrap gap-2 pb-0.5" role="group" aria-label="Report card period type">
                    {(
                      [
                        { value: 'quarter', label: 'Quarter' },
                        { value: 'semester', label: 'Semester' },
                        { value: 'year', label: 'School year' },
                      ] as { value: Granularity; label: string }[]
                    ).map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={granularity === option.value}
                        onClick={() => setGranularity(option.value)}
                        className={`chip-filter ${
                          granularity === option.value
                            ? 'bg-navy-900 text-white shadow-soft'
                            : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <label className="label">
                    Period
                    <select
                      value={data.rcKey}
                      onChange={(e) => setReportCardKey(e.target.value)}
                      className="input w-auto min-w-[210px] rounded-full font-semibold"
                    >
                      {data.rcOptions.map((option) => (
                        <option key={option.key} value={option.key}>{option.label}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              {(reportType === 'portfolio' || reportType === 'end-of-year') && (
                <label className="label">
                  School year
                  <select
                    value={data.yearKey}
                    onChange={(e) => setPortfolioYear(e.target.value)}
                    className="input w-auto min-w-[210px] rounded-full font-semibold"
                  >
                    {data.yearOptions.map((option) => (
                      <option key={option.key} value={option.key}>{option.label}</option>
                    ))}
                  </select>
                </label>
              )}

              <div className="ml-auto flex flex-wrap gap-2.5">
                <button type="button" onClick={() => window.print()} className="btn-primary">
                  <IconPrinter className="h-4 w-4" />
                  Print report
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-navy"
                  title="Opens the print dialog — choose “Save as PDF” as the destination"
                >
                  Save as PDF
                </button>
              </div>
            </div>
            <p className="mt-3 text-xs text-navy-500">
              {reportType === 'report-card'
                ? QUARTER_HELP
                : 'Tip: “Save as PDF” opens the print dialog — pick “Save as PDF” as the destination. Only the report sheet below prints.'}
            </p>
          </div>

          {/* Report sheet ------------------------------------------------- */}
          <section className="card report-sheet animate-fade-up mt-8 overflow-hidden" style={{ animationDelay: '160ms' }}>
            <div className="navy-panel print-exact overflow-hidden px-7 py-8 text-white sm:px-10">
              <div className="relative flex flex-wrap items-center justify-between gap-5">
                <div className="flex items-center gap-4">
                  <ShieldMark className="h-14 w-14 shrink-0 drop-shadow-[0_6px_16px_rgba(211,161,61,0.45)]" />
                  <div>
                    <div className="font-display text-3xl font-semibold tracking-tight">
                      Valor<span className="gold-text">ship</span>
                      <span className="ml-2.5 font-display text-xl font-medium italic text-navy-100">
                        {reportMeta.label}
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
                        {periodLabel} · {new Date().toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-7 py-8 sm:px-10">
              {reportType === 'progress' && (
                <>
                  <SectionHeading>Attendance</SectionHeading>
                  <AttendanceSummary records={data.rollingAtt} />

                  <SectionHeading>Grades</SectionHeading>
                  <GradeTable
                    rows={averagesBySubject(data.rollingGrades)}
                    overall={averagePct(data.rollingGrades)}
                    totalCount={data.rollingGrades.length}
                  />

                  <SectionHeading>Skill mastery</SectionHeading>
                  <MasteryBars counts={data.masteryCounts} />
                </>
              )}

              {reportType === 'report-card' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                      value={averagePct(data.rcGrades) !== null ? `${averagePct(data.rcGrades)}%` : '—'}
                      label="Overall average"
                      hint={periodLabel}
                      accent
                    />
                    <StatCard
                      value={averagePct(data.rcGrades) !== null ? letterGrade(averagePct(data.rcGrades) as number) : '—'}
                      label="Overall letter grade"
                      hint={`${data.rcGrades.length} graded entries`}
                    />
                    <StatCard
                      value={attendanceRate(data.rcAtt) !== null ? `${attendanceRate(data.rcAtt)}%` : '—'}
                      label="Attendance rate"
                      hint={`${data.rcAtt.filter((r) => ATTENDED_STATUSES.includes(r.status)).length} attended of ${data.rcAtt.length} recorded days`}
                    />
                    <StatCard
                      value={String(data.masteredCount)}
                      label="Skills mastered"
                      hint="Parent-approved, as of today"
                    />
                  </div>

                  <SectionHeading>Subject grades</SectionHeading>
                  <GradeTable
                    rows={averagesBySubject(data.rcGrades)}
                    overall={averagePct(data.rcGrades)}
                    totalCount={data.rcGrades.length}
                  />

                  <SectionHeading>Attendance</SectionHeading>
                  <AttendanceSummary records={data.rcAtt} />

                  {data.rcHistory.length > 1 && (
                    <>
                      <SectionHeading>
                        {granularity === 'quarter' ? 'Quarter' : granularity === 'semester' ? 'Semester' : 'School year'} history
                      </SectionHeading>
                      <div className="mt-4 overflow-x-auto">
                        <table className="data-table min-w-[420px]">
                          <thead>
                            <tr>
                              <th>Period</th>
                              <th>Entries</th>
                              <th>Average</th>
                              <th>Letter grade</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.rcHistory.map((row) => (
                              <tr key={row.key}>
                                <td className="font-semibold text-navy-900">{row.label}</td>
                                <td className="text-navy-600">{row.count}</td>
                                <td className="font-display text-lg font-bold text-navy-900">
                                  {row.average !== null ? `${row.average}%` : '—'}
                                </td>
                                <td>
                                  {row.average !== null ? (
                                    <span className={`print-exact flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold ${gradeBadge(row.average)}`}>
                                      {letterGrade(row.average)}
                                    </span>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="mt-3 text-xs text-navy-500">{QUARTER_HELP}</p>
                    </>
                  )}
                </>
              )}

              {reportType === 'attendance' && (
                <>
                  <SectionHeading>Attendance summary</SectionHeading>
                  <AttendanceSummary records={data.rollingAtt} />

                  <SectionHeading>Day by day</SectionHeading>
                  {data.rollingAtt.length === 0 ? (
                    <p className="mt-3 text-navy-600">No attendance recorded in this period.</p>
                  ) : (
                    <>
                      <div className="mt-4 overflow-x-auto">
                        <table className="data-table min-w-[560px]">
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>Status</th>
                              <th>Activity</th>
                              <th>Notes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {[...data.rollingAtt]
                              .sort((a, b) => b.date.localeCompare(a.date))
                              .slice(0, 200)
                              .map((record) => (
                                <tr key={record.id}>
                                  <td className="whitespace-nowrap font-semibold text-navy-900">
                                    {formatDate(record.date)}
                                  </td>
                                  <td>
                                    <span
                                      className={`pill print-exact ${
                                        record.status === 'Absent'
                                          ? 'bg-rose-50 text-rose-700 ring-rose-200'
                                          : record.status === 'Excused'
                                            ? 'bg-amber-50 text-amber-700 ring-amber-200'
                                            : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                      }`}
                                    >
                                      {record.status}
                                    </span>
                                  </td>
                                  <td className="text-navy-600">{record.activity || '—'}</td>
                                  <td className="text-navy-600">{record.notes || '—'}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                      {data.rollingAtt.length > 200 && (
                        <p className="mt-3 text-xs text-navy-500">
                          Showing the most recent 200 of {data.rollingAtt.length} recorded days —
                          pick a shorter period to see a specific stretch.
                        </p>
                      )}
                    </>
                  )}
                </>
              )}

              {reportType === 'mastery' && (
                <>
                  <SectionHeading>Mastery overview</SectionHeading>
                  <MasteryBars counts={data.masteryCounts} />
                  <p className="mt-4 text-sm leading-relaxed text-navy-600">
                    {data.masteredCount} skill{data.masteredCount === 1 ? '' : 's'} mastered ·{' '}
                    {data.inProgressCount} in progress. Mastery is always marked and approved by
                    the parent — Valorship never advances a student automatically.
                  </p>

                  <SectionHeading>Mastered skills by subject</SectionHeading>
                  {data.masteredGroups.length === 0 ? (
                    <p className="mt-3 text-navy-600">
                      No skills marked Mastered yet. When a skill is ready, mark it Mastered on
                      the Skill Mastery page and it will appear here.
                    </p>
                  ) : (
                    data.masteredGroups.map(([subject, rows]) => (
                      <div key={subject} className="mt-5">
                        <h3 className="font-display text-lg font-semibold text-navy-900">
                          {subject}{' '}
                          <span className="text-sm font-medium text-navy-500">({rows.length})</span>
                        </h3>
                        <ul className="mt-2 flex flex-wrap gap-2">
                          {rows.map((row, i) => (
                            <li
                              key={`${subject}-${i}`}
                              className="pill print-exact bg-emerald-50 py-1.5 text-[13px] text-emerald-800 ring-emerald-200"
                            >
                              ⭐ {row.skill?.name ?? 'Mastered skill'}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}

                  <SectionHeading>In progress by subject</SectionHeading>
                  {data.inProgressGroups.length === 0 ? (
                    <p className="mt-3 text-navy-600">
                      Nothing in progress right now — start a lesson in the AI Teacher or set a
                      skill level on the Skill Mastery page.
                    </p>
                  ) : (
                    data.inProgressGroups.map(([subject, rows]) => (
                      <div key={subject} className="mt-5">
                        <h3 className="font-display text-lg font-semibold text-navy-900">
                          {subject}{' '}
                          <span className="text-sm font-medium text-navy-500">({rows.length})</span>
                        </h3>
                        <ul className="mt-2 divide-y divide-navy-50">
                          {rows.map((row, i) => (
                            <li key={`${subject}-${i}`} className="flex flex-wrap items-center gap-2.5 py-2 text-sm">
                              <span className="min-w-0 flex-1 font-medium text-navy-700">
                                {row.skill?.name ?? 'Skill in progress'}
                              </span>
                              <span className="pill print-exact bg-gold-50 text-gold-700 ring-gold-200">
                                {row.level}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </>
              )}

              {reportType === 'conference' && (
                <>
                  <SectionHeading>Summary</SectionHeading>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                      value={averagePct(data.rollingGrades) !== null ? `${averagePct(data.rollingGrades)}%` : '—'}
                      label="Grade average"
                      hint={`${data.rollingGrades.length} entries · ${periodLabel.toLowerCase()}`}
                      accent
                    />
                    <StatCard
                      value={attendanceRate(data.rollingAtt) !== null ? `${attendanceRate(data.rollingAtt)}%` : '—'}
                      label="Attendance rate"
                      hint={`${data.rollingAtt.length} days recorded`}
                    />
                    <StatCard value={String(data.masteredCount)} label="Skills mastered" hint="Parent-approved" />
                    <StatCard value={String(data.inProgressCount)} label="Skills in progress" hint="Learning through Near Mastery" />
                  </div>
                  <div className="mt-5">
                    <GradeTable
                      rows={averagesBySubject(data.rollingGrades)}
                      overall={averagePct(data.rollingGrades)}
                      totalCount={data.rollingGrades.length}
                    />
                  </div>

                  <SectionHeading>Areas needing practice</SectionHeading>
                  {data.practiceAreas.length === 0 ? (
                    <p className="mt-3 text-navy-600">
                      Nothing flagged right now — recent practice is at 80% or above and no Near
                      Mastery skills have gone stale. 🎉
                    </p>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {data.practiceAreas.map((area, i) => (
                        <li
                          key={area.skillId ?? i}
                          className="rounded-3xl bg-amber-50 px-5 py-4 ring-1 ring-inset ring-amber-100"
                        >
                          <span className="font-semibold text-navy-900">{area.skillName}</span>
                          <span className="pill print-exact ml-2.5 bg-white text-amber-700 ring-amber-200">
                            {area.subject}
                            {area.lastScorePct !== null ? ` · last ${area.lastScorePct}%` : ''}
                          </span>
                          <span className="mt-1 block text-sm leading-relaxed text-navy-600">
                            {area.reason}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <SectionHeading>Recent assignments</SectionHeading>
                  <AssignmentTable
                    entries={data.recentAssignments}
                    emptyText="No assignments recorded yet — grades from lessons and the gradebook will show up here."
                  />

                  <SectionHeading>Conference notes</SectionHeading>
                  <NotesLines title="Strengths & celebrations" lines={3} />
                  <NotesLines title="Goals for next period" lines={3} />
                  <NotesLines title="Notes" lines={5} />
                </>
              )}

              {reportType === 'portfolio' && (
                <>
                  <SectionHeading>School-year summary</SectionHeading>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                      value={averagePct(data.yearGrades) !== null ? `${averagePct(data.yearGrades)}%` : '—'}
                      label="Overall average"
                      hint={`${data.yearGrades.length} graded entries`}
                      accent
                    />
                    <StatCard
                      value={attendanceRate(data.yearAtt) !== null ? `${attendanceRate(data.yearAtt)}%` : '—'}
                      label="Attendance rate"
                      hint={`${data.yearAtt.filter((r) => ATTENDED_STATUSES.includes(r.status)).length} attended days`}
                    />
                    <StatCard value={String(data.masteredCount)} label="Skills mastered" hint="Parent-approved, as of today" />
                    <StatCard
                      value={badgesUnavailable ? '—' : String(earnedBadgeDefs.length)}
                      label="Badges earned"
                      hint={badgesUnavailable ? 'Badges not set up yet' : `of ${BADGE_DEFS.length} available`}
                    />
                  </div>

                  <SectionHeading>Subjects & averages</SectionHeading>
                  <GradeTable
                    rows={averagesBySubject(data.yearGrades)}
                    overall={averagePct(data.yearGrades)}
                    totalCount={data.yearGrades.length}
                  />

                  <SectionHeading>Attendance</SectionHeading>
                  <AttendanceSummary records={data.yearAtt} />

                  <SectionHeading>Mastered skills</SectionHeading>
                  {data.masteredGroups.length === 0 ? (
                    <p className="mt-3 text-navy-600">
                      No skills marked Mastered yet — they will be listed here by subject as the
                      parent approves them.
                    </p>
                  ) : (
                    data.masteredGroups.map(([subject, rows]) => (
                      <div key={subject} className="mt-5">
                        <h3 className="font-display text-lg font-semibold text-navy-900">
                          {subject}{' '}
                          <span className="text-sm font-medium text-navy-500">({rows.length})</span>
                        </h3>
                        <ul className="mt-2 flex flex-wrap gap-2">
                          {rows.map((row, i) => (
                            <li
                              key={`${subject}-${i}`}
                              className="pill print-exact bg-emerald-50 py-1.5 text-[13px] text-emerald-800 ring-emerald-200"
                            >
                              ⭐ {row.skill?.name ?? 'Mastered skill'}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}

                  <SectionHeading>Badges</SectionHeading>
                  {badgesUnavailable ? (
                    <p className="mt-3 text-navy-600">
                      Badges are not set up yet — run{' '}
                      <code className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-[13px] text-navy-800">
                        supabase/schema-v2.sql
                      </code>{' '}
                      and earned badges will be included in this portfolio.
                    </p>
                  ) : earnedBadgeDefs.length === 0 ? (
                    <p className="mt-3 text-navy-600">
                      {student?.badges_enabled === false
                        ? 'Badges are turned off for this student.'
                        : 'No badges earned yet — first mastery, attendance streaks, and perfect scores earn them.'}
                    </p>
                  ) : (
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {earnedBadgeDefs.map((def) => (
                        <li
                          key={def.key}
                          className="pill print-exact bg-gold-50 px-3.5 py-1.5 text-sm text-gold-800 ring-gold-300"
                        >
                          <span aria-hidden="true">{def.emoji}</span> {def.title}
                        </li>
                      ))}
                    </ul>
                  )}

                  <SectionHeading>Work samples</SectionHeading>
                  <p className="mt-2 text-sm text-navy-500">
                    Most recent graded work this school year. Attach printed worksheets or photos
                    of hands-on projects behind this page to complete the portfolio.
                  </p>
                  <AssignmentTable
                    entries={data.yearWorkSamples}
                    emptyText="No graded work recorded this school year yet."
                  />
                </>
              )}

              {reportType === 'end-of-year' && (
                <>
                  <SectionHeading>End-of-year summary — {periodLabel}</SectionHeading>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                      value={averagePct(data.yearGrades) !== null ? `${averagePct(data.yearGrades)}%` : '—'}
                      label="Final overall average"
                      hint={`${data.yearGrades.length} graded entries this school year`}
                      accent
                    />
                    <StatCard
                      value={attendanceRate(data.yearAtt) !== null ? `${attendanceRate(data.yearAtt)}%` : '—'}
                      label="Attendance rate"
                      hint={`${data.yearAtt.filter((r) => ATTENDED_STATUSES.includes(r.status)).length} attended days`}
                    />
                    <StatCard value={String(data.masteredCount)} label="Skills mastered" hint="Parent-approved" />
                    <StatCard value={String(data.inProgressCount)} label="Skills in progress" hint="Carrying into next year" />
                  </div>

                  <SectionHeading>Final subject grades</SectionHeading>
                  <GradeTable
                    rows={averagesBySubject(data.yearGrades)}
                    overall={averagePct(data.yearGrades)}
                    totalCount={data.yearGrades.length}
                  />

                  <SectionHeading>Attendance for the year</SectionHeading>
                  <AttendanceSummary records={data.yearAtt} />

                  <SectionHeading>Mastered skills by subject</SectionHeading>
                  {data.masteredGroups.length === 0 ? (
                    <p className="mt-3 text-navy-600">No skills marked Mastered this year yet.</p>
                  ) : (
                    data.masteredGroups.map(([subject, rows]) => (
                      <div key={subject} className="mt-5">
                        <h3 className="font-display text-lg font-semibold text-navy-900">
                          {subject} <span className="text-sm font-medium text-navy-500">({rows.length})</span>
                        </h3>
                        <ul className="mt-2 flex flex-wrap gap-2">
                          {rows.map((row, i) => (
                            <li key={`${subject}-${i}`} className="pill print-exact bg-emerald-50 py-1.5 text-[13px] text-emerald-800 ring-emerald-200">
                              ⭐ {row.skill?.name ?? 'Mastered skill'}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}

                  <SectionHeading>Still in progress</SectionHeading>
                  {data.inProgressGroups.length === 0 ? (
                    <p className="mt-3 text-navy-600">Nothing left in progress — clean finish!</p>
                  ) : (
                    data.inProgressGroups.map(([subject, rows]) => (
                      <div key={subject} className="mt-5">
                        <h3 className="font-display text-lg font-semibold text-navy-900">
                          {subject} <span className="text-sm font-medium text-navy-500">({rows.length})</span>
                        </h3>
                        <ul className="mt-2 divide-y divide-navy-50">
                          {rows.map((row, i) => (
                            <li key={`${subject}-${i}`} className="flex flex-wrap items-center gap-2.5 py-2 text-sm">
                              <span className="min-w-0 flex-1 font-medium text-navy-700">{row.skill?.name ?? 'Skill in progress'}</span>
                              <span className="pill print-exact bg-gold-50 text-gold-700 ring-gold-200">{row.level}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}

                  <SectionHeading>Badges earned</SectionHeading>
                  {badgesUnavailable || earnedBadgeDefs.length === 0 ? (
                    <p className="mt-3 text-navy-600">No badges recorded for this year.</p>
                  ) : (
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {earnedBadgeDefs.map((def) => (
                        <li key={def.key} className="pill print-exact bg-gold-50 px-3.5 py-1.5 text-sm text-gold-800 ring-gold-300">
                          <span aria-hidden="true">{def.emoji}</span> {def.title}
                        </li>
                      ))}
                    </ul>
                  )}

                  <SectionHeading>Parent notes & next-year goals</SectionHeading>
                  <NotesLines title="Year highlights" lines={3} />
                  <NotesLines title="Goals for next school year" lines={3} />
                </>
              )}

              <div className="mt-10 flex items-start gap-3 rounded-3xl border border-gold-200 bg-gold-50 px-5 py-4">
                <IconReports className="mt-0.5 h-5 w-5 shrink-0 text-gold-600" />
                <p className="text-sm leading-relaxed text-navy-700">
                  Mastery levels are set and approved by the parent. Valorship never advances
                  a student automatically — this report simply reflects the records you&rsquo;ve kept.
                </p>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
