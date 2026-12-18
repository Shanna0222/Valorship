import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import DrawingBoard from './DrawingBoard';
import LessonVisual from './LessonVisual';
import AskTeacher from './AskTeacher';
import SavedIndicator from './SavedIndicator';
import {
  autosaveKey,
  clearAutosave,
  loadAutosave,
  saveAutosaveDetailed,
  type AutosaveStatus,
} from '../../lib/autosave';
import { DrawingGallery } from '../AnswerDrawings';
import {
  NO_DRAWING,
  archiveDrawings,
  insertPracticeSessions,
  makeDrawingRecord,
  type AnswerDrawing,
  type SelectedDrawing,
} from '../../lib/drawings';
import { generateLesson } from '../../lib/lessons';
import { IconCheck, IconSpeaker, IconStop } from '../ui';
import {
  checkAnswer,
  fridayTestCountForGrade,
  generatePracticeSet,
  practiceCountForGrade,
  type PracticeQuestion,
} from '../../lib/practice';
import { gradeNumber, normalizeGrade } from '../../lib/teacher';
import { awardCoins } from '../../lib/rewards';
import { postGrades } from '../../lib/gradebook';
import { createRecommendation } from '../../lib/recommendations';
import { usePortal } from '../../context/PortalContext';
import { speak, stopSpeaking } from '../../lib/speech';
import {
  SUBJECTS,
  type PracticeSession,
  type Skill,
  type Student,
  type StudentSkill,
  type Subject,
} from '../../lib/types';

/* ---------------------------------------------------------------------------
   Friday Test: a weekly test built ONLY from skills the student practiced
   or worked on this week (practice_sessions + skill_history since Monday,
   plus in-progress skills). Questions reuse the aligned practice generator,
   so they only ask about content the lessons taught. No hints during the
   test; feedback and missed-question review come at the end. Results save
   as practice evidence and grades post to the gradebook automatically.
   Mastery stays parent-only.
--------------------------------------------------------------------------- */

interface TestQuestion extends PracticeQuestion {
  skillId: string;
  skillName: string;
  subject: Subject;
}

interface WeekSkill {
  skill: Skill;
  sessions: number;
  bestScore: number | null;
  levelChanged: boolean;
  inProgress: boolean;
}

type Phase = 'overview' | 'test' | 'results';

/** In-progress Friday Test snapshot (autosaved on every change). */
interface FridaySave {
  /** Monday of the test week (yyyy-mm-dd); a save from another week is stale. */
  weekOf: string;
  questions: TestQuestion[];
  qIndex: number;
  input: string;
  selectedChoice: string | null;
  answers: string[];
  submitted: boolean;
  /** Selected/sent drawings. No correctness is stored during the test. */
  currentDrawing?: SelectedDrawing;
  sentDrawings?: AnswerDrawing[];
}

/* Completion coins scale with grade, like the question count. */
function completionCoinsForGrade(grade: number): number {
  if (grade <= 2) return 10;
  if (grade <= 5) return 15;
  if (grade <= 8) return 20;
  return 25;
}

