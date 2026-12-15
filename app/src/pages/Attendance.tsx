import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import { Avatar, CoinToast, EmptyState, IconCalendar, IconStudents, LoadingState, PageHeader } from '../components/ui';
import { COIN_AWARDS, awardCoins } from '../lib/rewards';
import { ATTENDANCE_STATUSES, type AttendanceRecord, type AttendanceStatus } from '../lib/types';
import BreakBanner from '../components/BreakBanner';
import { breakForStudent, fetchBreaks, parseDateString, type SchoolBreak } from '../lib/breaks';

const statusStyles: Record<AttendanceStatus, { pill: string; dot: string }> = {
  Present: { pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  Absent: { pill: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
  Excused: { pill: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
  'Educational Activity': { pill: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-500' },
};

function StatusPill({ status }: { status: AttendanceStatus }) {
  const s = statusStyles[status];
  return (
    <span className={`pill whitespace-nowrap ${s.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

export default function Attendance() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading, selectedStudent, selectStudent } = useStudents();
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
  const [coinToast, setCoinToast] = useState<{ amount: number; message: string } | null>(null);
  const [breaks, setBreaks] = useState<SchoolBreak[]>([]);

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
    fetchBreaks().then(({ breaks: loaded }) => setBreaks(loaded));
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
    if (err) {
      setBusy(false);
      setError(err.message);
      return;
    }
    setForm((f) => ({ ...f, activity: '', notes: '' }));
    reload();
    if (form.status === 'Present') {
      const studentName = students.find((s) => s.id === form.student_id)?.first_name ?? 'Your student';
      const award = await awardCoins(
        user.id,
        form.student_id,
        COIN_AWARDS.attendancePresent,
        `Present day on ${form.date}`,
      );
      if (award.balance !== null) {
        setCoinToast({
          amount: COIN_AWARDS.attendancePresent,
          message: `${studentName} showed up and earned it — ${award.balance} coins saved up.`,
        });
        window.setTimeout(() => setCoinToast(null), 4200);
      }
    }
    setBusy(false);
  }

  async function handleDelete(r: AttendanceRecord) {
    if (!supabase) return;
    if (!window.confirm('Delete this attendance record?')) return;
    const { error: err } = await supabase.from('attendance_records').delete().eq('id', r.id);
    if (err) setError(err.message);
    else reload();
  }

  const studentFor = (id: string) => students.find((st) => st.id === id);

  return (
    <div>
      <PageHeader
        eyebrow="Daily records"
        title="Attendance"
        subtitle="Log each school day in seconds. Dated records double as your attendance evidence for the year."
      />

      {error && <div className="alert-error mt-6">{error}</div>}
      <BreakBanner />
      {coinToast && <CoinToast amount={coinToast.amount} message={coinToast.message} />}

      {studentsLoading ? (
        <LoadingState label="Loading attendance…" />
      ) : students.length === 0 ? (
        <div className="card animate-fade-up mt-8">
          <EmptyState
            icon={<IconStudents className="h-8 w-8" />}
            title="Add a student first"
            actionTo="/students"
            actionLabel="Go to Students"
          >
            Attendance is logged per child, so add a student profile first — then come back
            here to record school days.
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
              className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-emerald-100/80 blur-3xl"
            />
            <div className="relative">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
                  <IconCalendar className="h-5 w-5" />
                </span>
                <h2 className="section-title">Log attendance</h2>
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <label className="label">
                  Student
                  <select required value={form.student_id} onChange={(e) => setForm({ ...form, student_id: e.target.value })} className="input">
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                    ))}
                  </select>
                </label>
                <label className="label">
                  Date
                  <input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="input" />
                </label>
                <label className="label">
                  Status
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as AttendanceStatus })} className="input">
                    {ATTENDANCE_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="label">
                  Educational activity <span className="label-hint">(optional)</span>
                  <input value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} className="input" placeholder="e.g. Library trip, science museum" />
                </label>
                <label className="label sm:col-span-2 lg:col-span-4">
                  Notes <span className="label-hint">(optional)</span>
                  <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" placeholder="Anything worth remembering about today…" />
                </label>
              </div>

              {(() => {
                const breakOnDate = form.student_id
                  ? breakForStudent(breaks, form.student_id, parseDateString(form.date))
                  : null;
                return breakOnDate ? (
                  <div className="mt-6 rounded-2xl bg-gold-50 px-5 py-4 ring-1 ring-gold-200">
                    <p className="text-[15px] leading-relaxed text-navy-800">
                      🎄 This date is during <strong>{breakOnDate.name}</strong> — a break day.
                      It should not count against your student. Log it as Excused with a break
                      note, or just skip logging break days.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          status: 'Excused',
                          notes: f.notes || `${breakOnDate.name} — school break`,
                        }))
                      }
                      className="btn-ghost btn-sm mt-3 min-h-[44px] px-4"
                    >
                      Mark Excused — {breakOnDate.name}
                    </button>
                  </div>
                ) : null;
              })()}

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button type="submit" disabled={busy} className="btn-primary">
                  {busy ? 'Saving…' : 'Log attendance'}
                </button>
                <StatusPill status={form.status} />
              </div>
            </div>
          </form>

          <section className="card animate-fade-up mt-8 overflow-hidden" style={{ animationDelay: '160ms' }}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-navy-50 px-6 py-5 sm:px-8">
              <div>
                <h2 className="section-title">Attendance records</h2>
                <p className="mt-0.5 text-sm text-navy-500">
                  {visible.length} {visible.length === 1 ? 'day' : 'days'} shown
                </p>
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

            <div className="flex flex-wrap gap-2 px-6 pt-5 sm:px-8">
              {ATTENDANCE_STATUSES.map((s) => (
                <span key={s} className={`pill ${statusStyles[s].pill}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${statusStyles[s].dot}`} />
                  {s}
                  <span className="rounded-full bg-white/70 px-1.5 py-px text-[11px] font-extrabold">
                    {summary[s]}
                  </span>
                </span>
              ))}
            </div>

            {loading ? (
              <LoadingState label="Loading records…" />
            ) : visible.length === 0 ? (
              <EmptyState icon={<IconCalendar className="h-8 w-8" />} title="No attendance logged yet">
                Your first entry will appear here. Most families log the day right after
                lessons — it quickly becomes a happy little ritual.
              </EmptyState>
            ) : (
              <div className="overflow-x-auto px-3 pb-4 pt-2 sm:px-5">
                <table className="data-table min-w-[640px]">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Student</th>
                      <th>Status</th>
                      <th>Activity / notes</th>
                      <th><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => {
                      const student = studentFor(r.student_id);
                      return (
                        <tr key={r.id}>
                          <td className="whitespace-nowrap font-semibold text-navy-800">{r.date}</td>
                          <td>
                            <span className="flex items-center gap-2.5">
                              {student && (
                                <Avatar firstName={student.first_name} lastName={student.last_name} size="h-8 w-8 text-[11px]" />
                              )}
                              <span className="font-medium text-navy-900">
                                {student ? `${student.first_name} ${student.last_name}` : 'Student'}
                              </span>
                            </span>
                          </td>
                          <td>
                            <span className="flex flex-wrap items-center gap-1.5">
                              <StatusPill status={r.status} />
                              {breakForStudent(breaks, r.student_id, parseDateString(r.date)) && (
                                <span className="pill bg-gold-50 text-gold-700 ring-gold-200">Break day</span>
                              )}
                            </span>
                          </td>
                          <td className="text-navy-600">{[r.activity, r.notes].filter(Boolean).join(' — ') || '—'}</td>
                          <td className="text-right">
                            <button
                              onClick={() => handleDelete(r)}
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

          <p className="mt-6 text-center text-sm text-navy-500">
            Need a summary for your records?{' '}
            <Link to="/reports" className="link-gold">
              See Progress Reports
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
