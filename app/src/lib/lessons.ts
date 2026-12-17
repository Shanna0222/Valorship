import type { Skill } from './types';
import { gradeNumber } from './teacher';
import { courseSkillByCode, type CourseSkill } from './courseCatalog';
import { movementStep, type MovementStep } from './movement';

/* ---------------------------------------------------------------------------
   AI Teacher lesson engine.
   Generates a full, structured lesson for any catalog skill: a real-life
   hook, vocabulary, a named strategy taught in small steps, worked
   examples with reasoning, a visual model, guided practice with hints,
   common mistakes, a kid-friendly goal, a "say it back" prompt, and a
   hands-on parent tip. Lessons are keyed by subject/domain/keywords with
   grade-scaled numbers, and a rich fallback template covers every skill.
   Division is always ÷ and multiplication always ×.
--------------------------------------------------------------------------- */

export type LessonVisualSpec =
  | { kind: 'array'; rows: number; cols: number; caption: string }
  | { kind: 'sharing'; total: number; groups: number; caption: string }
  | { kind: 'numberLine'; min: number; max: number; marks: number[]; jumps?: { from: number; to: number; label: string }[]; caption: string }
  | { kind: 'placeValue'; value: number; caption: string }
  | { kind: 'fractionBar'; numerator: number; denominator: number; secondNumerator?: number; caption: string }
  | { kind: 'barModel'; parts: number; partLabel: string; totalLabel: string; caption: string }
  | { kind: 'shapes'; caption: string }
  | { kind: 'clock'; hour: number; minute: number; caption: string }
  | { kind: 'money'; coins: { label: string; cents: number }[]; caption: string }
  | { kind: 'phonics'; word: string; highlight: string; caption: string }
  | { kind: 'sentence'; words: { text: string; label: string }[]; caption: string }
  | { kind: 'diagram'; title: string; items: { label: string; note: string }[]; caption: string }
  | { kind: 'map'; caption: string }
  | { kind: 'cycle'; title: string; stages: { label: string; icon: string }[]; caption: string }
  | { kind: 'foodChain'; caption: string }
  | { kind: 'storyMap'; caption: string }
  | { kind: 'keyboard'; caption: string }
  | { kind: 'musicStaff'; caption: string }
  | { kind: 'sceneLabels'; caption: string }
  | { kind: 'movement'; caption: string; steps?: MovementStep[] }
  | { kind: 'wordTiles'; words: string[]; caption: string };

export interface LessonVocab {
  word: string;
  definition: string;
}

export interface WorkedExample {
  title: string;
  problem: string;
  steps: string[];
  answer: string;
}

export interface GuidedQuestion {
  prompt: string;
  hint: string;
  answer: string;
  explanation: string;
}

export interface LessonFact {
  term: string;
  definition: string;
  example: string;
  nonExample: string;
}

export interface Lesson {
  hook: string;
  vocabulary: LessonVocab[];
  /** The exact content taught — practice questions draw only from these. */
  facts: LessonFact[];
  strategyName: string;
  teachSteps: string[];
  workedExamples: WorkedExample[];
  visual: LessonVisualSpec | null;
  guided: GuidedQuestion[];
  mistakes: { mistake: string; fix: string }[];
  goal: string;
  sayItBack: string;
  parentTip: string;
  /** Full read-aloud script: hook, vocab, teach, examples, goal. */
  speechText: string;
}

/* Deterministic per-skill randomness: same skill → same lesson numbers. */
function seededRng(seedText: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

interface Ctx {
  skill: Skill;
  name: string;
  grade: number;
  text: string;
  rng: () => number;
  ri: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
}

type LessonDraft = Omit<Lesson, 'goal' | 'sayItBack' | 'speechText' | 'parentTip' | 'facts'> & {
  parentTip?: string;
  sayItBack?: string;
  facts?: LessonFact[];
};

const KID_NAMES = ['Maya', 'Leo', 'Sofia', 'Noah', 'Ava', 'Eli', 'Zoe', 'Sam'];
const OBJECTS = ['marbles', 'stickers', 'apples', 'pencils', 'seashells', 'cookies', 'crayons', 'baseballs'];

function fmt(n: number): string {
  return Number.isInteger(n) ? n.toLocaleString('en-US') : String(Math.round(n * 100) / 100);
}

function frac(n: number, d: number): string {
  return `${n}⁄${d}`;
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1);
}

/* ===========================================================================
   MATH
=========================================================================== */

function mathCounting(c: Ctx): LessonDraft {
  const total = c.grade === 0 ? c.ri(6, 10) : c.ri(11, 20);
  return {
    hook: `${c.name}, imagine you dumped a jar of buttons on the table and someone asks, "How many are there?" Guessing is risky — today you learn the counting trick that gets it right every single time.`,
    vocabulary: [
      { word: 'count', definition: 'to say number words in order while touching each thing once' },
      { word: 'total', definition: 'how many there are in all — the last number you say' },
      { word: 'one-to-one', definition: 'one touch and one number word for each object, no skipping, no double-counting' },
    ],
    strategyName: 'Touch, move, and say',
    teachSteps: [
      'Line the objects up or spread them out so you can see every one.',
      'Touch (or move) the first object and say "1". Touch the next and say "2". Keep going in order — each object gets exactly one number word.',
      'Moving each counted object to a "done" pile stops you from counting it twice.',
      'The very last number you say is the total. That is the answer to "how many?" — you do not need to count again.',
    ],
    workedExamples: [
      {
        title: 'Watch me count stars',
        problem: `How many stars are in the picture? (There are ${total}.)`,
        steps: [
          `I touch each star once: 1, 2, 3 … all the way to ${total}.`,
          `I did not skip any star and I did not touch any star twice.`,
          `The last number I said was ${total}, so the total is ${total} stars.`,
        ],
        answer: `${total} stars`,
      },
      {
        title: 'Watch me catch a mistake',
        problem: 'Sam counted 5 crayons but said "1, 2, 3, 5, 6". What went wrong?',
        steps: [
          'Sam skipped the number word 4, so his count jumped ahead.',
          'The number words must stay in order: 1, 2, 3, 4, 5.',
          'Counting again carefully gives 5 crayons.',
        ],
        answer: '5 crayons — Sam skipped 4',
      },
    ],
    visual: { kind: 'array', rows: 1, cols: Math.min(total, 10), caption: `Touch each dot once as you count. The last number you say is the total.` },
    guided: [
      {
        prompt: `Count the dots in the picture above, touching each one. How many are there?`,
        hint: 'Point to each dot and say one number word per dot, in order.',
        answer: `${Math.min(total, 10)}`,
        explanation: `Each dot got one number word, and the last word said was ${Math.min(total, 10)} — that is the total.`,
      },
      {
        prompt: 'You count 8 spoons and the last number you say is 8. How many spoons are there?',
        hint: 'The last number word is the total.',
        answer: '8 spoons',
        explanation: 'The last number you say tells how many in all: 8 spoons.',
      },
    ],
    mistakes: [
      { mistake: 'Counting one object twice or skipping one.', fix: 'Move each object to a "done" pile as you count it.' },
      { mistake: 'Saying number words faster than your finger moves.', fix: 'Slow down: touch first, then say the number.' },
    ],
    parentTip: 'Hands-on: count real things together — forks for dinner, steps to the mailbox, buttons. Have your child move each item as they count, then ask "So how many in all?"',
  };
}

function addRangeFor(grade: number): number {
  if (grade <= 1) return 10;
  if (grade === 2) return 100;
  if (grade === 3) return 1000;
  return 10000;
}

function mathAddSub(c: Ctx): LessonDraft {
  const range = addRangeFor(c.grade);
  const withinMatch = c.text.match(/within ([\d,]+)/);
  const cap = withinMatch ? Number(withinMatch[1].replace(/,/g, '')) : range;
  const big = cap >= 100;
  const a = big ? c.ri(126, Math.min(cap - 60, 486)) : c.ri(4, Math.min(cap - 2, 9));
  const b = big ? c.ri(38, 297) : c.ri(2, Math.max(3, cap - a));
  const sum = a + b;
  const subA = big ? c.ri(300, Math.min(cap, 900)) : c.ri(6, Math.min(cap, 15));
  const subB = big ? c.ri(47, subA - 50) : c.ri(2, subA - 1);
  const obj = c.pick(OBJECTS);
  const strategy = big ? 'Line up the places, then regroup' : 'Make a ten, then add the rest';
  return {
    hook: `${c.name}, picture this: you have ${fmt(a)} ${obj} and a friend gives you ${fmt(b)} more. Counting every single one would take forever. Today you learn the fast, careful way to put numbers together and take them apart.`,
    vocabulary: [
      { word: 'sum', definition: 'the answer when you add' },
      { word: 'difference', definition: 'the answer when you subtract — how far apart two numbers are' },
      { word: 'regroup', definition: 'trading 10 ones for 1 ten (or 1 ten for 10 ones) so a column is easier to work with' },
      { word: 'place value', definition: 'what a digit is worth because of where it sits — ones, tens, hundreds' },
    ],
    strategyName: strategy,
    teachSteps: big
      ? [
          'Write the numbers stacked, lining up ones under ones, tens under tens, hundreds under hundreds. Lining up places is half the battle.',
          'Start in the ones column. If the ones add to 10 or more, write the ones digit and carry the ten to the tens column — that trade is regrouping.',
          'Move left column by column, always adding the carried ten. The same idea works for subtraction: if the top digit is too small, borrow a ten from the next column.',
          'Check your work with the opposite operation: addition and subtraction undo each other, so sum − one addend should give back the other addend.',
        ]
      : [
          'Look for a friendly ten. If one number is close to 10, borrow a little from the other number to make 10 first.',
          'Then add what is left. Making a ten turns a hard problem into an easy one.',
          'For subtraction, think "how far apart?" Count up from the smaller number to the bigger one — the distance is the difference.',
          'Check with the opposite operation: if 7 + 5 = 12, then 12 − 5 must equal 7.',
        ],
    workedExamples: [
      {
        title: 'Watch me add',
        problem: `${fmt(a)} + ${fmt(b)} = ?`,
        steps: big
          ? [
              `Line up the places: ${fmt(a)} over ${fmt(b)}, ones under ones.`,
              `Ones: ${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}${(a % 10) + (b % 10) >= 10 ? `, so I write ${((a % 10) + (b % 10)) % 10} and carry 1 ten` : ''}.`,
              `Keep going left through tens${cap >= 1000 || a >= 100 ? ' and hundreds' : ''}, adding any carried ten.`,
              `The sum is ${fmt(sum)}. Check: ${fmt(sum)} − ${fmt(b)} = ${fmt(a)}. It matches, so I am confident.`,
            ]
          : [
              `${a} needs ${10 - a} more to make 10, so I take ${10 - a} from ${b}.`,
              `Now I have 10 + ${b - (10 - a)} = ${sum}.`,
              `Check: ${sum} − ${b} = ${a}. It matches.`,
            ],
        answer: fmt(sum),
      },
      {
        title: 'Watch me subtract',
        problem: `${fmt(subA)} − ${fmt(subB)} = ?`,
        steps: big
          ? [
              'Stack the numbers with places lined up, bigger number on top.',
              'Work right to left. If a top digit is smaller than the digit below it, borrow 1 ten from the next column (it becomes 10 ones).',
              `Subtract each column carefully to get ${fmt(subA - subB)}.`,
              `Check by adding back: ${fmt(subA - subB)} + ${fmt(subB)} = ${fmt(subA)}. Correct.`,
            ]
          : [
              `Think "how far from ${subB} up to ${subA}?"`,
              `Count up: ${subB} … up to ${subA} is ${subA - subB} steps.`,
              `So ${subA} − ${subB} = ${subA - subB}. Check: ${subA - subB} + ${subB} = ${subA}.`,
            ],
        answer: fmt(subA - subB),
      },
    ],
    visual: big
      ? { kind: 'placeValue', value: a, caption: `Place value blocks for ${fmt(a)}: hundreds, tens, and ones. Lining up places keeps every digit in its own home.` }
      : { kind: 'numberLine', min: 0, max: Math.min(20, sum + 2), marks: [a, sum], jumps: [{ from: a, to: sum, label: `+${b}` }], caption: `Start at ${a} and jump ${b} more to land on ${sum}.` },
    guided: [
      {
        prompt: big ? `Add: ${fmt(a + 10)} + ${fmt(b)} = ?` : `Add: ${a} + ${b + 1} = ?`,
        hint: big ? 'Line up ones under ones. Start with the ones column.' : `Make a ten first: ${a} needs ${10 - a} more.`,
        answer: fmt(big ? a + 10 + b : sum + 1),
        explanation: big
          ? `Adding column by column (regrouping when a column reaches 10) gives ${fmt(a + 10 + b)}.`
          : `Make a ten, then add the rest: the sum is ${sum + 1}.`,
      },
      {
        prompt: `Subtract: ${fmt(subA)} − ${fmt(subB)} = ? (Same as my example — try it yourself first!)`,
        hint: 'Work right to left, and borrow a ten if the top digit is too small.',
        answer: fmt(subA - subB),
        explanation: `The difference is ${fmt(subA - subB)}. Adding it back to ${fmt(subB)} gives ${fmt(subA)}, so it checks out.`,
      },
    ],
    mistakes: [
      { mistake: 'Lining numbers up by their left edge instead of by place.', fix: 'Always line up the ones column first — places must match.' },
      { mistake: 'Forgetting the carried ten.', fix: 'Write the little carried 1 above the next column right away, then add it in.' },
    ],
    parentTip: 'Hands-on: use coins, beans, or base-ten style bundles of straws (10 straws = 1 bundle). Let your child physically trade 10 ones for a bundle when regrouping — the trade makes the written carry make sense.',
  };
}

function mathMultiply(c: Ctx): LessonDraft {
  const groups = c.grade <= 3 ? c.ri(3, 6) : c.ri(4, 9);
  const each = c.grade <= 3 ? c.ri(3, 8) : c.ri(6, 12);
  const product = groups * each;
  const g2 = groups + 1;
  const obj = c.pick(OBJECTS);
  return {
    hook: `${c.name}, say you are setting out ${groups} plates and putting ${each} cookies on every plate. Adding ${each} + ${each} + ${each}… works, but there is a shortcut built for exactly this: multiplication.`,
    vocabulary: [
      { word: 'equal groups', definition: 'groups that all have the same number inside' },
      { word: 'factor', definition: 'a number being multiplied — in 4 × 5, the factors are 4 and 5' },
      { word: 'product', definition: 'the answer when you multiply' },
      { word: 'array', definition: 'objects arranged in neat rows and columns, like seats in a theater' },
    ],
    strategyName: 'Equal groups and arrays',
    teachSteps: [
      `Multiplication is fast adding of equal groups. ${groups} × ${each} means "${groups} groups of ${each}".`,
      `You can skip-count to find the total: ${Array.from({ length: groups }, (_, i) => (i + 1) * each).join(', ')}. The last number is the product.`,
      'An array shows the same thing as rows and columns. Turning the array sideways swaps the factors but the total stays the same — 4 × 5 and 5 × 4 are both 20.',
      'Stuck on a fact? Break it apart. 6 × 7 is 5 × 7 plus one more 7: 35 + 7 = 42. Known facts help you build new ones.',
    ],
    workedExamples: [
      {
        title: 'Watch me use equal groups',
        problem: `${groups} bags with ${each} ${obj} in each bag. How many ${obj} in all?`,
        steps: [
          `That is ${groups} groups of ${each}, written ${groups} × ${each}.`,
          `Skip-count by ${each}s: ${Array.from({ length: groups }, (_, i) => (i + 1) * each).join(', ')}.`,
          `The last number is ${product}, so ${groups} × ${each} = ${product}.`,
        ],
        answer: `${product} ${obj}`,
      },
      {
        title: 'Watch me break a fact apart',
        problem: `${g2} × ${each} = ?`,
        steps: [
          `I already know ${groups} × ${each} = ${product}.`,
          `${g2} groups is one more group of ${each} than ${groups} groups.`,
          `So ${g2} × ${each} = ${product} + ${each} = ${product + each}.`,
        ],
        answer: fmt(product + each),
      },
    ],
    visual: { kind: 'array', rows: groups, cols: each, caption: `An array for ${groups} × ${each}: ${groups} rows with ${each} in each row — ${product} in all.` },
    guided: [
      {
        prompt: `What is ${each} × ${groups}? (Hint: flip the array in your mind.)`,
        hint: 'Turning an array sideways does not change how many dots there are.',
        answer: fmt(product),
        explanation: `${each} × ${groups} = ${product}, the same as ${groups} × ${each}. Factor order does not change the product.`,
      },
      {
        prompt: `A shelf holds ${groups} rows of ${each + 1} books. How many books is that?`,
        hint: `That is ${groups} groups of ${each + 1}. You know ${groups} × ${each} = ${product} — each row has 1 extra book.`,
        answer: fmt(groups * (each + 1)),
        explanation: `${groups} × ${each + 1} = ${product} + ${groups} (one extra per row) = ${groups * (each + 1)}.`,
      },
    ],
    mistakes: [
      { mistake: 'Adding the factors instead of multiplying (4 × 5 = 9).', fix: 'Say it as groups: "4 groups of 5" — then skip-count 5, 10, 15, 20.' },
      { mistake: 'Skip-counting the wrong number of times.', fix: 'Hold up one finger for each group as you skip-count.' },
    ],
    parentTip: 'Hands-on: make equal groups with real things — muffin tins, egg cartons, rows of chairs. Ask "how many groups? how many in each? how many in all?" before writing the equation.',
  };
}

function mathDivide(c: Ctx): LessonDraft {
  const groups = c.ri(3, 6);
  const each = c.ri(3, 8);
  const total = groups * each;
  const obj = c.pick(['cookies', 'stickers', 'marbles', 'grapes', 'crayons']);
  return {
    hook: `${c.name}, imagine ${total} ${obj} and ${groups} friends who all want a fair share. Division is the math of sharing fairly — nobody gets more, nobody gets less.`,
    vocabulary: [
      { word: 'divide', definition: 'to split into equal groups or share equally' },
      { word: 'quotient', definition: 'the answer when you divide — how many in each group' },
      { word: 'dividend', definition: 'the number being split up' },
      { word: 'divisor', definition: 'the number of groups (or the size of each group)' },
    ],
    strategyName: 'Share it out, then check with multiplication',
    teachSteps: [
      `${total} ÷ ${groups} asks: "If I share ${total} equally into ${groups} groups, how many land in each group?"`,
      'Deal the objects out one at a time, like dealing cards, until they are gone. Every group ends with the same amount.',
      `Division and multiplication are partners. Because ${groups} × ${each} = ${total}, we know ${total} ÷ ${groups} = ${each}. Thinking "times what?" is the fastest way to divide.`,
      'Always check: quotient × divisor should rebuild the dividend. If it does, your sharing was fair and correct.',
    ],
    workedExamples: [
      {
        title: 'Watch me share',
        problem: `${total} ${obj} shared equally among ${groups} friends. How many does each friend get?`,
        steps: [
          `Draw ${groups} circles for the ${groups} friends.`,
          `Deal ${total} dots into the circles one at a time, round and round, until none are left.`,
          `Each circle holds ${each} dots, so ${total} ÷ ${groups} = ${each}.`,
          `Check: ${each} × ${groups} = ${total}. The sharing rebuilds the total.`,
        ],
        answer: `${each} ${obj} each`,
      },
      {
        title: 'Watch me think "times what?"',
        problem: `${total + groups} ÷ ${groups} = ?`,
        steps: [
          `Ask: ${groups} times what equals ${total + groups}?`,
          `I know ${groups} × ${each} = ${total}, and ${total + groups} is ${groups} more — one more group of ${groups}.`,
          `So ${groups} × ${each + 1} = ${total + groups}, which means ${total + groups} ÷ ${groups} = ${each + 1}.`,
        ],
        answer: fmt(each + 1),
      },
    ],
    visual: { kind: 'sharing', total, groups, caption: `${total} shared into ${groups} equal groups — ${each} in each group. Use the drawing board in practice to share dots the same way.` },
    guided: [
      {
        prompt: `What is ${total} ÷ ${each}?`,
        hint: `Think: ${each} times what equals ${total}? You already know ${groups} × ${each} = ${total}.`,
        answer: fmt(groups),
        explanation: `Because ${each} × ${groups} = ${total}, the quotient ${total} ÷ ${each} is ${groups}.`,
      },
      {
        prompt: `${total + groups * 2} stickers are shared equally by ${groups} kids. How many stickers does each kid get?`,
        hint: `Start from ${total} ÷ ${groups} = ${each}. There are ${groups * 2} extra stickers — that is 2 more for each kid.`,
        answer: fmt(each + 2),
        explanation: `Each kid gets ${each} + 2 = ${each + 2} stickers. Check: ${each + 2} × ${groups} = ${total + groups * 2}.`,
      },
    ],
    mistakes: [
      { mistake: 'Sharing unevenly — one group gets extra.', fix: 'Deal one at a time, round and round, like cards. Fair means every group matches.' },
      { mistake: 'Mixing up which number is split.', fix: `The big total comes first: ${total} ÷ ${groups} means ${total} is being shared.` },
    ],
    parentTip: 'Hands-on: share real snacks, cards, or coins into equal piles at the table. Let your child deal one-by-one, then say the division sentence out loud together.',
  };
}

