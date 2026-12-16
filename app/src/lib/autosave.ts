/* ---------------------------------------------------------------------------
   Autosave for in-progress student work (workbook practice, multiplication
   practice, Friday Test, lesson guided practice).

   Answers must survive a refresh, a closed tab, or switching students, so
   every change is written to localStorage immediately under a versioned,
   per-student key. Saves expire after 7 days so a stale half-finished set
   never resurfaces weeks later. A save is cleared only when the session is
   finished or explicitly restarted/stopped by the student/parent.
--------------------------------------------------------------------------- */

export const AUTOSAVE_VERSION = 1;
export const AUTOSAVE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const PREFIX = `valorship.autosave.v${AUTOSAVE_VERSION}`;

interface AutosaveEnvelope<T> {
  v: number;
  savedAt: number;
  data: T;
}

/** Versioned, per-student storage key, e.g. workbook practice for a skill. */
export function autosaveKey(
  kind: 'workbook' | 'workbook-last' | 'guided' | 'multiplication' | 'friday',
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
    return null; // storage blocked (private mode etc.) — autosave is best-effort
  }
}

/** Persist a snapshot right now. Returns true when it actually saved. */
export function saveAutosave<T>(key: string, data: T): boolean {
  const store = storage();
  if (!store) return false;
  try {
    const envelope: AutosaveEnvelope<T> = {
      v: AUTOSAVE_VERSION,
      savedAt: Date.now(),
      data,
    };
    store.setItem(key, JSON.stringify(envelope));
    return true;
  } catch {
    return false; // quota / serialization — never break practice over a save
  }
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
