/* ---------------------------------------------------------------------------
   How the teacher pronounces each student's name.

   Display names never change. This only respells a name for the browser
   voice, e.g. Rhea -> "Rayuh" (RAY-uh, one smooth word; Shanna, Dec 17).

   Storage, in order of preference:
   1. Supabase students.name_pronunciation (after schema-name-pronunciation.sql
      runs) — follows the student across devices. StudentContext syncs those
      values into the local registry below whenever students load.
   2. This device's localStorage, keyed by student id — works today with no
      schema change, and is the fallback if the column does not exist yet.
   3. Built-in presets (Rhea -> Rayuh) when a parent has set nothing.
   4. The name as written.
--------------------------------------------------------------------------- */

export interface NamePronunciationEntry {
  /** Name as written on screen, e.g. "Rhea". */
  written: string;
  /** How the teacher should say it, e.g. "Rayuh". */
  spoken: string;
}

const STORAGE_KEY = 'valorship.namePronunciation.v1';

/** Names the browser voice commonly gets wrong, preset for every family. */
const PRESETS: Record<string, string> = {
  rhea: 'Rayuh',
};

/**
 * Migrate the earlier Rhea respelling. "Ray-ah" made voices pause between
 * syllables ("ray a"); "Rayuh" is one smooth word (RAY-uh). Applied to
 * saved device values, Supabase values, form prefills, and new saves so an
 * old stored "Ray-ah" can never override the corrected preset.
 */
export function normalizePronunciation(firstName: string, spoken: string): string {
  const clean = spoken.trim();
  if (firstName.trim().toLowerCase() === 'rhea' && /^ray[-\s]?ah$/i.test(clean)) {
    return 'Rayuh';
  }
  return clean;
}

type Registry = Record<string, NamePronunciationEntry>;

let cache: Registry | null = null;

function loadRegistry(): Registry {
  if (cache) return cache;
  cache = {};
  let migrated = false;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object') {
        for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
          const entry = value as Partial<NamePronunciationEntry> | null;
          if (entry && typeof entry.written === 'string' && typeof entry.spoken === 'string'
            && entry.written.trim() && entry.spoken.trim()) {
            const written = entry.written.trim();
            const spoken = normalizePronunciation(written, entry.spoken);
            if (spoken !== entry.spoken.trim()) migrated = true;
            cache[id] = { written, spoken };
          }
        }
      }
    }
  } catch {
    /* storage unavailable / corrupt — presets and written names still work */
  }
  if (migrated) persistRegistry();
  return cache;
}

function persistRegistry(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache ?? {}));
  } catch {
    /* in-memory registry still applies for this session */
  }
}

/** Preset pronunciation for a first name, if Valorship knows one. */
export function presetPronunciation(firstName: string): string | null {
  return PRESETS[firstName.trim().toLowerCase()] ?? null;
}

/**
 * The pronunciation a parent set for this student on this device (or synced
 * from Supabase), or null when nothing is set. Presets are NOT included —
 * use effectivePronunciation() for what the teacher will actually say.
 */
export function getNamePronunciation(studentId: string): string | null {
  return loadRegistry()[studentId]?.spoken ?? null;
}

/** What the teacher will say for this student: parent's setting, else preset, else the name itself. */
export function effectivePronunciation(studentId: string, firstName: string): string {
  return getNamePronunciation(studentId) ?? presetPronunciation(firstName) ?? firstName;
}

/** Save (or clear, with an empty string) a student's pronunciation on this device. */
export function setNamePronunciation(studentId: string, firstName: string, spoken: string): void {
  const registry = loadRegistry();
  const clean = normalizePronunciation(firstName, spoken);
  if (!clean || clean.toLowerCase() === firstName.trim().toLowerCase()) {
    delete registry[studentId];
  } else {
    registry[studentId] = { written: firstName.trim(), spoken: clean };
  }
  persistRegistry();
}

/** Forget a student's saved pronunciation (e.g. the student was deleted). */
export function clearNamePronunciation(studentId: string): void {
  const registry = loadRegistry();
  if (studentId in registry) {
    delete registry[studentId];
    persistRegistry();
  }
}

/**
 * Sync pronunciations that came from Supabase into the local registry so
 * speech.ts (which has no student context) can apply them. A null/empty
 * database value leaves any device-local setting alone.
 */
export function syncNamePronunciations(
  students: Array<{ id: string; first_name: string; name_pronunciation?: string | null }>,
): void {
  const registry = loadRegistry();
  let changed = false;
  for (const s of students) {
    const spoken = s.name_pronunciation ? normalizePronunciation(s.first_name, s.name_pronunciation) : '';
    if (!spoken) continue;
    const existing = registry[s.id];
    if (!existing || existing.written !== s.first_name || existing.spoken !== spoken) {
      registry[s.id] = { written: s.first_name, spoken };
      changed = true;
    }
  }
  if (changed) persistRegistry();
}

/**
 * Every written->spoken respelling speech should apply: all saved student
 * pronunciations, plus presets for names nobody has customized. A parent's
 * own setting for "Rhea" wins over the Rhea preset.
 */
export function getSpokenNameFixes(): NamePronunciationEntry[] {
  const byWritten = new Map<string, NamePronunciationEntry>();
  for (const [written, spoken] of Object.entries(PRESETS)) {
    byWritten.set(written, { written, spoken });
  }
  for (const entry of Object.values(loadRegistry())) {
    byWritten.set(entry.written.toLowerCase(), {
      written: entry.written,
      spoken: normalizePronunciation(entry.written, entry.spoken),
    });
  }
  // Longest first so a longer name is respelled before a shorter one inside it.
  return [...byWritten.values()].sort((a, b) => b.written.length - a.written.length);
}
