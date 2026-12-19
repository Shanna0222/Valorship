import { supabase } from './supabaseClient';
import type { Lesson } from './lessons';
import type { PracticeQuestion } from './practice';
import type { Skill } from './types';

/* ---------------------------------------------------------------------------
   "Ask the Teacher" help engine.
   Rhea can ask for help any time: explain it another way, word meanings,
   a worked example, progressive hints, or her own typed question. Answers
   are rule-based from the lesson's taught facts/vocabulary/steps, so help
   stays inside teach-then-test. The practice answer is never given away
   (guiding questions instead) until the question is answered correctly.
   A missed question never unlocks the answer (anti-cheat, Dec 18).
   Friday Test mode only clarifies wording and defines words — no hints.
   Every interaction is logged (localStorage + optional teacher_questions
   table) so parents can spot confusion patterns.
--------------------------------------------------------------------------- */

export type AskMode = 'lesson' | 'practice' | 'multiplication' | 'friday-test';
export type AskKind = 'explain' | 'word' | 'example' | 'hint' | 'free-text';

export interface AskContext {
  parentId: string;
  studentId: string;
  studentName: string;
  skill: Skill | null;
  lesson: Lesson | null;
  question: PracticeQuestion | null;
  mode: AskMode;
  /** Attempts already used on the current question. */
  attempts: number;
  /** True only once answered correctly (full help OK). Missed ≠ completed. */
  completed: boolean;
}

export interface HelpAnswer {
  title: string;
  lines: string[];
}

export interface TeacherQuestionLog {
  id: string;
  parent_id: string;
  student_id: string;
  skill_id: string | null;
  skill_name: string | null;
  subject: string | null;
  mode: AskMode;
  kind: AskKind;
  question_text: string;
  created_at: string;
}

const LOG_KEY = 'valorship.teacherQuestions.v1';
const LOG_CAP = 200;

/* ------------------------------------------------------------------ */
/* Logging (localStorage always; Supabase when schema-ask.sql has run) */
/* ------------------------------------------------------------------ */

