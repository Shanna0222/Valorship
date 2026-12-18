import type { Skill } from './types';
import { gradeNumber } from './teacher';
import { getTaughtFacts, hasWords, type LessonFact, type LessonVisualSpec } from './lessons';
import { courseSkillByCode } from './courseCatalog';
import { movementStep } from './movement';

/* ---------------------------------------------------------------------------
   Workbook practice generator.
   Builds a 10-question practice set for any catalog skill, with answer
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
function q(partial: Omit<PracticeQuestion, 'id'>): PracticeQuestion {
  questionSeq += 1;
  return { id: `pq-${questionSeq}`, ...partial };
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

function mathCounting(grade: number): PracticeQuestion {
  const max = grade <= 0 ? 10 : grade === 1 ? 50 : 120;
  const start = randInt(2, max);
  const step = pick([1, 1, 2, 5, 10]);
  const seq = [start, start + step, start + step * 2];
  const answer = start + step * 3;
  if (Math.random() < 0.4) {
    const n = randInt(3, grade <= 0 ? 10 : 20);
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
    const a = randInt(2, max);
    const b = randInt(2, Math.max(3, Math.min(max, max - a + randInt(0, 50))));
    const sum = a + b;
    if (Math.random() < 0.3) {
      const name = pick(NAMES);
      const obj = pick(OBJECTS);
      return numberQ(
        `${name} has ${formatNumber(a)} ${obj}. ${name} gets ${formatNumber(b)} more. How many ${obj} does ${name} have now?`,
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
  const a = randInt(5, max);
  const b = randInt(2, a - 1);
  const diff = a - b;
  if (Math.random() < 0.3) {
    const name = pick(NAMES);
    const obj = pick(OBJECTS);
    return numberQ(
      `${name} had ${formatNumber(a)} ${obj} and gave away ${formatNumber(b)}. How many are left?`,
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
  const big = grade >= 5;
  const a = big ? randInt(12, 99) : randInt(2, grade >= 4 ? 12 : 10);
  const b = big ? randInt(3, 9) : randInt(2, 10);
  const product = a * b;
  const style = Math.random();
  if (style < 0.3) {
    const name = pick(NAMES);
    const obj = pick(OBJECTS);
    return numberQ(
      `${name} has ${a} bags with ${b} ${obj} in each bag. How many ${obj} in all?`,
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
  const divisor = randInt(2, grade >= 5 ? 12 : 10);
  const quotient = randInt(2, grade >= 5 ? 25 : 12);
  const dividend = divisor * quotient;
  if (Math.random() < 0.35) {
    const name = pick(NAMES);
    const obj = pick(OBJECTS);
    return numberQ(
      `${name} shares ${dividend} ${obj} equally among ${divisor} friends. How many ${obj} does each friend get?`,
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

function mathFraction(grade: number): PracticeQuestion {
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
  const digits = grade <= 2 ? 3 : grade <= 4 ? 4 : 6;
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
  if (style < 0.7) {
    const to = pick([10, 100]);
    const rounded = Math.round(n / to) * to;
    return numberQ(
      `Round ${formatNumber(n)} to the nearest ${to}.`,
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

function mathTime(): PracticeQuestion {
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
  if (style < 0.6) {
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
  const facts: Array<[string, string, string[], string, string]> = [
    ['Which shape has 4 equal sides and 4 right angles?', 'square', ['rectangle', 'rhombus', 'trapezoid'], 'All sides equal AND square corners.', 'A square has 4 equal sides and 4 right angles.'],
    ['Which shape has exactly one pair of parallel sides?', 'trapezoid', ['square', 'rectangle', 'rhombus'], 'Think of a table-top shape.', 'A trapezoid has exactly one pair of parallel sides.'],
    ['A shape with no straight sides and no corners is a…', 'circle', ['oval is not round', 'triangle', 'hexagon'], 'It rolls smoothly.', 'A circle has no straight sides or corners.'],
  ];
  const [prompt, answer, distractors, hint, explanation] = pick(facts);
  return choiceQ(prompt, answer, distractors, hint, explanation);
}

function mathAlgebra(grade: number): PracticeQuestion {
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

function mathRatioPercent(): PracticeQuestion {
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

function mathWordProblem(grade: number): PracticeQuestion {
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

  const sampling = () => choiceQ(
    'A survey about school lunch quality is given only to students in the cooking club. What is the main statistical problem?',
    'Selection bias — the sample does not represent all students',
    ['The sample is a census', 'Random sampling was used', 'The question is an experiment'],
    'Who had a chance to be selected, and who did not?',
    'Cooking-club members are not representative of the whole school, so results cannot generalize — selection bias.',
  );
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
  const normal = () => choiceQ(
    'Scores are approximately normal with mean 70 and standard deviation 10. About what percent of scores fall between 60 and 80?',
    'About 68%',
    ['About 50%', 'About 95%', 'About 99.7%'],
    '60 and 80 are one standard deviation below and above the mean.',
    'The empirical rule: about 68% lies within 1 standard deviation of the mean.',
  );
  const inference = () => {
    const est = pick([42, 55, 63]); const margin = pick([3, 4, 5]);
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
  const trig = () => choiceQ(
    'In a right triangle, the side opposite a 30° angle is 5 units and the hypotenuse is 10 units. What is sin(30°)?',
    '0.5',
    ['2', '√3 ÷ 2', '5'],
    'Sine = opposite ÷ hypotenuse.',
    'sin(30°) = 5 ÷ 10 = 0.5.',
  );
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
  const modeling = () => choiceQ(
    'A model predicts a town population will keep doubling every 10 years forever. What is the strongest critique?',
    'Unbounded exponential growth ignores carrying capacity and changing conditions',
    ['The model uses numbers', 'Doubling is always linear', 'Population cannot be modeled'],
    'What real-world limit does the model leave out?',
    'Real populations face resource limits; an unchecked exponential model eventually becomes unrealistic.',
  );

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
  if (has('trigonometry', 'triangle', 'circle', 'geometry', 'proof', 'congruence', 'similarity')) gens.push(trig, vectors, quadratic);
  if (has('sequence', 'series')) gens.push(sequences, exponents, functions);
  if (gens.length === 0) gens.push(functions, quadratic, conditional, systems, exponents, rate);
  return pick(gens)();
}

/** Grades 6–8 geometry/statistics at level (no angle-kind/rectangle drills). */
function mathMiddle(skill: Skill): PracticeQuestion {
  const text = `${skill.name} ${skill.teaching_objective ?? ''}`.toLowerCase();
  const gens: Array<() => PracticeQuestion> = [];
  if (hasWords(text, 'pythagorean', 'triangle', 'angle', 'geometry', 'congruence', 'similarity', 'transformation')) {
    gens.push(() => {
      const a = pick([6, 9, 5, 8]); const b = pick([8, 12, 12, 15]);
      const c = Math.round(Math.hypot(a, b));
      return numberQ(`A right triangle has legs ${a} and ${b}. What is the hypotenuse?`, c,
        'Use a² + b² = c².', `${a}² + ${b}² = ${a * a + b * b}, so c = ${c}.`);
    });
    gens.push(() => {
      const ang = pick([35, 48, 67, 112, 135]);
      return numberQ(`Two angles are supplementary. One measures ${ang}°. What is the other?`, 180 - ang,
        'Supplementary angles sum to 180°.', `180 − ${ang} = ${180 - ang}°.`, { unit: 'degrees' });
    });
  }
  if (hasWords(text, 'area', 'volume', 'surface', 'circle', 'prism', 'cylinder', 'cone', 'sphere')) {
    gens.push(() => {
      const r = pick([3, 5, 7, 10]);
      return numberQ(`A circle has radius ${r}. Using π ≈ 3.14, what is its area?`, Math.round(3.14 * r * r * 100) / 100,
        'Area = π × r².', `3.14 × ${r}² = ${Math.round(3.14 * r * r * 100) / 100} square units.`, { unit: 'square units', tolerance: 0.5 });
    });
    gens.push(() => {
      const l = randInt(4, 12); const w = randInt(3, 9); const h = randInt(2, 8);
      return numberQ(`A rectangular prism is ${l} × ${w} × ${h}. What is its volume?`, l * w * h,
        'Volume = length × width × height.', `${l} × ${w} × ${h} = ${l * w * h} cubic units.`, { unit: 'cubic units' });
    });
  }
  if (hasWords(text, 'probability', 'sampling', 'statistical', 'data', 'variability', 'inference', 'population')) {
    gens.push(() => choiceQ(
      'A survey about favorite sports is given only to the football team. Why can the results not describe the whole school?',
      'The sample is biased — it does not represent all students',
      ['The sample is random', 'It is a census', 'Football players cannot answer surveys'],
      'Who was left out of the sample?',
      'Only football players were surveyed, so the sample is biased and cannot generalize to the school.',
    ));
    gens.push(() => {
      const nums = [randInt(10, 30), randInt(10, 30), randInt(10, 30), randInt(10, 30)];
      const sum = nums.reduce((s, n) => s + n, 0);
      const adj = [...nums]; adj[3] += (4 - (sum % 4)) % 4;
      const mean = adj.reduce((s, n) => s + n, 0) / 4;
      return numberQ(`A data set is ${adj.join(', ')}. What is its mean, and would an outlier of 200 raise or lower it? Type the mean.`, mean,
        'Mean = sum ÷ count. An outlier far above the data pulls the mean up.',
        `Mean = ${mean}. Adding 200 would raise the mean because it is far above the other values.`);
    });
  }
  if (gens.length === 0) gens.push(() => mathAlgebra(8));
  return pick(gens)();
}