function mathFraction(c: Ctx): LessonDraft {
  const den = c.pick([2, 3, 4, 6, 8] as const);
  const num = c.ri(1, den - 1);
  const whole = den * c.ri(2, 4);
  return {
    hook: `${c.name}, a pizza cut into ${den} equal slices is a fraction waiting to happen. If you eat ${num} slice${num === 1 ? '' : 's'}, you ate ${frac(num, den)} of the pizza. Fractions are how we talk about parts of a whole.`,
    vocabulary: [
      { word: 'fraction', definition: 'a number that names part of a whole or part of a group' },
      { word: 'numerator', definition: 'the top number — how many parts we are talking about' },
      { word: 'denominator', definition: 'the bottom number — how many equal parts the whole is cut into' },
      { word: 'equivalent fractions', definition: 'different fractions that name the same amount, like 1⁄2 and 2⁄4' },
    ],
    strategyName: 'Name the parts, then count the parts you have',
    teachSteps: [
      `The denominator tells the size of the pieces. Cutting a whole into ${den} equal parts makes each piece ${frac(1, den)} — bigger denominator, smaller pieces.`,
      `The numerator counts pieces. ${frac(num, den)} means ${num} pieces, each of size ${frac(1, den)}.`,
      'Parts must be equal. If the slices are different sizes, it is not a fair fraction model.',
      `Fractions can also be of a group: ${frac(num, den)} of ${whole} means split ${whole} into ${den} equal groups (${whole / den} in each), then take ${num} group${num === 1 ? '' : 's'}.`,
    ],
    workedExamples: [
      {
        title: 'Watch me read a fraction bar',
        problem: `A bar is cut into ${den} equal parts and ${num} ${num === 1 ? 'is' : 'are'} shaded. What fraction is shaded?`,
        steps: [
          `Count all the equal parts: ${den}. That is the denominator.`,
          `Count the shaded parts: ${num}. That is the numerator.`,
          `So the shaded fraction is ${frac(num, den)}.`,
        ],
        answer: frac(num, den),
      },
      {
        title: 'Watch me find a fraction of a group',
        problem: `What is ${frac(num, den)} of ${whole}?`,
        steps: [
          `Split ${whole} into ${den} equal groups: ${whole} ÷ ${den} = ${whole / den} in each group.`,
          `Take ${num} group${num === 1 ? '' : 's'}: ${num} × ${whole / den} = ${num * (whole / den)}.`,
          `So ${frac(num, den)} of ${whole} is ${num * (whole / den)}.`,
        ],
        answer: fmt(num * (whole / den)),
      },
    ],
    visual: { kind: 'fractionBar', numerator: num, denominator: den, caption: `The bar is cut into ${den} equal parts. ${num} shaded part${num === 1 ? '' : 's'} is ${frac(num, den)} of the whole.` },
    guided: [
      {
        prompt: `A ribbon is cut into ${den} equal pieces. You use ${den - num} pieces. What fraction of the ribbon did you use?`,
        hint: 'Denominator = total equal pieces. Numerator = pieces used.',
        answer: frac(den - num, den),
        explanation: `${den - num} out of ${den} equal pieces is ${frac(den - num, den)}.`,
      },
      {
        prompt: `Which is bigger: ${frac(1, 2)} or ${frac(1, 4)}?`,
        hint: 'Same numerator — think about slice size. Fewer cuts means bigger slices.',
        answer: `${frac(1, 2)} is bigger`,
        explanation: `Cutting into 2 parts makes bigger pieces than cutting into 4, so ${frac(1, 2)} > ${frac(1, 4)}.`,
      },
    ],
    mistakes: [
      { mistake: `Thinking ${frac(1, 8)} is bigger than ${frac(1, 2)} because 8 is bigger than 2.`, fix: 'The denominator counts cuts — more cuts means each piece is smaller.' },
      { mistake: 'Counting unequal pieces as fraction parts.', fix: 'Check that every part is the same size before naming the fraction.' },
    ],
    parentTip: 'Hands-on: fold paper strips, cut sandwiches, or share a measuring cup of rice. Fold into halves, then fourths, and let your child see the pieces shrink as the denominator grows.',
  };
}

function mathDecimal(c: Ctx): LessonDraft {
  const dollars = c.ri(2, 9);
  const cents = c.pick([25, 50, 75, 10, 40] as const);
  const price = dollars + cents / 100;
  return {
    hook: `${c.name}, money already taught you decimals: $${price.toFixed(2)} is ${dollars} whole dollars and ${cents} cents — part of another dollar. Decimals are fractions wearing a dot.`,
    vocabulary: [
      { word: 'decimal point', definition: 'the dot that separates whole numbers from parts of a whole' },
      { word: 'tenths', definition: 'the first place after the point — parts when a whole is cut into 10' },
      { word: 'hundredths', definition: 'the second place after the point — parts when a whole is cut into 100, like cents' },
    ],
    strategyName: 'Line up the decimal points',
    teachSteps: [
      'Read the places: ones, then tenths, then hundredths. 0.5 is 5 tenths — the same as 1⁄2. 0.25 is 25 hundredths — the same as 1⁄4.',
      'To add or subtract decimals, line up the decimal points so tenths sit under tenths and hundredths under hundredths.',
      'Fill empty places with zeros so both numbers have the same number of decimal places. Zeros at the end do not change the value: 0.5 = 0.50.',
      'Add or subtract like whole numbers, then bring the decimal point straight down into the answer.',
    ],
    workedExamples: [
      {
        title: 'Watch me add money',
        problem: `A notebook costs $${price.toFixed(2)} and a pencil costs $1.25. What is the total?`,
        steps: [
          `Line up the points: ${price.toFixed(2)} over 1.25.`,
          `Hundredths: ${cents % 100} + 25 = ${cents + 25} hundredths${cents + 25 >= 100 ? ', which trades for 1 whole dollar and ' + (cents + 25 - 100) + ' hundredths' : ''}.`,
          `Ones: ${dollars} + 1${cents + 25 >= 100 ? ' + 1 carried' : ''} = ${dollars + 1 + (cents + 25 >= 100 ? 1 : 0)}.`,
          `Total: $${(price + 1.25).toFixed(2)}.`,
        ],
        answer: `$${(price + 1.25).toFixed(2)}`,
      },
      {
        title: 'Watch me compare decimals',
        problem: 'Which is bigger: 0.7 or 0.65?',
        steps: [
          'Give both numbers the same places: 0.7 = 0.70.',
          'Compare hundredths: 70 hundredths is more than 65 hundredths.',
          'So 0.7 is bigger — more digits does not mean bigger number.',
        ],
        answer: '0.7',
      },
    ],
    visual: { kind: 'fractionBar', numerator: Math.round((cents / 100) * 4), denominator: 4, caption: `Decimals are parts of a whole: ${cents} hundredths is ${frac(Math.round((cents / 100) * 4), 4)} of a dollar in this picture.` },
    guided: [
      {
        prompt: 'What is 0.4 + 0.35?',
        hint: 'Line up the points and write 0.4 as 0.40 first.',
        answer: '0.75',
        explanation: '0.40 + 0.35 = 0.75 — 40 hundredths plus 35 hundredths is 75 hundredths.',
      },
      {
        prompt: `You pay for a $${price.toFixed(2)} snack with a $10 bill. How much change do you get?`,
        hint: 'Write 10 as 10.00 and line up the points.',
        answer: `$${(10 - price).toFixed(2)}`,
        explanation: `$10.00 − $${price.toFixed(2)} = $${(10 - price).toFixed(2)} change.`,
      },
    ],
    mistakes: [
      { mistake: 'Lining decimals up by the last digit instead of the point.', fix: 'The decimal points must form a straight column — places have to match.' },
      { mistake: 'Thinking 0.65 > 0.7 because 65 > 7.', fix: 'Pad with zeros to compare: 0.70 vs 0.65, and 70 hundredths wins.' },
    ],
    parentTip: 'Hands-on: play store with real coins. Price items, pay with a dollar, and count change together — cents make hundredths concrete.',
  };
}

function mathPlaceValue(c: Ctx): LessonDraft {
  const value = c.grade <= 2 ? c.ri(34, 98) : c.ri(247, 986);
  const hundreds = Math.floor(value / 100);
  const tens = Math.floor((value % 100) / 10);
  const ones = value % 10;
  const rounded = Math.round(value / 10) * 10;
  return {
    hook: `${c.name}, the digit 5 can mean 5, 50, or 500 — it all depends on where it sits. Place value is the address system for digits, and today you learn to read the addresses.`,
    vocabulary: [
      { word: 'digit', definition: 'one of the symbols 0–9 used to write numbers' },
      { word: 'place value', definition: 'the value a digit has because of its position' },
      { word: 'expanded form', definition: 'a number written as the sum of each digit’s value, like 300 + 40 + 7' },
      { word: 'round', definition: 'to replace a number with the nearest ten, hundred, or other friendly number' },
    ],
    strategyName: 'Read the address of every digit',
    teachSteps: [
      `In ${fmt(value)}, each digit has its own place: ${hundreds > 0 ? `${hundreds} hundreds, ` : ''}${tens} tens, and ${ones} ones.`,
      `The value of a digit is digit × place. The ${tens} in the tens place is worth ${tens * 10}, not just ${tens}.`,
      `Expanded form shows every part: ${fmt(value)} = ${[hundreds ? hundreds * 100 : null, tens * 10, ones].filter((n) => n !== null).join(' + ')}.`,
      'To round to the nearest ten, look at the ones digit: 5 or more rounds up, 4 or less stays. The number moves to the closest friendly ten.',
    ],
    workedExamples: [
      {
        title: 'Watch me break a number apart',
        problem: `Write ${fmt(value)} in expanded form.`,
        steps: [
          `${hundreds > 0 ? `Hundreds place: ${hundreds} hundreds = ${hundreds * 100}. ` : ''}Tens place: ${tens} tens = ${tens * 10}. Ones place: ${ones} ones = ${ones}.`,
          `Add the parts: ${[hundreds ? hundreds * 100 : null, tens * 10, ones].filter((n) => n !== null).join(' + ')} = ${fmt(value)}.`,
        ],
        answer: [hundreds ? hundreds * 100 : null, tens * 10, ones].filter((n) => n !== null).join(' + '),
      },
      {
        title: 'Watch me round',
        problem: `Round ${fmt(value)} to the nearest ten.`,
        steps: [
          `${fmt(value)} sits between ${Math.floor(value / 10) * 10} and ${Math.floor(value / 10) * 10 + 10}.`,
          `The ones digit is ${ones}, which is ${ones >= 5 ? '5 or more, so we round up' : '4 or less, so we stay'}.`,
          `${fmt(value)} rounds to ${fmt(rounded)}.`,
        ],
        answer: fmt(rounded),
      },
    ],
    visual: { kind: 'placeValue', value, caption: `${fmt(value)} built with blocks: ${hundreds > 0 ? `${hundreds} hundred${hundreds === 1 ? '' : 's'}, ` : ''}${tens} ten${tens === 1 ? '' : 's'}, and ${ones} one${ones === 1 ? '' : 's'}.` },
    guided: [
      {
        prompt: `In the number ${fmt(value)}, what is the value of the digit ${tens} in the tens place?`,
        hint: 'Digit × place: tens means groups of ten.',
        answer: fmt(tens * 10),
        explanation: `${tens} tens is worth ${tens} × 10 = ${tens * 10}.`,
      },
      {
        prompt: `Round ${fmt(value + 3)} to the nearest ten.`,
        hint: `Look at the ones digit of ${fmt(value + 3)}. 5 or more rounds up.`,
        answer: fmt(Math.round((value + 3) / 10) * 10),
        explanation: `${fmt(value + 3)} is closest to ${fmt(Math.round((value + 3) / 10) * 10)}.`,
      },
    ],
    mistakes: [
      { mistake: `Saying the ${tens} in ${fmt(value)} is worth ${tens}.`, fix: `Ask "which place?" first — in the tens place it is worth ${tens * 10}.` },
      { mistake: 'Rounding by looking at the wrong digit.', fix: 'Circle the place you are rounding to, then look at the digit right after it.' },
    ],
    parentTip: 'Hands-on: bundle straws or sticks into tens with rubber bands. Build numbers together and trade 10 loose ones for a bundle whenever you can.',
  };
}

function mathGeometry(c: Ctx): LessonDraft {
  const length = c.ri(4, 9);
  const width = c.ri(3, 7);
  const area = length * width;
  const perimeter = 2 * (length + width);
  return {
    hook: `${c.name}, builders, gardeners, and game designers all ask two shape questions: "How much space does it cover?" and "How far is it around?" Today you learn to answer both.`,
    vocabulary: [
      { word: 'area', definition: 'the amount of surface a shape covers, measured in square units' },
      { word: 'perimeter', definition: 'the distance all the way around a shape' },
      { word: 'side', definition: 'one straight edge of a shape' },
      { word: 'angle', definition: 'the corner where two sides meet; a square corner is a right angle' },
    ],
    strategyName: 'Cover it with squares, walk around the edge',
    teachSteps: [
      'Area counts unit squares that cover a shape with no gaps. For a rectangle, the squares form rows: length × width counts them all at once.',
      `A ${length} by ${width} rectangle has ${width} rows of ${length} squares, so its area is ${length} × ${width} = ${area} square units.`,
      'Perimeter is the walk around the outside. Add every side length as you walk.',
      `For that same rectangle: ${length} + ${width} + ${length} + ${width} = ${perimeter} units around. Area covers, perimeter goes around — do not mix them up.`,
    ],
    workedExamples: [
      {
        title: 'Watch me find area',
        problem: `A garden bed is ${length} feet long and ${width} feet wide. How much soil surface does it cover?`,
        steps: [
          `Picture ${width} rows of square feet, with ${length} squares in each row.`,
          `Area = length × width = ${length} × ${width} = ${area}.`,
          `The garden covers ${area} square feet.`,
        ],
        answer: `${area} square feet`,
      },
      {
        title: 'Watch me find perimeter',
        problem: `How much fence goes around that ${length} by ${width} foot garden?`,
        steps: [
          `Walk the edge: ${length} feet, then ${width}, then ${length}, then ${width}.`,
          `${length} + ${width} + ${length} + ${width} = ${perimeter}.`,
          `You need ${perimeter} feet of fence.`,
        ],
        answer: `${perimeter} feet`,
      },
    ],
    visual: { kind: 'array', rows: width, cols: length, caption: `The ${length} by ${width} rectangle covered with unit squares: ${area} squares of area, ${perimeter} units around the edge.` },
    guided: [
      {
        prompt: `A rug is ${length} feet by ${width + 1} feet. What is its area?`,
        hint: 'Area of a rectangle = length × width.',
        answer: `${length * (width + 1)} square feet`,
        explanation: `${length} × ${width + 1} = ${length * (width + 1)} square feet of rug.`,
      },
      {
        prompt: `What is the perimeter of a square with sides of ${width} inches?`,
        hint: 'A square has 4 equal sides. Walk all the way around.',
        answer: `${width * 4} inches`,
        explanation: `${width} + ${width} + ${width} + ${width} = ${width * 4} inches around.`,
      },
    ],
    mistakes: [
      { mistake: 'Adding length + width and calling it area.', fix: 'Area covers with squares — multiply length × width. Adding sides gives perimeter.' },
      { mistake: 'Forgetting square units for area.', fix: 'Area answers say "square feet/inches"; perimeter answers say plain feet/inches.' },
    ],
    parentTip: 'Hands-on: measure a rug, table, or garden bed with a tape measure. Cover a book with sticky notes to count area squares, then walk a string around it for perimeter.',
  };
}

