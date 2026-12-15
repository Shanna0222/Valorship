import { Fragment, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import { Avatar, CoinToast, EmptyState, IconCalendar, IconStudents, LoadingState, PageHeader } from '../components/ui';
import { COIN_AWARDS, awardCoins } from '../lib/rewards';
import {
  ATTENDANCE_STATUSES,
  ATTENDED_STATUSES,
  type AttendanceRecord,
  type AttendanceStatus,
} from '../lib/types';
import { attendanceRate } from '../lib/progress';
import BreakBanner from '../components/BreakBanner';
import { breakForStudent, fetchBreaks, parseDateString, type SchoolBreak } from '../lib/breaks';

const statusStyles: Record<AttendanceStatus, { pill: string; dot: string }> = {
  Present: { pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200', dot: 'bg-emerald-500' },
  Absent: { pill: 'bg-rose-50 text-rose-700 ring-rose-200', dot: 'bg-rose-500' },
  Excused: { pill: 'bg-amber-50 text-amber-700 ring-amber-200', dot: 'bg-amber-500' },
  'Educational Activity': { pill: 'bg-sky-50 text-sky-700 ring-sky-200', dot: 'bg-sky-500' },
  'Field Trip': { pill: 'bg-violet-50 text-violet-700 ring-violet-200', dot: 'bg-violet-500' },
  'Learning Videos': { pill: 'bg-indigo-50 text-indigo-700 ring-indigo-200', dot: 'bg-indigo-500' },
  'Reading Day': { pill: 'bg-pink-50 text-pink-700 ring-pink-200', dot: 'bg-pink-500' },
};

function StatusPill({ status }: { status: AttendanceStatus }) {
  const s = statusStyles[status] ?? {
    pill: 'bg-navy-50 text-navy-700 ring-navy-200',
    dot: 'bg-navy-400',
  };
  return (
    <span className={`pill whitespace-nowrap ${s.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

/**
 * True when the error means schema-v2 hasn't run yet and the database still
 * rejects the newer statuses (Field Trip / Learning Videos / Reading Day).
 */
function isStatusConstraintError(message: string): boolean {
  return /attendance_records_status_check|check constraint|violates check/i.test(message);
}

const SCHEMA_NOTE =
  'That status needs the database update (supabase/schema-v2.sql) before it can be saved. Run it in the Supabase SQL editor — or log today as Present or Educational Activity in the meantime.';

export default function Attendance() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading, selectedStudent, selectStudent } = useStudents();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [schemaNote, setSchemaNote] = useState<string | null>(null);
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    date: '',
    status: 'Present' as AttendanceStatus,
    activity: '',
    notes: '',
  });
  const [editBusy, setEditBusy] = useState(false);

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
      .limit(1000);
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
    const counts = Object.fromEntries(
      ATTENDANCE_STATUSES.map((s) => [s, 0]),
    ) as Record<AttendanceStatus, number>;
    visible.forEach((r) => {
      if (r.status in counts) counts[r.status] += 1;
    });
    return counts;
  }, [visible]);

  const rate = useMemo(() => attendanceRate(visible), [visible]);
  const attendedDays = useMemo(
    () => visible.filter((r) => ATTENDED_STATUSES.includes(r.status)).length,
    [visible],
  );

  if (!configured) return <SetupNotice />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user || !form.student_id) return;
    setBusy(true);
    setError(null);
    setSchemaNote(null);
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
      if (isStatusConstraintError(err.message)) setSchemaNote(SCHEMA_NOTE);
      else setError(err.message);
      return;
    }
    const { student_id: studentId, date, status } = form;
    setForm((f) => ({ ...f, activity: '', notes: '' }));
    reload();
    // Every attended day earns the same +5 — Present, Field Trip,
    // Educational Activity, Learning Videos, and Reading Day alike.
    // (Awarded on log only, never on edit, so a day can't pay out twice.)
    if (ATTENDED_STATUSES.includes(status)) {
      const studentName = students.find((s) => s.id === studentId)?.first_name ?? 'Your student';
      const award = await awardCoins(
        user.id,
        studentId,
        COIN_AWARDS.attendancePresent,
        `${status} day on ${date}`,
      );
      if (award.balance !== null) {
        setCoinToast({
          amount: COIN_AWARDS.attendancePresent,
          message:
            status === 'Present'
              ? `${studentName} showed up and earned it — ${award.balance} coins saved up.`
              : `${studentName}'s ${status.toLowerCase()} day counts — ${award.balance} coins saved up.`,
        });
        window.setTimeout(() => setCoinToast(null), 4200);
      }
    }
    setBusy(false);
  }

  function startEdit(r: AttendanceRecord) {
    setEditForm({
      date: r.date,
      status: r.status,
      activity: r.activity ?? '',
      notes: r.notes ?? '',
    });
    setEditingId(r.id);
    setError(null);
  }

  async function handleEditSave(r: AttendanceRecord) {
    if (!supabase) return;
    setEditBusy(true);
    setError(null);
    setSchemaNote(null);
    // No coin award on edit — the day already paid out (or not) when logged,
    // and re-awarding here would double-pay.
    const { error: err } = await supabase
      .from('attendance_records')
      .update({
        date: editForm.date,
        status: editForm.status,
        activity: editForm.activity.trim() || null,
        notes: editForm.notes.trim() || null,
      })
      .eq('id', r.id);
    setEditBusy(false);
    if (err) {
      if (isStatusConstraintError(err.message)) setSchemaNote(SCHEMA_NOTE);
      else setError(err.message);
      return;
    }
    setEditingId(null);
    reload();
  }

  async function handleDelete(r: AttendanceRecord) {
    if (!supabase) return;
    if (!window.confirm('Delete this attendance record?')) return;
    const { error: err } = await supabase.from('attendance_records').delete().eq('id', r.id);
    if (err) setError(err.message);
    else reload();
  }

  const studentFor = (id: string) => students.find((st) => st.id === id);
  const rateStudent = filterStudent ? studentFor(filterStudent) : null;

  return (
    <div>
      <PageHeader
        eyebrow="Daily records"
        title="Attendance"
        subtitle="Log each school day in seconds. Dated records double as your attendance evidence for the year."
      />

      {error && <div className="alert-error mt-6">{error}</div>}
      {schemaNote && (
        <div className="mt-6 rounded-2xl bg-gold-50 px-5 py-4 text-[15px] leading-relaxed text-navy-800 ring-1 ring-gold-200">
          {schemaNote}
        </div>
      )}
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
                {ATTENDED_STATUSES.includes(form.status) && (
                  <span className="text-sm font-semibold text-navy-500">
                    Counts as a school day · +{COIN_AWARDS.attendancePresent} Valor Coins
                  </span>
                )}
              </div>
            </div>
          </form>

          {/* Attendance rate ---------------------------------------------- */}
          <section
            className="animate-fade-up mt-8 grid gap-4 sm:grid-cols-[auto_1fr]"
            style={{ animationDelay: '120ms' }}
            aria-label="Attendance rate"
          >
            <div className="navy-panel overflow-hidden rounded-3xl p-6 text-white shadow-lift sm:min-w-[240px]">
              <div className="relative">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-300">
                  Attendance Rate
                </p>
                <p className="mt-3 font-display text-5xl font-semibold leading-none tracking-tight">
                  {rate !== null ? `${rate}%` : '—'}
                </p>
                <p className="mt-3 text-sm text-navy-200">
                  {rateStudent ? `${rateStudent.first_name} ${rateStudent.last_name}` : 'All students'}
                  {' · '}
                  {attendedDays} attended · {summary.Absent} absent · {summary.Excused} excused
                </p>
              </div>
            </div>
            <div className="card flex items-center p-6">
              <p className="text-[15px] leading-relaxed text-navy-700">
                <strong className="text-navy-900">How the rate works:</strong> Present,
                Educational Activity, Field Trip, Learning Videos, and Reading Day all count
                as attended school days. Absent days count against the rate. Excused days are
                left out entirely, so an excused day never hurts it.
              </p>
            </div>
          </section>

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
                <table className="data-table min-w-[720px]">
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
                      const isEditing = editingId === r.id;
                      return (
                        <Fragment key={r.id}>
                          <tr>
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
                            <td className="text-navy-600">
                              {r.activity && <span className="font-medium text-navy-800">{r.activity}</span>}
                              {r.activity && r.notes && <span> — </span>}
                              {r.notes && <span>{r.notes}</span>}
                              {!r.activity && !r.notes && '—'}
                            </td>
                            <td className="whitespace-nowrap text-right">
                              <button
                                onClick={() => (isEditing ? setEditingId(null) : startEdit(r))}
                                className="rounded-full px-3 py-1 text-[13px] font-semibold text-navy-700 transition hover:bg-navy-50 hover:text-navy-900"
                              >
                                {isEditing ? 'Close' : 'Edit'}
                              </button>
                              <button
                                onClick={() => handleDelete(r)}
                                className="rounded-full px-3 py-1 text-[13px] font-semibold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                          {isEditing && (
                            <tr>
                              <td colSpan={5} className="bg-navy-50/60">
                                <div className="grid gap-4 px-2 py-3 sm:grid-cols-2 lg:grid-cols-4">
                                  <label className="label">
                                    Date
                                    <input
                                      type="date"
                                      required
                                      value={editForm.date}
                                      onChange={(ev) => setEditForm({ ...editForm, date: ev.target.value })}
                                      className="input"
                                    />
                                  </label>
                                  <label className="label">
                                    Status
                                    <select
                                      value={editForm.status}
                                      onChange={(ev) => setEditForm({ ...editForm, status: ev.target.value as AttendanceStatus })}
                                      className="input"
                                    >
                                      {ATTENDANCE_STATUSES.map((s) => (
                                        <option key={s} value={s}>{s}</option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="label">
                                    Educational activity
                                    <input
                                      value={editForm.activity}
                                      onChange={(ev) => setEditForm({ ...editForm, activity: ev.target.value })}
                                      className="input"
                                      placeholder="e.g. Library trip, science museum"
                                    />
                                  </label>
                                  <label className="label">
                                    Notes
                                    <input
                                      value={editForm.notes}
                                      onChange={(ev) => setEditForm({ ...editForm, notes: ev.target.value })}
                                      className="input"
                                      placeholder="Anything worth remembering…"
                                    />
                                  </label>
                                </div>
                                <div className="flex flex-wrap items-center gap-2 px-2 pb-2">
                                  <button
                                    type="button"
                                    disabled={editBusy}
                                    onClick={() => handleEditSave(r)}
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
                                  <span className="text-[13px] text-navy-500">
                                    Editing doesn&rsquo;t change Valor Coins already earned.
                                  </span>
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
