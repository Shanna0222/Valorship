import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import {
  MASTERY_LEVELS,
  SUBJECTS,
  type MasteryLevel,
  type Skill,
  type StudentSkill,
  type Subject,
} from '../lib/types';

const levelColors: Record<MasteryLevel, string> = {
  'Not Introduced': 'bg-navy-50 text-navy-500 border-navy-200',
  Learning: 'bg-sky-100 text-sky-800 border-sky-200',
  Practicing: 'bg-amber-100 text-amber-800 border-amber-200',
  'Near Mastery': 'bg-gold-100 text-gold-700 border-gold-300',
  Mastered: 'bg-green-100 text-green-800 border-green-300',
};

export default function Skills() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading } = useStudents();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [studentSkills, setStudentSkills] = useState<StudentSkill[]>([]);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'All'>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedStudent && students.length > 0) setSelectedStudent(students[0].id);
  }, [students, selectedStudent]);

  const reload = useCallback(async () => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [skillsRes, ssRes] = await Promise.all([
      supabase.from('skills').select('*').order('subject').order('sort_order'),
      supabase.from('student_skills').select('*'),
    ]);
    const firstError = skillsRes.error ?? ssRes.error;
    if (firstError) setError(firstError.message);
    setSkills((skillsRes.data as Skill[]) ?? []);
    setStudentSkills((ssRes.data as StudentSkill[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  const levelFor = useCallback(
    (skillId: string): StudentSkill | undefined =>
      studentSkills.find((ss) => ss.student_id === selectedStudent && ss.skill_id === skillId),
    [studentSkills, selectedStudent],
  );

  const visibleSkills = useMemo(
    () => (subjectFilter === 'All' ? skills : skills.filter((s) => s.subject === subjectFilter)),
    [skills, subjectFilter],
  );

  const counts = useMemo(() => {
    const c: Record<MasteryLevel, number> = {
      'Not Introduced': 0,
      Learning: 0,
      Practicing: 0,
      'Near Mastery': 0,
      Mastered: 0,
    };
    skills.forEach((skill) => {
      const level = levelFor(skill.id)?.level ?? 'Not Introduced';
      c[level] += 1;
    });
    return c;
  }, [skills, levelFor]);

  if (!configured) return <SetupNotice />;

  async function setLevel(skill: Skill, newLevel: MasteryLevel) {
    if (!supabase || !user || !selectedStudent) return;
    const existing = levelFor(skill.id);
    const previousLevel = existing?.level ?? null;
    if (previousLevel === newLevel) return;

    // Parent-controlled advancement: marking Mastered always requires the
    // parent's explicit approval. The system never advances a student.
    let parentApproved = existing?.parent_approved ?? false;
    if (newLevel === 'Mastered') {
      const ok = window.confirm(
        `Mark "${skill.name}" as Mastered for this student?\n\n` +
          'Mastery is your decision as the parent. Valorship never advances a student automatically.',
      );
      if (!ok) return;
      parentApproved = true;
    }

    setSavingId(skill.id);
    setError(null);
    const { error: upsertErr } = await supabase.from('student_skills').upsert(
      {
        parent_id: user.id,
        student_id: selectedStudent,
        skill_id: skill.id,
        level: newLevel,
        parent_approved: parentApproved,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,skill_id' },
    );
    if (upsertErr) {
      setError(upsertErr.message);
      setSavingId(null);
      return;
    }
    const { error: histErr } = await supabase.from('skill_history').insert({
      parent_id: user.id,
      student_id: selectedStudent,
      skill_id: skill.id,
      previous_level: previousLevel,
      new_level: newLevel,
      note: newLevel === 'Mastered' ? 'Parent-approved mastery' : 'Parent adjusted level',
    });
    if (histErr) setError(histErr.message);
    setSavingId(null);
    reload();
  }

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold text-navy-900">Skill Mastery</h1>
      <p className="mt-1 text-navy-600">
        Track each skill from Not Introduced to Mastered. You set every level — and mastery
        always needs your approval. Nothing advances automatically.
      </p>

      {error && <div className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {studentsLoading || loading ? (
        <p className="mt-8 text-navy-600">Loading…</p>
      ) : students.length === 0 ? (
        <p className="mt-8 rounded-xl border border-navy-100 bg-white p-6 text-navy-600">
          Add a student first on the Students page, then come back to track skills.
        </p>
      ) : skills.length === 0 ? (
        <p className="mt-8 rounded-xl border border-gold-300 bg-gold-50 p-6 text-navy-800">
          No skills found in the database yet. Run <code>supabase/schema.sql</code> in your
          Supabase SQL editor — it creates the tables and seeds the skill catalog.
        </p>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-end gap-4">
            <label className="block text-sm font-medium text-navy-700">
              Student
              <select
                value={selectedStudent}
                onChange={(e) => setSelectedStudent(e.target.value)}
                className="mt-1 block rounded-lg border border-navy-200 px-3 py-2"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              {(['All', ...SUBJECTS] as const).map((subject) => (
                <button
                  key={subject}
                  onClick={() => setSubjectFilter(subject)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium ${
                    subjectFilter === subject
                      ? 'bg-navy-800 text-white'
                      : 'bg-white text-navy-700 border border-navy-200 hover:bg-navy-50'
                  }`}
                >
                  {subject}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            {MASTERY_LEVELS.map((level) => (
              <span key={level} className={`rounded-full border px-3 py-1 font-medium ${levelColors[level]}`}>
                {level}: {counts[level]}
              </span>
            ))}
          </div>

          <div className="mt-8 space-y-8">
            {SUBJECTS.filter((subject) => subjectFilter === 'All' || subjectFilter === subject).map(
              (subject) => (
                <section key={subject} className="rounded-2xl border border-navy-100 bg-white p-6 shadow-sm">
                  <h2 className="font-serif text-xl font-bold text-navy-900">{subject}</h2>
                  <ul className="mt-4 divide-y divide-navy-50">
                    {visibleSkills
                      .filter((s) => s.subject === subject)
                      .map((skill) => {
                        const current = levelFor(skill.id);
                        const level = current?.level ?? 'Not Introduced';
                        const prereq = skills.find((s) => s.id === skill.prerequisite_skill_id);
                        const next = skills.find((s) => s.id === skill.next_skill_id);
                        return (
                          <li key={skill.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div className="min-w-0">
                              <div className="font-medium text-navy-900">{skill.name}</div>
                              {skill.description && (
                                <div className="text-sm text-navy-500">{skill.description}</div>
                              )}
                              <div className="text-xs text-navy-400">
                                {prereq ? `After: ${prereq.name}` : 'Starting skill'}
                                {next ? ` · Next: ${next.name}` : ''}
                                {current?.parent_approved && level === 'Mastered'
                                  ? ' · Parent-approved ✓'
                                  : ''}
                              </div>
                            </div>
                            <select
                              value={level}
                              disabled={savingId === skill.id}
                              onChange={(e) => setLevel(skill, e.target.value as MasteryLevel)}
                              className={`rounded-lg border px-3 py-2 text-sm font-medium ${levelColors[level]}`}
                              aria-label={`Mastery level for ${skill.name}`}
                            >
                              {MASTERY_LEVELS.map((l) => (
                                <option key={l} value={l}>{l}</option>
                              ))}
                            </select>
                          </li>
                        );
                      })}
                  </ul>
                </section>
              ),
            )}
          </div>
        </>
      )}
    </div>
  );
}
