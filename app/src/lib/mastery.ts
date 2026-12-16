import {
  ATTENDED_STATUSES,
  percentage,
  type AttendanceRecord,
  type GradebookEntry,
  type MasteryLevel,
  type PracticeSession,
  type Skill,
  type StudentSkill,
} from './types';

/* ---------------------------------------------------------------------------
   Valorship Mastery Engine (Dec 16 spec) + Learning Intelligence helpers.

   Evidence-based, rule-based, explainable — no paid AI API. For every skill
   it weighs: attempts, scores (recent evidence counts more than old),
   independent vs assisted performance, consistency, score trend, and
   retention (how long since last practiced). It does NOT simply average
   grades: a skill practiced once at 100% long ago is weaker evidence than
   three recent independent sessions at 90%.

   The engine only RECOMMENDS. Mastery advancement stays parent-approved;
   nothing here ever changes a level, grade, or record.
--------------------------------------------------------------------------- */

export type ConfidenceLabel =
  | 'Not started'
  | 'Learning'
  | 'Nearly there'
  | 'Ready for parent review'
  | 'Mastered';

export interface SkillEvidence {
  skill: Skill;
  level: MasteryLevel;
  attempts: number;
  /** Score % per attempt, oldest → newest. */
  scores: number[];
  latestScore: number | null;
  bestScore: number | null;
  independentAttempts: number;
  assistedAttempts: number;
  independentAvg: number | null;
  assistedAvg: number | null;
  /** Days since last evidence, null when never practiced. */
  daysSinceLast: number | null;
  /** Latest minus first score (needs 2+ attempts). */
  trend: number | null;
  /** 0–100 evidence confidence (not a grade average). */
  confidence: number;
  label: ConfidenceLabel;
  /** Plain-English why, shown to the parent. */
  reason: string;
  /** Strong once, but not practiced in a while — retention check advised. */
  retentionCheck: boolean;
}

interface Attempt {
  pct: number;
  at: Date;
  independent: boolean;
}

const DAY_MS = 86_400_000;

function isIndependent(entry: GradebookEntry): boolean {
  if (entry.work_type) return entry.work_type === 'Independent';
  // Teacher-posted entries predate work_type; they are AI Assisted.
  return !/ai teacher|friday test/i.test(`${entry.assignment_name} ${entry.notes ?? ''}`);
}

/** Match a gradebook entry to a skill by skill_code in notes or skill name. */
function entrySkillId(entry: GradebookEntry, skills: Skill[]): string | null {
  const notes = entry.notes ?? '';
  for (const skill of skills) {
    if (skill.skill_code && notes.includes(skill.skill_code)) return skill.id;
  }
  const name = entry.assignment_name.toLowerCase();
  for (const skill of skills) {
    if (skill.subject === entry.subject && name.includes(skill.name.toLowerCase())) {
      return skill.id;
    }
  }
  return null;
}

