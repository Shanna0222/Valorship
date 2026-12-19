import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePortal } from '../context/PortalContext';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import SetupNotice from '../components/SetupNotice';
import DrawingBoard from '../components/teacher/DrawingBoard';
import Notepad from '../components/teacher/Notepad';
import MultiplicationTab from '../components/teacher/MultiplicationTab';
import LessonVisual from '../components/teacher/LessonVisual';
import FridayTest from '../components/teacher/FridayTest';
import AskTeacher from '../components/teacher/AskTeacher';
import SavedIndicator from '../components/teacher/SavedIndicator';
import {
  autosaveKey,
  clearAutosave,
  listAutosaveKeys,
  loadAutosave,
  pruneExpiredAutosaves,
  saveAutosave,
  saveAutosaveDetailed,
  type AutosaveStatus,
} from '../lib/autosave';
import RecentTeacherQuestions from '../components/RecentTeacherQuestions';
import { DrawingGallery, NoteGallery } from '../components/AnswerDrawings';
import {
  NO_DRAWING,
  archiveDrawings,
  insertPracticeSessions,
  makeDrawingRecord,
  type AnswerDrawing,
  type AnswerNote,
  type SelectedDrawing,
} from '../lib/drawings';
import BreakBanner from '../components/BreakBanner';
import { breakForStudent, fetchBreaks, formatResumeDate, type SchoolBreak } from '../lib/breaks';
import {
  Avatar,
  CoinToast,
  EmptyState,
  IconArrowRight,
  IconBook,
  IconCheck,
  IconPrinter,
  IconSpeaker,
  IconStop,
  IconSparkle,
  IconStudents,
  IconTeacher,
  LoadingState,
  ValorCoin,
} from '../components/ui';
import { COIN_AWARDS, awardCoins } from '../lib/rewards';
import { postGrades } from '../lib/gradebook';
import {
  TEACHER_VOICE_PROFILES,
  deviceHasMaleVoice,
  getCurrentVoiceName,
  getEnglishVoices,
  onCurrentVoiceChanged,
  resolveVoice,
  isSpeechSupported,
  loadAutoRead,
  loadVoiceURI,
  onVoicesChanged,
  saveAutoRead,
  saveVoiceURI,
  speak,
  stopSpeaking,
  voiceGender,
  voiceLabel,
} from '../lib/speech';
import { normalizeGrade, recommendQueue } from '../lib/teacher';
import { parseSubjectParam, restoreAllowed } from '../lib/teacherSelection';
import {
  doneSkillIdsToday,
  fetchDoneToday,
  fetchPassedSkillIds,
  type DoneTodayMap,
} from '../lib/todayDone';
import {
  fetchLatestLessonProgress,
  fetchLessonProgress,
  saveLessonProgress,
} from '../lib/lessonProgress';
import { generateLesson, getTaughtFacts } from '../lib/lessons';
import { calmClearClass, syncCalmClear, useCalmClear } from '../lib/calmClear';
import { BreakButton, VisualSchedule } from '../components/CalmClear';
import { createRecommendation } from '../lib/recommendations';
import {
  checkAnswer,
  generatePracticeSet,
  practiceCountForSkill,
  scrubAnswerFromText,
  type PracticeQuestion,
} from '../lib/practice';
import {
  SUBJECTS,
  SUBJECT_META,
  subjectsForGrade,
  type GradebookEntry,
  type MasteryLevel,
  type PracticeSession,
  type Skill,
  type StudentSkill,
  type Subject,
} from '../lib/types';

/* ---------------------------------------------------------------------------
   AI Teacher + student workbook.
   The teacher recommends the next skill, teaches a short lesson, then the
   student practices in their workbook and types/selects answers with
   instant feedback. The teacher posts the grade to the gradebook
   automatically; mastery still requires the parent's explicit approval.
--------------------------------------------------------------------------- */

/* Question count scales by grade (K–2: 8, 3–5: 10, 6–8: 15, 9–12: 20);
   coin cap scales with it (+2 per first-try correct). */
const COINS_PER_FIRST_TRY = 2;

type Phase = 'lesson' | 'practice' | 'results';
/* Anti-cheat (Dec 18): a wrong answer is marked wrong and retried with a
   hint; after the last try the question is 'missed' and we move on — the
   correct choice is never lit up green and the answer is never stated. */
type Feedback = {
  kind: 'correct' | 'wrong' | 'missed';
  message: string;
  /** The student's own wrong pick, so only that choice is marked wrong. */
  given?: string;
} | null;

/** In-progress workbook session snapshot (autosaved on every change). */
interface WorkbookSave {
  skillId: string;
  subject: Subject;
  questions: PracticeQuestion[];
  qIndex: number;
  input: string;
  selectedChoice: string | null;
  attempts: number;
  feedback: Feedback;
  firstTryCorrect: number;
  correctCount: number;
  /** Drawing selected for the current question + drawings already sent. */
  currentDrawing?: SelectedDrawing;
  sentDrawings?: AnswerDrawing[];
  /** 📝 Notepad text per question index + pages already sent. */
  notepadByQuestion?: Record<number, string>;
  sentNotes?: AnswerNote[];
  showNotepad?: boolean;
  answerLog?: {questionIndex:number;prompt:string;given:string;correct:boolean}[];
}

/** Lesson progress snapshot: where she left off, guided answers, done state. */
interface LessonSave {
  skillId: string;
  subject: Subject;
  guidedState: Record<number, 'hint' | 'how'>;
  status: 'in-progress' | 'done';
  scrollY: number;
  updatedAt: string;
}

const SUBJECT_DOTS: Record<Subject, string> = Object.fromEntries(
  SUBJECTS.map((s) => [s, SUBJECT_META[s].dot]),
) as Record<Subject, string>;

