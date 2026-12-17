import { SUBJECTS, type Subject } from './types';

/**
 * Explicit selection always wins over reopen-restore (Dec 17 bug:
 * tapping Rhea's Reading lesson kept bouncing back to a saved Math
 * division lesson/practice, because the restore effects only honored
 * ?skill= and ignored ?subject=).
 *
 * Rules:
 * - ?skill=<id>      → only that skill may be restored/pinned.
 * - ?subject=<name>  → restore may only pin a save from that same
 *   subject (resuming Reading is fine; hijacking to Math is not).
 * - In-page click (subject chip, Up next, search, next-subject) made
 *   before a restore lands → restore is skipped entirely.
 * - No explicit selection → restore behaves as before.
 */
export function parseSubjectParam(raw: string | null): Subject | null {
  return raw && (SUBJECTS as string[]).includes(raw) ? (raw as Subject) : null;
}

export interface RestoreGate {
  /** Subject from an explicit ?subject= link, if any. */
  explicitSubject: Subject | null;
  /** Skill id from an explicit ?skill= link, if any. */
  explicitSkillId: string | null;
  /** True once the user clicked a subject/skill on this page. */
  userChoseInPage: boolean;
}

/** May a saved lesson/practice for saveSubject/saveSkillId be pinned? */
export function restoreAllowed(
  gate: RestoreGate,
  saveSubject: Subject,
  saveSkillId: string,
): boolean {
  if (gate.userChoseInPage) return false;
  if (gate.explicitSkillId) return saveSkillId === gate.explicitSkillId;
  if (gate.explicitSubject) return saveSubject === gate.explicitSubject;
  return true;
}
