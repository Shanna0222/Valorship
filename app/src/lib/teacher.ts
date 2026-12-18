import type { MasteryLevel, Skill, StudentSkill, Subject } from './types';

/* ---------------------------------------------------------------------------
   AI Teacher recommendation engine.
   Rule-based and explainable (no external AI service): it reads the skill
   catalog chains plus the student's mastery levels and recommends what to
   teach next. It only recommends — the parent approves every advancement,
   and nothing here ever changes a grade or a mastery level.
--------------------------------------------------------------------------- */

export const GRADE_BANDS = [
  'Kindergarten',
  ...Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`),
] as const;
export type GradeBand = (typeof GRADE_BANDS)[number];

/** Student grade_level is free text ("Grade 3", "3rd", "K"…); map it to a catalog band. */
export function normalizeGrade(gradeLevel: string | null | undefined): GradeBand {
  if (!gradeLevel) return 'Kindergarten';
  const text = gradeLevel.trim().toLowerCase();
  if (text.startsWith('k')) return 'Kindergarten';
  if (/\bfreshman\b/.test(text)) return 'Grade 9';
  if (/\bsophomore\b/.test(text)) return 'Grade 10';
  if (/\bjunior\b/.test(text)) return 'Grade 11';
  if (/\bsenior\b/.test(text)) return 'Grade 12';
  const match = text.match(/\d{1,2}/);
  if (match) {
    const n = Number(match[0]);
    if (n >= 1 && n <= 12) return `Grade ${n}` as GradeBand;
  }
  return 'Kindergarten';
}

/** Kindergarten = 0, Grade 1 = 1, … Grade 12 = 12. */
export function gradeNumber(gradeBand: string | null | undefined): number {
  if (!gradeBand) return 0;
  const idx = GRADE_BANDS.indexOf(gradeBand as GradeBand);
  return idx >= 0 ? idx : 0;
}

export const IN_PROGRESS_LEVELS: MasteryLevel[] = ['Learning', 'Practicing', 'Near Mastery'];

export interface Recommendation {
  skill: Skill;
  level: MasteryLevel;
  /** Plain-English reason the teacher picked this skill, shown to the parent. */
  reason: string;
}

function bySortOrder(a: Skill, b: Skill): number {
  return a.sort_order - b.sort_order;
}

/**
 * Recommend the next skills to teach in one subject, best first.
 *
 * Order of preference (all at the student's grade band first):
 *  1. In-progress skills (Learning / Practicing / Near Mastery) — finish
 *     what is started, closest-to-mastery first.
 *  2. Not-yet-introduced skills whose prerequisite is Mastered (or that
 *     have no prerequisite) — the chain says the student is ready.
 *  3. Any other not-yet-introduced skill at grade, in catalog order.
 * Earlier/later grades are used ONLY when the student's own grade band
 * has nothing left to recommend (all mastered/excluded) — never to pad
 * a short queue. A Grade 12 student must never see Grade 3 work in
 * Today's Lessons or Up Next just because an elective has one skill
 * at grade (Dec 18 bug).
 */
export function recommendQueue(
  skills: Skill[],
  studentSkills: StudentSkill[],
  subject: Subject,
  gradeBand: GradeBand,
  count = 5,
  /** Skills already completed today — never re-recommend them today. */
  excludeSkillIds?: Set<string>,
): Recommendation[] {
  const levelBySkillId = new Map(studentSkills.map((ss) => [ss.skill_id, ss.level]));
  const levelOf = (skill: Skill): MasteryLevel => levelBySkillId.get(skill.id) ?? 'Not Introduced';

  // Ungraded starter/catalog rows (grade_band null) are NOT Kindergarten:
  // treating them as K put Algebra/Chemistry/Physics in a kindergartner's
  // queue (Dec 18 all-grades audit). Only graded skills are recommendable.
  const subjectSkills = skills.filter((s) => s.subject === subject && s.grade_band);
  const atGrade = subjectSkills.filter((s) => s.grade_band === gradeBand);
  // Fallback pools are nearest-grade-first: review means the grade just
  // below (Grade 8 for a Grade 9 student), never Kindergarten work served
  // to a teenager because an elective has no skill at their grade.
  const earlier = subjectSkills
    .filter((s) => gradeNumber(s.grade_band) < gradeNumber(gradeBand))
    .sort((a, b) => gradeNumber(b.grade_band) - gradeNumber(a.grade_band) || bySortOrder(a, b));
  const later = subjectSkills
    .filter((s) => gradeNumber(s.grade_band) > gradeNumber(gradeBand))
    .sort((a, b) => gradeNumber(a.grade_band) - gradeNumber(b.grade_band) || bySortOrder(a, b));

  const queue: Recommendation[] = [];
  const queued = new Set<string>();
  const push = (skill: Skill, reason: string) => {
    if (queued.has(skill.id) || queue.length >= count) return;
    if (excludeSkillIds?.has(skill.id)) return;
    queued.add(skill.id);
    queue.push({ skill, level: levelOf(skill), reason });
  };

  const closeness: Record<string, number> = {
    'Near Mastery': 0,
    Practicing: 1,
    Learning: 2,
  };

  const dist = (s: Skill) => Math.abs(gradeNumber(s.grade_band) - gradeNumber(gradeBand));
  const addFrom = (pool: Skill[], bandLabel: string) => {
    // 1. Finish what's started.
    pool
      .filter((s) => IN_PROGRESS_LEVELS.includes(levelOf(s)))
      .sort(
        (a, b) =>
          dist(a) - dist(b) ||
          (closeness[levelOf(a)] ?? 9) - (closeness[levelOf(b)] ?? 9) ||
          bySortOrder(a, b),
      )
      .forEach((s) =>
        push(
          s,
          levelOf(s) === 'Near Mastery'
            ? `Almost there — ${bandLabel} skill at Near Mastery. A strong practice set could finish it.`
            : `Already started (${levelOf(s)}). Keep going while it's fresh.`,
        ),
      );

    // 2. Ready when the prerequisite is mastered (or there is none).
    pool
      .filter((s) => levelOf(s) === 'Not Introduced')
      .filter(
        (s) =>
          !s.prerequisite_skill_id ||
          levelBySkillId.get(s.prerequisite_skill_id) === 'Mastered',
      )
      .sort((a, b) => dist(a) - dist(b) || bySortOrder(a, b))
      .forEach((s) =>
        push(
          s,
          s.prerequisite_skill_id
            ? 'The skill before this one is mastered, so this is the natural next step.'
            : `A great starting point in ${subject} for ${bandLabel}.`,
        ),
      );

    // 3. Anything else not introduced yet, in catalog order.
    pool
      .filter((s) => levelOf(s) === 'Not Introduced')
      .sort((a, b) => dist(a) - dist(b) || bySortOrder(a, b))
      .forEach((s) => push(s, `Next in the ${bandLabel} ${subject} path.`));
  };

  addFrom(atGrade, gradeBand);
  // Fallback stays within ONE nearest grade band — filling a 5-slot queue
  // across every earlier grade served Kindergarten work to Grade 3+
  // students who had mastered their grade (Dec 18 audit).
  if (queue.length === 0 && earlier.length > 0) {
    const nearest = gradeNumber(earlier[0].grade_band);
    addFrom(earlier.filter((x) => gradeNumber(x.grade_band) === nearest), 'review');
  }
  if (queue.length === 0 && later.length > 0) {
    const nearest = gradeNumber(later[0].grade_band);
    addFrom(later.filter((x) => gradeNumber(x.grade_band) === nearest), 'stretch');
  }

  return queue;
}

