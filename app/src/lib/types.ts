export type Subject =
  | 'Math'
  | 'Reading / Language Arts'
  | 'Science'
  | 'Social Studies'
  | 'Spelling'
  | 'Computer Science'
  | 'Art'
  | 'Online Safety'
  | 'Home Economics'
  | 'Health'
  | 'Cybersecurity'
  | 'Business'
  | 'Biology'
  | 'Trade Skills'
  | 'Drama & Theater'
  | 'Music'
  | 'Spanish'
  | 'Physical Education'
  | 'Typing & Keyboarding'
  | 'Personal Finance';

export const CORE_SUBJECTS: Subject[] = [
  'Math',
  'Reading / Language Arts',
  'Science',
  'Social Studies',
];

/** Every subject in the catalog, core four first. */
export const SUBJECTS: Subject[] = [
  ...CORE_SUBJECTS,
  'Spelling',
  'Computer Science',
  'Art',
  'Online Safety',
  'Home Economics',
  'Health',
  'Cybersecurity',
  'Business',
  'Biology',
  'Trade Skills',
  'Drama & Theater',
  'Music',
  'Spanish',
  'Physical Education',
  'Typing & Keyboarding',
  'Personal Finance',
];

/**
 * Subjects a student sees, by grade number (Kindergarten = 0):
 * core four always; Spelling K–6; Computer/Art/Online Safety/Home Ec/Health
 * in grades 6–9; Cybersecurity/Business/Biology/Trade Skills in grades 10–12.
 */
export function subjectsForGrade(grade: number): Subject[] {
  const subjects: Subject[] = [...CORE_SUBJECTS];
  if (grade <= 6) subjects.push('Spelling');
  if (grade >= 6 && grade <= 9) {
    subjects.push('Computer Science', 'Art', 'Online Safety', 'Home Economics', 'Health');
  }
  if (grade >= 10) {
    subjects.push('Cybersecurity', 'Business', 'Biology', 'Trade Skills');
  }
  // Electives
  subjects.push('Music', 'Physical Education');
  if (grade >= 3) subjects.push('Spanish');
  if (grade >= 3 && grade <= 9) subjects.push('Typing & Keyboarding');
  if (grade >= 6) subjects.push('Personal Finance');
  if (grade >= 9) subjects.push('Drama & Theater');
  return subjects;
}


/** Display metadata for every subject (emoji, dot, pill, bar, blurb). */
export const SUBJECT_META: Record<
  Subject,
  { emoji: string; dot: string; pill: string; bar: string; band: string; blurb: string }
