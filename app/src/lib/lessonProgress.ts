import { supabase } from './supabaseClient';

/* ---------------------------------------------------------------------------
   Lesson progress in Supabase (supabase/schema-lesson-progress.sql).

   Until Dec 17 lesson progress (guided hint/answer reveals, in-progress
   vs done, scroll place, "which lesson was she on") lived ONLY in
   localStorage. That means it vanished on a different device/browser,
   after clearing site data, or in a private window — "it didn't save
   her progress" even though the device copy was fine.

   Now every lesson-progress write also upserts here (debounced by the
   caller), and opening a lesson merges the newest copy (device vs
   database, by updatedAt). If the table has not been created yet every
   call fails quietly and the device copy keeps working exactly as
   before — running the SQL turns cross-device progress on.
--------------------------------------------------------------------------- */

export interface RemoteLessonProgress {
  skillId: string;
  subject: string;
  guidedState: Record<number, 'hint' | 'answer'>;
  status: 'in-progress' | 'done';
  scrollY: number;
  updatedAt: string;
}

function toRemote(row: Record<string, unknown>): RemoteLessonProgress {
  return {
    skillId: String(row.skill_id),
    subject: String(row.subject ?? ''),
    guidedState:
      row.guided_state && typeof row.guided_state === 'object'
        ? (row.guided_state as Record<number, 'hint' | 'answer'>)
        : {},
    status: row.status === 'done' ? 'done' : 'in-progress',
    scrollY: typeof row.scroll_y === 'number' ? row.scroll_y : 0,
    updatedAt: String(row.updated_at ?? ''),
  };
}

/** Saved progress for one student+skill, or null (missing table included). */
export async function fetchLessonProgress(
  studentId: string,
  skillId: string,
): Promise<RemoteLessonProgress | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('lesson_progress')
      .select('skill_id, subject, guided_state, status, scroll_y, updated_at')
      .eq('student_id', studentId)
      .eq('skill_id', skillId)
      .maybeSingle();
    if (error || !data) return null;
    return toRemote(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

/** Most recently touched lesson for a student (reopen-restore, any device). */
export async function fetchLatestLessonProgress(
  studentId: string,
): Promise<RemoteLessonProgress | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('lesson_progress')
      .select('skill_id, subject, guided_state, status, scroll_y, updated_at')
      .eq('student_id', studentId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    return toRemote(data as Record<string, unknown>);
  } catch {
    return null;
  }
}

/** Upsert lesson progress. Fire-and-forget safe: never throws. */
export async function saveLessonProgress(input: {
  parentId: string;
  studentId: string;
  skillId: string;
  subject: string;
  guidedState: Record<number, 'hint' | 'answer'>;
  status: 'in-progress' | 'done';
  scrollY: number;
  updatedAt: string;
}): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('lesson_progress').upsert(
      {
        parent_id: input.parentId,
        student_id: input.studentId,
        skill_id: input.skillId,
        subject: input.subject,
        guided_state: input.guidedState,
        status: input.status,
        scroll_y: Math.round(input.scrollY),
        updated_at: input.updatedAt,
      },
      { onConflict: 'student_id,skill_id' },
    );
  } catch {
    /* table not created yet — device copy still saved */
  }
}