function mathTimeMoney(c: Ctx): LessonDraft {
  const isTime = /time|clock|elapsed|hour|minute/.test(c.text);
  if (isTime) {
    const hour = c.ri(2, 9);
    const minute = c.pick([0, 15, 30, 45] as const);
    const addMin = c.pick([30, 45, 60] as const);
    const totalMin = hour * 60 + minute + addMin;
    const endH = Math.floor(totalMin / 60) % 12 === 0 ? 12 : Math.floor(totalMin / 60) % 12;
    const endM = totalMin % 60;
    const fmtTime = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
    return {
      hook: `${c.name}, clocks are number lines bent into a circle. Once you can read the hands, you can answer "how long until…?" — one of the most useful math questions in real life.`,
      vocabulary: [
        { word: 'hour hand', definition: 'the short hand — it points to the hour' },
        { word: 'minute hand', definition: 'the long hand — it counts minutes around the clock' },
        { word: 'elapsed time', definition: 'how much time passes between a start and an end' },
      ],
      strategyName: 'Short hand for hours, count by fives for minutes',
      teachSteps: [
        'The short hand tells the hour. The long hand tells minutes: each number on the clock is 5 minutes.',
        `When the long hand points at ${minute === 0 ? '12, it is exactly on the hour' : minute / 5}, that is ${minute} minutes.`,
        'For elapsed time, count forward from the start: jump to the next hour first, then add the leftover minutes.',
        'An hour is 60 minutes, so minutes roll over into a new hour at 60 — like regrouping with 60 instead of 10.',
      ],
      workedExamples: [
        {
          title: 'Watch me read a clock',
          problem: `The short hand is just past ${hour} and the long hand points at ${minute === 0 ? '12' : minute / 5}. What time is it?`,
          steps: [
            `Short hand past ${hour} means the hour is ${hour}.`,
            `Long hand on ${minute === 0 ? '12' : minute / 5} means ${minute} minutes.`,
            `The time is ${fmtTime(hour, minute)}.`,
          ],
          answer: fmtTime(hour, minute),
        },
        {
          title: 'Watch me find elapsed time',
          problem: `A show starts at ${fmtTime(hour, minute)} and lasts ${addMin} minutes. When does it end?`,
          steps: [
            `Start at ${fmtTime(hour, minute)} and count forward ${addMin} minutes.`,
            addMin === 60
              ? '60 minutes is exactly 1 hour, so only the hour changes.'
              : `${minute} + ${addMin} = ${minute + addMin} minutes${minute + addMin >= 60 ? `, which is 1 hour and ${minute + addMin - 60} minutes` : ''}.`,
            `The show ends at ${fmtTime(endH, endM)}.`,
          ],
          answer: fmtTime(endH, endM),
        },
      ],
      visual: { kind: 'clock', hour, minute, caption: `The clock shows ${fmtTime(hour, minute)}: short hand near ${hour}, long hand on ${minute} minutes.` },
      guided: [
        {
          prompt: `What time is ${addMin} minutes after ${fmtTime(hour, minute)}?`,
          hint: 'Count forward. Remember 60 minutes makes a new hour.',
          answer: fmtTime(endH, endM),
          explanation: `${fmtTime(hour, minute)} plus ${addMin} minutes is ${fmtTime(endH, endM)}.`,
        },
        {
          prompt: 'How many minutes are in 2 hours?',
          hint: 'Each hour is 60 minutes.',
          answer: '120 minutes',
          explanation: '2 × 60 = 120 minutes.',
        },
      ],
      mistakes: [
        { mistake: 'Reading the long hand as the hour.', fix: 'Short = hour (small hand, small job). Long = minutes.' },
        { mistake: 'Counting clock numbers as minutes (pointing at 3 = 3 minutes).', fix: 'Each number is 5 minutes: 3 means 15 minutes.' },
      ],
      parentTip: 'Hands-on: use a real analog clock or a paper plate clock. Set times for real events — lunch, bedtime — and ask "how long until…?" during the day.',
    };
  }
  const quarters = c.ri(2, 3);
  const dimes = c.ri(1, 4);
  const pennies = c.ri(2, 9);
  const totalCents = quarters * 25 + dimes * 10 + pennies;
  return {
    hook: `${c.name}, coins are place value you can hold. A quarter is 25 hundredths of a dollar, and counting money is really counting by 25s, 10s, 5s, and 1s.`,
    vocabulary: [
      { word: 'cent', definition: 'one hundredth of a dollar; 100 cents = $1.00' },
      { word: 'quarter', definition: 'a coin worth 25 cents' },
      { word: 'dime', definition: 'a coin worth 10 cents' },
      { word: 'change', definition: 'money returned when you pay more than the price' },
    ],
    strategyName: 'Count the biggest coins first',
    teachSteps: [
      'Sort coins by value: quarters (25¢), then dimes (10¢), nickels (5¢), pennies (1¢).',
      'Count the biggest coins first, skip-counting: 25, 50, 75… then add dimes by tens, then pennies by ones.',
      '100 cents trades for 1 dollar, just like 100 hundredths make a whole.',
      'For change, count up from the price to the amount paid — the distance is the change.',
    ],
    workedExamples: [
      {
        title: 'Watch me count coins',
        problem: `How much is ${quarters} quarters, ${dimes} dimes, and ${pennies} pennies?`,
        steps: [
          `Quarters: ${Array.from({ length: quarters }, (_, i) => (i + 1) * 25).join(', ')} cents.`,
          `Add dimes: ${quarters * 25} + ${dimes * 10} = ${quarters * 25 + dimes * 10} cents.`,
          `Add pennies: ${quarters * 25 + dimes * 10} + ${pennies} = ${totalCents} cents = $${(totalCents / 100).toFixed(2)}.`,
        ],
        answer: `$${(totalCents / 100).toFixed(2)}`,
      },
      {
        title: 'Watch me make change',
        problem: `A snack costs $${(totalCents / 100).toFixed(2)}. You pay with $2.00. What is your change?`,
        steps: [
          `Count up from $${(totalCents / 100).toFixed(2)} to $2.00.`,
          `$${(totalCents / 100).toFixed(2)} → $1.00 is ${100 - totalCents} cents, then $1.00 → $2.00 is another $1.00.`,
          `Change: $${((200 - totalCents) / 100).toFixed(2)}.`,
        ],
        answer: `$${((200 - totalCents) / 100).toFixed(2)}`,
      },
    ],
    visual: {
      kind: 'money',
      coins: [
        ...Array.from({ length: quarters }, () => ({ label: '25¢', cents: 25 })),
        ...Array.from({ length: dimes }, () => ({ label: '10¢', cents: 10 })),
        ...Array.from({ length: Math.min(pennies, 5) }, () => ({ label: '1¢', cents: 1 })),
      ],
      caption: `Count biggest first: quarters, then dimes, then pennies — ${totalCents} cents in all.`,
    },
    guided: [
      {
        prompt: 'How much is 3 quarters and 2 dimes?',
        hint: 'Count 25, 50, 75 — then add 10 twice.',
        answer: '95 cents',
        explanation: '75 + 20 = 95 cents.',
      },
      {
        prompt: 'A pencil costs 65¢. You pay with $1.00. How much change?',
        hint: 'Count up from 65 to 100.',
        answer: '35 cents',
        explanation: '65 + 35 = 100, so the change is 35 cents.',
      },
    ],
    mistakes: [
      { mistake: 'Counting coins by how many there are instead of their values.', fix: 'Say each coin’s value out loud as you count: "25, 50, 60, 61…"' },
      { mistake: 'Thinking a dime is worth more than a nickel because… it is smaller?', fix: 'Dime = 10¢ beats nickel = 5¢, even though the nickel is bigger.' },
    ],
    parentTip: 'Hands-on: empty a coin jar and sort/count together, then play store with price tags and real change.',
  };
}

function mathAlgebraData(c: Ctx): LessonDraft {
  const isData = /mean|median|probability|statistics|data|graph|ratio|percent|proportion/.test(c.text);
  if (isData) {
    const values = [c.ri(4, 8), c.ri(6, 10), c.ri(8, 12), c.ri(10, 14)];
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / values.length;
    return {
      hook: `${c.name}, one number can summarize a whole group — like a "typical" score or an average height. Today you learn how data gets squeezed into a single fair-share number.`,
      vocabulary: [
        { word: 'mean (average)', definition: 'add all the values, then divide by how many there are — the fair share' },
        { word: 'median', definition: 'the middle value when numbers are lined up in order' },
        { word: 'data', definition: 'information collected by counting or measuring' },
      ],
      strategyName: 'Fair share: total ÷ count',
      teachSteps: [
        'The mean answers: "If we shared the total equally, how much would each get?"',
        `Add every value first: ${values.join(' + ')} = ${sum}.`,
        `Divide by how many values there are: ${sum} ÷ ${values.length} = ${fmt(mean)}.`,
        'The median is different: line values up in order and take the middle. Mean uses every value; median finds the center.',
      ],
      workedExamples: [
        {
          title: 'Watch me find a mean',
          problem: `Four friends read ${values.join(', ')} pages. What is the mean?`,
          steps: [
            `Total pages: ${values.join(' + ')} = ${sum}.`,
            `Share fairly among ${values.length} friends: ${sum} ÷ ${values.length} = ${fmt(mean)}.`,
            `The mean is ${fmt(mean)} pages.`,
          ],
          answer: `${fmt(mean)} pages`,
        },
        {
          title: 'Watch me find a median',
          problem: `Find the median of ${values.join(', ')}.`,
          steps: [
            `Line them up in order: ${[...values].sort((a, b) => a - b).join(', ')}.`,
            `With ${values.length} values, the middle falls between the two center numbers.`,
            `Average those two center values to get the median.`,
          ],
          answer: fmt(([...values].sort((a, b) => a - b)[1] + [...values].sort((a, b) => a - b)[2]) / 2),
        },
      ],
      visual: { kind: 'barModel', parts: values.length, partLabel: fmt(mean), totalLabel: `total ${sum}`, caption: `The mean shares the total (${sum}) equally into ${values.length} parts of ${fmt(mean)}.` },
      guided: [
        {
          prompt: 'What is the mean of 6, 8, and 10?',
          hint: 'Add them, then divide by 3.',
          answer: '8',
          explanation: '(6 + 8 + 10) ÷ 3 = 24 ÷ 3 = 8.',
        },
        {
          prompt: 'What is the median of 3, 9, 5?',
          hint: 'Line them up in order first: 3, 5, 9.',
          answer: '5',
          explanation: 'The middle value in order is 5.',
        },
      ],
      mistakes: [
        { mistake: 'Dividing by the wrong count.', fix: 'Count the values out loud before dividing — the divisor is how many numbers you added.' },
        { mistake: 'Finding the median without ordering first.', fix: 'Always line values up smallest to largest before picking the middle.' },
      ],
      parentTip: 'Hands-on: track something real for a week — pages read, minutes outside, temperature — and compute the mean together on Friday.',
    };
  }
  const x = c.ri(3, 9);
  const add = c.ri(4, 12);
  const total = x + add;
  const mult = c.ri(2, 6);
  return {
    hook: `${c.name}, algebra is a mystery-box game: a letter hides a number, and your job is to unmask it. The rule of the game is fairness — whatever you do to one side, you must do to the other.`,
    vocabulary: [
      { word: 'variable', definition: 'a letter that stands for a number we do not know yet' },
      { word: 'equation', definition: 'a statement that two things are equal, like x + 5 = 12' },
      { word: 'inverse operation', definition: 'the operation that undoes another — subtraction undoes addition' },
    ],
    strategyName: 'Undo it, keep it balanced',
    teachSteps: [
      'An equation is a balanced scale: both sides weigh the same.',
      'To free the variable, undo what was done to it. Added numbers are undone by subtracting; multiplied numbers are undone by dividing.',
      'Whatever you do to one side, do the exact same to the other side, or the scale tips.',
      'Check by putting your answer back into the original equation. Both sides should match.',
    ],
    workedExamples: [
      {
        title: 'Watch me solve',
        problem: `Solve x + ${add} = ${total}.`,
        steps: [
          `x has ${add} added to it. Undo by subtracting ${add} from both sides.`,
          `x = ${total} − ${add} = ${x}.`,
          `Check: ${x} + ${add} = ${total}. Balanced!`,
        ],
        answer: `x = ${x}`,
      },
      {
        title: 'Watch me undo multiplication',
        problem: `Solve ${mult}x = ${mult * x}.`,
        steps: [
          `${mult}x means ${mult} times x. Undo by dividing both sides by ${mult}.`,
          `x = ${mult * x} ÷ ${mult} = ${x}.`,
          `Check: ${mult} × ${x} = ${mult * x}. Correct.`,
        ],
        answer: `x = ${x}`,
      },
    ],
    visual: { kind: 'barModel', parts: 2, partLabel: 'x', totalLabel: `${total}`, caption: `The bar model: x plus ${add} makes ${total}. Peel off the ${add} to see x alone.` },
    guided: [
      {
        prompt: `Solve x + ${add + 2} = ${total + 5}.`,
        hint: `Undo the + ${add + 2} by subtracting ${add + 2} from both sides.`,
        answer: `x = ${total + 5 - (add + 2)}`,
        explanation: `x = ${total + 5} − ${add + 2} = ${total + 5 - (add + 2)}. Check by adding back.`,
      },
      {
        prompt: `Solve ${mult + 1}x = ${(mult + 1) * 4}.`,
        hint: `Divide both sides by ${mult + 1}.`,
        answer: 'x = 4',
        explanation: `${(mult + 1) * 4} ÷ ${mult + 1} = 4, and ${mult + 1} × 4 = ${(mult + 1) * 4}.`,
      },
    ],
    mistakes: [
      { mistake: 'Doing something to one side only.', fix: 'Picture the balance scale — every move happens on both sides.' },
      { mistake: 'Adding when you should undo with subtraction.', fix: 'Ask: "What was done to x?" Then do the opposite.' },
    ],
    parentTip: 'Hands-on: hide counters in a cup (that is x), put some beside it, and state the total. Let your child "undo" by removing the loose counters to reveal the cup.',
  };
}

function mathWordProblem(c: Ctx): LessonDraft {
  const groups = c.ri(3, 6);
  const each = c.ri(4, 9);
  const extra = c.ri(2, 9);
  const total = groups * each + extra;
  const obj = c.pick(OBJECTS);
  const friend = c.pick(KID_NAMES);
  return {
    hook: `${c.name}, word problems are stories with numbers hiding inside. The trick is not faster calculating — it is figuring out what the story is really asking before you touch the numbers.`,
    vocabulary: [
      { word: 'unknown', definition: 'the thing the problem asks you to find' },
      { word: 'bar model', definition: 'a drawing of bars that shows how quantities fit together' },
      { word: 'estimate', definition: 'a smart guess of about what the answer should be, to check reasonableness' },
    ],
    strategyName: 'Read, draw, plan, solve, check',
    teachSteps: [
      'Read the whole story first. What is happening? What is the question really asking?',
      'Draw a quick bar model or picture of the quantities. Drawing turns words into something you can see.',
      'Decide the operations in order. Equal groups usually mean multiply; sharing means divide; joining means add; comparing or removing means subtract.',
      'Solve step by step, label your answer with units, then check: does the answer make sense in the story?',
    ],
    workedExamples: [
      {
        title: 'Watch me unpack a story',
        problem: `${friend} has ${groups} bags with ${each} ${obj} in each bag, plus ${extra} loose ${obj}. How many ${obj} in all?`,
        steps: [
          `The bags are equal groups: ${groups} × ${each} = ${groups * each} ${obj} in bags.`,
          `Then add the loose ones: ${groups * each} + ${extra} = ${total}.`,
          `Answer with units: ${total} ${obj}. Reasonable? Yes — a bit more than ${groups * each}.`,
        ],
        answer: `${total} ${obj}`,
      },
      {
        title: 'Watch me spot the question',
        problem: `A class of ${groups * each} students splits into teams of ${each}. How many teams are there?`,
        steps: [
          'The story is about splitting into equal groups — that is division.',
          `${groups * each} ÷ ${each} = ${groups}.`,
          `Check with multiplication: ${groups} × ${each} = ${groups * each}. Correct.`,
        ],
        answer: `${groups} teams`,
      },
    ],
    visual: { kind: 'barModel', parts: groups, partLabel: `${each}`, totalLabel: `${groups * each} + ${extra}`, caption: `Bar model: ${groups} equal bars of ${each}, plus a small bar of ${extra} loose ones.` },
    guided: [
      {
        prompt: `${friend} buys ${groups} packs of ${each} pencils and gives away ${extra}. How many pencils are left?`,
        hint: `First find ${groups} × ${each}, then subtract the ${extra} given away.`,
        answer: fmt(groups * each - extra),
        explanation: `${groups} × ${each} = ${groups * each}, and ${groups * each} − ${extra} = ${groups * each - extra} pencils left.`,
      },
      {
        prompt: 'What is the very first thing to do with a word problem?',
        hint: 'Before any calculating…',
        answer: 'Read the story and find what it asks',
        explanation: 'Understanding the story and the question comes before choosing operations.',
      },
    ],
    mistakes: [
      { mistake: 'Grabbing every number and adding them all.', fix: 'Draw the story first — the picture tells you which operation fits.' },
      { mistake: 'Answering without units or a sanity check.', fix: 'Say the answer in story words: "42 marbles." Then ask, "Does that size make sense?"' },
    ],
    parentTip: 'Hands-on: act word problems out with toys or snacks before writing anything. Retelling the story in their own words is the skill — calculation comes second.',
  };
}

/* ===========================================================================
   CONTENT LESSONS (Reading/LA, Science, Social Studies)
   Teach-then-test alignment: each topic carries the exact facts taught in
   the lesson (term, definition, example, non-example). Guided practice and
   workbook questions are generated from these same facts — never cold
   trivia the lesson did not cover.
=========================================================================== */

interface ContentConfig {
  hook: string;
  strategyName: string;
  intro: string[];
  facts: LessonFact[];
  workedExamples: WorkedExample[];
  visualTitle: string;
  visual?: LessonVisualSpec;
  guided: GuidedQuestion[];
  mistakes: { mistake: string; fix: string }[];
  parentTip: string;
  sayItBack?: string;
}

function contentLesson(config: ContentConfig): LessonDraft {
  return {
    hook: config.hook,
    vocabulary: config.facts.slice(0, 4).map((f) => ({ word: f.term, definition: f.definition })),
    facts: config.facts,
    strategyName: config.strategyName,
    teachSteps: [
      ...config.intro,
      ...config.facts.map(
        (f) => `${f.term}: ${f.definition} Example: ${f.example} Not an example: ${f.nonExample}`,
      ),
    ],
    workedExamples: config.workedExamples,
    visual: config.visual ?? {
      kind: 'diagram',
      title: config.visualTitle,
      items: config.facts.slice(0, 6).map((f) => ({ label: f.term, note: f.example })),
      caption: 'Keep this picture in mind — every practice question comes from these facts you just learned.',
    },
    guided: config.guided,
    mistakes: config.mistakes,
    parentTip: config.parentTip,
    sayItBack: config.sayItBack,
  };
}

function fact(term: string, definition: string, example: string, nonExample: string): LessonFact {
  return { term, definition, example, nonExample };
}

/* ------------------------------- Science -------------------------------- */

