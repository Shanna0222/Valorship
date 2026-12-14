import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabaseClient';
import { IconCalendar, IconCheck } from './ui';
import {
  CHRISTMAS_BREAK_PRESET,
  fetchBreaks,
  formatBreakDate,
  formatResumeDate,
  isBreakActive,
  type SchoolBreak,
} from '../lib/breaks';
import type { Student } from '../lib/types';

/**
 * Parent-managed school breaks: add / edit / delete, per student or whole
 * family. One tap adds Christmas Break (Dec 19, 2026 – Jan 3, 2027;
 * school resumes Mon Jan 4, 2027) — dates stay editable.
 */
export default function BreakManager({
  userId,
  students,
}: {
  userId: string;
  students: Student[];
}) {
  const [breaks, setBreaks] = useState<SchoolBreak[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    start_date: '',
    end_date: '',
    student_id: '', // '' = whole family
  });

  const reload = useCallback(async () => {
    const { breaks: loaded, note: loadNote } = await fetchBreaks();
    setBreaks(loaded);
    setNote(loadNote);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const studentName = (id: string | null) =>
    id === null
      ? 'Whole family'
      : (students.find((s) => s.id === id)?.first_name ?? 'Student');

  async function saveBreak(values: {
    name: string;
    start_date: string;
    end_date: string;
    student_id: string;
  }) {
    if (!supabase || busy) return;
    if (!values.name.trim() || !values.start_date || !values.end_date) {
      setNote('Give the break a name, a start date, and an end date.');
      return;
    }
    if (values.end_date < values.start_date) {
      setNote('End date must be on or after the start date.');
      return;
    }
    setBusy(true);
    const payload = {
      parent_id: userId,
      student_id: values.student_id || null,
      name: values.name.trim(),
      start_date: values.start_date,
      end_date: values.end_date,
    };
    const { error } = editingId
      ? await supabase.from('school_breaks').update(payload).eq('id', editingId)
      : await supabase.from('school_breaks').insert(payload);
    setBusy(false);
    if (error) {
      setNote(
        error.message.includes('school_breaks')
          ? 'Run supabase/schema-breaks.sql in your Supabase SQL editor first, then add the break.'
          : error.message,
      );
      return;
    }
    setNote(null);
    setEditingId(null);
    setForm({ name: '', start_date: '', end_date: '', student_id: '' });
    reload();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    saveBreak(form);
  }

  async function deleteBreak(b: SchoolBreak) {
    if (!supabase || busy) return;
    if (!window.confirm(`Delete "${b.name}" (${formatBreakDate(b.start_date)} – ${formatBreakDate(b.end_date)})?`)) {
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('school_breaks').delete().eq('id', b.id);
    setBusy(false);
    if (error) setNote(error.message);
    else reload();
  }

  function startEdit(b: SchoolBreak) {
    setEditingId(b.id);
    setForm({
      name: b.name,
      start_date: b.start_date,
      end_date: b.end_date,
      student_id: b.student_id ?? '',
    });
  }

  const christmasExists = breaks.some(
    (b) =>
      b.name.toLowerCase().includes('christmas') &&
      b.start_date === CHRISTMAS_BREAK_PRESET.start_date,
  );

  return (
    <section className="card animate-fade-up mt-8 overflow-hidden" aria-label="School breaks">
      <div className="border-b border-navy-50 px-6 py-5 sm:px-8">
        <h2 className="section-title flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
            <IconCalendar className="h-5 w-5" />
          </span>
          School breaks
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-navy-500">
          Holidays and family time. During a break, Valorship shows a friendly banner, pauses the
          Friday Test, and marks attendance as break days — practice and rewards stay open for fun.
        </p>
      </div>

      <div className="px-6 py-6 sm:px-8">
        {note && <div className="alert-error mb-5">{note}</div>}

        {!christmasExists && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              saveBreak({
                name: CHRISTMAS_BREAK_PRESET.name,
                start_date: CHRISTMAS_BREAK_PRESET.start_date,
                end_date: CHRISTMAS_BREAK_PRESET.end_date,
                student_id: students.length === 1 ? students[0].id : '',
              })
            }
            className="btn-primary min-h-[56px] px-7 py-3.5 text-base disabled:opacity-60"
          >
            🎄 Add Christmas Break (Dec 19 – Jan 3)
          </button>
        )}
        {!christmasExists && (
          <p className="mt-2.5 text-sm text-navy-500">
            Sat Dec 19, 2026 through Sun Jan 3, 2027 — back to school Mon Jan 4, 2027. You can
            edit the dates after adding.
          </p>
        )}

        {breaks.length > 0 && (
          <ul className="mt-6 space-y-3">
            {breaks.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cream-50 px-4 py-3.5 ring-1 ring-gold-100"
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2 font-semibold text-navy-900">
                    {b.name}
                    {isBreakActive(b) && (
                      <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">
                        <IconCheck className="h-3.5 w-3.5" /> On break now
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block text-sm text-navy-500">
                    {studentName(b.student_id)} · {formatBreakDate(b.start_date)} –{' '}
                    {formatBreakDate(b.end_date)} · school resumes {formatResumeDate(b)}
                  </span>
                </span>
                <span className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(b)}
                    className="btn-ghost btn-sm min-h-[44px] px-4"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBreak(b)}
                    disabled={busy}
                    className="btn-danger-ghost btn-sm min-h-[44px] px-4 disabled:opacity-60"
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleSubmit} className="mt-7 border-t border-navy-50 pt-6">
          <h3 className="font-display text-lg font-semibold text-navy-900">
            {editingId ? 'Edit break' : 'Add a break'}
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <label className="label">
              Break name
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Christmas Break"
              />
            </label>
            <label className="label">
              Who
              <select
                className="input"
                value={form.student_id}
                onChange={(e) => setForm({ ...form, student_id: e.target.value })}
              >
                <option value="">Whole family</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.first_name} {s.last_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="label">
              First day of break
              <input
                type="date"
                className="input"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
              />
            </label>
            <label className="label">
              Last day of break
              <input
                type="date"
                className="input"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
              />
            </label>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy}
              className="btn-navy min-h-[52px] px-7 py-3 text-base disabled:opacity-60"
            >
              {editingId ? 'Save changes' : 'Add break'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm({ name: '', start_date: '', end_date: '', student_id: '' });
                }}
                className="btn-ghost min-h-[52px] px-6 py-3 text-base"
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
