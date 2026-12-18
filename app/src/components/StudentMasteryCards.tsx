import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  buildSkillEvidence,
  type SkillEvidence,
} from '../lib/mastery';
import { IN_PROGRESS_LEVELS, normalizeGrade } from '../lib/teacher';
import {
  SUBJECTS,
  SUBJECT_META,
  subjectsForGrade,
  type GradebookEntry,
  type PracticeSession,
  type Skill,
  type StudentSkill,
  type Subject,
} from '../lib/types';

/* ---------------------------------------------------------------------------
   Student dashboard centerpiece (Shanna, Dec 16): the three questions a
   student should be able to answer at a glance, without reading grades —
     ✅ What I Know            (parent-approved Mastered ONLY)
     💪 What I'm Practicing    (in-progress evidence; "Ready for parent
                                review" lives HERE with an ask-your-parent
                                note — never in What I Know)
     🎯 What I'm Learning Next (not started, prerequisite mastered/none)
   Driven by the Mastery Engine (src/lib/mastery.ts) — scoring is reused,
   never duplicated. No percentages or grade averages anywhere here; stars
   and a friendly bar show progress feel instead.
--------------------------------------------------------------------------- */

const SUBJECT_EMOJI: Record<Subject, string> = Object.fromEntries(
  SUBJECTS.map((s) => [s, SUBJECT_META[s].emoji]),
) as Record<Subject, string>;

const CORE_SUBJECTS: Subject[] = ['Math', 'Reading / Language Arts', 'Science', 'Social Studies'];
const SHOW_FIRST = 4;

interface Props {
  studentFirstName: string;
  gradeLevel: string | null | undefined;
  skills: Skill[];
  studentSkills: StudentSkill[];
  sessions: PracticeSession[];
  grades: GradebookEntry[];
}

function SubjectChip({ subject }: { subject: Subject }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-bold text-navy-700 ring-1 ring-navy-100">
      <span aria-hidden="true">{SUBJECT_EMOJI[subject]}</span> {subject}
    </span>
  );
}

/** Confidence → 1–5 stars. A feel, not a grade. */
function Stars({ confidence }: { confidence: number }) {
  const filled = Math.max(1, Math.min(5, Math.round(confidence / 20)));
  return (
    <span
      className="text-lg leading-none tracking-tight"
      role="img"
      aria-label={`${filled} of 5 stars — keep going!`}
    >
      <span className="text-gold-500">{'★'.repeat(filled)}</span>
      <span className="text-navy-200">{'★'.repeat(5 - filled)}</span>
    </span>
  );
}

function ProgressBar({ confidence }: { confidence: number }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-navy-100" aria-hidden="true">
      <div
        className="h-full rounded-full bg-gradient-to-r from-gold-400 to-gold-600 transition-all"
        style={{ width: `${Math.max(8, Math.min(100, confidence))}%` }}
      />
    </div>
  );
}

