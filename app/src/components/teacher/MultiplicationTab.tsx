import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../../lib/supabaseClient';
import { awardCoins } from '../../lib/rewards';
import { postGrades } from '../../lib/gradebook';
import { usePortal } from '../../context/PortalContext';
import { IconArrowRight, IconCheck, IconSparkle, IconSpeaker, IconStop, ValorCoin } from '../ui';
import { isSpeechSupported, speak, stopSpeaking } from '../../lib/speech';
import DrawingBoard from './DrawingBoard';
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
import { practiceCountForGrade, type PracticeQuestion } from '../../lib/practice';
import { gradeNumber } from '../../lib/teacher';
import type { Skill } from '../../lib/types';

/* ---------------------------------------------------------------------------
   Multiplication tab: interactive 1–12 times-table chart plus a practice
   mode (choose a table or mixed) with typed answers, instant checking,
   streaks, and Valor Coins consistent with workbook practice sessions
   (+2 per first-try correct, cap scales with grade, saved as evidence).
   Fact count scales by grade like workbook practice (K–2: 8 … 9–12: 20);
   older grades also multiply by larger second factors so a single table
   still yields that many unique facts.
--------------------------------------------------------------------------- */

const TABLES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const COINS_PER_FIRST_TRY = 2;

interface Fact {
  a: number;
  b: number;
}

/** In-progress multiplication session snapshot (autosaved on every change). */
interface MultiplicationSave {
  tableChoice: number | 'mixed';
  selected: { row: number; col: number };
  facts: Fact[];
  index: number;
  input: string;
  attempts: number;
  feedback: { kind: 'correct' | 'wrong' | 'missed'; message: string } | null;
  streak: number;
  bestStreak: number;
  firstTryCorrect: number;
  correctCount: number;
  currentDrawing?: SelectedDrawing;
  sentDrawings?: AnswerDrawing[];
  answerLog?: {index:number;a:number;b:number;given:string;correct:boolean}[];
}

function makeFacts(table: number | 'mixed', count: number, grade: number): Fact[] {
  const facts: Fact[] = [];
  const seen = new Set<string>();
  let guard = 0;
  const maxB = grade >= 9 ? 20 : grade >= 6 ? 15 : 12;
  while (facts.length < count && guard < count * 50) {
    guard += 1;
    const a = table === 'mixed' ? 2 + Math.floor(Math.random() * 11) : table;
    const b = 2 + Math.floor(Math.random() * (maxB - 1));
    const key = `${a}x${b}`;
    if (seen.has(key)) continue;
    seen.add(key);
    facts.push({ a, b });
  }
  return facts;
}

