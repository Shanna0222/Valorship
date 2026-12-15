import {
  ATTENDED_STATUSES,
  percentage,
  type AttendanceRecord,
  type GradebookEntry,
  type PracticeSession,
  type Skill,
  type StudentSkill,
  type Subject,
} from './types';

/* ---------------------------------------------------------------------------
   Progress math: school-year periods, grade averages, attendance rate,
   and "areas needing practice" detection.

   School year: Aug 1 – May 31. Quarters:
     Q1 Aug–Oct · Q2 Nov–Jan · Q3 Feb–Mar · Q4 Apr–May · Summer Jun–Jul
   Semester 1 = Q1+Q2, Semester 2 = Q3+Q4.
   Attendance rate = attended days ÷ (attended + absent); Excused days are
   excluded from both sides so an excused day never hurts the rate.
--------------------------------------------------------------------------- */

export type Quarter = 1 | 2 | 3 | 4 | 'summer';

export interface SchoolPeriod {
  /** e.g. "2026–27" */
  schoolYear: string;
  quarter: Quarter;
  semester: 1 | 2 | 'summer';
  label: string;
}

function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function schoolPeriodOf(dateStr: string): SchoolPeriod {
  const date = parseDate(dateStr);
  const month = date.getMonth() + 1; // 1-12
  const year = date.getFullYear();
  const startYear = month >= 8 ? year : year - 1;
  const schoolYear = `${startYear}–${String((startYear + 1) % 100).padStart(2, '0')}`;
  let quarter: Quarter;
  if (month >= 8 && month <= 10) quarter = 1;
  else if (month === 11 || month === 12 || month === 1) quarter = 2;
  else if (month === 2 || month === 3) quarter = 3;
  else if (month === 4 || month === 5) quarter = 4;
  else quarter = 'summer';
  const semester = quarter === 'summer' ? 'summer' : quarter <= 2 ? 1 : 2;
  const label =
    quarter === 'summer'
      ? `Summer ${year}`
      : `Q${quarter} ${schoolYear}`;
  return { schoolYear, quarter, semester, label };
}

export const QUARTER_HELP =
  'Quarters: Q1 Aug–Oct · Q2 Nov–Jan · Q3 Feb–Mar · Q4 Apr–May · Summer Jun–Jul. Semester 1 = Q1+Q2, Semester 2 = Q3+Q4.';

/** Weighted average % (total score ÷ total possible), or null when empty. */
export function averagePct(entries: GradebookEntry[]): number | null {
  if (entries.length === 0) return null;
  const score = entries.reduce((sum, e) => sum + Number(e.score), 0);
  const possible = entries.reduce((sum, e) => sum + Number(e.points_possible), 0);
  if (!possible) return null;
  return Math.round((score / possible) * 1000) / 10;
}

export interface SubjectAverage {
  subject: Subject;
  average: number;
  count: number;
}

export function averagesBySubject(entries: GradebookEntry[]): SubjectAverage[] {
  const bySubject = new Map<Subject, GradebookEntry[]>();
  for (const entry of entries) {
    const list = bySubject.get(entry.subject) ?? [];
    list.push(entry);
    bySubject.set(entry.subject, list);
  }
  return [...bySubject.entries()]
    .map(([subject, list]) => ({
      subject,
      average: averagePct(list) ?? 0,
      count: list.length,
    }))
    .sort((a, b) => b.count - a.count);
}

export interface PeriodAverage {
  key: string;
  label: string;
  average: number | null;
  count: number;
}

export function averagesByQuarter(entries: GradebookEntry[]): PeriodAverage[] {
  const groups = new Map<string, { label: string; list: GradebookEntry[]; order: number }>();
  for (const entry of entries) {
    const period = schoolPeriodOf(entry.date);
    const key = `${period.schoolYear}-Q${period.quarter}`;
    const order =
      Number(period.schoolYear.slice(0, 4)) * 10 +
      (period.quarter === 'summer' ? 5 : period.quarter);
    const group = groups.get(key) ?? { label: period.label, list: [], order };
    group.list.push(entry);
    groups.set(key, group);
  }
  return [...groups.entries()]
    .sort((a, b) => a[1].order - b[1].order)
    .map(([key, group]) => ({
      key,
      label: group.label,
      average: averagePct(group.list),
      count: group.list.length,
    }));
}