function mondayOfThisWeek(now = new Date()): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDay(); // 0 Sun … 6 Sat
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function FridayTest({
  student,
  userId,
  skills,
  studentSkills,
  autoRead,
  voiceURI,
  speechSupported,
  onCoinsAwarded,
  onEvidenceSaved,
}: {
  student: Student;
  userId: string;
  skills: Skill[];
  studentSkills: StudentSkill[];
  autoRead: boolean;
  voiceURI: string | null;
  speechSupported: boolean;
  onCoinsAwarded: (amount: number, message: string) => void;
  onEvidenceSaved: () => void;
}) {
  const [phase, setPhase] = useState<Phase>('overview');
  const [weekSessions, setWeekSessions] = useState<PracticeSession[]>([]);
  const [weekHistorySkillIds, setWeekHistorySkillIds] = useState<Set<string>>(new Set());
  const [loadingWeek, setLoadingWeek] = useState(true);
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [input, setInput] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const { isStudentPortal } = usePortal();
  const [gradesPosted, setGradesPosted] = useState<string | null>(null);
  const [advancementNote, setAdvancementNote] = useState<string | null>(null);
  const [currentDrawing, setCurrentDrawing] = useState<SelectedDrawing>(NO_DRAWING);
  const [sentDrawings, setSentDrawings] = useState<AnswerDrawing[]>([]);
  const finishedRef = useRef(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Autosave guards: session owner (student switch must never cross-save)
  // and whether this mount restored a saved test.
  const [sessionOwner, setSessionOwner] = useState<string | null>(null);
  const [restoredSession, setRestoredSession] = useState(false);
  const [saveStatus, setSaveStatus] = useState<AutosaveStatus>('saved');

  const monday = useMemo(() => mondayOfThisWeek(), []);
  const isFriday = new Date().getDay() === 5;
  const skillById = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);

  const loadWeek = useCallback(async () => {
    if (!supabase) {
      setLoadingWeek(false);
      return;
    }
    setLoadingWeek(true);
    const since = monday.toISOString();
    const [sessionsRes, historyRes] = await Promise.all([
      supabase
        .from('practice_sessions')
        .select('*')
        .eq('student_id', student.id)
        .gte('created_at', since)
        .order('created_at', { ascending: false }),
      supabase
        .from('skill_history')
        .select('skill_id')
        .eq('student_id', student.id)
        .gte('created_at', since),
    ]);
    setWeekSessions((sessionsRes.data as PracticeSession[]) ?? []);
    setWeekHistorySkillIds(
      new Set(((historyRes.data as { skill_id: string }[]) ?? []).map((r) => r.skill_id)),
    );
    setLoadingWeek(false);
  }, [student.id, monday]);

  useEffect(() => {
    loadWeek();
  }, [loadWeek]);

  useEffect(() => () => stopSpeaking(), []);

  const weekKey = monday.toISOString().slice(0, 10);

  // Restore after refresh / tab switch / student switch: reopen this
  // student's in-progress test exactly where she left off. A save from a
  // previous week is stale and cleared. Restoring reveals nothing about
  // correctness — submitted answers stay locked, same as before refresh.
  useEffect(() => {
    setSessionOwner(null);
    setRestoredSession(false);
    setPhase('overview');
    setQuestions([]);
    finishedRef.current = false;
    const save = loadAutosave<FridaySave>(autosaveKey('friday', student.id));
    if (!save) return;
    if (
      save.weekOf !== weekKey ||
      !Array.isArray(save.questions) ||
      save.questions.length === 0
    ) {
      clearAutosave(autosaveKey('friday', student.id));
      return;
    }
    setSessionOwner(student.id);
    setQuestions(save.questions);
    setAnswers(save.answers);
    setQIndex(Math.min(save.qIndex, save.questions.length - 1));
    setInput(save.input);
    setSelectedChoice(save.selectedChoice);
    setSubmitted(save.submitted);
    setCurrentDrawing(save.currentDrawing ?? NO_DRAWING);
    setSentDrawings(save.sentDrawings ?? []);
    setSaveNote(null);
    setGradesPosted(null);
    setAdvancementNote(null);
    setRestoredSession(true);
    setPhase('test');
    // weekKey is stable for the mount's week.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id]);

  // Autosave on EVERY change — typing, selecting, submitting, next question.
  useEffect(() => {
    if (phase !== 'test' || questions.length === 0) return;
    if (sessionOwner !== student.id) return;
    const save: FridaySave = {
      weekOf: weekKey,
      questions,
      qIndex,
      input,
      selectedChoice,
      answers,
      submitted,
      currentDrawing,
      sentDrawings,
    };
    setSaveStatus(saveAutosaveDetailed(autosaveKey('friday', student.id), save));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, sessionOwner, student.id, questions, qIndex, input, selectedChoice, answers, submitted, currentDrawing, sentDrawings]);

  const weekSkills: WeekSkill[] = useMemo(() => {
    const byId = new Map<string, WeekSkill>();
    const ensure = (skill: Skill): WeekSkill => {
      const existing = byId.get(skill.id);
      if (existing) return existing;
      const created: WeekSkill = {
        skill,
        sessions: 0,
        bestScore: null,
        levelChanged: false,
        inProgress: false,
      };
      byId.set(skill.id, created);
      return created;
    };
    weekSessions.forEach((session) => {
      const skill = skillById.get(session.skill_id);
      if (!skill) return;
      const entry = ensure(skill);
      entry.sessions += 1;
      entry.bestScore =
        entry.bestScore === null ? session.score_pct : Math.max(entry.bestScore, session.score_pct);
    });
    weekHistorySkillIds.forEach((skillId) => {
      const skill = skillById.get(skillId);
      if (skill) ensure(skill).levelChanged = true;
    });
    studentSkills
      .filter((ss) => ['Learning', 'Practicing', 'Near Mastery'].includes(ss.level))
      .forEach((ss) => {
        const skill = skillById.get(ss.skill_id);
        if (skill && byId.has(skill.id)) ensure(skill).inProgress = true;
      });
    return [...byId.values()].sort(
      (a, b) =>
        SUBJECTS.indexOf(a.skill.subject) - SUBJECTS.indexOf(b.skill.subject) ||
        a.skill.sort_order - b.skill.sort_order,
    );
  }, [weekSessions, weekHistorySkillIds, studentSkills, skillById]);

  const reviewSkills: WeekSkill[] = useMemo(() => {
    if (weekSkills.length > 0) return weekSkills;
    const inProgress = studentSkills
      .filter((ss) => ['Learning', 'Practicing', 'Near Mastery'].includes(ss.level))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    const recent = [...studentSkills].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    const seen = new Set<string>();
    const list: WeekSkill[] = [];
    [...inProgress, ...recent].forEach((ss) => {
      const skill = skillById.get(ss.skill_id);
      if (!skill || seen.has(skill.id)) return;
      seen.add(skill.id);
      list.push({ skill, sessions: 0, bestScore: null, levelChanged: false, inProgress: true });
    });
    return list.slice(0, 8);
  }, [weekSkills, studentSkills, skillById]);

  const testSkills = weekSkills.length > 0 ? weekSkills : reviewSkills;
  const subjectsTouched = useMemo(
    () => SUBJECTS.filter((subject) => testSkills.some((w) => w.skill.subject === subject)),
    [testSkills],
  );

  /* Higher grade = longer Friday Test (K–2: ~16, 3–5: ~20, 6–8: ~30,
     9–12: ~40 total), spread across the subjects touched this week and
     capped per subject at the workbook count for the grade. */
  const studentGrade = gradeNumber(normalizeGrade(student.grade_level));
  const completionCoins = completionCoinsForGrade(studentGrade);
  const perSubjectCount = Math.max(
    1,
    Math.min(
      practiceCountForGrade(studentGrade),
      Math.round(fridayTestCountForGrade(studentGrade) / Math.max(subjectsTouched.length, 1)),
    ),
  );

  function buildTest() {
    // Explicit start: replace any saved test with a fresh one.
    clearAutosave(autosaveKey('friday', student.id));
    setSessionOwner(student.id);
    setRestoredSession(false);
    const perSubject = perSubjectCount;
    const built: TestQuestion[] = [];
    subjectsTouched.forEach((subject) => {
      const subjectSkills = testSkills.filter((w) => w.skill.subject === subject);
      const pools = subjectSkills.map((w) => ({
        skill: w.skill,
        questions: generatePracticeSet(w.skill, perSubject + 8),
        cursor: 0,
      }));
      const seenPrompts = new Set<string>();
      let added = 0;
      let guard = 0;
      while (added < perSubject && guard < 200) {
        guard += 1;
        const pool = pools[added % pools.length];
        const candidate = pool.questions[pool.cursor % pool.questions.length];
        pool.cursor += 1;
        if (seenPrompts.has(candidate.prompt)) continue;
        seenPrompts.add(candidate.prompt);
        built.push({
          ...candidate,
          skillId: pool.skill.id,
          skillName: pool.skill.name,
          subject,
        });
        added += 1;
      }
    });
    setQuestions(built);
    setAnswers(new Array(built.length).fill(''));
    setQIndex(0);
    setInput('');
    setSelectedChoice(null);
    setSubmitted(false);
    setCurrentDrawing(NO_DRAWING);
    setSentDrawings([]);
    setSaveNote(null);
    setGradesPosted(null);
    setAdvancementNote(null);
    finishedRef.current = false;
    setPhase('test');
  }

  const current = questions[qIndex];
  const results = useMemo(
    () =>
      questions.map((q, i) => ({
        question: q,
        given: answers[i] ?? '',
        correct: checkAnswer(q, answers[i] ?? ''),
      })),
    [questions, answers],
  );
  const correctCount = results.filter((r) => r.correct).length;
  const scorePct = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
  const subjectBreakdown = useMemo(
    () =>
      subjectsTouched.map((subject) => {
        const rows = results.filter((r) => r.question.subject === subject);
        return {
          subject,
          correct: rows.filter((r) => r.correct).length,
          total: rows.length,
        };
      }),
    [results, subjectsTouched],
  );

  function speakCurrent() {
    if (!current) return;
    setSpeaking(true);
    const choices = current.choices
      ? ` Your choices are: ${current.choices.map((ch, i) => `${String.fromCharCode(65 + i)}. ${ch}`).join('. ')}.`
      : '';
    speak(current.speakText ?? `${current.passage ? `Read this first. ${current.passage} ` : ''}${current.prompt}${choices}`, {
      voiceURI,
      onEnd: () => setSpeaking(false),
    });
  }

  useEffect(() => {
    if (phase === 'test' && submitted) nextRef.current?.focus();
  }, [phase, submitted, qIndex]);

  useEffect(() => {
    if (phase === 'test' && autoRead && speechSupported && current && !submitted) {
      speakCurrent();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, qIndex, autoRead]);

  async function finishTest(finalAnswers: string[]) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('results');
    // Finished — clear the autosave so it never resurrects on refresh.
    clearAutosave(autosaveKey('friday', student.id));
    setSessionOwner(null);
    setRestoredSession(false);
    stopSpeaking();
    setSpeaking(false);

    const graded = questions.map((q, i) => ({
      question: q,
      correct: checkAnswer(q, finalAnswers[i] ?? ''),
    }));

    // Save evidence per skill (mastery stays parent-only).
    if (supabase) {
      const bySkill = new Map<string, { skill: Skill; total: number; correct: number }>();
      graded.forEach(({ question, correct }) => {
        const skill = skillById.get(question.skillId);
        if (!skill) return;
        const entry = bySkill.get(skill.id) ?? { skill, total: 0, correct: 0 };
        entry.total += 1;
        if (correct) entry.correct += 1;
        bySkill.set(skill.id, entry);
      });
      const skillRows = [...bySkill.values()];
      const rows = skillRows.map(({ skill, total, correct }) => ({
        parent_id: userId,
        student_id: student.id,
        skill_id: skill.id,
        subject: skill.subject,
        total,
        correct,
        score_pct: Math.round((correct / total) * 1000) / 10,
      }));
      // Correctness is attached only now, after the test is finished.
      const finalDrawings = sentDrawings.map((drawing) => ({
        ...drawing,
        correct: graded[drawing.questionIndex]?.correct,
      }));
      const answersByRow = skillRows.map(({ skill }) =>
        finalDrawings.filter(
          (d) => questions[d.questionIndex]?.skillId === skill.id,
        ),
      );
      const { error: insertErr, storedInDb } = await insertPracticeSessions(
        rows,
        answersByRow,
      );
      archiveDrawings(
        makeDrawingRecord({
          studentId: student.id,
          source: 'friday-test',
          title: `Friday Test — week of ${formatDate(monday)}`,
          subject: 'Friday Test',
          skillId: null,
          drawings: finalDrawings,
          storedInDb,
        }),
      );
      if (insertErr) {
        setSaveNote('Test evidence could not be saved yet — check that supabase/schema-teacher.sql has been run.');
      } else {
        onEvidenceSaved();
        loadWeek();
      }
    }

    // Teacher posts Friday Test grades per subject automatically.
    const breakdown = SUBJECTS.map((subject) => {
      const rows = graded.filter((g) => g.question.subject === subject);
      return { subject, correct: rows.filter((g) => g.correct).length, total: rows.length };
    }).filter((b) => b.total > 0);
    const overallPct = questions.length
      ? Math.round((graded.filter((g) => g.correct).length / questions.length) * 100)
      : 0;
    const gradeErr = await postGrades(
      breakdown.map((b) => ({
        parentId: userId,
        studentId: student.id,
        subject: b.subject,
        assignmentName: `Friday Test — week of ${formatDate(monday)}`,
        score: b.correct,
        pointsPossible: b.total,
        notes: `Friday Test · AI Teacher · ${Math.round((b.correct / b.total) * 100)}% (${overallPct}% overall)`,
      })),
    );
    if (gradeErr) {
      setSaveNote((prev) =>
        prev ? `${prev} Grades could not be posted: ${gradeErr}` : `Grades could not be posted to the gradebook: ${gradeErr}`,
      );
    } else {
      setGradesPosted(
        `Posted to gradebook: ${breakdown.map((b) => `${b.subject} ${b.correct}/${b.total}`).join(' · ')}`,
      );
    }

    // P4: a subject scored 90%+ sends an advancement recommendation for
    // that subject's best skill on this test to the parent approval queue
    // (deduped; graceful before schema-v2). Parent still decides mastery.
    const masteredIds = new Set(
      studentSkills.filter((ss) => ss.level === 'Mastered').map((ss) => ss.skill_id),
    );
    const sentSubjects: string[] = [];
    for (const b of breakdown) {
      const subjectPct = Math.round((b.correct / b.total) * 100);
      if (subjectPct < 90) continue;
      const perSkill = new Map<string, { total: number; correct: number }>();
      graded
        .filter((g) => g.question.subject === b.subject)
        .forEach(({ question, correct }) => {
          const entry = perSkill.get(question.skillId) ?? { total: 0, correct: 0 };
          entry.total += 1;
          if (correct) entry.correct += 1;
          perSkill.set(question.skillId, entry);
        });
      const best = [...perSkill.entries()]
        .filter(([skillId]) => !masteredIds.has(skillId) && skillById.has(skillId))
        .sort(
          (a, z) =>
            z[1].correct / z[1].total - a[1].correct / a[1].total || z[1].total - a[1].total,
        )[0];
      if (!best) continue;
      const bestSkill = skillById.get(best[0]);
      if (!bestSkill) continue;
      const rec = await createRecommendation({
        parentId: userId,
        studentId: student.id,
        skillId: bestSkill.id,
        subject: b.subject,
        kind: 'advancement',
        reason: `Friday Test (week of ${formatDate(monday)}): ${subjectPct}% in ${b.subject} (${b.correct}/${b.total}); strongest skill “${bestSkill.name}” (${best[1].correct}/${best[1].total}).`,
        scorePct: subjectPct,
      });
      if (rec.created || !rec.unavailable) sentSubjects.push(b.subject);
    }
    if (sentSubjects.length > 0) {
      setAdvancementNote(
        isStudentPortal
          ? `Sent to your parent’s approval queue for ${sentSubjects.join(', ')} — ask your parent to approve mastery.`
          : `Sent to the parent approval queue for ${sentSubjects.join(', ')} — approve from the queue on the Dashboard when ready.`,
      );
    }

    const award = await awardCoins(
      userId,
      student.id,
      completionCoins,
      `Friday Test completed — week of ${formatDate(monday)}`,
    );
    if (award.balance !== null) {
      onCoinsAwarded(
        completionCoins,
        `${student.first_name} finished the Friday Test — ${award.balance} coins saved up.`,
      );
    }
  }

  function submitAnswer() {
    if (!current || submitted) return;
    const given = current.kind === 'choice' ? (selectedChoice ?? '') : input;
    if (!given.trim()) return;
    const next = [...answers];
    next[qIndex] = given;
    setAnswers(next);
    if (currentDrawing.selected && currentDrawing.dataUrl) {
      const drawing: AnswerDrawing = {
        questionIndex: qIndex,
        prompt: current.prompt,
        givenAnswer: given.trim(),
        drawingDataUrl: currentDrawing.dataUrl,
        attachedAt: new Date().toISOString(),
      };
      setSentDrawings((prev) => [
        ...prev.filter((d) => d.questionIndex !== qIndex),
        drawing,
      ]);
    }
    setSubmitted(true);
  }

  function nextQuestion() {
    stopSpeaking();
    setSpeaking(false);
    if (qIndex + 1 >= questions.length) {
      finishTest(answers);
      return;
    }
    setQIndex(qIndex + 1);
    setInput('');
    setSelectedChoice(null);
    setSubmitted(false);
    setCurrentDrawing(NO_DRAWING);
    setShowBoard(false);
  }


  const boardGroups = useMemo(() => {
    const prompt = current?.prompt ?? '';
    const division = prompt.match(/(\d+)\s*÷\s*(\d+)/);
    if (division) {
      return {
        count: Number(division[2]),
        hint: `Stamp ${division[2]} group circles, then share ${division[1]} dots equally into each circle.`,
      };
    }
    const multiplication = prompt.match(/(\d+)\s*×\s*(\d+)/);
    if (multiplication) {
      return {
        count: Number(multiplication[1]),
        hint: `Stamp ${multiplication[1]} groups, then put ${multiplication[2]} dots in each group.`,
      };
    }
    return { count: undefined as number | undefined, hint: undefined as string | undefined };
  }, [current]);

  return (
    <section
      className={`card animate-fade-up overflow-hidden ${isFriday ? 'ring-4 ring-gold-400' : ''}`}
      aria-label="Friday Test"
    >
      <div className="navy-panel px-6 py-6 text-white sm:px-8">
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-200">
              {isFriday ? 'It’s Friday — test day!' : 'Weekly check'} · Week of {formatDate(monday)}
            </p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Friday Test
            </h2>
            <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-navy-100">
              A test on what {student.first_name} learned this week — only skills practiced or
              worked on since Monday, and only content the lessons taught.
            </p>
          </div>
          {isFriday && (
            <span className="pill bg-gold-400 font-bold text-navy-950 ring-gold-200">Today</span>
          )}
        </div>
      </div>

      <div className="px-6 py-6 sm:px-8">
        {phase === 'overview' && (
          <>
            <h3 className="font-display text-xl font-semibold text-navy-900">
              This week’s learning
            </h3>
            {loadingWeek ? (
              <p className="mt-3 text-navy-600">Checking this week’s practice…</p>
            ) : testSkills.length === 0 ? (
              <div className="mt-4 rounded-3xl border border-gold-200 bg-gold-50 px-5 py-4">
                <p className="text-[16px] leading-relaxed text-navy-800">
                  No practice yet this week, and no skills in progress — that’s okay! Do a lesson
                  and workbook practice first, then come back for the Friday Test. It will be built
                  from exactly what {student.first_name} learned.
                </p>
              </div>
            ) : (
              <>
                {weekSkills.length === 0 && (
                  <p className="mt-3 rounded-2xl bg-cream-100 px-4 py-3 text-[15px] text-navy-700">
                    No practice recorded since Monday, so this will be a{' '}
                    <strong>review test</strong> from {student.first_name}’s in-progress and recent
                    skills instead.
                  </p>
                )}
                <ul className="mt-4 space-y-2.5">
                  {testSkills.map((entry) => (
                    <li
                      key={entry.skill.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-cream-50 px-4 py-3 ring-1 ring-gold-100"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-navy-900">
                          {entry.skill.name}
                        </span>
                        <span className="text-sm text-navy-500">
                          {entry.skill.subject}
                          {entry.skill.grade_band ? ` · ${entry.skill.grade_band}` : ''}
                        </span>
                      </span>
                      <span className="flex flex-wrap gap-1.5 text-xs font-bold">
                        {entry.sessions > 0 && (
                          <span className="pill bg-white text-navy-700 ring-navy-100">
                            {entry.sessions} practice{entry.sessions === 1 ? '' : 's'}
                            {entry.bestScore !== null ? ` · best ${Math.round(entry.bestScore)}%` : ''}
                          </span>
                        )}
                        {entry.levelChanged && (
                          <span className="pill bg-gold-50 text-gold-700 ring-gold-300">
                            Level changed
                          </span>
                        )}
                        {entry.inProgress && (
                          <span className="pill bg-sky-50 text-sky-700 ring-sky-200">In progress</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={buildTest}
                  className="btn-primary mt-6 min-h-[60px] px-8 py-4 text-lg"
                >
                  Start Friday Test
                </button>
                <p className="mt-3 text-sm text-navy-500">
                  About {subjectsTouched.length * perSubjectCount} questions ·{' '}
                  {subjectsTouched.join(', ')} · no hints during the test · review at the end ·{' '}
                  {completionCoins} Valor Coins for finishing
                </p>
              </>
            )}
          </>
        )}

        {phase === 'test' && current && (
          <div aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="page-eyebrow">
                Friday Test · {current.subject} · {current.skillName}
              </p>
              <span className="flex flex-wrap items-center gap-2">
                <SavedIndicator restored={restoredSession} status={saveStatus} />
                <span className="pill bg-navy-50 text-navy-700 ring-navy-100">
                  Question {qIndex + 1} of {questions.length}
                </span>
              </span>
            </div>
            <div className="mt-4 h-3.5 overflow-hidden rounded-full bg-navy-50 ring-1 ring-inset ring-navy-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500 transition-all duration-500"
                style={{ width: `${((qIndex + (submitted ? 1 : 0)) / questions.length) * 100}%` }}
              />
            </div>

            {current.visual && (
              <div className="mt-6">
                <LessonVisual visual={current.visual} />
              </div>
            )}

            {current.passage && (
              <div className="mt-6 rounded-3xl border border-gold-200 bg-cream-50 px-5 py-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-700">
                  Read this first
                </p>
                <p className="mt-2 text-lg leading-relaxed text-navy-800">{current.passage}</p>
              </div>
            )}

            <p className="mt-6 whitespace-pre-wrap font-display text-2xl font-semibold leading-snug text-navy-900 sm:text-[1.7rem]">
              {current.prompt}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <AskTeacher
                voiceURI={voiceURI}
                context={{
                  parentId: userId,
                  studentId: student.id,
                  studentName: student.first_name,
                  skill: skillById.get(current.skillId) ?? null,
                  lesson: skillById.get(current.skillId)
                    ? generateLesson(skillById.get(current.skillId)!, student.first_name)
                    : null,
                  question: current,
                  mode: 'friday-test',
                  attempts: submitted ? 1 : 0,
                  completed: false,
                }}
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={speaking ? () => { stopSpeaking(); setSpeaking(false); } : speakCurrent}
                  className="btn-ghost min-h-[52px] px-6 py-3 text-base"
                >
                  {speaking ? (
                    <>
                      <IconStop className="h-5 w-5" /> Stop voice
                    </>
                  ) : (
                    <>
                      <IconSpeaker className="h-6 w-6" /> Hear the question
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBoard((v) => !v)}
                className="btn-ghost min-h-[52px] px-6 py-3 text-base"
                aria-expanded={showBoard}
              >
                {showBoard ? 'Hide drawing board' : 'Drawing board'}
              </button>
            </div>
            {showBoard && (
              <div className="mt-4">
                <DrawingBoard
                  key={`friday-${qIndex}`}
                  suggestedGroups={boardGroups.count}
                  groupHint={boardGroups.hint}
                  sendSelected={currentDrawing.selected}
                  initialDrawing={currentDrawing.dataUrl}
                  onSendSelectedChange={(selected, dataUrl) =>
                    setCurrentDrawing({ selected, dataUrl })
                  }
                  onDrawingChange={(dataUrl) =>
                    setCurrentDrawing((prev) =>
                      prev.selected ? { selected: true, dataUrl } : prev,
                    )
                  }
                />
              </div>
            )}

            {current.kind === 'choice' ? (
              <>
                <p className="mt-6 text-[15px] font-semibold text-navy-600">
                  {submitted
                    ? 'Answer saved. Tap Next question when ready.'
                    : selectedChoice
                      ? 'You have chosen an answer. Tap Submit answer when you are ready.'
                      : 'Tap one answer, then tap Submit answer below.'}
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {current.choices?.map((choice) => {
                    const isPicked = selectedChoice === choice;
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={submitted}
                        aria-pressed={isPicked}
                        onClick={() => setSelectedChoice(choice)}
                        className={`min-h-[60px] rounded-3xl border-2 px-5 py-3.5 text-left text-lg font-semibold transition duration-200 disabled:cursor-default ${
                          isPicked
                            ? 'border-gold-500 bg-gold-50 text-navy-900 shadow-gold'
                            : 'border-navy-100 bg-white text-navy-800 hover:border-gold-300 hover:bg-gold-50'
                        }`}
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span>{choice}</span>
                          {isPicked && (
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-500 text-navy-950">
                              <IconCheck className="h-4 w-4" />
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="mt-6">
                <label htmlFor="friday-answer" className="label">
                  Your answer{current.unit ? ` (${current.unit})` : ''}
                </label>
                <input
                  id="friday-answer"
                  className="input mt-2 min-h-[64px] text-2xl font-semibold"
                  value={input}
                  disabled={submitted}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (submitted) nextQuestion();
                      else submitAnswer();
                    }
                  }}
                  inputMode={current.kind === 'number' ? 'decimal' : 'text'}
                  placeholder={current.placeholder ?? 'Type your answer'}
                  autoComplete="off"
                />
              </div>
            )}

            {!submitted ? (
              <button
                type="button"
                onClick={submitAnswer}
                disabled={!(current.kind === 'choice' ? selectedChoice : input.trim())}
                className="btn-primary mt-6 min-h-[64px] w-full px-8 py-4 text-lg disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                Submit answer
              </button>
            ) : (
              <button
                ref={nextRef}
                type="button"
                onClick={nextQuestion}
                className="btn-primary mt-6 min-h-[64px] w-full px-8 py-4 text-lg focus:outline-none focus:ring-4 focus:ring-gold-300 sm:w-auto"
              >
                {qIndex + 1 >= questions.length ? 'See my results →' : 'Next question →'}
              </button>
            )}
            <p className="mt-3 text-sm text-navy-500">
              It’s a test, so no hints toward answers — but 🙋 Ask the Teacher can always explain
              what a question is asking or what a word means. At the end you’ll see which
              questions to review with your parent. Answers save automatically — safe to refresh.
            </p>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Start the Friday Test over? The saved answers for this test will be cleared.',
                  )
                ) {
                  clearAutosave(autosaveKey('friday', student.id));
                  setSessionOwner(null);
                  setRestoredSession(false);
                  setQuestions([]);
                  setAnswers([]);
                  setCurrentDrawing(NO_DRAWING);
                  setSentDrawings([]);
                  setPhase('overview');
                }
              }}
              className="btn-ghost mt-4 px-6 py-3 text-base"
            >
              Start over
            </button>
          </div>
        )}

        {phase === 'results' && (
          <div>
            <div className="rounded-3xl bg-gradient-to-br from-navy-900 to-navy-700 px-6 py-7 text-center text-white">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-200">
                Friday Test results
              </p>
              <p className="mt-2 font-display text-6xl font-bold">{scorePct}%</p>
              <p className="mt-2 text-lg text-navy-100">
                {correctCount} of {questions.length} correct · {completionCoins} Valor Coins earned
              </p>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {subjectBreakdown.map((b) => (
                <div key={b.subject} className="rounded-2xl bg-cream-50 px-5 py-4 ring-1 ring-gold-100">
                  <p className="font-bold text-navy-900">{b.subject}</p>
                  <p className="mt-1 text-navy-600">
                    {b.correct} of {b.total} correct
                    {b.total > 0 ? ` (${Math.round((b.correct / b.total) * 100)}%)` : ''}
                  </p>
                  <div className="mt-2.5 h-3 overflow-hidden rounded-full bg-navy-50">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500"
                      style={{ width: `${b.total ? (b.correct / b.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {sentDrawings.length > 0 && (
              <div className="mt-6 rounded-3xl border border-gold-200 bg-gold-50 px-5 py-4">
                <p className="font-display text-lg font-semibold text-navy-900">
                  🎨 Drawings sent with answers ({sentDrawings.length})
                </p>
                <p className="mb-3 mt-1 text-[15px] text-navy-700">
                  {student.first_name} chose to send these drawings — tap one to see it big.
                </p>
                <DrawingGallery
                  drawings={sentDrawings.map((d) => ({
                    ...d,
                    correct: results[d.questionIndex]?.correct,
                  }))}
                  studentName={student.first_name}
                />
              </div>
            )}

            {results.some((r) => !r.correct) ? (
              <>
                <h3 className="mt-7 font-display text-xl font-semibold text-navy-900">
                  {isStudentPortal
                    ? 'Questions to review with your parent'
                    : 'Review together — missed questions'}
                </h3>
                {isStudentPortal && (
                  <p className="mt-1.5 text-[15px] leading-relaxed text-navy-600">
                    These are the ones to practice again. Ask your parent to go over
                    them with you — they can see the answers in the Parent Portal.
                  </p>
                )}
                <ul className="mt-3 space-y-3">
                  {results
                    .filter((r) => !r.correct)
                    .map((r, i) => (
                      <li key={i} className="rounded-2xl border border-rose-100 bg-rose-50/60 px-5 py-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-rose-500">
                          {r.question.subject} · {r.question.skillName}
                        </p>
                        <p className="mt-1.5 whitespace-pre-wrap text-[17px] font-semibold text-navy-900">
                          {r.question.prompt}
                        </p>
                        <p className="mt-2 text-[15px] text-navy-700">
                          {student.first_name} answered:{' '}
                          <strong>{r.given || '(blank)'}</strong>
                          {!isStudentPortal && (
                            <>
                              {' '}· Correct answer:{' '}
                              <strong>
                                {r.question.answer}
                                {r.question.unit ? ` ${r.question.unit}` : ''}
                              </strong>
                            </>
                          )}
                        </p>
                        {!isStudentPortal && (
                          <p className="mt-1.5 text-[15px] leading-relaxed text-navy-600">
                            {r.question.explanation}
                          </p>
                        )}
                      </li>
                    ))}
                </ul>
              </>
            ) : (
              <p className="mt-6 rounded-2xl bg-emerald-50 px-5 py-4 text-center text-lg font-semibold text-emerald-800">
                Every question correct, {student.first_name}. That is careful, thorough work — well done.
              </p>
            )}

            {saveNote && <p className="alert-error mt-5">{saveNote}</p>}

            {gradesPosted && (
              <div className="alert-success mt-7">
                <IconCheck className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{gradesPosted}. {isStudentPortal ? 'Ask your parent to mark mastery when you are ready.' : 'Grades post automatically — you decide mastery.'}</span>
              </div>
            )}
            {advancementNote && (
              <div className="alert-success mt-4">
                <IconCheck className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{advancementNote}</span>
              </div>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setPhase('overview')}
                className="btn-ghost min-h-[56px] px-7 py-3.5 text-base"
              >
                Back to this week’s learning
              </button>
            </div>
            <p className="mt-3 text-sm text-navy-500">
              {isStudentPortal
                ? 'Your grades posted by themselves. Ask your parent to approve mastery when you are ready.'
                : 'Grades post automatically. You decide mastery — approve from the queue on the Dashboard, or mark skills Mastered or Practicing from the lesson results or Skill Mastery. Evidence has been saved to practice history.'}
            </p>
          </div>
        )}
      </div>

      {/* Floating Ask the Teacher lives in Layout (always visible here). */}
    </section>
  );
}
