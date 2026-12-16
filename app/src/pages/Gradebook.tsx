import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import { Avatar, CoinToast, EmptyState, IconGradebook, IconStudents, LoadingState, PageHeader } from '../components/ui';
import { COIN_AWARDS, awardCoins } from '../lib/rewards';
import {
  SUBJECTS,
  SUBJECT_META,
  TEACHER_NOTE_CHIPS,
  WORK_TYPES,
  letterGrade,
  percentage,
  type AttendanceRecord,
  type GradebookEntry,
  type Subject,
  type WorkType,
} from '../lib/types';
import { gradeSourceTag } from '../lib/gradebook';
import RecentAnswerDrawings from '../components/AnswerDrawings';
import {
  QUARTER_HELP,
  attendanceRate,
  averagePct,
  averagesByQuarter,
  averagesBySchoolYear,
  averagesBySemester,
  averagesBySubject,
  type PeriodAverage,
} from '../lib/progress';

const SUBJECT_STYLES = SUBJECT_META;

/** Core subjects first in the dropdown; everything else is an elective. */
const CORE_SUBJECTS: Subject[] = [
  'Math',
  'Reading / Language Arts',
  'Science',
  'Social Studies',
  'Spelling',
];
const ELECTIVE_SUBJECTS: Subject[] = SUBJECTS.filter((s) => !CORE_SUBJECTS.includes(s));

const WORK_TYPE_STYLES: Record<WorkType, string> = {
  Independent: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'Parent Assisted': 'bg-sky-50 text-sky-700 ring-sky-200',
  'AI Assisted': 'bg-violet-50 text-violet-700 ring-violet-200',
  'Group Work': 'bg-amber-50 text-amber-700 ring-amber-200',
};

type PostedBy = 'all' | 'manual' | 'ai' | 'friday';

function gradeBadge(pct: number): string {
  if (pct >= 90) return 'bg-emerald-500 text-white';
  if (pct >= 80) return 'bg-teal-500 text-white';
  if (pct >= 70) return 'bg-amber-400 text-navy-950';
  if (pct >= 60) return 'bg-orange-400 text-white';
  return 'bg-rose-500 text-white';
}

/** True when the error means schema-v2 (work_type / teacher_notes) hasn't run yet. */
function isMissingColumnError(message: string): boolean {
  return /work_type|teacher_notes|schema cache|column/i.test(message);
}

const SCHEMA_NOTE =
  'Saved — but work type and teacher notes need the database update (supabase/schema-v2.sql) before they can stick. Run it in the Supabase SQL editor, then edit the entry to add them.';

/**
 * Work type to display. Rows from before schema-v2 have no work_type column:
 * AI Teacher / Friday Test entries are AI Assisted by definition, the rest
 * default to Independent. Either way the parent can change it via Edit.
 */
function effectiveWorkType(entry: GradebookEntry): WorkType {
  if (entry.work_type && WORK_TYPES.includes(entry.work_type)) return entry.work_type;
  return gradeSourceTag(entry.assignment_name, entry.notes) ? 'AI Assisted' : 'Independent';
}

