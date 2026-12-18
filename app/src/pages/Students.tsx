import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import { Avatar, EmptyState, IconPlus, IconStudents, LoadingState, PageHeader } from '../components/ui';
import type { RewardWorld, Student } from '../lib/types';
import BreakManager from '../components/BreakManager';
import { usePortal } from '../context/PortalContext';
import {
  clearNamePronunciation,
  effectivePronunciation,
  getNamePronunciation,
  normalizePronunciation,
  presetPronunciation,
  setNamePronunciation,
} from '../lib/namePronunciation';
import { speak } from '../lib/speech';
import { CalmClearParentPanel } from '../components/CalmClear';
import { syncCalmClear } from '../lib/calmClear';

export default function Students() {
  const { user, configured } = useAuth();
  const { students, loading, error, reload, selectedStudent, selectStudent } = useStudents();
  const location = useLocation();
  const firstNameRef = useRef<HTMLInputElement>(null);
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const { hasPin, setPin, clearPin } = usePortal();
  const [pinInput, setPinInput] = useState('');
  const [pinNote, setPinNote] = useState<string | null>(null);

  function handleSetPin() {
    const err = setPin(pinInput);
    setPinNote(err ?? '✓ Parent PIN saved. It will be asked when leaving the Student Portal.');
    if (!err) setPinInput('');
  }

  useEffect(() => { students.forEach((s) => syncCalmClear(s.id, s.calm_clear)); }, [students]);

  // Arriving from the switcher's "Add student" shortcut: focus the form.
  useEffect(() => {
    if ((location.state as { focusAddStudent?: boolean } | null)?.focusAddStudent) {
      firstNameRef.current?.focus();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [location.state]);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState({ first_name: '', last_name: '', birth_date: '', grade_level: '', notes: '', reward_world: 'avatar' as RewardWorld, name_pronunciation: '' });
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
      reward_world: s.reward_world ?? 'avatar',
      name_pronunciation: normalizePronunciation(s.first_name, s.name_pronunciation ?? getNamePronunciation(s.id) ?? presetPronunciation(s.first_name) ?? ''),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function resetForm() {
    setEditing(null);
    setForm({ first_name: '', last_name: '', birth_date: '', grade_level: '', notes: '', reward_world: 'avatar', name_pronunciation: '' });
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
      reward_world: form.reward_world,
    };
    const wasEditing = Boolean(editing);
    const pronunciation = normalizePronunciation(payload.first_name, form.name_pronunciation);
    // Try saving the pronunciation to Supabase so it follows the student
    // across devices; if that column does not exist yet (SQL not run),
    // save without it and keep the pronunciation on this device instead.
    const withPronunciation = { ...payload, name_pronunciation: pronunciation || null };
    let result = editing
      ? await supabase.from('students').update(withPronunciation).eq('id', editing.id).select('id').single()
      : await supabase.from('students').insert(withPronunciation).select('id').single();
    if (result.error && /name_pronunciation|schema cache|column/i.test(result.error.message)) {
      result = editing
        ? await supabase.from('students').update(payload).eq('id', editing.id).select('id').single()
        : await supabase.from('students').insert(payload).select('id').single();
    }
    const { data, error: err } = result;
    setBusy(false);
    if (err) {
      setFormError(err.message);
      return;
    }
    if (data?.id) setNamePronunciation(data.id, payload.first_name, pronunciation);
    resetForm();
    await reload();
    if (!wasEditing && data?.id) {
      // Auto-switch to the new student so the parent lands on their pages.
      selectStudent(data.id);
      setJustAdded(payload.first_name);
    }
  }

  async function handleDelete(s: Student) {
    if (!supabase) return;
    if (!window.confirm(`Delete ${s.first_name} ${s.last_name}? Their attendance, grades, and skill records will also be deleted.`)) return;
    const { error: err } = await supabase.from('students').delete().eq('id', s.id);
    if (err) setFormError(err.message);
    else { clearNamePronunciation(s.id); reload(); }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Family"
        title="Students"
        subtitle="Create and manage a profile for each child you homeschool. Everything else in Valorship builds on these."
      />

      {(error || formError) && <div className="alert-error mt-6">{error ?? formError}</div>}
      {justAdded && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-800" role="status">
          ✓ {justAdded} added — switched to {justAdded} everywhere. Use the Student
          switcher at the top of any page to change students.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="card animate-fade-up relative mt-8 overflow-hidden p-6 sm:p-8"
        style={{ animationDelay: '80ms' }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gold-100/70 blur-3xl"
        />
        <div className="relative">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
              <IconPlus className="h-5 w-5" />
            </span>
            <h2 className="section-title">
              {editing ? `Edit ${editing.first_name} ${editing.last_name}` : 'Add a student'}
            </h2>
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="label">
              First name
              <input ref={firstNameRef} required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className="input" placeholder="e.g. Rhea" />
            </label>
            <label className="label">
              Last name
              <input required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className="input" placeholder="Family name" />
            </label>
            <label className="label sm:col-span-2">
              How the teacher pronounces the name <span className="label-hint">(optional)</span>
              <span className="flex flex-wrap items-center gap-2.5">
                <input
                  value={form.name_pronunciation}
                  onChange={(e) => setForm({ ...form, name_pronunciation: e.target.value })}
                  className="input min-w-[180px] flex-1"
                  placeholder={form.first_name.trim() ? `e.g. how "${form.first_name.trim()}" should sound` : 'e.g. Rayuh'}
                  aria-label="How the teacher pronounces the name"
                />
                <button
                  type="button"
                  className="btn-ghost min-h-[48px] px-4 py-2 text-sm"
                  onClick={() => {
                    const first = form.first_name.trim() || 'Student';
                    const spoken = form.name_pronunciation.trim();
                    // Preview only: speak() respells synchronously, then
                    // the temporary entry is removed so cancelling the
                    // form does not save a pronunciation.
                    if (spoken) setNamePronunciation('__preview__', first, spoken);
                    speak(`Hello, ${first}. I'm your Valorship teacher.`);
                    clearNamePronunciation('__preview__');
                  }}
                >
                  🔊 Hear it
                </button>
              </span>
              <span className="mt-1 block text-[13px] font-medium normal-case tracking-normal text-navy-500">
                Spell it the way it sounds — Rhea is “Rayuh”. Leave blank and the teacher
                says the name as written. The name on screen never changes.
              </span>
            </label>
            <label className="label">
              Birth date <span className="label-hint">(optional)</span>
              <input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} className="input" />
            </label>
            <label className="label">
              Grade level
              <input value={form.grade_level} onChange={(e) => setForm({ ...form, grade_level: e.target.value })} className="input" placeholder="e.g. Grade 3" />
            </label>
            <fieldset className="sm:col-span-2">
              <legend className="label">Reward world</legend>
              <p className="mt-1 text-[13px] text-navy-500">
                Where Valor Coins get spent — either world is open to any student, and it can be changed anytime.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Reward world">
                {(
                  [
                    { value: 'avatar', label: 'Avatar Studio', hint: 'Makeup, fashion & dance' },
                    { value: 'garage', label: 'The Garage', hint: 'Muscle cars & music' },
                  ] as { value: RewardWorld; label: string; hint: string }[]
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={form.reward_world === option.value}
                    onClick={() => setForm({ ...form, reward_world: option.value })}
                    className={`rounded-2xl border px-4 py-2.5 text-left transition duration-200 ${
                      form.reward_world === option.value
                        ? 'border-gold-400 bg-gold-50 shadow-gold'
                        : 'border-navy-200 bg-white hover:border-gold-300 hover:bg-gold-50/60'
                    }`}
                  >
                    <span className="block text-sm font-bold text-navy-900">{option.label}</span>
                    <span className="block text-xs font-medium text-navy-500">{option.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="label sm:col-span-2">
              Parent notes <span className="label-hint">(optional)</span>
              <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input" rows={2} placeholder="Strengths, interests, anything you want to remember…" />
            </label>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className="btn-primary">
              {busy ? 'Saving…' : editing ? 'Save changes' : 'Add student'}
            </button>
            {editing && (
              <button type="button" onClick={resetForm} className="btn-ghost">
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>

      <section className="animate-fade-up mt-10" style={{ animationDelay: '160ms' }}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="section-title">Your students</h2>
          {!loading && students.length > 0 && (
            <span className="text-sm font-medium text-navy-500">
              {students.length} {students.length === 1 ? 'learner' : 'learners'}
            </span>
          )}
        </div>

        {loading ? (
          <LoadingState label="Loading students…" />
        ) : students.length === 0 ? (
          <div className="card mt-5">
            <EmptyState icon={<IconStudents className="h-8 w-8" />} title="No students yet">
              Add your first student above — it takes less than a minute, and then attendance,
              grades, and skill tracking are ready to go.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {students.map((s, i) => (
              <li
                key={s.id}
                className={`card card-hover animate-fade-up p-6 ${s.id === selectedStudent ? 'ring-2 ring-gold-400' : ''}`}
                style={{ animationDelay: `${200 + i * 60}ms` }}
              >
                <div className="flex items-start gap-4">
                  <Avatar firstName={s.first_name} lastName={s.last_name} size="h-14 w-14 text-base" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-xl font-semibold tracking-tight text-navy-900">
                      {s.first_name} {s.last_name}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span className="pill bg-gold-50 text-gold-700 ring-gold-200">
                        {s.grade_level ?? 'Grade not set'}
                      </span>
                      <span className="pill bg-navy-50 text-navy-600 ring-navy-200">
                        {s.reward_world === 'garage' ? 'The Garage' : 'Avatar Studio'} · {s.coins ?? 0} coins
                      </span>
                      <span className="pill bg-navy-50 text-navy-600 ring-navy-200">
                        🔊 Teacher says “{effectivePronunciation(s.id, s.first_name)}”
                      </span>
                      {s.birth_date && (
                        <span className="text-xs font-medium text-navy-400">Born {s.birth_date}</span>
                      )}
                    </div>
                  </div>
                </div>
                {s.notes && (
                  <p className="mt-4 rounded-2xl bg-cream-100 px-4 py-3 text-sm leading-relaxed text-navy-600">
                    {s.notes}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap gap-2.5">
                  {s.id === selectedStudent ? (
                    <span className="pill bg-emerald-50 px-4 py-2 text-sm text-emerald-700 ring-emerald-200">
                      ✓ Current student
                    </span>
                  ) : (
                    <button onClick={() => selectStudent(s.id)} className="btn-primary btn-sm">
                      Switch to {s.first_name}
                    </button>
                  )}
                  <button onClick={() => startEdit(s)} className="btn-navy btn-sm">
                    Edit profile
                  </button>
                  <button onClick={() => handleDelete(s)} className="btn-danger-ghost btn-sm">
                    Delete
                  </button>
                </div>
                <CalmClearParentPanel studentId={s.id} firstName={s.first_name} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Parent PIN for exiting the Student Portal ---------------------- */}
      <section className="card animate-fade-up mt-10 p-6 sm:p-8" style={{ animationDelay: '220ms' }}>
        <h2 className="section-title">🔒 Parent PIN</h2>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-navy-600">
          Optional 4-digit PIN asked when switching from the Student Portal back to the
          Parent Portal, so your student stays in their portal during school time. It is
          a kid-lock on this browser, not account security. {hasPin ? 'A PIN is currently set.' : 'No PIN is set — switching portals is free.'}
        </p>
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <label className="label">
            {hasPin ? 'New 4-digit PIN' : '4-digit PIN'}
            <input
              inputMode="numeric"
              autoComplete="off"
              pattern="[0-9]*"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="input w-40 text-center font-display text-2xl font-bold tracking-[0.4em]"
              placeholder="••••"
              aria-label="4-digit parent PIN"
            />
          </label>
          <button type="button" onClick={handleSetPin} disabled={pinInput.length !== 4} className="btn-primary">
            {hasPin ? 'Change PIN' : 'Set PIN'}
          </button>
          {hasPin && (
            <button
              type="button"
              onClick={() => { clearPin(); setPinNote('Parent PIN removed — switching portals is free.'); }}
              className="btn-ghost"
            >
              Remove PIN
            </button>
          )}
        </div>
        {pinNote && <p className="mt-4 text-sm font-semibold text-navy-700" role="status">{pinNote}</p>}
      </section>

      {user && <BreakManager userId={user.id} students={students} />}
    </div>
  );
}