export function scoreEvidence(
  attempts: Attempt[],
  level: MasteryLevel,
  now: Date = new Date(),
): Omit<SkillEvidence, 'skill' | 'level'> {
  const sorted = [...attempts].sort((a, b) => a.at.getTime() - b.at.getTime());
  const scores = sorted.map((a) => Math.round(a.pct));
  const independent = sorted.filter((a) => a.independent);
  const assisted = sorted.filter((a) => !a.independent);
  const avg = (list: Attempt[]) =>
    list.length ? Math.round(list.reduce((s, a) => s + a.pct, 0) / list.length) : null;
  const latest = sorted[sorted.length - 1] ?? null;
  const daysSinceLast = latest
    ? Math.max(0, Math.floor((now.getTime() - latest.at.getTime()) / DAY_MS))
    : null;
  const trend =
    sorted.length >= 2 ? Math.round(sorted[sorted.length - 1].pct - sorted[0].pct) : null;

  // Recency-weighted performance: evidence halves in weight every ~21 days.
  let weighted = 0;
  let weights = 0;
  for (const a of sorted) {
    const ageDays = Math.max(0, (now.getTime() - a.at.getTime()) / DAY_MS);
    const w = Math.pow(0.5, ageDays / 21) * (a.independent ? 1.15 : 0.9);
    weighted += a.pct * w;
    weights += w;
  }
  const performance = weights ? weighted / weights : 0;

  // Evidence strength: more attempts = more trustworthy (caps at 4).
  const strength = Math.min(1, sorted.length / 4);
  // Consistency: wild swings lower confidence.
  const spread = scores.length >= 2 ? Math.max(...scores) - Math.min(...scores) : 0;
  const consistency = 1 - Math.min(0.35, spread / 200);
  // Independence share nudges confidence up/down.
  const independenceShare = sorted.length ? independent.length / sorted.length : 0;
  const independenceFactor = 0.9 + 0.15 * independenceShare;
  // Retention: strong-but-stale evidence decays after 2 weeks untouched.
  const retentionFactor =
    daysSinceLast === null ? 1 : daysSinceLast <= 14 ? 1 : Math.max(0.7, 1 - (daysSinceLast - 14) * 0.01);

  let confidence = Math.round(
    performance * (0.55 + 0.45 * strength) * consistency * independenceFactor * retentionFactor,
  );
  confidence = Math.max(0, Math.min(100, confidence));

  const retentionCheck =
    daysSinceLast !== null && daysSinceLast >= 21 && (latest?.pct ?? 0) >= 80 && level !== 'Mastered';

  let label: ConfidenceLabel;
  if (level === 'Mastered') label = 'Mastered';
  else if (sorted.length === 0) label = level === 'Not Introduced' ? 'Not started' : 'Learning';
  else if (
    confidence >= 78 &&
    (latest?.pct ?? 0) >= 80 &&
    (sorted.length >= 2 || (independent.length >= 1 && (latest?.pct ?? 0) >= 90))
  )
    label = 'Ready for parent review';
  else if (confidence >= 58 || level === 'Near Mastery') label = 'Nearly there';
  else label = 'Learning';

  const bits: string[] = [];
  if (sorted.length === 0) {
    bits.push(level === 'Not Introduced' ? 'No evidence yet.' : 'Started, but no scored practice yet.');
  } else {
    bits.push(
      `${sorted.length} attempt${sorted.length === 1 ? '' : 's'} · latest ${Math.round(latest!.pct)}%` +
        (trend !== null && trend !== 0 ? ` · trend ${trend > 0 ? '+' : ''}${trend}` : ''),
    );
    if (independent.length > 0) bits.push(`${independent.length} independent (avg ${avg(independent)}%)`);
    if (assisted.length > 0) bits.push(`${assisted.length} assisted (avg ${avg(assisted)}%)`);
    if (daysSinceLast !== null && daysSinceLast > 0)
      bits.push(`last practiced ${daysSinceLast} day${daysSinceLast === 1 ? '' : 's'} ago`);
    if (retentionCheck) bits.push('retention check advised before advancing');
  }

  return {
    attempts: sorted.length,
    scores,
    latestScore: latest ? Math.round(latest.pct) : null,
    bestScore: scores.length ? Math.max(...scores) : null,
    independentAttempts: independent.length,
    assistedAttempts: assisted.length,
    independentAvg: avg(independent),
    assistedAvg: avg(assisted),
    daysSinceLast,
    trend,
    confidence: level === 'Mastered' ? Math.max(confidence, 90) : confidence,
    label,
    reason: bits.join(' · '),
    retentionCheck,
  };
}

export function buildSkillEvidence(
  skills: Skill[],
  studentSkills: StudentSkill[],
  sessions: PracticeSession[],
  grades: GradebookEntry[],
  now: Date = new Date(),
): SkillEvidence[] {
  const levelBySkill = new Map(studentSkills.map((ss) => [ss.skill_id, ss.level]));
  const attemptsBySkill = new Map<string, Attempt[]>();
  const push = (skillId: string, attempt: Attempt) => {
    const list = attemptsBySkill.get(skillId) ?? [];
    list.push(attempt);
    attemptsBySkill.set(skillId, list);
  };
  for (const s of sessions) {
    push(s.skill_id, { pct: Number(s.score_pct), at: new Date(s.created_at), independent: false });
  }
  // Gradebook entries that match a skill add independent/assisted evidence,
  // skipping exact duplicates of a practice session (same day + score).
  for (const entry of grades) {
    const skillId = entrySkillId(entry, skills);
    if (!skillId) continue;
    const pct = percentage(Number(entry.score), Number(entry.points_possible));
    const at = new Date(`${entry.date.slice(0, 10)}T12:00:00`);
    const existing = attemptsBySkill.get(skillId) ?? [];
    const duplicate = existing.some(
      (a) => Math.abs(a.pct - pct) < 0.6 && Math.abs(a.at.getTime() - at.getTime()) < DAY_MS,
    );
    if (!duplicate) push(skillId, { pct, at, independent: isIndependent(entry) });
  }

  return skills
    .map((skill) => {
      const level = levelBySkill.get(skill.id) ?? 'Not Introduced';
      return { skill, level, ...scoreEvidence(attemptsBySkill.get(skill.id) ?? [], level, now) };
    })
    .filter((e) => e.attempts > 0 || (e.level !== 'Not Introduced' && e.level !== 'Mastered') || e.level === 'Mastered')
    .sort((a, b) => b.confidence - a.confidence);
}

