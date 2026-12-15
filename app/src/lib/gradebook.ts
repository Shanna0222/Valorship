import { supabase } from './supabaseClient';
import type { Subject } from './types';

/* ---------------------------------------------------------------------------
   Auto-posting grades: the AI Teacher posts practice/test scores straight
   to the gradebook when a session finishes — no parent confirmation step.
   Mastery is separate and stays parent-only.
--------------------------------------------------------------------------- */

export interface GradePost {
  parentId: string;
  studentId: string;
  subject: Subject;
  assignmentName: string;
  score: number;
  pointsPossible: number;
  notes: string;
}

function todayStr(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`;
}

/** Insert one or more gradebook entries. Returns an error message or null. */
export async function postGrades(posts: GradePost[]): Promise<string | null> {
  if (!supabase || posts.length === 0) return null;
  const date = todayStr();
  const baseRows = posts.map((p) => ({
    parent_id: p.parentId,
    student_id: p.studentId,
    assignment_name: p.assignmentName,
    subject: p.subject,
    date,
    score: p.score,
    points_possible: p.pointsPossible,
    notes: p.notes,
  }));
  // Teacher-posted work is AI Assisted by definition (parent can edit later).
  const { error } = await supabase
    .from('gradebook_entries')
    .insert(baseRows.map((row) => ({ ...row, work_type: 'AI Assisted' })));
  if (!error) return null;
  // Pre-schema-v2 databases have no work_type column — retry without it so
  // grade posting never breaks.
  if (/work_type|schema cache|column/i.test(error.message)) {
    const { error: retryErr } = await supabase.from('gradebook_entries').insert(baseRows);
    return retryErr ? retryErr.message : null;
  }
  return error.message;
}

/** Tag shown in the gradebook for teacher-posted entries, or null. */
export function gradeSourceTag(assignmentName: string, notes: string | null): string | null {
  const haystack = `${assignmentName} ${notes ?? ''}`.toLowerCase();
  if (haystack.includes('friday test')) return 'Friday Test';
  if (haystack.includes('ai teacher')) return 'AI Teacher';
  return null;
}