function readLocalLog(): TeacherQuestionLog[] {
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    const rows = raw ? (JSON.parse(raw) as TeacherQuestionLog[]) : [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export function logTeacherQuestion(
  ctx: AskContext,
  kind: AskKind,
  questionText: string,
): void {
  const entry: TeacherQuestionLog = {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `tq-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    parent_id: ctx.parentId,
    student_id: ctx.studentId,
    skill_id: ctx.skill?.id ?? null,
    skill_name: ctx.skill?.name ?? (ctx.mode === 'multiplication' ? 'Multiplication practice' : null),
    subject: ctx.skill?.subject ?? (ctx.mode === 'multiplication' ? 'Math' : null),
    mode: ctx.mode,
    kind,
    question_text: questionText.slice(0, 500),
    created_at: new Date().toISOString(),
  };
  try {
    const rows = [entry, ...readLocalLog()].slice(0, LOG_CAP);
    window.localStorage.setItem(LOG_KEY, JSON.stringify(rows));
  } catch {
    /* storage full/blocked — Supabase insert below may still land */
  }
  if (supabase) {
    // Fire-and-forget; missing table (schema-ask.sql not run) is fine.
    supabase
      .from('teacher_questions')
      .insert({
        id: entry.id,
        parent_id: entry.parent_id,
        student_id: entry.student_id,
        skill_id: entry.skill_id,
        skill_name: entry.skill_name,
        subject: entry.subject,
        mode: entry.mode,
        kind: entry.kind,
        question_text: entry.question_text,
      })
      .then(
        () => undefined,
        () => undefined,
      );
  }
}

/** Recent questions for parent view: Supabase rows merged with local ones. */
export async function fetchRecentTeacherQuestions(
  studentId: string,
  limit = 8,
): Promise<TeacherQuestionLog[]> {
  const local = readLocalLog().filter((r) => r.student_id === studentId);
  let remote: TeacherQuestionLog[] = [];
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('teacher_questions')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (!error && data) remote = data as TeacherQuestionLog[];
    } catch {
      /* table not created yet — local log still shows */
    }
  }
  const seen = new Set<string>();
  return [...remote, ...local]
    .filter((r) => {
      if (seen.has(r.id)) return false;
      seen.add(r.id);
      return true;
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}

export const ASK_KIND_LABELS: Record<AskKind, string> = {
  explain: 'asked for another explanation',
  word: 'asked what a word means',
  example: 'asked for an example',
  hint: 'asked for a hint',
  'free-text': 'asked a question',
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const COMMON_TERMS: Record<string, string> = {
  sum: 'the answer when you add numbers together',
  difference: 'the answer when you subtract; how far apart two numbers are',
  product: 'the answer when you multiply',
  quotient: 'the answer when you divide',
  factor: 'a number you multiply by another number',
  multiple: 'a number you get by multiplying, like 6, 12, 18 are multiples of 6',
  fraction: 'a part of a whole, written with a top number and a bottom number',
  numerator: 'the top number of a fraction — how many parts you have',
  denominator: 'the bottom number of a fraction — how many equal parts the whole is cut into',
  equal: 'exactly the same amount',
  estimate: 'a reasonable judgment about an amount, based on what you know',
  round: 'to change a number to the nearest neat number, like 47 rounds to 50',
  perimeter: 'the distance all the way around a shape',
  area: 'how much flat space a shape covers',
  'main idea': 'what a text is mostly about',
  inference: 'a conclusion you reach by combining clues in the text with what you already know',
  evidence: 'clues or proof that support an idea',
  vocabulary: 'the words you know and what they mean',
  synonym: 'a word that means almost the same as another word',
  antonym: 'a word that means the opposite of another word',
  noun: 'a person, place, thing, or idea',
  verb: 'an action word — something you can do',
  adjective: 'a describing word',
  habitat: 'the natural home of a plant or animal',
  adaptation: 'a body part or behavior that helps a living thing survive',
  producer: 'a living thing that makes its own food, like a plant',
  consumer: 'a living thing that eats other living things for food',
  evaporation: 'when liquid water turns into invisible water vapor and rises',
  condensation: 'when water vapor cools and turns back into tiny liquid drops',
  precipitation: 'water falling from clouds — rain, snow, sleet, or hail',
  compass: 'a tool that shows direction — north, south, east, and west',
  'compass rose': 'the star-shaped symbol on a map that shows directions',
  scale: 'on a map, how much smaller the map is than the real place',
  legend: 'the box on a map that explains what the symbols mean (also called the key)',
  key: 'on a map, the box that explains what the symbols mean',
  government: 'the people and rules that run a community, state, or country',
  constitution: 'the written plan of rules for how a government works',
  budget: 'a plan for how to spend and save money',
  algorithm: 'a step-by-step set of instructions to solve a problem',
  password: 'a secret word or phrase that protects an account',
};

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Never hand over the current practice/test answer: blank it out of any
 * help text until the question is answered correctly.
 */
function guardAnswer(lines: string[], ctx: AskContext): string[] {
  if (ctx.completed || !ctx.question) return lines;
  const variants = [...new Set([ctx.question.answer, ...(ctx.question.accepted ?? []),
    ctx.question.numericAnswer !== undefined ? String(ctx.question.numericAnswer) : '',
    (ctx.question.answer ?? '').replace(/,/g, '')])]
    .map(v => (v ?? '').trim()).filter(v => v.length >= 1)
    .sort((a,b)=>b.length-a.length);
  let out = lines;
  for (const v of variants) {
    const pattern = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(v)}(?![A-Za-z0-9])`, 'gi');
    out = out.map((line) => line.replace(pattern, '____'));
  }
  return out;
}

interface MathProblem {
  a: number;
  op: '×' | '÷' | '+' | '−';
  b: number;
}

function parseMath(prompt: string): MathProblem | null {
  const m = prompt.replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(×|x|\*|÷|\/|\+|−|-)\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const opRaw = m[2];
  const op: MathProblem['op'] =
    opRaw === '×' || opRaw === 'x' || opRaw === '*'
      ? '×'
      : opRaw === '÷' || opRaw === '/'
        ? '÷'
        : opRaw === '+'
          ? '+'
          : '−';
  return { a: Number(m[1]), op, b: Number(m[3]) };
}

function mathResult(p: MathProblem): number {
  switch (p.op) {
    case '×':
      return p.a * p.b;
    case '÷':
      return p.b === 0 ? NaN : p.a / p.b;
    case '+':
      return p.a + p.b;
    case '−':
      return p.a - p.b;
  }
}

function fmtNum(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString('en-US') : String(Math.round(n * 100) / 100);
}

/** A similar-but-different math problem, fully worked. */
function similarMathExample(p: MathProblem): string[] {
  // Shift both numbers so the example never matches the real question.
  const a = p.a >= 4 ? p.a - 2 : p.a + 2;
  let b = p.b >= 4 ? p.b - 1 : p.b + 2;
  if (p.op === '÷') {
    // Keep it clean: b groups, a = b × small number.
    b = Math.max(2, Math.min(9, b));
    const each = Math.max(2, Math.min(9, Math.round(p.a / Math.max(1, p.b)) - 1 || 3));
    const total = b * each;
    return [
      `Let's work through a similar problem together: ${total} ÷ ${b}.`,
      `Picture ${b} empty circles. Share ${total} dots one at a time, round and round, until they are gone.`,
      `Each circle ends with ${each} dots, so ${total} ÷ ${b} = ${each}.`,
      `Now try the same sharing with your numbers. Take your time.`,
    ];
  }
  const ex: MathProblem = { a, op: p.op, b };
  const result = mathResult(ex);
  if (p.op === '×') {
    const counts = Array.from({ length: a }, (_, i) => fmtNum(b * (i + 1))).join(', ');
    return [
      `Let's work through a similar problem together: ${a} × ${b}.`,
      `That means ${a} groups of ${b}. Skip-count by ${b}, ${a} times: ${counts}.`,
      `So ${a} × ${b} = ${fmtNum(result)}.`,
      `Now try the same skip-counting with your problem, or draw the groups on the drawing board.`,
    ];
  }
  if (p.op === '+') {
    return [
      `Let's work through a similar problem together: ${a} + ${b}.`,
      `Start at ${a} on a number line and hop forward ${b} more: you land on ${fmtNum(result)}.`,
      `So ${a} + ${b} = ${fmtNum(result)}. Now count on the same way with your numbers.`,
    ];
  }
  return [
    `Let's work through a similar problem together: ${a} − ${b}.`,
    `Start at ${a} and hop backward ${b}: you land on ${fmtNum(result)}.`,
    `So ${a} − ${b} = ${fmtNum(result)}. Now count back the same way with your numbers.`,
  ];
}

const ANALOGIES: { match: RegExp; text: string }[] = [
  { match: /multipl|times|array|groups of/i, text: 'Think of multiplication like egg cartons: every carton holds the same number of eggs, and you count carton by carton instead of egg by egg.' },
  { match: /divid|sharing|equal groups/i, text: 'Think of division like dealing cards: you hand them out one at a time, round and round, so everybody ends up with the same amount.' },
  { match: /fraction/i, text: 'Think of a fraction like a pizza cut into equal slices: the bottom number says how many slices the whole pizza was cut into, the top number says how many slices you have.' },
  { match: /add|sum/i, text: 'Think of adding like putting two piles of marbles into one bowl — nothing disappears, the bowl just holds both piles together.' },
  { match: /subtract|difference/i, text: 'Think of subtracting like taking cookies off a plate: start with the whole plate, take some away, and count what is left.' },
  { match: /place value|tens|hundreds/i, text: 'Think of place value like money: a digit in the tens place is worth ten times the same digit in the ones place, just like a dime is worth ten pennies.' },
  { match: /main idea/i, text: 'Think of the main idea like an umbrella: every detail in the text fits under it. If a detail does not fit under the umbrella, it is probably not the main idea.' },
  { match: /map|compass|geograph/i, text: 'Think of a map like a picture of a place taken from a bird flying way up high — everything is shrunk, but it is still in the right spot compared to everything else.' },
  { match: /life cycle|seed|plant/i, text: 'Think of a life cycle like a circle story: it starts small, grows, makes new life, and the circle starts again — it never really ends.' },
  { match: /water cycle|evaporat|condensat/i, text: 'Think of the water cycle like water taking a round trip: up into the sky, gathering in clouds, falling back down, and collecting to start again.' },
  { match: /food chain|producer|consumer/i, text: 'Think of a food chain like a line of dominoes of energy: the sun feeds the plant, the plant feeds the animal, and that animal may feed another.' },
  { match: /government|constitution|law/i, text: 'Think of government like the rulebook and referees for a whole community: the rules keep things fair and safe, and leaders are chosen to follow them.' },
  { match: /spell/i, text: 'Think of spelling patterns like word families: words that rhyme or share a pattern usually share the same letters, so learn the family once and you can spell them all.' },
];

/* ------------------------------------------------------------------ */
/* Help content builders                                               */
/* ------------------------------------------------------------------ */

/** Words the student can tap: lesson vocab + fact terms + common terms in the prompt. */
export function askableWords(ctx: AskContext): { word: string; definition: string }[] {
  const out: { word: string; definition: string }[] = [];
  const seen = new Set<string>();
  const push = (word: string, definition: string) => {
    const key = normalize(word);
    if (!key || seen.has(key) || !definition) return;
    seen.add(key);
    out.push({ word, definition });
  };
  ctx.lesson?.vocabulary.forEach((v) => push(v.word, v.definition));
  ctx.lesson?.facts.forEach((f) => push(f.term, f.definition));
  const haystack = normalize(
    `${ctx.question?.prompt ?? ''} ${ctx.skill?.name ?? ''} ${ctx.lesson?.strategyName ?? ''}`,
  );
  Object.entries(COMMON_TERMS).forEach(([word, definition]) => {
    if (haystack.includes(normalize(word))) push(word, definition);
  });
  return out.slice(0, 10);
}

function clarifyWording(ctx: AskContext): HelpAnswer {
  const prompt = ctx.question?.prompt ?? '';
  const lines: string[] = [];
  const lower = prompt.toLowerCase();
  if (/which (of|one)|choose|select/.test(lower)) {
    lines.push('This question asks you to pick the one choice that fits best. Read every choice before you decide.');
  } else if (/how many|how much|total/.test(lower)) {
    lines.push('This question asks for an amount — a number. Look for the numbers in the question and what they count.');
  } else if (/why|explain|describe/.test(lower)) {
    lines.push('This question asks you to explain the reason, not just name something. Think about what you learned in the lesson about this.');
  } else if (/what does|what is|define|means/.test(lower)) {
    lines.push('This question asks what something means or what it is called. Think back to the words to know from the lesson.');
  } else if (/true or false|true statement/.test(lower)) {
    lines.push('This question asks which statement is true. Check each choice against what the lesson taught.');
  } else {
    lines.push('Read the question slowly one more time. Find the words that tell you what to do — like find, choose, or how many.');
  }
  if (ctx.question?.passage) {
    lines.push('The passage above the question contains the information you need. Reread it and look for the part that discusses this.');
  }
  const words = askableWords(ctx).slice(0, 3);
  words.forEach((w) => lines.push(`“${w.word}” means: ${w.definition}.`));
  lines.push('Because this is a test, I can explain the wording and the words, but I cannot help you toward the answer. Use what you learned this week, and take your time.');
  return { title: 'Understanding the question', lines };
}

export function explainAnotherWay(ctx: AskContext): HelpAnswer {
  if (ctx.mode === 'friday-test') return clarifyWording(ctx);
  const name = ctx.studentName;
  const lines: string[] = [];
  const math = ctx.question ? parseMath(ctx.question.prompt) : null;
  const topicText = `${ctx.skill?.name ?? ''} ${ctx.skill?.domain ?? ''} ${ctx.lesson?.strategyName ?? ''} ${ctx.question?.prompt ?? ''}`;
  const analogy = ANALOGIES.find((a) => a.match.test(topicText));
  lines.push(`Certainly, ${name}. Let's look at it from a different angle.`);
  if (analogy) lines.push(analogy.text);

  if (math && ctx.question) {
    if (math.op === '×') {
      lines.push(`Your problem, ${math.a} × ${math.b}, means ${math.a} groups with ${math.b} in every group.`);
      lines.push(`Two ways to solve it: skip-count by ${math.b} exactly ${math.a} times, or draw ${math.a} circles with ${math.b} dots each on the drawing board and count all the dots.`);
    } else if (math.op === '÷') {
      lines.push(`Your problem, ${math.a} ÷ ${math.b}, means sharing ${math.a} things equally into ${math.b} groups.`);
      lines.push(`Draw ${math.b} circles and deal dots one at a time, round and round, until all ${math.a} are shared. The dots in one circle are the answer.`);
      lines.push(`A useful check: division and multiplication are partners. Ask yourself, “${math.b} times what makes ${math.a}?”`);
    } else if (math.op === '+') {
      lines.push(`Your problem, ${math.a} + ${math.b}, means starting with ${math.a} and joining ${math.b} more.`);
      lines.push(`Try counting on: start at the bigger number and count up the smaller number of hops. The drawing board can serve as a number line.`);
    } else {
      lines.push(`Your problem, ${math.a} − ${math.b}, means starting with ${math.a} and taking ${math.b} away.`);
      lines.push(`Try counting back from ${math.a}, or count up from ${math.b} to ${math.a} — the hops you count are the difference.`);
    }
    lines.push(...similarMathExample(math).slice(0, 2));
  } else if (ctx.lesson) {
    // Complete-set lessons: explain with the fact this question is actually
    // about (matched by term/meaning in the prompt), plus its neighbors in
    // the set — never only the first three facts.
    const promptText = normalize(ctx.question?.prompt ?? '');
    const relevantIdx = ctx.lesson.facts.findIndex(
      (f) =>
        promptText.includes(normalize(f.term)) ||
        promptText.includes(normalize(f.definition.split(' — ')[0])),
    );
    const facts =
      relevantIdx >= 0
        ? ctx.lesson.facts.slice(Math.max(0, relevantIdx - 1), relevantIdx + 2)
        : ctx.lesson.facts.slice(0, 3);
    facts.forEach((f) => {
      lines.push(`${cap(f.term)}: ${f.definition}. For example, ${lowerFirst(f.example)}`);
    });
    const steps = ctx.lesson.teachSteps
      .filter((s) => !ctx.lesson!.facts.some((f) => s.startsWith(`${f.term}:`)))
      .slice(0, 3);
    if (steps.length) {
      lines.push(`Our strategy is called “${ctx.lesson.strategyName}.” The small steps are:`);
      steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
    }
    if (ctx.question) {
      lines.push('Now look at your question again: which of those ideas is it asking about? Say it in your own words first, then answer.');
    }
  } else if (ctx.skill) {
    lines.push(`Today's skill is “${ctx.skill.name}.” ${ctx.skill.teaching_objective ?? ''}`.trim());
    lines.push("Let's break it into smaller parts. What do you already know, and what is the first step?");
  } else {
    lines.push(`Hello, ${ctx.studentName}. Choose a lesson or a question, then tap Ask the Teacher and I will explain it another way, show an example, or offer a hint.`);
    lines.push('You may also type your own question below.');
  }
  if (ctx.completed && ctx.question) {
    lines.push(`Full explanation: the answer is ${ctx.question.answer}${ctx.question.unit ? ` ${ctx.question.unit}` : ''}. ${ctx.question.explanation}`);
  }
  return { title: 'Explain it another way', lines: guardAnswer(lines, ctx) };
}

export function showExample(ctx: AskContext): HelpAnswer {
  if (ctx.mode === 'friday-test') return clarifyWording(ctx);
  const lines: string[] = [];
  const math = ctx.question ? parseMath(ctx.question.prompt) : null;
  if (math) {
    lines.push(...similarMathExample(math));
  }
  if (ctx.lesson?.visual?.caption) {
    lines.push(`👀 Look at the picture in your lesson: ${ctx.lesson.visual.caption}`);
  }
  if (!math && ctx.lesson && ctx.lesson.workedExamples.length) {
    const ex =
      ctx.lesson.workedExamples.find((e) => e.problem !== ctx.question?.prompt) ??
      ctx.lesson.workedExamples[0];
    lines.push(`Let's work through a similar example together: ${ex.problem}`);
    ex.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
    lines.push(`Answer: ${ex.answer}. Now try yours the same way, one step at a time.`);
  } else if (!math && ctx.lesson && ctx.lesson.facts.length) {
    const fact = ctx.lesson.facts[0];
    lines.push(`Here is an example from the lesson: ${fact.example}`);
    if (fact.nonExample) lines.push(`And this would NOT count: ${fact.nonExample}`);
    lines.push('Compare your question to that example — what is the same, and what is different?');
  } else if (!math) {
    lines.push("Let's look at a smaller example first, then you can try your question.");
    lines.push('First, say what the question is asking in your own words. Then take one step at a time, checking each step before moving to the next.');
  }
  if (ctx.completed && ctx.question) {
    lines.push(`For your question, the answer is ${ctx.question.answer}. ${ctx.question.explanation}`);
  }
  return { title: 'Show me an example', lines: guardAnswer(lines, ctx) };
}

/** Progressive hints, levels 1–3. Practice/multiplication only. */
export function progressiveHint(ctx: AskContext, level: number): HelpAnswer {
  const lines: string[] = [];
  const q = ctx.question;
  const math = q ? parseMath(q.prompt) : null;
  if (level <= 1) {
    lines.push(q?.hint ? `Hint: ${q.hint}` : 'Hint: reread the question slowly and underline what it is asking for.');
  } else if (level === 2) {
    if (math) {
      lines.push(
        math.op === '×'
          ? `Here is a more specific hint: draw ${math.a} groups on the drawing board and put ${math.b} dots in each group. Count the dots group by group.`
          : math.op === '÷'
            ? `Here is a more specific hint: draw ${math.b} circles and share ${math.a} dots one at a time. Or think: ${math.b} times what makes ${math.a}?`
            : math.op === '+'
              ? `Here is a more specific hint: start at ${Math.max(math.a, math.b)} and count on ${Math.min(math.a, math.b)} hops.`
              : `Here is a more specific hint: count up from ${math.b} to ${math.a} — the number of hops is your answer.`,
      );
    } else if (ctx.lesson) {
      lines.push(`Here is a more specific hint: use our strategy, “${ctx.lesson.strategyName}.” First step: ${ctx.lesson.teachSteps[0] ?? 'look back at the key facts.'}`);
      const fact = ctx.lesson.facts[0];
      if (fact) lines.push(`Remember this example from the lesson: ${fact.example}`);
    } else {
      lines.push('Here is a more specific hint: break the question into two smaller parts and solve the first part only.');
    }
  } else {
    if (math && !ctx.completed) {
      // Almost there: do all but the last step.
      if (math.op === '×' && math.a > 1) {
        const counts = Array.from({ length: math.a - 1 }, (_, i) => fmtNum(math.b * (i + 1))).join(', ');
        lines.push(`You are close. Skip-counting by ${math.b} goes ${counts}, … — one more count of ${math.b} lands on your answer.`);
      } else if (math.op === '÷') {
        lines.push(`You are close. Keep sharing into ${math.b} circles. When every dot is dealt, count just one circle — that count is the answer.`);
      } else {
        lines.push('You are close — one step remains. Count carefully and say the number you land on.');
      }
    } else if (q?.kind === 'choice' && q.choices && q.choices.length > 2) {
      const wrong = q.choices.find((c) => c !== q.answer);
      lines.push(
        wrong
          ? `You are close. You can cross out “${wrong}” — it does not fit what the lesson taught. Now choose between the rest.`
          : 'You are close. Cross out the choice that does not match the lesson, then choose the best fit.',
      );
    } else if (ctx.lesson?.facts.length) {
      const fact = ctx.lesson.facts[0];
      lines.push(`You are close. The lesson said “${fact.term}” is ${fact.definition}. Which answer matches that?`);
    } else {
      lines.push('You are close. Say your best answer aloud and check it against the question once more.');
    }
  }
  if (ctx.completed && q) {
    lines.push(`The answer is ${q.answer}. ${q.explanation}`);
  }
  return { title: level <= 1 ? 'A hint to get started' : level === 2 ? 'A more specific hint' : 'One more step', lines: guardAnswer(lines, ctx) };
}

export function defineWord(ctx: AskContext, word: string): HelpAnswer {
  const found = askableWords(ctx).find((w) => normalize(w.word) === normalize(word));
  const definition = found?.definition ?? COMMON_TERMS[normalize(word)];
  const fact = ctx.lesson?.facts.find((f) => normalize(f.term) === normalize(word));
  const lines = definition
    ? [`“${word}” means: ${definition}.`]
    : [`That word is not defined in this lesson. Read the sentence around it carefully — the nearby words may give you clues. You may also ask your parent.`];
  if (fact?.example) lines.push(`Example: ${fact.example}`);
  if (fact?.nonExample) lines.push(`Not an example: ${fact.nonExample}`);
  return { title: `What does “${word}” mean?`, lines: guardAnswer(lines, ctx) };
}

const STOP_WORDS = new Set([
  'what', 'does', 'the', 'this', 'that', 'mean', 'means', 'how', 'why', 'when',
  'where', 'which', 'can', 'you', 'please', 'help', 'explain', 'tell', 'about',
  'with', 'from', 'have', 'dont', 'understand', 'question', 'answer', 'give',
  'show', 'know', 'get', 'got', 'and', 'for', 'are', 'is', 'it', 'i', 'me', 'my',
]);

export function answerFreeText(ctx: AskContext, rawText: string): HelpAnswer {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const name = ctx.studentName;

  // Asking for the answer itself: guide, don't give (until completed).
  if (/\b(answer|just tell me|give me the)\b/.test(lower) && ctx.question && !ctx.completed) {
    if (ctx.mode === 'friday-test') {
      return {
        title: 'Understanding the test question',
        lines: [
          `I cannot give answers during the Friday Test, ${name}. The test shows what you have learned so far.`,
          'But I can explain what the question is asking or what a word means. Tap one of those buttons.',
        ],
      };
    }
    return {
      title: "Let's get there together",
      lines: guardAnswer(
        [
          `I will not give you the answer just yet, ${name}, because working through it yourself is how understanding develops. I will guide you through the steps.`,
          ctx.question.hint ? `Start here: ${ctx.question.hint}` : 'Start by saying what the question asks, in your own words.',
          'Tap “I\'m stuck — hint please” for the next step, or “Show me an example” to work through a similar problem.',
        ],
        ctx,
      ),
    };
  }

  // Word-meaning questions.
  const wordMatch = lower.match(/what does (?:the word )?["']?([a-z][a-z\s-]{1,30}?)["']? mean/);
  if (wordMatch) return defineWord(ctx, wordMatch[1].trim());

  if (ctx.mode === 'friday-test') {
    // Test mode: wording + definitions only.
    const words = askableWords(ctx);
    const hit = words.find((w) => lower.includes(w.word.toLowerCase()));
    if (hit) return defineWord(ctx, hit.word);
    return clarifyWording(ctx);
  }

  // Keyword match against taught facts / vocab / steps / mistakes.
  const keywords = normalize(text)
    .split(' ')
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  const score = (haystack: string) => {
    const h = normalize(haystack);
    return keywords.reduce((n, k) => (h.includes(k) ? n + 1 : n), 0);
  };

  type Candidate = { score: number; lines: string[] };
  const candidates: Candidate[] = [];
  ctx.lesson?.facts.forEach((f) => {
    candidates.push({
      score: score(`${f.term} ${f.definition} ${f.example}`),
      lines: [
        `${cap(f.term)}: ${f.definition}.`,
        `Example: ${f.example}${f.nonExample ? ` Not an example: ${f.nonExample}` : ''}`,
      ],
    });
  });
  ctx.lesson?.vocabulary.forEach((v) => {
    candidates.push({ score: score(`${v.word} ${v.definition}`), lines: [`“${v.word}” means: ${v.definition}.`] });
  });
  ctx.lesson?.teachSteps.forEach((s) => {
    candidates.push({ score: score(s), lines: [`From our lesson: ${s}`] });
  });
  ctx.lesson?.mistakes.forEach((m) => {
    candidates.push({
      score: score(`${m.mistake} ${m.fix}`),
      lines: [`Watch out: ${m.mistake} Fix: ${m.fix}`],
    });
  });
  Object.entries(COMMON_TERMS).forEach(([word, definition]) => {
    if (lower.includes(word)) {
      candidates.push({ score: 2, lines: [`“${word}” means: ${definition}.`] });
    }
  });
  const math = ctx.question ? parseMath(ctx.question.prompt) : null;
  if (math && /\b(times|multiply|divide|plus|minus|add|subtract|groups|share)\b/.test(lower)) {
    candidates.push({ score: 2, lines: explainAnotherWay(ctx).lines.slice(1) });
  }

  const best = candidates.sort((a, b) => b.score - a.score)[0];
  if (best && best.score > 0) {
    const lines = [`That is a thoughtful question, ${name}.`, ...best.lines];
    if (ctx.question && !ctx.completed) {
      lines.push('Now use that idea on your question — what is your first step?');
    }
    if (ctx.completed && ctx.question) {
      lines.push(`And for your question: the answer is ${ctx.question.answer}. ${ctx.question.explanation}`);
    }
    return { title: 'Teacher answer', lines: guardAnswer(lines, ctx) };
  }

  // Fallback: encouraging + relevant lesson section + ask parent.
  const lines = [
    `Thank you for asking, ${name}. Questions help us find exactly where the confusion is.`,
  ];
  if (ctx.lesson) {
    lines.push(`The part of today's lesson closest to your question is our strategy, “${ctx.lesson.strategyName}”: ${ctx.lesson.teachSteps[0] ?? ctx.lesson.goal}`);
    lines.push(`Your goal today: ${ctx.lesson.goal}`);
  } else if (ctx.skill) {
    lines.push(`Today's skill is “${ctx.skill.name}.” ${ctx.skill.teaching_objective ?? ''}`.trim());
  }
  lines.push('Try tapping “Explain it another way” or “Show me an example.” If it is still unclear, ask your parent — they can see the questions you asked and help you next.');
  return { title: 'Teacher answer', lines: guardAnswer(lines, ctx) };
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}