/**
 * Turn a skill's teaching objective into warm, step-by-step lesson lines for
 * the student. Splits the objective into sentences/clauses; falls back to
 * gentle generic steps when the catalog has no objective text.
 */
export function lessonSteps(skill: Skill, studentFirstName: string): string[] {
  const objective = (skill.teaching_objective ?? skill.description ?? '').trim();
  const steps: string[] = [];

  if (objective) {
    // Split on sentence ends and semicolons, keeping each chunk readable.
    const chunks = objective
      .split(/(?<=[.!?])\s+|;\s*/)
      .map((c) => c.trim().replace(/[.!?]+$/, ''))
      .filter((c) => c.length > 2);
    chunks.forEach((chunk) => {
      const sentence = chunk.charAt(0).toUpperCase() + chunk.slice(1);
      steps.push(`${sentence}.`);
    });
  }

  if (steps.length === 0) {
    steps.push(`Today we are learning to ${skill.name.charAt(0).toLowerCase()}${skill.name.slice(1)}.`);
    steps.push('Watch one example together, then try one with help.');
    steps.push('Then show what you know in the workbook practice below.');
  } else if (steps.length === 1) {
    steps.push('Try one together first, talking through each step out loud.');
    steps.push(`Then, ${studentFirstName}, show what you know in the workbook practice below.`);
  } else {
    steps.push(`Ready, ${studentFirstName}? Show what you know in the workbook practice below.`);
  }

  return steps.slice(0, 5);
}

/** A short, encouraging opener for the lesson card. */
export function lessonOpener(skill: Skill, studentFirstName: string): string {
  const domain = skill.domain ? ` (${skill.domain})` : '';
  return `Hi ${studentFirstName}! Today's ${skill.subject} lesson${domain} is “${skill.name}”. We'll learn it together, then you'll practice in your workbook and type in your answers.`;
}