function scienceLesson(c: Ctx): LessonDraft {
  const t = c.text;
  const has = (...w: string[]) => w.some((x) => t.includes(x));

  if (has('life cycle')) {
    return contentLesson({
      hook: `${c.name}, a tiny seed can become a tall sunflower, and a caterpillar can become a butterfly. Living things grow and change in a pattern called a life cycle — and today you learn the stages in order.`,
      strategyName: 'Follow the stages in order',
      intro: ['A life cycle is the pattern of growth and change a living thing goes through, from beginning to adult, and then it can make new life.'],
      facts: [
        fact('life cycle', 'the stages a living thing goes through as it grows and changes', 'seed → sprout → young plant → adult plant with flowers and new seeds', 'a rock sitting in a garden (it is not alive)'),
        fact('seed', 'the part of a plant that can grow into a new plant', 'a sunflower seed planted in soil', 'a leaf that fell off a tree'),
        fact('sprout (germination)', 'when a seed begins to grow and a tiny root and shoot come out', 'a bean seed splitting open with a small green shoot', 'a fully grown tree'),
        fact('metamorphosis', 'a big change in body form during an animal life cycle', 'egg → caterpillar → chrysalis → butterfly', 'a puppy simply growing bigger'),
        fact('adult stage', 'the grown stage that can reproduce (make babies or seeds)', 'a butterfly laying eggs; a flower making seeds', 'a caterpillar still eating leaves'),
      ],
      workedExamples: [
        {
          title: 'Watch me order a plant life cycle',
          problem: 'Put these in order: adult plant with flowers, seed, sprout, young plant.',
          steps: ['Start where life starts: the seed.', 'The seed sprouts (germination), grows into a young plant, then an adult plant.', 'The adult makes flowers and new seeds, and the cycle begins again.'],
          answer: 'seed → sprout → young plant → adult plant',
        },
        {
          title: 'Watch me order a butterfly life cycle',
          problem: 'What comes after the caterpillar stage?',
          steps: ['Butterfly stages: egg, caterpillar (larva), chrysalis (pupa), adult butterfly.', 'After eating and growing, the caterpillar forms a chrysalis.', 'Inside, its body changes — that big change is metamorphosis.'],
          answer: 'chrysalis (pupa), then adult butterfly',
        },
      ],
      visualTitle: 'Life cycle stages',
      visual: { kind: 'cycle', title: '🦋 Butterfly Life Cycle', stages: [{label:'Egg',icon:'🥚'},{label:'Caterpillar',icon:'🐛'},{label:'Chrysalis',icon:'🛖'},{label:'Butterfly',icon:'🦋'}], caption: '👀 Look at the picture: egg → caterpillar → chrysalis → butterfly, then the butterfly lays eggs and the cycle repeats.' },
      guided: [
        { prompt: 'Which stage comes first in a plant life cycle: sprout or seed?', hint: 'Life starts small and grows.', answer: 'seed', explanation: 'The seed comes first, then it sprouts.' },
        { prompt: 'A caterpillar changing into a butterfly is called what?', hint: 'It is a big change in body form.', answer: 'metamorphosis', explanation: 'Metamorphosis is the big body-form change in the life cycle.' },
      ],
      mistakes: [
        { mistake: 'Thinking the cycle ends with the adult.', fix: 'Adults make seeds or babies, so the cycle starts again — that is why it is called a cycle.' },
        { mistake: 'Mixing up sprout and adult plant.', fix: 'Sprout = just beginning to grow. Adult = fully grown and making seeds.' },
      ],
      parentTip: 'Hands-on: plant bean seeds in a clear cup with a wet paper towel so your child can watch germination day by day and draw each stage.',
    });
  }

  if (has('trait', 'adaptation')) {
    return contentLesson({
      hook: `${c.name}, a duck has webbed feet and a cactus has thick skin that holds water. Those are not accidents — they are traits that help living things survive where they live.`,
      strategyName: 'Trait → how it helps → survive',
      intro: ['Every plant and animal has traits. An adaptation is a trait that helps it survive in its habitat. Always connect the trait to the job it does.'],
      facts: [
        fact('trait', 'a feature or characteristic of a living thing', 'a duck’s webbed feet; a plant’s thick leaves', 'the weather on a Tuesday'),
        fact('adaptation', 'a trait that helps a living thing survive in its habitat', 'a polar bear’s thick white fur keeps it warm and hidden in snow', 'a dog wearing a sweater a person put on it'),
        fact('habitat', 'the place where a plant or animal lives and gets what it needs', 'a pond is a frog’s habitat', 'a picture of a pond in a book'),
        fact('camouflage', 'colors or patterns that help an animal blend in and hide', 'a green frog hiding among green leaves', 'a bright red bird standing out on purpose to be seen'),
        fact('survive', 'to stay alive by getting food, water, shelter, and safety', 'a cactus storing water survives in a dry desert', 'a toy plant on a shelf'),
      ],
      workedExamples: [
        {
          title: 'Watch me connect trait to survival',
          problem: 'How do a duck’s webbed feet help it survive?',
          steps: ['Trait: webbed feet, like little paddles.', 'Job: paddles push water, so the duck swims well.', 'Survival: swimming helps the duck find food and escape danger in its pond habitat.'],
          answer: 'Webbed feet help the duck swim to food and safety',
        },
        {
          title: 'Watch me explain a plant adaptation',
          problem: 'Why does a cactus have a thick, waxy skin?',
          steps: ['Habitat: hot, dry desert with little rain.', 'Trait: thick waxy skin holds water inside.', 'Survival: stored water keeps the cactus alive between rains.'],
          answer: 'It stores water so the cactus survives in the desert',
        },
      ],
      visualTitle: 'Traits that help survival',
      guided: [
        { prompt: 'A green frog blends in with green leaves. What is that adaptation called?', hint: 'Blending in to hide…', answer: 'camouflage', explanation: 'Camouflage helps the frog hide from predators.' },
        { prompt: 'Which is a trait: a bird’s sharp beak, or the tree it sits in?', hint: 'A trait is a feature of the living thing itself.', answer: 'a bird’s sharp beak', explanation: 'The beak is part of the bird — a trait. The tree is part of its habitat.' },
      ],
      mistakes: [
        { mistake: 'Naming a trait without saying how it helps.', fix: 'Always finish the sentence: "This trait helps it survive by…"' },
        { mistake: 'Calling anything in the habitat a trait.', fix: 'Traits belong to the living thing; the habitat is where it lives.' },
      ],
      parentTip: 'Hands-on: on a walk, spot three traits (bark, feathers, shells) and ask "How does that help it survive here?"',
    });
  }

  if (has('food chain', 'food web', 'producer', 'consumer')) {
    return contentLesson({
      hook: `${c.name}, almost every bite of food starts with sunlight. A food chain shows how energy travels from the sun to plants to the animals that eat them — like a relay race.`,
      strategyName: 'Follow the energy arrows',
      intro: ['In a food chain, arrows point in the direction energy moves: from the food to the eater.'],
      facts: [
        fact('producer', 'a living thing that makes its own food, usually a plant using sunlight', 'grass, trees, and algae are producers', 'a rabbit (it must eat plants)'),
        fact('consumer', 'a living thing that gets energy by eating other living things', 'a rabbit eating grass is a consumer', 'grass making food from sunlight'),
        fact('herbivore', 'an animal that eats only plants', 'a rabbit or deer eating leaves', 'a fox hunting rabbits'),
        fact('carnivore', 'an animal that eats other animals', 'a fox or hawk hunting prey', 'a cow grazing on grass'),
        fact('food chain', 'a path showing how energy moves from one living thing to the next', 'grass → rabbit → fox', 'a list of animals with no eating connections'),
        fact('decomposer', 'a living thing that breaks down dead plants and animals', 'fungi and bacteria breaking down a fallen log', 'a hawk catching a mouse'),
      ],
      workedExamples: [
        {
          title: 'Watch me trace a food chain',
          problem: 'Grass is eaten by a grasshopper, which is eaten by a frog. Trace the energy.',
          steps: ['Grass is the producer — it makes food from sunlight.', 'The grasshopper (herbivore) eats the grass; energy moves grass → grasshopper.', 'The frog (carnivore) eats the grasshopper; energy moves grasshopper → frog.'],
          answer: 'grass → grasshopper → frog',
        },
        {
          title: 'Watch me sort producer or consumer',
          problem: 'Is a sunflower a producer or a consumer?',
          steps: ['Does it make its own food? Yes, using sunlight, water, and air.', 'Making its own food makes it a producer.'],
          answer: 'producer',
        },
      ],
      visualTitle: 'Energy movers',
      visual: { kind: 'foodChain', caption: '👀 Look at the picture: sun → grass → rabbit → fox. Arrows point the way energy moves — from the food to the eater.' },
      guided: [
        { prompt: 'In the chain grass → rabbit → fox, which living thing is the producer?', hint: 'The producer makes its own food from sunlight.', answer: 'grass', explanation: 'Grass makes its own food, so it is the producer that starts the chain.' },
        { prompt: 'Is a deer that eats leaves a herbivore or a carnivore?', hint: 'Herb- means plant.', answer: 'herbivore', explanation: 'Herbivores eat only plants.' },
      ],
      mistakes: [
        { mistake: 'Drawing arrows from eater to food.', fix: 'Arrows follow the energy: food → eater.' },
        { mistake: 'Starting a chain with an animal.', fix: 'Chains start with a producer (plant) capturing sunlight.' },
      ],
      parentTip: 'Hands-on: build a chain with drawings or toys — plant, plant-eater, meat-eater — and ask "What happens if the plant disappears?"',
    });
  }

  if (has('water cycle', 'evaporation', 'condensation', 'precipitation')) {
    return contentLesson({
      hook: `${c.name}, the water in your cup might once have been in a dinosaur’s lake. Water travels in a giant loop called the water cycle — today you learn its three big moves.`,
      strategyName: 'Up as vapor, gather as cloud, fall as rain',
      intro: ['The sun powers the water cycle. Water changes form as it moves between land, air, and bodies of water.'],
      facts: [
        fact('evaporation', 'when liquid water heats up and changes into invisible water vapor in the air', 'a puddle slowly disappearing on a sunny day', 'rain falling from a cloud'),
        fact('condensation', 'when water vapor cools and changes back into tiny liquid droplets', 'droplets forming on the outside of a cold glass; clouds forming', 'a puddle drying up'),
        fact('precipitation', 'water falling from clouds to Earth', 'rain, snow, sleet, and hail', 'water vapor rising into the air'),
        fact('collection', 'when fallen water gathers in oceans, lakes, rivers, and underground', 'rain flowing into a stream and then a lake', 'clouds forming in the sky'),
        fact('water vapor', 'water in gas form — invisible, floating in the air', 'the invisible moisture that later forms clouds', 'steam you can see is actually tiny droplets; vapor itself is invisible'),
      ],
      workedExamples: [
        {
          title: 'Watch me trace a raindrop',
          problem: 'A drop in a lake ends up as rain on a mountain. What happened?',
          steps: ['Sun heats the lake: evaporation turns liquid water into vapor.', 'Vapor rises, cools, and condenses into cloud droplets.', 'Droplets grow heavy and fall as precipitation — rain on the mountain.'],
          answer: 'evaporation → condensation → precipitation',
        },
        {
          title: 'Watch me name the change',
          problem: 'Droplets appear on a cold soda can. Which part of the cycle is that?',
          steps: ['Water vapor in warm air touches the cold can.', 'It cools and changes into liquid droplets.', 'Gas becoming liquid is condensation.'],
          answer: 'condensation',
        },
      ],
      visualTitle: 'The water cycle loop',
      visual: { kind: 'cycle', title: '💧 The Water Cycle', stages: [{label:'Evaporation',icon:'☀️'},{label:'Condensation',icon:'☁️'},{label:'Precipitation',icon:'🌧️'},{label:'Collection',icon:'🏞️'}], caption: '👀 Look at the picture: the sun lifts water up (evaporation), clouds form (condensation), rain falls (precipitation), water collects in lakes and rivers — then it repeats.' },
      guided: [
        { prompt: 'A wet sidewalk dries in the sun. Which process is that?', hint: 'Liquid water becoming invisible vapor…', answer: 'evaporation', explanation: 'The sun’s heat evaporates the water into vapor.' },
        { prompt: 'Snow falling from a cloud is which part of the cycle?', hint: 'Water falling to Earth…', answer: 'precipitation', explanation: 'Rain, snow, sleet, and hail are all precipitation.' },
      ],
      mistakes: [
        { mistake: 'Thinking clouds are made of smoke or cotton.', fix: 'Clouds are tiny liquid water droplets formed by condensation.' },
        { mistake: 'Saying evaporated water is "gone".', fix: 'It changed form to vapor — it is still there, just invisible.' },
      ],
      parentTip: 'Hands-on: put a cup of water in the sun and mark the level daily (evaporation), and breathe on a cold mirror to see condensation.',
    });
  }

  if (has('weather', 'climate')) {
    return contentLesson({
      hook: `${c.name}, "It is raining today" and "It rains a lot here every spring" sound similar, but scientists mean two different things. Today you learn weather versus climate.`,
      strategyName: 'Weather is today; climate is the pattern',
      intro: ['Scientists record weather day after day. Patterns over a long time tell the climate of a place.'],
      facts: [
        fact('weather', 'what the air is like outside at a certain time and place', 'rainy and 60 degrees this afternoon', 'the average rainfall over 30 years'),
        fact('climate', 'the pattern of weather in a place over a long time', 'a desert climate is usually hot and dry year after year', 'one snowy day in a warm place'),
        fact('precipitation', 'water falling from the sky — rain, snow, sleet, or hail', 'a thunderstorm dropping rain', 'wind blowing leaves'),
        fact('temperature', 'how hot or cold the air is, measured with a thermometer', '85 degrees on a summer day', 'how fast the wind blows'),
        fact('pattern', 'something that repeats in a way you can notice and predict', 'rain most afternoons in July', 'one random gust of wind'),
      ],
      workedExamples: [
        {
          title: 'Watch me sort weather or climate',
          problem: '"Phoenix is usually hot and dry." Weather or climate?',
          steps: ['"Usually" and "year after year" describe a long-time pattern.', 'Long-time patterns are climate.'],
          answer: 'climate',
        },
        {
          title: 'Watch me use data',
          problem: 'You record rain on 12 of 14 April days, two years in a row. What can you say?',
          steps: ['One rainy day is weather.', 'Rain most days, repeating across years, is a pattern.', 'The pattern suggests a rainy spring climate.'],
          answer: 'A pattern — springs here tend to be rainy (climate)',
        },
      ],
      visualTitle: 'Weather vs. climate',
      guided: [
        { prompt: '"It snowed yesterday" — weather or climate?', hint: 'One day, one time…', answer: 'weather', explanation: 'A single day describes weather.' },
        { prompt: 'Which tool measures temperature?', hint: 'It has a tube that rises when warm.', answer: 'thermometer', explanation: 'A thermometer measures how hot or cold the air is.' },
      ],
      mistakes: [
        { mistake: 'Calling one cold day "climate change" or one hot day proof of climate.', fix: 'Climate needs a long pattern, not a single day.' },
      ],
      parentTip: 'Hands-on: keep a simple weather chart for two weeks — temperature, sky, precipitation — and look for patterns together.',
    });
  }

  if (has('rock', 'soil', 'resource', 'renewable')) {
    return contentLesson({
      hook: `${c.name}, the ground under your feet is full of useful materials — rocks, soil, water, trees. Some refill quickly and some take millions of years. Knowing the difference helps us take care of Earth.`,
      strategyName: 'Can nature refill it in our lifetime?',
      intro: ['Natural resources come from nature. We sort them by whether they can be replaced quickly.'],
      facts: [
        fact('natural resource', 'a material from nature that people use', 'trees, water, soil, and rocks', 'a plastic toy made in a factory'),
        fact('renewable resource', 'a resource nature can replace in a short time', 'trees, sunlight, wind, and water', 'coal and oil'),
        fact('nonrenewable resource', 'a resource that takes millions of years to form and can run out', 'coal, oil, and natural gas', 'sunlight'),
        fact('soil', 'the top layer of Earth made of tiny rock pieces, dead plants/animals, water, and air', 'garden soil where plants grow', 'solid bedrock deep underground'),
        fact('mineral', 'a solid material from Earth with a definite makeup, found in rocks', 'quartz and gold are minerals', 'a wooden stick'),
      ],
      workedExamples: [
        {
          title: 'Watch me sort resources',
          problem: 'Sort: sunlight, coal, trees, oil.',
          steps: ['Ask: can nature refill it soon? Sunlight and trees — yes, renewable.', 'Coal and oil took millions of years to form — nonrenewable.'],
          answer: 'Renewable: sunlight, trees. Nonrenewable: coal, oil.',
        },
        {
          title: 'Watch me describe soil',
          problem: 'Why do plants grow better in soil than on bare rock?',
          steps: ['Soil holds water and nutrients from dead plants and animals.', 'Roots can spread through soil; solid rock gives roots nothing to hold or drink.'],
          answer: 'Soil provides water, nutrients, and room for roots',
        },
      ],
      visualTitle: 'Resources from Earth',
      guided: [
        { prompt: 'Is wind a renewable or nonrenewable resource?', hint: 'Does nature keep making more wind?', answer: 'renewable', explanation: 'Wind is replaced constantly by nature.' },
        { prompt: 'Which is a natural resource: a tree or a plastic chair?', hint: 'Natural resources come from nature.', answer: 'a tree', explanation: 'Trees come from nature; plastic chairs are manufactured.' },
      ],
      mistakes: [
        { mistake: 'Thinking renewable means "never runs out no matter what".', fix: 'Trees are renewable only if we replant and give them time to grow.' },
      ],
      parentTip: 'Hands-on: collect rocks and sort by color, hardness, and texture; dig a small soil sample and look for bits of plants and tiny creatures.',
    });
  }

  if (has('push', 'pull', 'magnet', 'force', 'motion')) {
    return contentLesson({
      hook: `${c.name}, every time something starts moving, stops, or turns, a push or a pull did it. Forces are invisible, but their effects are easy to spot once you know what to look for.`,
      strategyName: 'Find the push or pull, watch the motion change',
      intro: ['A force is a push or a pull. Forces can start motion, stop motion, speed things up, slow them down, or change direction.'],
      facts: [
        fact('force', 'a push or a pull on an object', 'pushing a swing; pulling a wagon', 'an object sitting still with nothing touching it'),
        fact('push', 'a force that moves an object away from you', 'pushing a door open', 'pulling a rope toward you'),
        fact('pull', 'a force that moves an object toward you', 'pulling a sled behind you', 'kicking a ball away'),
        fact('magnet', 'an object that attracts (pulls) iron and some other metals without touching', 'a magnet pulling a paper clip across a table', 'a magnet attracting a wooden block (it does not)'),
        fact('attract and repel', 'magnets attract opposite poles and repel (push away) like poles', 'north pole pulls south pole close; two north poles push apart', 'two north poles sticking together'),
        fact('friction', 'a force that slows moving objects when surfaces rub', 'a ball rolling slower on grass than on smooth floor', 'a ball speeding up on its own'),
      ],
      workedExamples: [
        {
          title: 'Watch me spot the force',
          problem: 'A rolling ball slows down and stops on the carpet. What force acted?',
          steps: ['The ball was moving, then slowed — motion changed, so a force acted.', 'Carpet rubbing against the ball is friction.', 'Friction pulled against the motion until the ball stopped.'],
          answer: 'friction',
        },
        {
          title: 'Watch me predict with magnets',
          problem: 'You push two north poles of magnets toward each other. What happens?',
          steps: ['Like poles repel.', 'North and north are like poles, so they push apart.'],
          answer: 'They repel (push away)',
        },
      ],
      visualTitle: 'Pushes, pulls, and magnets',
      guided: [
        { prompt: 'Kicking a soccer ball is a push or a pull?', hint: 'The ball moves away from your foot.', answer: 'push', explanation: 'A kick pushes the ball away.' },
        { prompt: 'Will a magnet attract a steel paper clip or a rubber eraser?', hint: 'Magnets attract iron and steel.', answer: 'steel paper clip', explanation: 'Paper clips are steel, which magnets attract. Rubber is not attracted.' },
      ],
      mistakes: [
        { mistake: 'Thinking moving objects stop "because they run out of force".', fix: 'Friction (and air) slow them down — a force is at work.' },
        { mistake: 'Thinking magnets attract all metals.', fix: 'Magnets attract iron, steel, nickel, and cobalt — not aluminum or copper.' },
      ],
      parentTip: 'Hands-on: test a fridge magnet on household objects and sort attracted/not attracted; roll a ball on tile vs. carpet to feel friction.',
    });
  }

  if (has('matter', 'solid', 'liquid', 'gas', 'states of')) {
    return contentLesson({
      hook: `${c.name}, ice, water, and steam are the same stuff wearing three different outfits. Matter changes its state when it heats up or cools down — today you learn to sort and predict.`,
      strategyName: 'Keeps its shape? Takes the container’s shape? Spreads out?',
      intro: ['Matter is anything that has mass and takes up space. Most matter around us is a solid, liquid, or gas.'],
      facts: [
        fact('solid', 'matter that keeps its own shape', 'ice, wood, and rock are solids', 'water poured into a cup'),
        fact('liquid', 'matter that flows and takes the shape of its container', 'water, milk, and juice are liquids', 'an ice cube'),
        fact('gas', 'matter that spreads out to fill all the space it can', 'air and water vapor are gases', 'a glass of water'),
        fact('melting', 'when a solid heats up and changes into a liquid', 'ice melting into water in the sun', 'water freezing into ice'),
        fact('freezing', 'when a liquid cools down and changes into a solid', 'water in a freezer becoming ice', 'ice melting on a warm day'),
        fact('evaporation', 'when a liquid heats and changes into a gas', 'a puddle drying up', 'droplets forming on a cold glass (condensation)'),
      ],
      workedExamples: [
        {
          title: 'Watch me sort matter',
          problem: 'Sort: ice cube, juice, air in a balloon.',
          steps: ['Ice keeps its shape: solid.', 'Juice flows and takes the cup’s shape: liquid.', 'Air spreads to fill the balloon: gas.'],
          answer: 'solid, liquid, gas',
        },
        {
          title: 'Watch me predict a change',
          problem: 'What happens to a popsicle left in the sun, and what is the change called?',
          steps: ['The sun adds heat.', 'The solid popsicle becomes liquid.', 'Solid → liquid from heating is melting.'],
          answer: 'It melts (solid to liquid)',
        },
      ],
      visualTitle: 'States of matter',
      guided: [
        { prompt: 'Is steam from a kettle a solid, liquid, or gas?', hint: 'It spreads out into the air.', answer: 'gas', explanation: 'Water vapor/steam is water in gas form.' },
        { prompt: 'Water put in a freezer becomes ice. What is that change called?', hint: 'Liquid cooling into solid…', answer: 'freezing', explanation: 'Freezing is liquid → solid when cooled.' },
      ],
      mistakes: [
        { mistake: 'Calling sand or sugar a liquid because it pours.', fix: 'Each grain is a tiny solid keeping its shape — pouring solids still are solids.' },
        { mistake: 'Thinking melted ice "disappeared".', fix: 'It changed state to liquid water — same matter, new form.' },
      ],
      parentTip: 'Hands-on: freeze water in different-shaped containers, melt ice cubes in sun vs. shade, and time which melts first.',
    });
  }

  if (has('fair test', 'variable', 'hypothesis', 'experiment', 'testable question')) {
    return contentLesson({
      hook: `${c.name}, scientists are like detectives: they ask a question, make a smart guess, and test it fairly. A fair test changes only one thing — otherwise you cannot tell what caused the result.`,
      strategyName: 'Change one thing, keep the rest the same',
      intro: ['A fair test answers a testable question. You change one variable, keep everything else the same, measure, and record.'],
      facts: [
        fact('testable question', 'a question you can answer by doing an experiment and measuring', '"Which paper towel absorbs more water?"', '"Which color is prettiest?" (opinion, cannot measure)'),
        fact('hypothesis', 'a smart guess about what will happen, based on what you know', '"I think the thicker towel will absorb more because it has more layers."', 'a random guess with no reason'),
        fact('variable', 'the one thing you change on purpose in a test', 'changing only the type of paper towel', 'changing the towel, the water amount, and the cup all at once'),
        fact('fair test', 'an experiment where only one variable changes and everything else stays the same', 'same water, same cup, same time — only the towel changes', 'testing one towel with more water than the other'),
        fact('observation', 'information you gather with your senses or tools', 'measuring 50 mL of water absorbed', 'guessing without looking'),
        fact('conclusion', 'what the results show, answering the original question', '"Towel B absorbed more, so my hypothesis was supported."', 'a new unrelated opinion'),
      ],
      workedExamples: [
        {
          title: 'Watch me design a fair test',
          problem: 'Does a ball roll farther on tile or carpet?',
          steps: ['Testable question: which surface lets the ball roll farther?', 'Change one variable: the surface (tile vs. carpet).', 'Keep same: same ball, same ramp height, same release.', 'Measure distance each time and record in a table.'],
          answer: 'Change only the surface; keep ball and ramp the same',
        },
        {
          title: 'Watch me spot an unfair test',
          problem: 'Mia tests plant growth: one plant gets sun + extra water, the other gets shade + little water. Fair?',
          steps: ['Two variables changed: sunlight and water.', 'If one grows taller, Mia cannot tell which change caused it.', 'Fix: give both the same water; change only sunlight.'],
          answer: 'Not fair — two variables changed',
        },
      ],
      visualTitle: 'Fair test steps',
      guided: [
        { prompt: 'In a fair test, how many variables should you change at a time?', hint: 'So you know what caused the result…', answer: 'one', explanation: 'Change one variable; keep everything else the same.' },
        { prompt: 'Which is a testable question: "Which ice cube melts fastest?" or "Which ice cube is cutest?"', hint: 'Testable questions can be measured.', answer: '"Which ice cube melts fastest?"', explanation: 'Melting time can be measured; cuteness is an opinion.' },
      ],
      mistakes: [
        { mistake: 'Changing several things and claiming one caused the result.', fix: 'List everything, circle the one variable, freeze the rest.' },
        { mistake: 'Testing once and declaring a winner.', fix: 'Repeat trials and record results in a table — patterns beat one-offs.' },
      ],
      parentTip: 'Hands-on: race ice cubes in sun vs. shade with same-size cubes; record melt times in a simple table together.',
    });
  }

  if (has('sky', 'sun', 'moon', 'shadow', 'planet', 'solar', 'orbit', 'season')) {
    return contentLesson({
      hook: `${c.name}, the Sun seems to cross the sky, shadows stretch and shrink, and the Moon changes shape. These are patterns — and patterns let us predict what the sky will do next.`,
      strategyName: 'Observe, record, find the pattern',
      intro: ['Earth spins, and that spinning makes the Sun appear to move across the sky each day. The Moon orbits Earth, so its lit shape appears to change over a month.'],
      facts: [
        fact('rotation', 'Earth spinning on its axis, taking about 24 hours (one day)', 'day and night happen because Earth rotates', 'Earth traveling around the Sun (that is revolution)'),
        fact('revolution (orbit)', 'Earth traveling around the Sun, taking about one year', 'seasons change as Earth orbits with a tilted axis', 'Earth spinning in place'),
        fact('shadow', 'a dark shape made when an object blocks light', 'your shadow stretches long in the morning and evening', 'a reflection in a mirror'),
        fact('moon phases', 'the changing shapes of the Moon’s lit part as it orbits Earth', 'crescent, half, and full moon over about a month', 'the Moon actually changing its real shape'),
        fact('pattern', 'something that repeats in a predictable way', 'sunrise each morning; full moon about monthly', 'a single cloudy afternoon'),
      ],
      workedExamples: [
        {
          title: 'Watch me explain shadows',
          problem: 'Why is your shadow long in the morning but short at noon?',
          steps: ['Morning Sun is low, so light hits you at a slant and your shadow stretches out.', 'At noon the Sun is high, so your shadow pools small beneath you.', 'Shadow length follows the Sun’s apparent position — a daily pattern.'],
          answer: 'Low Sun = long shadow; high Sun = short shadow',
        },
        {
          title: 'Watch me predict the Moon',
          problem: 'Tonight is a full moon. About when is the next full moon?',
          steps: ['Moon phases repeat in a cycle of about a month.', 'Full → waning → new → waxing → full again.', 'Expect the next full moon in about 29–30 days.'],
          answer: 'About one month later',
        },
      ],
      visualTitle: 'Patterns in the sky',
      guided: [
        { prompt: 'What causes day and night?', hint: 'Earth spinning…', answer: 'Earth’s rotation', explanation: 'As Earth rotates, places turn toward and away from the Sun.' },
        { prompt: 'When is your shadow shortest: morning, noon, or evening?', hint: 'Think about where the Sun is highest.', answer: 'noon', explanation: 'The high noon Sun makes short shadows.' },
      ],
      mistakes: [
        { mistake: 'Saying the Sun moves around Earth each day.', fix: 'It looks that way because Earth rotates — we are the ones turning.' },
        { mistake: 'Thinking the Moon changes its actual shape.', fix: 'We see different lit parts as the Moon orbits Earth.' },
      ],
      parentTip: 'Hands-on: trace a shadow with chalk morning, noon, and afternoon; sketch the Moon each night for two weeks.',
    });
  }

  if (has('cell', 'biology', 'organism', 'dna', 'genetic', 'evolution', 'ecosystem', 'habitat')) {
    return contentLesson({
      hook: `${c.name}, every living thing — from a bacterium to a blue whale — is built from tiny units called cells and lives connected to other living things. Today you learn the building blocks and the connections.`,
      strategyName: 'Cells build organisms; organisms form ecosystems',
      intro: ['Living things are organized: cells make tissues, tissues make organs, organs make systems, and systems make an organism living in an ecosystem.'],
      facts: [
        fact('cell', 'the smallest unit of life; all living things are made of cells', 'a cheek cell; a leaf cell with chloroplasts', 'a grain of sand'),
        fact('organism', 'a living thing', 'a frog, an oak tree, a bacterium', 'a rock or a robot'),
        fact('ecosystem', 'all the living and nonliving things interacting in an area', 'a pond with fish, plants, water, sunlight, and rocks', 'a single fish alone in a bowl with nothing else'),
        fact('photosynthesis', 'how plants use sunlight, water, and carbon dioxide to make food and release oxygen', 'a leaf making sugar on a sunny day', 'an animal digesting a meal'),
        fact('adaptation', 'a trait that helps an organism survive and reproduce in its environment', 'a giraffe’s long neck reaching high leaves', 'a trait that harms survival'),
        fact('DNA', 'the molecule carrying inherited instructions for building an organism', 'DNA passed from parents to offspring', 'the food an organism ate yesterday'),
      ],
      workedExamples: [
        {
          title: 'Watch me organize life',
          problem: 'Order: organism, cell, organ, tissue.',
          steps: ['Smallest unit first: cell.', 'Similar cells form tissue; tissues form an organ; organs work in an organism.'],
          answer: 'cell → tissue → organ → organism',
        },
        {
          title: 'Watch me trace energy',
          problem: 'Where does a fox’s energy ultimately come from?',
          steps: ['Fox eats rabbit; rabbit ate plants.', 'Plants captured sunlight by photosynthesis.', 'So the fox’s energy traces back to the Sun.'],
          answer: 'Sunlight captured by plants',
        },
      ],
      visualTitle: 'Life’s building blocks',
      guided: [
        { prompt: 'What is the smallest unit of life?', hint: 'All living things are made of these.', answer: 'the cell', explanation: 'Cells are the basic units of all living things.' },
        { prompt: 'During photosynthesis, what gas do plants release?', hint: 'People need it to breathe.', answer: 'oxygen', explanation: 'Plants release oxygen while making food.' },
      ],
      mistakes: [
        { mistake: 'Calling a single animal an ecosystem.', fix: 'An ecosystem includes the whole community plus nonliving parts.' },
      ],
      parentTip: 'Hands-on: look at pond water or onion skin with a magnifier/microscope app; map a backyard ecosystem web together.',
    });
  }

  if (has('chem', 'atom', 'element', 'periodic', 'acid', 'molecule', 'reaction')) {
    return contentLesson({
      hook: `${c.name}, everything around you — water, air, gold, your own body — is built from tiny particles called atoms. Chemistry is the story of how atoms join, separate, and rearrange.`,
      strategyName: 'Atoms join into molecules; reactions rearrange them',
      intro: ['Matter is made of atoms. Atoms of one kind form an element; atoms bonded together form molecules; chemical reactions rearrange atoms into new substances.'],
      facts: [
        fact('atom', 'the smallest unit of an element that keeps its properties', 'a single oxygen atom', 'a water molecule (that is three atoms joined)'),
        fact('element', 'a pure substance made of only one kind of atom', 'gold, oxygen, and carbon are elements', 'water (hydrogen + oxygen)'),
        fact('molecule', 'two or more atoms bonded together', 'H₂O — two hydrogen atoms and one oxygen atom', 'a single helium atom'),
        fact('chemical reaction', 'a change where atoms rearrange to form new substances', 'burning wood producing ash, smoke, and gases', 'ice melting (same substance, new state)'),
        fact('periodic table', 'a chart organizing all known elements by their properties', 'finding oxygen (O) and gold (Au) on the chart', 'a list of compounds like water and salt'),
        fact('acid', 'a substance with a pH below 7, often sour-tasting', 'lemon juice and vinegar are acids', 'soap (a base, pH above 7)'),
      ],
      workedExamples: [
        {
          title: 'Watch me read a formula',
          problem: 'What atoms are in CO₂?',
          steps: ['C stands for carbon: 1 atom.', 'O₂ means two oxygen atoms.', 'Total: 1 carbon + 2 oxygen = 3 atoms in the molecule.'],
          answer: '1 carbon atom and 2 oxygen atoms',
        },
        {
          title: 'Watch me spot a reaction',
          problem: 'Is dissolving sugar in tea a chemical reaction?',
          steps: ['The sugar spreads out but is still sugar — no new substance forms.', 'That is a physical change, not a chemical reaction.', 'Burning the sugar would be chemical: new substances form.'],
          answer: 'No — physical change',
        },
      ],
      visualTitle: 'Atoms to molecules',
      guided: [
        { prompt: 'How many hydrogen atoms are in H₂O?', hint: 'The small number after H tells you.', answer: '2', explanation: 'H₂ means two hydrogen atoms.' },
        { prompt: 'Is gold an element or a molecule?', hint: 'Gold is made of only gold atoms.', answer: 'element', explanation: 'A pure substance of one kind of atom is an element.' },
      ],
      mistakes: [
        { mistake: 'Calling every change a chemical reaction.', fix: 'Ask: did a new substance form? Melting/dissolving usually do not.' },
      ],
      parentTip: 'Hands-on: mix baking soda and vinegar (with supervision) and watch gas bubbles — a new substance (CO₂) forming.',
    });
  }

  if (has('energy', 'wave', 'electric', 'circuit', 'physics', 'light', 'sound', 'heat')) {
    return contentLesson({
      hook: `${c.name}, energy is the ability to make things happen — move, light up, heat up, make sound. It never disappears; it just changes form and moves around.`,
      strategyName: 'Track the energy: where from, what form, where to',
      intro: ['Energy transfers and transforms. A flashlight turns chemical energy in batteries into electrical energy, then light and heat.'],
      facts: [
        fact('energy', 'the ability to cause change or do work', 'a moving ball has kinetic energy', 'a rock’s color'),
        fact('kinetic energy', 'energy of motion', 'a rolling ball, flowing water, wind', 'a book resting on a high shelf (potential energy)'),
        fact('potential energy', 'stored energy ready to be used', 'a stretched rubber band; water behind a dam', 'a ball already rolling downhill'),
        fact('circuit', 'a closed loop path that electricity flows through', 'battery → wire → bulb → wire → battery lights the bulb', 'a wire with a gap (open circuit — no flow)'),
        fact('wave', 'a disturbance that carries energy from place to place', 'sound waves and light waves', 'a still pond with no ripples'),
        fact('conductor', 'a material electricity or heat flows through easily', 'copper wire is a conductor', 'rubber and plastic are insulators'),
      ],
      workedExamples: [
        {
          title: 'Watch me track energy',
          problem: 'A ball rolls down a ramp and knocks over blocks. Track the energy.',
          steps: ['At the top: stored potential energy.', 'Rolling down: potential becomes kinetic (motion).', 'Hitting blocks: kinetic energy transfers to the blocks, moving them.'],
          answer: 'potential → kinetic → transferred to blocks',
        },
        {
          title: 'Watch me fix a circuit',
          problem: 'A bulb in a simple circuit will not light. The wire has a gap. Why?',
          steps: ['Electricity needs a closed loop.', 'The gap makes an open circuit, so current cannot flow.', 'Close the gap (switch) and the bulb lights.'],
          answer: 'Open circuit — no complete path',
        },
      ],
      visualTitle: 'Energy forms',
      guided: [
        { prompt: 'A stretched rubber band holds which kind of energy?', hint: 'Stored and ready…', answer: 'potential energy', explanation: 'Stretched bands store potential energy.' },
        { prompt: 'Is copper wire a conductor or an insulator?', hint: 'Wires are made of it for a reason.', answer: 'conductor', explanation: 'Copper lets electricity flow easily.' },
      ],
      mistakes: [
        { mistake: 'Saying energy is "used up" and gone.', fix: 'Energy changes form (often to heat) — it transfers, it does not vanish.' },
      ],
      parentTip: 'Hands-on: build a simple circuit with a battery, wires, and a small bulb; roll balls down ramps of different heights.',
    });
  }

  // General science fallback with taught facts from the objective.
  return contentLesson({
    hook: `${c.name}, scientists learn by observing carefully, asking questions, and testing ideas. Today’s investigation: ${lowerFirst(c.skill.name)}.`,
    strategyName: 'Observe, question, test, explain',
    intro: [
      c.skill.teaching_objective
        ? `Here is what we are learning to do: ${c.skill.teaching_objective}`
        : `Today we explore ${lowerFirst(c.skill.name)} step by step.`,
      'First learn the key words and facts below — the practice questions only ask about what this lesson teaches.',
    ],
    facts: [
      fact('observation', 'information gathered with senses or measuring tools', 'noticing a plant leaning toward light', 'guessing without looking'),
      fact('evidence', 'observations or measurements that support an explanation', 'recorded measurements in a table', 'an opinion with no data'),
      fact('variable', 'the one thing changed on purpose in a fair test', 'changing only the amount of sunlight', 'changing everything at once'),
      fact('conclusion', 'an explanation based on evidence that answers the question', '"The data show plants grew taller with more light."', 'a guess made before testing'),
    ],
    workedExamples: [
      {
        title: 'Watch me think like a scientist',
        problem: `How would a scientist investigate: ${lowerFirst(c.skill.name)}?`,
        steps: ['Observe carefully and write down what you notice.', 'Ask a testable question and make a hypothesis.', 'Test fairly — change one variable — and record results.', 'Use evidence to state a conclusion.'],
        answer: 'Observe → question → fair test → evidence-based conclusion',
      },
      {
        title: 'Watch me use evidence',
        problem: 'A student says "Plants grow better with music" but has no measurements. What is missing?',
        steps: ['That is a claim without evidence.', 'A fair test with measurements would provide evidence.'],
        answer: 'Evidence from a fair test',
      },
    ],
    visualTitle: 'Science thinking steps',
    guided: [
      { prompt: 'What do we call information gathered with senses or tools?', hint: 'Scientists record these in notebooks.', answer: 'observations', explanation: 'Observations are gathered with senses or measuring tools.' },
      { prompt: 'In a fair test, how many variables change at once?', hint: 'So you know what caused the result.', answer: 'one', explanation: 'Change one variable; keep the rest the same.' },
    ],
    mistakes: [
      { mistake: 'Stating a conclusion before collecting evidence.', fix: 'Data first, conclusion second.' },
    ],
    parentTip: 'Hands-on: keep a simple science notebook — question, guess, what we did, what we saw — for any kitchen-table investigation.',
  });
}

