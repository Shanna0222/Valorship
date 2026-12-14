import { supabase } from './supabaseClient';

/* ---------------------------------------------------------------------------
   School breaks: holidays and family time. A break is per-student or
   whole-family (student_id null). Dates are inclusive — Christmas break
   Dec 19, 2026 through Jan 3, 2027 means school resumes Jan 4, 2027.
   During a break the app shows a friendly banner and pauses pressure
   (Friday Test), while practice/rewards stay available for fun.
--------------------------------------------------------------------------- */

export interface SchoolBreak {
  id: string;
  parent_id: string;
  student_id: string | null;
  name: string;
  start_date: string; // yyyy-mm-dd
  end_date: string; // yyyy-mm-dd, inclusive
  created_at: string;
}

export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseDateString(value: string): Date {
  const [y, m, day] = value.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, day ?? 1);
}

export function formatBreakDate(value: string): string {
  return parseDateString(value).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function resumeDate(b: SchoolBreak): Date {
  const d = parseDateString(b.end_date);
  d.setDate(d.getDate() + 1);
  return d;
}

export function formatResumeDate(b: SchoolBreak): string {
  return resumeDate(b).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Is this break active on the given day (default today)? Dates inclusive. */
export function isBreakActive(b: SchoolBreak, on: Date = new Date()): boolean {
  const day = toDateString(on);
  return b.start_date <= day && day <= b.end_date;
}

export function breakForStudent(
  breaks: SchoolBreak[],
  studentId: string | null,
  on: Date = new Date(),
): SchoolBreak | null {
  return (
    breaks.find(
      (b) => isBreakActive(b, on) && (b.student_id === null || b.student_id === studentId),
    ) ?? null
  );
}

export function upcomingBreak(
  breaks: SchoolBreak[],
  studentId: string | null,
  on: Date = new Date(),
): SchoolBreak | null {
  const day = toDateString(on);
  return (
    breaks
      .filter((b) => b.start_date > day && (b.student_id === null || b.student_id === studentId))
      .sort((a, b) => a.start_date.localeCompare(b.start_date))[0] ?? null
  );
}

/** Fetch the family's breaks. Returns [] gracefully before schema-breaks.sql runs. */
export async function fetchBreaks(): Promise<{ breaks: SchoolBreak[]; note: string | null }> {
  if (!supabase) return { breaks: [], note: null };
  const { data, error } = await supabase
    .from('school_breaks')
    .select('*')
    .order('start_date', { ascending: true });
  if (error) {
    return {
      breaks: [],
      note: 'School breaks will appear here once supabase/schema-breaks.sql has been run in your Supabase SQL editor.',
    };
  }
  return { breaks: (data as SchoolBreak[]) ?? [], note: null };
}

/** One-tap Christmas Break preset (Shanna's dates; editable after adding). */
export const CHRISTMAS_BREAK_PRESET = {
  name: 'Christmas Break',
  start_date: '2026-12-19',
  end_date: '2027-01-03',
} as const;