function mathQuestion(skill: Skill, grade: number): PracticeQuestion {
  const text = `${skill.name} ${skill.teaching_objective ?? ''}`.toLowerCase();
  const has = (...words: string[]) => hasWords(text, ...words);

  // Secondary students never get elementary generators (Dec 18 fix).
  if (grade >= 9) return mathAdvanced(skill);
  if (grade >= 6 && has('geometry', 'area', 'volume', 'angle', 'circle', 'triangle', 'surface', 'pythagorean', 'congruence', 'similarity', 'transformation', 'probability', 'sampling', 'statistical', 'variability', 'inference', 'data', 'scatter', 'coordinate', 'bivariate')) return mathMiddle(skill);
  if (has('word problem')) return mathWordProblem(grade);
  if (has('division', 'divide', 'equal sharing', 'quotient')) return mathDivide(grade);
  if (has('multiplication', 'multiply', 'equal groups', 'array', 'product')) return mathMultiply(grade);
  if (has('fraction')) return mathFraction(grade);
  if (has('decimal')) return mathDecimal(grade);
  if (has('percent', 'ratio', 'proportion')) return mathRatioPercent();
  if (has('place value', 'round', 'expanded form', 'compare numbers', 'base ten')) return mathPlaceValue(grade);
  if (has('time', 'clock', 'elapsed')) return mathTime();
  if (has('money', 'coin', 'cents', 'dollar')) return mathMoney(grade);
  if (has('area', 'perimeter', 'geometry', 'shape', 'angle', 'quadrilateral', 'triangle', 'circle', 'polygon', 'volume', 'coordinate')) return mathGeometry(grade);
  if (has('equation', 'expression', 'algebra', 'variable', 'function', 'linear', 'exponent', 'polynomial')) return mathAlgebra(grade);
  if (has('mean', 'median', 'probability', 'statistics', 'data', 'graph')) return mathStats();
  if (has('pattern')) return mathPattern(grade);
  if (has('count')) return mathCounting(grade);
  if (has('addition', 'subtraction', 'add and subtract', 'operations')) {
    const within = text.match(/within ([\d,]+)/);
    return mathAddSub(grade, within ? Number(within[1].replace(/,/g, '')) : undefined);
  }
  // Grade-appropriate mix for anything else.
  if (grade <= 1) return pick([mathCounting, (g: number) => mathAddSub(g)])(grade);
  if (grade <= 3) return pick([mathAddSub, mathMultiply, mathDivide, mathPlaceValue])(grade);
  if (grade <= 5) return pick([mathMultiply, mathDivide, mathFraction, mathDecimal, mathGeometry])(grade);
  if (grade === 6) return pick([() => mathFraction(grade), () => mathDecimal(grade), () => mathRatioPercent(), () => mathMiddle(skill), () => mathAlgebra(grade)])();
  return pick([() => mathAlgebra(grade), () => mathRatioPercent(), () => mathMiddle(skill)])();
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

function factQuestion(facts: LessonFact[], fact: LessonFact, template: number): PracticeQuestion {
  const kind = template % 6;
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
  return choiceQ(
    `Which statement about ${fact.term} is true?`,
    `${fact.term}: ${fact.definition}`,
    factDistractors(facts, fact, 'definition').map((d) => `${fact.term}: ${d}`),
    `Think back to the key facts in your lesson.`,
    `True statement: ${fact.term} — ${fact.definition}. Example: ${fact.example}.`,
  );
}

/** 10 aligned questions cycling facts × templates, unique by prompt. */
function taughtFactsSet(skill: Skill, count: number): PracticeQuestion[] {
  const facts = getTaughtFacts(skill).filter((f) => f.term && f.definition);
  const questions: PracticeQuestion[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (questions.length < count && guard < count * 40 && facts.length > 0) {
    guard += 1;
    const idx = questions.length;
    // Complete-set lessons (more facts than questions): sample evenly across
    // the WHOLE set — first, middle, and last items all get practiced,
    // never only the first few facts.
    const fact =
      facts.length > count
        ? facts[Math.min(facts.length - 1, Math.floor(((idx + 0.5) * facts.length) / count))]
        : facts[idx % facts.length];
    const template = Math.floor(idx / facts.length) + (idx % 2);
    const candidate = factQuestion(facts, fact, template + guard % 3);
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
  for (const word of words.slice(0, 2)) {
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
  const drills =
    course.code === 'TYP-4-02'
      ? // All 50 common words, typed in their five taught groups of ten.
        getTaughtFacts(skill).map((f) => f.definition)
      : [
    'the quick brown fox jumps over the lazy dog',
    'asdf jkl; asdf jkl; fj fj dk dk sl sl',
    'pack my box with five dozen liquor jugs',
    'we can type fast and well with practice',
    'home row fingers rest and reach and return',
    'accuracy first then speed will follow you',
        ];
  const questions: PracticeQuestion[] = drills.slice(0, course.code === 'TYP-4-02' ? 5 : 4).map((d) => ({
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
 * Generate a workbook practice set (default 10 questions) for a skill.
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
  // Simple form questions, only from taught move cards.
  for (const f of facts.slice(0, 3)) {
    qs.push(choiceQ(
      `Which is the right way to do ${f.term}?`,
      f.definition,
      facts.filter((x) => x.term !== f.term).map((x) => x.definition).slice(0, 3),
      `Picture the move card: ${f.example}.`,
      `Right: ${f.term} — ${f.definition}.`,
    ));
  }
  for (const f of facts.slice(0, 2)) {
    if (!f.nonExample) continue;
    qs.push(choiceQ(
      `When you do ${f.term}, which one should you NOT do?`,
      f.nonExample,
      [f.example, ...facts.filter((x) => x.term !== f.term).map((x) => x.example).slice(0, 2)],
      'Pick the unsafe or sloppy one.',
      `Do not do that: ${f.nonExample}. Instead: ${f.definition}.`,
    ));
  }
  qs.push(choiceQ(
    'What do you do first, before exercising hard?',
    'Warm up with easy moves',
    ['Start with the hardest move', 'Hold your breath', 'Skip water'],
    'Easy moves first, so your body is ready.',
    'Warm up first, cool down last, drink water, stop if it hurts.',
  ));
  void course;
  void count;
  return qs; // 4 did-it + 3 form + 2 not-do + 1 warm-up = 10
}

export function generatePracticeSet(skill: Skill, count = 10): PracticeQuestion[] {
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
    if (grade <= 5 && skill.subject === 'Social Studies' && /(map|compass|direction|symbol|geography)/.test(text) && !text.includes('landform')) {
      // Picture-first: half the set is read off the taught map itself.
      questions.push(...mapPictureQuestions());
      questions.push(...taughtFactsSet(skill, count));
    } else {
      questions.push(...taughtFactsSet(skill, count));
    }
  }

  while (questions.length < count && guard < count * 30) {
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
    if (seen.has(candidate.prompt)) continue;
    seen.add(candidate.prompt);
    questions.push(candidate);
  }

  if (questions.length > count) questions.length = count;
  while (questions.length < count) {
    const candidate = fallbackQuestion(skill, fallbackVariant++);
    if (!seen.has(candidate.prompt)) {
      seen.add(candidate.prompt);
      questions.push(candidate);
    } else {
      // Last resort: vary the prompt so the set is always full.
      questions.push({ ...candidate, id: `pq-fill-${questions.length}`, prompt: `${candidate.prompt} (Review)` });
    }
  }

  return questions;
}