/* ---------------------------- Social Studies ----------------------------- */

function socialLesson(c: Ctx): LessonDraft {
  const t = c.text;
  const has = (...w: string[]) => w.some((x) => t.includes(x));

  if (has('map', 'compass', 'direction', 'symbol', 'geography') && !has('landform')) {
    return contentLesson({
      hook: `${c.name}, a map is a drawing of a place as if you were a bird flying above it. With a compass rose and a map key, you can find anything — like a treasure hunter with a decoder.`,
      strategyName: 'Key first, compass second, then locate',
      intro: ['Maps use symbols instead of real objects, so every map needs a key to decode them and a compass rose for direction.'],
      facts: [
        fact('map key (legend)', 'the box on a map that explains what each symbol means', 'a star symbol meaning "capital city"', 'the title of the map'),
        fact('compass rose', 'a symbol showing cardinal directions: north, south, east, west', 'N at the top, S at the bottom, E right, W left', 'a scale bar showing distance'),
        fact('cardinal directions', 'the four main directions: north, south, east, and west', 'north is opposite south; east is opposite west', 'up and down on a page with no compass'),
        fact('symbol', 'a picture or mark that stands for something real', 'a blue line for a river; a tent picture for a campground', 'the real river itself'),
        fact('scale', 'how map distance compares to real distance', '1 inch on the map = 10 miles in real life', 'the colors used on the map'),
        fact('reading our example map', 'on the Valor Valley picture map, the Blue River winds from the northwest mountains down to Lake Hope in the southwest', 'the thick blue wavy line labeled Blue River', 'the dashed gold road'),
        fact('capital on our example map', 'Valor City, marked with a gold star, is the capital and sits northeast of the Blue River', 'the gold star labeled Valor City, up and to the right of the river', 'Pine Town, the pink dot in the west'),
        fact('directions on our example map', 'Pine Town is west of the river, Sunny Village is in the southeast, and Bridge Town is south of the capital', 'Sunny Village in the bottom-right (southeast) corner', 'the compass rose itself'),
      ],
      workedExamples: [
        {
          title: 'Watch me use a map key',
          problem: 'The key shows a star = capital, a blue line = river. You see a star beside a blue line. What do you know?',
          steps: ['Decode the star: a capital city.', 'Decode the blue line: a river.', 'So the capital city sits beside a river.'],
          answer: 'A capital city by a river',
        },
        {
          title: 'Watch me use directions',
          problem: 'The park is north of the school. Which way do you travel from school to park?',
          steps: ['Find north on the compass rose (usually up).', 'The park is in that direction from the school.', 'Travel north.'],
          answer: 'North',
        },
        {
          title: '👀 Look at the picture — find the river, then the capital',
          problem: 'On the Valor Valley map below, where is the river, and what direction is the capital from the river?',
          steps: [
            'First find the river: follow the thick blue wavy line labeled Blue River, from the mountains down to Lake Hope.',
            'Next check the map key: a gold star means capital city. Find the star — Valor City.',
            'Now use the compass rose: north is up, east is right. Valor City is up and to the right of the river.',
            'Up + right = northeast. The capital is northeast of the river.',
          ],
          answer: 'The capital, Valor City, is northeast of the Blue River',
        },
      ],
      visualTitle: 'Map of Valor Valley',
      visual: { kind: 'map', caption: '👀 Look at the picture: the Blue River winds down to Lake Hope. The gold star is Valor City, the capital — northeast of the river. Pine Town is in the west, Sunny Village in the southeast. Check the map key and compass rose to prove it!' },
      guided: [
        { prompt: '👀 Look at the map picture. What direction is the capital, Valor City, from the Blue River?', hint: 'Find the gold star. It is up (north) and to the right (east) of the river.', answer: 'northeast', explanation: 'Up is north and right is east, so up-and-right is northeast.' },
        { prompt: 'Which direction is opposite of east?', hint: 'Compass rose: N, S, E, W.', answer: 'west', explanation: 'East and west are opposites.' },
      ],
      mistakes: [
        { mistake: 'Guessing symbol meanings instead of checking the key.', fix: 'Key first, every time — symbols differ from map to map.' },
        { mistake: 'Assuming up is always north.', fix: 'Check the compass rose; most maps put north up, but verify.' },
      ],
      parentTip: 'Hands-on: draw a map of your home or yard with a key and compass rose, then hide a "treasure" and give directions to find it.',
    });
  }

  if (has('landform', 'body of water', 'bodies of water')) {
    return contentLesson({
      hook: `${c.name}, Earth’s surface has shapes — mountains that scrape clouds, flat plains, rivers carving valleys. Landforms and bodies of water shape where people live, farm, and travel.`,
      strategyName: 'Name the shape, picture how people use it',
      intro: ['Landforms are natural shapes of the land. Bodies of water are places where water collects.'],
      facts: [
        fact('mountain', 'a tall, steep landform rising high above the land around it', 'the Rocky Mountains', 'a flat grassy plain'),
        fact('plain', 'a large area of flat or gently rolling land', 'the Great Plains, good for farming', 'a deep narrow canyon'),
        fact('valley', 'low land between hills or mountains, often with a river', 'a river valley between two mountain ranges', 'the top of a mountain'),
        fact('island', 'land completely surrounded by water', 'Hawaii is a group of islands', 'a peninsula connected to the mainland'),
        fact('river', 'a flowing stream of fresh water moving toward a lake or ocean', 'the Mississippi River', 'a still pond'),
        fact('ocean', 'one of Earth’s huge saltwater bodies', 'the Pacific Ocean, the largest', 'a small lake'),
        fact('lake', 'a body of water surrounded by land', 'the Great Lakes', 'the open ocean'),
      ],
      workedExamples: [
        {
          title: 'Watch me identify a landform',
          problem: 'Flat land stretching for miles, covered in wheat farms. What landform is it?',
          steps: ['Flat + huge + farming points to a plain.', 'Plains have rich soil and room for farms.'],
          answer: 'plain',
        },
        {
          title: 'Watch me connect land and people',
          problem: 'Why do many cities grow beside rivers?',
          steps: ['Rivers provide drinking water and water for crops.', 'Boats can carry goods along rivers for trade.', 'So people settle where water and transport are easy.'],
          answer: 'Water for living, farming, and trade',
        },
      ],
      visualTitle: 'Landforms and water',
      visual: { kind: 'map', caption: '👀 Look at the picture: mountains in the north, the Blue River carving down to Lake Hope, flat land where the towns sit. Landforms and water decide where people build.' },
      guided: [
        { prompt: 'Land completely surrounded by water is called what?', hint: 'Hawaii is an example.', answer: 'island', explanation: 'An island is land surrounded on all sides by water.' },
        { prompt: 'Which is a body of water: a valley or a lake?', hint: 'One holds water surrounded by land.', answer: 'lake', explanation: 'A lake is water surrounded by land; a valley is low land.' },
      ],
      mistakes: [
        { mistake: 'Calling any high land a mountain.', fix: 'Mountains are tall and steep; hills are smaller and rounder.' },
      ],
      parentTip: 'Hands-on: build landforms with play dough or sand — mountain, valley, island, river — and label each one.',
    });
  }

  if (has('communit', 'urban', 'rural', 'suburban', 'region')) {
    return contentLesson({
      hook: `${c.name}, some people live where buildings tower and buses rush by; others live where fields stretch to the horizon. Communities come in types, and regions are bigger areas that share features.`,
      strategyName: 'How many people? How much space? What is shared?',
      intro: ['Communities are sorted by population and land use. A region is a larger area sharing features like land, climate, or culture.'],
      facts: [
        fact('urban community', 'a city area with many people, buildings, and businesses close together', 'downtown with tall buildings and buses', 'a farm with fields and barns'),
        fact('suburban community', 'a neighborhood area just outside a city, mostly homes', 'houses with yards near a city', 'the center of a big city'),
        fact('rural community', 'a country area with few people, farms, and open land', 'farms, barns, and small towns', 'a crowded city downtown'),
        fact('region', 'a large area that shares common features', 'the Midwest region known for plains and farming', 'a single street'),
        fact('population', 'the number of people living in a place', 'a city population of one million', 'the number of buildings'),
      ],
      workedExamples: [
        {
          title: 'Watch me classify a community',
          problem: 'Houses with yards, a grocery store, 20 minutes from downtown. Urban, suburban, or rural?',
          steps: ['Mostly homes, near a city but not in its center.', 'That matches suburban.'],
          answer: 'suburban',
        },
        {
          title: 'Watch me spot a region',
          problem: 'Why is the Southwest called a region?',
          steps: ['Its states share features: desert land, hot dry climate, similar plants.', 'Shared features over a large area = region.'],
          answer: 'Shared land and climate features',
        },
      ],
      visualTitle: 'Types of communities',
      guided: [
        { prompt: 'A farm area with few people and lots of open land is which type of community?', hint: 'Country area…', answer: 'rural', explanation: 'Rural communities are country areas with farms and open land.' },
        { prompt: 'What word means the number of people in a place?', hint: 'Cities have a large one.', answer: 'population', explanation: 'Population counts the people living in a place.' },
      ],
      mistakes: [
        { mistake: 'Calling every town "urban".', fix: 'Urban means city-dense; small farm towns are rural.' },
      ],
      parentTip: 'Hands-on: on a drive, spot signs of urban/suburban/rural life and talk about how jobs and homes differ.',
    });
  }

  if (has('rule', 'law', 'responsibilit', 'citizen')) {
    return contentLesson({
      hook: `${c.name}, imagine a soccer game with no rules — chaos! Communities make rules and laws so everyone stays safe and treated fairly, and citizens have responsibilities too.`,
      strategyName: 'Rule → who it protects → responsibility',
      intro: ['Rules guide small groups; laws are rules made by government for everyone. Rights come with responsibilities.'],
      facts: [
        fact('rule', 'a guide for behavior in a group, like a classroom or family', '"Raise your hand to speak" is a classroom rule', 'a law passed by Congress'),
        fact('law', 'a rule made by government that everyone must follow, with consequences', 'speed limits and seat-belt laws', 'a family rule about bedtime'),
        fact('responsibility', 'something you are expected to do as a member of a community', 'voting, obeying laws, helping neighbors', 'a right you receive'),
        fact('right', 'a freedom protected for everyone', 'freedom of speech', 'a chore you must do'),
        fact('citizen', 'a member of a community or country with rights and responsibilities', 'a person who votes in local elections', 'a visitor passing through for a day'),
      ],
      workedExamples: [
        {
          title: 'Watch me sort rule or law',
          problem: '"No running in the hallway" at school vs. "Stop at red lights." Which is a law?',
          steps: ['Hallway rule: made by the school for its group — a rule.', 'Red lights: made by government for everyone — a law.'],
          answer: 'Stopping at red lights is a law',
        },
        {
          title: 'Watch me match right and responsibility',
          problem: 'Citizens have the right to vote. What responsibility goes with it?',
          steps: ['Rights let us participate in decisions.', 'The matching responsibility is to vote thoughtfully and accept results peacefully.'],
          answer: 'To vote and participate respectfully',
        },
      ],
      visualTitle: 'Rules, laws, responsibilities',
      guided: [
        { prompt: 'Which is a law: a classroom quiet rule, or a speed limit?', hint: 'Laws are made by government for everyone.', answer: 'speed limit', explanation: 'Speed limits are government laws; classroom rules guide one group.' },
        { prompt: 'Name one citizen responsibility from the lesson.', hint: 'Voting, obeying laws, helping neighbors…', answer: 'voting (or obeying laws / helping neighbors)', explanation: 'Citizens vote, obey laws, and help their community.' },
      ],
      mistakes: [
        { mistake: 'Thinking rights mean doing anything you want.', fix: 'Rights are protected freedoms; responsibilities keep the community fair and safe.' },
      ],
      parentTip: 'Hands-on: write three family rules together and discuss who each rule protects; spot laws at work on a walk (crosswalks, signs).',
    });
  }

  if (has('local government', 'mayor', 'government', 'constitution', 'branch', 'civic')) {
    return contentLesson({
      hook: `${c.name}, who fixes your street, runs the library, and keeps the water clean? Government — and it works at three levels, like three nested teams.`,
      strategyName: 'Local, state, national — who does what?',
      intro: ['The United States government has three levels (local, state, national) and the national government has three branches that balance each other.'],
      facts: [
        fact('local government', 'government for a city or county, led by a mayor and council', 'city police, libraries, local roads, trash pickup', 'the President and Congress'),
        fact('state government', 'government for one state, led by a governor', 'state highways and state laws', 'city trash pickup'),
        fact('national (federal) government', 'government for the whole country, led by the President and Congress', 'the military, money, and national laws', 'a town’s library hours'),
        fact('Constitution', 'the supreme law of the United States, beginning "We the People"', 'it sets up the three branches and protects rights', 'a city rule book'),
        fact('three branches', 'legislative makes laws, executive enforces laws, judicial interprets laws', 'Congress, the President, and the Supreme Court', 'mayor, governor, and President (those are levels)'),
        fact('Bill of Rights', 'the first ten amendments protecting freedoms like speech and religion', 'freedom of speech is in the First Amendment', 'the Preamble introduction'),
      ],
      workedExamples: [
        {
          title: 'Watch me pick the level',
          problem: 'A pothole on your street needs fixing. Which level of government?',
          steps: ['Streets in a town are a city service.', 'City services belong to local government.'],
          answer: 'local government',
        },
        {
          title: 'Watch me match branch to job',
          problem: 'Congress passes a new law. Which branch is acting?',
          steps: ['Making laws is the legislative job.', 'Congress is the legislative branch.'],
          answer: 'legislative branch',
        },
      ],
      visualTitle: 'Levels and branches',
      guided: [
        { prompt: 'Who leads a city’s local government?', hint: 'The lesson named this leader.', answer: 'the mayor', explanation: 'A mayor (with a council) leads local government.' },
        { prompt: 'Which branch interprets laws and decides if they follow the Constitution?', hint: 'The Supreme Court is in this branch.', answer: 'judicial branch', explanation: 'The judicial branch interprets laws.' },
      ],
      mistakes: [
        { mistake: 'Mixing up levels (local/state/national) with branches (legislative/executive/judicial).', fix: 'Levels = how big an area. Branches = what job in national government.' },
      ],
      parentTip: 'Hands-on: visit or look up your town hall/library and list three local services your family uses.',
    });
  }

  if (has('timeline', 'primary source', 'history', 'ancient', 'civilization', 'historical', 'war', 'century')) {
    return contentLesson({
      hook: `${c.name}, historians are time detectives. They line events up on timelines and examine clues left by people who were actually there.`,
      strategyName: 'Order the events, question the source',
      intro: ['History is the story of the past, built from evidence. Timelines show order; sources provide the clues.'],
      facts: [
        fact('timeline', 'a line showing events in the order they happened', 'birth → first day of school → today', 'a map of places'),
        fact('primary source', 'a firsthand account or object from the time being studied', 'a diary, photograph, or letter from the event', 'a textbook written 100 years later'),
        fact('secondary source', 'an account created later by someone who was not there', 'a history book summarizing the Civil War', 'a soldier’s own diary'),
        fact('cause and effect', 'why something happened (cause) and what resulted (effect)', 'heavy rain (cause) → river flooding (effect)', 'two unrelated events'),
        fact('artifact', 'an object made by people in the past', 'an ancient clay pot or arrowhead', 'a modern plastic toy'),
        fact('civilization', 'a society with cities, government, writing, and culture', 'ancient Egypt with pyramids and hieroglyphs', 'a single family campsite'),
      ],
      workedExamples: [
        {
          title: 'Watch me order a timeline',
          problem: 'Order: you start school, you are born, you learn to walk.',
          steps: ['Earliest first: born.', 'Then learn to walk, then start school.'],
          answer: 'born → walk → start school',
        },
        {
          title: 'Watch me judge a source',
          problem: 'A photograph taken during an event vs. a movie made about it 50 years later. Which is primary?',
          steps: ['Primary = firsthand, from the time.', 'The photograph was made then; the movie was made later.'],
          answer: 'the photograph',
        },
      ],
      visualTitle: 'History detective tools',
      guided: [
        { prompt: 'Is a diary written during an event a primary or secondary source?', hint: 'Firsthand, from the time…', answer: 'primary source', explanation: 'Diaries from the time are primary sources.' },
        { prompt: 'What does a timeline show?', hint: 'Events in…', answer: 'events in order', explanation: 'Timelines place events in chronological order.' },
      ],
      mistakes: [
        { mistake: 'Treating every source as equally firsthand.', fix: 'Ask: was the creator there? When was it made?' },
      ],
      parentTip: 'Hands-on: make a family timeline with photos, and examine an old object or photo as a primary source together.',
    });
  }

  if (has('culture', 'tradition')) {
    return contentLesson({
      hook: `${c.name}, every community has special foods, celebrations, stories, and ways of doing things. That shared way of life is culture — and comparing cultures helps us understand and respect each other.`,
      strategyName: 'Compare with respect: same human needs, different traditions',
      intro: ['Culture is learned and shared. Different cultures may meet the same needs — food, celebration, family — in different ways.'],
      facts: [
        fact('culture', 'the shared way of life of a group: food, language, celebrations, beliefs, and customs', 'language, holidays, and foods of a community', 'one person’s favorite color'),
        fact('tradition', 'a custom passed down over time', 'a yearly harvest festival or family recipe', 'something done once by accident'),
        fact('custom', 'a usual way of behaving in a group', 'greeting elders with respect', 'a law with a fine'),
        fact('diversity', 'having many different kinds of people, cultures, or ideas', 'a school where families speak many languages', 'everyone doing everything identically'),
      ],
      workedExamples: [
        {
          title: 'Watch me compare respectfully',
          problem: 'Two cultures celebrate the new year on different dates with different foods. What is the same? What is different?',
          steps: ['Same: both celebrate a new beginning with family and food.', 'Different: the date and the traditional foods.', 'Different does not mean better or worse — just different traditions.'],
          answer: 'Same purpose, different traditions',
        },
        {
          title: 'Watch me spot a tradition',
          problem: 'A family makes grandmother’s soup every winter. Tradition or not?',
          steps: ['It repeats over time and is passed down.', 'That makes it a family tradition.'],
          answer: 'tradition',
        },
      ],
      visualTitle: 'Culture and traditions',
      guided: [
        { prompt: 'A custom passed down over time is called what?', hint: 'Like a yearly festival…', answer: 'tradition', explanation: 'Traditions are customs passed down through generations.' },
        { prompt: 'True or false: different traditions mean one culture is better.', hint: 'Remember: compare with respect.', answer: 'false', explanation: 'Cultures meet needs in different ways; different is not better or worse.' },
      ],
      mistakes: [
        { mistake: 'Judging another culture by your own customs.', fix: 'Ask "What need does this meet? What does it mean to them?"' },
      ],
      parentTip: 'Hands-on: cook or taste a food from another culture and learn the story behind a celebration together.',
    });
  }

  if (has('goods', 'services', 'producer', 'consumer', 'economic', 'scarcity', 'opportunity', 'trade', 'market', 'supply', 'demand', 'budget', 'money')) {
    return contentLesson({
      hook: `${c.name}, every day people make choices with limited money and time. Economics is the study of those choices — what we make, what we buy, and what we give up.`,
      strategyName: 'Goods you touch, services people do; choices have costs',
      intro: ['People produce and consume goods and services. Because resources are limited, every choice means giving something else up.'],
      facts: [
        fact('goods', 'things people make or grow that you can touch', 'bread, shoes, and toys are goods', 'a haircut (that is a service)'),
        fact('services', 'work people do for others', 'a haircut, teaching, and fixing a car are services', 'a loaf of bread'),
        fact('producer', 'a person or business that makes goods or provides services', 'a baker producing bread', 'a shopper buying bread'),
        fact('consumer', 'a person who buys and uses goods and services', 'a family buying groceries', 'the farmer growing the wheat'),
        fact('scarcity', 'not having enough of something for everyone who wants it', 'only 5 tickets left for 20 fans', 'having more than enough for all'),
        fact('opportunity cost', 'what you give up when you make a choice', 'choosing a game means giving up the book you could have bought', 'the price tag alone'),
        fact('need vs. want', 'needs are required to live; wants are nice to have', 'water and shelter are needs; a video game is a want', 'calling a toy a need'),
      ],
      workedExamples: [
        {
          title: 'Watch me sort goods and services',
          problem: 'Sort: a sandwich, a dentist visit, a bicycle, a piano lesson.',
          steps: ['Touch it? Sandwich and bicycle are goods.', 'Someone does work for you? Dentist visit and piano lesson are services.'],
          answer: 'Goods: sandwich, bicycle. Services: dentist, piano lesson.',
        },
        {
          title: 'Watch me find opportunity cost',
          problem: 'You have $10. A game costs $10 and a book costs $10. You buy the game. What is the opportunity cost?',
          steps: ['Choosing the game means your $10 cannot buy the book.', 'What you gave up — the book — is the opportunity cost.'],
          answer: 'the book',
        },
      ],
      visualTitle: 'Economics choices',
      guided: [
        { prompt: 'Is a haircut a good or a service?', hint: 'Can you touch and keep it, or does someone do work?', answer: 'service', explanation: 'A haircut is work done for you — a service.' },
        { prompt: 'A baker making bread is a producer or a consumer?', hint: 'Producers make things.', answer: 'producer', explanation: 'The baker produces the good (bread).' },
      ],
      mistakes: [
        { mistake: 'Calling everything you buy a good.', fix: 'Ask: can I touch/keep it (good) or did someone do work (service)?' },
        { mistake: 'Thinking choices are free if no money changes hands.', fix: 'Time choices have opportunity costs too — an hour gaming is an hour not reading.' },
      ],
      parentTip: 'Hands-on: give a small budget at a store and talk through needs, wants, and what gets given up with each choice.',
    });
  }

  if (has('environment', 'protect', 'pollution', 'recycle')) {
    return contentLesson({
      hook: `${c.name}, people change the environment every day — sometimes harming it, sometimes helping it heal. Today you learn to spot both and choose the helping actions.`,
      strategyName: 'How do people affect it? Harm or help?',
      intro: ['The environment is everything around us: air, water, land, plants, and animals. Human choices affect it.'],
      facts: [
        fact('environment', 'all living and nonliving things around us', 'air, water, soil, plants, and animals in a park', 'only the buildings in a city'),
        fact('pollution', 'harmful materials added to air, water, or land', 'trash in a river; smoke from factories', 'planting trees'),
        fact('recycle', 'to process used materials so they can be made into new things', 'recycling cans, paper, and bottles', 'throwing everything in a landfill'),
        fact('conservation', 'using resources carefully so they last', 'turning off lights; fixing leaks', 'leaving water running'),
        fact('habitat loss', 'when a place living things need is destroyed or damaged', 'cutting down a forest where birds nest', 'planting a garden'),
      ],
      workedExamples: [
        {
          title: 'Watch me sort harm or help',
          problem: 'Sort: littering in a stream, planting trees, recycling cans, wasting water.',
          steps: ['Harm: littering (pollution), wasting water.', 'Help: planting trees (habitat), recycling (conservation).'],
          answer: 'Harm: littering, wasting water. Help: planting, recycling.',
        },
        {
          title: 'Watch me trace an effect',
          problem: 'A forest is cut down. How are animals affected?',
          steps: ['Trees provided homes and food — habitat.', 'Removing them causes habitat loss.', 'Animals must move, adapt, or may not survive.'],
          answer: 'Habitat loss harms the animals',
        },
      ],
      visualTitle: 'People and environment',
      guided: [
        { prompt: 'Trash dumped in a river is an example of what?', hint: 'Harmful materials in water…', answer: 'pollution', explanation: 'Pollution adds harmful materials to the environment.' },
        { prompt: 'Turning off lights to save energy is called what?', hint: 'Using resources carefully…', answer: 'conservation', explanation: 'Conservation means using resources wisely so they last.' },
      ],
      mistakes: [
        { mistake: 'Thinking small actions do not matter.', fix: 'Many small choices add up — for harm or for help.' },
      ],
      parentTip: 'Hands-on: do a mini cleanup walk, sort recycling together, and plant something your child tends.',
    });
  }

  return contentLesson({
    hook: `${c.name}, social studies is the story of people and places — how communities work, how the past shaped today, and how choices affect others. Today: ${lowerFirst(c.skill.name)}.`,
    strategyName: 'People, places, past, choices',
    intro: [
      c.skill.teaching_objective
        ? `Here is what we are learning to do: ${c.skill.teaching_objective}`
        : `Today we explore ${lowerFirst(c.skill.name)} step by step.`,
      'First learn the key words and facts below — practice only asks about what this lesson teaches.',
    ],
    facts: [
      fact('community', 'a group of people living in an area and sharing services', 'a town with schools, stores, and parks', 'a single house alone'),
      fact('citizen', 'a member of a community or country with rights and responsibilities', 'a voter in a local election', 'a visitor passing through'),
      fact('region', 'a large area sharing common features', 'a desert region with hot, dry climate', 'one street'),
      fact('primary source', 'a firsthand account from the time studied', 'a diary or photograph from the event', 'a textbook written later'),
    ],
    workedExamples: [
      {
        title: 'Watch me think like a social scientist',
        problem: `How do we study: ${lowerFirst(c.skill.name)}?`,
        steps: ['Ask who, where, when, and why.', 'Gather evidence: maps, sources, observations.', 'Explain how people and places affect each other.'],
        answer: 'Question, evidence, explanation',
      },
      {
        title: 'Watch me use a source',
        problem: 'A photo from 100 years ago shows your town’s main street. What can it teach?',
        steps: ['It is a primary source — firsthand from that time.', 'Compare buildings, clothes, and transport with today.'],
        answer: 'How the town looked and lived then',
      },
    ],
    visualTitle: 'Social studies tools',
    guided: [
      { prompt: 'A firsthand diary from the time is what kind of source?', hint: 'Primary or secondary?', answer: 'primary source', explanation: 'Firsthand accounts are primary sources.' },
      { prompt: 'What is a region?', hint: 'A large area sharing…', answer: 'a large area sharing common features', explanation: 'Regions share features like land, climate, or culture.' },
    ],
    mistakes: [
      { mistake: 'Memorizing words without connecting them to real places and people.', fix: 'For each term, name a real example near home.' },
    ],
    parentTip: 'Hands-on: walk your community and name services, landmarks, and helpers you see; connect each to a lesson word.',
  });
}

