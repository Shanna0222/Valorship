import type { StudentLoadout } from '../../lib/types';
import { DEFAULT_LOOK, type AvatarLook } from './AvatarCharacter';
import { DEFAULT_GARAGE, type GarageConfig } from './GarageShowroom';

/* ---------------------------------------------------------------------------
   Persistence for the Avatar Studio / Garage customization choices.

   Primary store: extra keys inside student_loadout.equipped, which is a
   Record<string, string> — so the look/config ride along as JSON strings
   (__avatarLook / __garageConfig) with no schema change and no new table.
   Equipped catalog items keep their normal category keys untouched, and
   student_unlocks is never written here at all (purchased = unlocked
   forever; nothing in this module can delete an unlock).

   Fallback store: localStorage, per student, written on every change
   before the cloud save is attempted. If the Supabase upsert fails (or
   the device is offline), the look/config — and the equipped-category
   snapshot — survive on this device and the newer copy wins on load.

   Each saved value is wrapped as { v, savedAt, value, equipped } where
   `equipped` records which catalog items were already reflected in the
   look, so an item equipped elsewhere (or before this feature existed)
   gets re-applied on load instead of being silently lost.
--------------------------------------------------------------------------- */

export const AVATAR_LOOK_KEY = '__avatarLook';
export const GARAGE_CONFIG_KEY = '__garageConfig';

export interface StudioSave<T> {
  v: 1;
  savedAt: number;
  value: T;
  equipped: Record<string, string>;
}

export interface LocalStudio {
  savedAt: number;
  avatar?: StudioSave<AvatarLook>;
  garage?: StudioSave<GarageConfig>;
  /** Equipped category -> item id snapshot (never the __ keys). */
  loadout?: Record<string, string>;
}

const LOCAL_KEY_PREFIX = 'valorship.rewardsStudio.v1.';

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/** Parse a wrapped (or plain-object) studio save, tolerating old/partial data. */
export function parseStudioSave<T extends object>(
  raw: string | undefined | null,
  fallback: T,
): StudioSave<T> | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (isRecord(parsed.value)) {
      return {
        v: 1,
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0,
        value: { ...fallback, ...(parsed.value as Partial<T>) },
        equipped: isRecord(parsed.equipped)
          ? (parsed.equipped as Record<string, string>)
          : {},
      };
    }
    // Plain look/config object (no wrapper) — treat as the value itself.
    return { v: 1, savedAt: 0, value: { ...fallback, ...(parsed as Partial<T>) }, equipped: {} };
  } catch {
    return null;
  }
}

export function makeStudioSave<T>(
  value: T,
  equipped: Record<string, string>,
  savedAt: number,
): StudioSave<T> {
  return { v: 1, savedAt, value, equipped };
}

export function serializeStudioSave<T>(save: StudioSave<T>): string {
  return JSON.stringify(save);
}

/** The newer of two saves (cloud vs this device); either may be missing. */
export function pickNewer<T>(
  a: StudioSave<T> | null | undefined,
  b: StudioSave<T> | null | undefined,
): StudioSave<T> | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return b.savedAt > a.savedAt ? b : a;
}

/** Equipped catalog items for the given categories, from a loadout map. */
export function equippedSnapshot(
  loadout: StudentLoadout,
  categories: string[],
): Record<string, string> {
  const snap: Record<string, string> = {};
  for (const category of categories) {
    const itemId = loadout[category];
    if (itemId) snap[category] = itemId;
  }
  return snap;
}

export function loadLocalStudio(studentId: string): LocalStudio | null {
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY_PREFIX + studentId);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    const local = parsed as unknown as LocalStudio;
    // Re-merge defaults so a partial/older record can't break rendering.
    if (local.avatar?.value) {
      local.avatar = { ...local.avatar, value: { ...DEFAULT_LOOK, ...local.avatar.value } };
    }
    if (local.garage?.value) {
      local.garage = { ...local.garage, value: { ...DEFAULT_GARAGE, ...local.garage.value } };
    }
    return local;
  } catch {
    return null;
  }
}

/** Best-effort: quota/private-mode failures just mean cloud-only saving. */
export function saveLocalStudio(studentId: string, record: LocalStudio): void {
  try {
    window.localStorage.setItem(LOCAL_KEY_PREFIX + studentId, JSON.stringify(record));
  } catch {
    /* session + cloud only */
  }
}
