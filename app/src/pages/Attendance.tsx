import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import { ATTENDANCE_STATUSES, type AttendanceRecord, type AttendanceStatus } from '../lib/types';

const inputCls =
  'mt-1 w-full rounded-lg border border-navy-200 px-3 py-2 outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200';

const statusColors: Record<AttendanceStatus, string> = {
  Present: 'bg-green-100 text-green-800',
  Absent: 'bg-red-100 text-red-700',
  Excused: 'bg-amber-100 text-amber-800',
  'Educational Activity': 'bg-navy-100 text-navy-800',
};

export default function Attendance() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading } = useStudents();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStudent, setFilterStudent] = useState('');
  const [form, setForm] = useState({
    student_id: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'Present' as AttendanceStatus,
    activity: '',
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
      .from('attendance_records')
      .select('*')
      .order('date', { ascending: false })
      .limit(200);
    if (err) setError(err.message);
    setRecords((data as AttendanceRecord[]) ?? []);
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
    () => (filterStudent ? records.filter((r) => r.student_id === filterStudent) : records),
    [records, filterStudent],
  );

  const summary = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      Present: 0,
      Absent: 0,
      Excused: 0,
      'Educational Activity': 0,
    };
    visible.forEach((r) => {
      counts[r.status] += 1;
    });
    return counts;
  }, [visible]);

  if (!configured) return <SetupNotice />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user || !form.student_id) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.from('attendance_records').insert({
      parent_id: user.id,
      student_id: form.student_id,
      date: form.date,
      status: form.status,
      activity: form.activity.trim() || null,
      notes: form.notes.trim() || null,
    });
    setBusy(false);
    if (err) setError(err.message);
    else {
      setForm((f) => ({ ...f, activity: '', notes: '' }));
      reload();
    }
  }

  async function handleDelete(r: AttendanceRecord) {
    if (!supabase) return;
    if (!window.confirm('Delete this attendance record?')) return;
    const { error: err } = await supabase.from('attendance_records').delete().eq('id', r.id);
    if (err) setError(err.message);
    else reload();
  }

  const studentName = (id: string) => {
    const s = students.find((st) => st.id === id);
    return s ? `${s.first_name} ${s.last_name}` : 'Student';
  };

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-navy-900">Attendance</h1>
      <p className="mt-1 text-navy-600">Log each school day. Dated records double as your attendance evidence.</p>

      {error && <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {studentsLoading ? (
        <p className="mt-8 text-navy-600">Loading…</p>
      ) : students.length === 0 ? (
        <p className="mt-8 rounded-xl border border-navy-100 bg-white p-6 text-navy-600">
          Add a student first on the Students page, then come back to log attendance.
        </p>
      ) : (
        <>
          <form onSubmit={handleSubmit} className="mt-8 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold text-navy-900">Log attendance</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block text-sm font-medium text-navy-700">
                Student
                <select required value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} className={inputCls}>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-navy-700">
                Date
                <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={inputCls} />
              </label>
              <label className="block text-sm font-medium text-navy-700">
                Status
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AttendanceStatus })} className={inputCls}>
                  {ATTENDANCE_STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-navy-700">
                Educational activity <span className="font-normal text-navy-400">(optional)</span>
                <input value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} className={inputCls} placeholder="e.g. Library trip, science museum" />
              </label>
              <label className="block text-sm font-medium text-navy-700 sm:col-span-2 lg:col-span-4">
                Notes <span className="font-normal text-navy-400">(optional)</span>
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} />
              </label>
            </div>
            <button type="submit" disabled={busy} className="mt-5 rounded-lg bg-navy-800 px-4 py-2 font-semibold text-white hover:bg-navy-700 disabled:opacity-60">
              {busy ? 'Saving…' : 'Log attendance'}
            </button>
          </form>

          <section className="mt-8 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-xl font-bold text-navy-900">Attendance records</h2>
              <select value={filterStudent} onChange={(e) => setFilterStudent(e.target.value)} className="rounded-lg border border-navy-200 px-3 py-2 text-sm">
                <option value="">All students</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                ))}
              </select>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              {ATTENDANCE_STATUSES.map((s) => (
                <span key={s} className={`rounded-full px-3 py-1 font-medium ${statusColors[s]}`}>
                  {s}: {summary[s]}
                </span>
              ))}
            </div>
            {loading ? (
              <p className="mt-4 text-navy-600">Loading…</p>
            ) : visible.length === 0 ? (
              <p className="mt-4 text-navy-600">No attendance logged yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-navy-100 text-navy-500">
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Student</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 pr-4 font-medium">Activity / notes</th>
                      <th className="py-2 font-medium" />
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => (
                      <tr key={r.id} className="border-b border-navy-50">
                        <td className="py-2 pr-4 whitespace-nowrap">{r.date}</td>
                        <td className="py-2 pr-4">{studentName(r.student_id)}</td>
                        <td className="py-2 pr-4">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[r.status]}`}>{r.status}</span>
                        </td>
                        <td className="py-2 pr-4 text-navy-600">{[r.activity, r.notes].filter(Boolean).join(' — ')}</td>
                        <td className="py-2 text-right">
                          <button onClick={() => handleDelete(r)} className="text-sm font-medium text-red-700 hover:underline">Delete</button>
                        </td>
                      </tr>
                    ))}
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