export function averagesBySemester(entries: GradebookEntry[]): PeriodAverage[] {
  const groups = new Map<string, { label: string; list: GradebookEntry[]; order: number }>();
  for (const entry of entries) {
    const period = schoolPeriodOf(entry.date);
    const key = `${period.schoolYear}-S${period.semester}`;
    const label =
      period.semester === 'summer'
        ? period.label
        : `Semester ${period.semester} ${period.schoolYear}`;
    const order =
      Number(period.schoolYear.slice(0, 4)) * 10 +
      (period.semester === 'summer' ? 3 : period.semester);
    const group = groups.get(key) ?? { label, list: [], order };
    group.list.push(entry);
    groups.set(key, group);
  }
  return [...groups.entries()]
    .sort((a, b) => a[1].order - b[1].order)
    .map(([key, group]) => ({
      key,
      label: group.label,
      average: averagePct(group.list),
      count: group.list.length,
    }));
}

export function averagesBySchoolYear(entries: GradebookEntry[]): PeriodAverage[] {
  const groups = new Map<string, GradebookEntry[]>();
  for (const entry of entries) {
    const { schoolYear } = schoolPeriodOf(entry.date);
    const list = groups.get(schoolYear) ?? [];
    list.push(entry);
    groups.set(schoolYear, list);
  }
  return [...groups.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([schoolYear, list]) => ({
      key: schoolYear,
      label: `School year ${schoolYear}`,
      average: averagePct(list),
      count: list.length,
    }));
}

/** Attendance rate % or null when no countable days. Excused excluded. */
export function attendanceRate(records: AttendanceRecord[]): number | null {
  const attended = records.filter((r) => ATTENDED_STATUSES.includes(r.status)).length;
  const absent = records.filter((r) => r.status === 'Absent').length;
  if (attended + absent === 0) return null;
  return Math.round((attended / (attended + absent)) * 1000) / 10;
}

export interface PracticeArea {
  skillId: string | null;
  skillName: string;
  subject: Subject | string;
  /** Most recent score % that flagged this area, when known. */
  lastScorePct: number | null;
  reason: string;
}

/**
 * Areas needing practice: skills with a recent practice score under 80%,
 * plus Near Mastery skills that have gone stale (no practice in 14+ days).
 */
export function areasNeedingPractice(
  sessions: PracticeSession[],
  studentSkills: StudentSkill[],
  skills: Skill[],
  now: Date = new Date(),
): PracticeArea[] {
  const skillById = new Map(skills.map((s) => [s.id, s]));
  const areas = new Map<string, PracticeArea>();

  const sorted = [...sessions].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const seenSkill = new Set<string>();
  for (const session of sorted) {
    if (seenSkill.has(session.skill_id)) continue;
    seenSkill.add(session.skill_id);
    const pct = Number(session.score_pct);
    if (pct < 80) {
      const skill = skillById.get(session.skill_id);
      areas.set(session.skill_id, {
        skillId: session.skill_id,
        skillName: skill?.name ?? 'Practice skill',
        subject: session.subject,
        lastScorePct: Math.round(pct),
        reason: `Scored ${Math.round(pct)}% on the last practice — a review lesson will help.`,
      });
    }
  }

  const lastPracticeBySkill = new Map<string, string>();
  for (const session of sorted) {
    if (!lastPracticeBySkill.has(session.skill_id)) {
      lastPracticeBySkill.set(session.skill_id, session.created_at);
    }
  }
  for (const studentSkill of studentSkills) {
    if (studentSkill.level !== 'Near Mastery') continue;
    if (areas.has(studentSkill.skill_id)) continue;
    const last = lastPracticeBySkill.get(studentSkill.skill_id);
    const staleDays = last
      ? Math.floor((now.getTime() - new Date(last).getTime()) / 86_400_000)
      : null;
    if (staleDays === null || staleDays >= 14) {
      const skill = skillById.get(studentSkill.skill_id);
      if (!skill) continue;
      areas.set(studentSkill.skill_id, {
        skillId: studentSkill.skill_id,
        skillName: skill.name,
        subject: skill.subject,
        lastScorePct: null,
        reason:
          staleDays === null
            ? 'Near Mastery but not practiced yet — one good session may finish it.'
            : `Near Mastery, last practiced ${staleDays} days ago — a refresher keeps it fresh.`,
      });
    }
  }

  return [...areas.values()].slice(0, 8);
}

/** Entry % helper re-exported for convenience. */
export function entryPct(entry: GradebookEntry): number {
  return percentage(Number(entry.score), Number(entry.points_possible));
}
