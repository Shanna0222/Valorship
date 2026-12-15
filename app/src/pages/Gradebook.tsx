import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import { Avatar, CoinToast, EmptyState, IconGradebook, IconStudents, LoadingState, PageHeader } from '../components/ui';
import { COIN_AWARDS, awardCoins } from '../lib/rewards';
import { SUBJECTS, letterGrade, percentage, type GradebookEntry, type Subject } from '../lib/types';
import { gradeSourceTag } from '../lib/gradebook';

const SUBJECT_STYLES: Record<Subject, { pill: string; bar: string; dot: string }> = {
  Math: { pill: 'bg-indigo-50 text-indigo-700 ring-indigo-200', bar: 'from-indigo-500 to-royal-600', dot: 'bg-indigo-500' },
  'Reading / Language Arts': { pill: 'bg-rose-50 text-rose-700 ring-rose-200', bar: 'from-rose-400 to-rose-600', dot: 'bg-rose-500' },
  Science: { pill: 'bg-teal-50 text-teal-700 ring-teal-200', bar: 'from-teal-400 to-teal-600', dot: 'bg-teal-500' },
  'Social Studies': { pill: 'bg-amber-50 text-amber-700 ring-amber-200', bar: 'from-amber-400 to-gold-600', dot: 'bg-amber-500' },
};

function gradeBadge(pct: number): string {
  if (pct >= 90) return 'bg-emerald-500 text-white';
  if (pct >= 80) return 'bg-teal-500 text-white';
  if (pct >= 70) return 'bg-amber-400 text-navy-950';
  if (pct >= 60) return 'bg-orange-400 text-white';
  return 'bg-rose-500 text-white';
}

