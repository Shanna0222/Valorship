/* Calm & Clear mode — parent-enabled learning supports, per student.
   A calmer, more predictable way to learn: fewer surprises, clear steps,
   easy breaks. It never labels a child; the parent chooses what helps.
   Storage: localStorage per student (works today), with a best-effort
   Supabase sync to students.calm_clear (jsonb) once that column exists —
   see supabase/schema-calm-clear.sql. Missing column = device-only. */
import { useEffect, useState } from 'react';
import { supabase } from './supabaseClient';

export interface CalmClearSettings {
  enabled: boolean;
  reduceAnimations: boolean;
  largerText: boolean;
  calmColors: boolean; // high-contrast, low-glare palette
  visualSchedule: boolean; // Now / Next / Done
  breakButton: boolean;
  breakMinutes: number;
  simpleInstructions: boolean; // literal step list in lesson header
  hideStreaks: boolean; // no streak pressure messaging
  twoChoices: boolean; // offer a choice of 2 subjects first
  sensoryCards: boolean;
}

export const CALM_CLEAR_DEFAULTS: CalmClearSettings = {
  enabled: false, reduceAnimations: true, largerText: true, calmColors: true,
  visualSchedule: true, breakButton: true, breakMinutes: 3,
  simpleInstructions: true, hideStreaks: true, twoChoices: true, sensoryCards: true,
};

const KEY = 'valorship.calmClear.v1';
const EVENT = 'valorship:calm-clear-changed';
type Registry = Record<string, Partial<CalmClearSettings>>;

function load(): Registry {
  try { return JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Registry; }
  catch { return {}; }
}
export function getCalmClear(studentId: string | null | undefined): CalmClearSettings {
  if (!studentId) return { ...CALM_CLEAR_DEFAULTS };
  return { ...CALM_CLEAR_DEFAULTS, ...(load()[studentId] ?? {}) };
}
export function setCalmClear(studentId: string, next: CalmClearSettings): void {
  const reg = load(); reg[studentId] = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(reg)); } catch { /* session only */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { studentId } }));
  // Best-effort cross-device sync; silently stays device-only pre-migration.
  void supabase?.from('students').update({ calm_clear: next }).eq('id', studentId)
    .then(() => undefined, () => undefined);
}
/** Pull a Supabase-saved setting into this device (newest device choice wins locally). */
export function syncCalmClear(studentId: string, remote: unknown): void {
  if (!remote || typeof remote !== 'object') return;
  if (load()[studentId]) return;
  const reg = load(); reg[studentId] = remote as Partial<CalmClearSettings>;
  try { window.localStorage.setItem(KEY, JSON.stringify(reg)); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { studentId } }));
}
export function useCalmClear(studentId: string | null | undefined): CalmClearSettings {
  const [settings, setSettings] = useState(() => getCalmClear(studentId));
  useEffect(() => {
    setSettings(getCalmClear(studentId));
    const on = () => setSettings(getCalmClear(studentId));
    window.addEventListener(EVENT, on); window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on); };
  }, [studentId]);
  return settings;
}
/** CSS classes for the page wrapper when Calm & Clear is on. */
export function calmClearClass(s: CalmClearSettings): string {
  if (!s.enabled) return '';
  return ['calm-clear',
    s.reduceAnimations && 'calm-no-motion',
    s.largerText && 'calm-large-text',
    s.calmColors && 'calm-colors',
  ].filter(Boolean).join(' ');
}
