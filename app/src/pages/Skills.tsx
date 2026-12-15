import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import { RecommendationsQueue } from '../components/RecommendationsQueue';
import { CoinToast, EmptyState, IconBook, IconCheck, IconSkills, IconStudents, LoadingState, PageHeader } from '../components/ui';
import { COIN_AWARDS, awardCoins } from '../lib/rewards';
import {
  MASTERY_LEVELS,
  SUBJECTS,
  SUBJECT_META,
  subjectsForGrade,
  type MasteryLevel,
  type Skill,
  type StudentSkill,
  type Subject,
} from '../lib/types';

const PAGE_SIZE = 60;

const GRADE_BANDS = [
  'Kindergarten',
  ...Array.from({ length: 12 }, (_, i) => `Grade ${i + 1}`),
] as const;
type GradeBand = (typeof GRADE_BANDS)[number];

/** Student grade_level is free text ("Grade 3", "3rd", "K"…); map it to a catalog band. */
function normalizeGrade(gradeLevel: string | null | undefined): GradeBand {
  if (!gradeLevel) return 'Kindergarten';
  const text = gradeLevel.trim().toLowerCase();
  if (text.startsWith('k')) return 'Kindergarten';
  const match = text.match(/\d{1,2}/);
  if (match) {
    const n = Number(match[0]);
    if (n >= 1 && n <= 12) return `Grade ${n}` as GradeBand;
  }
  return 'Kindergarten';
}

const IN_PROGRESS_LEVELS: MasteryLevel[] = ['Learning', 'Practicing', 'Near Mastery'];

const levelStyles: Record<MasteryLevel, { pill: string; segment: string }> = {
  'Not Introduced': {
    pill: 'bg-navy-50 text-navy-500 ring-navy-200',
    segment: 'bg-navy-200',
  },
  Learning: {
    pill: 'bg-sky-50 text-sky-700 ring-sky-200',
    segment: 'bg-gradient-to-r from-sky-300 to-sky-500',
  },
  Practicing: {
    pill: 'bg-amber-50 text-amber-700 ring-amber-200',
    segment: 'bg-gradient-to-r from-amber-300 to-amber-500',
  },
  'Near Mastery': {
    pill: 'bg-gold-50 text-gold-700 ring-gold-300',
    segment: 'bg-gradient-to-r from-gold-300 to-gold-500',
  },
  Mastered: {
    pill: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    segment: 'bg-gradient-to-r from-emerald-400 to-emerald-600',
  },
};

const SUBJECT_HEADERS = SUBJECT_META;