export default function Gradebook() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading, selectedStudent, selectStudent } = useStudents();
  const [entries, setEntries] = useState<GradebookEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStudent, setFilterStudent] = useState('');
  const [form, setForm] = useState({
    student_id: '',
    assignment_name: '',
    subject: 'Math' as Subject,
    date: new Date().toISOString().slice(0, 10),
    score: '',
    points_possible: '100',
    notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [coinToast, setCoinToast] = useState<{ amount: number; message: string } | null>(null);

  const reload = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: err } = await supabase
      .from('gradebook_entries')
      .select('*')
      .order('date', { ascending: false })
      .limit(500);
    if (err) setError(err.message);
    setEntries((data as GradebookEntry[]) ?? []);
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

  const visible = useMemo(
    () => (filterStudent ? entries.filter((e) => e.student_id === filterStudent) : entries),
    [entries, filterStudent],
  );

  const averages = useMemo(() => {
    const bySubject = new Map<Subject, { total: number; count: number }>();
    let total = 0;
    visible.forEach((e) => {
      const pct = percentage(Number(e.score), Number(e.points_possible));
      total += pct;
      const cur = bySubject.get(e.subject) ?? { total: 0, count: 0 };
      cur.total += pct;
      cur.count += 1;
      bySubject.set(e.subject, cur);
    });
    return {
      overall: visible.length ? Math.round((total / visible.length) * 10) / 10 : null,
      subjects: SUBJECTS.map((subject) => {
        const cur = bySubject.get(subject);
        return {
          subject,
          average: cur ? Math.round((cur.total / cur.count) * 10) / 10 : null,
          count: cur?.count ?? 0,
        };
      }),
    };
  }, [visible]);

  if (!configured) return <SetupNotice />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user || !form.student_id) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.from('gradebook_entries').insert({
      parent_id: user.id,
      student_id: form.student_id,
      assignment_name: form.assignment_name.trim(),
      subject: form.subject,
      date: form.date,
      score: Number(form.score),
      points_possible: Number(form.points_possible),
      notes: form.notes.trim() || null,
    });
    if (err) {
      setBusy(false);
      setError(err.message);
      return;
    }
    const pct = percentage(Number(form.score), Number(form.points_possible));
    const assignmentName = form.assignment_name.trim();
    setForm((f) => ({ ...f, assignment_name: '', score: '', notes: '' }));
    reload();
    if (pct >= 90) {
      const studentName = students.find((s) => s.id === form.student_id)?.first_name ?? 'Your student';
      const award = await awardCoins(
        user.id,
        form.student_id,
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

  async function handleDelete(entry: GradebookEntry) {
    if (!supabase) return;
    if (!window.confirm(`Delete "${entry.assignment_name}"?`)) return;
    const { error: err } = await supabase.from('gradebook_entries').delete().eq('id', entry.id);
    if (err) setError(err.message);
    else reload();
  }

  const studentFor = (id: string) => students.find((st) => st.id === id);

  return (
    <div>
      <PageHeader
        eyebrow="Progress"
        title="Gradebook"
        subtitle="Record assignments and scores. Averages and letter grades calculate automatically — advancement decisions stay with you."
      />

      {error && <div className="alert-error mt-6">{error}</div>}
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
                    {SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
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
              </div>

              <button type="submit" disabled={busy} className="btn-primary mt-6">
                {busy ? 'Saving…' : 'Add grade'}
              </button>
            </div>
          </form>

          {/* Averages ----------------------------------------------------- */}
          <section className="animate-fade-up mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5" style={{ animationDelay: '160ms' }}>
            <div className="navy-panel overflow-hidden rounded-3xl p-6 text-white shadow-lift sm:col-span-2 lg:col-span-1">
              <div className="relative">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-300">
                  Overall average
                </p>
                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="font-display text-5xl font-semibold leading-none tracking-tight">
                    {averages.overall !== null ? `${averages.overall}%` : '—'}
                  </span>
                  {averages.overall !== null && (
                    <span className={`flex h-9 w-9 items-center justify-center rounded-full font-display text-lg font-bold ${gradeBadge(averages.overall)}`}>
                      {letterGrade(averages.overall)}
                    </span>
                  )}
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-gold-200 to-gold-500 transition-all duration-700"
                    style={{ width: `${Math.min(averages.overall ?? 0, 100)}%` }}
                  />
                </div>
                <p className="mt-3 text-sm text-navy-200">
                  {visible.length} {visible.length === 1 ? 'entry' : 'entries'}
                </p>
              </div>
            </div>

            {averages.subjects.map((s) => (
              <div key={s.subject} className="card card-hover p-6">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${SUBJECT_STYLES[s.subject].dot}`} />
                  <span className="text-[13px] font-bold text-navy-700">{s.subject}</span>
                </div>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-semibold leading-none tracking-tight text-navy-900">
                    {s.average !== null ? `${s.average}%` : '—'}
                  </span>
                  {s.average !== null && (
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold ${gradeBadge(s.average)}`}>
                      {letterGrade(s.average)}
                    </span>
                  )}
                </div>
                <div className="mt-3.5 h-2 overflow-hidden rounded-full bg-navy-50">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-700 ${SUBJECT_STYLES[s.subject].bar}`}
                    style={{ width: `${Math.min(s.average ?? 0, 100)}%` }}
                  />
                </div>
                <p className="mt-2.5 text-sm text-navy-500">
                  {s.count} {s.count === 1 ? 'entry' : 'entries'}
                </p>
              </div>
            ))}
          </section>

          {/* Entries ------------------------------------------------------ */}
          <section className="card animate-fade-up mt-8 overflow-hidden" style={{ animationDelay: '240ms' }}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-50 px-6 py-5 sm:px-8">
              <div>
                <h2 className="section-title">Entries</h2>
                <p className="mt-0.5 text-sm text-navy-500">Newest first, across every subject.</p>
              </div>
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

            {loading ? (
              <LoadingState label="Loading entries…" />
            ) : visible.length === 0 ? (
              <EmptyState icon={<IconGradebook className="h-8 w-8" />} title="No grades entered yet">
                Add your first assignment above — a quiz, a worksheet, a narration — and
                Valorship will keep the averages straight from there.
              </EmptyState>
            ) : (
              <div className="overflow-x-auto px-3 pb-4 pt-2 sm:px-5">
                <table className="data-table min-w-[760px]">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Student</th>
                      <th>Assignment</th>
                      <th>Subject</th>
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
                      return (
                        <tr key={e.id}>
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
                            {gradeSourceTag(e.assignment_name, e.notes) && (
                              <span className="pill ml-2 bg-gold-50 text-gold-700 ring-gold-300">
                                {gradeSourceTag(e.assignment_name, e.notes)}
                              </span>
                            )}
                          </td>
                          <td>
                            <span className={`pill whitespace-nowrap ${SUBJECT_STYLES[e.subject].pill}`}>
                              {e.subject}
                            </span>
                          </td>
                          <td className="whitespace-nowrap text-navy-700">{e.score} / {e.points_possible}</td>
                          <td className="font-semibold text-navy-900">{pct}%</td>
                          <td>
                            <span className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-[15px] font-bold ${gradeBadge(pct)}`}>
                              {letterGrade(pct)}
                            </span>
                          </td>
                          <td className="text-right">
                            <button
                              onClick={() => handleDelete(e)}
                              className="rounded-full px-3 py-1 text-[13px] font-semibold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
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