const LEVEL_PILLS: Record<MasteryLevel, string> = {
  'Not Introduced': 'bg-navy-50 text-navy-500 ring-navy-200',
  Learning: 'bg-sky-50 text-sky-700 ring-sky-200',
  Practicing: 'bg-amber-50 text-amber-700 ring-amber-200',
  'Near Mastery': 'bg-gold-50 text-gold-700 ring-gold-300',
  Mastered: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

/* Teacher feedback voice: warm, patient, professional, calm.
   Celebrate effort and careful thinking, not just correct answers.
   See docs/teacher-voice.md. */
const TEACHER_FEEDBACK = [
  'That is correct. You worked through it carefully.',
  'Yes, that is right. Your thinking was sound.',
  'Correct. Notice how the explanation matches the way you solved it.',
  'That is right. Steady, careful work.',
  'Correct. You stayed with it and reasoned it through.',
];

/* P5 low-score insight: one flagged skill (or subject, from gradebook). */
interface LowScoreInsight {
  key: string;
  skill: Skill | null;
  subject: Subject;
  scorePct: number;
  label: string;
  lowAttempts: number;
  gradeNote: string | null;
}

const INSIGHT_DISMISS_KEY = 'valorship-dismissed-insights';

function loadDismissedInsights(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(INSIGHT_DISMISS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Open a clean, printable worksheet (with answer lines) in a new window. */
function printWorksheet(
  skill: Skill,
  studentName: string,
  questions: PracticeQuestion[],
) {
  const win = window.open('', '_blank');
  if (!win) return;
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  const items = questions
    .map((question, i) => {
      const passage = question.passage
        ? `<div class="passage">${escapeHtml(question.passage)}</div>`
        : '';
      const choices = question.choices
        ? `<div class="choices">${question.choices
            .map((c) => `<span>○ ${escapeHtml(c)}</span>`)
            .join('')}</div>`
        : '<div class="answer-line"></div>';
      return `<li>${passage}<div class="prompt">${escapeHtml(question.prompt)}</div>${choices}</li>`;
      void i;
    })
    .join('');
  win.document.write(`<!doctype html>
<html><head><title>Valorship Workbook — ${escapeHtml(skill.name)}</title>
<style>
  body { font-family: Georgia, serif; color: #0a1830; margin: 48px; }
  header { border-bottom: 3px solid #d3a13d; padding-bottom: 12px; margin-bottom: 20px; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  .meta { font-size: 14px; color: #35598c; }
  ol { font-size: 17px; line-height: 1.5; }
  li { margin-bottom: 26px; page-break-inside: avoid; }
  .passage { background: #faf6ec; border: 1px solid #ecd39c; border-radius: 10px; padding: 12px 16px; margin-bottom: 10px; font-size: 16px; }
  .prompt { white-space: pre-wrap; margin-bottom: 8px; }
  .choices { display: flex; flex-wrap: wrap; gap: 10px 28px; font-size: 16px; }
  .answer-line { border-bottom: 2px solid #84a1c9; height: 34px; width: 60%; }
  footer { margin-top: 32px; font-size: 12px; color: #5578ab; text-align: center; }
</style></head><body>
<header>
  <h1>Valorship Workbook</h1>
  <div class="meta">${escapeHtml(studentName)} · ${escapeHtml(skill.subject)} · ${escapeHtml(skill.name)}${skill.skill_code ? ` (${escapeHtml(skill.skill_code)})` : ''} · ${today}</div>
</header>
<ol>${items}</ol>
<footer>Valorship — Learning With Purpose · Parent approves mastery</footer>
</body></html>`);
  win.document.close();
  win.focus();
  win.print();
}

export default function Teacher() {
  const { user, configured } = useAuth();
  const { isStudentPortal } = usePortal();
  const [searchParams] = useSearchParams();
  const { students, loading: studentsLoading, reload: reloadStudents, selectedStudent, selectStudent } = useStudents();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [studentSkills, setStudentSkills] = useState<StudentSkill[]>([]);
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [sessionsNote, setSessionsNote] = useState<string | null>(null);
  const [subject, setSubject] = useState<Subject>(
    () => parseSubjectParam(searchParams.get('subject')) ?? 'Math',
  );
  const [pickedSkillId, setPickedSkillId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coinToast, setCoinToast] = useState<{ amount: number; message: string } | null>(null);
  const [tab, setTab] = useState<'teacher' | 'multiplication' | 'friday'>(() => {
    const fromUrl = searchParams.get('tab');
    return fromUrl === 'multiplication' || fromUrl === 'friday' ? fromUrl : 'teacher';
  });
  const [breaks, setBreaks] = useState<SchoolBreak[]>([]);
  const [fridayOverride, setFridayOverride] = useState(false);
  const [guidedState, setGuidedState] = useState<Record<number, 'hint' | 'how'>>({});
  // Teacher voice (read-aloud) ----------------------------------------------
  const [autoRead, setAutoRead] = useState<boolean>(() => loadAutoRead());
  const [voiceURI, setVoiceURI] = useState<string | null>(() => loadVoiceURI());
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getEnglishVoices());
  const [speaking, setSpeaking] = useState<'lesson' | 'question' | 'feedback' | 'voice-test' | null>(null);
  const speechSupported = isSpeechSupported();
  // Auto-read dedupe: a lesson/question auto-reads at most ONCE per
  // student+skill+exact-text per visit. Restarting mid-sentence when
  // data loads reshuffle the queue was glitching the voice (Dec 16).
  const autoLessonKeysRef = useRef<Set<string>>(new Set());
  const autoQuestionKeysRef = useRef<Set<string>>(new Set());
  const startedLessonSkillRef = useRef<string | null>(null);
  const voiceURIRef = useRef<string | null>(voiceURI);
  voiceURIRef.current = voiceURI;
  const [nowSpeakingVoice, setNowSpeakingVoice] = useState<string | null>(() => getCurrentVoiceName());
  useEffect(() => onCurrentVoiceChanged(setNowSpeakingVoice), []);
  const [showBoard, setShowBoard] = useState(false);
  const [showNotepad, setShowNotepad] = useState(false);
  // Focus mode (Dec 17): lesson/practice show only the work + its tools.
  // Everything else lives behind More / Change subject / collapsed sections.
  const [showMore, setShowMore] = useState(false);
  const [showSubjects, setShowSubjects] = useState(false);
  const [showLessonBoard, setShowLessonBoard] = useState(false);

  // Practice session state ---------------------------------------------------
  const [phase, setPhase] = useState<Phase>('lesson');
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [input, setInput] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [firstTryCorrect, setFirstTryCorrect] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [coinsEarned, setCoinsEarned] = useState(0);
  const [saveNote, setSaveNote] = useState<string | null>(null);
  const [gradePosted, setGradePosted] = useState<string | null>(null);
  const [savingLevel, setSavingLevel] = useState(false);
  const [masteredNow, setMasteredNow] = useState(false);
  const [recommendationNote, setRecommendationNote] = useState<string | null>(null);
  const [currentDrawing, setCurrentDrawing] = useState<SelectedDrawing>(NO_DRAWING);
  const [sentDrawings, setSentDrawings] = useState<AnswerDrawing[]>([]);
  // 📝 Notepad (all grades): typed work per question, sent with answers.
  const [notepadByQuestion, setNotepadByQuestion] = useState<Record<number, string>>({});
  const [sentNotes, setSentNotes] = useState<AnswerNote[]>([]);
  const [answerLog, setAnswerLog] = useState<{questionIndex:number;prompt:string;given:string;correct:boolean}[]>([]);
  // P5 insight data: last 14 days of practice + gradebook for this student.
  const [insightSessions, setInsightSessions] = useState<PracticeSession[]>([]);
  const [insightGrades, setInsightGrades] = useState<GradebookEntry[]>([]);
  const [insightsLoaded, setInsightsLoaded] = useState(false);
  const [dismissedInsights, setDismissedInsights] = useState<Set<string>>(loadDismissedInsights);
  const appliedSkillParamRef = useRef<string | null>(null);
  // Explicit selection wins over reopen-restore (Dec 17: tapping
  // Reading bounced back to saved Math division). Set by any in-page
  // subject/skill click; restore effects + their async callbacks
  // check it before pinning a saved lesson/practice.
  const userChoseInPageRef = useRef(false);
  const appliedSubjectParamRef = useRef<string | null>(searchParams.get('subject'));
  const appliedTabParamRef = useRef<string | null>(searchParams.get('tab'));
  const finishedRef = useRef(false);
  // Autosave guards: which student+skill the live practice session belongs
  // to (so a student switch never saves one child's answers under another),
  // and which student we have already restore-checked on this mount.
  const [sessionOwner, setSessionOwner] = useState<{ studentId: string; skillId: string; subject: Subject } | null>(null);
  const restoredForRef = useRef<string | null>(null);
  const [guidedLoadedFor, setGuidedLoadedFor] = useState<string | null>(null);
  const [lessonStatus, setLessonStatus] = useState<'in-progress' | 'done'>('in-progress');
  const [lessonRestored, setLessonRestored] = useState(false);
  const lessonRestoredForRef = useRef<string | null>(null);
  const scrollRestoredRef = useRef<string | null>(null);
  const [restoredSession, setRestoredSession] = useState(false);
  // Truthful save state: 'Saved ✓' shows only after a verified write.
  const [saveStatus, setSaveStatus] = useState<AutosaveStatus>('saved');
  // Subjects finished today stay done today (Dec 17): queue excludes
  // today's completed skills, subject chips show ✓, banner explains.
  const [doneToday, setDoneToday] = useState<DoneTodayMap>(new Map());
  // Skills whose latest practice score passed (>=80%): queue advances to
  // the next skill instead of reassigning the passed lesson. Passing is
  // not mastery — parent approval still decides that.
  const [passedSkillIds, setPassedSkillIds] = useState<Set<string>>(new Set());
  const reloadDoneToday = useCallback(() => {
    if (!selectedStudent) return;
    fetchDoneToday(selectedStudent).then(setDoneToday);
    fetchPassedSkillIds(selectedStudent).then(setPassedSkillIds);
  }, [selectedStudent]);
  useEffect(() => {
    reloadDoneToday();
  }, [reloadDoneToday]);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const answerInputRef = useRef<HTMLInputElement>(null);

  const student = students.find((s) => s.id === selectedStudent);
  const calm = useCalmClear(selectedStudent);
  useEffect(() => { if (student) syncCalmClear(student.id, student.calm_clear); }, [student?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const activeBreak = student ? breakForStudent(breaks, student.id) : null;
  const studentName = student?.first_name ?? 'Student';
  const gradeBand = normalizeGrade(student?.grade_level);

  useEffect(() => {
    const refreshVoices = () => setVoices(getEnglishVoices());
    refreshVoices();
    return onVoicesChanged(refreshVoices);
  }, []);

  // Never keep talking after leaving the page.
  useEffect(() => () => stopSpeaking(), []);

  // Global student switch (top bar / Students page) resets the lesson.
  const prevStudentRef = useRef(selectedStudent);
  useEffect(() => {
    if (prevStudentRef.current && prevStudentRef.current !== selectedStudent) {
      setPickedSkillId(null);
      setSearch('');
      stopSpeaking();
      // Clear the previous child's session from the screen (their autosave
      // stays in storage) and allow the restore check for the new student.
      resetToLesson();
      restoredForRef.current = null;
      lessonRestoredForRef.current = null;
      userChoseInPageRef.current = false;
    }
    prevStudentRef.current = selectedStudent;
    // resetToLesson is a stable-enough local reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudent]);

  // Skill catalog, fetched once.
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

  const reloadSessions = useCallback(async () => {
    if (!supabase || !user || !selectedStudent) {
      setSessions([]);
      return;
    }
    const { data, error: err } = await supabase
      .from('practice_sessions')
      .select('*')
      .eq('student_id', selectedStudent)
      .order('created_at', { ascending: false })
      .limit(8);
    if (err) {
      // Table may not exist until schema-teacher.sql is run — stay friendly.
      setSessions([]);
      setSessionsNote(
        'Practice history will appear here once supabase/schema-teacher.sql has been run in your Supabase SQL editor.',
      );
      return;
    }
    setSessionsNote(null);
    setSessions((data as PracticeSession[]) ?? []);
  }, [user, selectedStudent]);

  const reloadInsights = useCallback(async () => {
    if (!supabase || !user || !selectedStudent) {
      setInsightSessions([]);
      setInsightGrades([]);
      setInsightsLoaded(false);
      return;
    }
    const since = new Date(Date.now() - 14 * 86_400_000).toISOString();
    const [sessionsRes, gradesRes] = await Promise.all([
      supabase
        .from('practice_sessions')
        .select('*')
        .eq('student_id', selectedStudent)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('gradebook_entries')
        .select('*')
        .eq('student_id', selectedStudent)
        .gte('date', since.slice(0, 10))
        .order('date', { ascending: false })
        .limit(100),
    ]);
    setInsightSessions(sessionsRes.error ? [] : ((sessionsRes.data as PracticeSession[]) ?? []));
    setInsightGrades(gradesRes.error ? [] : ((gradesRes.data as GradebookEntry[]) ?? []));
    setInsightsLoaded(true);
  }, [user, selectedStudent]);

  useEffect(() => {
    reloadStudentSkills();
    reloadSessions();
    reloadInsights();
    fetchBreaks().then(({ breaks: loaded }) => setBreaks(loaded));
  }, [reloadStudentSkills, reloadSessions, reloadInsights]);

  const skillById = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);

  // Deep link: ?skill=<skill_id> (e.g. from Areas Needing Practice) selects
  // that skill and its subject once the catalog has loaded.
  useEffect(() => {
    const skillParam = searchParams.get('skill');
    if (!skillParam || appliedSkillParamRef.current === skillParam) return;
    const skill = skillById.get(skillParam);
    if (!skill) return;
    appliedSkillParamRef.current = skillParam;
    setTab('teacher');
    setSubject(skill.subject);
    setPickedSkillId(skill.id);
    setSearch('');
    resetToLesson();
    // resetToLesson is a stable-enough local reset; guard ref prevents loops.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, skillById]);

  // Explicit ?subject= / ?tab= link clicked while already on /teacher
  // (component stays mounted, useState initializers don't re-run):
  // apply it and block any pending restore from overriding it.
  useEffect(() => {
    const subjectParam = searchParams.get('subject');
    if (subjectParam !== appliedSubjectParamRef.current) {
      appliedSubjectParamRef.current = subjectParam;
      const explicit = parseSubjectParam(subjectParam);
      if (explicit && !searchParams.get('skill')) {
        userChoseInPageRef.current = true;
        setTab('teacher');
        setSubject(explicit);
        setPickedSkillId(null);
        setSearch('');
        resetToLesson();
      }
    }
    const tabParam = searchParams.get('tab');
    if (tabParam !== appliedTabParamRef.current) {
      appliedTabParamRef.current = tabParam;
      if (tabParam === 'multiplication' || tabParam === 'friday') setTab(tabParam);
      else if (!tabParam) setTab('teacher');
    }
    // resetToLesson is a stable-enough local reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const queue = useMemo(
    () =>
      recommendQueue(
        skills,
        studentSkills,
        subject,
        gradeBand,
        5,
        new Set([...doneSkillIdsToday(doneToday), ...passedSkillIds]),
      ),
    [skills, studentSkills, subject, gradeBand, doneToday, passedSkillIds],
  );
  const subjectDoneToday = doneToday.get(subject);

  const activeSkill: Skill | null = useMemo(() => {
    if (pickedSkillId) return skillById.get(pickedSkillId) ?? queue[0]?.skill ?? null;
    return queue[0]?.skill ?? null;
  }, [pickedSkillId, skillById, queue]);

  const activeLevel: MasteryLevel =
    studentSkills.find((ss) => ss.skill_id === activeSkill?.id)?.level ?? 'Not Introduced';

  const lesson = useMemo(
    () => (activeSkill ? generateLesson(activeSkill, studentName) : null),
    [activeSkill, studentName],
  );

  // Lesson progress autosaves per student+skill: guided hint/answer
  // reveals, in-progress vs done, and scroll position. Before Dec 16
  // only guided reveals saved and reopening defaulted to Math queue[0],
  // so the lesson Rhea was on (Social Studies map) simply vanished.
  useEffect(() => {
    if (!selectedStudent || !activeSkill) return;
    const key = autosaveKey('lesson', selectedStudent, activeSkill.id);
    setGuidedLoadedFor(key);
    const save = loadAutosave<LessonSave>(key);
    // Legacy guided-only saves from before lesson progress existed.
    const legacy = loadAutosave<Record<number, string>>(
      autosaveKey('guided', selectedStudent, activeSkill.id),
    );
    // Anti-cheat migration: old saves could hold 'answer' (answer shown);
    // downgrade those to 'how' so a restored lesson never shows an answer.
    const cleanGuided = (g: Record<number, string> | null | undefined) =>
      Object.fromEntries(
        Object.entries(g ?? {}).map(([k, v]) => [k, v === 'hint' ? 'hint' : 'how']),
      ) as Record<number, 'hint' | 'how'>;
    setGuidedState(cleanGuided(save?.guidedState ?? legacy));
    setLessonStatus(save?.status ?? 'in-progress');
    // Cross-device merge: if Supabase has a newer copy of this lesson's
    // progress (finished on another device), it wins over the device copy.
    let cancelled = false;
    fetchLessonProgress(selectedStudent, activeSkill.id).then((remote) => {
      if (cancelled || !remote) return;
      if (save && remote.updatedAt <= save.updatedAt) return;
      setGuidedState(cleanGuided(remote.guidedState));
      setLessonStatus(remote.status);
      saveAutosave(key, {
        skillId: activeSkill.id,
        subject: activeSkill.subject,
        guidedState: cleanGuided(remote.guidedState),
        status: remote.status,
        scrollY: remote.scrollY,
        updatedAt: remote.updatedAt,
      } satisfies LessonSave);
    });
    // Restore scroll once per skill per mount, only in lesson phase.
    if (save && save.scrollY > 200 && scrollRestoredRef.current !== key) {
      scrollRestoredRef.current = key;
      window.setTimeout(() => window.scrollTo({ top: save.scrollY }), 350);
    }
    return () => {
      cancelled = true;
    };
  }, [selectedStudent, activeSkill?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Persist lesson progress on every guided change / status change, and
  // remember this as the student's current lesson for reopen-restore.
  useEffect(() => {
    if (!selectedStudent || !activeSkill || phase !== 'lesson') return;
    const key = autosaveKey('lesson', selectedStudent, activeSkill.id);
    if (guidedLoadedFor !== key) return; // never overwrite pre-restore
    const existing = loadAutosave<LessonSave>(key);
    const save: LessonSave = {
      skillId: activeSkill.id,
      subject: activeSkill.subject,
      guidedState,
      status: lessonStatus,
      scrollY: existing?.scrollY ?? 0,
      updatedAt: new Date().toISOString(),
    };
    setSaveStatus(saveAutosaveDetailed(key, save));
    saveAutosave(autosaveKey('lesson-last', selectedStudent), activeSkill.id);
    if (Object.keys(guidedState).length > 0) {
      saveAutosave(autosaveKey('guided', selectedStudent, activeSkill.id), guidedState);
    }
    // Mirror to Supabase (debounced) so lesson progress + "done today"
    // follow her across devices; no-op until schema-lesson-progress.sql.
    if (user) {
      const timer = window.setTimeout(() => {
        saveLessonProgress({
          parentId: user.id,
          studentId: selectedStudent,
          skillId: activeSkill.id,
          subject: activeSkill.subject,
          guidedState,
          status: lessonStatus,
          scrollY: save.scrollY,
          updatedAt: save.updatedAt,
        });
      }, 800);
      return () => window.clearTimeout(timer);
    }
  }, [guidedState, lessonStatus, guidedLoadedFor, selectedStudent, activeSkill, phase, user]);

  // Save scroll position (throttled) while reading the lesson.
  useEffect(() => {
    if (!selectedStudent || !activeSkill || phase !== 'lesson') return;
    const key = autosaveKey('lesson', selectedStudent, activeSkill.id);
    if (guidedLoadedFor !== key) return;
    let timer: number | null = null;
    const onScroll = () => {
      if (timer !== null) return;
      timer = window.setTimeout(() => {
        timer = null;
        const existing = loadAutosave<LessonSave>(key);
        if (!existing) return;
        saveAutosave(key, { ...existing, scrollY: window.scrollY });
      }, 400);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [selectedStudent, activeSkill, phase, guidedLoadedFor]);

  // Reopen-restore: put her back on the lesson she left, unless a
  // workbook practice session is waiting (that restore wins) or she
  // explicitly chose a subject/skill (?subject=, ?skill=, or a click)
  // — explicit selection always wins (Dec 17 Reading→division bug).
  useEffect(() => {
    if (!selectedStudent || skills.length === 0) return;
    if (lessonRestoredForRef.current === selectedStudent) return;
    lessonRestoredForRef.current = selectedStudent;
    if (userChoseInPageRef.current) return;
    if (searchParams.get('skill')) return;
    const explicitSubject = parseSubjectParam(searchParams.get('subject'));
    // Defer to workbook restore only if a saved practice is actually
    // allowed to pin (same explicit subject/skill) — a Math save must
    // not suppress restoring her Reading lesson either.
    const workbookWillPin = listAutosaveKeys('workbook', selectedStudent).some((key) => {
      const save = loadAutosave<WorkbookSave>(key);
      return !!save && restoreAllowed(
        { explicitSubject, explicitSkillId: null, userChoseInPage: userChoseInPageRef.current },
        save.subject, save.skillId,
      );
    });
    if (workbookWillPin) return;
    const lastSkillId = loadAutosave<string>(
      autosaveKey('lesson-last', selectedStudent),
    );
    if (!lastSkillId) {
      // No device pointer (new device/browser): restore the most recent
      // lesson from Supabase instead of defaulting to Math queue[0].
      fetchLatestLessonProgress(selectedStudent).then((remote) => {
        if (!remote) return;
        const skill = skillById.get(remote.skillId);
        if (!skill) return;
        // Re-check at callback time: a click while this was in flight wins.
        if (!restoreAllowed(
          { explicitSubject, explicitSkillId: null, userChoseInPage: userChoseInPageRef.current },
          skill.subject, skill.id,
        )) return;
        setSubject(skill.subject);
        setPickedSkillId(skill.id);
        setLessonRestored(true);
      });
      return;
    }
    const save = loadAutosave<LessonSave>(
      autosaveKey('lesson', selectedStudent, lastSkillId),
    );
    const skill = skillById.get(lastSkillId);
    if (!save || !skill) return;
    if (!restoreAllowed(
      { explicitSubject, explicitSkillId: null, userChoseInPage: userChoseInPageRef.current },
      skill.subject, skill.id,
    )) return;
    setSubject(skill.subject);
    setPickedSkillId(skill.id);
    setLessonRestored(true);
    // skillById/searchParams stable enough; ref guards re-runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudent, skills.length]);

  function markLessonDone() {
    // Pin the skill on screen BEFORE done-today reloads: finishing marks
    // this skill done today, which removes it from the recommendation
    // queue — with no pin, activeSkill silently became queue[0], a
    // totally different lesson in the same subject (Dec 18 Science bug).
    if (activeSkill) setPickedSkillId(activeSkill.id);
    setLessonStatus('done');
    // Write immediately: starting practice flips phase in the same batch,
    // so the persist effect (lesson-phase only) would never see 'done'.
    if (selectedStudent && activeSkill) {
      const key = autosaveKey('lesson', selectedStudent, activeSkill.id);
      const existing = loadAutosave<LessonSave>(key);
      saveAutosave(key, {
        skillId: activeSkill.id,
        subject: activeSkill.subject,
        guidedState,
        status: 'done',
        scrollY: existing?.scrollY ?? 0,
        updatedAt: new Date().toISOString(),
      } satisfies LessonSave);
      saveAutosave(autosaveKey('lesson-last', selectedStudent), activeSkill.id);
      if (user) {
        saveLessonProgress({
          parentId: user.id,
          studentId: selectedStudent,
          skillId: activeSkill.id,
          subject: activeSkill.subject,
          guidedState,
          status: 'done',
          scrollY: existing?.scrollY ?? 0,
          updatedAt: new Date().toISOString(),
        }).then(reloadDoneToday);
      } else {
        reloadDoneToday();
      }
    }
  }

  /** Put a saved workbook session back on screen exactly as it was left. */
  function applyWorkbookSave(save: WorkbookSave) {
    setSessionOwner({ studentId: selectedStudent ?? '', skillId: save.skillId, subject: save.subject });
    setSubject(save.subject);
    setPickedSkillId(save.skillId);
    setQuestions(save.questions.map(q=>({...q,hint:scrubAnswerFromText(q.hint,[q.answer,...(q.accepted??[])])})));
    setQIndex(Math.min(save.qIndex, save.questions.length - 1));
    setInput(save.input);
    setSelectedChoice(save.selectedChoice);
    setAttempts(save.attempts);
    // Anti-cheat migration: old saves could hold a 'revealed' feedback
    // whose message states the answer — scrub it to a no-answer 'missed'.
    setFeedback(
      save.feedback && (save.feedback.kind as string) === 'revealed'
        ? {
            kind: 'missed',
            message:
              "That one needs more practice, so we will move on and come back to this skill. Your parent can review it with you.",
            given: save.selectedChoice ?? save.input,
          }
        : save.feedback,
    );
    setFirstTryCorrect(save.firstTryCorrect);
    setCorrectCount(save.correctCount);
    setCurrentDrawing(save.currentDrawing ?? NO_DRAWING);
    setSentDrawings(save.sentDrawings ?? []);
    setNotepadByQuestion(save.notepadByQuestion ?? {});
    setSentNotes(save.sentNotes ?? []);
    setAnswerLog(save.answerLog ?? []);
    setShowNotepad(save.showNotepad ?? false);
    setCoinsEarned(0);
    setSaveNote(null);
    setGradePosted(null);
    setMasteredNow(false);
    setRecommendationNote(null);
    finishedRef.current = false;
    setRestoredSession(true);
    setPhase('practice');
  }

  // Restore after refresh / student switch: opening /teacher defaults to
  // the LESSON (Dec 17 — Shanna: "where did her actual lessons go" when a
  // saved practice hijacked the page). A saved workbook session pins its
  // skill's lesson on screen with a Resume button showing the question;
  // only an explicit ?practice=1 deep link reopens straight into practice.
  // Autosave is untouched either way.
  useEffect(() => {
    if (!selectedStudent || skills.length === 0) return;
    if (restoredForRef.current === selectedStudent) return;
    restoredForRef.current = selectedStudent;
    pruneExpiredAutosaves();
    const lastSkillId = loadAutosave<string>(autosaveKey('workbook-last', selectedStudent));
    const skillParam = searchParams.get('skill');
    const explicitSubject = parseSubjectParam(searchParams.get('subject'));
    // Pointer first, then scan every workbook save for this student
    // (newest first) — a failed pointer write must not orphan answers.
    const candidateKeys = [
      ...(lastSkillId ? [autosaveKey('workbook', selectedStudent, lastSkillId)] : []),
      ...listAutosaveKeys('workbook', selectedStudent),
    ];
    for (const key of [...new Set(candidateKeys)]) {
      const save = loadAutosave<WorkbookSave>(key);
      if (!save || !Array.isArray(save.questions) || save.questions.length === 0) continue;
      if (!skillById.has(save.skillId)) continue;
      // Explicit ?subject=/?skill=/click wins: a saved Math practice
      // must never pin itself over a Reading lesson she just chose.
      // Same-subject saves still resume.
      if (!restoreAllowed(
        { explicitSubject, explicitSkillId: skillParam, userChoseInPage: userChoseInPageRef.current },
        save.subject, save.skillId,
      )) continue;
      if (searchParams.get('practice') === '1') {
        applyWorkbookSave(save);
      } else {
        // Lesson first: show this skill's lesson; Resume waits in the
        // sticky bar + Practice tab with the saved question number.
        setSubject(save.subject);
        setPickedSkillId(save.skillId);
        setPhase('lesson');
      }
      return;
    }
    // applyWorkbookSave is a local helper; restoredForRef guards re-runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudent, skills.length]);

  // Autosave the live workbook session on EVERY change — typing, selecting,
  // submitting, next question — so a refresh never loses an answer.
  useEffect(() => {
    if (phase !== 'practice' || !selectedStudent) return;
    if (questions.length === 0) return;
    const owner = sessionOwner;
    if (!owner || owner.studentId !== selectedStudent) return;
    const save: WorkbookSave = {
      skillId: owner.skillId,
      subject: owner.subject,
      questions,
      qIndex,
      input,
      selectedChoice,
      attempts,
      feedback,
      firstTryCorrect,
      correctCount,
      currentDrawing,
      sentDrawings,
      notepadByQuestion,
      sentNotes,
      showNotepad,
      answerLog,
    };
    const status = saveAutosaveDetailed(
      autosaveKey('workbook', selectedStudent, owner.skillId),
      save,
    );
    const pointerOk = saveAutosave(
      autosaveKey('workbook-last', selectedStudent),
      owner.skillId,
    );
    setSaveStatus(status === 'failed' && !pointerOk ? 'failed' : status);
  }, [
    phase,
    sessionOwner,
    selectedStudent,
    questions,
    qIndex,
    input,
    selectedChoice,
    attempts,
    feedback,
    firstTryCorrect,
    correctCount,
    currentDrawing,
    sentDrawings,
    notepadByQuestion,
    sentNotes,
    showNotepad,
    answerLog,
  ]);

  // P5: recent low scores (last 14 days, under 85%). Practice is grouped by
  // skill using the most recent try, so a good retry clears the flag;
  // gradebook lows add context, or a subject card when no skill is known.
  const { insights, anyRecentLow } = useMemo(() => {
    if (!insightsLoaded || !selectedStudent) return { insights: [] as LowScoreInsight[], anyRecentLow: false };
    const masteredIds = new Set(
      studentSkills.filter((ss) => ss.level === 'Mastered').map((ss) => ss.skill_id),
    );
    const lowGradeBySubject = new Map<Subject, { entry: GradebookEntry; pct: number }>();
    for (const entry of insightGrades) {
      if (!entry.points_possible || lowGradeBySubject.has(entry.subject)) continue;
      const pct = (Number(entry.score) / Number(entry.points_possible)) * 100;
      if (pct < 85) lowGradeBySubject.set(entry.subject, { entry, pct });
    }
    const bySkill = new Map<string, PracticeSession[]>();
    for (const session of insightSessions) {
      const rows = bySkill.get(session.skill_id) ?? [];
      rows.push(session);
      bySkill.set(session.skill_id, rows);
    }
    const list: LowScoreInsight[] = [];
    bySkill.forEach((rows, skillId) => {
      const latest = rows[0];
      const pct = Number(latest.score_pct);
      if (pct >= 85 || masteredIds.has(skillId)) return;
      const skill = skillById.get(skillId);
      if (!skill) return;
      const grade = lowGradeBySubject.get(skill.subject);
      let gradeNote: string | null = null;
      if (grade) {
        lowGradeBySubject.delete(skill.subject);
        // Skip the auto-posted grade for this same practice set.
        if (!grade.entry.assignment_name.includes(skill.name)) {
          gradeNote = `Gradebook also shows ${Math.round(grade.pct)}% on “${grade.entry.assignment_name}” (${skill.subject}).`;
        }
      }
      list.push({
        key: `${selectedStudent}:${skillId}:${latest.created_at}:${Math.round(pct)}`,
        skill,
        subject: skill.subject,
        scorePct: Math.round(pct),
        label: skill.name,
        lowAttempts: rows.filter((r) => Number(r.score_pct) < 85).length,
        gradeNote,
      });
    });
    lowGradeBySubject.forEach(({ entry, pct }, subject) => {
      list.push({
        key: `${selectedStudent}:gradebook:${subject}:${entry.date}:${entry.assignment_name}`,
        skill: null,
        subject,
        scorePct: Math.round(pct),
        label: entry.assignment_name,
        lowAttempts: 1,
        gradeNote: null,
      });
    });
    const visible = list
      .filter((insight) => !dismissedInsights.has(insight.key))
      .sort((a, b) => a.scorePct - b.scorePct)
      .slice(0, 3);
    return { insights: visible, anyRecentLow: list.length > 0 };
  }, [insightsLoaded, selectedStudent, insightSessions, insightGrades, studentSkills, skillById, dismissedInsights]);

  const positiveInsightKey = `positive:${selectedStudent}:${new Date().toISOString().slice(0, 10)}`;
  const showPositiveInsight =
    insightsLoaded &&
    !anyRecentLow &&
    (insightSessions.length > 0 || insightGrades.length > 0) &&
    !dismissedInsights.has(positiveInsightKey);

  const searchResults = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return [];
    return skills
      .filter((s) => s.subject === subject)
      .filter(
        (s) =>
          s.name.toLowerCase().includes(term) ||
          (s.skill_code ?? '').toLowerCase().includes(term) ||
          (s.domain ?? '').toLowerCase().includes(term),
      )
      .slice(0, 8);
  }, [skills, subject, search]);

  function resetToLesson() {
    stopSpeaking();
    setSpeaking(null);
    setPhase('lesson');
    setQuestions([]);
    setQIndex(0);
    setInput('');
    setSelectedChoice(null);
    setAttempts(0);
    setFeedback(null);
    setFirstTryCorrect(0);
    setCorrectCount(0);
    setCurrentDrawing(NO_DRAWING);
    setSentDrawings([]);
    setNotepadByQuestion({});
    setSentNotes([]);
    setAnswerLog([]);
    setShowNotepad(false);
    setCoinsEarned(0);
    setSaveNote(null);
    setGradePosted(null);
    setMasteredNow(false);
    setRecommendationNote(null);
    finishedRef.current = false;
    // Leaving the practice screen does NOT delete the autosave — it waits
    // behind Resume. Only finishing or Start over clears it.
    setSessionOwner(null);
    setRestoredSession(false);
  }

  function handleStudentChange(studentId: string) {
    selectStudent(studentId);
    setPickedSkillId(null);
    setSearch('');
    resetToLesson();
  }

  function handleSubjectChange(next: Subject) {
    userChoseInPageRef.current = true;
    setSubject(next);
    setPickedSkillId(null);
    setSearch('');
    resetToLesson();
  }

  function pickSkill(skillId: string) {
    userChoseInPageRef.current = true;
    const skill = skillById.get(skillId);
    if (skill) setSubject(skill.subject);
    setPickedSkillId(skillId);
    setSearch('');
    resetToLesson();
  }

  function startPractice() {
    if (activeSkill) {
      markLessonDone();
      beginPractice(activeSkill);
    }
  }

  function beginPractice(skill: Skill, fresh = false) {
    userChoseInPageRef.current = true;
    stopSpeaking();
    setSpeaking(null);
    // New practice session: allow each question one auto-read again.
    autoQuestionKeysRef.current = new Set(
      [...autoQuestionKeysRef.current].filter((k) => !k.includes(`:${skill.id}:`)),
    );
    // Resume the autosaved session for this skill unless explicitly fresh.
    if (!fresh && selectedStudent) {
      const save = loadAutosave<WorkbookSave>(
        autosaveKey('workbook', selectedStudent, skill.id),
      );
      if (save && Array.isArray(save.questions) && save.questions.length > 0) {
        applyWorkbookSave(save);
        return;
      }
    }
    if (fresh && selectedStudent) {
      clearAutosave(autosaveKey('workbook', selectedStudent, skill.id));
      const last = loadAutosave<string>(autosaveKey('workbook-last', selectedStudent));
      if (last === skill.id) clearAutosave(autosaveKey('workbook-last', selectedStudent));
    }
    setSessionOwner({ studentId: selectedStudent ?? '', skillId: skill.id, subject: skill.subject });
    // Pin the skill on screen: without this, activeSkill is queue[0] and a
    // queue reshuffle mid-practice (studentSkills reload) silently stopped
    // autosaving because owner.skillId no longer matched activeSkill.id.
    setPickedSkillId(skill.id);
    setSubject(skill.subject);
    setRestoredSession(false);
    setQuestions(generatePracticeSet(skill));
    setQIndex(0);
    setInput('');
    setSelectedChoice(null);
    setAttempts(0);
    setFeedback(null);
    setFirstTryCorrect(0);
    setCorrectCount(0);
    setCurrentDrawing(NO_DRAWING);
    setSentDrawings([]);
    setNotepadByQuestion({});
    setSentNotes([]);
    setAnswerLog([]);
    setShowNotepad(false);
    setCoinsEarned(0);
    setSaveNote(null);
    setGradePosted(null);
    setMasteredNow(false);
    setRecommendationNote(null);
    finishedRef.current = false;
    setPhase('practice');
  }

  function scrollToTeacherSection(id: string) {
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  /** P5 actions: jump straight to a flagged skill's review lesson or quiz. */
  function reviewSkill(skill: Skill) {
    userChoseInPageRef.current = true;
    setTab('teacher');
    setSubject(skill.subject);
    setPickedSkillId(skill.id);
    setSearch('');
    resetToLesson();
    scrollToTeacherSection('teacher-lesson');
  }

  function quizSkill(skill: Skill) {
    userChoseInPageRef.current = true;
    setTab('teacher');
    setSubject(skill.subject);
    setPickedSkillId(skill.id);
    setSearch('');
    beginPractice(skill, true);
    scrollToTeacherSection('teacher-practice');
  }

  function dismissInsight(key: string) {
    setDismissedInsights((prev) => {
      const next = new Set(prev);
      next.add(key);
      try {
        window.sessionStorage.setItem(INSIGHT_DISMISS_KEY, JSON.stringify([...next]));
      } catch {
        /* session-only dismissal still applies in memory */
      }
      return next;
    });
  }

  const currentQuestion = questions[qIndex];
  const questionCompleted =
    feedback?.kind === 'correct' || feedback?.kind === 'missed';

  // Make the next step obvious: focus "Next question" once answered,
  // and put the cursor in the answer box for each new typed question.
  useEffect(() => {
    if (phase === 'practice' && questionCompleted) {
      nextButtonRef.current?.focus();
    }
  }, [phase, questionCompleted, qIndex]);

  useEffect(() => {
    if (phase === 'practice' && currentQuestion && currentQuestion.kind !== 'choice' && !questionCompleted) {
      answerInputRef.current?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, qIndex]);

  // Drawing-board helper: a ÷ b stamps b sharing circles; a × b stamps a groups.
  const boardGroups = useMemo(() => {
    const prompt = currentQuestion?.prompt ?? '';
    const division = prompt.match(/(\d+)\s*÷\s*(\d+)/);
    if (division) {
      return {
        count: Number(division[2]),
        hint: `Stamp ${division[2]} group circles, then share ${division[1]} dots equally — one at a time — into each circle. The dots in one circle are your answer.`,
      };
    }
    const multiplication = prompt.match(/(\d+)\s*×\s*(\d+)/);
    if (multiplication) {
      return {
        count: Number(multiplication[1]),
        hint: `Stamp ${multiplication[1]} groups, then put ${multiplication[2]} dots in each group and count them all.`,
      };
    }
    return { count: undefined as number | undefined, hint: undefined as string | undefined };
  }, [currentQuestion]);

  function lessonSpeechText(): string {
    return lesson?.speechText ?? '';
  }

  function questionSpeechText(question: PracticeQuestion): string {
    if (question.speakText) return question.speakText;
    const passage = question.passage ? `Read this first. ${question.passage} ` : '';
    const choices = question.choices
      ? ` Your choices are: ${question.choices
          .map((choice, i) => `${String.fromCharCode(65 + i)}. ${choice}`)
          .join('. ')}.`
      : '';
    return `${passage}${question.prompt}${choices}`;
  }

  function textHash(text: string): string {
    let h = 0;
    for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0;
    return `${text.length}:${h}`;
  }
  function lessonAutoKey(): string | null {
    if (!activeSkill) return null;
    const text = lessonSpeechText();
    return text ? `${selectedStudent}:${activeSkill.id}:${textHash(text)}` : null;
  }

  function speakLesson() {
    if (!activeSkill) return;
    // Manual Listen marks this exact lesson as read, so auto-read can
    // never restart it afterwards.
    const key = lessonAutoKey();
    if (key) autoLessonKeysRef.current.add(key);
    startedLessonSkillRef.current = activeSkill.id;
    setSpeaking('lesson');
    speak(lessonSpeechText(), { voiceURI, onEnd: () => setSpeaking(null) });
  }

  function speakQuestion() {
    if (!currentQuestion) return;
    setSpeaking('question');
    speak(questionSpeechText(currentQuestion), {
      voiceURI,
      onEnd: () => setSpeaking(null),
    });
  }

  function stopTeacherVoice() {
    stopSpeaking();
    setSpeaking(null);
  }

  function testTeacherVoice() {
    setSpeaking('voice-test');
    speak(
      `Hello, ${studentName}. I'm your Valorship teacher. We'll take this one step at a time, and I'll explain each idea before asking you to try it.`,
      { voiceURI, onEnd: () => setSpeaking(null) },
    );
  }

  function handleAutoReadToggle(on: boolean) {
    setAutoRead(on);
    saveAutoRead(on);
    if (!on) {
      stopTeacherVoice();
      return;
    }
    // Turning it on counts as the tap browsers want before audio plays.
    if (tab === 'teacher' && phase === 'lesson' && activeSkill) {
      { const k = lessonAutoKey(); if (k) autoLessonKeysRef.current.add(k); }
      speakLesson();
    } else if (tab === 'teacher' && phase === 'practice' && currentQuestion) {
      autoQuestionKeysRef.current.add(`${selectedStudent}:${activeSkill?.id ?? ''}:${qIndex}:${textHash(currentQuestion.prompt)}`);
      speakQuestion();
    }
  }

  // Auto-read: lesson, once per student+skill+exact text. Debounced so
  // the queue settling during data load (activeSkill flipping as skills
  // and studentSkills arrive) cannot start/cancel/restart speech —
  // that restart churn is what sounded like glitching/interference.
  useEffect(() => {
    if (!autoRead || !speechSupported || tab !== 'teacher' || phase !== 'lesson' || !activeSkill) return;
    if (loading || studentsLoading) return; // wait for a settled queue
    const key = lessonAutoKey();
    if (!key || autoLessonKeysRef.current.has(key)) return;
    const skillId = activeSkill.id;
    const timer = window.setTimeout(() => {
      if (autoLessonKeysRef.current.has(key)) return;
      autoLessonKeysRef.current.add(key);
      startedLessonSkillRef.current = skillId;
      setSpeaking('lesson');
      speak(lessonSpeechText(), { voiceURI: voiceURIRef.current, onEnd: () => setSpeaking(null) });
    }, 700);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRead, speechSupported, tab, phase, activeSkill?.id, selectedStudent, loading, studentsLoading]);

  // Stop lesson narration only when the skill actually changes (or on
  // unmount, handled above) — never on unrelated state changes.
  useEffect(() => {
    if (startedLessonSkillRef.current && activeSkill && startedLessonSkillRef.current !== activeSkill.id) {
      startedLessonSkillRef.current = null;
      stopSpeaking();
      setSpeaking(null);
    }
  }, [activeSkill?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-read: each practice question once, same anti-restart guard.
  useEffect(() => {
    if (!autoRead || !speechSupported || tab !== 'teacher' || phase !== 'practice' || !currentQuestion) return;
    const key = `${selectedStudent}:${activeSkill?.id ?? ''}:${qIndex}:${textHash(currentQuestion.prompt)}`;
    if (autoQuestionKeysRef.current.has(key)) return;
    const question = currentQuestion;
    const timer = window.setTimeout(() => {
      if (autoQuestionKeysRef.current.has(key)) return;
      autoQuestionKeysRef.current.add(key);
      setSpeaking('question');
      speak(questionSpeechText(question), {
        voiceURI: voiceURIRef.current,
        onEnd: () => setSpeaking(null),
      });
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRead, speechSupported, tab, phase, qIndex, currentQuestion?.prompt, selectedStudent]);

  function checkCurrent() {
    if (!currentQuestion || feedback?.kind === 'correct' || feedback?.kind === 'missed') return;
    const given = currentQuestion.kind === 'choice' ? (selectedChoice ?? '') : input;
    if (!given.trim()) return;

    // Attach the selected drawing to THIS submitted answer (a retry
    // replaces it, so the final attempt's work is what parent sees).
    if (currentDrawing.selected && currentDrawing.dataUrl) {
      const drawing: AnswerDrawing = {
        questionIndex: qIndex,
        prompt: currentQuestion.prompt,
        givenAnswer: given.trim(),
        correct: checkAnswer(currentQuestion, given),
        drawingDataUrl: currentDrawing.dataUrl,
        attachedAt: new Date().toISOString(),
      };
      setSentDrawings((prev) => [
        ...prev.filter((d) => d.questionIndex !== qIndex),
        drawing,
      ]);
    }

    // Attach the notepad page to THIS submitted answer (a retry replaces
    // it, so the final attempt's typed work is what the parent sees).
    const notepadText = (notepadByQuestion[qIndex] ?? '').trim();
    if (notepadText) {
      const note: AnswerNote = {
        kind: 'notepad',
        questionIndex: qIndex,
        prompt: currentQuestion.prompt,
        givenAnswer: given.trim(),
        correct: checkAnswer(currentQuestion, given),
        notepadText,
        attachedAt: new Date().toISOString(),
      };
      setSentNotes((prev) => [
        ...prev.filter((n) => n.questionIndex !== qIndex),
        note,
      ]);
    } else {
      setSentNotes((prev) => prev.filter((n) => n.questionIndex !== qIndex));
    }

    const isCorrect = checkAnswer(currentQuestion, given);
    if (isCorrect || attempts + 1 >= 2) {
      setAnswerLog(prev => [...prev.filter(e=>e.questionIndex!==qIndex),
        {questionIndex:qIndex,prompt:currentQuestion.prompt,given:given.trim(),correct:isCorrect}]);
    }
    if (isCorrect) {
      if (attempts === 0) setFirstTryCorrect((n) => n + 1);
      setCorrectCount((n) => n + 1);
      const message = `${TEACHER_FEEDBACK[Math.floor(Math.random() * TEACHER_FEEDBACK.length)]} ${currentQuestion.explanation}`;
      setFeedback({ kind: 'correct', message });
      if (autoRead && speechSupported) {
        setSpeaking('feedback');
        speak(message, { voiceURI, onEnd: () => setSpeaking(null) });
      }
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    if (nextAttempts >= 2) {
      const message = `Not yet — that one needs more practice, so we will move on and come back to this skill. Remember the hint: ${scrubAnswerFromText(currentQuestion.hint,[currentQuestion.answer,...(currentQuestion.accepted??[])])} Your parent can review this one with you.`;
      setFeedback({ kind: 'missed', message, given: given.trim() });
      if (autoRead && speechSupported) {
        setSpeaking('feedback');
        speak(message, { voiceURI, onEnd: () => setSpeaking(null) });
      }
    } else {
      const message = `Not yet. Let's look at it again. Hint: ${scrubAnswerFromText(currentQuestion.hint,[currentQuestion.answer,...(currentQuestion.accepted??[])])} Take your time and try once more.`;
      setFeedback({ kind: 'wrong', message, given: given.trim() });
      setSelectedChoice(null);
      if (autoRead && speechSupported) {
        setSpeaking('feedback');
        speak(message, { voiceURI, onEnd: () => setSpeaking(null) });
      }
    }
  }

  async function finishSession(finalCorrect: number, finalFirstTry: number) {
    if (finishedRef.current || !activeSkill || !user || !selectedStudent) return;
    finishedRef.current = true;
    setPhase('results');
    // Session finished — the autosave has done its job; clear it so a
    // refresh shows results/lesson, not a resurrected half-finished set.
    clearAutosave(autosaveKey('workbook', selectedStudent, activeSkill.id));
    const lastSaved = loadAutosave<string>(autosaveKey('workbook-last', selectedStudent));
    if (lastSaved === activeSkill.id) {
      clearAutosave(autosaveKey('workbook-last', selectedStudent));
    }
    setSessionOwner(null);
    setRestoredSession(false);

    const total = questions.length || practiceCountForSkill(activeSkill);
    const scorePct = Math.round((finalCorrect / total) * 1000) / 10;

    // Teacher posts the grade straight to the gradebook — no confirm step.
    // Mastery stays parent-only (buttons below).
    const gradeErr = await postGrades([
      {
        parentId: user.id,
        studentId: selectedStudent,
        subject: activeSkill.subject,
        assignmentName: `${activeSkill.name} practice`,
        score: finalCorrect,
        pointsPossible: total,
        notes: `AI Teacher${activeSkill.skill_code ? ` · ${activeSkill.skill_code}` : ''} · ${Math.round(scorePct)}%`,
      },
    ]);
    if (gradeErr) {
      setSaveNote(`Grade could not be posted to the gradebook: ${gradeErr}`);
    } else {
      setGradePosted(
        `Posted to gradebook: ${finalCorrect}/${total} (${Math.round(scorePct)}%)`,
      );
    }

    // Save the evidence too, with any drawings she sent with answers.
    const drawingRecord = makeDrawingRecord({
      studentId: selectedStudent,
      source: 'workbook',
      title: `${activeSkill.name} practice`,
      subject: activeSkill.subject,
      skillId: activeSkill.id,
      drawings: sentDrawings,
      notes: sentNotes,
    });
    if (supabase) {
      const { error: insertErr, storedInDb } = await insertPracticeSessions(
        [
          {
            parent_id: user.id,
            student_id: selectedStudent,
            skill_id: activeSkill.id,
            subject: activeSkill.subject,
            total,
            correct: finalCorrect,
            score_pct: scorePct,
          },
        ],
        [[...sentDrawings, ...sentNotes]],
      );
      archiveDrawings({ ...drawingRecord, storedInDb });
      if (insertErr) {
        setSaveNote((prev) =>
          prev
            ? `${prev} Practice history also could not be saved yet.`
            : 'This practice could not be saved to history yet — run supabase/schema-teacher.sql in your Supabase SQL editor, then practice again.',
        );
      } else {
        reloadSessions();
      }
    }

    // P4: a strong finish sends a mastery recommendation to the parent
    // approval queue (deduped; graceful before schema-v2). Advancement is
    // never automatic — the parent still approves, here or from the queue.
    if (scorePct >= 80 && activeLevel !== 'Mastered') {
      const rec = await createRecommendation({
        parentId: user.id,
        studentId: selectedStudent,
        skillId: activeSkill.id,
        subject: activeSkill.subject,
        kind: 'mastery',
        reason: `Scored ${Math.round(scorePct)}% (${finalCorrect}/${total}) on workbook practice for “${activeSkill.name}”.`,
        scorePct: Math.round(scorePct),
      });
      if (rec.created) {
        setRecommendationNote(
          isStudentPortal
            ? 'Sent to your parent’s approval queue — ask your parent to approve mastery.'
            : 'Sent to the parent approval queue — approve it below now, or later from the queue on the Dashboard.',
        );
      } else if (!rec.unavailable) {
        setRecommendationNote(
          isStudentPortal
            ? 'This is already in your parent’s approval queue — ask your parent to approve mastery.'
            : 'This is already in the parent approval queue — approve it below now, or later from the queue on the Dashboard.',
        );
      }
    }
    reloadInsights();

    // Valor Coins for first-try correct answers, capped per session.
    const coins = Math.min(total * COINS_PER_FIRST_TRY, finalFirstTry * COINS_PER_FIRST_TRY);
    if (coins > 0) {
      const award = await awardCoins(
        user.id,
        selectedStudent,
        coins,
        `Workbook practice: ${activeSkill.name} (${finalCorrect}/${total})`,
      );
      if (award.balance !== null) {
        setCoinsEarned(coins);
        setCoinToast({
          amount: coins,
          message: `${studentName} earned coins in ${activeSkill.subject} practice — ${award.balance} saved up.`,
        });
        window.setTimeout(() => setCoinToast(null), 4800);
        reloadStudents();
      }
    }
    // Subject is done for today now — refresh chips/queue/banner so it
    // does not come back as "to complete" (Dec 17).
    reloadDoneToday();
  }

  function nextQuestion() {
    stopSpeaking();
    setSpeaking(null);
    if (qIndex + 1 >= questions.length) {
      finishSession(correctCount, firstTryCorrect);
      return;
    }
    setQIndex(qIndex + 1);
    setInput('');
    setSelectedChoice(null);
    setAttempts(0);
    setFeedback(null);
    setCurrentDrawing(NO_DRAWING);
    setShowBoard(false);
  }

  /** Parent-only level change, mirroring the Skills page logic exactly. */
  async function parentSetLevel(newLevel: MasteryLevel) {
    if (!supabase || !user || !selectedStudent || !activeSkill) return;
    const existing = studentSkills.find((ss) => ss.skill_id === activeSkill.id);
    const previousLevel = existing?.level ?? null;
    if (previousLevel === newLevel) return;

    let parentApproved = existing?.parent_approved ?? false;
    if (newLevel === 'Mastered') {
      const ok = window.confirm(
        `Mark "${activeSkill.name}" as Mastered for ${studentName}?\n\n` +
          'Mastery is your decision as the parent. Valorship never advances a student automatically.',
      );
      if (!ok) return;
      parentApproved = true;
    }

    setSavingLevel(true);
    setError(null);
    const { error: upsertErr } = await supabase.from('student_skills').upsert(
      {
        parent_id: user.id,
        student_id: selectedStudent,
        skill_id: activeSkill.id,
        level: newLevel,
        parent_approved: parentApproved,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id,skill_id' },
    );
    if (upsertErr) {
      setError(upsertErr.message);
      setSavingLevel(false);
      return;
    }
    const { error: histErr } = await supabase.from('skill_history').insert({
      parent_id: user.id,
      student_id: selectedStudent,
      skill_id: activeSkill.id,
      previous_level: previousLevel,
      new_level: newLevel,
      note:
        newLevel === 'Mastered'
          ? 'Parent-approved mastery after workbook practice'
          : 'Parent adjusted level after workbook practice',
    });
    if (histErr) setError(histErr.message);
    setSavingLevel(false);
    reloadStudentSkills();

    if (newLevel === 'Mastered' && previousLevel !== 'Mastered') {
      setMasteredNow(true);
      const award = await awardCoins(
        user.id,
        selectedStudent,
        COIN_AWARDS.mastery,
        `Mastered: ${activeSkill.name}`,
      );
      if (award.balance !== null) {
        setCoinToast({
          amount: COIN_AWARDS.mastery,
          message: `${studentName} mastered ${activeSkill.name} — ${award.balance} coins saved up.`,
        });
        window.setTimeout(() => setCoinToast(null), 4800);
        reloadStudents();
      }
    }
  }

  if (!configured) return <SetupNotice />;

  const scorePct = questions.length
    ? Math.round((correctCount / questions.length) * 100)
    : 0;
  // A saved in-progress set for the skill on screen (lesson phase) turns
  // Start into Resume so answers are never silently thrown away.
  const savedPractice =
    selectedStudent && activeSkill
      ? loadAutosave<WorkbookSave>(autosaveKey('workbook', selectedStudent, activeSkill.id))
      : null;
  const hasSavedPractice = !!(
    savedPractice &&
    Array.isArray(savedPractice.questions) &&
    savedPractice.questions.length > 0
  );
  const prerequisite = activeSkill?.prerequisite_skill_id
    ? skillById.get(activeSkill.prerequisite_skill_id)
    : undefined;
  const nextSkill = activeSkill?.next_skill_id
    ? skillById.get(activeSkill.next_skill_id)
    : undefined;

  return (
    <div className={`pb-24 sm:pb-20 ${calmClearClass(calm)}`}>
      {/* Focus mode: slim top bar only — the lesson is the page. */}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-navy-900">AI Teacher</h1>
        {student && (
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-700">
            <ValorCoin className="h-5 w-5" /> {student.coins} Valor Coins
          </span>
        )}
        <span className="ml-auto flex flex-wrap gap-2">
          {tab === 'teacher' && (
            <button type="button" onClick={() => setShowSubjects((v) => !v)} aria-expanded={showSubjects} className="btn-ghost min-h-[48px] px-5 py-2.5 text-[15px]">
              Change subject{subject ? `: ${subject}` : ''}
            </button>
          )}
          <button type="button" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className="btn-ghost min-h-[48px] px-5 py-2.5 text-[15px]">
            ☰ More{showMore ? ' — close' : ''}
          </button>
        </span>
      </div>

      {error && <div className="alert-error mt-6">{error}</div>}
      <BreakBanner studentId={student?.id ?? null} studentName={student?.first_name} showUpcoming />
      {tab === 'teacher' && subjectDoneToday && phase === 'lesson' && (
        <div
          className="mt-4 rounded-3xl border-2 border-emerald-200 bg-emerald-50 px-5 py-4 text-[15px] font-semibold text-emerald-900"
          role="status"
        >
          {subjectDoneToday.evidence === 'Lesson finished today' ? (
            <>✅ Lesson finished — tap the big “✏️ Practice questions” button below
            when {studentName} is ready. This same lesson stays here; nothing
            jumps to a different lesson.</>
          ) : (
            <>✅ {subject} is done for today ({subjectDoneToday.evidence.toLowerCase()}).
            It will be back on {studentName}&apos;s list tomorrow — anything below is
            optional review.</>
          )}
        </div>
      )}
      {coinToast && <CoinToast amount={coinToast.amount} message={coinToast.message} />}

      {studentsLoading || loading ? (
        <LoadingState label="Your AI Teacher is getting ready…" />
      ) : students.length === 0 ? (
        <div className="card animate-fade-up mt-8">
          <EmptyState
            icon={<IconStudents className="h-8 w-8" />}
            title="Add a student first"
            actionTo="/students"
            actionLabel="Go to Students"
          >
            The AI Teacher teaches each child at their own grade and pace. Add a
            student profile, then come back for lessons and workbook practice.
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
          {/* Teacher / Multiplication tabs ---------------------------------- */}
          <div className="animate-fade-up mt-4 flex flex-wrap gap-2" role="tablist" aria-label="AI Teacher sections">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'teacher'}
              onClick={() => { stopTeacherVoice(); setTab('teacher'); }}
              className={`chip-filter inline-flex min-h-[48px] items-center gap-2 px-5 text-[15px] ${
                tab === 'teacher'
                  ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-navy-950 shadow-gold'
                  : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
              }`}
            >
              <IconTeacher className="h-5 w-5" />
              AI Teacher lesson
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'multiplication'}
              onClick={() => { stopTeacherVoice(); setTab('multiplication'); }}
              className={`chip-filter inline-flex min-h-[48px] items-center gap-2 px-5 text-[15px] ${
                tab === 'multiplication'
                  ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-navy-950 shadow-gold'
                  : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
              }`}
            >
              <span className="font-display text-lg font-bold leading-none">×</span>
              Multiplication table
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'friday'}
              onClick={() => { stopTeacherVoice(); setTab('friday'); }}
              className={`chip-filter inline-flex min-h-[48px] items-center gap-2 px-5 text-[15px] ${
                tab === 'friday'
                  ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-navy-950 shadow-gold'
                  : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
              } ${new Date().getDay() === 5 && tab !== 'friday' ? 'ring-4 ring-gold-300' : ''}`}
            >
              <IconCheck className="h-5 w-5" />
              Friday Test{new Date().getDay() === 5 ? ' — today!' : ''}
            </button>
          </div>

          {/* Student + subject controls — behind "Change subject" ----------- */}
          {showSubjects && (
          <div className="card animate-fade-up mt-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
              {!isStudentPortal && (
              <label className="label">
                Student
                <select
                  value={selectedStudent}
                  onChange={(e) => handleStudentChange(e.target.value)}
                  className="input w-auto min-w-[200px] rounded-full font-semibold"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.first_name} {s.last_name}
                    </option>
                  ))}
                </select>
              </label>
              )}
              <div className={tab !== 'teacher' ? 'hidden' : ''}>
                <span className="label">Subject</span>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {subjectsForGrade(gradeBand === 'Kindergarten' ? 0 : Number(gradeBand.replace('Grade ', ''))).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => { handleSubjectChange(s); setShowSubjects(false); }}
                      aria-pressed={subject === s}
                      className={`chip-filter inline-flex items-center gap-2 ${
                        subject === s
                          ? 'bg-navy-900 text-white shadow-soft'
                          : 'border border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${SUBJECT_DOTS[s]}`} />
                      {s}
                      {doneToday.has(s) && (
                        <span aria-label="done today" title="Done today">✅</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
              {student && (
                <span className="mb-1 ml-auto inline-flex items-center gap-2 text-sm font-semibold text-navy-700">
                  <ValorCoin className="h-6 w-6" />
                  {student.coins} Valor Coins
                </span>
              )}
            </div>
          </div>
          )}

          {/* Teacher voice controls — inside More -------------------------- */}
          {showMore && (
          <div className="card animate-fade-up mt-4 px-5 py-4 sm:px-6">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <span className="inline-flex items-center gap-2.5 font-display text-lg font-semibold text-navy-900">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
                  <IconSpeaker className="h-5 w-5" />
                </span>
                Teacher voice
              </span>
              {speechSupported ? (
                <>
                  <label className="inline-flex min-h-[48px] cursor-pointer items-center gap-3 text-[15px] font-semibold text-navy-800">
                    <input
                      type="checkbox"
                      checked={autoRead}
                      onChange={(e) => handleAutoReadToggle(e.target.checked)}
                      className="h-6 w-6 rounded accent-[#a8741a]"
                    />
                    Read lessons &amp; questions aloud automatically
                  </label>
                  <label className="label">
                    Voice
                    <select
                      value={voiceURI ?? ''}
                      onChange={(e) => {
                        const uri = e.target.value || null;
                        stopTeacherVoice();
                        setVoiceURI(uri);
                        saveVoiceURI(uri);
                      }}
                      className="input w-auto max-w-[320px] rounded-full font-semibold"
                    >
                      <optgroup label="Teacher voice styles">
                        <option value="">Female teacher — warm (auto)</option>
                        {TEACHER_VOICE_PROFILES.map((profile) => (
                          <option key={profile.id} value={profile.id}>
                            {profile.label}
                          </option>
                        ))}
                      </optgroup>
                      {voices.some((voice) => voiceGender(voice) === 'female') && (
                        <optgroup label="Female voices on this device">
                          {voices
                            .filter((voice) => voiceGender(voice) === 'female')
                            .map((voice) => (
                              <option key={voice.voiceURI} value={voice.voiceURI}>
                                {voiceLabel(voice)}
                              </option>
                            ))}
                        </optgroup>
                      )}
                      {voices.some((voice) => voiceGender(voice) === 'male') && (
                        <optgroup label="Male voices on this device">
                          {voices
                            .filter((voice) => voiceGender(voice) === 'male')
                            .map((voice) => (
                              <option key={voice.voiceURI} value={voice.voiceURI}>
                                {voiceLabel(voice)}
                              </option>
                            ))}
                        </optgroup>
                      )}
                      {voices.some((voice) => voiceGender(voice) === 'unknown') && (
                        <optgroup label="Other voices on this device">
                          {voices
                            .filter((voice) => voiceGender(voice) === 'unknown')
                            .map((voice) => (
                              <option key={voice.voiceURI} value={voice.voiceURI}>
                                {voiceLabel(voice)}
                              </option>
                            ))}
                        </optgroup>
                      )}
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={testTeacherVoice}
                    className="btn-ghost min-h-[48px] px-5 py-2.5"
                  >
                    <IconSpeaker className="h-4 w-4" />
                    ▶ Test this voice
                  </button>
                  <p className="w-full text-sm font-medium text-navy-600" aria-live="polite">
                    {nowSpeakingVoice
                      ? <>🔊 Now speaking: <strong>{nowSpeakingVoice}</strong></>
                      : <>Will speak with: <strong>{resolveVoice(voices, voiceURI).voice?.name ?? 'browser default voice'}</strong>
                          {resolveVoice(voices, voiceURI).voice
                            ? resolveVoice(voices, voiceURI).voice?.localService ? ' (on this device)' : ' (streamed — may glitch)'
                            : ''}</>}
                  </p>
                  {voices.some((v) => v.localService) && (
                    <details className="w-full">
                      <summary className="cursor-pointer text-sm font-semibold text-navy-700">
                        Voice test — try each voice on this device
                      </summary>
                      <p className="mt-1 text-sm text-navy-500">
                        Tap ▶ Test on a voice to hear the same sentence in exactly that voice.
                        If one glitches and another is clean, pick the clean one in the Voice menu above.
                      </p>
                      <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
                        {voices.filter((v) => v.localService).map((v) => (
                          <li key={v.voiceURI} className="flex items-center justify-between gap-3 rounded-lg bg-navy-50 px-3 py-1.5">
                            <span className="text-sm font-medium text-navy-800">{voiceLabel(v)}</span>
                            <button
                              type="button"
                              className="btn-ghost min-h-[40px] shrink-0 px-4 py-1.5 text-sm"
                              onClick={() => {
                                setSpeaking('voice-test');
                                speak(
                                  `Hello, ${studentName}. I'm your Valorship teacher. We'll take this one step at a time, and I'll explain each idea before asking you to try it.`,
                                  { voiceURI: v.voiceURI, onEnd: () => setSpeaking(null) },
                                );
                              }}
                            >
                              ▶ Test
                            </button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {voices.length > 0 && !deviceHasMaleVoice(voices) && (
                    <p className="w-full text-sm font-medium text-navy-500">
                      This device does not list a male voice. On a device with a male voice
                      installed, Valorship will use it automatically.
                    </p>
                  )}
                  {speaking && (
                    <button type="button" onClick={stopTeacherVoice} className="btn-ghost px-5 py-2.5">
                      <IconStop className="h-4 w-4" />
                      Stop voice
                    </button>
                  )}
                </>
              ) : (
                <p className="text-[15px] font-medium text-navy-600">
                  Read-aloud voice is not supported in this browser. Try Chrome or Edge to hear
                  your teacher talk.
                </p>
              )}
            </div>
          </div>
          )}

          {/* P5 insight: review help — inside More, not above the lesson --- */}
          {showMore && insights.map((insight) => {
            const skill = insight.skill;
            const prereq = skill?.prerequisite_skill_id
              ? skillById.get(skill.prerequisite_skill_id)
              : undefined;
            const facts = skill ? getTaughtFacts(skill).slice(0, 3) : [];
            const reviewLesson = skill ? generateLesson(skill, studentName) : null;
            return (
              <section
                key={insight.key}
                className="card animate-fade-up mt-6 border-gold-300 bg-gold-50/60 px-6 py-6 sm:px-8"
                aria-label={`Review help for ${insight.label}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="page-eyebrow">Teacher insight · last 14 days</p>
                    <h3 className="mt-1 font-display text-xl font-semibold text-navy-900">
                      {isStudentPortal
                        ? `You scored ${insight.scorePct}% on ${insight.label} — let’s review it together!`
                        : `${studentName} scored ${insight.scorePct}% on ${insight.label} (${insight.subject}${skill?.domain ? ` · ${skill.domain}` : ''})`}
                    </h3>
                    <p className="mt-1.5 max-w-2xl text-[15px] leading-relaxed text-navy-700">
                      {insight.lowAttempts > 1
                        ? `${insight.lowAttempts} recent tries under 85% — a short review lesson usually makes it click.`
                        : 'A short review lesson usually makes it click — no rush, and no penalty for needing another pass.'}
                      {insight.gradeNote ? ` ${insight.gradeNote}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissInsight(insight.key)}
                    className="btn-ghost shrink-0 px-4 py-2 text-sm"
                    aria-label={`Dismiss review help for ${insight.label}`}
                  >
                    Dismiss
                  </button>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-3xl bg-white px-5 py-4 ring-1 ring-gold-200">
                    <p className="font-display text-base font-semibold text-navy-900">
                      Suggested review topics
                    </p>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed text-navy-700">
                      {skill?.domain && <li>{skill.domain} ({insight.subject})</li>}
                      {prereq && <li>First, the step before: {prereq.name}</li>}
                      {facts.map((fact) => (
                        <li key={fact.term}>
                          <strong className="capitalize text-navy-900">{fact.term}:</strong>{' '}
                          {fact.definition}
                        </li>
                      ))}
                      {!skill && <li>{insight.subject} — reopen the lesson path below and pick the skill that felt hardest.</li>}
                    </ul>
                  </div>
                  <div className="rounded-3xl bg-white px-5 py-4 ring-1 ring-gold-200">
                    <p className="font-display text-base font-semibold text-navy-900">
                      Tutoring recommendations
                    </p>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-navy-700">
                      <li>
                        Re-teach{reviewLesson ? ` with the “${reviewLesson.strategyName}” strategy` : ''} — lesson first, questions after.
                      </li>
                      <li>Guided practice together, with hints, before trying alone.</li>
                      <li>
                        {isStudentPortal ? 'Hands-on idea to try with a grown-up: ' : 'Hands-on parent tip: '}
                        {reviewLesson?.parentTip ??
                          'Build or act out the idea with household objects, then return to the workbook.'}
                      </li>
                    </ol>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-3">
                  {skill ? (
                    <>
                      <button type="button" onClick={() => reviewSkill(skill)} className="btn-primary px-6 py-3 text-base">
                        <IconTeacher className="h-5 w-5" />
                        Generate review lesson
                      </button>
                      <button type="button" onClick={() => quizSkill(skill)} className="btn-navy px-6 py-3 text-base">
                        <IconCheck className="h-5 w-5" />
                        Generate quiz
                      </button>
                      {lessonStatus !== 'done' && (
                        <button
                          type="button"
                          onClick={markLessonDone}
                          className="btn-ghost px-6 py-3.5 text-base"
                        >
                          <IconCheck className="h-5 w-5" />
                          Finish lesson without practice (stays on this lesson)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          printWorksheet(
                            skill,
                            student ? `${student.first_name} ${student.last_name}` : studentName,
                            generatePracticeSet(skill),
                          )
                        }
                        className="btn-ghost px-6 py-3 text-base"
                      >
                        <IconPrinter className="h-5 w-5" />
                        Practice worksheet
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setTab('teacher');
                        handleSubjectChange(insight.subject);
                        scrollToTeacherSection('teacher-lesson');
                      }}
                      className="btn-primary px-6 py-3 text-base"
                    >
                      <IconTeacher className="h-5 w-5" />
                      Open {insight.subject} lessons
                    </button>
                  )}
                </div>
              </section>
            );
          })}
          {showMore && showPositiveInsight && (
            <section className="card animate-fade-up mt-6 border-emerald-200 bg-emerald-50/70 px-6 py-4 sm:px-8" aria-label="Recent scores look strong">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[15px] font-medium leading-relaxed text-emerald-900">
                  {isStudentPortal
                    ? 'Your recent scores look strong — keep going!'
                    : `${studentName}’s recent scores (last 14 days) are all 85% or above — nice work.`}
                </p>
                <button
                  type="button"
                  onClick={() => dismissInsight(positiveInsightKey)}
                  className="btn-ghost shrink-0 px-4 py-2 text-sm"
                  aria-label="Dismiss positive score note"
                >
                  Dismiss
                </button>
              </div>
            </section>
          )}

          {tab === 'friday' && student && user && activeBreak && !fridayOverride ? (
            <section className="card animate-fade-up mt-6 px-6 py-10 text-center sm:px-10" aria-label="Friday Test paused for break">
              <p className="text-4xl" aria-hidden="true">🎄</p>
              <h2 className="section-title mt-3">Friday Test is paused for {activeBreak.name}</h2>
              <p className="mx-auto mt-2.5 max-w-xl text-[16px] leading-relaxed text-navy-600">
                {student.first_name} is on break — no test this week. School resumes{' '}
                {formatResumeDate(activeBreak)}, and the Friday Test picks back up with that
                week's learning.
              </p>
              <button
                type="button"
                onClick={() => setFridayOverride(true)}
                className="btn-ghost mt-6 min-h-[52px] px-6 py-3 text-base"
              >
                Do a review test anyway (just for fun)
              </button>
            </section>
          ) : tab === 'friday' && student && user ? (
            <div className="mt-6">
              <FridayTest
                student={student}
                userId={user.id}
                skills={skills}
                studentSkills={studentSkills}
                autoRead={autoRead}
                voiceURI={voiceURI}
                speechSupported={speechSupported}
                onCoinsAwarded={(amount, message) => {
                  setCoinToast({ amount, message });
                  window.setTimeout(() => setCoinToast(null), 4800);
                  reloadStudents();
                }}
                onEvidenceSaved={() => reloadSessions()}
              />
            </div>
          ) : tab === 'multiplication' && student && user ? (
            <div className="mt-6">
              <MultiplicationTab
                studentId={student.id}
                studentName={studentName}
                userId={user.id}
                gradeBand={gradeBand}
                skills={skills}
                autoRead={autoRead}
                voiceURI={voiceURI}
                onCoinsAwarded={(amount, message) => {
                  setCoinToast({ amount, message });
                  window.setTimeout(() => setCoinToast(null), 4800);
                  reloadStudents();
                  reloadSessions();
                }}
              />
            </div>
          ) : (
          <div className="mx-auto mt-5 w-full max-w-3xl">
            {/* Main column: lesson / practice / results --------------------- */}
            <div className="min-w-0">
              {calm.enabled && activeSkill && (
                <div className="mb-4">
                  {calm.visualSchedule && (
                    <VisualSchedule
                      now={phase === 'lesson' ? `Learn: ${activeSkill.name}` : phase === 'practice' ? `Practice questions` : 'Finished'}
                      next={phase === 'lesson' ? 'Practice questions' : 'Break or next subject'}
                      done={phase === 'results' ? [activeSkill.subject] : []}
                    />
                  )}
                  {calm.breakButton && (
                    <div className="mt-3 flex justify-center">
                      <BreakButton minutes={calm.breakMinutes} showCards={calm.sensoryCards} />
                    </div>
                  )}
                </div>
              )}
              {activeSkill && (
                <div className="mb-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Lesson or practice">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={phase === 'lesson'}
                    onClick={() => { if (phase !== 'lesson') resetToLesson(); }}
                    className={`min-h-[56px] rounded-3xl px-5 py-3 text-lg font-bold transition ${
                      phase === 'lesson'
                        ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-navy-950 shadow-gold'
                        : 'border-2 border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
                    }`}
                  >
                    📖 Lesson — learn first
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={phase === 'practice'}
                    onClick={() => { if (phase !== 'practice') startPractice(); }}
                    className={`min-h-[56px] rounded-3xl px-5 py-3 text-lg font-bold transition ${
                      phase === 'practice'
                        ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-navy-950 shadow-gold'
                        : 'border-2 border-navy-200 bg-white text-navy-700 hover:border-gold-300 hover:bg-gold-50'
                    }`}
                  >
                    ✏️ Practice questions
                    {phase === 'practice'
                      ? ` — question ${qIndex + 1} of ${questions.length}`
                      : hasSavedPractice
                        ? ` — resume question ${(savedPractice?.qIndex ?? 0) + 1} of ${savedPractice?.questions.length}`
                        : ` (${practiceCountForSkill(activeSkill)} questions)`}
                  </button>
                </div>
              )}
              {phase === 'lesson' && activeSkill && (
                /* No overflow-hidden on the section: it breaks the sticky
                   tool bar, stranding Practice at the lesson's bottom. */
                <section id="teacher-lesson" className="card animate-fade-up scroll-mt-6 pb-28 sm:pb-24" style={{ animationDelay: '140ms' }}>
                  <div className="navy-panel overflow-hidden rounded-t-3xl px-6 py-6 text-white sm:px-8">
                    <div className="relative flex flex-wrap items-start gap-4">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
                        <IconTeacher className="h-8 w-8" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-200">
                          📖 Lesson — learn first · {activeSkill.subject}
                          {activeSkill.grade_band ? ` · ${activeSkill.grade_band}` : ''}
                        </p>
                        <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                          {activeSkill.name}
                        </h2>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {activeSkill.skill_code && (
                            <span className="pill bg-white/10 font-mono text-gold-100 ring-white/25">
                              {activeSkill.skill_code}
                            </span>
                          )}
                          {activeSkill.domain && (
                            <span className="pill bg-white/10 text-navy-100 ring-white/25">
                              {activeSkill.domain}
                            </span>
                          )}
                          <span className={`pill ${LEVEL_PILLS[activeLevel]}`}>{activeLevel}</span>
                          <SavedIndicator status={saveStatus} />
                        </div>
                      </div>
                      <div className="ml-auto flex shrink-0 flex-col items-end gap-2">
                        {speechSupported && (
                          <button type="button" onClick={speaking === 'lesson' ? stopTeacherVoice : speakLesson} className="btn-ghost min-h-[48px] px-5 py-2.5 text-[15px]">
                            {speaking === 'lesson' ? <><IconStop className="h-5 w-5" /> Stop</> : <><IconSpeaker className="h-5 w-5" /> Listen</>}
                          </button>
                        )}
                        <AskTeacher
                          voiceURI={voiceURI}
                          context={{
                            parentId: user?.id ?? '',
                            studentId: selectedStudent ?? '',
                            studentName,
                            skill: activeSkill,
                            lesson,
                            question: null,
                            mode: 'lesson',
                            attempts: 0,
                            completed: false,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-6 sm:px-8">
                    <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-navy-500">
                      <span
                        className={`pill ${
                          lessonStatus === 'done'
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-gold-50 text-gold-700 ring-gold-300'
                        }`}
                      >
                        {lessonStatus === 'done' ? '✓ Lesson done' : 'Lesson in progress'}
                      </span>
                      {lessonRestored && (
                        <span>
                          Welcome back — this is the lesson you left off on, guided
                          answers kept.
                        </span>
                      )}
                    </p>
                    {/* Practice entry, obvious at the TOP of the lesson —
                        not only a tab above the card or a bar at the
                        bottom of a long lesson (Dec 18 Science bug). */}
                    <button
                      type="button"
                      onClick={startPractice}
                      className="btn-primary mb-5 flex min-h-[64px] w-full items-center justify-center gap-2 px-6 py-4 text-lg font-bold"
                    >
                      <IconBook className="h-6 w-6" />
                      {hasSavedPractice
                        ? `✏️ Resume practice questions — question ${(savedPractice?.qIndex ?? 0) + 1} of ${savedPractice?.questions.length}`
                        : `✏️ Practice questions (${practiceCountForSkill(activeSkill)} questions) — tap when ready`}
                    </button>
                    {calm.enabled && calm.simpleInstructions && (
                      <div className="mb-5 rounded-3xl border-2 border-teal-200 bg-teal-50/70 px-5 py-4">
                        <p className="font-display text-lg font-semibold text-navy-900">Here is the plan</p>
                        <ol className="mt-2 list-decimal space-y-1 pl-6 text-[17px] leading-relaxed text-navy-800">
                          <li>First, read or listen to this lesson.</li>
                          <li>Then, try the “Your turn” part.</li>
                          <li>Last, tap the big “Practice questions” button when you are ready. You can take a break anytime.</li>
                        </ol>
                      </div>
                    )}
                    {lesson && (
                      <>
                        {/* Hook */}
                        <p className="text-lg leading-relaxed text-navy-800">{lesson.hook}</p>

                        <p className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-full bg-navy-900 px-4 py-2 text-[15px] font-bold text-white">
                          <IconSparkle className="h-4 w-4 text-gold-300" />
                          Strategy: {lesson.strategyName}
                        </p>
                        {/* Vocabulary */}
                        <h3 className="mt-7 font-display text-xl font-semibold text-navy-900">
                          Words to know
                        </h3>
                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          {lesson.vocabulary.map((vocab) => (
                            <div key={vocab.word} className="rounded-2xl bg-cream-50 px-4 py-3.5 ring-1 ring-gold-100">
                              <p className="font-bold capitalize text-navy-900">{vocab.word}</p>
                              <p className="mt-0.5 text-[15px] leading-relaxed text-navy-600">{vocab.definition}</p>
                            </div>
                          ))}
                        </div>

                        {/* Key facts (content subjects) */}
                        {lesson.facts.length > lesson.vocabulary.length && (
                          <>
                            <h3 className="mt-7 font-display text-xl font-semibold text-navy-900">
                              Key facts to learn
                            </h3>
                            <p className="mt-1 text-[15px] text-navy-500">
                              Learn these first — your practice questions only ask about what this
                              lesson teaches.
                            </p>
                            <ul className="mt-3 space-y-3">
                              {lesson.facts.map((fact) => (
                                <li key={fact.term} className="rounded-2xl border border-gold-100 bg-white px-4 py-3.5">
                                  <p className="text-[16px] leading-relaxed text-navy-800">
                                    <strong className="capitalize text-navy-900">{fact.term}:</strong>{' '}
                                    {fact.definition}
                                  </p>
                                  <p className="mt-1 text-[15px] leading-relaxed text-navy-600">
                                    <span className="font-bold text-emerald-700">Example:</span> {fact.example}
                                    {fact.nonExample && (
                                      <>
                                        {' · '}
                                        <span className="font-bold text-rose-600">Not an example:</span>{' '}
                                        {fact.nonExample}
                                      </>
                                    )}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          </>
                        )}

                        {/* Teach it */}
                        <h3 className="mt-7 font-display text-xl font-semibold text-navy-900">
                          Let’s learn it
                        </h3>
                        <ol className="mt-3 space-y-3">
                          {lesson.teachSteps
                            .filter((step) => !lesson.facts.some((f) => step.startsWith(`${f.term}:`)))
                            .map((step, i) => (
                              <li key={i} className="flex items-start gap-3.5">
                                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 font-display text-sm font-bold text-navy-950 shadow-gold">
                                  {i + 1}
                                </span>
                                <span className="pt-1 text-[17px] leading-relaxed text-navy-800">{step}</span>
                              </li>
                            ))}
                        </ol>

                        {/* Visual model — picture example */}
                        {lesson.visual && (
                          <div className="mt-6">
                            <h3 className="mb-3 font-display text-xl font-semibold text-navy-900">
                              👀 Look at the picture
                            </h3>
                            <LessonVisual visual={lesson.visual} studentId={selectedStudent} />
                          </div>
                        )}

                        {/* Worked examples */}
                        <h3 className="mt-7 font-display text-xl font-semibold text-navy-900">
                          Worked examples
                        </h3>
                        <div className="mt-3 space-y-4">
                          {lesson.workedExamples.map((example) => (
                            <div key={example.title} className="rounded-3xl border border-navy-100 bg-navy-50/50 px-5 py-4">
                              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-navy-500">
                                {example.title}
                              </p>
                              <p className="mt-1.5 text-[17px] font-semibold leading-relaxed text-navy-900">
                                {example.problem}
                              </p>
                              <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-[16px] leading-relaxed text-navy-700">
                                {example.steps.map((step, i) => (
                                  <li key={i}>{step}</li>
                                ))}
                              </ol>
                              <p className="mt-3 inline-flex rounded-full bg-emerald-100 px-3.5 py-1.5 text-[15px] font-bold text-emerald-800">
                                Answer: {example.answer}
                              </p>
                            </div>
                          ))}
                        </div>

                        {/* Guided practice */}
                        <h3 className="mt-7 font-display text-xl font-semibold text-navy-900">
                          Guided practice
                        </h3>
                        <div className="mt-3 space-y-4">
                          {lesson.guided.map((guided, i) => (
                            <div key={i} className="rounded-3xl border-2 border-dashed border-gold-300 bg-gold-50/60 px-5 py-4">
                              <p className="text-[17px] font-semibold leading-relaxed text-navy-900">
                                {guided.prompt}
                              </p>
                              {guidedState[i] === 'hint' && (
                                <p className="mt-2.5 rounded-2xl bg-white px-4 py-3 text-[15px] leading-relaxed text-navy-700 ring-1 ring-gold-200">
                                  <strong>Hint:</strong> {scrubAnswerFromText(guided.hint,[guided.answer])}
                                </p>
                              )}
                              {guidedState[i] === 'how' && (
                                <p className="mt-2.5 rounded-2xl bg-sky-50 px-4 py-3 text-[15px] leading-relaxed text-sky-900 ring-1 ring-sky-200">
                                  <strong>Here is how:</strong> {scrubAnswerFromText(guided.hint,[guided.answer])} Use our
                                  strategy, “{lesson.strategyName}” —{' '}
                                  {lesson.teachSteps[0] ?? lesson.goal} Now try it
                                  yourself, one step at a time.
                                </p>
                              )}
                              <div className="mt-3.5 flex flex-wrap gap-2.5">
                                {guidedState[i] !== 'hint' && guidedState[i] !== 'how' && (
                                  <button
                                    type="button"
                                    onClick={() => setGuidedState((prev) => ({ ...prev, [i]: 'hint' }))}
                                    className="btn-ghost min-h-[48px] px-5 py-2.5 text-[15px]"
                                  >
                                    I would like a hint
                                  </button>
                                )}
                                {guidedState[i] !== 'how' && (
                                  <button
                                    type="button"
                                    onClick={() => setGuidedState((prev) => ({ ...prev, [i]: 'how' }))}
                                    className="btn-navy min-h-[48px] px-5 py-2.5 text-[15px]"
                                  >
                                    Show me how
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Common mistakes */}
                        <details className="group mt-7 rounded-3xl border border-rose-100 bg-rose-50/60 px-5 py-4">
                          <summary className="cursor-pointer font-display text-lg font-semibold text-navy-900">
                            Watch out — common mistakes
                          </summary>
                          <ul className="mt-3 space-y-2.5">
                            {lesson.mistakes.map((m, i) => (
                              <li key={i} className="text-[16px] leading-relaxed text-navy-700">
                                <strong className="text-rose-700">{m.mistake}</strong>{' '}
                                <span className="font-semibold text-emerald-700">Fix:</span> {m.fix}
                              </li>
                            ))}
                          </ul>
                        </details>

                        {/* Goal + say it back */}
                        <div className="mt-6 rounded-3xl border border-gold-200 bg-gold-50 px-5 py-4">
                          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-700">
                            Your goal
                          </p>
                          <p className="mt-1.5 text-[16px] font-medium leading-relaxed text-navy-800">
                            {lesson.goal}
                          </p>
                          <p className="mt-3 text-[16px] leading-relaxed text-navy-700">
                            <strong>Say it back:</strong> {lesson.sayItBack}
                          </p>
                        </div>

                        {/* Parent tip (parent portal only) */}
                        {!isStudentPortal && (
                        <details className="mt-4 rounded-3xl border border-navy-100 bg-cream-50 px-5 py-4">
                          <summary className="cursor-pointer font-display text-lg font-semibold text-navy-900">
                            Parent tip — hands-on idea
                          </summary>
                          <p className="mt-2.5 text-[16px] leading-relaxed text-navy-700">
                            {lesson.parentTip}
                          </p>
                        </details>
                        )}
                      </>
                    )}

                    {(prerequisite || nextSkill) && (
                      <div className="mt-5 flex flex-wrap gap-2 text-sm text-navy-600">
                        {prerequisite && (
                          <span className="pill bg-cream-100 text-navy-600 ring-navy-100">
                            Before this: {prerequisite.name}
                          </span>
                        )}
                        {nextSkill && (
                          <span className="pill bg-cream-100 text-navy-600 ring-navy-100">
                            Coming next: {nextSkill.name}
                          </span>
                        )}
                      </div>
                    )}

                    {showLessonBoard && (
                      <div className="mt-6">
                        <DrawingBoard key={`lesson-${activeSkill.id}`} showSendButton={false} />
                      </div>
                    )}
                    {/* Sticky tool bar: only the tools for this moment. */}
                    <div className="sticky bottom-3 z-30 mt-7 flex flex-wrap items-center gap-2.5 rounded-3xl border border-gold-200 bg-white/95 p-3 shadow-soft backdrop-blur lg:flex-nowrap lg:gap-2 lg:p-2.5 [&>*]:shrink-0">
                      {speechSupported &&
                        (speaking === 'lesson' ? (
                          <button type="button" onClick={stopTeacherVoice} className="btn-navy min-h-[52px] px-5 py-3 text-base">
                            <IconStop className="h-5 w-5" />
                            Stop
                          </button>
                        ) : (
                          <button type="button" onClick={speakLesson} className="btn-navy min-h-[52px] px-5 py-3 text-base">
                            <IconSpeaker className="h-6 w-6" />
                            Listen
                          </button>
                        ))}
                      <button type="button" onClick={() => setShowLessonBoard((v) => !v)} aria-pressed={showLessonBoard} className="btn-ghost min-h-[52px] px-5 py-3 text-base">
                        {showLessonBoard ? 'Hide drawing board' : '✏️ Drawing board'}
                      </button>
                      <AskTeacher
                        className="min-h-[52px] px-5 py-3 text-base sm:px-4 sm:text-[15px]"
                        voiceURI={voiceURI}
                        context={{
                          parentId: user?.id ?? '',
                          studentId: selectedStudent ?? '',
                          studentName,
                          skill: activeSkill,
                          lesson,
                          question: null,
                          mode: 'lesson',
                          attempts: 0,
                          completed: false,
                        }}
                      />
                      <button type="button" onClick={startPractice} className="btn-primary order-first min-h-[56px] w-full px-7 py-3.5 text-lg font-bold sm:order-none sm:w-auto sm:px-5 sm:text-[15px]">
                        <IconBook className="h-5 w-5" />
                        {hasSavedPractice
                          ? `✏️ Resume practice — question ${(savedPractice?.qIndex ?? 0) + 1} of ${savedPractice?.questions.length}`
                          : `✏️ Practice questions (${practiceCountForSkill(activeSkill)})`}
                      </button>
                      {lessonStatus !== 'done' && (
                        <button
                          type="button"
                          onClick={startPractice}
                          className="btn-navy px-6 py-3.5 text-base sm:px-4 sm:text-[15px]"
                        >
                          <IconCheck className="h-5 w-5" />
                          I finished this lesson → practice
                        </button>
                      )}
                    </div>
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm font-semibold text-navy-600">More lesson options</summary>
                      <div className="mt-2.5 flex flex-wrap gap-2.5">
                      {hasSavedPractice && (
                        <button
                          type="button"
                          onClick={() => activeSkill && beginPractice(activeSkill, true)}
                          className="btn-ghost px-6 py-3.5 text-base"
                        >
                          Start over with new questions
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          printWorksheet(
                            activeSkill,
                            student ? `${student.first_name} ${student.last_name}` : studentName,
                            generatePracticeSet(activeSkill),
                          )
                        }
                        className="btn-ghost px-6 py-3.5 text-base"
                      >
                        <IconPrinter className="h-5 w-5" />
                        Print worksheet
                      </button>
                      </div>
                    </details>
                    <p className="mt-3.5 flex flex-wrap items-center gap-2 text-sm text-navy-500">
                      <SavedIndicator />
                      {hasSavedPractice
                        ? 'Your answers from last time are saved — Resume picks up right where you left off.'
                        : 'Answers save automatically as you go — safe to refresh.'}
                    </p>
                    <p className="mt-2 text-sm text-navy-500">
                      {practiceCountForSkill(activeSkill)} questions · type or tap your answer · earn{' '}
                      {COINS_PER_FIRST_TRY} Valor Coins for every first-try correct answer
                      (up to {practiceCountForSkill(activeSkill) * COINS_PER_FIRST_TRY}).
                    </p>
                  </div>
                </section>
              )}

              {phase === 'practice' && activeSkill && currentQuestion && (
                <section id="teacher-practice" className="card animate-fade-up scroll-mt-6 px-6 pb-32 pt-6 sm:px-8 sm:pb-28" aria-live="polite">
                  <button type="button" onClick={resetToLesson} className="btn-navy mb-5 min-h-[56px] px-7 py-3.5 text-lg">
                    ← Back to lesson
                  </button>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="page-eyebrow">
                      ✏️ Practice — questions · {studentName}'s workbook · {activeSkill.name}
                    </p>
                    <span className="flex flex-wrap items-center gap-2">
                      <SavedIndicator restored={restoredSession} status={saveStatus} />
                      <span className="pill bg-gold-50 text-gold-700 ring-gold-300">
                        <IconCheck className="h-3.5 w-3.5" />
                        {correctCount} correct
                      </span>
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-sm font-semibold text-navy-600">
                      <span>
                        Question {qIndex + 1} of {questions.length}
                      </span>
                      <span>{Math.round(((qIndex + (feedback ? 1 : 0)) / questions.length) * 100)}%</span>
                    </div>
                    <div className="mt-2 h-3.5 overflow-hidden rounded-full bg-navy-50 ring-1 ring-inset ring-navy-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500 transition-all duration-500"
                        style={{
                          width: `${((qIndex + (feedback?.kind === 'correct' || feedback?.kind === 'missed' ? 1 : 0)) / questions.length) * 100}%`,
                        }}
                      />
                    </div>
                  </div>

                  {currentQuestion.visual && (
                    <div className="mt-6">
                      <LessonVisual visual={currentQuestion.visual} />
                    </div>
                  )}

                  {currentQuestion.passage && (
                    <div className="mt-6 rounded-3xl border border-gold-200 bg-cream-50 px-5 py-4">
                      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-700">
                        Read this first
                      </p>
                      <p className="mt-2 text-lg leading-relaxed text-navy-800">
                        {currentQuestion.passage}
                      </p>
                    </div>
                  )}

                  <p className="mt-6 whitespace-pre-wrap font-display text-2xl font-semibold leading-snug text-navy-900 sm:text-[1.7rem]">
                    {currentQuestion.prompt}
                  </p>

                  {currentQuestion.kind === 'choice' ? (
                    <>
                    <p className="mt-6 text-[15px] font-semibold text-navy-600">
                      {selectedChoice
                        ? 'You have chosen an answer. Tap Submit answer when you are ready.'
                        : 'Tap one answer, then tap Submit answer below.'}
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {currentQuestion.choices?.map((choice) => {
                        const isPicked = selectedChoice === choice;
                        // Anti-cheat: green only on the student's OWN correct
                        // pick; a wrong pick is marked rose. The correct
                        // choice is never highlighted after a wrong answer.
                        const isRightPick = feedback?.kind === 'correct' && isPicked;
                        const isWrongPick =
                          (feedback?.kind === 'wrong' || feedback?.kind === 'missed') &&
                          (feedback.given??'').trim() === choice.trim();
                        const locked = feedback?.kind === 'correct' || feedback?.kind === 'missed';
                        return (
                          <button
                            key={choice}
                            type="button"
                            disabled={locked}
                            aria-pressed={isPicked}
                            onClick={() => setSelectedChoice(choice)}
                            className={`min-h-[60px] rounded-3xl border-2 px-5 py-3.5 text-left text-lg font-semibold transition duration-200 disabled:cursor-default ${
                              isRightPick
                                ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                                : isWrongPick
                                  ? 'border-rose-400 bg-rose-50 text-rose-800'
                                  : isPicked
                                  ? 'border-gold-500 bg-gold-50 text-navy-900 shadow-gold'
                                  : 'border-navy-100 bg-white text-navy-800 hover:border-gold-300 hover:bg-gold-50'
                            }`}
                          >
                            <span className="flex items-center justify-between gap-3">
                              <span>{choice}</span>
                              {isWrongPick ? (
                                <span aria-label="Your answer — not correct" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-500 font-bold text-white">
                                  ✕
                                </span>
                              ) : isPicked ? (
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gold-500 text-navy-950">
                                  <IconCheck className="h-4 w-4" />
                                </span>
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    </>
                  ) : (
                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <input
                        ref={answerInputRef}
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (feedback?.kind === 'correct' || feedback?.kind === 'missed') {
                              nextQuestion();
                            } else {
                              checkCurrent();
                            }
                          }
                        }}
                        inputMode={currentQuestion.kind === 'number' ? 'decimal' : 'text'}
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        placeholder={currentQuestion.placeholder ?? 'Type your answer'}
                        aria-label="Your answer"
                        disabled={feedback?.kind === 'correct' || feedback?.kind === 'missed'}
                        className={`input mt-0 min-h-[64px] w-full max-w-sm rounded-3xl px-6 text-center font-display text-3xl font-bold disabled:opacity-70 ${
                          feedback?.kind === 'wrong' || feedback?.kind === 'missed'
                            ? 'border-rose-400 bg-rose-50 text-rose-800'
                            : ''
                        }`}
                      />
                      {currentQuestion.unit && (
                        <span className="text-lg font-semibold text-navy-500">
                          {currentQuestion.unit}
                        </span>
                      )}
                    </div>
                  )}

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
                      <span className="mr-2 inline-flex align-[-3px]">
                        {feedback.kind === 'correct' ? (
                          <IconSparkle className="h-5 w-5 text-emerald-600" />
                        ) : (
                          <IconTeacher className="h-5 w-5" />
                        )}
                      </span>
                      {feedback.message}
                    </div>
                  )}

                  {/* Sticky tool bar: answer tools only. */}
                  <div className="sticky bottom-3 z-30 mt-7 flex flex-wrap items-center gap-2.5 rounded-3xl border border-gold-200 bg-white/95 p-3 shadow-soft backdrop-blur lg:flex-nowrap lg:gap-2 lg:p-2.5 [&>*]:shrink-0">
                    <button type="button" onClick={resetToLesson} className="btn-navy min-h-[56px] px-6 py-3.5 text-base">
                      ← Back to lesson
                    </button>
                    {questionCompleted ? (
                      <button
                        ref={nextButtonRef}
                        type="button"
                        onClick={nextQuestion}
                        className="btn-primary min-h-[64px] w-full px-10 py-4 text-xl focus:outline-none focus:ring-4 focus:ring-gold-300 sm:w-auto"
                      >
                        {qIndex + 1 >= questions.length ? 'See my results →' : 'Next question →'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={checkCurrent}
                        disabled={
                          currentQuestion.kind === 'choice' ? !selectedChoice : !input.trim()
                        }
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
                      onClick={() => setShowNotepad((v) => !v)}
                      aria-pressed={showNotepad}
                      className="btn-ghost min-h-[52px] px-6 py-3.5 text-base"
                    >
                      {showNotepad ? 'Hide notepad' : '📝 Notepad'}
                    </button>
                    <AskTeacher
                      className="min-h-[52px] px-5 py-3 text-base sm:px-4 sm:text-[15px]"
                      voiceURI={voiceURI}
                      context={{
                        parentId: user?.id ?? '',
                        studentId: selectedStudent ?? '',
                        studentName,
                        skill: activeSkill,
                        lesson,
                        question: currentQuestion,
                        mode: 'practice',
                        attempts,
                        completed: feedback?.kind === 'correct',
                      }}
                    />
                    {speechSupported && (
                      <button
                        type="button"
                        onClick={speaking === 'question' ? stopTeacherVoice : speakQuestion}
                        className="btn-ghost min-h-[52px] px-6 py-3 text-base"
                        aria-label="Hear this question read aloud"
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
                  <details className="mt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-navy-600">More practice options</summary>
                    <div className="mt-2.5 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            'Start over with new questions? The saved answers for this practice set will be cleared.',
                          )
                        ) {
                          beginPractice(activeSkill, true);
                        }
                      }}
                      className="btn-ghost px-6 py-3.5 text-base"
                    >
                      Start over
                    </button>
                    </div>
                  </details>

                  {showNotepad && (
                    <div className="mt-6">
                      <Notepad
                        key={`notepad-${qIndex}`}
                        questionNumber={qIndex + 1}
                        value={notepadByQuestion[qIndex] ?? ''}
                        onChange={(text) =>
                          setNotepadByQuestion((prev) => ({ ...prev, [qIndex]: text }))
                        }
                        onClear={() => {
                          setNotepadByQuestion((prev) => ({ ...prev, [qIndex]: '' }));
                          setSentNotes((prev) =>
                            prev.filter((n) => n.questionIndex !== qIndex),
                          );
                        }}
                        onUseAsAnswer={
                          currentQuestion.kind === 'choice'
                            ? undefined
                            : () => setInput((notepadByQuestion[qIndex] ?? '').trim())
                        }
                      />
                    </div>
                  )}

                  {showBoard && (
                    <div className="mt-6">
                      <DrawingBoard
                        key={`workbook-${qIndex}`}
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
                </section>
              )}

              {phase === 'results' && activeSkill && (
                <section className="card animate-fade-up overflow-hidden">
                  <div className="navy-panel px-6 py-8 text-center text-white sm:px-8">
                    <div className="relative">
                      <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-gold-200">
                        Workbook complete
                      </p>
                      <p className="mt-3 font-display text-6xl font-bold tracking-tight">
                        {correctCount}
                        <span className="text-gold-300">/{questions.length}</span>
                      </p>
                      <p className="mt-2 text-lg text-navy-100">
                        {scorePct >= 90
                          ? `Strong, careful work, ${studentName}. You understood this lesson well.`
                          : scorePct >= 80
                            ? `Solid work, ${studentName}. Most of this is secure; the missed questions show what to review.`
                            : scorePct >= 60
                              ? `You stayed with it, ${studentName}. This skill is still developing, and more practice will help.`
                              : `This was a hard set, ${studentName}. We will break it into smaller pieces and practice again.`}
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <span className="pill bg-white/10 text-navy-100 ring-white/25">
                          {scorePct}% correct
                        </span>
                        <span className="pill bg-white/10 text-navy-100 ring-white/25">
                          {firstTryCorrect} first-try
                        </span>
                        {coinsEarned > 0 && (
                          <span className="pill bg-gold-400/20 text-gold-100 ring-gold-300/40">
                            <ValorCoin className="h-4 w-4" /> +{coinsEarned} Valor Coins
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 py-6 sm:px-8">
                    <p className="text-[16px] leading-relaxed text-navy-700">
                      <span className="font-bold text-navy-900">{activeSkill.name}</span> ·{' '}
                      {activeSkill.subject}
                      {activeSkill.skill_code ? ` · ${activeSkill.skill_code}` : ''}.
                    </p>
                    {gradePosted && (
                      <div className="alert-success mt-4">
                        <IconCheck className="mt-0.5 h-5 w-5 shrink-0" />
                        <span>
                          {gradePosted}. {isStudentPortal ? 'Ask your parent to mark mastery when you are ready.' : 'Grades post automatically — you decide mastery.'}
                        </span>
                      </div>
                    )}
                    {recommendationNote && !masteredNow && (
                      <div className="alert-success mt-4">
                        <IconCheck className="mt-0.5 h-5 w-5 shrink-0" />
                        <span>{recommendationNote}</span>
                      </div>
                    )}
                    {saveNote && <div className="alert-error mt-4">{saveNote}</div>}
                    {answerLog.some(e=>!e.correct) && (
                      <div className="mt-5">
                        <h3 className="font-display text-xl font-semibold text-navy-900">{isStudentPortal ? 'Questions to review with your parent' : 'Review together — missed questions'}</h3>
                        <p className="mt-1 text-[15px] text-navy-600">This review is read-only — answers cannot be changed here. Retaking starts a fresh practice set.</p>
                        <ul className="mt-3 space-y-3">
                          {answerLog.filter(e=>!e.correct).map(e=>{const q=questions[e.questionIndex];return(
                            <li key={e.questionIndex} className="rounded-2xl border border-rose-100 bg-rose-50/60 px-5 py-4">
                              <p className="whitespace-pre-wrap text-[17px] font-semibold text-navy-900">{e.prompt}</p>
                              <p className="mt-2 text-[15px] text-navy-700">{studentName} answered: <strong>{e.given||'(blank)'}</strong>
                              {!isStudentPortal && q && <> · Correct answer: <strong>{q.answer}{q.unit?` ${q.unit}`:''}</strong></>}</p>
                              {!isStudentPortal && q && <p className="mt-1.5 text-[15px] text-navy-600">{q.explanation}</p>}
                            </li>);})}
                        </ul>
                      </div>
                    )}
                    {sentDrawings.length > 0 && (
                      <div className="mt-5 rounded-3xl border border-gold-200 bg-gold-50 px-5 py-4">
                        <p className="font-display text-lg font-semibold text-navy-900">
                          🎨 Drawings sent with answers ({sentDrawings.length})
                        </p>
                        <p className="mb-3 mt-1 text-[15px] text-navy-700">
                          {isStudentPortal
                            ? 'Your parent can see these with your answers. Nice work showing your thinking!'
                            : `${studentName} chose to send these drawings — tap one to see it big.`}
                        </p>
                        <DrawingGallery drawings={sentDrawings} studentName={studentName} />
                      </div>
                    )}
                    {sentNotes.length > 0 && (
                      <div className="mt-5 rounded-3xl border border-gold-200 bg-gold-50 px-5 py-4">
                        <p className="font-display text-lg font-semibold text-navy-900">
                          📝 Notepad pages sent with answers ({sentNotes.length})
                        </p>
                        <p className="mb-3 mt-1 text-[15px] text-navy-700">
                          {isStudentPortal
                            ? 'Your parent can read your typed work with your answers. Nice work showing your thinking!'
                            : `${studentName} typed this work on the notepad — read it with each answer.`}
                        </p>
                        <NoteGallery notes={sentNotes} studentName={studentName} />
                      </div>
                    )}

                    {masteredNow ? (
                      <div className="alert-success mt-5">
                        <IconCheck className="mt-0.5 h-5 w-5 shrink-0" />
                        <span>
                          You approved mastery for “{activeSkill.name}” — {studentName} earned{' '}
                          {COIN_AWARDS.mastery} Valor Coins. The next skill in the path is
                          ready in the Up next list.
                        </span>
                      </div>
                    ) : isStudentPortal && activeLevel !== 'Mastered' ? (
                      <div className="mt-5 rounded-3xl border border-gold-200 bg-gold-50 px-5 py-4">
                        <p className="font-display text-lg font-semibold text-navy-900">
                          {scorePct >= 80 ? 'Strong, careful work.' : 'You stayed with it. More practice will make this feel easier.'}
                        </p>
                        <p className="mt-1 text-[15px] leading-relaxed text-navy-700">
                          Ask your parent to approve mastery for “{activeSkill.name}” when
                          they have seen you do it on your own.
                        </p>
                      </div>
                    ) : scorePct >= 80 && activeLevel !== 'Mastered' ? (
                      <div className="mt-5 rounded-3xl border border-emerald-200 bg-emerald-50 px-5 py-4">
                        <p className="font-display text-lg font-semibold text-emerald-900">
                          Ready for parent mastery check
                        </p>
                        <p className="mt-1 text-[15px] leading-relaxed text-emerald-800">
                          {studentName} scored {scorePct}% on this practice. If you have seen{' '}
                          {studentName} show this skill independently, you can approve mastery
                          now (+{COIN_AWARDS.mastery} Valor Coins)
                          {recommendationNote ? ', or decide later from the approval queue on the Dashboard' : ''}.
                          If not, keep practicing — there is no rush.
                        </p>
                        <button
                          type="button"
                          disabled={savingLevel}
                          onClick={() => parentSetLevel('Mastered')}
                          className="btn-navy mt-4 px-6 py-3 text-base"
                        >
                          <IconCheck className="h-5 w-5" />
                          {savingLevel ? 'Saving…' : `Approve mastery for ${studentName}`}
                        </button>
                      </div>
                    ) : activeLevel !== 'Mastered' ? (
                      <div className="mt-5 rounded-3xl border border-navy-100 bg-cream-50 px-5 py-4">
                        <p className="text-[15px] leading-relaxed text-navy-700">
                          Parent note: mark this skill as Practicing to show it is in progress,
                          or run another practice set. Mastery can be approved any time from
                          Skill Mastery when {studentName} is ready.
                        </p>
                        <button
                          type="button"
                          disabled={savingLevel || activeLevel === 'Practicing'}
                          onClick={() => parentSetLevel('Practicing')}
                          className="btn-ghost mt-3 px-5 py-2.5"
                        >
                          {activeLevel === 'Practicing'
                            ? 'Already marked Practicing'
                            : savingLevel
                              ? 'Saving…'
                              : 'Mark as Practicing'}
                        </button>
                      </div>
                    ) : null}

                    <div className="mt-6 flex flex-wrap gap-3">
                      <button type="button" onClick={startPractice} className="btn-primary px-6 py-3.5 text-base">
                        <IconBook className="h-5 w-5" />
                        Practice again
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          // Subject done today: move to the next subject
                          // still on today's list, not another lesson in
                          // the finished subject.
                          const gradeNum =
                            gradeBand === 'Kindergarten'
                              ? 0
                              : Number(gradeBand.replace('Grade ', ''));
                          const nextSubject = subjectsForGrade(gradeNum).find(
                            (s) => s !== subject && !doneToday.has(s),
                          );
                          if (nextSubject) handleSubjectChange(nextSubject);
                          else { userChoseInPageRef.current = true; setPickedSkillId(null); resetToLesson(); }
                        }}
                        className="btn-ghost px-6 py-3.5 text-base"
                      >
                        ✅ {subject} done today — next subject
                        <IconArrowRight className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                </section>
              )}

              {/* Evidence log (parent portal only) ------------------------- */}
              {!isStudentPortal && (
              <details className="card animate-fade-up mt-6 px-6 py-5 sm:px-8">
                <summary className="cursor-pointer font-display text-lg font-semibold text-navy-900">Parent: recent practice evidence</summary>
              <section className="mt-4">
                <h3 className="section-title">Recent workbook practice</h3>
                <p className="mt-1 text-sm text-navy-500">
                  Evidence of {studentName}'s work — saved for your records and reports.
                </p>
                {sessionsNote ? (
                  <p className="mt-4 rounded-2xl border border-gold-200 bg-gold-50 px-4 py-3 text-sm font-medium text-gold-800">
                    {sessionsNote}
                  </p>
                ) : sessions.length === 0 ? (
                  <p className="mt-4 text-[15px] text-navy-600">
                    No practice sessions yet. Finish a workbook set above and it will appear here.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-navy-50">
                    {sessions.map((session) => {
                      const sessionSkill = skillById.get(session.skill_id);
                      return (
                        <li key={session.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${SUBJECT_DOTS[session.subject]}`} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold text-navy-900">
                              {sessionSkill?.name ?? session.subject}
                            </span>
                            <span className="block text-[13px] text-navy-500">
                              {new Date(session.created_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}{' '}
                              · {session.subject}
                            </span>
                          </span>
                          <span
                            className={`pill ${
                              session.score_pct >= 80
                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                : session.score_pct >= 60
                                  ? 'bg-gold-50 text-gold-700 ring-gold-300'
                                  : 'bg-navy-50 text-navy-600 ring-navy-200'
                            }`}
                          >
                            {session.correct}/{session.total} · {Math.round(session.score_pct)}%
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
              </details>
              )}

              {/* Ask-the-Teacher log — collapsed, parent only -------------- */}
              {!isStudentPortal && student && (
                <details className="card animate-fade-up mt-4 px-6 py-5 sm:px-8">
                  <summary className="cursor-pointer font-display text-lg font-semibold text-navy-900">Parent: questions {studentName} asked the teacher</summary>
                  <div className="mt-4"><RecentTeacherQuestions student={student} /></div>
                </details>
              )}
            </div>

            {/* Up next + search — collapsed below the lesson, not beside it. */}
            <details className="card animate-fade-up mt-6 px-5 py-5">
              <summary className="cursor-pointer font-display text-lg font-semibold text-navy-900">
                Up next &amp; choose a different skill
              </summary>
            <aside className="mt-5 space-y-6">
              <section className="card animate-fade-up px-5 py-5" style={{ animationDelay: '180ms' }}>
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950 shadow-gold">
                    <IconSparkle className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="section-title text-lg">Up next for {studentName}</h3>
                    <p className="text-[13px] text-navy-500">
                      {subject} · {gradeBand} path
                      {subjectDoneToday
                        ? ' · ✅ done today — these are for tomorrow / optional review'
                        : ''}
                    </p>
                  </div>
                </div>

                {queue.length === 0 ? (
                  <p className="mt-4 text-[15px] leading-relaxed text-navy-600">
                    Every {subject} skill is mastered — amazing! Pick any skill below to
                    review, or switch subjects.
                  </p>
                ) : (
                  <ol className="mt-4 space-y-2.5">
                    {queue.map((rec, i) => {
                      const isActive = activeSkill?.id === rec.skill.id;
                      return (
                        <li key={rec.skill.id}>
                          <button
                            type="button"
                            onClick={() => pickSkill(rec.skill.id)}
                            aria-pressed={isActive}
                            className={`w-full rounded-3xl border-2 px-4 py-3.5 text-left transition duration-200 ${
                              isActive
                                ? 'border-gold-500 bg-gold-50 shadow-gold'
                                : 'border-navy-100 bg-white hover:border-gold-300 hover:bg-gold-50'
                            }`}
                          >
                            <span className="flex items-start gap-3">
                              <span
                                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-display text-[13px] font-bold ${
                                  i === 0
                                    ? 'bg-gradient-to-br from-gold-300 to-gold-500 text-navy-950'
                                    : 'bg-navy-50 text-navy-600 ring-1 ring-navy-100'
                                }`}
                              >
                                {i + 1}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block font-semibold leading-snug text-navy-900">
                                  {rec.skill.name}
                                </span>
                                <span className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <span className={`pill ${LEVEL_PILLS[rec.level]}`}>{rec.level}</span>
                                  {rec.skill.skill_code && (
                                    <span className="font-mono text-[11px] font-semibold text-navy-400">
                                      {rec.skill.skill_code}
                                    </span>
                                  )}
                                </span>
                                <span className="mt-1.5 block text-[13px] leading-relaxed text-navy-500">
                                  {rec.reason}
                                </span>
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
                <p className="mt-4 text-[13px] leading-relaxed text-navy-500">
                  {isStudentPortal ? 'Tap a skill to learn it next.' : 'The teacher recommends; you decide. Tap any skill to teach it instead.'}
                </p>
              </section>

              <section className="card animate-fade-up px-5 py-5" style={{ animationDelay: '240ms' }}>
                <h3 className="section-title text-lg">Choose a different skill</h3>
                <label className="label mt-3">
                  Search {subject}
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Skill name, code, or domain…"
                    className="input rounded-full"
                  />
                </label>
                {search.trim() && (
                  <ul className="mt-3 space-y-2">
                    {searchResults.length === 0 ? (
                      <li className="text-sm text-navy-500">No matching skills in {subject}.</li>
                    ) : (
                      searchResults.map((skill) => (
                        <li key={skill.id}>
                          <button
                            type="button"
                            onClick={() => pickSkill(skill.id)}
                            className="w-full rounded-2xl border border-navy-100 bg-white px-4 py-3 text-left transition hover:border-gold-300 hover:bg-gold-50"
                          >
                            <span className="block font-semibold leading-snug text-navy-900">
                              {skill.name}
                            </span>
                            <span className="mt-0.5 block text-[13px] text-navy-500">
                              {skill.grade_band ?? ''}
                              {skill.domain ? ` · ${skill.domain}` : ''}
                              {skill.skill_code ? ` · ${skill.skill_code}` : ''}
                            </span>
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                )}
                {student && (
                  <div className="mt-5 flex items-center gap-3 rounded-3xl bg-cream-100 px-4 py-3.5">
                    <Avatar firstName={student.first_name} lastName={student.last_name} />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-navy-900">
                        {student.first_name} {student.last_name}
                      </p>
                      <p className="text-[13px] text-navy-500">
                        {gradeBand} · {student.coins} Valor Coins ·{' '}
                        {student.reward_world === 'garage' ? 'Garage' : 'Avatar Studio'}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            </aside>
            </details>
          </div>
          )}
        </>
      )}

      {/* Floating Ask the Teacher lives in Layout (always visible on /teacher). */}
    </div>
  );
}