/* --------------------------- Reading / Language Arts ---------------------- */

function elaLesson(c: Ctx): LessonDraft {
  const t = c.text;
  const has = (...w: string[]) => w.some((x) => t.includes(x));

  if (has('phonics', 'phonemic', 'phonological', 'alphabet', 'letter', 'sound', 'rhyme', 'syllable', 'blend', 'vowel', 'print concept', 'foundational')) {
    return contentLesson({
      hook: `${c.name}, letters are secret codes for sounds. Once you know the code, you can unlock almost any word — even one you have never seen before.`,
      strategyName: 'Say the sounds, blend them together',
      intro: ['Reading starts with sounds. Letters and letter teams stand for sounds; blending sounds in order builds words.'],
      facts: [
        fact('phonics', 'using letter-sound matches to read and spell words', 'c-a-t blended makes "cat"', 'memorizing a picture with no letters'),
        fact('blend', 'two consonants together where you hear both sounds', '"fr" in frog; "st" in stop', '"sh" in fish (that is a digraph, one sound)'),
        fact('digraph', 'two letters that make one sound together', '"sh" in fish, "ch" in chair, "th" in thumb', '"fr" in frog (two sounds)'),
        fact('short vowel', 'the quick vowel sound in words like cat, bed, pig, dog, cup', 'the "ih" in pig', 'the long A in rain'),
        fact('long vowel', 'a vowel that says its name, like A in rain or I in bike', 'silent e makes the vowel long in "bike"', 'the short i in "bit"'),
        fact('syllable', 'a word part with one vowel sound; clap for each part', 'ba-na-na has 3 syllables', 'a single letter with no vowel sound'),
        fact('rhyme', 'words ending with the same sound', 'cake and lake rhyme', 'cake and cup'),
      ],
      workedExamples: [
        {
          title: 'Watch me blend a word',
          problem: 'Read the word "frog".',
          steps: ['Sounds: /fr/ blend, short o, /g/.', 'Say them slowly: frr-oo-g.', 'Blend faster: frog!'],
          answer: 'frog',
        },
        {
          title: 'Watch me hear a digraph',
          problem: 'What sound do the letters "sh" make in "fish"?',
          steps: ['S and H together make one sound: "shhh".', 'That two-letters-one-sound team is a digraph.'],
          answer: '/sh/ sound',
        },
      ],
      visualTitle: 'Letter-sound code',
      visual: { kind: 'phonics', word: 'ship', highlight: 'sh', caption: 'The letters s and h team up to make one sound: /sh/. Blend it: sh-i-p → ship.' },
      guided: [
        { prompt: 'Which word rhymes with "cake": lake or cup?', hint: 'Rhymes end with the same sound: -ake.', answer: 'lake', explanation: 'Cake and lake both end in -ake.' },
        { prompt: 'How many syllables are in "banana"? Clap it out.', hint: 'ba-na-na', answer: '3', explanation: 'Banana has 3 syllables: ba-na-na.' },
      ],
      mistakes: [
        { mistake: 'Guessing a word from the first letter only.', fix: 'Sound through the whole word, then blend.' },
        { mistake: 'Calling "sh" two sounds.', fix: 'Digraphs are a team: two letters, one sound.' },
      ],
      parentTip: 'Hands-on: letter tiles or magnetic letters — build a word, change one letter (cat → hat → hot), and read each new word.',
    });
  }

  if (has('main idea', 'key detail', 'comprehension', 'retell', 'inference', 'character', 'story', 'compare two texts', 'informational', 'text feature')) {
    const isInference = has('inference', 'infer');
    const isTextFeatures = has('text feature', 'heading', 'caption', 'glossary');
    return contentLesson({
      hook: `${c.name}, good readers are detectives. They ask: What is this mostly about? What clues prove it? What is the author not saying out loud? Today you practice those detective moves.`,
      strategyName: isInference ? 'Clues + what I know = inference' : isTextFeatures ? 'Use the signposts the author left' : 'Main idea first, details as proof',
      intro: ['Comprehension means understanding what you read — not just saying the words. Strong readers stop, think, and check the text for proof.'],
      facts: [
        fact('main idea', 'what a text is mostly about, in one sentence', '"Bees help flowers grow" for a passage about pollination', 'one small detail like "bees are yellow"'),
        fact('key detail', 'an important fact or event that supports the main idea', '"Bees carry pollen from flower to flower"', 'the page number'),
        fact('inference', 'a smart conclusion using text clues plus what you already know', 'Character slams door + frowns → she is angry', 'copying a sentence word for word'),
        fact('retell', 'telling a story again in order: beginning, middle, end', '"First…, then…, finally…"', 'telling only your favorite part'),
        fact('text features', 'parts that help you find and understand information: headings, captions, diagrams, glossary', 'a heading "How Bees Help" previews the section', 'the story’s characters'),
        fact('setting', 'where and when a story takes place', 'a farm at sunrise', 'the main character’s name'),
      ],
      workedExamples: [
        {
          title: 'Watch me find a main idea',
          problem: 'Passage: "Bees visit flowers for nectar. Pollen sticks to their bodies. When they visit the next flower, pollen rubs off and helps make seeds." Main idea?',
          steps: ['Ask: what is every sentence about? Bees moving pollen.', 'Details (nectar, pollen sticking, seeds) all support that.', 'Main idea: Bees help flowers make seeds by carrying pollen.'],
          answer: 'Bees help flowers make seeds by carrying pollen',
        },
        {
          title: 'Watch me make an inference',
          problem: 'Mia stared at the empty cookie jar, crumbs on her brother’s shirt. What can you infer?',
          steps: ['Clues: empty jar + crumbs on brother.', 'What I know: crumbs come from eating cookies.', 'Inference: her brother ate the cookies.'],
          answer: 'Her brother ate the cookies',
        },
      ],
      visualTitle: 'Reading detective tools',
      visual: { kind: 'storyMap', caption: '👀 Look at the picture: a story map shows characters, setting, beginning, middle, and end. Retelling in this order proves you understood the story.' },
      guided: [
        { prompt: 'A passage tells how frogs jump, swim, and catch flies with sticky tongues. What is it mostly about?', hint: 'What do all the details have in common?', answer: 'how frogs move and eat', explanation: 'Jumping, swimming, and catching flies all describe how frogs move and eat — the main idea.' },
        { prompt: 'Tom shivered and pulled his coat tight. What can you infer about the weather?', hint: 'Clues + what you know about shivering.', answer: 'It is cold', explanation: 'Shivering and tightening a coat are clues that it is cold.' },
      ],
      mistakes: [
        { mistake: 'Choosing a detail as the main idea.', fix: 'Ask: does this cover the WHOLE text, or just one part?' },
        { mistake: 'Inferring with no text clues.', fix: 'Point to the exact words that prove your inference.' },
      ],
      parentTip: 'Hands-on: after any story, ask three questions — What was it mostly about? What clue proves it? What do you infer about a character?',
    });
  }

  if (has('vocabulary', 'context clue', 'prefix', 'suffix', 'synonym', 'antonym', 'word meaning', 'root')) {
    return contentLesson({
      hook: `${c.name}, tricky words leave clues around them, and many words are built from Lego-like parts. Today you learn to crack word meanings two ways: context clues and word parts.`,
      strategyName: 'Clues around it, parts inside it',
      intro: ['When a word is unfamiliar, do not skip it. Look at surrounding words, and break the word into prefix, root, and suffix.'],
      facts: [
        fact('context clues', 'words around an unfamiliar word that hint at its meaning', '"The puppy was famished, so he ate two bowls" — famished means very hungry', 'guessing with no clues'),
        fact('prefix', 'a word part added to the beginning that changes meaning', 'un- means not (unhappy); re- means again (reread)', '-ful at the end (that is a suffix)'),
        fact('suffix', 'a word part added to the end that changes meaning', '-ful means full of (joyful); -less means without (hopeless)', 'un- at the beginning'),
        fact('root word', 'the main part of a word that carries its core meaning', '"happy" in unhappy; "read" in reread', 'the prefix un- alone'),
        fact('synonym', 'a word with the same or nearly same meaning', 'big and huge are synonyms', 'big and small (antonyms)'),
        fact('antonym', 'a word with the opposite meaning', 'hot and cold are antonyms', 'hot and warm (synonyms)'),
      ],
      workedExamples: [
        {
          title: 'Watch me use context clues',
          problem: '"The desert was arid — almost no rain fell all year." What does arid mean?',
          steps: ['Clue after the dash: almost no rain.', 'That explains arid: very dry.', 'Check: "The desert was very dry" makes sense.'],
          answer: 'very dry',
        },
        {
          title: 'Watch me break a word apart',
          problem: 'What does "reread" mean?',
          steps: ['Prefix re- means again.', 'Root "read" means to read.', 'Reread = read again.'],
          answer: 'read again',
        },
      ],
      visualTitle: 'Word-cracking tools',
      guided: [
        { prompt: 'What does "hopeless" mean? (-less means without)', hint: 'Hope + less (without).', answer: 'without hope', explanation: 'Hope + -less (without) = without hope.' },
        { prompt: '"She was elated, smiling and jumping with joy." Elated means…?', hint: 'Clues: smiling, jumping with joy.', answer: 'very happy', explanation: 'The clues show elated means very happy.' },
      ],
      mistakes: [
        { mistake: 'Skipping unknown words and hoping.', fix: 'Stop, hunt for clues, break the word into parts, then reread.' },
        { mistake: 'Mixing up prefix and suffix.', fix: 'Prefix = pre = before (beginning). Suffix = end.' },
      ],
      parentTip: 'Hands-on: word-part cards — un-, re-, -ful, -less plus root words — build and define silly real combinations together.',
    });
  }

  if (has('grammar', 'punctuation', 'capital', 'noun', 'verb', 'adjective', 'sentence', 'plural', 'pronoun', 'language', 'opinion')) {
    return contentLesson({
      hook: `${c.name}, sentences are built like trains: a naming part, an action part, and signals that show where to stop. Grammar is knowing each part’s job.`,
      strategyName: 'Name the parts, check the signals',
      intro: ['Every complete sentence needs a subject and a verb, starts with a capital, and ends with punctuation.'],
      facts: [
        fact('noun', 'a word that names a person, place, thing, or idea', 'teacher, park, dog, happiness', 'run (that is a verb)'),
        fact('verb', 'a word that shows action or being', 'run, jump, is, was', 'table (that is a noun)'),
        fact('adjective', 'a word that describes a noun', 'the fluffy dog; three apples', 'quickly (that describes a verb)'),
        fact('pronoun', 'a word that takes the place of a noun', 'he, she, it, they, we', 'the name "Maria" itself'),
        fact('complete sentence', 'a group of words with a subject and verb that expresses a complete thought', '"The dog barked."', '"The big brown dog." (no verb — fragment)'),
        fact('capitalization & punctuation', 'sentences start with a capital letter and end with . ? or !', '"Where is my hat?"', '"where is my hat" with no capital or mark'),
      ],
      workedExamples: [
        {
          title: 'Watch me label a sentence',
          problem: 'Label: "The fluffy dog ran quickly."',
          steps: ['Noun: dog (thing). Adjective: fluffy (describes dog).', 'Verb: ran (action).', 'Capital T starts it; period ends it. Complete sentence!'],
          answer: 'fluffy = adjective, dog = noun, ran = verb',
        },
        {
          title: 'Watch me fix a fragment',
          problem: 'Fix: "the big brown dog"',
          steps: ['It has a noun but no verb — not a complete thought.', 'Add a verb and signals: "The big brown dog barked."'],
          answer: 'The big brown dog barked.',
        },
      ],
      visualTitle: 'Sentence parts',
      visual: { kind: 'sentence', words: [{ text: 'The', label: 'article' }, { text: 'dog', label: 'noun (subject)' }, { text: 'barked', label: 'verb' }, { text: 'loudly.', label: 'adverb' }], caption: 'Every complete sentence has a naming part (subject) and an action part (verb).' },
      guided: [
        { prompt: 'In "She kicked the ball," which word is the verb?', hint: 'Verbs show action.', answer: 'kicked', explanation: 'Kicked is the action word — the verb.' },
        { prompt: 'Which is a complete sentence: "The tall tree." or "The tall tree swayed."?', hint: 'A complete sentence needs a verb.', answer: '"The tall tree swayed."', explanation: 'Swayed is the verb that completes the thought.' },
      ],
      mistakes: [
        { mistake: 'Calling every describing word an adjective.', fix: 'Adjectives describe nouns; words like "quickly" describe verbs.' },
        { mistake: 'Forgetting end punctuation.', fix: 'Read aloud and listen for the stop — then mark it . ? or !' },
      ],
      parentTip: 'Hands-on: sentence-building cards (nouns, verbs, adjectives in different colors) — build, label, and act out sentences.',
    });
  }

  if (has('writing', 'paragraph', 'narrative', 'essay', 'opinion piece', 'informative', 'argument', 'research', 'presentation', 'rhetoric', 'media', 'literature', 'literary', 'theme', 'poem', 'poetry')) {
    return contentLesson({
      hook: `${c.name}, strong writing is built, not wished into being. Writers plan with a clear main point, support it with details in order, and close by tying it together.`,
      strategyName: 'Topic sentence, details in order, closing',
      intro: ['Whether story, opinion, or report, organized writing follows a shape readers can follow.'],
      facts: [
        fact('topic sentence', 'the sentence that tells the main idea of a paragraph', '"Dogs make great pets."', 'a random detail about one dog'),
        fact('supporting details', 'facts, reasons, or events that prove or explain the main idea', '"Dogs are loyal and love to play."', 'repeating the topic sentence word for word'),
        fact('closing sentence', 'the sentence that wraps up a paragraph and restates the main idea', '"That is why dogs are wonderful companions."', 'introducing a brand-new topic'),
        fact('opinion', 'what someone thinks or feels, supported by reasons', '"Recess should be longer because exercise helps learning."', '"Recess is 20 minutes." (fact)'),
        fact('narrative', 'writing that tells a story with characters, setting, and events in order', 'a story about a lost puppy finding home', 'a list of facts about puppies'),
        fact('theme', 'the lesson or message a story teaches', '"Honesty is the best policy" in a fable', 'the setting of the story'),
      ],
      workedExamples: [
        {
          title: 'Watch me build a paragraph',
          problem: 'Build a paragraph: dogs make great pets.',
          steps: ['Topic sentence: "Dogs make great pets."', 'Details: "They are loyal, they love to play, and they keep us active."', 'Closing: "That is why a dog is a wonderful friend."'],
          answer: 'Topic → details → closing',
        },
        {
          title: 'Watch me support an opinion',
          problem: 'Opinion: "Our class should have a garden." Add a reason with a linking word.',
          steps: ['State the opinion clearly.', 'Add a reason with because: "…because growing vegetables teaches science and healthy eating."'],
          answer: 'Opinion + because + reason',
        },
      ],
      visualTitle: 'Writing structure',
      guided: [
        { prompt: 'Which sentence is a topic sentence: "Dogs make great pets." or "My dog is brown."?', hint: 'The topic sentence covers the whole paragraph.', answer: '"Dogs make great pets."', explanation: 'It states the main idea the paragraph will support.' },
        { prompt: 'Is "Pizza is the best food" a fact or an opinion?', hint: 'Can it be proven true for everyone?', answer: 'opinion', explanation: 'It is what someone thinks — an opinion needing reasons.' },
      ],
      mistakes: [
        { mistake: 'Listing details with no topic sentence.', fix: 'Tell the reader the main idea first, then prove it.' },
        { mistake: 'Opinion with no reasons.', fix: 'Add "because…" reasons a reader can follow.' },
      ],
      parentTip: 'Hands-on: oral rehearsal first — say the paragraph aloud with topic, two details, closing — then write it. Talking builds writing.',
    });
  }

  if (has('fluency', 'sight word')) {
    return contentLesson({
      hook: `${c.name}, fluent reading sounds like talking — smooth, with expression, not robot-like. Sight words are the speedy words you recognize instantly so your brain can focus on meaning.`,
      strategyName: 'Read it like you talk',
      intro: ['Fluency has three parts: accuracy (right words), rate (not too slow or fast), and expression (voice matches meaning).'],
      facts: [
        fact('fluency', 'reading smoothly, accurately, and with expression', 'reading a story aloud like a storyteller', 'reading word… by… word… robotically'),
        fact('sight word', 'a common word recognized instantly without sounding out', 'the, and, said, because', 'a brand-new long word you must decode'),
        fact('expression', 'changing your voice to match punctuation and meaning', 'voice goes up at a question mark', 'flat monotone for every sentence'),
        fact('rereading', 'reading a text again to build smoothness and understanding', 'second read is smoother than the first', 'reading once and never again'),
      ],
      workedExamples: [
        {
          title: 'Watch me read with expression',
          problem: 'Read: "Watch out!" she shouted. "The ball is coming!"',
          steps: ['Exclamation marks signal excitement or warning — raise energy.', 'Quotation marks show speaking — use a character voice.', 'Smooth pace, eyes ahead of voice.'],
          answer: 'Excited, warning tone for the dialogue',
        },
        {
          title: 'Watch me use sight words',
          problem: 'Read: "They said they would come because it was sunny."',
          steps: ['Sight words they, said, because are instant — no sounding out.', 'That frees brainpower for understanding the sentence.'],
          answer: 'Smooth reading using instant sight words',
        },
      ],
      visualTitle: 'Fluent reading',
      guided: [
        { prompt: 'Which word is a sight word: "the" or "elephant"?', hint: 'Sight words are common and instant.', answer: 'the', explanation: '"The" is recognized instantly as a sight word.' },
        { prompt: 'What should your voice do at a question mark?', hint: 'Listen to how questions sound when people talk.', answer: 'go up at the end', explanation: 'Expression means your voice rises for questions.' },
      ],
      mistakes: [
        { mistake: 'Racing so fast that meaning is lost.', fix: 'Fluency is smooth like talking, not fastest wins.' },
      ],
      parentTip: 'Hands-on: echo reading — you read a sentence with expression, your child echoes it; then swap roles with a favorite book.',
    });
  }

  return contentLesson({
    hook: `${c.name}, readers and writers use strategies on purpose. Today’s focus: ${lowerFirst(c.skill.name)}.`,
    strategyName: 'Stop, think, check the text',
    intro: [
      c.skill.teaching_objective
        ? `Here is what we are learning to do: ${c.skill.teaching_objective}`
        : `Today we practice ${lowerFirst(c.skill.name)} step by step.`,
      'Learn the key words first — practice only asks about what this lesson teaches.',
    ],
    facts: [
      fact('main idea', 'what a text is mostly about', '"Bees help flowers" for a pollination passage', 'one tiny detail'),
      fact('key detail', 'an important fact supporting the main idea', '"Bees carry pollen between flowers"', 'the page number'),
      fact('inference', 'a conclusion from text clues plus background knowledge', 'crumbs + empty jar → someone ate the cookies', 'copying a sentence'),
      fact('context clues', 'surrounding words that hint at a word’s meaning', '"famished… ate two bowls" means very hungry', 'guessing with no clues'),
    ],
    workedExamples: [
      {
        title: 'Watch me think while reading',
        problem: 'A passage repeats that exercise keeps hearts strong, with three examples. Main idea?',
        steps: ['Repeated point = main idea.', 'Examples are key details supporting it.'],
        answer: 'Exercise keeps hearts strong',
      },
      {
        title: 'Watch me infer',
        problem: 'Sam grabbed an umbrella and rain boots. What can you infer?',
        steps: ['Clues: umbrella + rain boots.', 'Inference: Sam expects rain.'],
        answer: 'Sam expects rain',
      },
    ],
    visualTitle: 'Reading strategies',
    guided: [
      { prompt: 'What do we call what a text is mostly about?', hint: 'Main…', answer: 'main idea', explanation: 'The main idea is what the text is mostly about.' },
      { prompt: 'Clues plus what you know make an…?', hint: 'A smart conclusion.', answer: 'inference', explanation: 'Inferences combine text clues with background knowledge.' },
    ],
    mistakes: [
      { mistake: 'Reading words without thinking about meaning.', fix: 'Stop after each paragraph: "What did I just learn?"' },
    ],
    parentTip: 'Hands-on: read together daily and ask main idea, clue, and inference questions about real books.',
  });
}

