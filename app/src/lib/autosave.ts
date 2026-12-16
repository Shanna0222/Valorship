/* ---------------------------------------------------------------------------
   Autosave for in-progress student work (workbook practice, multiplication
   practice, Friday Test, lesson guided practice).

   Answers must survive a refresh, a closed tab, or switching students, so
   every change is written to localStorage immediately under a versioned,
   per-student key. Saves expire after 7 days so a stale half-finished set
   never resurfaces weeks later. A save is cleared only when the session is
   finished or explicitly restarted/stopped by the student/parent.

   Dec 16 hardening (Rhea's work "did not save again"): drawing PNG data
   URLs inside the save + the 30-record drawing archive can fill the
   ~5 MB localStorage quota, after which EVERY save failed silently while
   the UI still showed "Saved ✓". Now:
   - every write is verified by reading it back,
   - on quota failure we free space (expired autosaves, trim the drawing
     archive / question log) and retry,
   - if it still will not fit, we retry with drawing images stripped so
     the ANSWERS always persist (drawings are the expendable part),
   - callers get a truthful status and must show it — never claim saved
     when it is not.
--------------------------------------------------------------------------- */

export const AUTOSAVE_VERSION = 1;
export const AUTOSAVE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const PREFIX = `valorship.autosave.v${AUTOSAVE_VERSION}`;

/** Heavy same-device stores we may trim to make room for answers. */
const DRAWING_ARCHIVE_PREFIX = 'valorship.answer-drawings.v1.';
const TEACHER_LOG_KEY = 'valorship.teacherQuestions.v1';

interface AutosaveEnvelope<T> {
  v: number;
  savedAt: number;
  data: T;
}

export type AutosaveStatus = 'saved' | 'saved-without-drawings' | 'failed';

/** Versioned, per-student storage key, e.g. workbook practice for a skill. */
export function autosaveKey(
  kind: 'workbook' | 'workbook-last' | 'guided' | 'lesson' | 'lesson-last' | 'multiplication' | 'friday',
  studentId: string,
  extra?: string,
): string {
  return extra
    ? `${PREFIX}.${kind}.${studentId}.${extra}`
    : `${PREFIX}.${kind}.${studentId}`;
}

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // storage blocked (private mode etc.)
  }
}

function writeVerified(store: Storage, key: string, raw: string): boolean {
  store.setItem(key, raw); // throws on quota
  return store.getItem(key) === raw;
}

/** Free space: expired autosaves, oldest drawing-archive records, log trim. */
function freeUpSpace(store: Storage, keepKey: string): void {
  pruneExpiredAutosaves();
  try {
    for (let i = store.length - 1; i >= 0; i -= 1) {
      const key = store.key(i);
      if (!key || key === keepKey) continue;
      if (key.startsWith(DRAWING_ARCHIVE_PREFIX)) {
        try {
          const rows = JSON.parse(store.getItem(key) ?? '[]') as unknown[];
          // Keep only the newest few records; answers outrank old drawings.
          if (Array.isArray(rows) && rows.length > 3) {
            store.setItem(key, JSON.stringify(rows.slice(0, 3)));
          }
        } catch {
          store.removeItem(key);
        }
      } else if (key === TEACHER_LOG_KEY) {
        try {
          const rows = JSON.parse(store.getItem(key) ?? '[]') as unknown[];
          if (Array.isArray(rows) && rows.length > 25) {
            store.setItem(key, JSON.stringify(rows.slice(0, 25)));
          }
        } catch {
          store.removeItem(key);
        }
      }
    }
  } catch {
    /* best effort */
  }
}

/** Deep-copy a snapshot with drawing image data URLs removed. */
function stripDrawings<T>(data: T): T {
  try {
    return JSON.parse(
      JSON.stringify(data, (key, value: unknown) => {
        if (
          (key === 'drawingDataUrl' || key === 'dataUrl') &&
          typeof value === 'string' &&
          value.startsWith('data:image/')
        ) {
          return null;
        }
        return value;
      }),
    ) as T;
  } catch {
    return data;
  }
}