function SeeMore({
  total,
  expanded,
  onToggle,
}: {
  total: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  if (total <= SHOW_FIRST) return null;
  return (
    <button
      type="button"
      onClick={onToggle}
      className="mt-3 w-full rounded-2xl bg-white/70 py-2.5 text-sm font-bold text-navy-700 ring-1 ring-navy-100 transition hover:bg-white"
    >
      {expanded ? 'Show less ▲' : `See ${total - SHOW_FIRST} more ▼`}
    </button>
  );
}

export default function StudentMasteryCards({
  studentFirstName,
  gradeLevel,
  skills,
  studentSkills,
  sessions,
  grades,
}: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setExpanded((e) => ({ ...e, [key]: !e[key] }));

  const { know, practicing, next } = useMemo(() => {
    const evidence = buildSkillEvidence(skills, studentSkills, sessions, grades);

    // ✅ Parent-approved Mastered only — the engine never promotes a skill
    // into this card on its own.
    const know = evidence.filter((e) => e.label === 'Mastered');

    // 💪 Anything started but not yet parent-approved Mastered, including
    // "Ready for parent review" (flagged below, still practicing).
    const labelRank: Record<string, number> = {
      'Ready for parent review': 0,
      'Nearly there': 1,
      Learning: 2,
    };
    const practicing = evidence
      .filter(
        (e) =>
          e.label === 'Ready for parent review' ||
          e.label === 'Nearly there' ||
          e.label === 'Learning' ||
          IN_PROGRESS_LEVELS.includes(e.level),
      )
      .filter((e) => e.label !== 'Mastered')
      .sort(
        (a, b) =>
          (labelRank[a.label] ?? 3) - (labelRank[b.label] ?? 3) ||
          b.confidence - a.confidence,
      );

    // 🎯 Not started yet, prerequisite mastered (or none), at the student's
    // grade band and subjects — the chain says they're ready. One per
    // subject first (core subjects lead) so the card shows variety.
    const levelBySkill = new Map(studentSkills.map((ss) => [ss.skill_id, ss.level]));
    const gradeBand = normalizeGrade(gradeLevel);
    const gradeNum = gradeBand === 'Kindergarten' ? 0 : Number(gradeBand.replace('Grade ', ''));
    const allowedSubjects = subjectsForGrade(gradeNum);
    const ready = skills
      .filter((s) => (levelBySkill.get(s.id) ?? 'Not Introduced') === 'Not Introduced')
      .filter((s) => s.grade_band === gradeBand) // ungraded starter rows are not Kindergarten
      .filter((s) => allowedSubjects.includes(s.subject))
      .filter(
        (s) =>
          !s.prerequisite_skill_id ||
          levelBySkill.get(s.prerequisite_skill_id) === 'Mastered',
      )
      .sort((a, b) => {
        const coreA = CORE_SUBJECTS.includes(a.subject) ? 0 : 1;
        const coreB = CORE_SUBJECTS.includes(b.subject) ? 0 : 1;
        return coreA - coreB || a.sort_order - b.sort_order;
      });
    const next: Skill[] = [];
    const seenSubjects = new Set<Subject>();
    for (const s of ready) {
      if (!seenSubjects.has(s.subject)) {
        next.push(s);
        seenSubjects.add(s.subject);
      }
    }
    for (const s of ready) {
      if (next.length >= 8) break;
      if (!next.includes(s)) next.push(s);
    }

    return { know, practicing, next };
  }, [skills, studentSkills, sessions, grades, gradeLevel]);

  const visible = <T,>(list: T[], key: string) =>
    expanded[key] ? list : list.slice(0, SHOW_FIRST);

  const practicingNote = (e: SkillEvidence): string => {
    if (e.label === 'Ready for parent review') return '⭐ Almost there — ask your parent!';
    if (e.label === 'Nearly there') return 'So close — one or two more strong tries!';
    if (e.attempts === 0) return 'Just started — your teacher will teach it first.';
    if (e.trend !== null && e.trend > 0) return 'Getting stronger every try! 💪';
    return 'Keep practicing — you are learning it!';
  };

  return (
    <section aria-label="What I know, what I'm practicing, what I'm learning next" className="animate-fade-up mt-8">
      <div className="grid gap-5 lg:grid-cols-3">
        {/* ✅ What I Know ------------------------------------------------ */}
        <article className="rounded-4xl bg-emerald-50 p-6 ring-2 ring-emerald-200">
          <h2 className="font-display text-2xl font-bold text-emerald-900">
            ✅ What I Know
          </h2>
          <p className="mt-1 text-sm font-semibold text-emerald-700">
            {know.length > 0
              ? `${know.length} skill${know.length === 1 ? '' : 's'} mastered — great job, ${studentFirstName}! 🎉`
              : 'Skills you master will shine here.'}
          </p>
          <div className="mt-4 space-y-3">
            {know.length === 0 ? (
              <div className="rounded-3xl bg-white/80 p-5 text-center ring-1 ring-emerald-100">
                <p className="text-4xl" aria-hidden="true">🌟</p>
                <p className="mt-2 font-display text-lg font-semibold leading-snug text-navy-900">
                  Your first mastered skill will shine here!
                </p>
                <p className="mt-1 text-sm text-navy-500">
                  Keep practicing below — when your parent says you've got it, it moves here.
                </p>
              </div>
            ) : (
              visible(know, 'know').map((e) => (
                <Link
                  key={e.skill.id}
                  to={`/teacher?skill=${encodeURIComponent(e.skill.id)}`}
                  className="block rounded-3xl bg-white p-4 shadow-sm ring-1 ring-emerald-100 transition hover:shadow-md"
                >
                  <p className="font-display text-lg font-semibold leading-snug text-navy-900">
                    🏆 {e.skill.name}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <SubjectChip subject={e.skill.subject} />
                    <span className="text-sm font-bold text-emerald-700">Mastered ✓</span>
                  </div>
                </Link>
              ))
            )}
          </div>
          <SeeMore total={know.length} expanded={!!expanded.know} onToggle={() => toggle('know')} />
        </article>

        {/* 💪 What I'm Practicing ---------------------------------------- */}
        <article className="rounded-4xl bg-amber-50 p-6 ring-2 ring-amber-200">
          <h2 className="font-display text-2xl font-bold text-amber-900">
            💪 What I'm Practicing
          </h2>
          <p className="mt-1 text-sm font-semibold text-amber-700">
            Tap one — your teacher teaches first, then you practice.
          </p>
          <div className="mt-4 space-y-3">
            {practicing.length === 0 ? (
              <div className="rounded-3xl bg-white/80 p-5 text-center ring-1 ring-amber-100">
                <p className="text-4xl" aria-hidden="true">🚀</p>
                <p className="mt-2 font-display text-lg font-semibold leading-snug text-navy-900">
                  Nothing here yet — pick a lesson below to start!
                </p>
                <p className="mt-1 text-sm text-navy-500">
                  Once you start learning a skill, it will show up here.
                </p>
              </div>
            ) : (
              visible(practicing, 'practicing').map((e) => (
                <Link
                  key={e.skill.id}
                  to={`/teacher?skill=${encodeURIComponent(e.skill.id)}`}
                  className="block rounded-3xl bg-white p-4 shadow-sm ring-1 ring-amber-100 transition hover:shadow-md"
                >
                  <p className="font-display text-lg font-semibold leading-snug text-navy-900">
                    {e.skill.name}
                  </p>
                  <div className="mt-2">
                    <SubjectChip subject={e.skill.subject} />
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Stars confidence={e.confidence} />
                    <div className="min-w-0 flex-1">
                      <ProgressBar confidence={e.confidence} />
                    </div>
                  </div>
                  <p
                    className={`mt-2 text-sm font-bold ${
                      e.label === 'Ready for parent review' ? 'text-gold-700' : 'text-navy-500'
                    }`}
                  >
                    {practicingNote(e)}
                  </p>
                </Link>
              ))
            )}
          </div>
          <SeeMore
            total={practicing.length}
            expanded={!!expanded.practicing}
            onToggle={() => toggle('practicing')}
          />
        </article>

        {/* 🎯 What I'm Learning Next -------------------------------------- */}
        <article className="rounded-4xl bg-sky-50 p-6 ring-2 ring-sky-200">
          <h2 className="font-display text-2xl font-bold text-sky-900">
            🎯 What I'm Learning Next
          </h2>
          <p className="mt-1 text-sm font-semibold text-sky-700">
            New adventures coming up — tap to peek at the lesson.
          </p>
          <div className="mt-4 space-y-3">
            {next.length === 0 ? (
              <div className="rounded-3xl bg-white/80 p-5 text-center ring-1 ring-sky-100">
                <p className="text-4xl" aria-hidden="true">🗺️</p>
                <p className="mt-2 font-display text-lg font-semibold leading-snug text-navy-900">
                  Finish what you're practicing and new skills will unlock here!
                </p>
              </div>
            ) : (
              visible(next, 'next').map((skill) => (
                <Link
                  key={skill.id}
                  to={`/teacher?skill=${encodeURIComponent(skill.id)}`}
                  className="block rounded-3xl bg-white p-4 shadow-sm ring-1 ring-sky-100 transition hover:shadow-md"
                >
                  <p className="font-display text-lg font-semibold leading-snug text-navy-900">
                    {skill.name}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <SubjectChip subject={skill.subject} />
                    <span className="text-sm font-bold text-sky-700">Start lesson →</span>
                  </div>
                </Link>
              ))
            )}
          </div>
          <SeeMore total={next.length} expanded={!!expanded.next} onToggle={() => toggle('next')} />
        </article>
      </div>
    </section>
  );
}