> = {
  Math: { emoji: '🔢', dot: 'bg-indigo-500', pill: 'bg-indigo-50 text-indigo-700 ring-indigo-200', bar: 'from-indigo-500 to-royal-600', band: 'from-indigo-600/10 via-indigo-50 to-transparent', blurb: 'Counting to advanced mathematics, one sure step at a time.' },
  'Reading / Language Arts': { emoji: '📖', dot: 'bg-rose-500', pill: 'bg-rose-50 text-rose-700 ring-rose-200', bar: 'from-rose-400 to-rose-600', band: 'from-rose-500/10 via-rose-50 to-transparent', blurb: 'Phonics to literature — words that open every other door.' },
  Science: { emoji: '🔬', dot: 'bg-teal-500', pill: 'bg-teal-50 text-teal-700 ring-teal-200', bar: 'from-teal-400 to-teal-600', band: 'from-teal-500/10 via-teal-50 to-transparent', blurb: 'Wonder first: earth, life, and the physical world.' },
  'Social Studies': { emoji: '🗺️', dot: 'bg-amber-500', pill: 'bg-amber-50 text-amber-700 ring-amber-200', bar: 'from-amber-400 to-gold-600', band: 'from-amber-500/10 via-amber-50 to-transparent', blurb: 'Geography, history, and how communities work.' },
  Spelling: { emoji: '✏️', dot: 'bg-fuchsia-500', pill: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200', bar: 'from-fuchsia-400 to-fuchsia-600', band: 'from-fuchsia-500/10 via-fuchsia-50 to-transparent', blurb: 'Weekly word lists and patterns that make spelling stick.' },
  'Computer Science': { emoji: '💻', dot: 'bg-sky-500', pill: 'bg-sky-50 text-sky-700 ring-sky-200', bar: 'from-sky-400 to-sky-600', band: 'from-sky-500/10 via-sky-50 to-transparent', blurb: 'How computers work, and how to tell them what to do.' },
  Art: { emoji: '🎨', dot: 'bg-pink-500', pill: 'bg-pink-50 text-pink-700 ring-pink-200', bar: 'from-pink-400 to-pink-600', band: 'from-pink-500/10 via-pink-50 to-transparent', blurb: 'Elements, techniques, and a portfolio to be proud of.' },
  'Online Safety': { emoji: '🛡️', dot: 'bg-emerald-500', pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200', bar: 'from-emerald-400 to-emerald-600', band: 'from-emerald-500/10 via-emerald-50 to-transparent', blurb: 'Smart, kind, and safe in the digital world.' },
  'Home Economics': { emoji: '🏠', dot: 'bg-orange-500', pill: 'bg-orange-50 text-orange-700 ring-orange-200', bar: 'from-orange-400 to-orange-600', band: 'from-orange-500/10 via-orange-50 to-transparent', blurb: 'Cooking, sewing, budgeting — real-life home skills.' },
  Health: { emoji: '❤️', dot: 'bg-red-500', pill: 'bg-red-50 text-red-700 ring-red-200', bar: 'from-red-400 to-red-600', band: 'from-red-500/10 via-red-50 to-transparent', blurb: 'Body, mind, nutrition, and healthy habits.' },
  Cybersecurity: { emoji: '🔐', dot: 'bg-violet-500', pill: 'bg-violet-50 text-violet-700 ring-violet-200', bar: 'from-violet-400 to-violet-600', band: 'from-violet-500/10 via-violet-50 to-transparent', blurb: 'Defend systems and people like a pro.' },
  Business: { emoji: '💼', dot: 'bg-blue-500', pill: 'bg-blue-50 text-blue-700 ring-blue-200', bar: 'from-blue-400 to-blue-600', band: 'from-blue-500/10 via-blue-50 to-transparent', blurb: 'Entrepreneurship, marketing, money, and careers.' },
  Biology: { emoji: '🧬', dot: 'bg-green-500', pill: 'bg-green-50 text-green-700 ring-green-200', bar: 'from-green-400 to-green-600', band: 'from-green-500/10 via-green-50 to-transparent', blurb: 'Cells, genetics, evolution, and ecosystems.' },
  'Trade Skills': { emoji: '🔧', dot: 'bg-yellow-600', pill: 'bg-yellow-50 text-yellow-800 ring-yellow-200', bar: 'from-yellow-500 to-yellow-700', band: 'from-yellow-500/10 via-yellow-50 to-transparent', blurb: 'Carpentry, electrical, plumbing, welding, and more.' },
  'Drama & Theater': { emoji: '🎭', dot: 'bg-purple-500', pill: 'bg-purple-50 text-purple-700 ring-purple-200', bar: 'from-purple-400 to-purple-600', band: 'from-purple-500/10 via-purple-50 to-transparent', blurb: 'Acting, improv, voice, and the craft of the stage.' },
  Music: { emoji: '🎵', dot: 'bg-cyan-500', pill: 'bg-cyan-50 text-cyan-700 ring-cyan-200', bar: 'from-cyan-400 to-cyan-600', band: 'from-cyan-500/10 via-cyan-50 to-transparent', blurb: 'Rhythm, notes, instruments, and making music.' },
  Spanish: { emoji: '🌎', dot: 'bg-lime-600', pill: 'bg-lime-50 text-lime-800 ring-lime-200', bar: 'from-lime-500 to-lime-700', band: 'from-lime-500/10 via-lime-50 to-transparent', blurb: '¡Hola! Words, phrases, conversation, and culture.' },
  'Physical Education': { emoji: '🏃', dot: 'bg-teal-600', pill: 'bg-teal-50 text-teal-800 ring-teal-200', bar: 'from-teal-500 to-teal-700', band: 'from-teal-600/10 via-teal-50 to-transparent', blurb: 'Exercise and workouts: move, stretch, run, play ball.' },
  'Typing & Keyboarding': { emoji: '⌨️', dot: 'bg-slate-500', pill: 'bg-slate-100 text-slate-700 ring-slate-200', bar: 'from-slate-400 to-slate-600', band: 'from-slate-500/10 via-slate-50 to-transparent', blurb: 'Home row to fluency: accuracy first, speed follows.' },
  'Personal Finance': { emoji: '💰', dot: 'bg-emerald-600', pill: 'bg-emerald-50 text-emerald-800 ring-emerald-200', bar: 'from-emerald-500 to-emerald-700', band: 'from-emerald-600/10 via-emerald-50 to-transparent', blurb: 'Saving, budgeting, banking, credit, and taxes.' },
};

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

export type AttendanceStatus =
  | 'Present'
  | 'Absent'
  | 'Excused'
  | 'Educational Activity'
  | 'Field Trip'
  | 'Learning Videos'
  | 'Reading Day';

export const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Present',
  'Absent',
  'Excused',
  'Educational Activity',
  'Field Trip',
  'Learning Videos',
  'Reading Day',
];

/** Statuses that count as a school day attended (for attendance rate). */
export const ATTENDED_STATUSES: AttendanceStatus[] = [
  'Present',
  'Educational Activity',
  'Field Trip',
  'Learning Videos',
  'Reading Day',
];

/** How the work was done — independent vs assisted tracking is core Valorship. */
export type WorkType = 'Independent' | 'Parent Assisted' | 'AI Assisted' | 'Group Work';

export const WORK_TYPES: WorkType[] = [
  'Independent',
  'Parent Assisted',
  'AI Assisted',
  'Group Work',
];

export const TEACHER_NOTE_CHIPS: string[] = [
  'Excellent effort',
  'Read independently',
  'Needed assistance',
  'Needs review',
  'Great improvement',
  'Worked carefully',
];

export interface Profile {
  id: string;
  email: string;
  display_name: string | null;
  role: 'parent' | 'student';
  created_at: string;
}

export type RewardWorld = 'avatar' | 'garage';

export interface Student {
  id: string;
  parent_id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  grade_level: string | null;
  notes: string | null;
  /** Reward world the student plays in — either world is open to any student. */
  reward_world: RewardWorld;
  /** Current Valor Coin balance. */
  coins: number;
  /** Total Valor Coins ever earned. */
  lifetime_coins: number;
  /** Parent can turn the badge system off (schema-v2; may be undefined pre-migration). */
  badges_enabled?: boolean;
  /** How the teacher pronounces the first name, e.g. "Rayuh" (schema-name-pronunciation.sql; may be undefined pre-migration). Display name is unchanged. */
  name_pronunciation?: string | null;
  /** Calm & Clear settings (schema-calm-clear.sql; may be undefined pre-migration). */
  calm_clear?: Record<string, unknown> | null;
  created_at: string;
}

/* ---------------------------------------------------------------------------
   Reward Worlds (Phase 2 gamification): Avatar Studio + Garage.
   Students earn Valor Coins for mastery, attendance, and strong grades,
   then spend them unlocking items for their world.
--------------------------------------------------------------------------- */

export type RewardRarity = 'common' | 'rare' | 'epic' | 'legendary';

/** Visual recipe for an item — drives the SVG scenes. All fields optional. */
export interface RewardItemStyle {
  primary?: string;
  secondary?: string;
  accent?: string;
  /** Shape/behaviour variant, e.g. hair 'ponytail', dance 'spin', engine 'flames'. */
  variant?: string;
}

export interface RewardItem {
  id: string;
  world: RewardWorld;
  category: string;
  name: string;
  description: string | null;
  cost: number;
  rarity: RewardRarity;
  style: RewardItemStyle | null;
  sort_order: number;
}

export interface StudentUnlock {
  id: string;
  parent_id: string;
  student_id: string;
  item_id: string;
  unlocked_at: string;
}

/** Equipped item id per category, e.g. { Hair: '…', Outfits: '…' }. */
export type StudentLoadout = Record<string, string>;

export interface CoinLedgerEntry {
  id: string;
  parent_id: string;
  student_id: string;
  amount: number;
  reason: string;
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
  /** schema-v2; undefined on rows fetched before the migration runs. */
  work_type?: WorkType;
  /** schema-v2 teacher note (quick-pick chip and/or free text). */
  teacher_notes?: string | null;
  created_at: string;
}

/* ---------------------------------------------------------------------------
   Parent approval queue (schema-v2): the system recommends advancement,
   the parent approves or denies. Advancement never happens automatically.
--------------------------------------------------------------------------- */

export type RecommendationStatus = 'pending' | 'approved' | 'denied';

export interface MasteryRecommendation {
  id: string;
  parent_id: string;
  student_id: string;
  skill_id: string | null;
  subject: Subject | string | null;
  kind: 'mastery' | 'advancement';
  reason: string;
  score_pct: number | null;
  status: RecommendationStatus;
  parent_note: string | null;
  created_at: string;
  decided_at: string | null;
}

export interface StudentBadge {
  id: string;
  parent_id: string;
  student_id: string;
  badge_key: string;
  earned_at: string;
}

export interface CustomReward {
  id: string;
  parent_id: string;
  student_id: string | null;
  name: string;
  description: string | null;
  cost: number;
  active: boolean;
  created_at: string;
}

export interface RewardRedemption {
  id: string;
  parent_id: string;
  student_id: string;
  custom_reward_id: string;
  reward_name: string;
  cost: number;
  status: 'pending' | 'fulfilled' | 'cancelled';
  created_at: string;
  decided_at: string | null;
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

/* ---------------------------------------------------------------------------
   AI Teacher + workbook practice. A practice session is evidence of work;
   it never changes a grade or mastery level by itself — the parent still
   approves every advancement.
--------------------------------------------------------------------------- */

export interface PracticeSession {
  id: string;
  parent_id: string;
  student_id: string;
  skill_id: string;
  subject: Subject;
  total: number;
  correct: number;
  score_pct: number;
  /** schema-drawings: per-question answers + drawings sent with them. */
  answers?: unknown;
  created_at: string;
}