/**
 * Persist a snapshot right now and report truthfully what happened.
 * 'saved-without-drawings' means answers/questions persisted but drawing
 * images had to be dropped to fit storage.
 */
export function saveAutosaveDetailed<T>(key: string, data: T): AutosaveStatus {
  const store = storage();
  if (!store) return 'failed';
  const envelope = (payload: T): string =>
    JSON.stringify({ v: AUTOSAVE_VERSION, savedAt: Date.now(), data: payload });

  try {
    if (writeVerified(store, key, envelope(data))) return 'saved';
  } catch {
    /* quota — fall through to recovery */
  }

  freeUpSpace(store, key);
  try {
    if (writeVerified(store, key, envelope(data))) return 'saved';
  } catch {
    /* still full — strip drawings, keep the answers */
  }

  try {
    if (writeVerified(store, key, envelope(stripDrawings(data)))) {
      return 'saved-without-drawings';
    }
  } catch {
    /* storage truly unavailable */
  }
  return 'failed';
}

/** Persist a snapshot right now. Returns true when answers actually saved. */
export function saveAutosave<T>(key: string, data: T): boolean {
  return saveAutosaveDetailed(key, data) !== 'failed';
}

/**
 * Load a snapshot, or null when missing, corrupt, from an older version,
 * or older than the 7-day expiry (expired/corrupt saves are removed).
 */
export function loadAutosave<T>(key: string): T | null {
  const store = storage();
  if (!store) return null;
  let raw: string | null;
  try {
    raw = store.getItem(key);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const envelope = JSON.parse(raw) as AutosaveEnvelope<T>;
    if (
      !envelope ||
      envelope.v !== AUTOSAVE_VERSION ||
      typeof envelope.savedAt !== 'number' ||
      Date.now() - envelope.savedAt > AUTOSAVE_MAX_AGE_MS ||
      envelope.data === undefined
    ) {
      clearAutosave(key);
      return null;
    }
    return envelope.data;
  } catch {
    clearAutosave(key);
    return null;
  }
}

/**
 * All live autosave keys of a kind for a student, newest first. Lets the
 * workbook restore find the in-progress set even if the small
 * "workbook-last" pointer failed to write or points at a finished skill.
 */
export function listAutosaveKeys(
  kind: 'workbook' | 'guided' | 'lesson' | 'multiplication' | 'friday',
  studentId: string,
): string[] {
  const store = storage();
  if (!store) return [];
  const head = `${PREFIX}.${kind}.${studentId}.`;
  const found: { key: string; savedAt: number }[] = [];
  try {
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (!key || !key.startsWith(head)) continue;
      try {
        const envelope = JSON.parse(store.getItem(key) ?? '') as AutosaveEnvelope<unknown>;
        if (typeof envelope?.savedAt === 'number') {
          found.push({ key, savedAt: envelope.savedAt });
        }
      } catch {
        /* corrupt entry — loadAutosave will clear it when tried */
        found.push({ key, savedAt: 0 });
      }
    }
  } catch {
    return [];
  }
  return found.sort((a, b) => b.savedAt - a.savedAt).map((f) => f.key);
}

export function clearAutosave(key: string): void {
  try {
    storage()?.removeItem(key);
  } catch {
    /* ignore */
  }
}

/** Remove every expired autosave (housekeeping on load; cheap, few keys). */
export function pruneExpiredAutosaves(): void {
  const store = storage();
  if (!store) return;
  try {
    const doomed: string[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (!key || !key.startsWith(`${PREFIX}.`)) continue;
      // loadAutosave removes expired/corrupt entries as a side effect.
      if (loadAutosave(key) === null) doomed.push(key);
    }
    doomed.forEach(clearAutosave);
  } catch {
    /* ignore */
  }
}