export interface MasterySummary {
  knows: SkillEvidence[];
  struggles: SkillEvidence[];
  teachNext: SkillEvidence[];
  readyForReview: SkillEvidence[];
  retentionChecks: SkillEvidence[];
}

export function summarizeMastery(evidence: SkillEvidence[]): MasterySummary {
  const active = evidence.filter((e) => e.label !== 'Mastered');
  return {
    knows: evidence.filter((e) => e.label === 'Mastered' || e.label === 'Ready for parent review').slice(0, 5),
    struggles: active
      .filter((e) => e.attempts > 0 && (e.latestScore ?? 100) < 70)
      .sort((a, b) => (a.latestScore ?? 0) - (b.latestScore ?? 0))
      .slice(0, 5),
    teachNext: active
      .filter((e) => e.label === 'Nearly there' || e.label === 'Learning')
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 5),
    readyForReview: evidence.filter((e) => e.label === 'Ready for parent review'),
    retentionChecks: evidence.filter((e) => e.retentionCheck),
  };
}

/** Prerequisite gaps: in-progress/next skills blocked by an unmastered prereq. */
export interface PrereqGap {
  skill: Skill;
  blockedBy: Skill;
  blockedByLabel: ConfidenceLabel;
}

export function prerequisiteGaps(
  skills: Skill[],
  studentSkills: StudentSkill[],
  evidence: SkillEvidence[],
): PrereqGap[] {
  const byId = new Map(skills.map((s) => [s.id, s]));
  const levelBySkill = new Map(studentSkills.map((ss) => [ss.skill_id, ss.level]));
  const evidenceBySkill = new Map(evidence.map((e) => [e.skill.id, e]));
  const gaps: PrereqGap[] = [];
  for (const ss of studentSkills) {
    if (ss.level === 'Mastered' || ss.level === 'Not Introduced') continue;
    const skill = byId.get(ss.skill_id);
    if (!skill?.prerequisite_skill_id) continue;
    const prereq = byId.get(skill.prerequisite_skill_id);
    if (!prereq) continue;
    if ((levelBySkill.get(prereq.id) ?? 'Not Introduced') === 'Mastered') continue;
    const prereqEvidence = evidenceBySkill.get(prereq.id);
    if (prereqEvidence && prereqEvidence.confidence >= 78) continue;
    gaps.push({
      skill,
      blockedBy: prereq,
      blockedByLabel: prereqEvidence?.label ?? 'Not started',
    });
  }
  return gaps.slice(0, 5);
}

/* ---------------------------------------------------------------------------
   Learning streaks: consecutive school days (Mon–Fri) with attended
   attendance or practice. Weekends don't break a streak; today gets grace
   (streak counts through yesterday until today's work lands).
--------------------------------------------------------------------------- */

export interface LearningStreak {
  current: number;
  longest: number;
  activeToday: boolean;
  lastActiveDate: string | null;
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function learningStreak(
  attendance: AttendanceRecord[],
  sessions: PracticeSession[],
  now: Date = new Date(),
): LearningStreak {
  const active = new Set<string>();
  for (const r of attendance) {
    if (ATTENDED_STATUSES.includes(r.status)) active.add(r.date.slice(0, 10));
  }
  for (const s of sessions) active.add(dateKey(new Date(s.created_at)));
  if (active.size === 0) return { current: 0, longest: 0, activeToday: false, lastActiveDate: null };

  const isSchoolDay = (d: Date) => d.getDay() >= 1 && d.getDay() <= 5;
  const prevSchoolDay = (d: Date) => {
    const prev = new Date(d);
    do prev.setDate(prev.getDate() - 1);
    while (!isSchoolDay(prev));
    return prev;
  };

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const activeToday = active.has(dateKey(today));
  let cursor = isSchoolDay(today) ? today : prevSchoolDay(today);
  if (!active.has(dateKey(cursor))) cursor = prevSchoolDay(cursor);
  let current = 0;
  while (active.has(dateKey(cursor))) {
    current += 1;
    cursor = prevSchoolDay(cursor);
  }

  // Longest run over sorted active school days.
  const days = [...active]
    .map((k) => new Date(`${k}T12:00:00`))
    .filter(isSchoolDay)
    .sort((a, b) => a.getTime() - b.getTime());
  let longest = days.length ? 1 : 0;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    const expectedPrev = prevSchoolDay(days[i]);
    run = dateKey(expectedPrev) === dateKey(days[i - 1]) ? run + 1 : 1;
    longest = Math.max(longest, run);
  }