function combineTeacherNotes(chips: string[], freeText: string): string | null {
  const parts = [...chips, freeText.trim()].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

function splitTeacherNotes(value: string | null | undefined): { chips: string[]; freeText: string } {
  if (!value) return { chips: [], freeText: '' };
  const parts = value.split(' · ').map((p) => p.trim()).filter(Boolean);
  return {
    chips: parts.filter((p) => TEACHER_NOTE_CHIPS.includes(p)),
    freeText: parts.filter((p) => !TEACHER_NOTE_CHIPS.includes(p)).join(' · '),
  };
}

function NoteChips({
  selected,
  onToggle,
}: {
  selected: string[];
  onToggle: (chip: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {TEACHER_NOTE_CHIPS.map((chip) => {
        const active = selected.includes(chip);
        return (
          <button
            key={chip}
            type="button"
            aria-pressed={active}
            onClick={() => onToggle(chip)}
            className={`min-h-[36px] rounded-full px-3.5 py-1.5 text-[13px] font-semibold ring-1 transition ${
              active
                ? 'bg-navy-900 text-white ring-navy-900'
                : 'bg-white text-navy-700 ring-navy-200 hover:bg-navy-50'
            }`}
          >
            {chip}
          </button>
        );
      })}
    </div>
  );
}

function PeriodAverageList({ title, items }: { title: string; items: PeriodAverage[] }) {
  return (
    <div className="card p-6">
      <h3 className="text-[13px] font-bold uppercase tracking-[0.14em] text-navy-500">{title}</h3>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-navy-500">No entries yet.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((item) => (
            <li key={item.key} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-navy-800">
                {item.label}
                <span className="ml-2 font-medium text-navy-400">
                  {item.count} {item.count === 1 ? 'entry' : 'entries'}
                </span>
              </span>
              {item.average !== null ? (
                <span className="flex items-center gap-2">
                  <span className="font-display text-lg font-semibold text-navy-900">
                    {item.average}%
                  </span>
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold ${gradeBadge(item.average)}`}
                  >
                    {letterGrade(item.average)}
                  </span>
                </span>
              ) : (
                <span className="text-sm text-navy-400">—</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Gradebook() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading, selectedStudent, selectStudent } = useStudents();
  const [entries, setEntries] = useState<GradebookEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [masteredRows, setMasteredRows] = useState<{ student_id: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [schemaNote, setSchemaNote] = useState<string | null>(null);
  const [filterStudent, setFilterStudent] = useState('');
  const [postedBy, setPostedBy] = useState<PostedBy>('all');
  const [form, setForm] = useState({
    student_id: '',
    assignment_name: '',
    subject: 'Math' as Subject,
    date: new Date().toISOString().slice(0, 10),
    score: '',
    points_possible: '100',
    work_type: 'Independent' as WorkType,
    noteChips: [] as string[],
    teacherNoteText: '',
  });
  const [busy, setBusy] = useState(false);
  const [coinToast, setCoinToast] = useState<{ amount: number; message: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{ work_type: WorkType; noteChips: string[]; teacherNoteText: string }>({
    work_type: 'Independent',
    noteChips: [],
    teacherNoteText: '',
  });
  const [editBusy, setEditBusy] = useState(false);

  const reload = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [grades, attendanceRes, masteredRes] = await Promise.all([
      supabase.from('gradebook_entries').select('*').order('date', { ascending: false }).limit(500),
      supabase.from('attendance_records').select('*').order('date', { ascending: false }).limit(1000),
      supabase.from('student_skills').select('student_id').eq('level', 'Mastered'),
    ]);
    if (grades.error) setError(grades.error.message);
    setEntries((grades.data as GradebookEntry[]) ?? []);
    // Attendance / mastery only feed the summary cards — a hiccup there
    // shouldn't block the gradebook itself.
    setAttendance((attendanceRes.data as AttendanceRecord[]) ?? []);
    setMasteredRows((masteredRes.data as { student_id: string }[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  // Follow the global student switcher; "All students" is a local override
  // until the global selection changes again.
  useEffect(() => {
    if (selectedStudent) {
      setFilterStudent(selectedStudent);
      setForm((f) => ({ ...f, student_id: selectedStudent }));
    }
  }, [selectedStudent]);

  /** Entries for the selected student (or everyone) — drives summary + averages. */
  const studentEntries = useMemo(
    () => (filterStudent ? entries.filter((e) => e.student_id === filterStudent) : entries),
    [entries, filterStudent],
  );

  /** Table rows: student filter plus the Posted-by filter. */
  const visible = useMemo(() => {
    if (postedBy === 'all') return studentEntries;
    return studentEntries.filter((e) => {
      const tag = gradeSourceTag(e.assignment_name, e.notes);
      if (postedBy === 'manual') return tag === null;
      if (postedBy === 'ai') return tag === 'AI Teacher';
      return tag === 'Friday Test';
    });
  }, [studentEntries, postedBy]);

  const summary = useMemo(() => {
    const studentAttendance = filterStudent
      ? attendance.filter((r) => r.student_id === filterStudent)
      : attendance;
    return {
      overall: averagePct(studentEntries),
      attendance: attendanceRate(studentAttendance),
      mastered: filterStudent
        ? masteredRows.filter((r) => r.student_id === filterStudent).length
        : masteredRows.length,
      assignments: studentEntries.length,
    };
  }, [studentEntries, attendance, masteredRows, filterStudent]);

  const subjectAverages = useMemo(
    () =>
      averagesBySubject(studentEntries).sort(
        (a, b) => SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject),
      ),
    [studentEntries],
  );
  const quarterAverages = useMemo(() => averagesByQuarter(studentEntries), [studentEntries]);
  const semesterAverages = useMemo(() => averagesBySemester(studentEntries), [studentEntries]);
  const schoolYearAverages = useMemo(() => averagesBySchoolYear(studentEntries), [studentEntries]);

  if (!configured) return <SetupNotice />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user || !form.student_id) return;
    setBusy(true);
    setError(null);
    setSchemaNote(null);
    const baseRow = {
      parent_id: user.id,
      student_id: form.student_id,
      assignment_name: form.assignment_name.trim(),
      subject: form.subject,
      date: form.date,
      score: Number(form.score),
      points_possible: Number(form.points_possible),
      notes: null,
    };
    const { error: err } = await supabase.from('gradebook_entries').insert({
      ...baseRow,
      work_type: form.work_type,
      teacher_notes: combineTeacherNotes(form.noteChips, form.teacherNoteText),
    });
    if (err) {
      // Pre-schema-v2 database: retry without the new columns so the grade
      // still saves, and tell the parent what didn't stick.
      if (isMissingColumnError(err.message)) {
        const { error: retryErr } = await supabase.from('gradebook_entries').insert(baseRow);
        if (retryErr) {
          setBusy(false);
          setError(retryErr.message);
          return;
        }
        setSchemaNote(SCHEMA_NOTE);
      } else {
        setBusy(false);
        setError(err.message);
        return;
      }
    }
    const pct = percentage(Number(form.score), Number(form.points_possible));
    const assignmentName = form.assignment_name.trim();
    const studentId = form.student_id;
    setForm((f) => ({ ...f, assignment_name: '', score: '', noteChips: [], teacherNoteText: '' }));
    reload();
    if (pct >= 90) {
      const studentName = students.find((s) => s.id === studentId)?.first_name ?? 'Your student';
      const award = await awardCoins(
        user.id,
        studentId,
        COIN_AWARDS.grade90,
        `${pct}% on ${assignmentName}`,
      );
      if (award.balance !== null) {
        setCoinToast({
          amount: COIN_AWARDS.grade90,
          message: `${studentName} scored ${pct}% — ${award.balance} coins saved up.`,
        });
        window.setTimeout(() => setCoinToast(null), 4200);
      }
    }
    setBusy(false);
  }

  function startEdit(entry: GradebookEntry) {
    const { chips, freeText } = splitTeacherNotes(entry.teacher_notes);
    setEditForm({ work_type: effectiveWorkType(entry), noteChips: chips, teacherNoteText: freeText });
    setEditingId(entry.id);
    setError(null);
  }

  async function handleEditSave(entry: GradebookEntry) {
    if (!supabase) return;
    setEditBusy(true);
    setError(null);
    setSchemaNote(null);
    const teacherNotes = combineTeacherNotes(editForm.noteChips, editForm.teacherNoteText);
    const { error: err } = await supabase
      .from('gradebook_entries')
      .update({ work_type: editForm.work_type, teacher_notes: teacherNotes })
      .eq('id', entry.id);
    setEditBusy(false);
    if (err) {
      if (isMissingColumnError(err.message)) {
        setSchemaNote(
          'Work type and teacher notes need the database update (supabase/schema-v2.sql) before they can be saved. Run it in the Supabase SQL editor, then try again.',
        );
      } else {
        setError(err.message);
      }
      return;
    }
    setEntries((prev) =>
      prev.map((e) =>
        e.id === entry.id ? { ...e, work_type: editForm.work_type, teacher_notes: teacherNotes } : e,
      ),
    );
    setEditingId(null);
  }

  async function handleDelete(entry: GradebookEntry) {
    if (!supabase) return;
    if (!window.confirm(`Delete "${entry.assignment_name}"?`)) return;
    const { error: err } = await supabase.from('gradebook_entries').delete().eq('id', entry.id);
    if (err) setError(err.message);
    else reload();
  }

  const studentFor = (id: string) => students.find((st) => st.id === id);
  const summaryStudent = filterStudent ? studentFor(filterStudent) : null;
  const summaryLabel = summaryStudent
    ? `${summaryStudent.first_name} ${summaryStudent.last_name}`
    : 'All students';

  return (
    <div>
      <PageHeader
        eyebrow="Progress"
        title="Gradebook"
        subtitle="Record assignments and scores. Averages and letter grades calculate automatically — advancement decisions stay with you."
      />

      {error && <div className="alert-error mt-6">{error}</div>}
      {schemaNote && (
        <div className="mt-6 rounded-2xl bg-gold-50 px-5 py-4 text-[15px] leading-relaxed text-navy-800 ring-1 ring-gold-200">
          {schemaNote}
        </div>
      )}
      {coinToast && <CoinToast amount={coinToast.amount} message={coinToast.message} />}

      {studentsLoading ? (
        <LoadingState label="Loading gradebook…" />
      ) : students.length === 0 ? (
        <div className="card animate-fade-up mt-8">
          <EmptyState
            icon={<IconStudents className="h-8 w-8" />}
            title="Add a student first"
            actionTo="/students"
            actionLabel="Go to Students"
          >
            Grades belong to a student profile. Add your first learner, then come back to
            record assignments and watch averages grow.
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Summary cards ------------------------------------------------ */}
          <section
            className="animate-fade-up mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            style={{ animationDelay: '40ms' }}
            aria-label={`Summary for ${summaryLabel}`}
          >
            <div className="navy-panel overflow-hidden rounded-3xl p-6 text-white shadow-lift">
              <div className="relative">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-300">
                  Current Overall Average
                </p>
                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="font-display text-5xl font-semibold leading-none tracking-tight">
                    {summary.overall !== null ? `${summary.overall}%` : '—'}
                  </span>
                  {summary.overall !== null && (
                    <span className={`flex h-9 w-9 items-center justify-center rounded-full font-display text-lg font-bold ${gradeBadge(summary.overall)}`}>
                      {letterGrade(summary.overall)}
                    </span>
                  )}
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-gold-200 to-gold-500 transition-all duration-700"
                    style={{ width: `${Math.min(summary.overall ?? 0, 100)}%` }}
                  />
                </div>
                <p className="mt-3 text-sm text-navy-200">{summaryLabel}</p>
              </div>
            </div>

            <div className="card card-hover p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-navy-400">
                Attendance Rate
              </p>
              <p className="mt-3 font-display text-5xl font-semibold leading-none tracking-tight text-navy-900">
                {summary.attendance !== null ? `${summary.attendance}%` : '—'}
              </p>
              <p className="mt-3 text-sm text-navy-500">
                Excused days don&rsquo;t count against the rate.
              </p>
            </div>

            <div className="card card-hover p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-navy-400">
                Skills Mastered
              </p>
              <p className="mt-3 font-display text-5xl font-semibold leading-none tracking-tight text-navy-900">
                {summary.mastered}
              </p>
              <p className="mt-3 text-sm text-navy-500">Parent-approved mastery.</p>
            </div>

            <div className="card card-hover p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-navy-400">
                Assignments Completed
              </p>
              <p className="mt-3 font-display text-5xl font-semibold leading-none tracking-tight text-navy-900">
                {summary.assignments}
              </p>
              <p className="mt-3 text-sm text-navy-500">
                {summary.assignments === 1 ? 'gradebook entry' : 'gradebook entries'} recorded.
              </p>
            </div>
          </section>

          {/* Add a grade -------------------------------------------------- */}
          <form
            onSubmit={handleSubmit}
            className="card animate-fade-up relative mt-8 overflow-hidden p-6 sm:p-8"
            style={{ animationDelay: '80ms' }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-sky-100/90 blur-3xl"
            />
            <div className="relative">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
                  <IconGradebook className="h-5 w-5" />
                </span>
                <h2 className="section-title">Add a grade</h2>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <label className="label">
                  Student
                  <select required value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} className="input">
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                    ))}
                  </select>
                </label>
                <label className="label">
                  Assignment name
                  <input required value={form.assignment_name} onChange={(e) => setForm({ ...form, assignment_name: e.target.value })} className="input" placeholder="e.g. Multiplication quiz" />
                </label>
                <label className="label">
                  Subject
                  <select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value as Subject })} className="input">
                    <optgroup label="Core">
                      {CORE_SUBJECTS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </optgroup>
                    <optgroup label="Electives">
                      {ELECTIVE_SUBJECTS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </optgroup>
                  </select>
                </label>
                <label className="label">
                  Date
                  <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input" />
                </label>
                <label className="label">
                  Score
                  <input type="number" step="any" min="0" required value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} className="input" placeholder="e.g. 18" />
                </label>
                <label className="label">
                  Points possible
                  <input type="number" step="any" min="0.01" required value={form.points_possible} onChange={(e) => setForm({ ...form, points_possible: e.target.value })} className="input" />
                </label>
                <label className="label">
                  Work type
                  <select value={form.work_type} onChange={(e) => setForm({ ...form, work_type: e.target.value as WorkType })} className="input">
                    {WORK_TYPES.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-6">
                <p className="label">Teacher notes <span className="label-hint">(optional — tap any that fit)</span></p>
                <div className="mt-2">
                  <NoteChips
                    selected={form.noteChips}
                    onToggle={(chip) =>
                      setForm((f) => ({
                        ...f,
                        noteChips: f.noteChips.includes(chip)
                          ? f.noteChips.filter((c) => c !== chip)
                          : [...f.noteChips, chip],
                      }))
                    }
                  />
                </div>
                <input
                  value={form.teacherNoteText}
                  onChange={(e) => setForm({ ...form, teacherNoteText: e.target.value })}
                  className="input mt-3"
                  placeholder="Add your own note…"
                  aria-label="Teacher note (free text)"
                />
              </div>

              <button type="submit" disabled={busy} className="btn-primary mt-6">
                {busy ? 'Saving…' : 'Add grade'}
              </button>
            </div>
          </form>

          {/* Averages ----------------------------------------------------- */}
          <section className="animate-fade-up mt-8" style={{ animationDelay: '160ms' }}>
            <h2 className="section-title">Averages</h2>
            <p className="mt-1 text-sm text-navy-500">{QUARTER_HELP}</p>

            <h3 className="mt-5 text-[13px] font-bold uppercase tracking-[0.14em] text-navy-500">
              By subject
            </h3>
            {subjectAverages.length === 0 ? (
              <p className="mt-3 text-sm text-navy-500">No entries yet — subject averages will appear here.</p>
            ) : (
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {subjectAverages.map((s) => (
                  <div key={s.subject} className="card card-hover p-6">
                    <div className="flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${SUBJECT_STYLES[s.subject].dot}`} />
                      <span className="text-[13px] font-bold text-navy-700">{s.subject}</span>
                    </div>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="font-display text-4xl font-semibold leading-none tracking-tight text-navy-900">
                        {s.average}%
                      </span>
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold ${gradeBadge(s.average)}`}>
                        {letterGrade(s.average)}
                      </span>
                    </div>
                    <div className="mt-3.5 h-2 overflow-hidden rounded-full bg-navy-50">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ${SUBJECT_STYLES[s.subject].bar}`}
                        style={{ width: `${Math.min(s.average, 100)}%` }}
                      />
                    </div>
                    <p className="mt-2.5 text-sm text-navy-500">
                      {s.count} {s.count === 1 ? 'entry' : 'entries'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <PeriodAverageList title="By quarter" items={quarterAverages} />
              <PeriodAverageList title="By semester" items={semesterAverages} />
              <PeriodAverageList title="By school year" items={schoolYearAverages} />
            </div>
          </section>

          {(() => {
            const drawingStudent = students.find((st) => st.id === (filterStudent || selectedStudent));
            return drawingStudent ? (
              <RecentAnswerDrawings student={drawingStudent} />
            ) : null;
          })()}

          {/* Entries ------------------------------------------------------ */}
          <section className="card animate-fade-up mt-8 overflow-hidden" style={{ animationDelay: '240ms' }}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-50 px-6 py-5 sm:px-8">
              <div>
                <h2 className="section-title">Entries</h2>
                <p className="mt-0.5 text-sm text-navy-500">Newest first, across every subject.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={postedBy}
                  onChange={(e) => setPostedBy(e.target.value as PostedBy)}
                  className="input mt-0 w-auto rounded-full py-2 text-sm font-semibold"
                  aria-label="Filter by posted by"
                >
                  <option value="all">Posted by: everyone</option>
                  <option value="manual">Posted by: parent (manual)</option>
                  <option value="ai">Posted by: AI Teacher</option>
                  <option value="friday">Posted by: Friday Test</option>
                </select>
                <select
                  value={filterStudent}
                  onChange={(e) => { setFilterStudent(e.target.value); if (e.target.value) selectStudent(e.target.value); }}
                  className="input mt-0 w-auto rounded-full py-2 text-sm font-semibold"
                  aria-label="Filter by student"
                >
                  <option value="">All students</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <LoadingState label="Loading entries…" />
            ) : visible.length === 0 ? (
              <EmptyState icon={<IconGradebook className="h-8 w-8" />} title="No grades entered yet">
                Add your first assignment above — a quiz, a worksheet, a narration — and
                Valorship will keep the averages straight from there.
              </EmptyState>
            ) : (
              <div className="overflow-x-auto px-3 pb-4 pt-2 sm:px-5">
                <table className="data-table min-w-[920px]">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Student</th>
                      <th>Assignment</th>
                      <th>Subject</th>
                      <th>Work type</th>
                      <th>Score</th>
                      <th>%</th>
                      <th>Grade</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((e) => {
                      const pct = percentage(Number(e.score), Number(e.points_possible));
                      const student = studentFor(e.student_id);
                      const workType = effectiveWorkType(e);
                      const tag = gradeSourceTag(e.assignment_name, e.notes);
                      const legacyNote = !e.teacher_notes && e.notes && !tag ? e.notes : null;
                      const isEditing = editingId === e.id;
                      return (
                        <Fragment key={e.id}>
                          <tr>
                            <td className="whitespace-nowrap font-semibold text-navy-800">{e.date}</td>
                            <td>
                              <span className="flex items-center gap-2.5">
                                {student && (
                                  <Avatar firstName={student.first_name} lastName={student.last_name} size="h-8 w-8 text-[11px]" />
                                )}
                                <span className="whitespace-nowrap font-medium text-navy-900">
                                  {student ? `${student.first_name} ${student.last_name}` : 'Student'}
                                </span>
                              </span>
                            </td>
                            <td className="font-semibold text-navy-900">
                              {e.assignment_name}
                              {tag && (
                                <span className="pill ml-2 bg-gold-50 text-gold-700 ring-gold-300">
                                  {tag}
                                </span>
                              )}
                              {(e.teacher_notes || legacyNote) && (
                                <span className="mt-1 block text-[13px] font-medium text-navy-500">
                                  {e.teacher_notes || legacyNote}
                                </span>
                              )}
                            </td>
                            <td>
                              <span className={`pill whitespace-nowrap ${SUBJECT_STYLES[e.subject].pill}`}>
                                {e.subject}
                              </span>
                            </td>
                            <td>
                              <span className={`pill whitespace-nowrap ${WORK_TYPE_STYLES[workType]}`}>
                                {workType}
                              </span>
                            </td>
                            <td className="whitespace-nowrap text-navy-700">{e.score} / {e.points_possible}</td>
                            <td className="font-semibold text-navy-900">{pct}%</td>
                            <td>
                              <span className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold ${gradeBadge(pct)}`}>
                                {letterGrade(pct)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap text-right">
                              <button
                                onClick={() => (isEditing ? setEditingId(null) : startEdit(e))}
                                className="rounded-full px-3 py-1 text-[13px] font-semibold text-navy-700 transition hover:bg-navy-50 hover:text-navy-900"
                              >
                                {isEditing ? 'Close' : 'Edit'}
                              </button>
                              <button
                                onClick={() => handleDelete(e)}
                                className="rounded-full px-3 py-1 text-[13px] font-semibold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                          {isEditing && (
                            <tr>
                              <td colSpan={9} className="bg-navy-50/60">
                                <div className="grid gap-4 px-2 py-3 sm:grid-cols-[220px_1fr]">
                                  <label className="label">
                                    Work type
                                    <select
                                      value={editForm.work_type}
                                      onChange={(ev) => setEditForm({ ...editForm, work_type: ev.target.value as WorkType })}
                                      className="input"
                                    >
                                      {WORK_TYPES.map((w) => (
                                        <option key={w} value={w}>{w}</option>
                                      ))}
                                    </select>
                                  </label>
                                  <div>
                                    <p className="label">Teacher notes</p>
                                    <div className="mt-2">
                                      <NoteChips
                                        selected={editForm.noteChips}
                                        onToggle={(chip) =>
                                          setEditForm((f) => ({
                                            ...f,
                                            noteChips: f.noteChips.includes(chip)
                                              ? f.noteChips.filter((c) => c !== chip)
                                              : [...f.noteChips, chip],
                                          }))
                                        }
                                      />
                                    </div>
                                    <input
                                      value={editForm.teacherNoteText}
                                      onChange={(ev) => setEditForm({ ...editForm, teacherNoteText: ev.target.value })}
                                      className="input mt-3"
                                      placeholder="Add your own note…"
                                      aria-label="Teacher note (free text)"
                                    />
                                  </div>
                                </div>
                                <div className="flex gap-2 px-2 pb-2">
                                  <button
                                    type="button"
                                    disabled={editBusy}
                                    onClick={() => handleEditSave(e)}
                                    className="btn-primary btn-sm min-h-[40px] px-5"
                                  >
                                    {editBusy ? 'Saving…' : 'Save changes'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="btn-ghost btn-sm min-h-[40px] px-5"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