export default function MultiplicationTab({
  studentId,
  studentName,
  userId,
  gradeBand,
  skills,
  autoRead,
  voiceURI,
  onCoinsAwarded,
}: {
  studentId: string;
  studentName: string;
  userId: string;
  gradeBand: string;
  skills: Skill[];
  autoRead: boolean;
  voiceURI: string | null;
  onCoinsAwarded: (amount: number, message: string) => void;
}) {
  const { isStudentPortal } = usePortal();
  const grade = gradeNumber(gradeBand);
  const questionCount = practiceCountForGrade(grade);
  const coinSessionCap = questionCount * COINS_PER_FIRST_TRY;
  const [selected, setSelected] = useState<{ row: number; col: number }>({ row: 6, col: 7 });
  const [tableChoice, setTableChoice] = useState<number | 'mixed'>('mixed');
  const [showBoard, setShowBoard] = useState(false);

  // Practice state
  const [facts, setFacts] = useState<Fact[]>([]);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<{ kind: 'correct' | 'wrong' | 'missed'; message: string } | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [gradePosted, setGradePosted] = useState<string | null>(null);
  const [currentDrawing, setCurrentDrawing] = useState<SelectedDrawing>(NO_DRAWING);
  const [sentDrawings, setSentDrawings] = useState<AnswerDrawing[]>([]);
  const [answerLog, setAnswerLog] = useState<{index:number;a:number;b:number;given:string;correct:boolean}[]>([]);
  const finishedRef = useRef(false);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const answerInputRef = useRef<HTMLInputElement>(null);
  const [speaking, setSpeaking] = useState<'fact' | 'question' | 'feedback' | null>(null);
  const speechSupported = isSpeechSupported();
  const autoQuestionRef = useRef<string | null>(null);
  // Autosave guards: session owner (student switch must never cross-save)
  // and whether this mount restored a saved session.
  const [sessionOwner, setSessionOwner] = useState<string | null>(null);
  const [restoredSession, setRestoredSession] = useState(false);
  const [saveStatus, setSaveStatus] = useState<AutosaveStatus>('saved');

  // Never keep talking after leaving the tab.
  useEffect(() => () => stopSpeaking(), []);

  const practicing = facts.length > 0 && !finished;
  const current = facts[index];
  const questionCompleted =
    feedback?.kind === 'correct' || feedback?.kind === 'missed';

  // Restore after refresh / tab switch / student switch: reopen this
  // student's in-progress set exactly where she left off.
  useEffect(() => {
    setSessionOwner(null);
    setRestoredSession(false);
    setFacts([]);
    setFinished(false);
    finishedRef.current = false;
    const save = loadAutosave<MultiplicationSave>(autosaveKey('multiplication', studentId));
    if (!save || !Array.isArray(save.facts) || save.facts.length === 0) return;
    setSessionOwner(studentId);
    setTableChoice(save.tableChoice);
    setSelected(save.selected);
    setFacts(save.facts);
    setIndex(Math.min(save.index, save.facts.length - 1));
    setInput(save.input);
    setAttempts(save.attempts);
    // Anti-cheat migration: old 'revealed' saves state the answer — scrub.
    setFeedback(
      save.feedback && (save.feedback.kind as string) === 'revealed'
        ? {
            kind: 'missed',
            message:
              'That one needs more practice, so we will move on. Picture the groups on the drawing board next time, and ask your parent to review it with you.',
          }
        : save.feedback,
    );
    setStreak(save.streak);
    setBestStreak(save.bestStreak);
    setFirstTryCorrect(save.firstTryCorrect);
    setCorrectCount(save.correctCount);
    setCurrentDrawing(save.currentDrawing ?? NO_DRAWING);
    setSentDrawings(save.sentDrawings ?? []);
    setAnswerLog(save.answerLog ?? []);
    setCoinsEarned(0);
    setGradePosted(null);
    setRestoredSession(true);
  }, [studentId]);

  // Autosave on EVERY change — typing, submitting, next fact.
  useEffect(() => {
    if (!practicing || sessionOwner !== studentId) return;
    const save: MultiplicationSave = {
      tableChoice,
      selected,
      facts,
      index,
      input,
      attempts,
      feedback,
      streak,
      bestStreak,
      firstTryCorrect,
      correctCount,
      currentDrawing,
      sentDrawings,
      answerLog,
    };
    setSaveStatus(saveAutosaveDetailed(autosaveKey('multiplication', studentId), save));
  }, [
    practicing,
    sessionOwner,
    studentId,
    tableChoice,
    selected,
    facts,
    index,
    input,
    attempts,
    feedback,
    streak,
    bestStreak,
    firstTryCorrect,
    correctCount,
    currentDrawing,
    sentDrawings,
    answerLog,
  ]);

  // Focus "Next question" once answered; cursor in the box for each new fact.
  useEffect(() => {
    if (practicing && questionCompleted) nextButtonRef.current?.focus();
  }, [practicing, questionCompleted, index]);

  useEffect(() => {
    if (practicing && !questionCompleted) answerInputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practicing, index]);

  /** Catalog skill to attach practice evidence to (grade-level multiplication). */
  const evidenceSkill = useMemo(() => {
    const math = skills.filter((s) => s.subject === 'Math');
    return (
      math.find(
        (s) => s.grade_band === gradeBand && s.name.toLowerCase().includes('multiplication'),
      ) ??
      math.find((s) => s.name.toLowerCase().includes('multiplication')) ??
      null
    );
  }, [skills, gradeBand]);

  function speakFact() {
    setSpeaking('fact');
    speak(
      `${selected.row} times ${selected.col} equals ${selected.row * selected.col}. That's ${selected.row} groups of ${selected.col}.`,
      { voiceURI, onEnd: () => setSpeaking(null) },
    );
  }

  function speakQuestion() {
    if (!current) return;
    setSpeaking('question');
    speak(`What is ${current.a} times ${current.b}?`, {
      voiceURI,
      onEnd: () => setSpeaking(null),
    });
  }

  function stopVoice() {
    stopSpeaking();
    setSpeaking(null);
  }

  // Auto-read each practice fact when it appears.
  useEffect(() => {
    if (!autoRead || !speechSupported || !practicing || !current) return;
    const key = `${index}:${current.a}x${current.b}`;
    if (autoQuestionRef.current === key) return;
    autoQuestionRef.current = key;
    setSpeaking('question');
    speak(`What is ${current.a} times ${current.b}?`, {
      voiceURI,
      onEnd: () => setSpeaking(null),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRead, speechSupported, practicing, index, current?.a, current?.b]);

  function startPractice() {
    stopVoice();
    autoQuestionRef.current = null;
    // Explicit start/restart: replace any saved session with a fresh set.
    clearAutosave(autosaveKey('multiplication', studentId));
    setSessionOwner(studentId);
    setRestoredSession(false);
    setFacts(makeFacts(tableChoice, questionCount, grade));
    setIndex(0);
    setInput('');
    setAttempts(0);
    setFeedback(null);
    setStreak(0);
    setBestStreak(0);
    setFirstTryCorrect(0);
    setCorrectCount(0);
    setCurrentDrawing(NO_DRAWING);
    setSentDrawings([]);
    setAnswerLog([]);
    setCoinsEarned(0);
    setGradePosted(null);
    setFinished(false);
    finishedRef.current = false;
  }

  function check() {
    if (!current || feedback?.kind === 'correct' || feedback?.kind === 'missed') return;
    const value = Number(input.replace(/[,\s]/g, ''));
    if (input.trim() === '' || Number.isNaN(value)) return;
    const answer = current.a * current.b;
    if (currentDrawing.selected && currentDrawing.dataUrl) {
      const drawing: AnswerDrawing = {
        questionIndex: index,
        prompt: `What is ${current.a} × ${current.b}?`,
        givenAnswer: input.trim(),
        correct: value === answer,
        drawingDataUrl: currentDrawing.dataUrl,
        attachedAt: new Date().toISOString(),
      };
      setSentDrawings((prev) => [
        ...prev.filter((d) => d.questionIndex !== index),
        drawing,
      ]);
    }
    if (value === answer || attempts + 1 >= 2) {
      setAnswerLog(prev=>[...prev.filter(e=>e.index!==index),{index,a:current.a,b:current.b,given:input.trim(),correct:value===answer}]);
    }
    if (value === answer) {
      if (attempts === 0) {
        setFirstTryCorrect((n) => n + 1);
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setBestStreak((best) => Math.max(best, nextStreak));
      }
      setCorrectCount((n) => n + 1);
      const message =
        attempts === 0 && streak + 1 >= 3
          ? `That is correct: ${current.a} × ${current.b} = ${answer}. That is ${streak + 1} in a row — your recall is becoming steady.`
          : `That is correct: ${current.a} × ${current.b} = ${answer}.`;
      setFeedback({ kind: 'correct', message });
      if (autoRead && speechSupported) {
        setSpeaking('feedback');
        speak(message, { voiceURI, onEnd: () => setSpeaking(null) });
      }
      return;
    }
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setStreak(0);
    if (nextAttempts >= 2) {
      const message = `Not yet — that fact needs more practice, so we will move on and come back to it. Next time, picture ${current.a} groups of ${current.b} on the drawing board and count group by group. Your parent can review this one with you.`;
      setFeedback({ kind: 'missed', message });
      if (autoRead && speechSupported) {
        setSpeaking('feedback');
        speak(message, { voiceURI, onEnd: () => setSpeaking(null) });
      }
    } else {
      const message = `Not yet. Let's think it through: skip-count by ${current.b}, ${current.a} times — or draw ${current.a} groups of ${current.b} on the drawing board. Take your time and try once more.`;
      setFeedback({ kind: 'wrong', message });
      if (autoRead && speechSupported) {
        setSpeaking('feedback');
        speak(message, { voiceURI, onEnd: () => setSpeaking(null) });
      }
    }
  }

  async function finish(finalCorrect: number, finalFirstTry: number) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setFinished(true);
    // Finished — clear the autosave so it never resurrects on refresh.
    clearAutosave(autosaveKey('multiplication', studentId));
    setSessionOwner(null);
    setRestoredSession(false);

    const total = facts.length || questionCount;
    const tableLabel = tableChoice === 'mixed' ? 'mixed tables' : `${tableChoice}s`;
    // Teacher posts the grade straight to the gradebook.
    const gradeErr = await postGrades([
      {
        parentId: userId,
        studentId,
        subject: 'Math',
        assignmentName: `Multiplication practice — ${tableLabel}`,
        score: finalCorrect,
        pointsPossible: total,
        notes: `AI Teacher · ${Math.round((finalCorrect / total) * 100)}%`,
      },
    ]);
    if (!gradeErr) {
      setGradePosted(
        `Posted to gradebook: ${finalCorrect}/${total} (${Math.round((finalCorrect / total) * 100)}%)`,
      );
    }
    // Save as practice evidence against the multiplication skill, if
    // found, with any drawings sent with answers.
    let storedInDb = false;
    if (supabase && evidenceSkill) {
      const result = await insertPracticeSessions(
        [
          {
            parent_id: userId,
            student_id: studentId,
            skill_id: evidenceSkill.id,
            subject: 'Math',
            total,
            correct: finalCorrect,
            score_pct: Math.round((finalCorrect / total) * 1000) / 10,
          },
        ],
        [sentDrawings],
      );
      storedInDb = result.storedInDb;
    }
    archiveDrawings(
      makeDrawingRecord({
        studentId,
        source: 'multiplication',
        title: `Multiplication practice — ${tableLabel}`,
        subject: 'Math',
        skillId: evidenceSkill?.id ?? null,
        drawings: sentDrawings,
        storedInDb,
      }),
    );

    const coins = Math.min(total * COINS_PER_FIRST_TRY, finalFirstTry * COINS_PER_FIRST_TRY);
    if (coins > 0) {
      const award = await awardCoins(
        userId,
        studentId,
        coins,
        `Multiplication practice (${tableChoice === 'mixed' ? 'mixed tables' : `${tableChoice}s`}, ${finalCorrect}/${total})`,
      );
      if (award.balance !== null) {
        setCoinsEarned(coins);
        onCoinsAwarded(
          coins,
          `${studentName} earned coins in multiplication practice — ${award.balance} saved up.`,
        );
      }
    }
  }

  function next() {
    stopVoice();
    if (index + 1 >= facts.length) {
      finish(correctCount, firstTryCorrect);
      return;
    }
    setIndex(index + 1);
    setInput('');
    setAttempts(0);
    setFeedback(null);
    setCurrentDrawing(NO_DRAWING);
    setShowBoard(false);
  }

  const cellClass = (row: number, col: number) => {
    const isSelected = selected.row === row && selected.col === col;
    const inCross = selected.row === row || selected.col === col;
    if (isSelected) return 'bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 font-extrabold shadow-gold scale-110 z-10';
    if (inCross) return 'bg-gold-100 text-navy-900 font-bold';
    return row === col
      ? 'bg-cream-100 text-navy-700 font-semibold hover:bg-gold-50'
      : 'bg-white text-navy-600 hover:bg-gold-50';
  };

  return (
    <div className="space-y-6">
      {/* Interactive chart ------------------------------------------------- */}
      <section className="card animate-fade-up overflow-hidden">
        <div className="navy-panel px-6 py-6 text-white sm:px-8">
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-200">
                Multiplication table
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                Tap a square, see the fact
              </h2>
            </div>
            <div className="rounded-3xl border border-white/15 bg-white/10 px-6 py-3.5 text-center backdrop-blur-sm">
              <span className="font-display text-3xl font-bold tracking-tight">
                {selected.row} × {selected.col} ={' '}
                <span className="gold-text">{selected.row * selected.col}</span>
              </span>
              <span className="block text-[13px] text-navy-100">
                {selected.row} groups of {selected.col}
              </span>
              {speechSupported && (
                <button
                  type="button"
                  onClick={speaking === 'fact' ? stopVoice : speakFact}
                  className="mt-3 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-gradient-to-r from-gold-300 to-gold-500 px-5 py-2.5 font-semibold text-navy-950 shadow-gold transition hover:brightness-105"
                  aria-label={`Hear ${selected.row} times ${selected.col} read aloud`}
                >
                  {speaking === 'fact' ? (
                    <>
                      <IconStop className="h-5 w-5" /> Stop voice
                    </>
                  ) : (
                    <>
                      <IconSpeaker className="h-6 w-6" /> Hear it
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto px-4 py-5 sm:px-6">
          <table className="mx-auto border-separate" style={{ borderSpacing: 3 }} aria-label="Multiplication table 1 to 12">
            <thead>
              <tr>
                <th className="h-9 w-9 rounded-xl bg-navy-900 font-display text-sm font-bold text-gold-300 sm:h-11 sm:w-11">
                  ×
                </th>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((col) => (
                  <th key={col} className="p-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelected((s) => ({ ...s, col }));
                        if (col >= 2) setTableChoice(col);
                      }}
                      aria-label={`Column ${col}`}
                      className={`h-9 w-9 rounded-xl font-display text-sm font-bold transition sm:h-11 sm:w-11 sm:text-base ${
                        selected.col === col
                          ? 'bg-gold-500 text-navy-950 shadow-gold'
                          : 'bg-navy-900 text-white hover:bg-royal-700'
                      }`}
                    >
                      {col}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((row) => (
                <tr key={row}>
                  <th className="p-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelected((s) => ({ ...s, row }));
                        if (row >= 2) setTableChoice(row);
                      }}
                      aria-label={`Row ${row}`}
                      className={`h-9 w-9 rounded-xl font-display text-sm font-bold transition sm:h-11 sm:w-11 sm:text-base ${
                        selected.row === row
                          ? 'bg-gold-500 text-navy-950 shadow-gold'
                          : 'bg-navy-900 text-white hover:bg-royal-700'
                      }`}
                    >
                      {row}
                    </button>
                  </th>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((col) => (
                    <td key={col} className="p-0">
                      <button
                        type="button"
                        onClick={() => setSelected({ row, col })}
                        aria-label={`${row} times ${col} equals ${row * col}`}
                        aria-pressed={selected.row === row && selected.col === col}
                        className={`relative h-9 w-9 rounded-xl text-[13px] transition duration-150 sm:h-11 sm:w-11 sm:text-[15px] ${cellClass(row, col)}`}
                      >
                        {row * col}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-center text-sm text-navy-500">
            The gold row and column meet at your fact. Notice the matching facts across the
            diagonal — {selected.row} × {selected.col} and {selected.col} × {selected.row} are
            the same!
          </p>
        </div>
      </section>

      {/* Practice mode ------------------------------------------------------ */}
      <section className="card animate-fade-up px-6 py-6 sm:px-8" style={{ animationDelay: '120ms' }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="section-title">Multiplication practice</h3>
            <p className="mt-1 text-sm text-navy-500">
              {questionCount} facts · type your answer · +{COINS_PER_FIRST_TRY} Valor Coins
              per first-try correct (up to {coinSessionCap})
            </p>
          </div>
          {practicing && (
            <span className="flex flex-wrap items-center gap-2">
              <SavedIndicator restored={restoredSession} status={saveStatus} />
              <span className="pill bg-gold-50 text-gold-700 ring-gold-300">
                <IconSparkle className="h-3.5 w-3.5" />
                Streak: {streak}
                {bestStreak > 1 ? ` · best ${bestStreak}` : ''}
              </span>
            </span>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Choose a times table">
          <button
            type="button"
            onClick={() => setTableChoice('mixed')}
            aria-pressed={tableChoice === 'mixed'}
            className={`chip-filter min-h-[44px] px-4 ${
              tableChoice === 'mixed'
                ? 'bg-navy-900 text-white shadow-soft'
                : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
            }`}
          >
            Mixed
          </button>
          {TABLES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTableChoice(t)}
              aria-pressed={tableChoice === t}
              className={`chip-filter min-h-[44px] px-4 ${
                tableChoice === t
                  ? 'bg-navy-900 text-white shadow-soft'
                  : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
              }`}
            >
              {t}s
            </button>
          ))}
        </div>

        {!practicing && !finished && (
          <button type="button" onClick={startPractice} className="btn-primary mt-6 px-7 py-3.5 text-base">
            Start {tableChoice === 'mixed' ? 'mixed' : `${tableChoice}s`} practice
            <IconArrowRight className="h-5 w-5" />
          </button>
        )}

        {practicing && current && (
          <div aria-live="polite">
            <div className="mt-6">
              <div className="flex items-center justify-between text-sm font-semibold text-navy-600">
                <span>
                  Fact {index + 1} of {facts.length}
                </span>
                <span>{correctCount} correct</span>
              </div>
              <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-navy-50 ring-1 ring-inset ring-navy-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500 transition-all duration-500"
                  style={{ width: `${((index + (feedback?.kind === 'correct' || feedback?.kind === 'missed' ? 1 : 0)) / facts.length) * 100}%` }}
                />
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-4">
              <p className="font-display text-5xl font-bold tracking-tight text-navy-900 sm:text-6xl">
                {current.a} × {current.b} =
              </p>
              <input
                ref={answerInputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    if (feedback?.kind === 'correct' || feedback?.kind === 'missed') next();
                    else check();
                  }
                }}
                inputMode="numeric"
                autoComplete="off"
                placeholder="?"
                aria-label={`Answer for ${current.a} times ${current.b}`}
                disabled={feedback?.kind === 'correct' || feedback?.kind === 'missed'}
                className={`input mt-0 min-h-[72px] w-36 rounded-3xl px-4 text-center font-display text-4xl font-bold disabled:opacity-70 ${
                  feedback?.kind === 'wrong' || feedback?.kind === 'missed'
                    ? 'border-rose-400 bg-rose-50 text-rose-800'
                    : ''
                }`}
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <AskTeacher
                voiceURI={voiceURI}
                context={{
                  parentId: userId,
                  studentId,
                  studentName,
                  skill: evidenceSkill,
                  lesson: evidenceSkill ? generateLesson(evidenceSkill, studentName) : null,
                  question: {
                    id: `mult-${current.a}x${current.b}`,
                    prompt: `What is ${current.a} × ${current.b}?`,
                    kind: 'number',
                    answer: String(current.a * current.b),
                    numericAnswer: current.a * current.b,
                    hint: `Skip-count by ${current.b}, ${current.a} times — or draw ${current.a} groups of ${current.b}.`,
                    explanation: `${current.a} × ${current.b} means ${current.a} groups of ${current.b}.`,
                  } satisfies PracticeQuestion,
                  mode: 'multiplication',
                  attempts,
                  completed: feedback?.kind === 'correct',
                }}
              />
              {speechSupported && (
                <button
                  type="button"
                  onClick={speaking === 'question' ? stopVoice : speakQuestion}
                  className="btn-ghost min-h-[52px] px-6 py-3 text-base"
                  aria-label="Hear this multiplication question read aloud"
                >
                  {speaking === 'question' ? (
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
            </div>

            {feedback && (
              <div
                role="status"
                className={`mt-6 rounded-3xl border px-5 py-4 text-[16px] font-medium leading-relaxed ${
                  feedback.kind === 'correct'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : feedback.kind === 'missed'
                      ? 'border-sky-200 bg-sky-50 text-sky-900'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                }`}
              >
                {feedback.message}
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              {questionCompleted ? (
                <button
                  ref={nextButtonRef}
                  type="button"
                  onClick={next}
                  className="btn-primary min-h-[64px] w-full px-10 py-4 text-xl focus:outline-none focus:ring-4 focus:ring-gold-300 sm:w-auto"
                >
                  {index + 1 >= facts.length ? 'See my results →' : 'Next question →'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={check}
                  disabled={!input.trim()}
                  className="btn-primary min-h-[64px] w-full px-10 py-4 text-xl focus:outline-none focus:ring-4 focus:ring-gold-300 disabled:shadow-none sm:w-auto"
                >
                  <IconCheck className="h-6 w-6" />
                  {feedback?.kind === 'wrong' ? 'Try again — submit answer' : 'Submit answer'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBoard((v) => !v)}
                aria-pressed={showBoard}
                className="btn-ghost px-6 py-3.5 text-base"
              >
                {showBoard ? 'Hide drawing board' : '✏️ Drawing board'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      'Start over with new facts? The saved answers for this practice set will be cleared.',
                    )
                  ) {
                    startPractice();
                  }
                }}
                className="btn-ghost px-6 py-3.5 text-base"
              >
                Start over
              </button>
            </div>

            {showBoard && (
              <div className="mt-6">
                <DrawingBoard
                  key={`mult-${index}`}
                  suggestedGroups={current.a}
                  groupHint={`Stamp ${current.a} groups, then put ${current.b} dots in each group to find ${current.a} × ${current.b}.`}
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
          </div>
        )}

        {finished && (
          <div className="mt-6 rounded-3xl border border-gold-200 bg-gold-50 px-6 py-6 text-center">
            <p className="font-display text-5xl font-bold tracking-tight text-navy-900">
              {correctCount}
              <span className="text-gold-600">/{facts.length}</span>
            </p>
            <p className="mt-2 text-lg text-navy-700">
              {correctCount >= 9
                ? `Strong, steady recall, ${studentName}. These facts are becoming secure.`
                : correctCount >= 7
                  ? `Solid practice, ${studentName}. Most of these facts are secure.`
                  : `You stayed with it, ${studentName}. Regular practice will make these facts easier to recall.`}
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <span className="pill bg-white text-navy-700 ring-navy-100">
                Best streak: {bestStreak}
              </span>
              <span className="pill bg-white text-navy-700 ring-navy-100">
                {firstTryCorrect} first-try
              </span>
              {coinsEarned > 0 && (
                <span className="pill bg-white text-gold-700 ring-gold-300">
                  <ValorCoin className="h-4 w-4" /> +{coinsEarned} Valor Coins
                </span>
              )}
            </div>
            {answerLog.some(e=>!e.correct) && (
              <div className="mt-5 text-left">
                <h3 className="font-display text-xl font-semibold text-navy-900">{isStudentPortal ? 'Facts to review with your parent' : 'Review together — missed facts'}</h3>
                <p className="mt-1 text-[15px] text-navy-600">Read-only review — answers cannot be changed here. Retaking starts fresh facts.</p>
                <ul className="mt-3 space-y-2">
                  {answerLog.filter(e=>!e.correct).map(e=>(
                    <li key={e.index} className="rounded-2xl border border-rose-100 bg-rose-50/60 px-5 py-3 text-[16px] text-navy-800">
                      {e.a} × {e.b} — {studentName} answered <strong>{e.given||'(blank)'}</strong>
                      {!isStudentPortal && <> · Correct answer: <strong>{e.a*e.b}</strong></>}
                    </li>))}
                </ul>
              </div>
            )}
            {gradePosted && (
              <p className="mt-4 font-semibold text-emerald-700">
                ✓ {gradePosted}. {isStudentPortal ? 'Ask your parent to mark mastery when you are ready.' : 'Grades post automatically — you decide mastery.'}
              </p>
            )}
            {sentDrawings.length > 0 && (
              <div className="mt-6 text-left">
                <p className="mb-3 font-display text-lg font-semibold text-navy-900">
                  🎨 Drawings sent with answers ({sentDrawings.length})
                </p>
                <DrawingGallery drawings={sentDrawings} studentName={studentName} />
              </div>
            )}
            <button type="button" onClick={startPractice} className="btn-primary mt-6 px-7 py-3.5 text-base">
              Practice again
              <IconArrowRight className="h-5 w-5" />
            </button>
          </div>
        )}
      </section>

      {/* Floating Ask the Teacher lives in Layout (always visible here). */}
    </div>
  );
}