/* ===========================================================================
   Lesson assembly
=========================================================================== */

function mathLesson(c: Ctx): LessonDraft {
  const t = c.text;
  const has = (...w: string[]) => w.some((x) => t.includes(x));
  if (has('word problem')) return mathWordProblem(c);
  if (has('division', 'divide', 'equal sharing', 'quotient')) return mathDivide(c);
  if (has('multiplication', 'multiply', 'equal groups', 'array', 'product')) return mathMultiply(c);
  if (has('fraction')) return mathFraction(c);
  if (has('decimal')) return mathDecimal(c);
  if (has('percent', 'ratio', 'proportion', 'mean', 'median', 'probability', 'statistics', 'data', 'graph')) return mathAlgebraData(c);
  if (has('place value', 'round', 'expanded form', 'compare numbers', 'base ten', 'number sense')) return mathPlaceValue(c);
  if (has('time', 'clock', 'elapsed', 'money', 'coin', 'cents', 'dollar')) return mathTimeMoney(c);
  if (has('area', 'perimeter', 'geometry', 'shape', 'angle', 'quadrilateral', 'triangle', 'circle', 'polygon', 'volume', 'coordinate', 'measurement')) return mathGeometry(c);
  if (has('equation', 'expression', 'algebra', 'variable', 'function', 'linear', 'exponent', 'polynomial')) return mathAlgebraData(c);
  if (has('count')) return mathCounting(c);
  if (has('addition', 'subtraction', 'add and subtract', 'operations', 'pattern')) return mathAddSub(c);
  if (c.grade <= 1) return mathCounting(c);
  if (c.grade <= 3) return mathMultiply(c);
  if (c.grade <= 6) return mathFraction(c);
  return mathAlgebraData(c);
}


