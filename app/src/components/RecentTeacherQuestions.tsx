import { useEffect, useState } from 'react';
import {
  ASK_KIND_LABELS,
  fetchRecentTeacherQuestions,
  type TeacherQuestionLog,
} from '../lib/askTeacher';
import type { Student } from '../lib/types';

/* ---------------------------------------------------------------------------
   Parent visibility: recent "Ask the Teacher" help requests, so confusion
   patterns are easy to spot. Reads Supabase (schema-ask.sql) merged with
   the on-device log, so it works before the schema runs too.
--------------------------------------------------------------------------- */

export default function RecentTeacherQuestions({
  student,
  compact = false,
}: {
  student: Student;
  compact?: boolean;
}) {
  const [rows, setRows] = useState<TeacherQuestionLog[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchRecentTeacherQuestions(student.id, compact ? 5 : 8).then((r) => {
      if (cancelled) return;
      setRows(r);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [student.id, compact]);

  if (!loaded) return null;

  return (
    <section className="card animate-fade-up mt-6 px-6 py-6 sm:px-8" style={{ animationDelay: '220ms' }}>
      <h3 className="section-title">🙋 {student.first_name} asked the teacher</h3>
      <p className="mt-1 text-sm text-navy-500">
        Recent help requests — repeated questions on one skill are a sign to reteach it together.
      </p>
      {rows.length === 0 ? (
        <p className="mt-4 text-[15px] text-navy-600">
          No questions yet. {student.first_name} can tap{' '}
          <strong>🙋 Ask the Teacher</strong> on any lesson or practice question to get an
          explanation, an example, a hint, or a word meaning.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-navy-50">
          {rows.map((row) => (
            <li key={row.id} className="py-3">
              <p className="text-[15px] leading-relaxed text-navy-800">
                <strong>{student.first_name}</strong> {ASK_KIND_LABELS[row.kind] ?? 'asked for help'}
                {row.skill_name ? (
                  <>
                    {' '}with <strong>{row.skill_name}</strong>
                    {row.subject ? ` (${row.subject})` : ''}
                  </>
                ) : null}
                .
              </p>
              {row.kind === 'free-text' && (
                <p className="mt-1 rounded-2xl bg-cream-50 px-4 py-2.5 text-[15px] italic leading-relaxed text-navy-700 ring-1 ring-gold-100">
                  “{row.question_text}”
                </p>
              )}
              <p className="mt-1 text-[13px] text-navy-500">
                {new Date(row.created_at).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                })}
                {' · '}
                {row.mode === 'friday-test'
                  ? 'Friday Test'
                  : row.mode === 'multiplication'
                    ? 'Multiplication practice'
                    : row.mode === 'practice'
                      ? 'Workbook practice'
                      : 'Lesson'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
