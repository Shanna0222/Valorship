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
  const rows = posts.map((p) => ({
    parent_id: p.parentId,
    student_id: p.studentId,
    assignment_name: p.assignmentName,
    subject: p.subject,
    date,
    score: p.score,
    points_possible: p.pointsPossible,
    notes: p.notes,
  }));
  const { error } = await supabase.from('gradebook_entries').insert(rows);
  return error ? error.message : null;
}

/** Tag shown in the gradebook for teacher-posted entries, or null. */
export function gradeSourceTag(assignmentName: string, notes: string | null): string | null {
  const haystack = `${assignmentName} ${notes ?? ''}`.toLowerCase();
  if (haystack.includes('friday test')) return 'Friday Test';
  if (haystack.includes('ai teacher')) return 'AI Teacher';
  return null;
}