/* ------------------------- Expanded courses ------------------------------ */
/* Spelling, electives, and grade-banded courses: facts come from
   courseCatalog.ts (same source as the seed SQL), so practice only asks
   about what the lesson teaches. */

const COURSE_HOOKS: Record<string, string> = {
  Spelling: 'Word detectives, get ready — this week’s spelling pattern is your secret code for writing words correctly.',
  'Computer Science': 'Computers do exactly what we tell them — today you learn how to give the orders.',
  Art: 'Artists see the world differently. Today you train your artist eyes and hands.',
  'Online Safety': 'The internet is a big city — today you learn how to travel it safely and smartly.',
  'Home Economics': 'Real-life skills today: the kind that make a home run well.',
  Health: 'Your body is the only one you get — today you learn how to take care of it.',
  Cybersecurity: 'Defenders wanted: today you learn how the pros protect systems and people.',
  Business: 'Money, customers, and big ideas — today you think like a business owner.',
  Biology: 'Life is amazing at every size, from cells to ecosystems. Let’s zoom in.',
  'Trade Skills': 'Hands-on skills that build the world — safely and well.',
  'Drama & Theater': 'The stage is yours. Today you build the craft behind the performance.',
  Music: 'Music is patterns you can hear. Let’s make some.',
  Spanish: '¡Vamos! Every Spanish word you learn opens a door to millions of people.',
  'Physical Education': 'Time to exercise! Get up, move your body, and have fun — with a parent nearby.',
  'Typing & Keyboarding': 'Fingers on home row — today your keyboard speed and accuracy level up.',
  'Personal Finance': 'Money skills are life skills. Today you learn to make money work for you.',
};


/** Young PE (K-5): exercise first, simple words. Lesson = DO IT steps. */
const PE_ICONS = ['🏃', '🤸', '🦵', '🧘', '⚽', '💃', '🙆', '🚶'];
function peYoungLesson(c: Ctx, course: CourseSkill): LessonDraft {
  const facts = course.facts;
  return contentLesson({
    hook: `${c.name}, time to ${course.grade <= 5 ? 'exercise' : 'work out'}! Today is ${lowerFirst(course.name)}. Stand up, find a clear space, and get ready to move.${course.grade <= 5 ? ' A parent should be nearby.' : ''}`,
    strategyName: 'Warm up, move, cool down',
    intro: [
      `Here is what we are doing today: ${course.objective}`,
      course.grade <= 5 ? '⏱️ Set a timer for 10 minutes. Move a little, rest a little. Drink some water.' : '⏱️ This is a real workout: do each move for the sets/reps shown, rest between sets, and log what you did. Form first, always.',
      'Be safe: clear the floor first, wear shoes that fit or bare feet on carpet, and stop and tell a grown-up if anything hurts.',
      course.grade <= 5 ? 'Look at the picture cards, then do each move. Practice will ask you to check off what you did — no big words, just moving!' : 'Look at the move cards, then do the workout. Practice is your workout log — check off each move and answer simple form questions.',
    ],
    facts,
    workedExamples: [
      {
        title: '🏃 Let’s do it together',
        problem: `How do we start ${lowerFirst(course.name)}?`,
        steps: [
          `First, warm up: march in place and swing your arms for 1 minute.`,
          `Then do this: ${facts[0].term} — ${facts[0].definition}. Try it now: ${facts[0].example}.`,
          `Next: ${facts[1].term} — ${facts[1].definition}. Try it: ${facts[1].example}.`,
          'Rest, breathe slow, and sip some water.',
        ],
        answer: 'Warm up first, then move, then rest',
      },
      {
        title: '✅ Finish strong',
        problem: 'How do we finish exercise time?',
        steps: [
          `${facts[2].term}: ${facts[2].definition}. Do it: ${facts[2].example}.`,
          `${facts[3].term}: ${facts[3].definition}. Do it: ${facts[3].example}.`,
          'Cool down last: walk slow, stretch, and breathe slow. Then check off what you did in practice!',
        ],
        answer: 'Cool down, stretch, breathe slow',
      },
    ],
    visualTitle: course.name,
    visual: {
      kind: 'movement',
      caption: '▶ Watch the example for each move, then copy it — one move at a time. Warm up first, cool down last, parent nearby.',
      steps: facts.map((f, i) => movementStep(PE_ICONS[i % PE_ICONS.length], f.term, f.example)),
    },
    guided: [
      { prompt: `Stand up and try it: ${facts[0].term}. ${facts[0].definition}. Did you do it?`, hint: `Try this: ${facts[0].example}.`, answer: 'Yes — I did it!', explanation: `Great moving! ${facts[0].term}: ${facts[0].definition}.` },
      { prompt: 'What do we do first, before we exercise hard?', hint: 'Easy moves first, so your body is ready.', answer: 'Warm up', explanation: 'Warm up first with easy moves, cool down last with slow moves and stretches.' },
    ],
    mistakes: [
      { mistake: 'Starting with the hardest move right away.', fix: 'Warm up first with easy moves, like marching.' },
      { mistake: 'Going fast and sloppy.', fix: 'Slow and steady is better. Land soft, like a cat.' },
      { mistake: 'Keeping going when something hurts.', fix: 'Stop and tell a grown-up. Rest and drink water.' },
    ],
    parentTip: course.grade <= 5 ? 'Exercise together: clear a space, set a 10-minute timer, do each move card with your child, water nearby. Check off moves in practice together — praise effort, not perfection.' : 'Supervise form and load: clear space, water nearby, stop for sharp pain. Log sets/reps in practice; praise consistency and form over max effort.',
    sayItBack: 'Warm up first, move my body, cool down last!',
  });
}

function courseLesson(c: Ctx, course: CourseSkill): LessonDraft {
  const facts = course.facts;
  const words = course.words;
  const isSpelling = course.subject === 'Spelling' && words && words.length > 0;
  const intro: string[] = [
    `Here is what we are learning: ${course.objective}`,
    'First, learn these key facts. Your practice questions will only ask about what this lesson teaches.',
  ];
  if (isSpelling) {
    intro.push(`This week's word list: ${words.join(', ')}. Study the pattern in each word — say it, spell it out loud, then write it.`);
  }
  if (course.subject === 'Physical Education') {
    intro.push('Safety first: do the movement parts with a parent nearby, warm up gently, and stop if anything hurts.');
  }
  if (course.subject === 'Typing & Keyboarding') {
    intro.push('Sit tall, fingers on home row (ASDF JKL;), eyes on the screen. Accuracy first — speed follows.');
  }
  const workedExamples: WorkedExample[] = isSpelling
    ? [
        {
          title: 'Watch me spell a list word',
          problem: `Spell the word "${words[0]}".`,
          steps: [
            `Say it slowly and listen for the pattern: ${facts[0].term} — ${facts[0].definition}.`,
            `Write it letter by letter: ${words[0].split('').join('-')}.`,
            'Read it back to check it matches the word you heard.',
          ],
          answer: words[0],
        },
        {
          title: 'Watch me check another',
          problem: `Which spelling is correct for "${words[1] ?? words[0]}"?`,
          steps: [
            `Think about the pattern: ${facts[1]?.term ?? facts[0].term} — ${facts[1]?.definition ?? facts[0].definition}.`,
            `The correct spelling is ${words[1] ?? words[0]}.`,
          ],
          answer: words[1] ?? words[0],
        },
      ]
    : [
        {
          title: 'Watch me use the first key fact',
          problem: `What does "${facts[0].term}" mean, and where do we see it?`,
          steps: [
            `${facts[0].term}: ${facts[0].definition}.`,
            `Example: ${facts[0].example}.`,
            `Not an example: ${facts[0].nonExample} — that is how we tell them apart.`,
          ],
          answer: facts[0].definition,
        },
        {
          title: 'Watch me apply it',
          problem: `How would you use "${facts[1].term}" in real life?`,
          steps: [
            `${facts[1].term}: ${facts[1].definition}.`,
            `Example: ${facts[1].example}.`,
            `Watch out: ${facts[1].nonExample} is not ${facts[1].term}.`,
          ],
          answer: facts[1].example,
        },
      ];
  return contentLesson({
    hook: `${c.name}, ${COURSE_HOOKS[course.subject] ?? 'today we learn something new.'} Today’s lesson: ${lowerFirst(course.name)}.`,
    strategyName: isSpelling ? 'See the pattern, say it, spell it, check it' : 'Learn the key facts, see examples, then try it',
    intro,
    facts,
    workedExamples,
    visualTitle: course.name,
    visual: isSpelling
      ? { kind: 'wordTiles', words, caption: '👀 Look at the picture: build every word tile by tile. Study the pattern in each word — practice will ask you to hear and spell these words.' }
      : course.subject === 'Spanish'
        ? { kind: 'sceneLabels', caption: '👀 Mira la foto — look at the picture! Say each Spanish label out loud and point to its picture.' }
        : course.subject === 'Music'
          ? { kind: 'musicStaff', caption: '👀 Look at the picture: notes climb the staff C-D-E-F-G. Higher on the staff means a higher sound.' }
          : course.subject === 'Physical Education'
            ? { kind: 'movement', caption: '▶ Watch the example and move like it: stand tall, jump, land soft, repeat. Warm up first, parent nearby.' }
            : course.subject === 'Typing & Keyboarding'
              ? { kind: 'keyboard', caption: '👀 Look at the picture: gold keys are home row. Left hand A-S-D-F, right hand J-K-L-;. Feel the bumps on F and J without looking.' }
              : undefined,
    guided: isSpelling
      ? [
          { prompt: `Spell the word: ${words[2] ?? words[0]} (say each letter, then check)`, hint: `Pattern reminder: ${facts[0].term} — ${facts[0].definition}.`, answer: words[2] ?? words[0], explanation: `The spelling is ${words[2] ?? words[0]}.` },
          { prompt: `What pattern are we practicing this week?`, hint: 'Look at the key facts.', answer: facts[0].term, explanation: `${facts[0].term}: ${facts[0].definition}.` },
        ]
      : [
          { prompt: `In your own words, what is "${facts[2].term}"?`, hint: `Think of the example: ${facts[2].example}.`, answer: facts[2].definition, explanation: `${facts[2].term}: ${facts[2].definition}.` },
          { prompt: `Give an example of "${facts[3].term}".`, hint: `Not this: ${facts[3].nonExample}.`, answer: facts[3].example, explanation: `Example: ${facts[3].example}.` },
        ],
    mistakes: [
      { mistake: 'Jumping to practice before learning the key facts.', fix: 'Read the facts and examples first — practice only asks about those.' },
      ...(isSpelling
        ? [{ mistake: 'Guessing spellings letter by letter with no pattern.', fix: 'Find the pattern first, then spell by pattern chunks.' }]
        : [{ mistake: `Mixing up ${facts[0].term} with ${facts[1].term}.`, fix: `Compare the examples: ${facts[0].example} vs ${facts[1].example}.` }]),
    ],
    parentTip:
      course.subject === 'Physical Education'
        ? 'Hands-on & supervised: do the movement activity together, warm up first, water nearby, stop if anything hurts.'
        : course.subject === 'Spelling'
          ? `Hands-on: call out this week's words (${words?.join(', ')}) for a mini spelling bee; celebrate pattern-spotting, not just correct letters.`
          : 'Hands-on: connect today’s key facts to something real at home — point out an example together before practice.',
  });
}

function fallbackLesson(c: Ctx): LessonDraft {
  const objective = (c.skill.teaching_objective ?? '').trim();
  return contentLesson({
    hook: `${c.name}, today’s mission is ${lowerFirst(c.skill.name)}. We will learn the key ideas first, watch examples, try some with help, and only then practice on your own.`,
    strategyName: 'Learn it, see it, try it with help, then show it',
    intro: [
      objective
        ? `Here is exactly what we are learning to do: ${objective}`
        : `We are learning to ${lowerFirst(c.skill.name)}.`,
      'First, learn these key words and facts. Your practice questions will only ask about what this lesson teaches.',
    ],
    facts: [
      fact('goal', 'what you are trying to learn or prove', c.skill.mastery_requirement ?? `showing you can ${lowerFirst(c.skill.name)}`, 'guessing without a target'),
      fact('strategy', 'a plan or method for solving a problem', 'drawing a picture before calculating', 'random guessing'),
      fact('evidence', 'proof that shows your thinking or result', 'worked steps and a checked answer', 'an answer with no work'),
      fact('check', 'testing whether an answer makes sense', 'using the opposite operation or rereading', 'assuming the first try is right'),
    ],
    workedExamples: [
      {
        title: 'Watch me approach it',
        problem: `How do we tackle: ${lowerFirst(c.skill.name)}?`,
        steps: [
          objective ? `Start from the goal: ${objective}` : 'Start by stating the goal in your own words.',
          'Choose a strategy and work one example slowly, saying each step.',
          'Check the result and explain why it makes sense.',
        ],
        answer: 'Goal → strategy → worked example → check',
      },
      {
        title: 'Watch me check work',
        problem: 'Why do we check instead of stopping at the first answer?',
        steps: ['First answers can contain small slips.', 'Checking catches slips and builds confidence with evidence.'],
        answer: 'Checking catches mistakes and proves the answer',
      },
    ],
    visualTitle: 'Lesson roadmap',
    guided: [
      { prompt: 'What is a strategy?', hint: 'A plan or method…', answer: 'a plan or method for solving a problem', explanation: 'A strategy is your plan for tackling a problem.' },
      { prompt: 'What should you do after getting an answer?', hint: 'Prove it makes sense.', answer: 'check it', explanation: 'Checking catches slips and provides evidence.' },
    ],
    mistakes: [
      { mistake: 'Jumping to practice before understanding the goal.', fix: 'Say the goal in your own words first.' },
    ],
    parentTip: 'Hands-on: act out or build the idea with household objects before workbook practice; concrete first, abstract second.',
  });
}

/** Generate the full structured lesson for a skill and student. */
export function generateLesson(skill: Skill, studentFirstName: string): Lesson {
  const rng = seededRng(`${skill.skill_code ?? skill.id}:${skill.name}`);
  const c: Ctx = {
    skill,
    name: studentFirstName || 'Student',
    grade: gradeNumber(skill.grade_band),
    text: `${skill.name} ${skill.domain ?? ''} ${skill.teaching_objective ?? ''} ${skill.mastery_requirement ?? ''}`.toLowerCase(),
    rng,
    ri: (min, max) => Math.floor(rng() * (max - min + 1)) + min,
    pick: (items) => items[Math.floor(rng() * items.length)],
  };

  let draft: LessonDraft;
  const course = courseSkillByCode(skill.skill_code);
  if (course) {
    draft = course.subject === 'Physical Education' ? peYoungLesson(c, course) : courseLesson(c, course);
  } else switch (skill.subject) {
    case 'Math':
      draft = mathLesson(c);
      break;
    case 'Science':
      draft = scienceLesson(c);
      break;
    case 'Social Studies':
      draft = socialLesson(c);
      break;
    case 'Reading / Language Arts':
      draft = elaLesson(c);
      break;
    default:
      draft = fallbackLesson(c);
  }

  const facts: LessonFact[] =
    draft.facts && draft.facts.length > 0
      ? draft.facts
      : draft.vocabulary.map((v) => ({
          term: v.word,
          definition: v.definition,
          example: draft.workedExamples[0]?.problem ?? '',
          nonExample: '',
        }));

  const goal = skill.mastery_requirement
    ? `By the end, you will be able to: ${lowerFirst(skill.mastery_requirement.replace(/\.$/, ''))}.`
    : `By the end, you will be able to ${lowerFirst(skill.name)} and explain how you did it.`;

  const sayItBack =
    draft.sayItBack ??
    `${c.name}, say it back in your own words: What did we learn today, and what strategy will you use? Tell your parent like you are the teacher.`;

  const speechParts: string[] = [
    draft.hook,
    `Our strategy is called: ${draft.strategyName}.`,
    'First, the key words.',
    ...draft.vocabulary.map((v) => `${v.word}. ${v.definition}.`),
    ...(facts.length > draft.vocabulary.length
      ? [
          'Now the key facts. Listen carefully, because your practice only asks about these.',
          ...facts.map(
            (f) =>
              `${f.term}: ${f.definition}. Example: ${f.example}.${f.nonExample ? ` Not an example: ${f.nonExample}.` : ''}`,
          ),
        ]
      : []),
    'Here is how it works, step by step.',
    ...draft.teachSteps
      .filter((step) => !facts.some((f) => step.startsWith(`${f.term}:`)))
      .map((s, i) => `Step ${i + 1}. ${s}`),
    ...draft.workedExamples.flatMap((ex) => [
      `${ex.title}. ${ex.problem}`,
      ...ex.steps,
      `So the answer is: ${ex.answer}.`,
    ]),
    `Watch out for these mistakes. ${draft.mistakes.map((m) => `${m.mistake} Instead: ${m.fix}`).join(' ')}`,
    goal,
    sayItBack,
    'When you are ready, try the guided practice with help, then start your workbook practice. You have got this!',
  ];

  return {
    ...draft,
    facts,
    goal,
    sayItBack,
    parentTip: draft.parentTip ?? 'Hands-on first: build or act out the idea with household objects, then move to the workbook.',
    speechText: speechParts.join(' '),
  };
}

/**
 * The exact facts taught for a skill. Practice generation for content
 * subjects draws ONLY from these, guaranteeing teach-then-test alignment.
 */
export function getTaughtFacts(skill: Skill): LessonFact[] {
  return generateLesson(skill, 'Student').facts;
}
