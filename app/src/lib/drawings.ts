import { supabase } from './supabaseClient';
import type { Subject } from './types';

/* ---------------------------------------------------------------------------
   Drawings sent with answers.

   Rhea can tap "📤 Send drawing with my answer" on the drawing board; the
   downscaled PNG then travels with that question's submitted answer.
   Finished sessions store the drawing answers in
   practice_sessions.answers (jsonb, supabase/schema-drawings.sql).
   Until that column exists, inserts fall back to the old row shape and
   the drawings are kept in a per-student localStorage archive on this
   device, so nothing she sends is ever lost.
--------------------------------------------------------------------------- */

export type DrawingSource = 'workbook' | 'multiplication' | 'friday-test';

/** Typed notepad work sent with a workbook answer (all grades). */
export interface AnswerNote {
  kind: 'notepad';
  questionIndex: number;
  prompt: string;
  givenAnswer: string;
  correct?: boolean;
  notepadText: string;
  attachedAt: string;
}

export type AnswerAttachment = AnswerDrawing | AnswerNote;

export interface AnswerDrawing {
  questionIndex: number;
  prompt: string;
  givenAnswer: string;
  /** Omitted on Friday Test rows grouped per skill is still fine post-test. */
  correct?: boolean;
  drawingDataUrl: string;
  attachedAt: string;
}

/** The drawing Rhea has selected for the question on screen right now. */
export interface SelectedDrawing {
  selected: boolean;
  dataUrl: string | null;
}

export const NO_DRAWING: SelectedDrawing = { selected: false, dataUrl: null };

export interface DrawingArchiveRecord {
  id: string;
  studentId: string;
  source: DrawingSource;
  title: string;
  subject: Subject | string;
  skillId: string | null;
  createdAt: string;
  drawings: AnswerDrawing[];
  /** Typed notepad work sent with answers (workbook practice). */
  notes?: AnswerNote[];
  /** True when the drawings also reached practice_sessions.answers. */
  storedInDb?: boolean;
}

const ARCHIVE_PREFIX = 'valorship.answer-drawings.v1.';
const ARCHIVE_LIMIT = 12;
/**
 * Hard byte cap for the same-device archive. localStorage quota is only
 * ~5 MB total and is SHARED with answer autosaves — an uncapped archive
 * of PNG data URLs filled it and silently broke saving (Dec 16).
 * Answers outrank old drawings, always.
 */
const ARCHIVE_MAX_BYTES = 1_200_000;

function archiveKey(studentId: string): string {
  return `${ARCHIVE_PREFIX}${studentId}`;
}