  const lastActiveDate = [...active].sort().pop() ?? null;
  return { current, longest: Math.max(longest, current), activeToday, lastActiveDate };
}

/* ---------------------------------------------------------------------------
   Agent insight builders (rule-based, plain English). Parent Assistant,
   Curriculum Planner, Assessment Agent — all read the same evidence.
--------------------------------------------------------------------------- */

export interface AgentInsights {
  parentAssistant: string[];
  weeklyPlan: string[];
  curriculumPlanner: string[];
  assessmentAgent: string[];
}

export function buildAgentInsights(
  firstName: string,
  _evidence: SkillEvidence[],
  summary: MasterySummary,
  gaps: PrereqGap[],
  grades: GradebookEntry[],
  streak: LearningStreak,
): AgentInsights {
  const parentAssistant: string[] = [];
  if (summary.knows.length > 0) {
    parentAssistant.push(
      `${firstName} is showing solid evidence in ${summary.knows.map((e) => e.skill.name).slice(0, 3).join(', ')}.`,
    );
  }
  if (summary.struggles.length > 0) {
    const s = summary.struggles[0];
    parentAssistant.push(
      `The biggest struggle right now is ${s.skill.name} (${s.skill.subject}) — latest score ${s.latestScore}%. A re-teach lesson before more practice will help most.`,
    );
  }
  if (summary.readyForReview.length > 0) {
    parentAssistant.push(
      `${summary.readyForReview.length} skill${summary.readyForReview.length === 1 ? ' is' : 's are'} ready for your review in the approval queue — nothing advances until you approve.`,
    );
  }
  if (streak.current >= 2) {
    parentAssistant.push(`${firstName} is on a ${streak.current}-school-day learning streak. Keep the rhythm going!`);
  }
  if (parentAssistant.length === 0) {
    parentAssistant.push(
      `Not enough evidence yet to explain ${firstName}'s progress — a few AI Teacher lessons will give the Mastery Engine something to read.`,
    );
  }

  const weeklyPlan: string[] = [];
  for (const e of summary.teachNext.slice(0, 3)) {
    weeklyPlan.push(
      e.label === 'Nearly there'
        ? `Finish ${e.skill.name} (${e.skill.subject}) — confidence ${e.confidence}%, one or two strong sessions may make it ready for your review.`
        : `Teach ${e.skill.name} (${e.skill.subject}) — lesson first, then practice only what was taught.`,
    );
  }
  for (const e of summary.retentionChecks.slice(0, 2)) {
    weeklyPlan.push(`Retention check: quick review of ${e.skill.name} — last practiced ${e.daysSinceLast} days ago.`);
  }
  if (weeklyPlan.length === 0) {
    weeklyPlan.push(`Start this week with one AI Teacher lesson per core subject, then check back here.`);
  }

  const curriculumPlanner =
    gaps.length > 0
      ? gaps.map(
          (g) =>
            `${g.skill.name} is blocked by its prerequisite ${g.blockedBy.name} (${g.blockedByLabel.toLowerCase()}) — shore that up first.`,
        )
      : ['No prerequisite gaps blocking current skills — the learning path is clear.'];

  const friday = grades.filter((g) => /friday test/i.test(`${g.assignment_name} ${g.notes ?? ''}`));
  const recent = [...grades]
    .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at))
    .slice(0, 10);
  const assessmentAgent: string[] = [];
  if (friday.length > 0) {
    const latest = [...friday].sort((a, b) => b.date.localeCompare(a.date))[0];
    assessmentAgent.push(
      `Latest Friday Test: ${latest.subject} ${Math.round(percentage(Number(latest.score), Number(latest.points_possible)))}% (${latest.date.slice(0, 10)}). Friday Tests only cover that week's learning.`,
    );
  }
  if (recent.length > 0) {
    const avg = Math.round(
      recent.reduce((s, g) => s + percentage(Number(g.score), Number(g.points_possible)), 0) / recent.length,
    );
    assessmentAgent.push(`Last ${recent.length} graded entries average ${avg}%.`);
  }
  if (summary.struggles.length > 0) {
    assessmentAgent.push(
      `Recommended practice: ${summary.struggles.map((e) => e.skill.name).slice(0, 3).join(', ')} — review lesson first, then workbook practice.`,
    );
  }
  if (assessmentAgent.length === 0) {
    assessmentAgent.push('No assessments yet — the first Friday Test will start this analysis.');
  }

  return { parentAssistant, weeklyPlan, curriculumPlanner, assessmentAgent };
}
