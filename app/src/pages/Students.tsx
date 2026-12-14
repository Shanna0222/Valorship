import { useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import type { Student } from '../lib/types';

const inputCls =
  'mt-1 w-full rounded-lg border border-navy-200 px-3 py-2 outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200';

export default function Students() {
  const { user, configured } = useAuth();
  const { students, loading, error, reload } = useStudents();
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState({ first_name: '', last_name: '', birth_date: '', grade_level: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!configured) return <SetupNotice />;

  function startEdit(s: Student) {
    setEditing(s);
    setForm({
      first_name: s.first_name,
      last_name: s.last_name,
      birth_date: s.birth_date ?? '',
      grade_level: s.grade_level ?? '',
      notes: s.notes ?? '',
    });
  }

  function resetForm() {
    setEditing(null);
    setForm({ first_name: '', last_name: '', birth_date: '', grade_level: '', notes: '' });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || !user) return;
    setBusy(true);
    setFormError(null);
    const payload = {
      parent_id: user.id,
      first_name: form.first_name.trim(),
      last_name: form.last_name.trim(),
      birth_date: form.birth_date || null,
      grade_level: form.grade_level.trim() || null,
      notes: form.notes.trim() || null,
    };
    const { error: err } = editing
      ? await supabase.from('students').update(payload).eq('id', editing.id)
      : await supabase.from('students').insert(payload);
    setBusy(false);
    if (err) {
      setFormError(err.message);
      return;
    }
    resetForm();
    reload();
  }

  async function handleDelete(s: Student) {
    if (!supabase) return;
    if (!window.confirm(`Delete ${s.first_name} ${s.last_name}? Their attendance, grades, and skill records will also be deleted.`)) return;
    const { error: err } = await supabase.from('students').delete().eq('id', s.id);
    if (err) setFormError(err.message);
    else reload();
  }

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-navy-900">Students</h1>
      <p className="mt-1 text-navy-600">Create and manage a profile for each child you homeschool.</p>

      {(error || formError) && (
        <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error ?? formError}</div>
      )}

      <form onSubmit={handleSubmit} className="mt-8 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
        <h2 className="font-serif text-xl font-bold text-navy-900">
          {editing ? `Edit ${editing.first_name} ${editing.last_name}` : 'Add a student'}
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium text-navy-700">
            First name
            <input required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className={inputCls} />
          </label>
          <label className="block text-sm font-medium text-navy-700">
            Last name
            <input required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className={inputCls} />
          </label>
          <label className="block text-sm font-medium text-navy-700">
            Birth date <span className="font-normal text-navy-400">(optional)</span>
            <input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} className={inputCls} />
          </label>
          <label className="block text-sm font-medium text-navy-700">
            Grade level
            <input value={form.grade_level} onChange={(e) => setForm({ ...form, grade_level: e.target.value })} className={inputCls} placeholder="e.g. Grade 3" />
          </label>
          <label className="block text-sm font-medium text-navy-700 sm:col-span-2">
            Parent notes <span className="font-normal text-navy-400">(optional)</span>
            <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} rows={2} />
          </label>
        </div>
        <div className="mt-5 flex gap-3">
          <button type="submit" disabled={busy} className="rounded-lg bg-navy-800 px-4 py-2 font-semibold text-white hover:bg-navy-700 disabled:opacity-60">
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Add student'}
          </button>
          {editing && (
            <button type="button" onClick={resetForm} className="rounded-lg border border-navy-200 px-4 py-2 font-medium text-navy-700 hover:bg-navy-50">
              Cancel
            </button>
          )}
        </div>
      </form>

      <section className="mt-8 rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
        <h2 className="font-serif text-xl font-bold text-navy-900">Your students</h2>
        {loading ? (
          <p className="mt-3 text-navy-600">Loading…</p>
        ) : students.length === 0 ? (
          <p className="mt-3 text-navy-600">No students yet. Add your first student above.</p>
        ) : (
          <ul className="mt-4 divide-y divide-navy-50">
            {students.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-medium text-navy-900">{s.first_name} {s.last_name}</div>
                  <div className="text-sm text-navy-500">
                    {s.grade_level ?? 'Grade not set'}
                    {s.birth_date ? ` · Born ${s.birth_date}` : ''}
                  </div>
                  {s.notes && <div className="text-sm text-navy-500">{s.notes}</div>}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => startEdit(s)} className="rounded-lg border border-navy-200 px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50">Edit</button>
                  <button onClick={() => handleDelete(s)} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
