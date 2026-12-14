export type Subject = 'Math' | 'Reading / Language Arts' | 'Science' | 'Social Studies';

export const SUBJECTS: Subject[] = [
  'Math',
  'Reading / Language Arts',
  'Science',
  'Social Studies',
];

export type MasteryLevel =
  | 'Not Introduced'
  | 'Learning'
  | 'Practicing'
  | 'Near Mastery'
  | 'Mastered';

export const MASTERY_LEVELS: MasteryLevel[] = [
  'Not Introduced',
  'Learning',
  'Practicing',
  'Near Mastery',
  'Mastered',
];

export type AttendanceStatus = 'Present' | 'Absent' | 'Excused' | 'Educational Activity';

export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Present',
  'Absent',
  'Excused',
  'Educational Activity',
];

export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  role: 'parent' | 'student';
  created_at: string;
}

export interface Student {
  id: string;
  parent_id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  grade_level: string | null;
  notes: string | null;
  created_at: string;
}

export interface AttendanceRecord {
  id: string;
  parent_id: string;
  student_id: string;
  date: string;
  status: AttendanceStatus;
  activity: string | null;
  notes: string | null;
  created_at: string;
}

export interface GradebookEntry {
  id: string;
  parent_id: string;
  student_id: string;
  assignment_name: string;
  subject: Subject;
  date: string;
  score: number;
  points_possible: number;
  notes: string | null;
  created_at: string;
}

export interface Skill {
  id: string;
  subject: Subject;
  name: string;
  description: string | null;
  /** Catalog code from the workbook, e.g. 'M-3-01' or 'LEGACY-M-K-01'. */
  skill_code: string | null;
  /** Strand within the subject, e.g. 'Operations' or 'Counting & Cardinality'. */
  domain: string | null;
  /** 'Kindergarten', 'Grade 1' … 'Grade 12'. */
  grade_band: string | null;
  teaching_objective: string | null;
  prerequisite_skill_id: string | null;
  next_skill_id: string | null;
  mastery_requirement: string | null;
  sort_order: number;
}

export interface StudentSkill {
  id: string;
  parent_id: string;
  student_id: string;
  skill_id: string;
  level: MasteryLevel;
  parent_approved: boolean;
  updated_at: string;
}

export interface SkillHistoryEntry {
  id: string;
  parent_id: string;
  student_id: string;
  skill_id: string;
  previous_level: MasteryLevel | null;
  new_level: MasteryLevel;
  note: string | null;
  created_at: string;
}

export function percentage(score: number, pointsPossible: number): number {
  if (!pointsPossible) return 0;
  return Math.round((score / pointsPossible) * 1000) / 10;
}

export function letterGrade(pct: number): string {
  if (pct >= 90) return 'A';
  if (pct >= 80) return 'B';
  if (pct >= 70) return 'C';
  if (pct >= 60) return 'D';
  return 'F';
}
