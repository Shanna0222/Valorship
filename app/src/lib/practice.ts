import type { Skill } from './types';
import { gradeNumber } from './teacher';
import { getTaughtFacts, hasWords, type LessonFact, type LessonVisualSpec } from './lessons';
import { courseSkillByCode } from './courseCatalog';
import { movementStep } from './movement';

/* ---------------------------------------------------------------------------
   Workbook practice generator.
   Builds a grade-scaled practice set for any catalog skill (higher grade =
   more questions, Shanna Dec 18), with answer
   input tools: typed numbers (number-pad friendly), typed words, and
   multiple choice. Math is procedural and grade-scaled; Reading/Language
   Arts, Science, and Social Studies draw from built-in banks keyed by
   domain/keywords, with a flashcard-style fallback derived from the skill.
   Division is always ÷ and multiplication always ×.
--------------------------------------------------------------------------- */

export type PracticeKind = 'number' | 'choice' | 'text';

export interface PracticeQuestion {
  id: string;
  prompt: string;
  /** Optional reading passage shown above the prompt. */
  passage?: string;
  kind: PracticeKind;
  choices?: string[];
  /** Canonical answer, shown when revealed. */
  answer: string;
  /** Other accepted typed answers (case-insensitive). */
  accepted?: string[];
  /** For kind 'number': the numeric value and how close counts as correct. */
  numericAnswer?: number;
  tolerance?: number;
  unit?: string;
  placeholder?: string;
  /** When set, "Hear the question" speaks this instead of the prompt
      (spelling: hear the word, type the spelling). */
  speakText?: string;
  hint: string;
  explanation: string;
  /** Picture example shown above the prompt (e.g. the map to read). */
  visual?: LessonVisualSpec;
}

/* Grade-scaled question counts (Shanna, Dec 18: higher grade = more
   questions to answer). Kindergarten counts as grade 0. */
export function practiceCountForGrade(grade: number): number {
  if (grade <= 2) return 8;
  if (grade <= 5) return 10;
  if (grade <= 8) return 15;
  return 20;
}

export function practiceCountForSkill(skill: Skill): number {
  return practiceCountForGrade(gradeNumber(skill.grade_band));
}

/**
 * Friday Test questions PER SUBJECT (Shanna, Dec 18: "10 questions on all
 * important subject and for older kids more questions"). Important
 * subjects (Math, Reading / Language Arts, Science, Social Studies, plus
 * Spelling in elementary) get the full count; every other tested subject
 * gets fewer. PE and Music are never tested.
 *   K–5: important 10 each, others 5 each
 *   6–8: important 15 each, others 8 each
 *   9–12: important 20 each, others 10 each
 */
export function fridayTestSubjectCountsForGrade(grade: number): {
  important: number;
  other: number;
} {
  if (grade <= 5) return { important: 10, other: 5 };
  if (grade <= 8) return { important: 15, other: 8 };
  return { important: 20, other: 10 };
}

/* Small random helpers ----------------------------------------------------- */

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

let questionSeq = 0;
/* Anti-cheat (Shanna, Dec 18): a hint must NEVER state the answer.
   Fact-template hints often quoted the taught fact that IS the answer,
   so after one wrong try the student could read the correct choice.
   Scrub the answer (and accepted variants) out of every hint at
   generation; if scrubbing guts it, use a generic strategy hint. */
export function scrubAnswerFromText(text: string, answers: (string|undefined)[]): string {
  let out = text;
  const variants = [...new Set(answers.flatMap(a=>a?[a, a.replace(/,/g,'')]:[]))].filter(a=>a.trim().length>=1).sort((x,y)=>y.length-x.length);
  for (const v of variants) {
    const esc = v.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    out = out.replace(new RegExp(`(?<![A-Za-z0-9])${esc}(?![A-Za-z0-9])`,'gi'),'____');
  }
  return out;
}
function q(partial: Omit<PracticeQuestion, 'id'>): PracticeQuestion {
  questionSeq += 1;
  let hint = scrubAnswerFromText(partial.hint,[partial.answer,...(partial.accepted??[]),partial.numericAnswer!==undefined?String(partial.numericAnswer):undefined]);
  if ((hint.match(/____/g)?.length??0)>=2 || hint.replace(/____/g,'').trim().length<18)
    hint = 'Look back at the lesson strategy and take it one small step at a time. Say what the question is asking in your own words first.';
  return { id: `pq-${questionSeq}`, ...partial, hint };
}

/** Build a 4-choice question around a correct answer and distractors. */
function choiceQ(
  prompt: string,
  answer: string,
  distractors: string[],
  hint: string,
  explanation: string,
  passage?: string,
): PracticeQuestion {
  const unique = [...new Set([answer, ...distractors])].slice(0, 4);
  return q({
    prompt,
    passage,
    kind: 'choice',
    choices: shuffle(unique),
    answer,
    hint,
    explanation,
  });
}

function numberQ(
  prompt: string,
  value: number,
  hint: string,
  explanation: string,
  opts: { tolerance?: number; unit?: string; placeholder?: string } = {},
): PracticeQuestion {
  return q({
    prompt,
    kind: 'number',
    answer: formatNumber(value),
    numericAnswer: value,
    tolerance: opts.tolerance ?? 0,
    unit: opts.unit,
    placeholder: opts.placeholder ?? 'Type your answer',
    hint,
    explanation,
  });
}

function textQ(
  prompt: string,
  answer: string,
  hint: string,
  explanation: string,
  accepted: string[] = [],
  passage?: string,
): PracticeQuestion {
  return q({
    prompt,
    passage,
    kind: 'text',
    answer,
    accepted,
    placeholder: 'Type your answer',
    hint,
    explanation,
  });
}

export function formatNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString('en-US');
  return String(Math.round(n * 100) / 100);
}