function MasteryControl({
  skill,
  level,
  saving,
  onSelect,
}: {
  skill: Skill;
  level: MasteryLevel;
  saving: boolean;
  onSelect: (level: MasteryLevel) => void;
}) {
  const currentIndex = MASTERY_LEVELS.indexOf(level);
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div
        role="group"
        aria-label={`Mastery level for ${skill.name}`}
        className="flex items-center gap-1 rounded-full border border-navy-100 bg-cream-100 p-1"
      >
        {MASTERY_LEVELS.map((l, i) => {
          const filled = i <= currentIndex;
          const isCurrent = i === currentIndex;
          return (
            <button
              key={l}
              type="button"
              title={l}
              aria-label={`Set ${skill.name} to ${l}`}
              aria-pressed={isCurrent}
              disabled={saving}
              onClick={() => onSelect(l)}
              className={`h-6 rounded-full transition-all duration-300 disabled:opacity-50 ${
                isCurrent ? 'w-9 shadow-soft ring-2 ring-white' : 'w-6 hover:w-8'
              } ${filled ? levelStyles[level].segment : 'bg-navy-100 hover:bg-navy-200'}`}
            />
          );
        })}
      </div>
      <span className={`pill ${levelStyles[level].pill}`}>
        {level === 'Mastered' && <IconCheck className="h-3 w-3" />}
        {saving ? 'Saving…' : level}
      </span>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   P3 — Skill tree: one subject at a time, skills laid out as a path by
   following the prerequisite → next chain, grouped into grade-band and
   domain sections. ✓ Mastered · ◐ in progress · ○ not yet / locked.
   The first non-mastered skill whose prerequisite is mastered is "Up next".
   Tapping a node opens its detail + the same parent mastery control.
--------------------------------------------------------------------------- */
function SkillTree({
  subject,
  subjectSkills,
  skillById,
  levelFor,
  studentGradeBand,
  savingId,
  onSelectLevel,
}: {
  subject: Subject;
  subjectSkills: Skill[];
  skillById: Map<string, Skill>;
  levelFor: (skillId: string) => StudentSkill | undefined;
  studentGradeBand: GradeBand;
  savingId: string | null;
  onSelectLevel: (skill: Skill, level: MasteryLevel) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { sections, upNextId } = useMemo(() => {
    const inSubject = new Map(subjectSkills.map((s) => [s.id, s]));
    const bySortOrder = [...subjectSkills].sort((a, b) => a.sort_order - b.sort_order);

    // Walk the chain: start at skills whose prerequisite is outside this
    // subject (or none), follow next_skill_id, then sweep up anything left
    // (branches/cycles) in sort order. Position in this walk = path order.
    const chainIndex = new Map<string, number>();
    const walk = (start: Skill) => {
      let current: Skill | undefined = start;
      while (current && !chainIndex.has(current.id)) {
        chainIndex.set(current.id, chainIndex.size);
        current = current.next_skill_id ? inSubject.get(current.next_skill_id) : undefined;
      }
    };
    bySortOrder
      .filter((s) => !s.prerequisite_skill_id || !inSubject.has(s.prerequisite_skill_id))
      .forEach(walk);
    bySortOrder.forEach(walk);

    const levelOf = (skill: Skill): MasteryLevel =>
      levelFor(skill.id)?.level ?? 'Not Introduced';
    const prereqMastered = (skill: Skill): boolean => {
      if (!skill.prerequisite_skill_id) return true;
      const prereq = skillById.get(skill.prerequisite_skill_id);
      return !prereq || levelOf(prereq) === 'Mastered';
    };
    const upNext = [...subjectSkills]
      .sort((a, b) => (chainIndex.get(a.id) ?? 0) - (chainIndex.get(b.id) ?? 0))
      .find((s) => levelOf(s) !== 'Mastered' && prereqMastered(s));

    // Group into grade-band → domain sections, keeping path order inside.
    const gradeGroups = new Map<string, Map<string, Skill[]>>();
    [...subjectSkills]
      .sort((a, b) => (chainIndex.get(a.id) ?? 0) - (chainIndex.get(b.id) ?? 0))
      .forEach((skill) => {
        const grade = skill.grade_band ?? 'Kindergarten';
        const domain = skill.domain ?? 'General';
        if (!gradeGroups.has(grade)) gradeGroups.set(grade, new Map());
        const domains = gradeGroups.get(grade)!;
        if (!domains.has(domain)) domains.set(domain, []);
        domains.get(domain)!.push(skill);
      });
    const orderedSections = [...gradeGroups.entries()]
      .sort(
        ([a], [b]) =>
          GRADE_BANDS.indexOf(a as GradeBand) - GRADE_BANDS.indexOf(b as GradeBand),
      )
      .map(([grade, domains]) => ({
        grade,
        domains: [...domains.entries()].map(([domain, skills]) => ({ domain, skills })),
      }));

    return { sections: orderedSections, upNextId: upNext?.id ?? null };
  }, [subjectSkills, skillById, levelFor]);

  if (subjectSkills.length === 0) {
    return (
      <div className="card animate-fade-up mt-4">
        <EmptyState icon={<IconSkills className="h-8 w-8" />} title={`No ${subject} skills yet`}>
          This subject has no skills in the catalog yet. Pick another subject above.
        </EmptyState>
      </div>
    );
  }

  const header = SUBJECT_HEADERS[subject];

  return (
    <section className="card animate-fade-up mt-4 overflow-hidden" aria-label={`${subject} skill tree`}>
      <div className={`bg-gradient-to-r px-6 py-5 sm:px-8 ${header.band}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={`h-3 w-3 rounded-full shadow-soft ${header.dot}`} />
            <div>
              <h2 className="section-title">
                {header.emoji} {subject} path
              </h2>
              <p className="mt-0.5 text-sm text-navy-600">{header.blurb}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">✓ Mastered</span>
            <span className="pill bg-gold-50 text-gold-700 ring-gold-300">◐ In progress</span>
            <span className="pill bg-navy-50 text-navy-500 ring-navy-200">○ Not yet · 🔒 locked</span>
          </div>
        </div>
        <p className="mt-3 text-[13px] font-medium text-navy-600">
          Follow the path top to bottom. Tap any skill to see its teaching goal and set
          its level — you decide, and nothing advances automatically.
        </p>
      </div>

      {sections.map(({ grade, domains }) => (
        <div key={grade}>
          <h3
            className={`flex flex-wrap items-center gap-2 border-t border-navy-50 px-6 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] sm:px-8 ${
              grade === studentGradeBand
                ? 'bg-gold-50 text-gold-800'
                : 'bg-cream-50 text-navy-500'
            }`}
          >
            {grade}
            {grade === studentGradeBand && (
              <span className="rounded-full bg-gold-500 px-2 py-0.5 text-[10px] font-extrabold normal-case tracking-normal text-navy-950">
                Current grade
              </span>
            )}
          </h3>
          {domains.map(({ domain, skills: domainSkills }) => (
            <div key={domain} className="px-4 pb-2 pt-4 sm:px-6">
              <h4 className="flex items-center gap-2 px-2 text-[13px] font-extrabold uppercase tracking-wide text-gold-700">
                <span className="h-px w-6 bg-gold-300" aria-hidden="true" />
                {domain}
                <span className="font-semibold normal-case tracking-normal text-navy-400">
                  ({domainSkills.length})
                </span>
              </h4>
              <ol className="relative ml-5 mt-3 border-l-2 border-dashed border-navy-100">
                {domainSkills.map((skill) => {
                  const current = levelFor(skill.id);
                  const level = current?.level ?? 'Not Introduced';
                  const mastered = level === 'Mastered';
                  const inProgress = IN_PROGRESS_LEVELS.includes(level);
                  const prereq = skill.prerequisite_skill_id
                    ? skillById.get(skill.prerequisite_skill_id)
                    : undefined;
                  const locked =
                    !mastered &&
                    !inProgress &&
                    !!prereq &&
                    (levelFor(prereq.id)?.level ?? 'Not Introduced') !== 'Mastered';
                  const isUpNext = skill.id === upNextId;
                  const expanded = expandedId === skill.id;
                  const next = skill.next_skill_id
                    ? skillById.get(skill.next_skill_id)
                    : undefined;
                  return (
                    <li key={skill.id} className="relative pb-3 pl-8 last:pb-1">
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[17px] top-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-extrabold ring-4 ring-white ${
                          mastered
                            ? 'bg-emerald-500 text-white shadow-soft'
                            : inProgress
                              ? 'bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold'
                              : isUpNext
                                ? 'bg-white text-gold-700 ring-gold-300'
                                : 'bg-navy-50 text-navy-400 ring-navy-100'
                        }`}
                      >
                        {mastered ? '✓' : inProgress ? '◐' : locked ? '🔒' : '○'}
                      </span>
                      <div
                        className={`rounded-2xl border px-4 py-3 transition-colors ${
                          isUpNext
                            ? 'border-gold-400 bg-gold-50 shadow-gold ring-1 ring-gold-300'
                            : mastered
                              ? 'border-emerald-100 bg-emerald-50/50'
                              : 'border-navy-50 bg-white hover:bg-cream-50'
                        } ${locked ? 'opacity-70' : ''}`}
                      >
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => setExpandedId(expanded ? null : skill.id)}
                          className="flex w-full flex-wrap items-center gap-2 text-left"
                        >
                          <span
                            className={`font-semibold ${
                              mastered ? 'text-emerald-900' : 'text-navy-900'
                            }`}
                          >
                            {skill.name}
                          </span>
                          {skill.skill_code && (
                            <span className="rounded-md bg-navy-900 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-gold-300">
                              {skill.skill_code}
                            </span>
                          )}
                          {isUpNext && (
                            <span className="pill bg-gold-500 text-navy-950 ring-gold-600">
                              ★ Up next
                            </span>
                          )}
                          {inProgress && (
                            <span className={`pill ${levelStyles[level].pill}`}>{level}</span>
                          )}
                          {mastered && current?.parent_approved && (
                            <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">
                              <IconCheck className="h-3 w-3" />
                              Parent-approved
                            </span>
                          )}
                          {locked && prereq && (
                            <span className="text-xs font-medium text-navy-400">
                              Locked — master “{prereq.name}” first
                            </span>
                          )}
                          <span
                            aria-hidden="true"
                            className={`ml-auto inline-block text-navy-400 transition-transform ${
                              expanded ? 'rotate-90' : ''
                            }`}
                          >
                            ›
                          </span>
                        </button>

                        {expanded && (
                          <div className="mt-3 border-t border-navy-50 pt-3">
                            {skill.description && (
                              <p className="text-sm leading-relaxed text-navy-600">
                                {skill.description}
                              </p>
                            )}
                            {(skill.teaching_objective || skill.mastery_requirement) && (
                              <div className="mt-2 space-y-1.5 rounded-xl bg-cream-100 px-3.5 py-3 text-[13px] leading-relaxed text-navy-600">
                                {skill.teaching_objective && (
                                  <p>
                                    <span className="font-bold text-navy-800">Teach: </span>
                                    {skill.teaching_objective}
                                  </p>
                                )}
                                {skill.mastery_requirement && (
                                  <p>
                                    <span className="font-bold text-navy-800">
                                      Mastered when:{' '}
                                    </span>
                                    {skill.mastery_requirement}
                                  </p>
                                )}
                              </div>
                            )}
                            <div className="mt-2 text-xs font-medium tracking-wide text-navy-400">
                              {prereq ? `After: ${prereq.name}` : 'Starting skill'}
                              {next ? `  ·  Next: ${next.name}` : ''}
                            </div>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                              <p className="text-[13px] font-medium text-navy-600">
                                Set the level yourself — marking Mastered asks for your
                                approval first.
                              </p>
                              <MasteryControl
                                skill={skill}
                                level={level}
                                saving={savingId === skill.id}
                                onSelect={(l) => onSelectLevel(skill, l)}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}

interface DomainGroup {
  domain: string;
  skills: Skill[];
}
interface GradeGroup {
  grade: string;
  domains: DomainGroup[];
}
interface SubjectGroup {
  subject: Subject;
  grades: GradeGroup[];
  shown: number;
}

export default function Skills() {
  const { user, configured } = useAuth();
  const { students, loading: studentsLoading, selectedStudent, selectStudent } = useStudents();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [studentSkills, setStudentSkills] = useState<StudentSkill[]>([]);
  const [subjectFilter, setSubjectFilter] = useState<Subject | 'All'>('All');
  const [gradeFilter, setGradeFilter] = useState<GradeBand | 'All'>('Kindergarten');
  const [search, setSearch] = useState('');
  const [inProgressOnly, setInProgressOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [coinToast, setCoinToast] = useState<{ amount: number; message: string } | null>(null);
  const [view, setView] = useState<'tree' | 'list'>('tree');
  const [treeSubject, setTreeSubject] = useState<Subject>('Math');

  // Start on the selected student's grade band; follow global switches.
  const prevStudentRef = useRef('');
  useEffect(() => {
    if (selectedStudent && prevStudentRef.current !== selectedStudent) {
      prevStudentRef.current = selectedStudent;
      const student = students.find((s) => s.id === selectedStudent);
      if (student) setGradeFilter(normalizeGrade(student.grade_level));
    }
  }, [students, selectedStudent]);

  // The 472-skill catalog is fetched once.
  useEffect(() => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error: err } = await supabase
        .from('skills')
        .select('*')
        .order('sort_order');
      if (cancelled) return;
      if (err) setError(err.message);
      setSkills((data as Skill[]) ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Mastery rows only for the selected student.
  const reloadStudentSkills = useCallback(async () => {
    if (!supabase || !user || !selectedStudent) {
      setStudentSkills([]);
      return;
    }
    const { data, error: err } = await supabase
      .from('student_skills')
      .select('*')
      .eq('student_id', selectedStudent);
    if (err) setError(err.message);
    setStudentSkills((data as StudentSkill[]) ?? []);
  }, [user, selectedStudent]);

  useEffect(() => {
    reloadStudentSkills();
  }, [reloadStudentSkills]);

  // Any filter change starts the list back at the first page.
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [subjectFilter, gradeFilter, search, inProgressOnly, selectedStudent]);

  const skillById = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);
  const levelBySkillId = useMemo(
    () => new Map(studentSkills.map((ss) => [ss.skill_id, ss])),
    [studentSkills],
  );
  const levelFor = useCallback(
    (skillId: string): StudentSkill | undefined => levelBySkillId.get(skillId),
    [levelBySkillId],
  );

  const counts = useMemo(() => {
    const c: Record<MasteryLevel, number> = {
      'Not Introduced': 0,
      Learning: 0,
      Practicing: 0,
      'Near Mastery': 0,
      Mastered: 0,
    };
    skills.forEach((skill) => {
      const level = levelFor(skill.id)?.level ?? 'Not Introduced';
      c[level] += 1;
    });
    return c;
  }, [skills, levelFor]);

  const inProgressCount = IN_PROGRESS_LEVELS.reduce((sum, l) => sum + counts[l], 0);

  const filteredSkills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skills
      .filter((s) => subjectFilter === 'All' || s.subject === subjectFilter)
      .filter((s) => gradeFilter === 'All' || s.grade_band === gradeFilter)
      .filter(
        (s) =>
          !inProgressOnly ||
          IN_PROGRESS_LEVELS.includes(levelFor(s.id)?.level ?? 'Not Introduced'),
      )
      .filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          (s.skill_code ?? '').toLowerCase().includes(q) ||
          (s.domain ?? '').toLowerCase().includes(q),
      )
      .sort((a, b) => {
        const subjectDiff = SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject);
        if (subjectDiff !== 0) return subjectDiff;
        const gradeDiff =
          GRADE_BANDS.indexOf((a.grade_band ?? 'Kindergarten') as GradeBand) -
          GRADE_BANDS.indexOf((b.grade_band ?? 'Kindergarten') as GradeBand);
        if (gradeDiff !== 0) return gradeDiff;
        return a.sort_order - b.sort_order;
      });
  }, [skills, subjectFilter, gradeFilter, search, inProgressOnly, levelFor]);

  const shownSkills = filteredSkills.slice(0, visibleCount);

  const groups = useMemo<SubjectGroup[]>(() => {
    const result: SubjectGroup[] = [];
    for (const skill of shownSkills) {
      let subjectGroup = result.find((g) => g.subject === skill.subject);
      if (!subjectGroup) {
        subjectGroup = { subject: skill.subject, grades: [], shown: 0 };
        result.push(subjectGroup);
      }
      subjectGroup.shown += 1;
      const grade = skill.grade_band ?? 'Kindergarten';
      let gradeGroup = subjectGroup.grades.find((g) => g.grade === grade);
      if (!gradeGroup) {
        gradeGroup = { grade, domains: [] };
        subjectGroup.grades.push(gradeGroup);
      }
      const domain = skill.domain ?? 'General';
      let domainGroup = gradeGroup.domains.find((d) => d.domain === domain);
      if (!domainGroup) {
        domainGroup = { domain, skills: [] };
        gradeGroup.domains.push(domainGroup);
      }
      domainGroup.skills.push(skill);
    }
    return result;
  }, [shownSkills]);

  const selectedStudentObj = students.find((s) => s.id === selectedStudent);
  const studentGradeBand = normalizeGrade(selectedStudentObj?.grade_level);
  const studentGradeNum =
    studentGradeBand === 'Kindergarten'
      ? 0
      : Number(studentGradeBand.replace('Grade ', '')) || 0;
  const gradeSubjects = subjectsForGrade(studentGradeNum);
  const otherSubjects = SUBJECTS.filter((s) => !gradeSubjects.includes(s));

  // Per-subject progress: % mastered within the student's grade band, plus overall.
  const subjectProgress = useMemo(() => {
    const progress = new Map<
      Subject,
      { gradeTotal: number; gradeMastered: number; total: number; mastered: number }
    >();
    SUBJECTS.forEach((subject) =>
      progress.set(subject, { gradeTotal: 0, gradeMastered: 0, total: 0, mastered: 0 }),
    );
    skills.forEach((skill) => {
      const entry = progress.get(skill.subject);
      if (!entry) return;
      const mastered = (levelFor(skill.id)?.level ?? 'Not Introduced') === 'Mastered';
      entry.total += 1;
      if (mastered) entry.mastered += 1;
      if ((skill.grade_band ?? 'Kindergarten') === studentGradeBand) {
        entry.gradeTotal += 1;
        if (mastered) entry.gradeMastered += 1;
      }
    });
    return progress;
  }, [skills, levelFor, studentGradeBand]);

  const treeSkills = useMemo(
    () => skills.filter((s) => s.subject === treeSubject),
    [skills, treeSubject],
  );

  if (!configured) return <SetupNotice />;

  async function setLevel(skill: Skill, newLevel: MasteryLevel) {
    if (!supabase || !user || !selectedStudent) return;
    const existing = levelFor(skill.id);
    const previousLevel = existing?.level ?? null;
    if (previousLevel === newLevel) return;

    // Parent-controlled advancement: marking Mastered always requires the
    // parent's explicit approval. The system never advances a student.
    let parentApproved = existing?.parent_approved ?? false;
    if (newLevel === 'Mastered') {
      const ok = window.confirm(
        `Mark "${skill.name}" as Mastered for this student?\n\n` +
          'Mastery is your decision as the parent. Valorship never advances a student automatically.',
      );
      if (!ok) return;
      parentApproved = true;
    }

    setSavingId(skill.id);
    setError(null);
    const { error: upsertErr } = await supabase.from('student_skills').upsert(
      {
        parent_id: user.id,
        student_id: selectedStudent,
        skill_id: skill.id,
        level: newLevel,
        parent_approved: parentApproved,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,skill_id' },
    );
    if (upsertErr) {
      setError(upsertErr.message);
      setSavingId(null);
      return;
    }
    const { error: histErr } = await supabase.from('skill_history').insert({
      parent_id: user.id,
      student_id: selectedStudent,
      skill_id: skill.id,
      previous_level: previousLevel,
      new_level: newLevel,
      note: newLevel === 'Mastered' ? 'Parent-approved mastery' : 'Parent adjusted level',
    });
    if (histErr) setError(histErr.message);
    setSavingId(null);
    reloadStudentSkills();
    // Parent-approved mastery pays out in Valor Coins for Reward Worlds.
    if (newLevel === 'Mastered' && previousLevel !== 'Mastered') {
      const studentName =
        students.find((s) => s.id === selectedStudent)?.first_name ?? 'Your student';
      const award = await awardCoins(
        user.id,
        selectedStudent,
        COIN_AWARDS.mastery,
        `Mastered: ${skill.name}`,
      );
      if (award.balance !== null) {
        setCoinToast({
          amount: COIN_AWARDS.mastery,
          message: `${studentName} mastered ${skill.name} — ${award.balance} coins saved up.`,
        });
        window.setTimeout(() => setCoinToast(null), 4800);
      }
    }
  }

  function handleStudentChange(studentId: string) {
    selectStudent(studentId);
    const student = students.find((s) => s.id === studentId);
    setGradeFilter(normalizeGrade(student?.grade_level));
  }

  function clearFilters() {
    setSubjectFilter('All');
    setGradeFilter('All');
    setSearch('');
    setInProgressOnly(false);
  }

  const renderSubjectProgressCard = (subject: Subject) => {
  const progress = subjectProgress.get(subject) ?? {
    gradeTotal: 0,
    gradeMastered: 0,
    total: 0,
    mastered: 0,
  };
  const gradePct = progress.gradeTotal
    ? Math.round((progress.gradeMastered / progress.gradeTotal) * 100)
    : null;
  const overallPct = progress.total
    ? Math.round((progress.mastered / progress.total) * 100)
    : 0;
  const selected = subject === treeSubject;
  return (
    <button
      key={subject}
      type="button"
      aria-pressed={selected}
      onClick={() => setTreeSubject(subject)}
      className={`rounded-3xl border bg-white p-4 text-left shadow-soft transition duration-200 hover:-translate-y-0.5 hover:shadow-lift ${
        selected
          ? 'border-gold-400 ring-2 ring-gold-300'
          : 'border-navy-100 hover:border-gold-200'
      }`}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="font-semibold text-navy-900">
          {SUBJECT_META[subject].emoji} {subject}
        </span>
        <span className="text-sm font-extrabold text-emerald-700">
          {gradePct !== null ? `${gradePct}%` : `${overallPct}%`}
        </span>
      </span>
      <span className="mt-2.5 block h-2.5 overflow-hidden rounded-full bg-navy-50 ring-1 ring-inset ring-navy-100">
        <span
          className="block h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-700"
          style={{ width: `${gradePct ?? overallPct}%` }}
        />
      </span>
      <span className="mt-2 block text-xs font-medium leading-relaxed text-navy-500">
        {progress.gradeTotal > 0
          ? `${studentGradeBand}: ${progress.gradeMastered} of ${progress.gradeTotal} mastered`
          : `No ${studentGradeBand} skills in this subject`}
        {' · '}
        Overall: {progress.mastered} of {progress.total} ({overallPct}%)
      </span>
    </button>
  );
  };

  const totalSkills = skills.length;
  const selectedStudentName = students.find((s) => s.id === selectedStudent)?.first_name;

  return (
    <div>
      <PageHeader
        eyebrow="Learning paths"
        title="Skill Mastery"
        subtitle="The full K–12 catalog — 735 skills across 20 subjects. Follow each subject as a skill-tree path, or switch to the list to search and filter. You decide — nothing advances automatically, and mastery always needs your approval."
      />

      {error && <div className="alert-error mt-6">{error}</div>}
      {coinToast && <CoinToast amount={coinToast.amount} message={coinToast.message} />}

      {studentsLoading || loading ? (
        <LoadingState label="Loading skills…" />
      ) : students.length === 0 ? (
        <div className="card animate-fade-up mt-8">
          <EmptyState
            icon={<IconStudents className="h-8 w-8" />}
            title="Add a student first"
            actionTo="/students"
            actionLabel="Go to Students"
          >
            Mastery is tracked per child. Add a student profile, then come back to chart
            their path through every subject.
          </EmptyState>
        </div>
      ) : skills.length === 0 ? (
        <div className="card animate-fade-up mt-8">
          <EmptyState icon={<IconBook className="h-8 w-8" />} title="No skills in the database yet">
            Run <code className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-[13px] text-navy-800">supabase/schema.sql</code> in
            your Supabase SQL editor — it creates the tables and seeds the skill catalog.
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Controls + catalog-wide stats -------------------------------- */}
          <div className="card animate-fade-up mt-8 p-5 sm:p-6" style={{ animationDelay: '80ms' }}>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              <label className="label">
                Student
                <select
                  value={selectedStudent}
                  onChange={(e) => handleStudentChange(e.target.value)}
                  className="input w-auto min-w-[200px] rounded-full font-semibold"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                  ))}
                </select>
              </label>
              <div className="label">
                View
                <div
                  role="group"
                  aria-label="Skills view"
                  className="mt-1.5 flex items-center gap-1 rounded-full border border-navy-100 bg-cream-100 p-1"
                >
                  {(
                    [
                      ['tree', '🌳 Tree'],
                      ['list', '☰ List'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={view === value}
                      onClick={() => setView(value)}
                      className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${
                        view === value
                          ? 'bg-navy-900 text-white shadow-soft'
                          : 'text-navy-600 hover:bg-white hover:text-navy-900'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {view === 'list' && (
                <>
              <label className="label">
                Grade level
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value as GradeBand | 'All')}
                  className="input w-auto min-w-[170px] rounded-full font-semibold"
                >
                  <option value="All">All grades (K–12)</option>
                  {GRADE_BANDS.map((grade) => (
                    <option key={grade} value={grade}>{grade}</option>
                  ))}
                </select>
              </label>
              <label className="label min-w-[220px] flex-1">
                Search skills
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Skill name, code (M-3-01), or domain…"
                  className="input rounded-full"
                />
              </label>
              <button
                type="button"
                aria-pressed={inProgressOnly}
                onClick={() => setInProgressOnly((v) => !v)}
                className={`chip-filter mb-0.5 ${
                  inProgressOnly
                    ? 'bg-gold-500 text-navy-950 shadow-soft'
                    : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
                }`}
              >
                In progress only
                <span className="rounded-full bg-white/70 px-1.5 py-px text-[11px] font-extrabold">
                  {inProgressCount}
                </span>
              </button>
                </>
              )}
            </div>

            {view === 'list' && (
            <div className="mt-5 flex flex-wrap gap-2">
              {(['All', ...(gradeFilter === 'All' ? SUBJECTS : subjectsForGrade(gradeFilter === 'Kindergarten' ? 0 : Number(String(gradeFilter).replace('Grade ', '')) || 0))] as const).map((subject) => {
                const subjectTotal =
                  subject === 'All' ? totalSkills : skills.filter((s) => s.subject === subject).length;
                return (
                  <button
                    key={subject}
                    onClick={() => setSubjectFilter(subject)}
                    className={`chip-filter ${
                      subjectFilter === subject
                        ? 'bg-navy-900 text-white shadow-soft'
                        : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
                    }`}
                  >
                    {subject === 'All' ? 'All subjects' : subject}
                    <span className="rounded-full bg-white/20 px-1.5 py-px text-[11px] font-extrabold">
                      {subjectTotal}
                    </span>
                  </button>
                );
              })}
            </div>
            )}

            {/* Catalog-wide mastery for the selected student */}
            <div className="mt-6 border-t border-navy-50 pt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-navy-800">
                  {selectedStudentName ? `${selectedStudentName}'s` : 'Student'} progress across
                  the whole catalog
                </p>
                <p className="text-sm text-navy-500">
                  <span className="font-extrabold text-emerald-700">{counts.Mastered} mastered</span>
                  {' · '}
                  <span className="font-extrabold text-gold-700">{inProgressCount} in progress</span>
                  {' · '}
                  {totalSkills} skills total
                </p>
              </div>
              <div className="mt-3 flex h-3.5 overflow-hidden rounded-full bg-navy-50 ring-1 ring-inset ring-navy-100">
                {MASTERY_LEVELS.map((level) =>
                  counts[level] > 0 ? (
                    <div
                      key={level}
                      title={`${level}: ${counts[level]}`}
                      className={`${levelStyles[level].segment} transition-all duration-700`}
                      style={{ width: `${totalSkills ? (counts[level] / totalSkills) * 100 : 0}%` }}
                    />
                  ) : null,
                )}
              </div>
              <div className="mt-3.5 flex flex-wrap gap-2">
                {MASTERY_LEVELS.map((level) => (
                  <span key={level} className={`pill ${levelStyles[level].pill}`}>
                    {level}
                    <span className="rounded-full bg-white/70 px-1.5 py-px text-[11px] font-extrabold">
                      {counts[level]}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* P4: parent approval queue, above tree/list ------------------- */}
          {selectedStudentObj && (
            <div className="mt-6">
              <RecommendationsQueue
                student={selectedStudentObj}
                skills={skills}
                onDecided={reloadStudentSkills}
              />
            </div>
          )}

          {view === 'tree' ? (
            <div className="mt-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="section-title">Choose a subject path</h2>
                  <p className="mt-1 text-sm text-navy-600">
                    {selectedStudentName ? `${selectedStudentName}'s` : 'Your student\'s'}{' '}
                    {studentGradeBand} subjects first — every subject is available.
                    Progress shows mastered skills in {studentGradeBand}, plus overall.
                  </p>
                </div>
                <label className="label">
                  All subjects
                  <select
                    value={treeSubject}
                    onChange={(e) => setTreeSubject(e.target.value as Subject)}
                    className="input w-auto min-w-[210px] rounded-full font-semibold"
                  >
                    <optgroup label={`${studentGradeBand} subjects`}>
                      {gradeSubjects.map((subject) => (
                        <option key={subject} value={subject}>
                          {SUBJECT_META[subject].emoji} {subject}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="All other subjects">
                      {otherSubjects.map((subject) => (
                        <option key={subject} value={subject}>
                          {SUBJECT_META[subject].emoji} {subject}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(gradeSubjects.includes(treeSubject)
                  ? gradeSubjects
                  : [treeSubject, ...gradeSubjects]
                ).map(renderSubjectProgressCard)}
              </div>

              {otherSubjects.length > 0 && (
                <details className="group mt-4">
                  <summary className="cursor-pointer list-none text-sm font-bold text-gold-700 transition-colors hover:text-gold-600 [&::-webkit-details-marker]:hidden">
                    More subjects ({otherSubjects.length})
                    <span className="ml-1 inline-block transition-transform group-open:rotate-90" aria-hidden="true">›</span>
                  </summary>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {otherSubjects
                      .filter((subject) => subject !== treeSubject)
                      .map(renderSubjectProgressCard)}
                  </div>
                </details>
              )}

              <SkillTree
                key={`${selectedStudent}-${treeSubject}`}
                subject={treeSubject}
                subjectSkills={treeSkills}
                skillById={skillById}
                levelFor={levelFor}
                studentGradeBand={studentGradeBand}
                savingId={savingId}
                onSelectLevel={setLevel}
              />
            </div>
          ) : (
            <>
          {/* Results summary ---------------------------------------------- */}
          <p className="mt-6 text-sm text-navy-500" role="status">
            Showing{' '}
            <span className="font-bold text-navy-800">{shownSkills.length}</span> of{' '}
            <span className="font-bold text-navy-800">{filteredSkills.length}</span> matching
            skills
            {gradeFilter !== 'All' ? ` · ${gradeFilter}` : ' · all grades'}
            {subjectFilter !== 'All' ? ` · ${subjectFilter}` : ''}
            {search.trim() ? ` · “${search.trim()}”` : ''}
            {inProgressOnly ? ' · in progress only' : ''}
          </p>

          {filteredSkills.length === 0 ? (
            <div className="card animate-fade-up mt-4">
              <EmptyState icon={<IconSkills className="h-8 w-8" />} title="No skills match those filters">
                <span className="block">
                  Try a different grade or subject, or clear the search.
                </span>
                <button type="button" onClick={clearFilters} className="btn btn-navy btn-sm mt-4">
                  Clear all filters
                </button>
              </EmptyState>
            </div>
          ) : (
            <div className="mt-4 space-y-6">
              {groups.map((group, sectionIndex) => {
                const subjectSkills = skills.filter((s) => s.subject === group.subject);
                const mastered = subjectSkills.filter(
                  (s) => (levelFor(s.id)?.level ?? 'Not Introduced') === 'Mastered',
                ).length;
                const header = SUBJECT_HEADERS[group.subject];
                return (
                  <section
                    key={group.subject}
                    className="card animate-fade-up overflow-hidden"
                    style={{ animationDelay: `${140 + sectionIndex * 70}ms` }}
                  >
                    <div className={`bg-gradient-to-r px-6 py-5 sm:px-8 ${header.band}`}>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className={`h-3 w-3 rounded-full shadow-soft ${header.dot}`} />
                          <div>
                            <h2 className="section-title">{group.subject}</h2>
                            <p className="mt-0.5 text-sm text-navy-600">{header.blurb}</p>
                          </div>
                        </div>
                        <span className="pill bg-white/80 text-navy-700 ring-navy-100">
                          <IconSkills className="h-3.5 w-3.5 text-gold-600" />
                          {mastered} of {subjectSkills.length} mastered
                        </span>
                      </div>
                    </div>

                    {group.grades.map((gradeGroup) => (
                      <div key={gradeGroup.grade}>
                        {gradeFilter === 'All' && (
                          <h3 className="border-t border-navy-50 bg-cream-50 px-6 py-2.5 text-xs font-extrabold uppercase tracking-[0.14em] text-navy-500 sm:px-8">
                            {gradeGroup.grade}
                          </h3>
                        )}
                        {gradeGroup.domains.map((domainGroup) => (
                          <div key={domainGroup.domain}>
                            <h4 className="flex items-center gap-2 px-6 pt-5 text-[13px] font-extrabold uppercase tracking-wide text-gold-700 sm:px-8">
                              <span className="h-px w-6 bg-gold-300" aria-hidden="true" />
                              {domainGroup.domain}
                              <span className="font-semibold normal-case tracking-normal text-navy-400">
                                ({domainGroup.skills.length})
                              </span>
                            </h4>
                            <ul className="divide-y divide-navy-50 px-3 py-2 sm:px-5">
                              {domainGroup.skills.map((skill) => {
                                const current = levelFor(skill.id);
                                const level = current?.level ?? 'Not Introduced';
                                const prereq = skill.prerequisite_skill_id
                                  ? skillById.get(skill.prerequisite_skill_id)
                                  : undefined;
                                const next = skill.next_skill_id
                                  ? skillById.get(skill.next_skill_id)
                                  : undefined;
                                return (
                                  <li
                                    key={skill.id}
                                    className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl px-3 py-4 transition-colors hover:bg-cream-50"
                                  >
                                    <div className="min-w-0 max-w-xl flex-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-semibold text-navy-900">{skill.name}</span>
                                        {skill.skill_code && (
                                          <span className="rounded-md bg-navy-900 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-gold-300">
                                            {skill.skill_code}
                                          </span>
                                        )}
                                        {gradeFilter === 'All' && skill.grade_band && (
                                          <span className="pill bg-navy-50 text-navy-600 ring-navy-100">
                                            {skill.grade_band}
                                          </span>
                                        )}
                                        {current?.parent_approved && level === 'Mastered' && (
                                          <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">
                                            <IconCheck className="h-3 w-3" />
                                            Parent-approved
                                          </span>
                                        )}
                                      </div>
                                      {skill.description && (
                                        <div className="mt-0.5 text-sm leading-relaxed text-navy-500">
                                          {skill.description}
                                        </div>
                                      )}
                                      {(skill.teaching_objective || skill.mastery_requirement) && (
                                        <details className="group mt-1.5">
                                          <summary className="cursor-pointer list-none text-xs font-bold text-gold-700 transition-colors hover:text-gold-600 [&::-webkit-details-marker]:hidden">
                                            Teaching goal &amp; mastery check
                                            <span className="ml-1 inline-block transition-transform group-open:rotate-90" aria-hidden="true">›</span>
                                          </summary>
                                          <div className="mt-2 space-y-1.5 rounded-xl bg-cream-100 px-3.5 py-3 text-[13px] leading-relaxed text-navy-600">
                                            {skill.teaching_objective && (
                                              <p>
                                                <span className="font-bold text-navy-800">Teach: </span>
                                                {skill.teaching_objective}
                                              </p>
                                            )}
                                            {skill.mastery_requirement && (
                                              <p>
                                                <span className="font-bold text-navy-800">Mastered when: </span>
                                                {skill.mastery_requirement}
                                              </p>
                                            )}
                                          </div>
                                        </details>
                                      )}
                                      <div className="mt-1 text-xs font-medium tracking-wide text-navy-400">
                                        {prereq ? `After: ${prereq.name}` : 'Starting skill'}
                                        {next ? `  ·  Next: ${next.name}` : ''}
                                      </div>
                                    </div>
                                    <MasteryControl
                                      skill={skill}
                                      level={level}
                                      saving={savingId === skill.id}
                                      onSelect={(l) => setLevel(skill, l)}
                                    />
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
                      </div>
                    ))}
                  </section>
                );
              })}
            </div>
          )}

          {filteredSkills.length > shownSkills.length && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="btn btn-navy"
              >
                Show more skills ({filteredSkills.length - shownSkills.length} remaining)
              </button>
            </div>
          )}

            </>
          )}

          <p className="mx-auto mt-8 max-w-xl text-center text-sm leading-relaxed text-navy-500">
            Every level change is saved to this student's history. Marking a skill{' '}
            <span className="font-semibold text-emerald-700">Mastered</span> always asks for
            your approval first — Valorship never advances a child on its own.
          </p>
        </>
      )}
    </div>
  );
}
