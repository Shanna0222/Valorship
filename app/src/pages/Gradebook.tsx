import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import { SUBJECTS, letterGrade, percentage, type GradebookEntry, type Subject } from '../lib/types';

const inputCls =
  'mt-1 w-full rounded-lg border border-navy-200 px-3 py-2 outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200';

export default function Gradebook() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading } = useStudents();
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

  useEffect(() => {
    if (!form.student_id && students.length > 0) {
      setForm((f) => ({ ...f, student_id: students[0].id }));
    }
  }, [students, form.student_id]);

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
    setBusy(false);
    if (err) setError(err.message);
    else {
      setForm((f) => ({ ...f, assignment_name: '', score: '', notes: '' }));
      reload();
    }
  }

  async function handleDelete(entry: GradebookEntry) {
    if (!supabase) return;
    if (!window.confirm(`Delete "${entry.assignment_name}"?`)) return;
    const { error: err } = await supabase.from('gradebook_entries').delete().eq('id', entry.id);
    if (err) setError(err.message);
    else reload();
  }

  const studentName = (id: string) => {
    const s = students.find((st) => st.id === id);
    return s ? `${s.first_name} ${s.last_name}` : 'Student';
  };

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-navy-900">Gradebook</h1>
      <p className="mt-1 text-navy-600">
        Record assignments and scores. Averages and letter grades calculate automatically —
        advancement decisions stay with you.
      </p>

      {error && <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {studentsLoading ? (
        <p className="mt-8 text-navy-600">Loading…</p>
      ) : students.length === 0 ? (
        <p className="mt-8 rounded-xl border border-navy-100 bg-white p-6 text-navy-600">
          Add a student first on the Students page, then come back to enter grades.
        </p>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="mt-8 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-navy-900">Add a grade</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="block text-sm font-medium text-navy-700">
                Student
                <select required value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} className={inputCls}>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-navy-700">
                Assignment name
                <input required value={form.assignment_name} onChange={(e) => setForm({ ...form, assignment_name: e.target.value })} className={inputCls} placeholder="e.g. Multiplication quiz" />
              </label>
              <label className="block text-sm font-medium text-navy-700">
                Subject
                <select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value as Subject })} className={inputCls}>
                  {SUBJECTS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-navy-700">
                Date
                <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls} />
              </label>
              <label className="block text-sm font-medium text-navy-700">
                Score
                <input type="number" step="any" min="0" required value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} className={inputCls} placeholder="e.g. 18" />
              </label>
              <label className="block text-sm font-medium text-navy-700">
                Points possible
                <input type="number" step="any" min="0.01" required value={form.points_possible} onChange={(e) => setForm({ ...form, points_possible: e.target.value })} className={inputCls} />
              </label>
            </div>
            <button type="submit" disabled={busy} className="mt-5 rounded-lg bg-navy-800 px-4 py-2 font-semibold text-white hover:bg-navy-700 disabled:opacity-60">
              {busy ? 'Saving…' : 'Add grade'}
            </button>
          </form>

          <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border border-gold-200 bg-gold-50 p-5">
              <div className="text-3xl font-bold text-navy-900">
                {averages.overall !== null ? `${averages.overall}%` : '—'}
              </div>
              <div className="mt-1 font-medium text-navy-800">
                Overall average {averages.overall !== null ? `(${letterGrade(averages.overall)})` : ''}
              </div>
              <div className="text-sm text-navy-500">{visible.length} entries</div>
            </div>
            {averages.subjects.map((s) => (
              <div key={s.subject} className="rounded-2xl border border-navy-100 bg-white p-5 shadow-sm">
                <div className="text-3xl font-bold text-navy-900">
                  {s.average !== null ? `${s.average}%` : '—'}
                </div>
                <div className="mt-1 font-medium text-navy-800">
                  {s.subject} {s.average !== null ? `(${letterGrade(s.average)})` : ''}
                </div>
                <div className="text-sm text-navy-500">{s.count} entries</div>
              </div>
            ))}
          </section>

          <section className="mt-8 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-bold text-navy-900">Entries</h2>
              <select value={filterStudent} onChange={(e) => setFilterStudent(e.target.value)} className="rounded-lg border border-navy-200 px-3 py-2 text-sm">
                <option value="">All students</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                ))}
              </select>
            </div>
            {loading ? (
              <p className="mt-4 text-navy-600">Loading…</p>
            ) : visible.length === 0 ? (
              <p className="mt-4 text-navy-600">No grades entered yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-navy-100 text-navy-500">
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Student</th>
                      <th className="py-2 pr-4 font-medium">Assignment</th>
                      <th className="py-2 pr-4 font-medium">Subject</th>
                      <th className="py-2 pr-4 font-medium">Score</th>
                      <th className="py-2 pr-4 font-medium">%</th>
                      <th className="py-2 pr-4 font-medium">Grade</th>
                      <th className="py-2 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((e) => {
                      const pct = percentage(Number(e.score), Number(e.points_possible));
                      return (
                        <tr key={e.id} className="border-b border-navy-50">
                          <td className="py-2 pr-4 whitespace-nowrap">{e.date}</td>
                          <td className="py-2 pr-4">{studentName(e.student_id)}</td>
                          <td className="py-2 pr-4 font-medium text-navy-900">{e.assignment_name}</td>
                          <td className="py-2 pr-4">{e.subject}</td>
                          <td className="py-2 pr-4">{e.score} / {e.points_possible}</td>
                          <td className="py-2 pr-4">{pct}%</td>
                          <td className="py-2 pr-4 font-semibold">{letterGrade(pct)}</td>
                          <td className="py-2 text-right">
                            <button onClick={() => handleDelete(e)} className="text-sm font-medium text-red-700 hover:underline">Delete</button>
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