/** Fraction display uses the fraction slash (⁄), never a division slash. */
function frac(numerator: number, denominator: number): string {
  return `${numerator}⁄${denominator}`;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** Check a typed/selected answer. Numbers allow tolerance; words ignore case. */
export function checkAnswer(question: PracticeQuestion, input: string): boolean {
  const raw = input.trim();
  if (!raw) return false;
  if (question.kind === 'number' && question.numericAnswer !== undefined) {
    const cleaned = raw.replace(/[$,%\s]/g, '');
    // Accept simple fractions like 3/4 typed for fraction answers.
    const frac = cleaned.match(/^(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)$/);
    const value = frac ? Number(frac[1]) / Number(frac[2]) : Number(cleaned);
    if (Number.isNaN(value)) return false;
    return Math.abs(value - question.numericAnswer) <= (question.tolerance ?? 0);
  }
  const normalize = (s: string) =>
    s.toLowerCase().replace(/[.!?,;:'"]/g, '').replace(/\s+/g, ' ').trim();
  const given = normalize(raw);
  return [question.answer, ...(question.accepted ?? [])].some(
    (a) => normalize(a) === given,
  );
}

/* ===========================================================================
   MATH — procedural, grade-scaled
=========================================================================== */

const NAMES = ['Rhea', 'Maya', 'Leo', 'Sofia', 'Noah', 'Ava', 'Eli', 'Zoe', 'Sam', 'Lily'];
const OBJECTS = ['marbles', 'stickers', 'apples', 'pencils', 'seashells', 'cookies', 'books', 'crayons', 'baseballs', 'flowers'];

/** Largest addend/subtrahend that fits the grade. */
function addRange(grade: number): number {
  if (grade <= 0) return 10;
  if (grade === 1) return 20;
  if (grade === 2) return 100;
  if (grade === 3) return 1000;
  if (grade <= 5) return 10000;
  return 100000;
}

function mathCounting(grade: number, cap?: number): PracticeQuestion {
  const max = cap ?? (grade <= 0 ? 10 : grade === 1 ? 50 : 120);
  const step = grade <= 0 ? 1 : pick([1, 1, 2, 5, 10]);
  const start = randInt(1, Math.max(2, max - step * 3));
  const seq = [start, start + step, start + step * 2];
  const answer = start + step * 3;
  if (grade <= 1 && Math.random() < 0.35) {
    const n = randInt(0, Math.min(max, 10));
    const dots = n === 0 ? '(empty set)' : '● '.repeat(n).trim();
    if (Math.random() < 0.5) {
      return choiceQ(`Which numeral matches this set?\n${dots}`, String(n),
        [String(n + 1), String(Math.max(0, n - 1)), String(n + 2)],
        'Count the dots, then find that numeral.',
        `There are ${n} dots, so the numeral is ${n}.`);
    }
    return choiceQ(`Which set shows ${n}?`, dots,
      ['● '.repeat(n + 1).trim(), n > 0 ? '● '.repeat(n - 1).trim() : '● ●', '● '.repeat(n + 2).trim()],
      'Count each set and match the numeral.',
      `The set with ${n} dots matches the numeral ${n}.`);
  }
  if (Math.random() < 0.4) {
    const n = randInt(2, Math.min(max, grade <= 0 ? 10 : 20));
    const dots = '● '.repeat(n).trim();
    return numberQ(
      `Count the dots. How many are there?\n${dots}`,
      n,
      'Touch each dot once as you count.',
      `There are ${n} dots.`,
    );
  }
  return numberQ(
    `What number comes next?  ${seq.join(', ')}, ___`,
    answer,
    `The numbers go up by ${step} each time.`,
    `${seq[2]} + ${step} = ${answer}.`,
  );
}

function mathAddSub(grade: number, within?: number): PracticeQuestion {
  const max = within ?? addRange(grade);
  const add = Math.random() < 0.55;
  if (add) {
    // "Within N" means the sum stays within N (Grade 1 within 10/20).
    const a = randInt(1, Math.max(2, max - 1));
    const b = randInt(1, Math.max(1, max - a));
    const sum = a + b;
    if (Math.random() < 0.3) {
      const name = pick(NAMES);
      const obj = pick(OBJECTS);
      return numberQ(
        grade >= 4 ? `A score starts at ${formatNumber(a)} points and increases by ${formatNumber(b)} points. What is the new score?` : `${name} has ${formatNumber(a)} ${obj}. ${name} gets ${formatNumber(b)} more. How many ${obj} does ${name} have now?`,
        sum,
        'This is an addition problem — put the two amounts together.',
        `${formatNumber(a)} + ${formatNumber(b)} = ${formatNumber(sum)}.`,
      );
    }
    return numberQ(
      `${formatNumber(a)} + ${formatNumber(b)} = ?`,
      sum,
      'Line up the place values and add each column. Regroup when a column makes 10 or more.',
      `${formatNumber(a)} + ${formatNumber(b)} = ${formatNumber(sum)}.`,
    );
  }
  const a = randInt(3, max);
  const b = randInt(1, a - 1);
  const diff = a - b;
  if (Math.random() < 0.3) {
    const name = pick(NAMES);
    const obj = pick(OBJECTS);
    return numberQ(
      grade >= 4 ? `A budget of $${formatNumber(a)} has $${formatNumber(b)} spent. How many dollars remain?` : `${name} had ${formatNumber(a)} ${obj} and gave away ${formatNumber(b)}. How many are left?`,
      diff,
      'This is subtraction — start with the bigger number and take away.',
      `${formatNumber(a)} − ${formatNumber(b)} = ${formatNumber(diff)}.`,
    );
  }
  return numberQ(
    `${formatNumber(a)} − ${formatNumber(b)} = ?`,
    diff,
    'Subtract each column. Borrow from the next place when you need to.',
    `${formatNumber(a)} − ${formatNumber(b)} = ${formatNumber(diff)}. Check: ${formatNumber(diff)} + ${formatNumber(b)} = ${formatNumber(a)}.`,
  );
}

function mathMultiply(grade: number): PracticeQuestion {
  // Grade 2 = repeated addition (no × facts yet); Grade 3 facts to 10×10;
  // Grade 4 one-digit × multi-digit and 2-digit × 2-digit; Grade 5+ larger.
  if (grade <= 2) {
    const groups = randInt(2, 5); const each = randInt(2, 5);
    return numberQ(
      `There are ${groups} groups with ${each} in each group. Write it as repeated addition in your head: what is the total?`,
      groups * each,
      `Add ${each} a total of ${groups} times.`,
      `${Array(groups).fill(each).join(' + ')} = ${groups * each}.`,
    );
  }
  const big = grade >= 5;
  const a = grade === 4 ? (Math.random() < 0.5 ? randInt(111, 4999) : randInt(12, 99)) : big ? randInt(12, 99) : randInt(2, 10);
  const b = grade === 4 && a > 99 ? randInt(2, 9) : grade === 4 ? randInt(11, 49) : big ? randInt(3, 9) : randInt(2, 10);
  const product = a * b;
  const style = Math.random();
  if (style < 0.3) {
    const name = pick(NAMES);
    const obj = pick(OBJECTS);
    return numberQ(
      grade >= 6 ? `A shipment has ${a} boxes with ${b} units in each box. How many units in all?` : `${name} has ${a} bags with ${b} ${obj} in each bag. How many ${obj} in all?`,
      product,
      `${a} equal groups of ${b} means ${a} × ${b}.`,
      `${a} × ${b} = ${formatNumber(product)}.`,
    );
  }
  if (style < 0.45) {
    return choiceQ(
      `${a} × ${b} = ?`,
      formatNumber(product),
      [formatNumber(product + a), formatNumber(product - b), formatNumber(a + b)],
      `Skip-count by ${b}, ${a} times — or use a fact you know.`,
      `${a} × ${b} = ${formatNumber(product)}.`,
    );
  }
  return numberQ(
    `${a} × ${b} = ?`,
    product,
    `Think of ${a} groups of ${b}, or skip-count by ${b}.`,
    `${a} × ${b} = ${formatNumber(product)}.`,
  );
}

function mathDivide(grade: number): PracticeQuestion {
  if (grade === 4 && Math.random() < 0.6) {
    // Division with remainders: up to 4-digit ÷ 1-digit.
    const d = randInt(2, 9); const quot = randInt(21, 499); const rem = randInt(1, d - 1);
    const dividend = d * quot + rem;
    return numberQ(
      `${formatNumber(dividend)} ÷ ${d} = ? Type the quotient (the whole-number part).`,
      quot,
      `Divide step by step; the remainder will be ${rem}.`,
      `${formatNumber(dividend)} ÷ ${d} = ${quot} remainder ${rem}, because ${d} × ${quot} = ${formatNumber(d * quot)} and ${formatNumber(dividend)} − ${formatNumber(d * quot)} = ${rem}.`,
    );
  }
  const divisor = randInt(2, grade >= 5 ? 12 : 10);
  const quotient = randInt(2, grade >= 5 ? 25 : 12);
  const dividend = divisor * quotient;
  if (Math.random() < 0.35) {
    const name = pick(NAMES);
    const obj = pick(OBJECTS);
    return numberQ(
      grade >= 6 ? `${formatNumber(dividend)} units are split equally into ${divisor} groups. How many units are in each group?` : `${name} shares ${dividend} ${obj} equally among ${divisor} friends. How many ${obj} does each friend get?`,
      quotient,
      `Equal sharing is division: ${dividend} ÷ ${divisor}. Ask “${divisor} × ? = ${dividend}”.`,
      `${dividend} ÷ ${divisor} = ${quotient}, because ${divisor} × ${quotient} = ${dividend}.`,
    );
  }
  return numberQ(
    `${dividend} ÷ ${divisor} = ?`,
    quotient,
    `Ask yourself: ${divisor} × what number equals ${dividend}?`,
    `${dividend} ÷ ${divisor} = ${quotient}, because ${divisor} × ${quotient} = ${dividend}.`,
  );
}

function mathFraction(grade: number, equivalenceOnly = false): PracticeQuestion {
  // Operations at level: G4 add/sub like denominators; G5 unlike + multiply
  // + divide unit fractions; G6 divide fractions. Younger = represent/compare.
  if (grade >= 4 && !equivalenceOnly) {
    const den = pick([4, 5, 6, 8, 10, 12]);
    const a = randInt(1, den - 1); const b = randInt(1, den - 1);
    const style = Math.random();
    if (grade === 4 && style < 0.55) {
      const add = a + b < den * 2 && Math.random() < 0.6;
      const num = add ? a + b : Math.abs(a - b) || 1;
      return choiceQ(
        `${frac(a, den)} ${add ? '+' : '−'} ${frac(add ? b : Math.min(a, b), den)} = ?`,
        frac(num, den),
        [frac(num, den * 2), frac(num + 1, den), frac(Math.max(1, num - 1), den)],
        'Same denominator: add or subtract the numerators only.',
        `The denominator stays ${den}; the numerator becomes ${num}, so the answer is ${frac(num, den)}.`,
      );
    }
    if (grade >= 5 && style < 0.35) {
      const d2 = pick([2, 3, 4, 5, 6].filter((d) => d !== den));
      const lcm = (den * d2) / gcd(den, d2);
      const num = a * (lcm / den) + b * (lcm / d2);
      return choiceQ(
        `${frac(a, den)} + ${frac(b, d2)} = ? (not simplified)`,
        frac(num, lcm),
        [frac(a + b, den + d2), frac(num, den * d2 === lcm ? lcm + den : den * d2), frac(a + b, lcm)],
        `Rewrite both with denominator ${lcm}, then add numerators.`,
        `${frac(a, den)} = ${frac(a * (lcm / den), lcm)} and ${frac(b, d2)} = ${frac(b * (lcm / d2), lcm)}, so the sum is ${frac(num, lcm)}.`,
      );
    }
    if (grade >= 5 && style < 0.65) {
      return choiceQ(
        `${frac(a, den)} × ${frac(b, den)} = ? (not simplified)`,
        frac(a * b, den * den),
        [frac(a * b, den), frac(a + b, den * den), frac(a * b, den + den)],
        'Multiply numerators together and denominators together.',
        `${a} × ${b} = ${a * b} and ${den} × ${den} = ${den * den}, so the product is ${frac(a * b, den * den)}.`,
      );
    }
    if (grade >= 5) {
      const whole = randInt(2, 9);
      if (grade >= 6 && Math.random() < 0.5) {
        return choiceQ(
          `${frac(a, den)} ÷ ${frac(1, whole)} = ?`,
          frac(a * whole, den),
          [frac(a, den * whole), frac(whole, a * den), frac(a * whole, den * whole)],
          'Dividing by a fraction means multiplying by its reciprocal.',
          `${frac(a, den)} × ${whole} = ${frac(a * whole, den)}.`,
        );
      }
      return choiceQ(
        `What is ${whole} ÷ ${frac(1, den)}?`,
        String(whole * den),
        [String(whole + den), String(den), String(Math.max(1, whole * den - den))],
        `Each whole contains ${den} pieces of size ${frac(1, den)}.`,
        `${whole} wholes × ${den} pieces each = ${whole * den}.`,
      );
    }
  }
  const style = Math.random();
  const den = pick([2, 3, 4, 5, 6, 8, 10]);
  const num = randInt(1, den - 1);
  if (style < 0.35) {
    return choiceQ(
      `A shape is split into ${den} equal parts and ${num} ${num === 1 ? 'part is' : 'parts are'} shaded. What fraction is shaded?`,
      frac(num, den),
      [frac(den, num), frac(num, den + 1), frac(num + 1, den)],
      'The bottom number (denominator) is the total equal parts. The top (numerator) is the shaded parts.',
      `${num} shaded parts out of ${den} equal parts is ${frac(num, den)}.`,
    );
  }
  if (style < 0.6 && grade >= 4) {
    const k = randInt(2, 5);
    return choiceQ(
      `Which fraction is equal to ${frac(num, den)}?`,
      frac(num * k, den * k),
      [frac(num + k, den + k), frac(num * k, den), frac(num, den * k)],
      'Multiply the top and bottom by the same number.',
      `${frac(num, den)} = ${frac(num * k, den * k)} (multiply top and bottom by ${k}).`,
    );
  }
  if (style < 0.8) {
    const other = randInt(1, den - 1);
    if (other === num) return mathFraction(grade);
    const bigger = Math.max(num, other);
    return choiceQ(
      `Which fraction is greater: ${frac(num, den)} or ${frac(other, den)}?`,
      frac(bigger, den),
      [frac(Math.min(num, other), den), 'They are equal'],
      'Same denominator? Compare the numerators — more parts shaded is greater.',
      `${frac(bigger, den)} is greater because ${bigger} parts is more than ${Math.min(num, other)} parts of the same size.`,
    );
  }
  const whole = den * randInt(2, 6);
  const part = (whole / den) * num;
  return numberQ(
    `What is ${frac(num, den)} of ${whole}?`,
    part,
    `First find ${frac(1, den)} of ${whole} (${whole} ÷ ${den}), then take ${num} of those parts.`,
    `${whole} ÷ ${den} = ${whole / den}, and ${num} × ${whole / den} = ${part}.`,
  );
}

function mathDecimal(grade: number): PracticeQuestion {
  if (grade >= 5 && Math.random() < 0.55) {
    // Decimal multiplication/division (G5) and multi-digit decimal ops (G6).
    if (Math.random() < 0.5) {
      const a = randInt(11, 99) / 10; const b = randInt(2, 9);
      const prod = Math.round(a * b * 10) / 10;
      return numberQ(`${a.toFixed(1)} × ${b} = ?`, prod,
        'Multiply as whole numbers, then place the decimal point.',
        `${Math.round(a * 10)} × ${b} = ${Math.round(a * 10) * b}, so ${a.toFixed(1)} × ${b} = ${prod.toFixed(1)}.`,
        { tolerance: 0.001 });
    }
    const divisor = randInt(2, 9); const quot = randInt(11, 99) / 10;
    const dividend = Math.round(divisor * quot * 10) / 10;
    return numberQ(`${dividend.toFixed(1)} ÷ ${divisor} = ?`, quot,
      'Divide as whole numbers, keeping the decimal point lined up.',
      `${dividend.toFixed(1)} ÷ ${divisor} = ${quot.toFixed(1)}, because ${divisor} × ${quot.toFixed(1)} = ${dividend.toFixed(1)}.`,
      { tolerance: 0.001 });
  }
  const style = Math.random();
  if (style < 0.4) {
    const a = randInt(11, 999) / 10;
    const b = randInt(11, 999) / 10;
    const sum = Math.round((a + b) * 10) / 10;
    return numberQ(
      `${a.toFixed(1)} + ${b.toFixed(1)} = ?`,
      sum,
      'Line up the decimal points, then add like whole numbers.',
      `${a.toFixed(1)} + ${b.toFixed(1)} = ${sum.toFixed(1)}.`,
      { tolerance: 0.001 },
    );
  }
  if (style < 0.65) {
    const a = randInt(21, 999) / 10;
    const b = randInt(11, Math.floor(a * 10) - 1) / 10;
    const diff = Math.round((a - b) * 10) / 10;
    return numberQ(
      `${a.toFixed(1)} − ${b.toFixed(1)} = ?`,
      diff,
      'Line up the decimal points, then subtract.',
      `${a.toFixed(1)} − ${b.toFixed(1)} = ${diff.toFixed(1)}.`,
      { tolerance: 0.001 },
    );
  }
  if (style < 0.85) {
    const whole = randInt(2, 99);
    const tenth = randInt(1, 9);
    return choiceQ(
      `Which decimal means ${whole} and ${tenth} tenths?`,
      `${whole}.${tenth}`,
      [`${whole}.0${tenth}`, `${tenth}.${whole}`, `${whole}${tenth}.0`],
      'Tenths go in the first place after the decimal point.',
      `${whole} and ${tenth} tenths is written ${whole}.${tenth}.`,
    );
  }
  const cents = randInt(105, 1999);
  return numberQ(
    `How many cents is $${(cents / 100).toFixed(2)}?`,
    cents,
    'Each dollar is 100 cents. Move the decimal point two places.',
    `$${(cents / 100).toFixed(2)} = ${cents} cents.`,
    { unit: 'cents' },
  );
  void grade;
}

function mathPlaceValue(grade: number): PracticeQuestion {
  if (grade >= 5 && Math.random() < 0.5) {
    const base = pick([3, 4, 6, 7, 8, 9, 12, 25]); const power = randInt(1, 3);
    const mult = Math.random() < 0.6;
    return mult
      ? numberQ(`What is ${base} × 10^${power}?`, base * 10 ** power,
          'Each power of ten shifts every digit one place left.',
          `${base} × ${formatNumber(10 ** power)} = ${formatNumber(base * 10 ** power)}.`)
      : numberQ(`What is ${formatNumber(base * 10 ** power)} ÷ 10^${power}?`, base,
          'Dividing by a power of ten shifts every digit one place right.',
          `${formatNumber(base * 10 ** power)} ÷ ${formatNumber(10 ** power)} = ${base}.`);
  }
  const digits = grade <= 1 ? 2 : grade === 2 ? 3 : grade === 3 ? 4 : grade === 4 ? 6 : 6;
  const n = randInt(10 ** (digits - 1), 10 ** digits - 1);
  const style = Math.random();
  if (style < 0.4) {
    const places = ['ones', 'tens', 'hundreds', 'thousands', 'ten-thousands', 'hundred-thousands'];
    const idx = randInt(0, digits - 1);
    const digit = Math.floor(n / 10 ** idx) % 10;
    return numberQ(
      `In the number ${formatNumber(n)}, what digit is in the ${places[idx]} place?`,
      digit,
      `Count places from the right: ones, tens, hundreds…`,
      `The ${places[idx]} digit of ${formatNumber(n)} is ${digit}.`,
    );
  }
  if (style < 0.7 && grade >= 3) {
    const to = pick(grade >= 4 ? [10, 100, 1000] : [10, 100]);
    const rounded = Math.round(n / to) * to;
    return numberQ(
      `Round ${formatNumber(n)} to the nearest ${formatNumber(to)}.`,
      rounded,
      `Look at the digit just right of the ${to === 10 ? 'tens' : 'hundreds'} place. 5 or more rounds up.`,
      `${formatNumber(n)} rounded to the nearest ${to} is ${formatNumber(rounded)}.`,
    );
  }
  const other = randInt(10 ** (digits - 1), 10 ** digits - 1);
  if (other === n) return mathPlaceValue(grade);
  return choiceQ(
    `Which number is greater?`,
    formatNumber(Math.max(n, other)),
    [formatNumber(Math.min(n, other))],
    'Compare place by place, starting with the biggest place.',
    `${formatNumber(Math.max(n, other))} is greater than ${formatNumber(Math.min(n, other))}.`,
  );
}

function mathTime(grade = 3): PracticeQuestion {
  if (grade <= 2) {
    // G1: hour/half hour. G2: nearest five minutes. No elapsed-time algebra.
    const hour = randInt(1, 12);
    const minute = grade <= 1 ? pick([0, 30]) : pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
    const fmt = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
    const wrong = [fmt(hour, (minute + 30) % 60), fmt(hour === 12 ? 1 : hour + 1, minute), fmt(hour === 1 ? 12 : hour - 1, minute)];
    return choiceQ(
      grade <= 1
        ? `The short hand points at ${hour} and the long hand points ${minute === 0 ? 'straight up at 12' : 'straight down at 6'}. What time is it?`
        : `The short hand is just past ${hour} and the long hand points at ${minute === 0 ? 12 : minute / 5}. What time is it?`,
      fmt(hour, minute), wrong,
      'Short hand = hour. Long hand = minutes (count by fives).',
      `The clock shows ${fmt(hour, minute)}.`,
    );
  }
  const hour = randInt(1, 12);
  const minute = pick([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]);
  const style = Math.random();
  if (style < 0.5) {
    const addMin = pick([15, 20, 30, 45, 60]);
    const total = hour * 60 + minute + addMin;
    const endH = Math.floor(total / 60) % 12 === 0 ? 12 : Math.floor(total / 60) % 12;
    const endM = total % 60;
    const fmt = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
    return choiceQ(
      `A class starts at ${fmt(hour, minute)} and lasts ${addMin} minutes. What time does it end?`,
      fmt(endH, endM),
      [fmt(hour, (minute + addMin) % 60), fmt(endH === 12 ? 1 : endH + 1, endM), fmt(hour, minute)],
      'Count forward from the start time by the number of minutes.',
      `${fmt(hour, minute)} + ${addMin} minutes = ${fmt(endH, endM)}.`,
    );
  }
  const mins = pick([30, 60, 90, 120, 180]);
  return numberQ(
    `How many minutes are in ${mins / 60} ${mins === 60 ? 'hour' : 'hours'}?`,
    mins,
    'One hour is 60 minutes.',
    `${mins / 60} hour${mins === 60 ? '' : 's'} = ${mins} minutes.`,
    { unit: 'minutes' },
  );
}

function mathMoney(grade: number): PracticeQuestion {
  const style = Math.random();
  if (style < 0.5) {
    const quarters = randInt(0, 4);
    const dimes = randInt(0, 5);
    const nickels = randInt(0, 4);
    const pennies = randInt(0, 9);
    const total = quarters * 25 + dimes * 10 + nickels * 5 + pennies;
    const parts = [
      quarters && `${quarters} quarter${quarters > 1 ? 's' : ''}`,
      dimes && `${dimes} dime${dimes > 1 ? 's' : ''}`,
      nickels && `${nickels} nickel${nickels > 1 ? 's' : ''}`,
      pennies && `${pennies} penn${pennies > 1 ? 'ies' : 'y'}`,
    ].filter(Boolean);
    return numberQ(
      `How many cents is ${parts.join(', ')}?`,
      total,
      'Quarter = 25¢, dime = 10¢, nickel = 5¢, penny = 1¢.',
      `${parts.join(' + ')} = ${total} cents.`,
      { unit: 'cents' },
    );
  }
  const price = randInt(15, grade >= 3 ? 950 : 95);
  const paid = price <= 100 ? 100 : 1000;
  return numberQ(
    `A toy costs ${price} cents. You pay with ${paid} cents. How many cents of change do you get?`,
    paid - price,
    `Change = amount paid − price: ${paid} − ${price}.`,
    `${paid} − ${price} = ${paid - price} cents of change.`,
    { unit: 'cents' },
  );
}

function mathGeometry(grade: number): PracticeQuestion {
  const style = Math.random();
  if (style < 0.3) {
    const shapes: Array<[string, number, string]> = [
      ['triangle', 3, 'Tri- means three.'],
      ['square', 4, 'A square has 4 equal sides.'],
      ['rectangle', 4, 'A rectangle has 4 sides.'],
      ['pentagon', 5, 'Penta- means five.'],
      ['hexagon', 6, 'Hexa- means six, like a honeycomb cell.'],
      ['octagon', 8, 'Octa- means eight, like a stop sign.'],
    ];
    const [shape, sides, why] = pick(shapes);
    return numberQ(
      `How many sides does a ${shape} have?`,
      sides,
      'Picture the shape and count its straight edges.',
      `A ${shape} has ${sides} sides. ${why}`,
    );
  }
  if (style < 0.6 && grade >= 3) {
    const l = randInt(3, grade >= 4 ? 15 : 9);
    const w = randInt(2, 9);
    if (Math.random() < 0.5) {
      return numberQ(
        `A rectangle is ${l} units long and ${w} units wide. What is its area?`,
        l * w,
        'Area of a rectangle = length × width. Count the unit squares.',
        `${l} × ${w} = ${l * w} square units.`,
        { unit: 'square units' },
      );
    }
    return numberQ(
      `A rectangle is ${l} units long and ${w} units wide. What is its perimeter?`,
      2 * (l + w),
      'Perimeter is the distance around: add all four sides.',
      `${l} + ${w} + ${l} + ${w} = ${2 * (l + w)} units.`,
      { unit: 'units' },
    );
  }
  if (style < 0.8 && grade >= 4) {
    const angle = pick([30, 45, 60, 90, 120, 150, 180]);
    const kind = angle < 90 ? 'acute' : angle === 90 ? 'right' : angle < 180 ? 'obtuse' : 'straight';
    return choiceQ(
      `An angle measures ${angle}°. What kind of angle is it?`,
      kind,
      ['acute', 'right', 'obtuse', 'straight'].filter((k) => k !== kind),
      'Acute is less than 90°, right is exactly 90°, obtuse is more than 90°.',
      `${angle}° is a${kind === 'acute' || kind === 'obtuse' ? 'n' : ''} ${kind} angle.`,
    );
  }
  if (grade <= 2 && Math.random() < 0.45) {
    const shape = pick(['circle', 'square', 'rectangle']);
    if (Math.random() < 0.5) {
      return choiceQ(
        `A ${shape} is split into 2 equal parts. What is each part called?`,
        'one half', ['one third', 'one fourth', 'the whole'],
        'Two equal parts are halves.',
        `Each of the 2 equal parts of the ${shape} is one half.`);
    }
    const corners = shape === 'circle' ? 0 : 4;
    return numberQ(`How many corners does a ${shape} have?`, corners,
      'Corners are where straight sides meet.',
      `A ${shape} has ${corners} corners.`);
  }
  const facts: Array<[string, string, string[], string, string]> = [
    ['Which shape has 4 equal sides and 4 right angles?', 'square', ['rectangle', 'rhombus', 'trapezoid'], 'All sides equal AND square corners.', 'A square has 4 equal sides and 4 right angles.'],
    ...(grade >= 3 ? [['Which shape has exactly one pair of parallel sides?', 'trapezoid', ['square', 'rectangle', 'rhombus'], 'Think of a table-top shape.', 'A trapezoid has exactly one pair of parallel sides.'] as [string, string, string[], string, string]] : []),
    ['A shape with no straight sides and no corners is a…', 'circle', ['oval is not round', 'triangle', 'hexagon'], 'It rolls smoothly.', 'A circle has no straight sides or corners.'],
  ];
  const [prompt, answer, distractors, hint, explanation] = pick(facts);
  return choiceQ(prompt, answer, distractors, hint, explanation);
}

function mathAlgebra(grade: number): PracticeQuestion {
  if (grade <= 5) {
    // G5 numerical expressions: parentheses and order of operations, no x.
    const a = randInt(2, 9); const b = randInt(2, 9); const c = randInt(2, 6);
    if (Math.random() < 0.5) {
      return numberQ(`Evaluate: (${a} + ${b}) × ${c}`, (a + b) * c,
        'Parentheses first, then multiply.',
        `(${a} + ${b}) = ${a + b}, and ${a + b} × ${c} = ${(a + b) * c}.`);
    }
    return numberQ(`Evaluate: ${a} + ${b} × ${c}`, a + b * c,
      'Multiply before adding when there are no parentheses.',
      `${b} × ${c} = ${b * c}, and ${a} + ${b * c} = ${a + b * c}.`);
  }
  if (grade >= 7 && Math.random() < 0.55) {
    // Two-step equations (G7) / variables on both sides (G8).
    const x = randInt(2, 15); const a = randInt(2, 6); const b = randInt(1, 20);
    if (grade >= 8 && Math.random() < 0.5) {
      const c = randInt(1, a - 1);
      return numberQ(`Solve for x:  ${a}x + ${b} = ${c}x + ${b + (a - c) * x}`, x,
        'Collect the x terms on one side, then undo the constant.',
        `Subtract ${c}x and ${b} from both sides: ${a - c}x = ${(a - c) * x}, so x = ${x}.`);
    }
    return numberQ(`Solve for x:  ${a}x + ${b} = ${a * x + b}`, x,
      `Undo the + ${b} first, then undo the × ${a}.`,
      `${a}x = ${a * x + b} − ${b} = ${a * x}, so x = ${a * x} ÷ ${a} = ${x}.`);
  }
  const style = Math.random();
  const x = randInt(2, grade >= 7 ? 25 : 12);
  if (style < 0.4) {
    const a = randInt(3, 30);
    return numberQ(
      `Solve for x:  x + ${a} = ${x + a}`,
      x,
      `Undo the + ${a} by subtracting ${a} from both sides.`,
      `x = ${x + a} − ${a} = ${x}.`,
    );
  }
  if (style < 0.7) {
    const a = randInt(2, 9);
    return numberQ(
      `Solve for x:  ${a}x = ${a * x}`,
      x,
      `Undo the × ${a} by dividing both sides by ${a} (÷).`,
      `x = ${a * x} ÷ ${a} = ${x}.`,
    );
  }
  const a = randInt(2, 6);
  const b = randInt(1, 15);
  return numberQ(
    `If x = ${x}, what is ${a}x + ${b}?`,
    a * x + b,
    `Replace x with ${x}: ${a} × ${x} + ${b}. Multiply first, then add.`,
    `${a} × ${x} + ${b} = ${a * x} + ${b} = ${a * x + b}.`,
  );
}

function mathRatioPercent(grade = 6): PracticeQuestion {
  if (grade >= 7 && Math.random() < 0.55) {
    // Percent applications: tax, tip, discount, increase/decrease.
    const price = pick([20, 40, 50, 60, 80, 100, 120]); const pct = pick([10, 20, 25, 50]);
    const kind = pick(['discount', 'tax', 'increase'] as const);
    const change = (price * pct) / 100;
    if (kind === 'discount') return numberQ(
      `A $${price} item is ${pct}% off. What is the sale price in dollars?`, price - change,
      `Find ${pct}% of $${price}, then subtract.`,
      `${pct}% of $${price} is $${change}, so the sale price is $${price} − $${change} = $${price - change}.`,
      { unit: 'dollars' });
    if (kind === 'tax') return numberQ(
      `A $${price} purchase has ${pct}% tax added. What is the total in dollars?`, price + change,
      `Find ${pct}% of $${price}, then add.`,
      `${pct}% of $${price} is $${change}, so the total is $${price} + $${change} = $${price + change}.`,
      { unit: 'dollars' });
    return numberQ(
      `A value of ${price} increases by ${pct}%. What is the new value?`, price + change,
      `Find ${pct}% of ${price}, then add it on.`,
      `${pct}% of ${price} is ${change}, so the new value is ${price} + ${change} = ${price + change}.`);
  }
  const style = Math.random();
  if (style < 0.5) {
    const pct = pick([10, 20, 25, 50, 75]);
    const whole = pick([40, 60, 80, 100, 120, 200]);
    return numberQ(
      `What is ${pct}% of ${whole}?`,
      (pct / 100) * whole,
      `${pct}% means ${pct} out of every 100. Find 10% first (${whole} ÷ 10) if it helps.`,
      `${pct}% of ${whole} = ${(pct / 100) * whole}.`,
    );
  }
  const a = randInt(2, 6);
  const b = randInt(2, 6);
  const k = randInt(2, 6);
  return numberQ(
    `A recipe uses ${a} cups of flour for every ${b} cups of sugar. How many cups of flour go with ${b * k} cups of sugar?`,
    a * k,
    `The sugar was multiplied by ${k}, so multiply the flour by ${k} too.`,
    `${a} × ${k} = ${a * k} cups of flour.`,
  );
}

function mathStats(): PracticeQuestion {
  const nums = Array.from({ length: 5 }, () => randInt(2, 20));
  const style = Math.random();
  if (style < 0.5) {
    const sorted = [...nums].sort((x, y) => x - y);
    return numberQ(
      `What is the median (middle number) of ${nums.join(', ')}?`,
      sorted[2],
      'Put the numbers in order first, then find the one in the middle.',
      `In order: ${sorted.join(', ')}. The middle number is ${sorted[2]}.`,
    );
  }
  const meanNums = [randInt(2, 15), randInt(2, 15), randInt(2, 15), randInt(2, 15)];
  const sum = meanNums.reduce((s, n) => s + n, 0);
  const adjusted = [...meanNums];
  adjusted[3] += (4 - (sum % 4)) % 4;
  const mean = adjusted.reduce((s, n) => s + n, 0) / 4;
  return numberQ(
    `What is the mean (average) of ${adjusted.join(', ')}?`,
    mean,
    'Add all the numbers, then divide by how many there are (÷ 4).',
    `(${adjusted.join(' + ')}) ÷ 4 = ${mean}.`,
  );
}

function mathPattern(grade: number): PracticeQuestion {
  if (grade >= 4 && Math.random() < 0.6) {
    const n = pick([12, 16, 18, 20, 24, 30, 36]);
    const factors = Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
    if (Math.random() < 0.5) {
      const f = pick(factors.filter((d) => d > 1 && d < n));
      return numberQ(`One factor pair of ${n} is ${f} × ___. What is the missing factor?`, n / f,
        `Ask: ${f} × what equals ${n}?`, `${f} × ${n / f} = ${n}, so the missing factor is ${n / f}.`);
    }
    const prime = pick([7, 11, 13, 17, 19, 23]);
    const composite = pick([9, 15, 21, 25, 27, 33]);
    return choiceQ('Which number is prime?', String(prime), [String(composite), String(composite + 1), String(prime * 2)],
      'A prime number has exactly two factors: 1 and itself.',
      `${prime} is prime — its only factors are 1 and ${prime}.`);
  }
  const start = randInt(2, 12);
  const step = pick([2, 3, 4, 5, 10]);
  const seq = [start, start + step, start + step * 2, start + step * 3];
  return numberQ(
    `What number comes next in the pattern?  ${seq.join(', ')}, ___`,
    start + step * 4,
    `Each number grows by the same amount. Find the jump between neighbors.`,
    `The pattern adds ${step} each time, so next is ${seq[3]} + ${step} = ${start + step * 4}.`,
  );
  void grade;
}

function mathWordProblem(grade: number, within?: number): PracticeQuestion {
  if (grade <= 2) return mathAddSub(grade, within ?? (grade <= 1 ? 20 : 100));
  const kind = pick(['multiply', 'divide', 'add', 'subtract', 'two-step'] as const);
  if (kind === 'multiply') return mathMultiply(grade);
  if (kind === 'divide') return mathDivide(grade);
  if (kind === 'two-step' && grade >= 3) {
    const groups = randInt(2, 6);
    const each = randInt(3, 9);
    const extra = randInt(2, 15);
    const name = pick(NAMES);
    const obj = pick(OBJECTS);
    return numberQ(
      `${name} buys ${groups} packs of ${obj} with ${each} in each pack, then finds ${extra} more. How many ${obj} does ${name} have now?`,
      groups * each + extra,
      `First multiply: ${groups} × ${each}. Then add the extra ${extra}.`,
      `${groups} × ${each} = ${groups * each}, and ${groups * each} + ${extra} = ${groups * each + extra}.`,
    );
  }
  return mathAddSub(grade);
}


/* ---- Grade-banded generators added in the Dec 18 all-grades audit ---- */

/** G2 picture/bar graphs: read values, compare — not mean/median. */
function mathGraphYoung(): PracticeQuestion {
  const a = randInt(3, 12); const b = randInt(3, 12); const c = randInt(3, 12);
  const passage = `Favorite fruit votes — Apples: ${a}, Bananas: ${b}, Grapes: ${c}.`;
  const style = Math.random();
  if (style < 0.4) {
    const most = Math.max(a, b, c);
    const name = most === a ? 'Apples' : most === b ? 'Bananas' : 'Grapes';
    return choiceQ('Which fruit got the most votes?', name,
      ['Apples', 'Bananas', 'Grapes'].filter((x) => x !== name),
      'Compare the three numbers; the biggest bar wins.',
      `${name} has ${most} votes, the most.`, passage);
  }
  if (style < 0.7) {
    return { ...numberQ('How many more votes did Apples get than Grapes? (If Grapes got more, type how many more Grapes got.)',
      Math.abs(a - c), 'Subtract the smaller number from the bigger number.',
      `|${a} − ${c}| = ${Math.abs(a - c)} more votes.`), passage };
  }
  if (style < 0.85) {
    const pairs: Array<[string, number, string, number]> = [['Apples', a, 'Bananas', b], ['Bananas', b, 'Grapes', c], ['Grapes', c, 'Apples', a]];
    const [n1, v1, n2, v2] = pick(pairs);
    return { ...numberQ(`How many votes did ${n1} and ${n2} get together?`, v1 + v2,
      'Add the two bars together.', `${v1} + ${v2} = ${v1 + v2} votes.`), passage };
  }
  return { ...numberQ('How many votes were there in all?', a + b + c,
    'Add all three bars together.', `${a} + ${b} + ${c} = ${a + b + c} votes.`), passage };
}

/** G1–G2 measurement: compare lengths, same-size units. */
function mathMeasureYoung(grade: number): PracticeQuestion {
  const a = randInt(3, grade <= 1 ? 10 : 24); const b = randInt(3, grade <= 1 ? 10 : 24);
  if (a === b) return mathMeasureYoung(grade);
  if (Math.random() < 0.5) {
    return numberQ(
      `A ribbon is ${a} cubes long. A string is ${b} cubes long. How many cubes longer is the longer one?`,
      Math.abs(a - b), 'Subtract the shorter length from the longer length.',
      `${Math.max(a, b)} − ${Math.min(a, b)} = ${Math.abs(a - b)} cubes longer.`,
      { unit: 'cubes' });
  }
  const unit = grade <= 1 ? 'cubes' : pick(['inches', 'centimeters']);
  return numberQ(
    `You measure a book with ${unit} placed end to end with no gaps. You count ${a} ${unit}. How long is the book?`,
    a, 'Count the same-size units from one end to the other.',
    `The book is ${a} ${unit} long.`, { unit });
}

/** G5–G6 coordinate plane points. */
function mathCoordinate(grade: number): PracticeQuestion {
  const x = randInt(1, 9); const y = randInt(1, 9);
  if (grade >= 6 && Math.random() < 0.4) {
    const sx = pick([-1, 1]); const sy = pick([-1, 1]);
    const quad = sx > 0 && sy > 0 ? 'Quadrant I' : sx < 0 && sy > 0 ? 'Quadrant II' : sx < 0 && sy < 0 ? 'Quadrant III' : 'Quadrant IV';
    return choiceQ(`In which quadrant is the point (${sx * x}, ${sy * y})?`, quad,
      ['Quadrant I', 'Quadrant II', 'Quadrant III', 'Quadrant IV'].filter((q) => q !== quad),
      'Signs decide: (+,+) I, (−,+) II, (−,−) III, (+,−) IV.',
      `(${sx * x}, ${sy * y}) is in ${quad}.`);
  }
  if (Math.random() < 0.5) {
    return numberQ(`Point A is at (${x}, ${y}). What is its x-coordinate?`, x,
      'Ordered pairs are (x, y) — across first, then up.',
      `In (${x}, ${y}), the x-coordinate is ${x}.`);
  }
  return choiceQ(`Starting at the origin, you move right ${x} and up ${y}. Which point do you reach?`,
    `(${x}, ${y})`, [`(${y}, ${x})`, `(${x}, ${x})`, `(${y}, ${y})`],
    'Right is x, up is y: (x, y).', `Right ${x}, up ${y} lands on (${x}, ${y}).`);
}

/** G5–G8 volume / surface area at level. */
function mathVolume(grade: number): PracticeQuestion {
  const l = randInt(3, 12); const w = randInt(2, 9); const h = randInt(2, 8);
  if (grade >= 8 && Math.random() < 0.6) {
    const r = pick([3, 5, 6, 10]);
    if (Math.random() < 0.5) {
      const vol = Math.round((4 / 3) * 3.14 * r ** 3);
      return numberQ(`Using π ≈ 3.14, what is the approximate volume of a sphere with radius ${r}? (Round to the nearest whole number.)`,
        vol, 'Volume of a sphere = (4⁄3) × π × r³.',
        `(4⁄3) × 3.14 × ${r}³ ≈ ${formatNumber(vol)} cubic units.`,
        { unit: 'cubic units', tolerance: 2 });
    }
    const vol = Math.round(3.14 * r * r * h);
    return numberQ(`Using π ≈ 3.14, what is the approximate volume of a cylinder with radius ${r} and height ${h}? (Round to the nearest whole number.)`,
      vol, 'Volume of a cylinder = π × r² × height.',
      `3.14 × ${r}² × ${h} ≈ ${formatNumber(vol)} cubic units.`,
      { unit: 'cubic units', tolerance: 2 });
  }
  if (grade >= 6 && Math.random() < 0.4) {
    const sa = 2 * (l * w + l * h + w * h);
    return numberQ(`A rectangular prism is ${l} × ${w} × ${h}. What is its surface area?`, sa,
      'Add the areas of all six faces: 2(lw + lh + wh).',
      `2(${l}×${w} + ${l}×${h} + ${w}×${h}) = ${sa} square units.`,
      { unit: 'square units' });
  }
  return numberQ(`A rectangular prism is ${l} units long, ${w} units wide, and ${h} units tall. What is its volume?`,
    l * w * h, 'Volume = length × width × height.',
    `${l} × ${w} × ${h} = ${l * w * h} cubic units.`, { unit: 'cubic units' });
}

/** G6–G7 integers and rational-number operations (negatives included). */
function mathRational(grade: number): PracticeQuestion {
  const style = Math.random();
  if (style < 0.35) {
    const a = randInt(-20, 20); const b = randInt(-20, 20);
    const add = Math.random() < 0.5;
    return numberQ(`${a} ${add ? '+' : '−'} (${b}) = ?`, add ? a + b : a - b,
      'Use a number line: adding a negative moves left; subtracting a negative moves right.',
      `${a} ${add ? '+' : '−'} (${b}) = ${add ? a + b : a - b}.`);
  }
  if (style < 0.6) {
    const a = randInt(2, 12) * pick([-1, 1]); const b = randInt(2, 9) * pick([-1, 1]);
    return numberQ(`${a} × (${b}) = ?`, a * b,
      'Same signs → positive. Different signs → negative.',
      `${a} × (${b}) = ${a * b}.`);
  }
  if (style < 0.8 && grade >= 6) {
    const n = randInt(-30, -2);
    return numberQ(`What is the absolute value of ${n}?`, Math.abs(n),
      'Absolute value is distance from zero — always positive.',
      `|${n}| = ${Math.abs(n)}.`);
  }
  const a = randInt(-15, 15); const b = randInt(-15, 15);
  if (a === b) return mathRational(grade);
  return choiceQ('Which number is greater?', String(Math.max(a, b)), [String(Math.min(a, b))],
    'On a number line, the number farther right is greater. Negatives closer to zero are greater.',
    `${Math.max(a, b)} is greater than ${Math.min(a, b)}.`);
}

/** G6 unit rates / G7 proportional relationships. */
function mathUnitRate(grade: number): PracticeQuestion {
  const per = randInt(2, 12); const units = randInt(3, 9);
  if (Math.random() < 0.5) {
    return numberQ(
      `${units} pounds of apples cost $${per * units}. What is the unit price in dollars per pound?`,
      per, 'Unit price = total cost ÷ number of pounds.',
      `$${per * units} ÷ ${units} = $${per} per pound.`, { unit: 'dollars per pound' });
  }
  const hours = randInt(2, 6); const speed = pick([30, 40, 45, 50, 60]);
  return numberQ(
    `A car travels ${speed * hours} miles in ${hours} hours at a constant speed. How many miles does it travel in 1 hour?`,
    speed, 'Unit rate = miles ÷ hours.',
    `${speed * hours} ÷ ${hours} = ${speed} miles per hour.`, { unit: 'miles per hour' });
  void grade;
}

/** G7 probability, G6–G8 data center/spread beyond mean-of-four. */
function mathProbabilityMiddle(): PracticeQuestion {
  const red = randInt(2, 6); const blue = randInt(2, 6);
  const total = red + blue;
  if (Math.random() < 0.5) {
    return choiceQ(
      `A bag has ${red} red marbles and ${blue} blue marbles. What is the probability of drawing a red marble?`,
      frac(red, total), [frac(blue, total), frac(red, blue), frac(total, red)],
      'Probability = favorable outcomes ÷ total outcomes.',
      `${red} red out of ${total} total gives ${frac(red, total)}.`);
  }
  return choiceQ(
    'A coin is flipped twice. What is the probability of heads both times?',
    frac(1, 4), [frac(1, 2), frac(1, 3), frac(3, 4)],
    'Compound events: multiply the probabilities. P(H) × P(H).',
    `${frac(1, 2)} × ${frac(1, 2)} = ${frac(1, 4)}.`);
}

function mathDataMiddle(grade: number): PracticeQuestion {
  const nums = Array.from({ length: 5 }, () => randInt(4, 40)).sort((a, b) => a - b);
  const style = Math.random();
  if (style < 0.35) {
    return numberQ(`What is the median of ${nums.join(', ')}?`, nums[2],
      'The numbers are in order; the median is the middle value.',
      `The middle value is ${nums[2]}.`);
  }
  if (style < 0.6) {
    return numberQ(`What is the range of ${nums.join(', ')}?`, nums[4] - nums[0],
      'Range = maximum − minimum.',
      `${nums[4]} − ${nums[0]} = ${nums[4] - nums[0]}.`);
  }
  if (grade >= 7) {
    return choiceQ(
      'A random sample of 50 students is surveyed to estimate how all 900 students feel about a new lunch menu. Why use a random sample?',
      'So every student had an equal chance, making the sample represent the population',
      ['So only students who like the menu answer', 'Random samples are always exact', 'To avoid asking anyone'],
      'Representative samples support inferences about the population.',
      'Random selection makes the sample representative, so results can be generalized.');
  }
  const meanNums = [randInt(5, 25), randInt(5, 25), randInt(5, 25), randInt(5, 25)];
  const sum = meanNums.reduce((x, y) => x + y, 0);
  const adj = [...meanNums]; adj[3] += (4 - (sum % 4)) % 4;
  const mean = adj.reduce((x, y) => x + y, 0) / 4;
  return numberQ(`What is the mean of ${adj.join(', ')}?`, mean,
    'Mean = sum ÷ count.', `(${adj.join(' + ')}) ÷ 4 = ${mean}.`);
}

/** G7 scale drawings, circles; G8 transformations/angle relationships. */
function mathGeometryMiddle(skill: Skill, grade: number): PracticeQuestion {
  const text = `${skill.name} ${skill.teaching_objective ?? ''}`.toLowerCase();
  if (hasWords(text, 'pythagorean')) {
    const a = pick([6, 9, 5, 8, 12]); const b = pick([8, 12, 12, 15, 16]);
    const c = Math.round(Math.hypot(a, b));
    if (Math.random() < 0.6) {
      return numberQ(`A right triangle has legs ${a} and ${b}. What is the hypotenuse?`, c,
        'Use a² + b² = c².', `${a}² + ${b}² = ${a * a + b * b}, so c = ${c}.`);
    }
    return numberQ(`A right triangle has hypotenuse ${c} and one leg ${a}. What is the other leg?`, b,
      'Rearrange: leg² = hypotenuse² − other leg².',
      `${c}² − ${a}² = ${c * c - a * a}, and √${c * c - a * a} = ${b}.`);
  }
  if (hasWords(text, 'scale')) {
    const scale = pick([2, 3, 4, 5]); const drawn = randInt(3, 12);
    return numberQ(
      `A scale drawing uses 1 inch = ${scale} feet. A wall measures ${drawn} inches on the drawing. How many feet long is the real wall?`,
      drawn * scale, 'Multiply the drawing length by the scale factor.',
      `${drawn} × ${scale} = ${drawn * scale} feet.`, { unit: 'feet' });
  }
  if (hasWords(text, 'circle', 'circumference')) {
    if (Math.random() < 0.3) {
      const d = pick([6, 10, 14, 20, 24]);
      return numberQ(`A circle has diameter ${d}. What is its radius?`, d / 2,
        'Radius is half the diameter.', `${d} ÷ 2 = ${d / 2}.`);
    }
    if (hasWords(text, 'cross section') && Math.random() < 0.4) {
      return choiceQ('A cylinder is sliced parallel to its base. What shape is the cross section?',
        'Circle', ['Rectangle', 'Triangle', 'Trapezoid'],
        'The slice matches the shape of the base.',
        'A horizontal slice of a cylinder is a circle, like its base.');
    }
    const r = pick([3, 5, 7, 10, 4, 6, 8, 9]);
    if (Math.random() < 0.5) {
      const circ = Math.round(2 * 3.14 * r * 100) / 100;
      return numberQ(`Using π ≈ 3.14, what is the circumference of a circle with radius ${r}?`, circ,
        'Circumference = 2 × π × radius.', `2 × 3.14 × ${r} = ${circ} units.`,
        { unit: 'units', tolerance: 0.5 });
    }
    const area = Math.round(3.14 * r * r * 100) / 100;
    return numberQ(`Using π ≈ 3.14, what is the area of a circle with radius ${r}?`, area,
      'Area = π × radius².', `3.14 × ${r}² = ${area} square units.`,
      { unit: 'square units', tolerance: 0.5 });
  }
  if (hasWords(text, 'transformation', 'congruence', 'similarity', 'reflection', 'rotation', 'translation', 'dilation')) {
    const variant = Math.random();
    if (variant < 0.3) {
      const dx = randInt(2, 8); const dy = randInt(2, 8); const x = randInt(1, 6); const y = randInt(1, 6);
      return choiceQ(`Point (${x}, ${y}) is translated ${dx} units right and ${dy} units up. What is the image point?`,
        `(${x + dx}, ${y + dy})`, [`(${x + dy}, ${y + dx})`, `(${x - dx}, ${y + dy})`, `(${x + dx}, ${y - dy})`],
        'Right adds to x; up adds to y.',
        `(${x} + ${dx}, ${y} + ${dy}) = (${x + dx}, ${y + dy}).`);
    }
    if (variant < 0.55) {
      const k = pick([2, 3, 4]); const side = randInt(3, 9);
      return numberQ(`A figure is dilated by scale factor ${k}. A side of length ${side} becomes how long?`,
        side * k, 'Dilation multiplies every length by the scale factor.',
        `${side} × ${k} = ${side * k}.`);
    }
    if (variant < 0.8) {
      return choiceQ('Which transformation always produces a figure similar but not necessarily congruent?',
        'Dilation', ['Reflection', 'Rotation', 'Translation'],
        'Only dilation changes size while keeping shape.',
        'Dilations preserve shape (similar) but change size unless the scale factor is 1.');
    }
    return choiceQ(
      'A triangle is flipped over the y-axis. Which transformation is this, and does the image stay congruent?',
      'Reflection — yes, size and shape are unchanged',
      ['Dilation — no, it gets bigger', 'Translation — no, it stretches', 'Rotation — yes, but angles change'],
      'Reflections, rotations, and translations preserve size and shape.',
      'A flip over a line is a reflection, and reflections produce congruent images.');
  }
  if (hasWords(text, 'angle', 'parallel', 'triangle')) {
    const ang = pick([35, 48, 67, 112, 135]);
    if (Math.random() < 0.5) {
      return numberQ(`Two angles are supplementary. One measures ${ang}°. What is the other?`, 180 - ang,
        'Supplementary angles sum to 180°.', `180 − ${ang} = ${180 - ang}°.`, { unit: 'degrees' });
    }
    const b = pick([40, 55, 65, 80]);
    return numberQ(`Two angles of a triangle measure ${ang > 90 ? 50 : ang}° and ${b}°. What is the third angle?`,
      180 - (ang > 90 ? 50 : ang) - b,
      'The angles of a triangle sum to 180°.',
      `180 − ${ang > 90 ? 50 : ang} − ${b} = ${180 - (ang > 90 ? 50 : ang) - b}°.`, { unit: 'degrees' });
  }
  return mathVolume(grade);
}

/** G8 exponents/scientific notation, functions/slope, systems. */
function mathExponentMiddle(): PracticeQuestion {
  const style = Math.random();
  if (style < 0.4) {
    const base = pick([2, 3, 5, 10]); const e1 = randInt(2, 5); const e2 = randInt(2, 4);
    return numberQ(`Simplify: ${base}^${e1} × ${base}^${e2} = ${base}^?  Type the exponent.`, e1 + e2,
      'Multiplying powers with the same base adds the exponents.',
      `${base}^${e1} × ${base}^${e2} = ${base}^${e1 + e2}.`);
  }
  if (style < 0.7) {
    const coeff = pick([2.5, 3.2, 4.5, 6.1, 7.8]); const power = randInt(3, 6);
    return numberQ(`Write ${formatNumber(coeff * 10 ** power)} in scientific notation: ${coeff} × 10^?  Type the exponent.`,
      power, 'Count how many places the decimal point moves.',
      `${formatNumber(coeff * 10 ** power)} = ${coeff} × 10^${power}.`);
  }
  const n = pick([16, 25, 36, 49, 64, 81, 100, 121, 144]);
  return numberQ(`What is √${n}?`, Math.sqrt(n),
    'Ask: what number times itself equals the number under the root?',
    `√${n} = ${Math.sqrt(n)}, because ${Math.sqrt(n)} × ${Math.sqrt(n)} = ${n}.`);
}

function mathFunctionMiddle(): PracticeQuestion {
  const m = randInt(2, 6); const b = randInt(1, 12); const x = randInt(2, 9);
  const style = Math.random();
  if (style < 0.4) {
    return numberQ(`A line has equation y = ${m}x + ${b}. What is its slope?`, m,
      'In y = mx + b, m is the slope.', `The slope is ${m}.`);
  }
  if (style < 0.7) {
    return numberQ(`If f(x) = ${m}x + ${b}, what is f(${x})?`, m * x + b,
      `Replace x with ${x} and calculate.`,
      `f(${x}) = ${m} × ${x} + ${b} = ${m * x + b}.`);
  }
  const y1 = m * 1 + b; const y2 = m * 4 + b;
  return numberQ(`A line passes through (1, ${y1}) and (4, ${y2}). What is its slope?`, m,
    'Slope = change in y ÷ change in x.',
    `(${y2} − ${y1}) ÷ (4 − 1) = ${m * 3} ÷ 3 = ${m}.`);
}

function mathSystemsMiddle(): PracticeQuestion {
  const x = randInt(2, 12); const y = randInt(1, 10);
  return numberQ(
    `Solve the system: x + y = ${x + y} and x − y = ${x - y}. What is x?`, x,
    'Add the equations to eliminate y.',
    `Adding gives 2x = ${2 * x}, so x = ${x} (and y = ${y}).`);
}

/**
 * Grades 9–12 math practice (Dec 18 fix). The old routing sent Grade 12
 * statistics students to rectangle area, angle kinds, and mean-of-four —
 * elementary generators with no grade floor. Secondary math draws only
 * from algebra/functions/geometry-trig/statistics-probability at level.
 */
function mathAdvanced(skill: Skill): PracticeQuestion {
  const text = `${skill.name} ${skill.teaching_objective ?? ''} ${skill.domain ?? ''}`.toLowerCase();
  const has = (...words: string[]) => hasWords(text, ...words);
  const gens: Array<() => PracticeQuestion> = [];

  const sampling = () => {
    const [topic, group, pop] = pick([
      ['school lunch quality', 'students in the cooking club', 'all students'],
      ['favorite school sport', 'members of the football team', 'all students'],
      ['library hours', 'students who visit the library every day', 'all students'],
      ['town park improvements', 'people at the Saturday farmers market', 'all town residents'],
      ['bus route changes', 'riders on one morning route', 'all bus riders'],
      ['school start times', 'students in first-period athletics', 'all students'],
    ] as const);
    return choiceQ(
      `A survey about ${topic} is given only to ${group}. What is the main statistical problem?`,
      `Selection bias — the sample does not represent ${pop}`,
      ['The sample is a census', 'Random sampling was used', 'The question is an experiment'],
      'Who had a chance to be selected, and who did not?',
      `${group} are not representative of ${pop}, so results cannot generalize — selection bias.`,
    );
  };
  const conditional = () => {
    const a = pick([20, 25, 40, 50]); const b = pick([10, 20, 25]);
    return numberQ(
      `In a class, ${a}% of students play a sport. Of those, ${b}% also play an instrument. What percent of all students do both?`,
      (a * b) / 100,
      'Multiply the conditional percents: P(A and B) = P(A) × P(B|A).',
      `${a}% × ${b}% = ${(a * b) / 100}% of all students.`,
      { unit: '%' },
    );
  };
  const binomial = () => {
    const n = pick([10, 20, 40]); const p = pick([10, 20, 25, 50]);
    return numberQ(
      `A process succeeds with probability ${p}% on each of ${n} independent trials. What is the expected number of successes?`,
      (n * p) / 100,
      'Expected value for a binomial count is n × p.',
      `${n} × ${p}% = ${(n * p) / 100} expected successes.`,
    );
  };
  const normal = () => {
    const mean = pick([50, 60, 70, 80, 100]);
    const sd = pick([5, 10, 15]);
    const k = pick([1, 2]);
    return choiceQ(
      `Scores are approximately normal with mean ${mean} and standard deviation ${sd}. About what percent of scores fall between ${mean - k * sd} and ${mean + k * sd}?`,
      k === 1 ? 'About 68%' : 'About 95%',
      ['About 50%', k === 1 ? 'About 95%' : 'About 68%', 'About 99.7%'],
      `${mean - k * sd} and ${mean + k * sd} are ${k} standard deviation${k > 1 ? 's' : ''} below and above the mean.`,
      `The empirical rule: about ${k === 1 ? 68 : 95}% lies within ${k} standard deviation${k > 1 ? 's' : ''} of the mean.`,
    );
  };
  const inference = () => {
    const est = randInt(35, 75); const margin = pick([2, 3, 4, 5, 6]);
    return choiceQ(
      `A poll estimates support at ${est}% with a margin of error of ±${margin} percentage points. Which interval is the confidence interval?`,
      `${est - margin}% to ${est + margin}%`,
      [`${est}% to ${est + margin}%`, `${est - margin}% to ${est}%`, `${margin}% to ${est}%`],
      'Add and subtract the margin of error from the estimate.',
      `${est}% ± ${margin}% gives ${est - margin}% to ${est + margin}%.`,
    );
  };
  const functions = () => {
    const a = randInt(2, 6); const b = randInt(1, 9); const x = randInt(2, 8);
    return numberQ(
      `If f(x) = ${a}x + ${b} and g(x) = x², what is g(f(${x}))?`,
      (a * x + b) ** 2,
      `Evaluate inside out: first f(${x}), then square the result.`,
      `f(${x}) = ${a * x + b}, so g(f(${x})) = ${a * x + b}² = ${(a * x + b) ** 2}.`,
    );
  };
  const quadratic = () => {
    const r1 = randInt(2, 9); const r2 = randInt(2, 9);
    return choiceQ(
      `What are the solutions of x² − ${r1 + r2}x + ${r1 * r2} = 0?`,
      `x = ${r1} or x = ${r2}`,
      [`x = −${r1} or x = −${r2}`, `x = ${r1 + r2} or x = ${r1 * r2}`, 'No real solutions'],
      `Factor: find two numbers that multiply to ${r1 * r2} and add to ${r1 + r2}.`,
      `x² − ${r1 + r2}x + ${r1 * r2} = (x − ${r1})(x − ${r2}), so x = ${r1} or x = ${r2}.`,
    );
  };
  const exponents = () => {
    const base = pick([2, 3, 5]); const e = randInt(2, 5);
    return numberQ(
      `Solve for x: ${base}^x = ${base ** e}`,
      e,
      'Write both sides with the same base, then equate exponents.',
      `${base}^x = ${base}^${e}, so x = ${e}.`,
    );
  };
  const sequences = () => {
    const a = randInt(2, 6); const r = pick([2, 3]);
    return numberQ(
      `A geometric sequence starts ${a}, ${a * r}, ${a * r * r}, … What is the 5th term?`,
      a * r ** 4,
      `Each term multiplies by ${r}; the 5th term is ${a} × ${r}^4.`,
      `${a} × ${r}^4 = ${a * r ** 4}.`,
    );
  };
  const systems = () => {
    const x = randInt(2, 9); const y = randInt(2, 9);
    return numberQ(
      `Solve the system: x + y = ${x + y} and x − y = ${x - y}. What is x?`,
      x,
      'Add the equations to eliminate y.',
      `Adding gives 2x = ${2 * x}, so x = ${x} (and y = ${y}).`,
    );
  };
  const trig = () => {
    const hyp = pick([10, 12, 14, 16, 20]);
    return choiceQ(
      `In a right triangle, the side opposite a 30° angle is ${hyp / 2} units and the hypotenuse is ${hyp} units. What is sin(30°)?`,
      '0.5',
      ['2', '√3 ÷ 2', `${hyp / 2}`],
      'Sine = opposite ÷ hypotenuse.',
      `sin(30°) = ${hyp / 2} ÷ ${hyp} = 0.5.`,
    );
  };
  const rate = () => {
    const t1 = randInt(1, 4); const t2 = t1 + pick([2, 4, 5]);
    const v1 = randInt(10, 40); const rateV = pick([3, 4, 5, 6]);
    const v2 = v1 + rateV * (t2 - t1);
    return numberQ(
      `A quantity is ${v1} at t = ${t1} and ${v2} at t = ${t2}. What is its average rate of change over that interval?`,
      rateV,
      'Average rate = change in value ÷ change in time.',
      `(${v2} − ${v1}) ÷ (${t2} − ${t1}) = ${rateV} per unit time.`,
    );
  };
  const vectors = () => {
    const a = pick([3, 6, 5]); const b = pick([4, 8, 12]);
    const mag = Math.round(Math.hypot(a, b));
    return numberQ(
      `What is the magnitude of the vector ⟨${a}, ${b}⟩?`,
      mag,
      'Magnitude = √(a² + b²) by the Pythagorean theorem.',
      `√(${a}² + ${b}²) = √${a * a + b * b} = ${mag}.`,
    );
  };
  const parallelAngles = () => {
    const ang = pick([38, 48, 57, 67, 74, 83, 96, 112, 125, 138, 149, 162]);
    if (Math.random() < 0.4) {
      return numberQ(
        `Two parallel lines are cut by a transversal. One angle measures ${ang}°. What is the measure of its corresponding angle?`,
        ang,
        'Corresponding angles formed by parallel lines are congruent.',
        `Corresponding angles are equal, so the measure is ${ang}°.`, { unit: 'degrees' });
    }
    return numberQ(
      `Two parallel lines are cut by a transversal. One angle measures ${ang}°. What is the measure of its supplementary same-side interior angle?`,
      180 - ang,
      'Same-side interior angles formed by parallel lines are supplementary.',
      `180 − ${ang} = ${180 - ang}°.`, { unit: 'degrees' });
  };
  const congruence = () => pick([
    () => choiceQ(
      'Two triangles have two pairs of congruent sides and the included angles congruent. Which criterion proves them congruent?',
      'SAS (Side-Angle-Side)', ['SSA', 'AAA', 'HL without a right angle'],
      'The angle must be between the two sides.',
      'Two sides and the included angle is SAS.'),
    () => choiceQ(
      'Two triangles have all three pairs of corresponding sides congruent. Which criterion proves them congruent?',
      'SSS (Side-Side-Side)', ['AAA', 'SSA', 'SAS without the included angle'],
      'Three sides determine a triangle completely.',
      'Three congruent side pairs is SSS.'),
    () => choiceQ(
      'Two triangles have two pairs of congruent angles and the included sides congruent. Which criterion proves them congruent?',
      'ASA (Angle-Side-Angle)', ['AAA', 'SSA', 'HL'],
      'The side must be between the two angles.',
      'Two angles and the included side is ASA.'),
    () => choiceQ(
      'In two right triangles, the hypotenuses and one pair of legs are congruent. Which criterion proves them congruent?',
      'HL (Hypotenuse-Leg)', ['SSA', 'AAA', 'SAS'],
      'HL applies only to right triangles.',
      'Hypotenuse and leg in right triangles is HL.'),
    () => choiceQ(
      'After proving two triangles congruent, what justifies saying their corresponding parts are congruent?',
      'CPCTC — corresponding parts of congruent triangles are congruent',
      ['The reflexive property alone', 'AAA similarity', 'The triangle angle sum'],
      'Congruence of the whole implies congruence of corresponding parts.',
      'CPCTC is the standard justification.'),
  ])();
  const similarity = () => {
    const k = pick([2, 3, 4]); const side = randInt(3, 9);
    return numberQ(
      `Two similar triangles have a scale factor of ${k}. A side of the smaller triangle is ${side} units. How long is the corresponding side of the larger triangle?`,
      side * k, 'Corresponding sides scale by the same factor.',
      `${side} × ${k} = ${side * k} units.`, { unit: 'units' });
  };
  const circleArcs = () => {
    const arc = pick([80, 100, 120, 140, 160]);
    return numberQ(
      `An inscribed angle intercepts an arc of ${arc}°. What is the measure of the inscribed angle?`,
      arc / 2, 'An inscribed angle is half the measure of its intercepted arc.',
      `${arc} ÷ 2 = ${arc / 2}°.`, { unit: 'degrees' });
  };
  const polygonAngles = () => {
    const sides = pick([5, 6, 7, 8, 10]);
    return numberQ(
      `What is the sum of the interior angles of a polygon with ${sides} sides?`,
      (sides - 2) * 180, 'Interior angle sum = (n − 2) × 180°.',
      `(${sides} − 2) × 180 = ${(sides - 2) * 180}°.`, { unit: 'degrees' });
  };
  const linearEquation = () => {
    const x = randInt(2, 12); const a = randInt(2, 6); const c = randInt(1, a - 1); const b = randInt(1, 15);
    return numberQ(`Solve for x:  ${a}x + ${b} = ${c}x + ${b + (a - c) * x}`, x,
      'Collect variable terms on one side and constants on the other.',
      `Subtract ${c}x and ${b}: ${a - c}x = ${(a - c) * x}, so x = ${x}.`);
  };
  const slopeIntercept = () => {
    const m = randInt(2, 6); const b = randInt(1, 12);
    return numberQ(`A line has equation y = ${m}x + ${b}. What is the y-intercept?`, b,
      'In y = mx + b, b is where the line crosses the y-axis.',
      `The y-intercept is ${b} (the point (0, ${b})).`);
  };
  const modeling = () => {
    const [thing, years] = pick([
      ['a town population', 10], ['a rabbit population', 2], ['a bacteria colony', 1],
      ['a city population', 15], ['a deer population', 5],
    ] as const);
    return choiceQ(
      `A model predicts ${thing} will keep doubling every ${years} year${years > 1 ? 's' : ''} forever. What is the strongest critique?`,
      'Unbounded exponential growth ignores carrying capacity and changing conditions',
      ['The model uses numbers', 'Doubling is always linear', 'Populations cannot be modeled'],
      'What real-world limit does the model leave out?',
      'Real populations face resource limits; an unchecked exponential model eventually becomes unrealistic.',
    );
  };

  const nameText = skill.name.toLowerCase();
  const nameHas = (...words: string[]) => hasWords(nameText, ...words);
  // Name first: a Geometry skill must not draw vectors/quadratics just
  // because its objective mentions triangles (Dec 18 audit).
  if (nameHas('points', 'lines', 'planes', 'angles')) gens.push(parallelAngles, polygonAngles);
  else if (nameHas('congruence', 'proof', 'transformations')) gens.push(congruence, parallelAngles);
  else if (nameHas('similarity', 'proportional')) gens.push(similarity, trig);
  else if (nameHas('circles', 'arcs')) gens.push(circleArcs, polygonAngles);
  else if (nameHas('quadrilaterals', 'polygons')) gens.push(polygonAngles, parallelAngles);
  else if (nameHas('area', 'surface area', 'volume')) gens.push(() => mathVolume(10), polygonAngles);
  else if (nameHas('trigonometry', 'right triangles')) gens.push(trig, similarity);
  else if (nameHas('linear equations', 'inequalities', 'absolute value')) gens.push(linearEquation, systems);
  else if (nameHas('graphing linear', 'functions', 'function notation')) gens.push(slopeIntercept, functions, rate);
  else if (nameHas('real numbers', 'algebraic expressions')) gens.push(linearEquation, functions, exponents);
  else if (nameHas('systems')) gens.push(systems, linearEquation);
  else if (nameHas('exponents', 'polynomial')) gens.push(exponents, quadratic, functions);
  else if (nameHas('factoring', 'quadratics', 'quadratic')) gens.push(quadratic, functions);
  else if (nameHas('rational expressions', 'radical')) gens.push(functions, exponents, quadratic);
  else if (nameHas('exponential', 'logarithmic')) gens.push(exponents, sequences, modeling);
  else if (nameHas('sequences', 'series')) gens.push(sequences, exponents);
  else if (nameHas('trigonometric')) gens.push(trig, functions);
  else if (nameHas('statistical questions', 'sampling')) gens.push(sampling, inference);
  else if (nameHas('distributions', 'normal', 'binomial')) gens.push(normal, binomial, inference);
  else if (nameHas('probability')) gens.push(conditional, binomial);
  else if (nameHas('inference')) gens.push(inference, sampling, normal);
  else if (nameHas('limits', 'rates of change')) gens.push(rate, functions);
  else if (nameHas('vectors', 'matrices')) gens.push(vectors, systems);
  else if (nameHas('modeling', 'capstone')) gens.push(modeling, rate, functions);
  if (gens.length > 0) return pick(gens)();
  if (has('sampling', 'survey', 'bias', 'experiment', 'statistical question')) gens.push(sampling, inference, conditional);
  if (has('distribution', 'center', 'spread', 'outlier', 'normal', 'binomial', 'percentile')) gens.push(normal, binomial, inference);
  if (has('probability', 'conditional', 'independence', 'counting')) gens.push(conditional, binomial, sampling);
  if (has('inference', 'confidence', 'significance')) gens.push(inference, sampling, normal);
  if (has('limit', 'rate of change', 'calculus')) gens.push(rate, functions, sequences);
  if (has('vector', 'matrix', 'matrices')) gens.push(vectors, systems, functions);
  if (has('modeling', 'model', 'capstone')) gens.push(modeling, rate, functions);
  if (has('quadratic', 'factoring', 'polynomial')) gens.push(quadratic, functions, exponents);
  if (has('exponent', 'logarithm', 'radical')) gens.push(exponents, sequences, functions);
  if (has('function', 'linear', 'slope', 'graphing')) gens.push(functions, systems, rate);
  if (has('system', 'equation', 'inequality', 'absolute value')) gens.push(systems, quadratic, functions);
  if (has('trigonometry', 'triangle', 'circle', 'geometry', 'proof', 'congruence', 'similarity')) gens.push(trig, similarity, circleArcs);
  if (has('sequence', 'series')) gens.push(sequences, exponents, functions);
  if (gens.length === 0) gens.push(functions, quadratic, conditional, systems, exponents, rate);
  return pick(gens)();
}

function mathQuestion(skill: Skill, grade: number): PracticeQuestion {
  const name = skill.name.toLowerCase();
  const text = `${skill.name} ${skill.teaching_objective ?? ''}`.toLowerCase();
  const nameHas = (...words: string[]) => hasWords(name, ...words);
  const has = (...words: string[]) => hasWords(text, ...words);
  const withinMatch = text.match(/within ([\d,]+)/);
  const within = withinMatch ? Number(withinMatch[1].replace(/,/g, '')) : undefined;

  // Secondary students never get elementary generators (Dec 18 fix).
  if (grade >= 9) return mathAdvanced(skill);

  // NAME first, grade-gated (Dec 18 all-grades audit). Objective keywords
  // used to hijack routing: "record as an equation within 10" sent Grade 1
  // to Solve-for-x, "word problems" sent Grade 1 to multiplication, and
  // "divide fractions" sent Grade 6 to sharing cookies.
  if (nameHas('count', 'numerals', 'number recognition', 'compare quantities')) {
    const cap = name.includes('1-5') ? 5 : name.includes('to 20') || name.includes('forward to 20') ? 20 : undefined;
    return mathCounting(grade, cap);
  }
  if (nameHas('patterns') && grade <= 1) return mathCounting(grade, 10);
  if (nameHas('join groups')) return mathAddSub(grade, 5);
  if (nameHas('word problems')) return mathWordProblem(grade, within);
  if (nameHas('decimal addition', 'decimal subtraction')) return mathDecimal(grade);
  if (nameHas('fraction equivalence')) return mathFraction(grade, true);
  if (nameHas('adding and subtracting fractions')) return mathFraction(grade);
  if (nameHas('addition and subtraction', 'add and subtract', 'multi-digit addition', 'add within')) {
    if (nameHas('add within 100') && grade <= 1) {
      // G1 intro: two-digit + one-digit or multiple of ten.
      const a = randInt(11, 89); const b = Math.random() < 0.5 ? randInt(1, 9) : pick([10, 20, 30]);
      return numberQ(`${a} + ${b} = ?`, a + b,
        'Combine the tens and ones.',
        `${a} + ${b} = ${a + b}.`);
    }
    return mathAddSub(grade, within);
  }
  if (nameHas('equal groups', 'arrays', 'repeated addition')) return mathMultiply(grade);
  if (nameHas('multiplication', 'multiplying')) {
    if (nameHas('fractions', 'mixed numbers')) return mathFraction(grade);
    if (nameHas('decimal')) return mathDecimal(grade);
    return mathMultiply(grade);
  }
  if (nameHas('division', 'dividing')) {
    if (nameHas('fractions', 'unit fractions')) return mathFraction(grade);
    if (nameHas('decimal')) return mathDecimal(grade);
    return mathDivide(grade);
  }
  if (nameHas('operations with fractions')) return Math.random() < 0.6 ? mathFraction(grade) : mathDecimal(grade);
  if (nameHas('operations with rational', 'integers and rational')) return mathRational(grade);
  if (nameHas('fractions', 'fraction')) return mathFraction(grade);
  if (nameHas('decimals', 'decimal')) return mathDecimal(grade);
  if (nameHas('place value', 'rounding', 'powers of ten', 'tens and ones', 'compare two-digit', 'compare numbers')) {
    return mathPlaceValue(grade);
  }
  if (nameHas('unit rates')) return mathUnitRate(grade);
  if (nameHas('ratio', 'proportional')) return grade >= 7 && Math.random() < 0.5 ? mathUnitRate(grade) : mathRatioPercent(grade);
  if (nameHas('percent')) return mathRatioPercent(grade);
  if (nameHas('probability')) return grade >= 6 ? mathProbabilityMiddle() : mathStats();
  if (nameHas('data displays')) return Math.random() < 0.5 ? mathDataMiddle(grade) : mathCoordinate(grade);
  if (nameHas('sampling', 'inferences', 'statistical', 'bivariate', 'scatter')) return mathDataMiddle(grade);
  if (nameHas('picture and bar graphs', 'graphs') && grade <= 3) return mathGraphYoung();
  if (nameHas('factors', 'multiples', 'number patterns', 'numerical expressions', 'patterns')) {
    return grade >= 5 && nameHas('expressions') ? mathAlgebra(grade) : mathPattern(grade);
  }
  if (nameHas('exponents', 'scientific notation', 'real numbers')) return mathExponentMiddle();
  if (nameHas('systems of linear')) return mathSystemsMiddle();
  if (nameHas('functions', 'slope', 'intercepts')) return mathFunctionMiddle();
  if (nameHas('linear equations')) return mathAlgebra(grade);
  if (nameHas('algebraic expressions', 'equivalent algebraic', 'one-step equations', 'two-step equations', 'equations and inequalities')) return mathAlgebra(grade);
  if (nameHas('scale drawings', 'circles', 'cross sections', 'transformations', 'congruence', 'similarity', 'angle relationships', 'pythagorean')) {
    return mathGeometryMiddle(skill, grade);
  }
  if (nameHas('surface area', 'volume')) return mathVolume(grade);
  if (nameHas('coordinate plane')) return mathCoordinate(grade);
  if (nameHas('area and perimeter', 'area, surface')) return grade >= 6 ? mathVolume(grade) : mathGeometry(grade);
  if (nameHas('shapes', 'quadrilaterals', 'geometry', 'angles', 'partitioning', 'equal parts')) return mathGeometry(grade);
  if (nameHas('time', 'clock')) return mathTime(grade);
  if (nameHas('money', 'coins')) return mathMoney(grade);
  if (nameHas('measure', 'length')) return grade <= 2 ? mathMeasureYoung(grade) : mathTimeMoneyFallback(grade);

  // Objective fallback, still grade-gated: young grades never reach
  // algebra/statistics generators through objective wording.
  if (grade <= 2) {
    if (has('graph')) return mathGraphYoung();
    if (has('measure', 'length')) return mathMeasureYoung(grade);
    if (has('time', 'clock')) return mathTime(grade);
    if (has('money', 'coin')) return mathMoney(grade);
    if (has('shape', 'partition')) return mathGeometry(grade);
    if (has('place value', 'tens and ones', 'two-digit', 'three-digit', 'hundreds')) return mathPlaceValue(grade);
    if (has('addition', 'subtraction', 'add', 'subtract')) return mathAddSub(grade, within);
    return mathCounting(grade);
  }
  if (has('word problem')) return mathWordProblem(grade, within);
  if (grade >= 6 && has('geometry', 'area', 'volume', 'angle', 'circle', 'triangle', 'surface', 'pythagorean', 'congruence', 'similarity', 'transformation', 'scale')) return mathGeometryMiddle(skill, grade);
  if (has('division', 'divide', 'equal sharing', 'quotient')) return grade >= 6 ? mathRational(grade) : mathDivide(grade);
  if (has('multiplication', 'multiply', 'equal groups', 'array', 'product')) return mathMultiply(grade);
  if (has('fraction')) return mathFraction(grade);
  if (has('decimal')) return mathDecimal(grade);
  if (has('percent', 'ratio', 'proportion')) return mathRatioPercent(grade);
  if (has('place value', 'round', 'expanded form', 'compare numbers', 'base ten')) return mathPlaceValue(grade);
  if (has('time', 'clock', 'elapsed')) return mathTime(grade);
  if (has('money', 'coin', 'cents', 'dollar')) return mathMoney(grade);
  if (has('area', 'perimeter', 'geometry', 'shape', 'angle', 'quadrilateral', 'triangle', 'circle', 'polygon', 'volume', 'coordinate')) return mathGeometry(grade);
  if (has('equation', 'expression', 'algebra', 'variable', 'function', 'linear', 'exponent', 'polynomial')) return mathAlgebra(grade);
  if (has('mean', 'median', 'probability', 'statistics', 'data', 'graph')) return grade >= 6 ? mathDataMiddle(grade) : mathGraphYoung();
  if (has('pattern')) return mathPattern(grade);
  if (has('count')) return mathCounting(grade);
  if (has('addition', 'subtraction', 'add and subtract', 'operations')) return mathAddSub(grade, within);
  // Grade-appropriate mix for anything else.
  if (grade <= 1) return pick([mathCounting, (g: number) => mathAddSub(g)])(grade);
  if (grade <= 3) return pick([mathAddSub, mathMultiply, mathDivide, mathPlaceValue])(grade);
  if (grade <= 5) return pick([mathMultiply, mathDivide, mathFraction, mathDecimal, mathGeometry])(grade);
  if (grade === 6) return pick([() => mathFraction(grade), () => mathDecimal(grade), () => mathRatioPercent(grade), () => mathRational(grade), () => mathAlgebra(grade)])();
  return pick([() => mathAlgebra(grade), () => mathRatioPercent(grade), () => mathFunctionMiddle()])();
}

function mathTimeMoneyFallback(grade: number): PracticeQuestion {
  return Math.random() < 0.5 ? mathTime(grade) : mathMoney(grade);
}

/* ===========================================================================
   LEGACY BANKS — retained for reference only. Content-subject practice
   no longer draws from these (teach-then-test alignment: questions are
   generated from the lesson's taught facts instead).
   READING / LANGUAGE ARTS — built-in banks keyed by domain/keywords
=========================================================================== */

type BankItem = () => PracticeQuestion;

function bankQuestion(items: BankItem[]): PracticeQuestion {
  return pick(items)();
}

const phonicsBank: BankItem[] = [
  () => choiceQ('Which word starts with the same sound as "sun"?', 'sand', ['moon', 'fish', 'tree'], 'Say "sun" slowly. What sound do you hear first?', '"Sun" and "sand" both start with the /s/ sound.'),
  () => choiceQ('Which word ends with the same sound as "cat"?', 'hat', ['dog', 'cup', 'sun'], 'Listen to the last sound in "cat".', '"Cat" and "hat" both end with the /t/ sound.'),
  () => choiceQ('Which word rhymes with "cake"?', 'lake', ['cup', 'dog', 'pig'], 'Rhyming words end with the same sound: -ake.', '"Cake" and "lake" rhyme — they both end in -ake.'),
  () => choiceQ('Which word has a long A sound?', 'rain', ['cat', 'map', 'bag'], 'A long A says its name: "ay".', '"Rain" has a long A sound. The others have short A.'),
  () => choiceQ('Which word has the "sh" sound?', 'fish', ['chip', 'sing', 'thumb'], 'Say each word and listen for "shhh".', '"Fish" ends with the /sh/ sound.'),
  () => choiceQ('Which word begins with the "ch" sound?', 'chair', ['shoe', 'kite', 'jam'], 'The /ch/ sound is like a train: ch-ch-ch.', '"Chair" begins with the /ch/ sound.'),
  () => textQ('Type the missing letter:  c _ t  (a pet that meows)', 'a', 'Sound it out: c-?-t.', 'The word is "cat" — the missing letter is a.', []),
  () => textQ('Type the missing letter:  d _ g  (a pet that barks)', 'o', 'Sound it out: d-?-g.', 'The word is "dog" — the missing letter is o.', []),
  () => choiceQ('Which word has a silent e that makes the vowel long?', 'bike', ['bit', 'big', 'bin'], 'A silent e at the end makes the vowel say its name.', 'In "bike", the silent e makes the i say its name.'),
  () => choiceQ('How many syllables are in "banana"?', '3', ['2', '4', '1'], 'Clap for each part: ba-na-na.', '"Banana" has 3 syllables: ba-na-na.'),
  () => choiceQ('Which word starts with a blend (two consonants together)?', 'frog', ['fish', 'sun', 'pig'], 'A blend is two consonant sounds you can both hear, like "fr".', '"Frog" starts with the blend "fr".'),
  () => choiceQ('Which vowel sound do you hear in "pig"?', 'short i', ['long i', 'short a', 'long e'], 'In "pig" the i makes a quick "ih" sound.', '"Pig" has a short i sound.'),
];

const sightWordBank: BankItem[] = [
  () => choiceQ('Choose the word that completes the sentence: "I ___ to school every day."', 'go', ['went yesterday', 'going to', 'goes'], 'Read the sentence with each word. Which sounds right?', '"I go to school every day" is correct.'),
  () => textQ('Type the missing word: "The cat is ___ the mat." (on / in / at — pick the one that fits a cat sitting on top)', 'on', 'The cat is sitting on top of the mat.', 'The cat is on the mat.', []),
  () => choiceQ('Which word is spelled correctly?', 'because', ['becuse', 'becaus', 'beacause'], 'Sound it out slowly: be-cause.', '"Because" is the correct spelling.'),
  () => choiceQ('Choose the word that completes the sentence: "She ___ a red bike."', 'has', ['have', 'having', 'haves'], 'With "she", the verb is "has".', '"She has a red bike" is correct.'),
  () => textQ('Type the missing word: "We ___ friends." (are / is / am)', 'are', '"We" goes with "are".', 'We are friends.', []),
  () => choiceQ('Which word means the opposite of "big"?', 'small', ['tall', 'wide', 'heavy'], 'Think of a tiny mouse.', 'The opposite of big is small.'),
  () => choiceQ('Choose the correct word: "___ you like pizza?"', 'Do', ['Does you', 'Is you', 'Are you like'], 'Questions to "you" often start with "Do".', '"Do you like pizza?" is correct.'),
  () => textQ('Type the missing word: "I can ___ a book." (read / red / reed)', 'read', 'It is something you do with a book.', 'I can read a book.', []),
  () => choiceQ('Which word completes the sentence? "The sun is ___ in the sky."', 'up', ['down under', 'sleeping', 'gone'], 'Where is the sun during the day?', 'The sun is up in the sky.'),
  () => choiceQ('Which is a color word?', 'purple', ['happy', 'quickly', 'under'], 'Colors are words like red, blue, green…', 'Purple is a color.'),
];

const vocabularyBank: BankItem[] = [
  () => choiceQ('What does "enormous" mean?', 'very big', ['very small', 'very fast', 'very quiet'], 'An elephant is enormous.', 'Enormous means very big.'),
  () => choiceQ('Which word is a synonym (same meaning) for "happy"?', 'joyful', ['sad', 'angry', 'tired'], 'Synonyms mean almost the same thing.', 'Joyful means the same as happy.'),
  () => choiceQ('Which word is an antonym (opposite) for "brave"?', 'afraid', ['strong', 'kind', 'bold'], 'Antonyms are opposites.', 'Afraid is the opposite of brave.'),
  () => choiceQ('The prefix "un-" in "unhappy" means…', 'not', ['again', 'before', 'very'], 'Unhappy = not happy.', 'The prefix un- means "not".'),
  () => choiceQ('The prefix "re-" in "reread" means…', 'again', ['not', 'before', 'under'], 'To reread is to read again.', 'The prefix re- means "again".'),
  () => choiceQ('The suffix "-less" in "fearless" means…', 'without', ['full of', 'more', 'one who'], 'Fearless = without fear.', 'The suffix -less means "without".'),
  () => choiceQ('The suffix "-ful" in "helpful" means…', 'full of', ['without', 'again', 'not'], 'Helpful = full of help.', 'The suffix -ful means "full of".'),
  () => choiceQ('Read: "The puppy was exhausted after playing all day, so it fell asleep right away." Exhausted means…', 'very tired', ['very hungry', 'very happy', 'very loud'], 'Use the clue: it fell asleep right away.', 'Exhausted means very tired.'),
  () => choiceQ('Read: "Mia was reluctant to jump in the cold pool. She stood at the edge for a long time." Reluctant means…', 'not wanting to do something', ['excited', 'ready', 'able to swim fast'], 'The clue is that she waited a long time.', 'Reluctant means not wanting to do something.'),
  () => textQ('Type a synonym for "fast" (a word that means the same).', 'quick', 'Think of a cheetah running.', 'Quick is a synonym for fast. Speedy and swift work too.', ['speedy', 'swift', 'rapid']),
  () => choiceQ('What does "ancient" mean?', 'very old', ['very new', 'very tall', 'very shiny'], 'Ancient ruins are thousands of years old.', 'Ancient means very old.'),
  () => choiceQ('Which word best completes the sentence? "The kitten was so ___ it fit in my hand."', 'tiny', ['enormous', 'loud', 'brave'], 'It fit in a hand, so it was…', 'Tiny fits the clue.'),
];

const grammarBank: BankItem[] = [
  () => choiceQ('Which word is a noun (a person, place, or thing)?', 'teacher', ['run', 'happy', 'quickly'], 'A noun names a person, place, or thing.', '"Teacher" is a noun — it names a person.'),
  () => choiceQ('Which word is a verb (an action word)?', 'jump', ['table', 'blue', 'soft'], 'A verb shows action.', '"Jump" is a verb.'),
  () => choiceQ('Which word is an adjective (describes a noun)?', 'sparkly', ['dance', 'dog', 'under'], 'Adjectives describe: a sparkly dress.', '"Sparkly" is an adjective.'),
  () => choiceQ('Which sentence is punctuated correctly?', 'Where is my book?', ['Where is my book.', 'Where is my book!', 'where is my book?'], 'A question ends with a question mark and starts with a capital.', '"Where is my book?" is correct.'),
  () => choiceQ('Which sentence uses capital letters correctly?', 'My friend Sam lives in Texas.', ['my friend sam lives in texas.', 'My friend sam lives in Texas.', 'My Friend Sam Lives In Texas.'], 'Names of people and places start with capitals.', 'Sam and Texas are proper nouns, so they are capitalized.'),
  () => textQ('Type the plural of "box" (more than one box).', 'boxes', 'Words ending in x add -es.', 'The plural of box is boxes.', []),
  () => textQ('Type the plural of "child".', 'children', 'This one is irregular — it does not add -s.', 'The plural of child is children.', []),
  () => choiceQ('Choose the correct verb: "Yesterday, we ___ to the park."', 'went', ['go', 'goes', 'going'], '"Yesterday" means past tense.', '"Went" is the past tense of go.'),
  () => choiceQ('Which word is a pronoun?', 'she', ['girl', 'run', 'pretty'], 'Pronouns take the place of nouns: he, she, it, they.', '"She" is a pronoun.'),
  () => choiceQ('Which sentence is a complete sentence?', 'The dog barked loudly.', ['The big brown dog.', 'Barked loudly at.', 'Running in the yard.'], 'A complete sentence has a subject and a verb and makes sense alone.', '"The dog barked loudly" is complete.'),
  () => choiceQ('Where does the comma belong? "After lunch we played outside."', 'After lunch, we played outside.', ['After, lunch we played outside.', 'After lunch we, played outside.', 'No comma is needed'], 'A comma follows an opening phrase like "After lunch".', '"After lunch, we played outside" is correct.'),
  () => choiceQ('Which word is an adverb (tells how)?', 'quickly', ['quick', 'run', 'runner'], 'Many adverbs end in -ly and tell how an action is done.', '"Quickly" tells how — it is an adverb.'),
];

interface PassageSet {
  passage: string;
  questions: BankItem[];
}

const passageSets: PassageSet[] = [
  {
    passage:
      'Maya planted a tiny seed in a cup of soil. Every morning she gave it a little water and set it by the sunny window. After a week, a small green sprout pushed through the soil. Maya smiled. "You are growing!" she said.',
    questions: [
      () => choiceQ('What did Maya plant?', 'a seed', ['a flower', 'a tree', 'a bean stalk'], 'Look at the first sentence.', 'Maya planted a tiny seed.'),
      () => choiceQ('What did Maya do every morning?', 'gave the seed water', ['sang to the seed', 'moved the cup outside', 'picked flowers'], 'Find the words "every morning".', 'Every morning she gave it a little water.'),
      () => choiceQ('How did Maya feel when the sprout appeared?', 'happy', ['angry', 'scared', 'bored'], 'She smiled and talked to the sprout.', 'Maya felt happy — she smiled.'),
      () => choiceQ('What is the main idea of this passage?', 'A seed grows with water and sunlight', ['Cups are good for soil', 'Windows are sunny', 'Maya likes to talk'], 'What is the whole passage mostly about?', 'The passage is about a seed growing with care.'),
    ],
  },
  {
    passage:
      'Bees are important helpers. As they fly from flower to flower drinking nectar, they carry pollen on their fuzzy bodies. This helps plants make seeds and fruit. Without bees, many of the foods we love, like apples and strawberries, would be hard to grow.',
    questions: [
      () => choiceQ('Why are bees important?', 'They help plants make seeds and fruit', ['They make honey for bears', 'They sting people', 'They live in hives'], 'Look for what bees do for plants.', 'Bees carry pollen, which helps plants make seeds and fruit.'),
      () => choiceQ('What do bees carry on their bodies?', 'pollen', ['seeds', 'water', 'leaves'], 'It sticks to their fuzzy bodies.', 'Bees carry pollen.'),
      () => choiceQ('Which food is named in the passage?', 'apples', ['bananas', 'grapes', 'peaches'], 'Scan the last sentence.', 'Apples and strawberries are named.'),
      () => choiceQ('The word "nectar" in the passage is…', 'a sweet liquid in flowers', ['a kind of bee', 'a seed', 'a hive'], 'Bees drink it from flowers.', 'Nectar is the sweet liquid bees drink from flowers.'),
    ],
  },
  {
    passage:
      'Leo lost his red ball at the park. He looked under the bench and behind the tree, but he could not find it. Then his dog Biscuit ran to the bushes, barking. Leo followed — and there was the ball! "Good dog!" Leo laughed.',
    questions: [
      () => choiceQ('What did Leo lose?', 'his red ball', ['his dog', 'his hat', 'his book'], 'First sentence tells you.', 'Leo lost his red ball.'),
      () => choiceQ('Where was the ball?', 'in the bushes', ['under the bench', 'behind the tree', 'at home'], 'Biscuit ran to where it was.', 'The ball was in the bushes.'),
      () => choiceQ('Who helped Leo find the ball?', 'Biscuit the dog', ['his mom', 'a friend', 'nobody'], 'Who barked at the bushes?', 'Biscuit helped Leo.'),
      () => choiceQ('What happened first in the story?', 'Leo lost his ball', ['Biscuit barked', 'Leo laughed', 'Leo found the ball'], 'Think beginning, middle, end.', 'First, Leo lost his ball.'),
    ],
  },
  {
    passage:
      'The water cycle never stops. The sun heats water in lakes and oceans, and it rises as invisible vapor. High in the sky the vapor cools and forms clouds. When the clouds get heavy, water falls back down as rain or snow, and the cycle begins again.',
    questions: [
      () => choiceQ('What makes water rise as vapor?', 'the sun heating it', ['the wind', 'clouds', 'rain'], 'Look at the second sentence.', 'The sun heats the water and it rises as vapor.'),
      () => choiceQ('What forms when vapor cools in the sky?', 'clouds', ['rainbows', 'icebergs', 'rivers'], 'It happens high in the sky.', 'Clouds form when vapor cools.'),
      () => choiceQ('Which word best describes the water cycle?', 'repeating', ['stopping', 'broken', 'invisible'], 'It "never stops" and "begins again".', 'The water cycle repeats.'),
      () => choiceQ('In this passage, "vapor" means…', 'water in the form of a gas', ['a cloud', 'rain', 'a lake'], 'It rises invisibly from lakes.', 'Vapor is water as a gas.'),
    ],
  },
];

const writingBank: BankItem[] = [
  () => choiceQ('Which sentence is the best topic sentence for a paragraph about dogs?', 'Dogs make wonderful pets for many reasons.', ['My dog is brown.', 'Dogs have tails.', 'I saw a dog yesterday.'], 'A topic sentence tells the main idea of the whole paragraph.', 'It introduces the paragraph\'s main idea.'),
  () => choiceQ('Which word is a transition that shows order?', 'First', ['Because', 'Happy', 'Under'], 'Transitions like first, next, and finally show order.', '"First" shows order.'),
  () => choiceQ('Which sentence uses dialogue punctuation correctly?', '"I love reading," said Ana.', ['"I love reading" said Ana.', 'I love reading, "said Ana."', '"I love reading," said Ana'], 'Spoken words go inside quotation marks, with a comma before the closing quote.', '"I love reading," said Ana. is correct.'),
  () => choiceQ('A good closing sentence should…', 'wrap up the main idea', ['start a brand-new topic', 'ask a question only', 'repeat every detail'], 'Think of it as the paragraph\'s goodbye.', 'A closing sentence wraps up the main idea.'),
  () => choiceQ('Which detail best supports "Exercise is good for you"?', 'It makes your heart and muscles stronger.', ['I own red shoes.', 'The gym is near my house.', 'My friend likes soccer.'], 'Supporting details give reasons or examples for the main idea.', 'Stronger heart and muscles supports the claim.'),
  () => choiceQ('Which is the best opening hook for a story?', 'The old door creaked open by itself…', ['This is a story.', 'I will write about a door.', 'Doors are made of wood.'], 'A hook makes the reader want to keep reading.', 'The creaking door creates curiosity.'),
  () => textQ('Type a stronger word than "said" for someone speaking loudly.', 'shouted', 'Think: yelled, shouted, screamed…', 'Shouted is a stronger word than said here.', ['yelled', 'screamed', 'exclaimed']),
  () => choiceQ('Which sentence paints the clearest picture?', 'The tiny kitten curled into a warm ball and purred.', ['The cat sat.', 'A cat was there.', 'It was a cat.'], 'Strong writing uses specific, sensory details.', 'It uses vivid details: tiny, curled, warm, purred.'),
];

const literatureBank: BankItem[] = [
  () => choiceQ('The setting of a story is…', 'where and when it happens', ['the main character', 'the problem', 'the ending'], 'Setting = place + time.', 'Setting is where and when a story happens.'),
  () => choiceQ('The main character of a story is called the…', 'protagonist', ['narrator only', 'setting', 'theme'], 'The hero of the story.', 'The main character is the protagonist.'),
  () => choiceQ('A story\'s theme is…', 'its big message or lesson', ['its title', 'its longest chapter', 'its first sentence'], 'What does the story teach us?', 'Theme is the big message or lesson.'),
  () => choiceQ('"The wind whispered through the trees" is an example of…', 'personification', ['a simile', 'alliteration only', 'a metaphor about animals'], 'The wind is given a human action: whispering.', 'Giving human qualities to non-human things is personification.'),
  () => choiceQ('"As brave as a lion" is an example of…', 'a simile', ['a metaphor', 'personification', 'a rhyme'], 'It compares using "as".', 'Comparisons with like or as are similes.'),
  () => choiceQ('The point of view "I walked to school" is…', 'first person', ['third person', 'second person', 'no point of view'], 'The narrator says "I".', 'First person uses I/me.'),
  () => choiceQ('A fable usually ends with…', 'a moral or lesson', ['a cliffhanger', 'a list of facts', 'a poem'], 'Think of The Tortoise and the Hare.', 'Fables teach a moral.'),
  () => choiceQ('The climax of a story is…', 'the most exciting turning point', ['the introduction', 'the setting', 'the last page number'], 'It is where the problem reaches its peak.', 'The climax is the turning point.'),
];

const researchBank: BankItem[] = [
  () => choiceQ('Which source is most trustworthy for facts about sharks?', 'a science encyclopedia', ['a cartoon', 'an advertisement', 'a rumor'], 'Look for expert, fact-checked sources.', 'An encyclopedia is a trustworthy source.'),
  () => choiceQ('A heading in a textbook helps you…', 'find what a section is about', ['skip reading', 'count pages', 'draw pictures'], 'Headings preview the topic.', 'Headings tell what a section covers.'),
  () => choiceQ('The glossary of a book is…', 'a mini-dictionary of important words', ['a list of chapters', 'the author\'s picture', 'a map'], 'It is usually at the back.', 'A glossary defines important words.'),
  () => choiceQ('When you present, you should…', 'speak clearly and look at your audience', ['mumble at the floor', 'read as fast as possible', 'hide your notes'], 'Good speakers connect with listeners.', 'Speak clearly and make eye contact.'),
  () => choiceQ('An argument essay tries to…', 'convince the reader with reasons and evidence', ['tell a bedtime story', 'list random facts', 'describe a picture'], 'It takes a position and defends it.', 'Argument writing convinces with evidence.'),
  () => choiceQ('Which is an opinion, not a fact?', 'Pizza is the best food.', ['Pizza has cheese.', 'Pizza is baked in an oven.', 'Pizza comes in slices.'], 'Opinions cannot be proven true for everyone.', '"Best" is a matter of opinion.'),
];

export function elaQuestion(skill: Skill, grade: number): PracticeQuestion {
  const text = `${skill.name} ${skill.domain ?? ''} ${skill.teaching_objective ?? ''}`.toLowerCase();
  const has = (...words: string[]) => hasWords(text, ...words);

  if (has('phonics', 'phonemic', 'phonological', 'alphabet', 'letter', 'sound', 'rhyme', 'syllable', 'blend', 'vowel')) {
    return bankQuestion(phonicsBank);
  }
  if (has('sight word', 'print concept', 'foundational', 'fluency')) {
    return bankQuestion([...sightWordBank, ...phonicsBank]);
  }
  if (has('vocabulary', 'context clue', 'prefix', 'suffix', 'synonym', 'antonym', 'word meaning')) {
    return bankQuestion(vocabularyBank);
  }
  if (has('grammar', 'punctuation', 'capital', 'noun', 'verb', 'adjective', 'sentence', 'plural', 'pronoun', 'language')) {
    return bankQuestion(grammarBank);
  }
  if (has('writing', 'paragraph', 'narrative', 'essay', 'opinion piece', 'informative')) {
    return bankQuestion([...writingBank, ...grammarBank]);
  }
  if (has('literature', 'literary', 'theme', 'character', 'story', 'poem', 'poetry', 'fable', 'narrative elements')) {
    return bankQuestion([...literatureBank, ...writingBank]);
  }
  if (has('research', 'presentation', 'speaking', 'argument', 'rhetoric', 'media', 'source')) {
    return bankQuestion([...researchBank, ...literatureBank]);
  }
  if (has('comprehension', 'main idea', 'retell', 'inference', 'informational', 'text feature', 'reading')) {
    const set = pick(passageSets);
    const make = pick(set.questions);
    const generated = make();
    return { ...generated, passage: set.passage };
  }
  // Grade-appropriate mix.
  if (grade <= 2) return bankQuestion([...phonicsBank, ...sightWordBank]);
  if (grade <= 5) return bankQuestion([...vocabularyBank, ...grammarBank, ...writingBank]);
  return bankQuestion([...literatureBank, ...vocabularyBank, ...researchBank]);
}

/* ===========================================================================
   SCIENCE — built-in banks by domain keywords
=========================================================================== */

const lifeScienceBank: BankItem[] = [
  () => choiceQ('What do plants need to make their own food?', 'sunlight, water, and air', ['only soil', 'only rain', 'rocks and sand'], 'Think about photosynthesis.', 'Plants use sunlight, water, and air to make food.'),
  () => choiceQ('Which animal is a mammal?', 'dolphin', ['shark', 'penguin', 'frog'], 'Mammals have hair/fur and feed babies milk — even in the ocean.', 'A dolphin is a mammal.'),
  () => choiceQ('What is a habitat?', 'the place where a plant or animal lives', ['a kind of food', 'a baby animal', 'a season'], 'A fish\'s habitat is water.', 'A habitat is where a living thing lives.'),
  () => choiceQ('Which part of the plant takes in water from the soil?', 'roots', ['leaves', 'flowers', 'stem'], 'It is underground.', 'Roots absorb water from the soil.'),
  () => choiceQ('A caterpillar turning into a butterfly is called…', 'metamorphosis', ['hibernation', 'migration', 'camouflage'], 'It is a complete change of form.', 'Metamorphosis is the change from caterpillar to butterfly.'),
  () => choiceQ('Which of these is a producer (makes its own food)?', 'grass', ['rabbit', 'fox', 'hawk'], 'Producers are plants.', 'Grass makes its own food using sunlight.'),
  () => choiceQ('What do herbivores eat?', 'plants', ['only meat', 'insects only', 'rocks'], 'Herb- means plant.', 'Herbivores eat plants.'),
  () => choiceQ('Which sense organ do we use to hear?', 'ears', ['eyes', 'nose', 'tongue'], 'Sound waves enter here.', 'We hear with our ears.'),
  () => textQ('Type the gas plants release that people need to breathe.', 'oxygen', 'It starts with O.', 'Plants release oxygen.', []),
  () => choiceQ('Which is an inherited trait (passed from parents)?', 'eye color', ['a scar', 'a haircut', 'learning to read'], 'Inherited traits come from parents\' genes.', 'Eye color is inherited.'),
  () => choiceQ('What is the main job of leaves?', 'to make food for the plant', ['to hold the plant up', 'to make seeds', 'to drink water'], 'Leaves catch sunlight.', 'Leaves make food through photosynthesis.'),
  () => choiceQ('A group of the same kind of living thing in one place is a…', 'population', ['habitat', 'ecosystem', 'species name'], 'All the frogs in one pond.', 'That group is a population.'),
];

const biologyBank: BankItem[] = [
  () => choiceQ('What is the basic unit of life?', 'the cell', ['the atom', 'the organ', 'the tissue'], 'All living things are made of these.', 'The cell is the basic unit of life.'),
  () => choiceQ('Which organelle is the "powerhouse" of the cell?', 'mitochondria', ['nucleus', 'ribosome', 'cell wall'], 'It releases energy from food.', 'Mitochondria release energy for the cell.'),
  () => choiceQ('DNA is found mainly in which part of the cell?', 'nucleus', ['cytoplasm', 'cell membrane', 'vacuole'], 'It is the control center.', 'DNA is stored in the nucleus.'),
  () => choiceQ('Photosynthesis happens in which organelle?', 'chloroplast', ['mitochondria', 'nucleus', 'golgi body'], 'It contains green chlorophyll.', 'Photosynthesis happens in chloroplasts.'),
  () => choiceQ('Which process makes two identical daughter cells for growth and repair?', 'mitosis', ['meiosis', 'fermentation', 'osmosis'], 'Body cells divide this way.', 'Mitosis produces identical cells for growth and repair.'),
  () => choiceQ('A trait that helps an organism survive is called…', 'an adaptation', ['a mutation only', 'a habitat', 'a fossil'], 'Like a giraffe\'s long neck.', 'Helpful traits are adaptations.'),
  () => choiceQ('Which molecule carries genetic instructions?', 'DNA', ['ATP', 'glucose', 'lipid'], 'It is a double helix.', 'DNA carries genetic instructions.'),
  () => choiceQ('In a food web, arrows point…', 'in the direction energy flows (to the eater)', ['to the sun', 'to the producer always', 'nowhere'], 'Energy moves from food to the animal that eats it.', 'Arrows show energy flow to the consumer.'),
];

const earthScienceBank: BankItem[] = [
  () => choiceQ('What causes day and night?', 'Earth rotating on its axis', ['the sun moving around Earth', 'clouds covering the sun', 'the moon blocking light'], 'Earth spins once every 24 hours.', 'Earth\'s rotation causes day and night.'),
  () => choiceQ('Which is a renewable resource?', 'solar energy', ['coal', 'oil', 'natural gas'], 'Renewable resources do not run out.', 'Solar energy is renewable.'),
  () => choiceQ('What do we call water falling from clouds as rain or snow?', 'precipitation', ['evaporation', 'condensation', 'collection'], 'It is one step of the water cycle.', 'Precipitation is rain, snow, sleet, or hail.'),
  () => choiceQ('Which tool measures temperature?', 'thermometer', ['barometer', 'rain gauge', 'wind vane'], 'It is used for weather and fevers.', 'A thermometer measures temperature.'),
  () => choiceQ('The moon shines because it…', 'reflects sunlight', ['makes its own light', 'is on fire', 'glows from inside'], 'The sun lights it up.', 'The moon reflects sunlight.'),
  () => choiceQ('Which layer of Earth do we live on?', 'the crust', ['the mantle', 'the outer core', 'the inner core'], 'It is the thin outer layer.', 'We live on Earth\'s crust.'),
  () => choiceQ('What causes the seasons?', 'Earth\'s tilted axis as it orbits the sun', ['Earth getting closer to the sun', 'the moon\'s phases', 'ocean currents only'], 'The tilt changes how sunlight hits each hemisphere.', 'Earth\'s tilt causes the seasons.'),
  () => textQ('Type the name of the star closest to Earth.', 'sun', 'It gives us light and heat.', 'The sun is our closest star.', ['the sun']),
  () => choiceQ('Which is an example of erosion?', 'a river carrying soil away', ['ice melting in a cup', 'a plant growing', 'snow falling'], 'Erosion moves rock and soil.', 'A river carrying soil away is erosion.'),
  () => choiceQ('A fossil is…', 'preserved remains or traces of ancient life', ['a living animal', 'a type of rock only', 'a dinosaur egg always'], 'Fossils form over very long times.', 'Fossils are preserved remains or traces of ancient life.'),
  () => choiceQ('Which planet is known as the Red Planet?', 'Mars', ['Venus', 'Jupiter', 'Mercury'], 'Its soil is rusty red.', 'Mars is the Red Planet.'),
  () => choiceQ('What force pulls objects toward Earth?', 'gravity', ['magnetism', 'friction', 'electricity'], 'It keeps your feet on the ground.', 'Gravity pulls objects toward Earth.'),
];

const physicalScienceBank: BankItem[] = [
  () => choiceQ('Which is a solid?', 'ice cube', ['water', 'steam', 'air'], 'Solids keep their own shape.', 'An ice cube is a solid.'),
  () => choiceQ('When ice melts into water, it is…', 'changing from solid to liquid', ['changing from liquid to gas', 'disappearing', 'becoming a new substance'], 'Heat causes melting.', 'Melting is solid → liquid.'),
  () => choiceQ('Which material is attracted to a magnet?', 'iron nail', ['wooden ruler', 'plastic cup', 'rubber band'], 'Magnets attract iron and steel.', 'An iron nail is attracted to a magnet.'),
  () => choiceQ('What makes a shadow?', 'an object blocking light', ['the sun turning off', 'wind', 'sound'], 'Light travels in straight lines.', 'Shadows form when light is blocked.'),
  () => choiceQ('Which simple machine is a ramp?', 'inclined plane', ['lever', 'pulley', 'wheel and axle'], 'A ramp is a slanted surface.', 'A ramp is an inclined plane.'),
  () => choiceQ('Sound is made by…', 'vibrations', ['light', 'heat only', 'magnets'], 'A guitar string vibrates.', 'Sound comes from vibrations.'),
  () => choiceQ('Which will float in water?', 'a wooden block', ['a rock', 'a metal spoon', 'a coin'], 'Wood is less dense than water.', 'A wooden block floats.'),
  () => textQ('Type the force that slows things down when surfaces rub together.', 'friction', 'It helps shoes grip the floor.', 'Friction slows moving objects.', []),
  () => choiceQ('What happens when you push a toy car harder?', 'it moves faster', ['it stops', 'it gets heavier', 'nothing'], 'More force means more motion.', 'A harder push makes it move faster.'),
  () => choiceQ('Which is a source of light energy?', 'the sun', ['a battery only', 'a mirror', 'a shadow'], 'It gives light and heat.', 'The sun is a light source.'),
];

const chemistryBank: BankItem[] = [
  () => choiceQ('What is the chemical symbol for water?', 'H₂O', ['CO₂', 'O₂', 'NaCl'], 'Two hydrogens, one oxygen.', 'Water is H₂O.'),
  () => choiceQ('The smallest unit of an element is…', 'an atom', ['a molecule', 'a cell', 'a compound'], 'Elements are made of these.', 'An atom is the smallest unit of an element.'),
  () => choiceQ('Which is a chemical change?', 'wood burning', ['ice melting', 'paper tearing', 'water boiling'], 'A new substance forms when wood burns.', 'Burning is a chemical change.'),
  () => choiceQ('On the pH scale, a substance with pH 2 is…', 'acidic', ['basic', 'neutral', 'a metal'], 'Below 7 is acidic.', 'pH 2 is acidic.'),
  () => choiceQ('Which gas do humans need to breathe?', 'oxygen', ['carbon dioxide', 'nitrogen only', 'helium'], 'Plants release it.', 'We breathe oxygen.'),
  () => choiceQ('Salt dissolving in water is an example of…', 'a solution', ['a chemical reaction making new salt', 'evaporation', 'freezing'], 'The salt spreads evenly through the water.', 'It forms a solution.'),
  () => choiceQ('The periodic table organizes elements by…', 'atomic number', ['color', 'size of atoms only', 'discovery date'], 'Hydrogen is number 1.', 'Elements are ordered by atomic number.'),
  () => choiceQ('Which state of matter has no definite shape or volume?', 'gas', ['solid', 'liquid', 'plasma only'], 'It spreads to fill its container.', 'Gases have no definite shape or volume.'),
];

const physicsBank: BankItem[] = [
  () => choiceQ('Speed is calculated as…', 'distance ÷ time', ['time ÷ distance', 'distance × time', 'mass × volume'], 'How far in how long.', 'Speed = distance ÷ time.'),
  () => choiceQ('Which unit measures force?', 'newton', ['joule', 'watt', 'meter'], 'Named after Isaac Newton.', 'Force is measured in newtons.'),
  () => choiceQ('Newton\'s first law says an object at rest…', 'stays at rest unless acted on by a force', ['always moves', 'gets lighter', 'speeds up on its own'], 'This is inertia.', 'Objects keep their state of motion unless a force acts.'),
  () => choiceQ('Energy stored in a stretched rubber band is…', 'elastic potential energy', ['kinetic energy', 'thermal energy', 'sound energy'], 'It is stored, ready to release.', 'It is elastic potential energy.'),
  () => choiceQ('Which wave needs a medium (matter) to travel?', 'sound wave', ['light wave', 'radio wave', 'X-ray'], 'Sound cannot travel through empty space.', 'Sound needs a medium.'),
  () => choiceQ('Voltage is measured in…', 'volts', ['amps', 'ohms', 'watts'], 'Batteries are labeled with this.', 'Voltage is measured in volts.'),
  () => choiceQ('If a car travels 60 miles in 2 hours, its average speed is…', '30 mph', ['120 mph', '62 mph', '58 mph'], '60 ÷ 2 = 30.', 'Average speed is 30 mph.'),
  () => choiceQ('Gravity on the Moon is…', 'weaker than on Earth', ['stronger than on Earth', 'the same as Earth', 'zero everywhere'], 'Astronauts bounce on the Moon.', 'Moon gravity is weaker than Earth\'s.'),
];

const sciencePracticesBank: BankItem[] = [
  () => choiceQ('The first step of a science investigation is usually to…', 'ask a question', ['publish results', 'buy equipment', 'write the conclusion'], 'Curiosity starts science.', 'Investigations begin with a question.'),
  () => choiceQ('A hypothesis is…', 'a testable prediction', ['a proven fact', 'a guess that cannot be tested', 'the final answer'], 'It can be tested with an experiment.', 'A hypothesis is a testable prediction.'),
  () => choiceQ('In an experiment, the thing you change on purpose is the…', 'independent variable', ['dependent variable', 'constant', 'conclusion'], 'You change it to see what happens.', 'That is the independent variable.'),
  () => choiceQ('Why do scientists repeat experiments?', 'to check that results are reliable', ['to waste time', 'to change the answer', 'to use more materials'], 'Repeated results build confidence.', 'Repeating checks reliability.'),
  () => choiceQ('Which tool would you use to measure the mass of a rock?', 'a balance (scale)', ['a thermometer', 'a ruler', 'a stopwatch'], 'Mass is measured in grams.', 'A balance measures mass.'),
  () => choiceQ('Observations using your senses are called…', 'qualitative observations', ['measurements only', 'conclusions', 'variables'], 'Color, texture, and smell are examples.', 'Sense-based observations are qualitative.'),
];

export function scienceQuestion(skill: Skill, grade: number): PracticeQuestion {
  const text = `${skill.name} ${skill.domain ?? ''} ${skill.teaching_objective ?? ''}`.toLowerCase();
  const has = (...words: string[]) => hasWords(text, ...words);

  if (has('chemistry', 'chemical', 'atom', 'element', 'periodic', 'acid', 'molecule')) return bankQuestion(chemistryBank);
  if (has('physics', 'force', 'motion', 'energy transfer', 'wave', 'electric', 'circuit', 'newton')) {
    return bankQuestion(grade >= 7 ? physicsBank : physicalScienceBank);
  }
  if (has('biology', 'cell', 'genetic', 'dna', 'organism', 'evolution')) {
    return bankQuestion(grade >= 7 ? biologyBank : lifeScienceBank);
  }
  if (has('life', 'plant', 'animal', 'habitat', 'ecosystem', 'food web', 'food chain')) return bankQuestion(lifeScienceBank);
  if (has('earth', 'space', 'weather', 'planet', 'moon', 'sun', 'water cycle', 'rock', 'climate', 'environment')) return bankQuestion(earthScienceBank);
  if (has('physical', 'matter', 'magnet', 'light', 'sound', 'simple machine')) return bankQuestion(physicalScienceBank);
  if (has('practice', 'investigat', 'experiment', 'hypothesis', 'observation')) return bankQuestion(sciencePracticesBank);
  if (grade <= 5) return bankQuestion([...lifeScienceBank, ...earthScienceBank, ...physicalScienceBank]);
  return bankQuestion([...biologyBank, ...chemistryBank, ...physicsBank, ...earthScienceBank]);
}

/* ===========================================================================
   SOCIAL STUDIES — built-in banks by domain keywords
=========================================================================== */

const geographyBank: BankItem[] = [
  () => choiceQ('Which direction is opposite of north?', 'south', ['east', 'west', 'up'], 'Use a compass rose.', 'South is opposite north.'),
  () => choiceQ('What is a continent?', 'a very large landmass', ['a small island', 'a river', 'a country'], 'Africa and Asia are examples.', 'A continent is a very large landmass.'),
  () => textQ('Type the name of the largest ocean on Earth.', 'Pacific', 'It borders California and Asia.', 'The Pacific Ocean is the largest.', ['pacific ocean']),
  () => choiceQ('On a map, the key (legend) tells you…', 'what the symbols mean', ['the map\'s price', 'who drew the map', 'the weather'], 'Symbols need explaining.', 'The key explains map symbols.'),
  () => choiceQ('Which landform is a tall, rocky peak?', 'mountain', ['valley', 'plain', 'desert'], 'Think of the Rocky Mountains.', 'A mountain is a tall peak.'),
  () => choiceQ('The equator divides Earth into…', 'Northern and Southern Hemispheres', ['east and west only', 'land and water', 'day and night'], 'It circles Earth\'s middle.', 'The equator splits Earth into Northern and Southern Hemispheres.'),
  () => choiceQ('Which is a natural resource?', 'trees', ['plastic toys', 'cars', 'buildings'], 'Natural resources come from nature.', 'Trees are a natural resource.'),
  () => choiceQ('A compass rose shows…', 'directions', ['distance', 'population', 'elevation'], 'N, S, E, W.', 'A compass rose shows directions.'),
  () => choiceQ('Which river is the longest in the United States?', 'Mississippi River', ['Colorado River', 'Ohio River', 'Hudson River'], 'It flows to the Gulf of Mexico.', 'The Mississippi is the longest U.S. river.'),
  () => choiceQ('People who move from one place to live in another are…', 'migrating', ['hibernating', 'orbiting', 'eroding'], 'Birds do this seasonally too.', 'Moving to live elsewhere is migration.'),
];

const historyBank: BankItem[] = [
  () => choiceQ('Who was the first President of the United States?', 'George Washington', ['Abraham Lincoln', 'Thomas Jefferson', 'John Adams'], 'He led the Continental Army.', 'George Washington was the first president.'),
  () => choiceQ('The Declaration of Independence was adopted in…', '1776', ['1492', '1865', '1900'], 'July 4th celebrates this year.', 'It was adopted in 1776.'),
  () => choiceQ('Abraham Lincoln is remembered for…', 'leading the country during the Civil War and ending slavery', ['writing the Constitution alone', 'discovering America', 'building the railroads alone'], 'He was president in the 1860s.', 'Lincoln led during the Civil War and issued the Emancipation Proclamation.'),
  () => choiceQ('A timeline helps us…', 'see events in order', ['draw maps', 'measure distance', 'count money'], 'Events are placed by date.', 'Timelines show events in order.'),
  () => choiceQ('Ancient Egyptians built which famous structures?', 'pyramids', ['castles', 'skyscrapers', 'lighthouses only'], 'They were tombs for pharaohs.', 'Egyptians built pyramids.'),
  () => choiceQ('A primary source is…', 'a firsthand account from the time', ['a textbook summary', 'a movie about history', 'a rumor'], 'Like a diary or photograph from the event.', 'Primary sources are firsthand accounts.'),
  () => choiceQ('The pilgrims sailed to America on the…', 'Mayflower', ['Santa Maria', 'Titanic', 'Nina'], 'They landed in 1620.', 'The pilgrims sailed on the Mayflower.'),
  () => textQ('Type the name of the document that begins "We the People".', 'Constitution', 'It is the supreme law of the United States.', 'The U.S. Constitution begins "We the People".', ['the constitution', 'us constitution', 'u.s. constitution']),
  () => choiceQ('Which ancient civilization built the Colosseum?', 'Rome', ['Greece', 'Egypt', 'China'], 'Gladiators fought there.', 'Rome built the Colosseum.'),
  () => choiceQ('World War II ended in…', '1945', ['1918', '1939', '1960'], 'It began in 1939.', 'World War II ended in 1945.'),
];

const civicsBank: BankItem[] = [
  () => choiceQ('How many branches does the U.S. government have?', '3', ['2', '4', '5'], 'Legislative, executive, judicial.', 'There are three branches.'),
  () => choiceQ('Who makes the laws in the United States?', 'Congress', ['the President alone', 'the Supreme Court', 'state governors only'], 'The legislative branch makes laws.', 'Congress makes federal laws.'),
  () => choiceQ('The President is part of which branch?', 'executive', ['legislative', 'judicial', 'local'], 'The President enforces laws.', 'The President leads the executive branch.'),
  () => choiceQ('What does the Supreme Court do?', 'decides if laws follow the Constitution', ['writes laws', 'collects taxes', 'commands the army'], 'It is the highest court.', 'The Supreme Court interprets the Constitution.'),
  () => choiceQ('A citizen\'s responsibility includes…', 'voting and obeying laws', ['never paying taxes', 'ignoring rules', 'moving every year'], 'Good citizens participate.', 'Voting and obeying laws are citizen responsibilities.'),
  () => choiceQ('The first ten amendments to the Constitution are called…', 'the Bill of Rights', ['the Preamble', 'the Articles', 'the Declaration'], 'They protect freedoms like speech.', 'They are the Bill of Rights.'),
  () => choiceQ('Which freedom is protected by the First Amendment?', 'freedom of speech', ['freedom to drive', 'freedom from school', 'freedom to litter'], 'Speech, religion, press, assembly, petition.', 'Freedom of speech is protected.'),
  () => choiceQ('A mayor leads which level of government?', 'local (city) government', ['federal government', 'state government', 'the Supreme Court'], 'Mayors run cities.', 'A mayor leads local government.'),
  () => textQ('Type the capital city of the United States.', 'Washington', 'It is in the District of Columbia.', 'Washington, D.C. is the capital.', ['washington dc', 'washington d.c.']),
];

const economicsBank: BankItem[] = [
  () => choiceQ('A "need" is something…', 'you must have to live, like food and shelter', ['you want for fun', 'that is expensive', 'you collect'], 'Needs vs. wants.', 'Needs are required for living.'),
  () => choiceQ('Which is a "want"?', 'a video game', ['water', 'food', 'shelter'], 'Wants are nice but not required.', 'A video game is a want.'),
  () => choiceQ('When many people want a product and few are available, the price usually…', 'goes up', ['goes down', 'stays free', 'disappears'], 'Supply and demand.', 'High demand and low supply raise prices.'),
  () => choiceQ('A producer is someone who…', 'makes goods or provides services', ['only buys things', 'saves money only', 'sets taxes'], 'Farmers and bakers are producers.', 'Producers make goods or provide services.'),
  () => choiceQ('Saving money in a bank is good because…', 'it keeps money safe and can earn interest', ['it makes money disappear', 'you can never use it', 'it is required by law for kids'], 'Banks protect deposits.', 'Saving keeps money safe and may earn interest.'),
  () => choiceQ('Trade means…', 'exchanging goods or services', ['keeping everything', 'printing money', 'paying taxes'], 'People trade to get what they need.', 'Trade is exchanging goods or services.'),
  () => choiceQ('A budget helps you…', 'plan how to spend and save money', ['spend without thinking', 'avoid earning money', 'print money'], 'Budgets track income and spending.', 'A budget plans spending and saving.'),
  () => choiceQ('Taxes are money people pay to the government to…', 'pay for public services like roads and schools', ['buy toys', 'fund businesses only', 'save in banks'], 'Public services need funding.', 'Taxes fund public services.'),
];

export function socialQuestion(skill: Skill, grade: number): PracticeQuestion {
  const text = `${skill.name} ${skill.domain ?? ''} ${skill.teaching_objective ?? ''}`.toLowerCase();
  const has = (...words: string[]) => hasWords(text, ...words);

  if (has('geography', 'map', 'continent', 'landform', 'region', 'environment')) return bankQuestion(geographyBank);
  if (has('civic', 'government', 'constitution', 'citizen', 'community', 'law', 'rights')) return bankQuestion(civicsBank);
  if (has('economic', 'money', 'trade', 'market', 'supply', 'demand', 'budget')) return bankQuestion(economicsBank);
  if (has('history', 'ancient', 'civilization', 'war', 'century', 'historical')) return bankQuestion(historyBank);
  if (has('culture')) return bankQuestion([...geographyBank, ...historyBank]);
  if (grade <= 5) return bankQuestion([...geographyBank, ...civicsBank, ...economicsBank]);
  return bankQuestion([...historyBank, ...civicsBank, ...economicsBank, ...geographyBank]);
}

/* ===========================================================================
   Fallback — flashcard-style questions derived from the skill itself.
   Used to top up any set so every skill always yields a full workbook.
=========================================================================== */

function fallbackQuestion(skill: Skill, variant: number): PracticeQuestion {
  const goal = (skill.mastery_requirement ?? '').trim();
  const objective = (skill.teaching_objective ?? '').trim();
  const variants: BankItem[] = [
    () =>
      choiceQ(
        `Today's skill is “${skill.name}”. Which goal shows you have mastered it?`,
        goal || `I can show “${skill.name}” on my own and explain how I did it.`,
        [
          'I can copy the answer without understanding it.',
          'I can skip this skill forever.',
          'I can guess quickly and move on.',
        ],
        'Mastery means you can do it yourself and explain it.',
        goal
          ? `Your mastery goal: ${goal}`
          : 'Mastery means doing it on your own and explaining your thinking.',
      ),
    () =>
      choiceQ(
        `Which subject does “${skill.name}” belong to?`,
        skill.subject,
        ['Math', 'Reading / Language Arts', 'Science', 'Social Studies'].filter(
          (s) => s !== skill.subject,
        ),
        'Look at the lesson title at the top of your workbook.',
        `“${skill.name}” is a ${skill.subject} skill.`,
      ),
    () =>
      choiceQ(
        objective
          ? `Your teacher's lesson focus is: “${objective}” What should you do first?`
          : `What is the best first step when learning “${skill.name}”?`,
        'Work one example slowly, talking through each step',
        [
          'Rush to the hardest problem first',
          'Skip the lesson and guess',
          'Only look at the answers',
        ],
        'Slow, careful steps build strong skills.',
        'Working one example slowly, step by step, is the best start.',
      ),
    () =>
      textQ(
        `Type the name of today's skill exactly as shown: “${skill.name}”`,
        skill.name,
        'Copy it carefully, letter by letter.',
        `Today's skill is “${skill.name}”.`,
      ),
  ];
  return variants[variant % variants.length]();
}


/* ===========================================================================
   Teach-then-test alignment for content subjects.
   Science, Social Studies, and Reading/Language Arts questions are
   generated ONLY from the facts the AI Teacher lesson just taught for
   this exact skill (see lessons.ts getTaughtFacts) — same vocabulary and
   facts, varied wording. Never cold trivia the lesson did not cover.
=========================================================================== */

function factDistractors(facts: LessonFact[], fact: LessonFact, field: 'definition' | 'term' | 'example'): string[] {
  return shuffle(facts.filter((f) => f.term !== fact.term).map((f) => f[field])).slice(0, 3);
}

function factQuestion(facts: LessonFact[], fact: LessonFact, template: number, grade = 3): PracticeQuestion {
  let kind = template % 9;
  // K–2: tap-to-choose only — typing a vocabulary word from a long
  // definition is a typing test, not a reading/science test.
  if (grade <= 2 && kind === 4) kind = 1;
  if (kind === 0) {
    return choiceQ(
      `What does "${fact.term}" mean?`,
      fact.definition,
      factDistractors(facts, fact, 'definition'),
      `Remember the lesson: think about "${fact.term}" and its example — ${fact.example}.`,
      `"${fact.term}" means: ${fact.definition}`,
    );
  }
  if (kind === 1) {
    return choiceQ(
      `Which word means: ${fact.definition}?`,
      fact.term,
      factDistractors(facts, fact, 'term'),
      `The lesson example was: ${fact.example}.`,
      `That is the meaning of "${fact.term}".`,
    );
  }
  if (kind === 2 && fact.example) {
    return choiceQ(
      `Which of these is an example of ${fact.term}?`,
      fact.example,
      factDistractors(facts, fact, 'example'),
      `Recall the lesson definition: ${fact.term} — ${fact.definition}.`,
      `"${fact.example}" is an example of ${fact.term}.`,
    );
  }
  if (kind === 3 && fact.nonExample) {
    return choiceQ(
      `Which of these is NOT an example of ${fact.term}?`,
      fact.nonExample,
      [fact.example, ...factDistractors(facts, fact, 'example').slice(0, 2)],
      `The lesson said ${fact.term} means: ${fact.definition}.`,
      `"${fact.nonExample}" is not an example of ${fact.term}.`,
    );
  }
  if (kind === 4) {
    return textQ(
      `Type the word that means: ${fact.definition}`,
      fact.term,
      `It starts with "${fact.term.charAt(0)}". Lesson example: ${fact.example}.`,
      `The word is "${fact.term}".`,
      [fact.term.replace(/\s*\(.*?\)\s*/g, '').trim()],
    );
  }
  if (kind === 6 && fact.example) {
    return choiceQ(
      `The lesson example "${fact.example}" shows which term?`,
      fact.term,
      factDistractors(facts, fact, 'term'),
      `Think about what the example is showing: ${fact.definition}.`,
      `"${fact.example}" is an example of ${fact.term}.`,
    );
  }
  if (kind === 7) {
    return choiceQ(
      `Complete the key fact: ${fact.term} means ___`,
      fact.definition,
      factDistractors(facts, fact, 'definition'),
      `Lesson example: ${fact.example}.`,
      `${fact.term} means: ${fact.definition}`,
    );
  }
  if (kind === 8) {
    return choiceQ(
      `Which pairing from the lesson is correct?`,
      `${fact.term} — ${fact.definition}`,
      factDistractors(facts, fact, 'definition').map((d) => `${fact.term} — ${d}`),
      `Match the term to its own definition, not another term's.`,
      `Correct pairing: ${fact.term} — ${fact.definition}.`,
    );
  }
  return choiceQ(
    `Which statement about ${fact.term} is true?`,
    `${fact.term}: ${fact.definition}`,
    factDistractors(facts, fact, 'definition').map((d) => `${fact.term}: ${d}`),
    `Think back to the key facts in your lesson.`,
    `True statement: ${fact.term} — ${fact.definition}. Example: ${fact.example}.`,
  );
}

/** Aligned questions cycling facts × templates, unique by prompt. */

/**
 * Grades 6–12 core practice (Dec 18 all-grades audit). The fact-template
 * generator produced nonsense at this level — "Type the word that means:
 * [entire objective]" — because secondary lesson facts carry the objective
 * as a definition. Secondary practice instead checks objective components,
 * evidence standards, method, and application at grade level, plus real
 * glossary terms when the lesson taught them.
 */
function secondaryPracticeSet(skill: Skill, count: number): PracticeQuestion[] {
  const grade = gradeNumber(skill.grade_band);
  const objective = (skill.teaching_objective ?? skill.name).trim().replace(/\.$/, '');
  const mastery = (skill.mastery_requirement ?? `Demonstrate ${skill.name} with evidence`).trim().replace(/\.$/, '');
  const parts = objective.split(/;\s*|,\s+and\s+|\s+and then\s+/i).map((x) => x.trim()).filter((x) => x.length > 3);
  const methodBySubject: Record<string, string[]> = {
    'Reading / Language Arts': [
      'State a defensible claim, support it with the strongest textual evidence, and explain the reasoning link',
      'Summarize the plot and stop',
      'Quote a passage without explaining how it proves anything',
      'Give an opinion with no textual support',
    ],
    Science: [
      'Explain the mechanism with a model, support it with observations or data, and note limitations',
      'Name the parts and stop',
      'State a conclusion with no data behind it',
      'Change every variable at once so nothing can be concluded',
    ],
    'Social Studies': [
      'Place the topic in context, trace causation with evidence, and weigh perspectives and trade-offs',
      'List dates with no explanation of cause or effect',
      'Present one perspective as the only possible view',
      'Assert a conclusion without citing any evidence',
    ],
    Math: [
      'Define quantities and conditions, choose and justify a model, compute accurately, and interpret the result',
      'Guess an answer and work backward to justify it',
      'Compute without checking whether the result fits the conditions',
      'Copy a procedure that does not fit the problem structure',
    ],
  };
  const method = methodBySubject[skill.subject] ?? methodBySubject['Social Studies'];
  const glossary = getTaughtFacts(skill).filter(
    (f) => f.term && f.term !== skill.name && f.term !== skill.domain && f.term !== 'mastery evidence'
      && f.term.split(/\s+/).length <= 4 && f.definition.split(/\s+/).length <= 25,
  );
  const qs: PracticeQuestion[] = [
    choiceQ(
      `Which statement best describes the full objective of "${skill.name}"?`,
      objective,
      [
        'Recall definitions from earlier grades without applying them',
        `Complete a worksheet about ${skill.domain ?? skill.subject} with unsupported answers`,
        'Memorize the skill name and domain',
      ],
      'The objective is stated in full at the top of the lesson.',
      `The Grade ${grade} objective is: ${objective}.`,
    ),
    choiceQ(
      'Which work would meet the mastery standard for this skill?',
      mastery,
      [
        'A finished page of answers with no evidence or explanation',
        'A summary that never addresses the objective',
        'Correct recall of definitions only, with no application',
      ],
      'Mastery is judged from evidence against the stated standard — your parent decides.',
      `Mastery evidence: ${mastery}.`,
    ),
    choiceQ(
      `Which approach is Grade ${grade}-level work in ${skill.subject}?`,
      method[0], method.slice(1),
      'Grade-level work means analysis, evidence, and justification — not recall alone.',
      method[0] + '.',
    ),
    choiceQ(
      'A response answers only the first part of a multi-component objective and ignores the rest. What is the problem?',
      'It is incomplete — every component of the objective must be addressed',
      ['It is too long', 'Objectives only ever have one part', 'Partial answers always earn full mastery'],
      'Check each component of the objective off before submitting.',
      'Multi-component objectives require evidence for every component.',
    ),
    choiceQ(
      'Which is the strongest way to check your work before submitting?',
      'Verify the result against the task conditions and confirm every claim is supported by evidence',
      ['Submit the first answer you get', 'Make the answer longer without adding evidence', 'Remove any mention of limitations or alternatives'],
      'Checking quality is part of the method, not an extra.',
      'Evidence + reasoning + interpretation, checked against the conditions.',
    ),
  ];
  if (parts.length > 1) {
    qs.push(choiceQ(
      `The objective has ${parts.length} components. Which of these is one of them?`,
      parts[parts.length - 1],
      [
        'Recall elementary definitions from earlier grades',
        'Finish quickly without evidence',
        'Avoid the hardest part of the task',
      ],
      'Components are listed in the lesson under the objective.',
      `One component is: ${parts[parts.length - 1]}.`,
    ));
  }
  // Real glossary terms taught in the lesson, asked at level.
  for (const fact of glossary.slice(0, 6)) {
    qs.push(choiceQ(
      `In this lesson, what does "${fact.term}" mean?`,
      fact.definition,
      glossary.filter((f) => f.term !== fact.term).map((f) => f.definition).slice(0, 3),
      `Lesson example: ${fact.example}.`,
      `"${fact.term}": ${fact.definition}. Example: ${fact.example}.`,
    ));
  }
  qs.push(choiceQ(
    'Why is recall alone not mastery at this level?',
    'Mastery requires applying the skill to evidence, a model, or a new situation and justifying the result',
    [
      'Recall is never useful at any grade',
      'Definitions are not part of any lesson',
      'Mastery is decided by worksheet length',
    ],
    'The lesson states the mastery standard explicitly.',
    'Application with evidence and justification is the standard; your parent judges it.',
  ));
  qs.push(
    choiceQ(
      'Which statement is evidence, and which is only an opinion?',
      'Evidence can be checked against the text, data, or source; an opinion cannot stand alone',
      [
        'Opinions are stronger because they are personal',
        'Evidence and opinion mean the same thing',
        'Evidence is whatever the writer believes most strongly',
      ],
      'Ask: can someone else verify this?',
      'Verifiable support is evidence; unsupported belief is opinion.',
    ),
    choiceQ(
      `What should you do if your first approach to "${skill.name}" does not work?`,
      'Re-read the objective, identify which component is failing, and choose a different method or representation',
      [
        'Submit the incomplete work without checking',
        'Switch to an easier elementary task instead',
        'Copy an answer and hope it fits',
      ],
      'Method choice is part of the skill.',
      'Diagnosing the failing component and adjusting method is Grade-level persistence.',
    ),
    choiceQ(
      'Which response shows interpretation, not just a bare answer?',
      'A result plus what it means in context and why it is reasonable',
      [
        'A number or claim with no explanation',
        'A longer response that repeats the question',
        'An answer copied from an example with different conditions',
      ],
      'Interpretation connects the result back to the task.',
      'Result + meaning + justification is complete work.',
    ),
    choiceQ(
      'When is it appropriate to mention a limitation or alternative?',
      'When the objective involves complexity, uncertainty, or competing explanations — addressing it strengthens the work',
      [
        'Never; limitations weaken every response',
        'Only when you do not know the answer',
        'Only in elementary review work',
      ],
      'Complexity is part of the standard at this level.',
      'Acknowledging limits or alternatives, with evidence, is expert practice.',
    ),
  );
  // One question per objective component, so longer sets (Grades 9–12 = 20)
  // stay on this skill instead of falling back to generic filler.
  parts.slice(0, 4).forEach((part, i) => {
    qs.push(choiceQ(
      `Component ${i + 1} of the objective is: "${part}". What must your work show for this component?`,
      'Direct evidence that this component was done, not just mentioned',
      [
        'Nothing — naming the component is enough',
        'Only work on a different, easier component',
        'A copied definition with no application',
      ],
      'Every component needs its own evidence.',
      `Evidence for "${part}" must be visible in the work itself.`,
    ));
  });
  qs.push(
    choiceQ(
      `How would you transfer "${skill.name}" to a new situation you have not seen before?`,
      'Identify which parts of the method still apply, adapt to the new conditions, and justify the changes',
      [
        'Assume the new situation is identical and change nothing',
        'Give up because it was not in the lesson examples',
        'Use an elementary procedure that ignores the new conditions',
      ],
      'Transfer means adapting the method, not repeating an example.',
      'Apply the underlying method to the new conditions and justify adaptations.',
    ),
    choiceQ(
      'Which use of key vocabulary shows real understanding?',
      'Using each term precisely, in context, where it does explanatory work',
      [
        'Dropping terms in without connecting them to the argument',
        'Avoiding all key terms so nothing can be marked wrong',
        'Defining every term but never applying any of them',
      ],
      'Precision in context is the standard.',
      'Terms must be used accurately and purposefully.',
    ),
    choiceQ(
      'A classmate reaches the opposite conclusion from the same material. What is the strongest response?',
      'Compare the evidence and reasoning on both sides and show why one interpretation fits better',
      [
        'Ignore the other conclusion completely',
        'Assume the louder answer is correct',
        'Change your answer without checking the evidence',
      ],
      'Competing explanations are weighed, not ignored.',
      'Weigh evidence and reasoning quality on both sides.',
    ),
    choiceQ(
      'What makes a source or data set trustworthy enough to build on?',
      'It is relevant, verifiable, and its methods or origin can be checked',
      [
        'It agrees with what you already believed',
        'It was the first result you found',
        'It is long, so it must be thorough',
      ],
      'Check origin, method, and relevance.',
      'Trustworthy evidence can be verified and fits the question.',
    ),
    choiceQ(
      'Your first draft meets only part of the mastery standard. What is the best next step?',
      'Revise the weak component specifically, using the standard as the checklist',
      [
        'Submit it anyway and hope',
        'Start over on an easier topic',
        'Make it longer without fixing the weak part',
      ],
      'Revision targets the gap the standard reveals.',
      'Targeted revision against the standard closes the gap.',
    ),
    choiceQ(
      `Which representation would best show your thinking for "${skill.name}"?`,
      'The one that makes the relationships in the objective visible — model, table, diagram, or structured argument',
      [
        'Whichever is fastest to copy',
        'None; thinking never needs to be shown',
        'A representation that hides the hard parts',
      ],
      'Choose the representation that reveals the structure.',
      'A good representation makes relationships and reasoning visible.',
    ),
    choiceQ(
      'Why state your assumptions before solving or arguing?',
      'So the conditions your conclusion depends on are explicit and can be checked',
      [
        'Assumptions are only for elementary work',
        'Stating them lets you skip the evidence',
        'They make any conclusion automatically correct',
      ],
      'Explicit conditions make work checkable.',
      'Assumptions define when the conclusion holds.',
    ),
    choiceQ(
      'What is the best order of work for a multi-step task at this level?',
      'Plan against the objective, execute each component, then verify the whole against the standard',
      [
        'Answer first, read the objective later',
        'Do the easiest part and stop',
        'Verify before attempting anything',
      ],
      'Plan, execute, verify.',
      'Planning and verification bookend the work.',
    ),
    choiceQ(
      'Two methods both reach an answer. How do you choose between them?',
      'Pick the one whose conditions fit the problem and whose reasoning you can justify',
      [
        'Always pick the shorter one',
        'Always pick the one from the earliest grade',
        'It never matters which method you use',
      ],
      'Fit and justification decide.',
      'Method choice must match conditions and be defensible.',
    ),
    choiceQ(
      'You find an error in your work while checking. What does that show?',
      'The checking step is working — fix the error and re-verify the result',
      [
        'The whole skill must be restarted from Kindergarten',
        'Errors should be hidden from the parent',
        'Checking is a waste of time',
      ],
      'Finding errors is the point of checking.',
      'Correct and re-verify; that is expert practice.',
    ),
    choiceQ(
      'How should your final answer be shaped for its audience?',
      'Clear claim or result first, then evidence and reasoning, in precise language',
      [
        'Evidence with no claim, so the reader guesses',
        'Only the answer, with no support',
        'As many unrelated facts as possible',
      ],
      'Claim, evidence, reasoning — in that order.',
      'Structured, precise communication is part of mastery.',
    ),
    choiceQ(
      'Before submitting, how do you self-assess against the mastery standard?',
      'Check each requirement of the standard against your work and fix anything missing',
      [
        'Compare your page length with a classmate',
        'Assume finishing means mastering',
        'Wait for the grade to tell you',
      ],
      'The standard is the checklist; your parent makes the final call.',
      'Self-assessment uses the standard; mastery approval stays with your parent.',
    ),
  );
  return shuffle(qs).slice(0, count);
}

function taughtFactsSet(skill: Skill, count: number): PracticeQuestion[] {
  const facts = getTaughtFacts(skill).filter((f) => f.term && f.definition);
  const grade = gradeNumber(skill.grade_band);
  // Every fact × template combination, so a 4-fact lesson still yields a
  // full unique set instead of exhausting prompts and falling back to
  // generic "which subject is this?" filler (Dec 18 audit).
  const combos: Array<[LessonFact, number]> = [];
  facts.forEach((fact) => {
    for (let template = 0; template < 9; template++) combos.push([fact, template]);
  });
  // Complete-set lessons (more facts than questions): stride-sample across
  // the WHOLE set first so first, middle, and last items all get practiced.
  const ordered: Array<[LessonFact, number]> = [];
  if (facts.length > count) {
    for (let i = 0; i < count; i++) {
      const fact = facts[Math.min(facts.length - 1, Math.floor(((i + 0.5) * facts.length) / count))];
      ordered.push([fact, i % 9]);
    }
  }
  ordered.push(...shuffle(combos));
  const questions: PracticeQuestion[] = [];
  const seen = new Set<string>();
  for (const [fact, template] of ordered) {
    if (questions.length >= count) break;
    const candidate = factQuestion(facts, fact, template, grade);
    if (seen.has(candidate.prompt)) continue;
    seen.add(candidate.prompt);
    questions.push(candidate);
  }
  return questions;
}

/* ===========================================================================
   SPELLING — weekly word list: hear the word, type the spelling, plus
   pattern questions from the taught facts.
=========================================================================== */

function misspell(word: string): string {
  const w = word.replace(/[^a-zA-Z]/g, '');
  if (w.length < 3) return `${w}x`;
  const i = 1 + Math.floor(Math.random() * (w.length - 2));
  if (w[i] === w[i + 1]) return w.slice(0, i) + w.slice(i + 1);
  return w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
}

function spellingSet(skill: Skill, count: number): PracticeQuestion[] {
  const course = courseSkillByCode(skill.skill_code);
  const words = course?.words ?? [];
  const questions: PracticeQuestion[] = [];
  if (words.length === 0) return taughtFactsSet(skill, count);
  const facts = getTaughtFacts(skill);
  // Hear-the-word typed spelling for every list word.
  for (const word of words) {
    questions.push({
      ...textQ(
        'Tap "Hear the question" to hear your spelling word, then type it.',
        word,
        `Pattern hint: ${facts[0]?.term ?? 'this week’s pattern'} — ${facts[0]?.definition ?? ''}. First letter: ${word.charAt(0)}.`,
        `The word is spelled ${word.split('').join('-')} — ${word}.`,
      ),
      speakText: `Your spelling word is: ${word}. ${word}. Type the spelling of ${word}.`,
      placeholder: 'Type the spelling',
    });
  }
  // Choose the correct spelling (distractors are misspellings).
  for (const word of words) {
    questions.push({
      ...choiceQ(
        `Which is the correct spelling of the word you hear? Tap "Hear the question" first.`,
        word,
        [misspell(word), misspell(word), `${word}e`],
        `Think about the pattern: ${facts[0]?.term ?? ''}.`,
        `Correct spelling: ${word}.`,
      ),
      speakText: `Which is the correct spelling of: ${word}?`,
    });
  }
  // Top up with taught-fact pattern questions.
  const factQs = taughtFactsSet(skill, count);
  for (const fq of factQs) {
    if (questions.length >= count) break;
    if (!questions.some((q) => q.prompt === fq.prompt)) questions.push(fq);
  }
  return shuffle(questions).slice(0, count);
}

/* Typing drills: type the shown words/sentence exactly (timed-feel). */
function typingSet(skill: Skill, count: number): PracticeQuestion[] {
  const course = courseSkillByCode(skill.skill_code);
  if (!course) return taughtFactsSet(skill, count);
  const grade = course.grade;
  const drills =
    course.code === 'TYP-4-02'
      ? // All 50 common words, typed in their five taught groups of ten.
        getTaughtFacts(skill).map((f) => f.definition)
      : grade <= 3
        ? [
            'asdf jkl; asdf jkl; fj fj dk dk',
            'sad lad fall ask glad flag',
            'the cat sat on a mat',
            'we can type with care',
            'dad had a flag and a bag',
            'a sad lad asks dad',
            'fall leaves fall fast',
            'glad hands tap and rest',
          ]
        : grade <= 5
          ? [
              'the quick brown fox jumps over the lazy dog',
              'home row fingers rest and reach and return',
              'we can type fast and well with practice',
              'accuracy first then speed will follow you',
              'pack my box with five dozen liquor jugs',
              'bright vixens jump dozy fowl quack',
              'steady fingers make fewer mistakes',
              'look at the screen not at the keys',
            ]
          : [
              'the five boxing wizards jump quickly',
              'accuracy and steady rhythm build real typing fluency',
              'home row position keeps every reach short and controlled',
              'practice with purpose and your speed will follow',
              'how vexingly quick daft zebras jump',
              'sphinx of black quartz judge my vow',
              'consistent posture prevents strain during long sessions',
              'deliberate practice turns accuracy into automatic skill',
            ];
  const questions: PracticeQuestion[] = drills.slice(0, course.code === 'TYP-4-02' ? 5 : Math.min(8, count)).map((d) => ({
    ...textQ(
      `Typing drill — type this exactly, fingers on home row: "${d}"`,
      d,
      'Eyes on the screen, accuracy first. Accuracy beats speed.',
      `Drill complete: "${d}"`,
    ),
    placeholder: 'Type the drill exactly',
  }));
  const factQs = taughtFactsSet(skill, count);
  for (const fq of factQs) {
    if (questions.length >= count) break;
    questions.push(fq);
  }
  return shuffle(questions).slice(0, count);
}

/* ===========================================================================
   Public entry point
=========================================================================== */

/**
 * Generate a workbook practice set for a skill. Default count scales by
 * grade (K–2: 8, 3–5: 10, 6–8: 15, 9–12: 20).
 * Questions are unique by prompt; the fallback tops the set up if a bank
 * runs dry, so every catalog skill produces a full set.
 */
const MAP_VISUAL: LessonVisualSpec = {
  kind: 'map',
  caption: 'Use the map picture: check the map key and the compass rose (N up, E right, S down, W left).',
};

/** Picture questions read straight off the taught Valor Valley map. */
function mapPictureQuestions(): PracticeQuestion[] {
  const mk = (prompt: string, answer: string, distractors: string[], hint: string, explanation: string) =>
    ({ ...choiceQ(prompt, answer, distractors, hint, explanation), visual: MAP_VISUAL });
  return [
    mk('👀 Look at the map. What direction is the capital, Valor City, from the Blue River?',
      'northeast', ['southwest', 'northwest', 'southeast'],
      'Gold star = capital. It is up (north) and right (east) of the river.',
      'Valor City is up and to the right of the Blue River — northeast.'),
    mk('👀 Look at the map. Which town is west of the Blue River?',
      'Pine Town', ['Sunny Village', 'Bridge Town', 'Valor City'],
      'West is to the left on the compass rose.',
      'Pine Town sits on the left (west) side of the river.'),
    mk('👀 Look at the map. The Blue River flows into which body of water?',
      'Lake Hope', ['the ocean', 'Pine Forest', 'Valor City'],
      'Follow the blue line down to where it ends.',
      'The Blue River winds down and ends at Lake Hope in the southwest.'),
    mk('👀 Look at the map. Sunny Village is in which corner of the map?',
      'southeast', ['northwest', 'northeast', 'southwest'],
      'Bottom is south, right is east.',
      'Sunny Village is bottom-right — the southeast.'),
    mk('👀 Look at the map key. What does the gold star stand for?',
      'capital city', ['a town', 'a river', 'a mountain'],
      'Key first, every time.',
      'The map key says a gold star means capital city — Valor City.'),
  ];
}

/* PE = actual exercise/workout at every grade (Shanna, Dec 16).
   Practice is a did-it log + simple form/safety questions from the taught
   move cards — never vocabulary-first. */
function peWorkoutSet(skill: Skill, count: number): PracticeQuestion[] {
  const course = courseSkillByCode(skill.skill_code);
  const facts = getTaughtFacts(skill).filter((f) => f.term && f.definition);
  const qs: PracticeQuestion[] = [];
  // Did-it log: one check-off per taught move, each with its own animated
  // demo (mini example above the question — watch it, do it, check it off).
  facts.forEach((f, i) => {
    const visual: LessonVisualSpec = {
      kind: 'movement',
      caption: '▶ Watch the example, do the move, then check it off.',
      steps: [movementStep(['🏃', '🤸', '🦵', '🧘'][i % 4], f.term, f.example)],
    };
    qs.push({
      ...choiceQ(
        `✅ Workout log — watch the example, then do it now: ${f.term}. ${f.definition}. (${f.example}) Did you do it?`,
        '✅ I did it!',
        ['Not yet'],
        `Watch the example, then try it: ${f.example}. Slow and steady, land soft, breathe.`,
        `Logged! ${f.term}: ${f.definition}.`,
      ),
      visual,
    });
  });
  qs.push(choiceQ(
    'What do you do first, before exercising hard?',
    'Warm up with easy moves',
    ['Start with the hardest move', 'Hold your breath', 'Skip water'],
    'Easy moves first, so your body is ready.',
    'Warm up first, cool down last, drink water, stop if it hurts.',
  ));
  // Simple form questions, only from taught move cards.
  for (const f of facts) {
    qs.push(choiceQ(
      `Which is the right way to do ${f.term}?`,
      f.definition,
      facts.filter((x) => x.term !== f.term).map((x) => x.definition).slice(0, 3),
      `Picture the move card: ${f.example}.`,
      `Right: ${f.term} — ${f.definition}.`,
    ));
  }
  for (const f of facts) {
    if (!f.nonExample) continue;
    qs.push(choiceQ(
      `When you do ${f.term}, which one should you NOT do?`,
      f.nonExample,
      [f.example, ...facts.filter((x) => x.term !== f.term).map((x) => x.example).slice(0, 2)],
      'Pick the unsafe or sloppy one.',
      `Do not do that: ${f.nonExample}. Instead: ${f.definition}.`,
    ));
  }
  qs.push(
    choiceQ(
      'What do you do last, after exercising hard?',
      'Cool down with easy moves and breathing',
      ['Stop suddenly and sit all day', 'Hold your breath', 'Skip water'],
      'Easy moves last, so your body settles.',
      'Warm up first, cool down last, drink water, stop if it hurts.',
    ),
    choiceQ(
      'What should you do if a move hurts?',
      'Stop, rest, and tell your parent',
      ['Push through sharp pain', 'Do it faster', 'Hide it and keep going'],
      'Pain is a stop signal.',
      'Stop if it hurts and tell your parent.',
    ),
    choiceQ(
      'When do you drink water during a workout?',
      'Before, during breaks, and after',
      ['Never', 'Only the next day', 'Only if you feel dizzy'],
      'Water keeps your body working well.',
      'Drink water before, during breaks, and after.',
    ),
  );
  if (facts.length > 1) {
    qs.push(
      choiceQ(
        `Which move came first in today's workout?`,
        facts[0].term,
        facts.slice(1).map((f) => f.term),
        'Think back to the first move card.',
        `First move: ${facts[0].term}.`,
      ),
      choiceQ(
        `Which move came last in today's workout?`,
        facts[facts.length - 1].term,
        facts.slice(0, -1).map((f) => f.term),
        'Think back to the last move card.',
        `Last move: ${facts[facts.length - 1].term}.`,
      ),
    );
  }
  // Older grades get a second round of the workout log (more questions =
  // more actual exercise), each check-off distinct from round one.
  facts.forEach((f, i) => {
    const visual: LessonVisualSpec = {
      kind: 'movement',
      caption: '▶ Round 2 — watch the example, do the move again, then check it off.',
      steps: [movementStep(['🏃', '🤸', '🦵', '🧘'][i % 4], f.term, f.example)],
    };
    qs.push({
      ...choiceQ(
        `✅ Workout log round 2 — do it again: ${f.term}. ${f.definition}. (${f.example}) Did you do round 2?`,
        '✅ I did it!',
        ['Not yet'],
        `Round 2: ${f.example}. Slow and steady, land soft, breathe.`,
        `Round 2 logged! ${f.term}: ${f.definition}.`,
      ),
      visual,
    });
  });
  void course;
  // Did-it log first, then form/safety; slice to the grade-scaled count
  // (K–2: 8, 3–5: 10, 6–8: 15, 9–12: 20).
  return qs.slice(0, count);
}

export function generatePracticeSet(skill: Skill, count = practiceCountForSkill(skill)): PracticeQuestion[] {
  const grade = gradeNumber(skill.grade_band);
  const questions: PracticeQuestion[] = [];
  const seen = new Set<string>();
  let fallbackVariant = 0;
  let guard = 0;

  // Spelling and typing have their own drill-style sets.
  if (skill.subject === 'Physical Education') {
    questions.push(...peWorkoutSet(skill, count));
  } else if (skill.subject === 'Spelling') {
    questions.push(...spellingSet(skill, count));
  } else if (skill.subject === 'Typing & Keyboarding') {
    questions.push(...typingSet(skill, count));
  } else if (skill.subject !== 'Math') {
    // Content subjects: questions come only from the lesson's taught facts.
    const text = `${skill.name} ${skill.domain ?? ''}`.toLowerCase();
    if (grade >= 6 && !courseSkillByCode(skill.skill_code)) {
      questions.push(...secondaryPracticeSet(skill, count));
    } else if (grade >= 2 && grade <= 4 && skill.subject === 'Social Studies' && /(map|compass|direction|symbol|geography)/.test(text) && !text.includes('landform')) {
      // Picture-first: half the set is read off the taught map itself.
      questions.push(...mapPictureQuestions().slice(0, Math.ceil(count / 2)));
      questions.push(...taughtFactsSet(skill, count));
    } else {
      questions.push(...taughtFactsSet(skill, count));
    }
  }

  // Dedupe the seeded set (prompt + spoken text, so spelling hear-the-word
  // questions for different words all survive) and seed the top-up guard.
  const keyOf = (qst: PracticeQuestion) => `${qst.prompt}|${qst.speakText ?? ''}|${qst.passage ?? ''}`;
  const deduped = questions.filter((qst) => {
    const k = keyOf(qst);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  questions.length = 0;
  questions.push(...deduped);

  while (questions.length < count && guard < count * 60) {
    guard += 1;
    let candidate: PracticeQuestion;
    switch (skill.subject) {
      case 'Math':
        candidate = mathQuestion(skill, grade);
        break;
      default:
        // Top-up only if taught-facts generation ever runs dry.
        candidate = fallbackQuestion(skill, fallbackVariant++);
    }
    if (seen.has(keyOf(candidate))) continue;
    seen.add(keyOf(candidate));
    questions.push(candidate);
  }

  if (questions.length > count) questions.length = count;
  while (questions.length < count) {
    const candidate = fallbackQuestion(skill, fallbackVariant++);
    if (!seen.has(keyOf(candidate))) {
      seen.add(keyOf(candidate));
      questions.push(candidate);
    } else {
      // Last resort: vary the prompt so the set is always full.
      questions.push({ ...candidate, id: `pq-fill-${questions.length}`, prompt: `${candidate.prompt} (Review)` });
    }
  }

  return questions;
}