export function loadDrawingArchive(studentId: string): DrawingArchiveRecord[] {
  try {
    const raw = window.localStorage.getItem(archiveKey(studentId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DrawingArchiveRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Keep a same-device copy of sent drawings (newest first, byte-capped). */
export function archiveDrawings(record: DrawingArchiveRecord): void {
  if (record.drawings.length === 0 && !(record.notes?.length)) return;
  const existing = loadDrawingArchive(record.studentId).filter((r) => r.id !== record.id);
  let next = [record, ...existing].slice(0, ARCHIVE_LIMIT);
  // Drop oldest records until the archive fits its byte budget.
  while (next.length > 1 && JSON.stringify(next).length > ARCHIVE_MAX_BYTES) {
    next = next.slice(0, -1);
  }
  // Even a single record must not blow the budget (many drawings): keep
  // its newest drawings only. The DB copy, once schema runs, is complete.
  if (JSON.stringify(next).length > ARCHIVE_MAX_BYTES && next[0]) {
    const trimmed = { ...next[0], drawings: [...next[0].drawings] };
    while (
      trimmed.drawings.length > 1 &&
      JSON.stringify([trimmed]).length > ARCHIVE_MAX_BYTES
    ) {
      trimmed.drawings = trimmed.drawings.slice(1);
    }
    next = [trimmed];
  }
  try {
    window.localStorage.setItem(archiveKey(record.studentId), JSON.stringify(next));
  } catch {
    // Quota: shed everything except this record and retry once. If even
    // that fails, give up quietly — never evict answer autosaves for art.
    try {
      window.localStorage.setItem(archiveKey(record.studentId), JSON.stringify([record]));
    } catch {
      /* drawings in the DB (once schema runs) are unaffected */
    }
  }
}

export function makeDrawingRecord(
  partial: Omit<DrawingArchiveRecord, 'id' | 'createdAt'>,
): DrawingArchiveRecord {
  return {
    ...partial,
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `drawing-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    createdAt: new Date().toISOString(),
  };
}

export interface PracticeSessionRow {
  parent_id: string;
  student_id: string;
  skill_id: string;
  subject: Subject | string;
  total: number;
  correct: number;
  score_pct: number;
}

function isMissingAnswersColumn(message: string): boolean {
  return /answers|schema cache|column/i.test(message);
}

/**
 * Insert practice session row(s), attaching drawing answers when present.
 * `answersByRow` lines up with `rows` (Friday Test groups by skill).
 * Falls back to plain rows when schema-drawings.sql hasn't run yet.
 * Returns an error message only when even the plain insert failed.
 */
export async function insertPracticeSessions(
  rows: PracticeSessionRow[],
  answersByRow: AnswerAttachment[][],
): Promise<{ error: string | null; storedInDb: boolean }> {
  if (!supabase || rows.length === 0) return { error: null, storedInDb: false };
  const hasDrawings = answersByRow.some((a) => a.length > 0); // drawings or notepad notes
  if (hasDrawings) {
    const withAnswers = rows.map((row, i) => ({
      ...row,
      answers: answersByRow[i] ?? [],
    }));
    const { error } = await supabase.from('practice_sessions').insert(withAnswers);
    if (!error) return { error: null, storedInDb: true };
    if (!isMissingAnswersColumn(error.message)) {
      return { error: error.message, storedInDb: false };
    }
    // Column not there yet — save the session, drawings stay in the
    // local archive until supabase/schema-drawings.sql is run.
  }
  const { error } = await supabase.from('practice_sessions').insert(rows);
  return { error: error ? error.message : null, storedInDb: false };
}

/** Validate a value read back from practice_sessions.answers. */
export function parseAnswerDrawings(value: unknown): AnswerDrawing[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is AnswerDrawing =>
      !!item &&
      typeof item === 'object' &&
      typeof (item as AnswerDrawing).drawingDataUrl === 'string' &&
      (item as AnswerDrawing).drawingDataUrl.startsWith('data:image/'),
  );
}

/** Validate notepad entries read back from practice_sessions.answers. */
export function parseAnswerNotes(value: unknown): AnswerNote[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is AnswerNote =>
      !!item &&
      typeof item === 'object' &&
      (item as AnswerNote).kind === 'notepad' &&
      typeof (item as AnswerNote).notepadText === 'string' &&
      (item as AnswerNote).notepadText.trim().length > 0,
  );
}

/**
 * Recent drawing records for a student: DB rows (once the column exists)
 * merged with the same-device archive, deduped by drawing image.
 */
export async function fetchDrawingRecords(
  studentId: string,
  skillNames?: Map<string, string>,
): Promise<DrawingArchiveRecord[]> {
  const local = loadDrawingArchive(studentId);
  let remote: DrawingArchiveRecord[] = [];
  if (supabase) {
    const { data, error } = await supabase
      .from('practice_sessions')
      .select('id, student_id, skill_id, subject, created_at, answers')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(60);
    if (!error && data) {
      remote = (data as Record<string, unknown>[])
        .map((row): DrawingArchiveRecord | null => {
          const drawings = parseAnswerDrawings(row.answers);
          const notes = parseAnswerNotes(row.answers);
          if (drawings.length === 0 && notes.length === 0) return null;
          const skillId = (row.skill_id as string) ?? null;
          return {
            id: String(row.id),
            studentId,
            source: 'workbook' as DrawingSource,
            title: (skillId && skillNames?.get(skillId)) || `${row.subject} practice`,
            subject: String(row.subject),
            skillId,
            createdAt: String(row.created_at),
            drawings,
            notes,
            storedInDb: true,
          };
        })
        .filter((r): r is DrawingArchiveRecord => r !== null);
    }
  }
  const seenImages = new Set<string>();
  const seenNotes = new Set<string>();
  const merged: DrawingArchiveRecord[] = [];
  for (const record of [...remote, ...local]) {
    const fresh = record.drawings.filter((d) => !seenImages.has(d.drawingDataUrl));
    const freshNotes = (record.notes ?? []).filter(
      (n) => !seenNotes.has(`${n.questionIndex}|${n.attachedAt}|${n.notepadText}`),
    );
    if (fresh.length === 0 && freshNotes.length === 0) continue;
    fresh.forEach((d) => seenImages.add(d.drawingDataUrl));
    freshNotes.forEach((n) =>
      seenNotes.add(`${n.questionIndex}|${n.attachedAt}|${n.notepadText}`),
    );
    merged.push({ ...record, drawings: fresh, notes: freshNotes });
  }
  return merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
