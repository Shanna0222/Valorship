import type { LessonFact } from './lessons';
import type { Subject } from './types';

/* ---------------------------------------------------------------------------
   Expanded course catalog (Shanna's spec, Dec 14 2026):
   - Spelling, Kindergarten–Grade 6
   - Grades 6–9: Computer Science, Art, Online Safety, Home Economics, Health
   - Grades 10–12: Cybersecurity, Business, Biology, Trade Skills

   This file is the single source of truth for the new skills: the seed SQL
   (supabase/seed-courses.sql) is generated from it, and the lesson engine
   looks skills up here by skill_code so every lesson teaches the exact
   facts below and practice questions only ask about taught content.
--------------------------------------------------------------------------- */

export interface CourseSkill {
  code: string;
  subject: Subject;
  grade: number; // 0 = Kindergarten
  gradeBand: string;
  domain: string;
  name: string;
  objective: string;
  mastery: string;
  facts: LessonFact[];
  /** Spelling only: this week's word list. */
  words?: string[];
  sortOrder: number;
}

/** [grade, domain, name, objective, mastery, facts, words?] — facts are
    "term|definition|example|non-example". */
type RawSkill = [number, string, string, string, string, string[], (string | undefined)?];

interface CourseDef {
  subject: Subject;
  prefix: string;
  sortBase: number;
  skills: RawSkill[];
}

function gradeBand(grade: number): string {
  return grade === 0 ? 'Kindergarten' : `Grade ${grade}`;
}

function buildCourse(def: CourseDef): CourseSkill[] {
  const perGrade = new Map<number, number>();
  return def.skills.map((raw, i) => {
    const [grade, domain, name, objective, mastery, facts, words] = raw;
    const seq = (perGrade.get(grade) ?? 0) + 1;
    perGrade.set(grade, seq);
    const gradeLabel = grade === 0 ? 'K' : String(grade);
    return {
      code: `${def.prefix}-${gradeLabel}-${String(seq).padStart(2, '0')}`,
      subject: def.subject,
      grade,
      gradeBand: gradeBand(grade),
      domain,
      name,
      objective,
      mastery,
      facts: facts.map((f) => {
        const [term, definition, example, nonExample] = f.split('|');
        return { term, definition, example, nonExample };
      }),
      words: words ? words.split(' ') : undefined,
      sortOrder: def.sortBase + i + 1,
    };
  });
}

/* ===========================================================================
   SPELLING — Kindergarten to Grade 6 (8 skills per grade, weekly-list style)
=========================================================================== */

const SPELLING: CourseDef = {
  subject: 'Spelling',
  prefix: 'SP',
  sortBase: 1000,
  skills: [
    // Kindergarten
    [0, 'Letters & Sounds', 'Letter sounds a–m', 'Say the sound each letter a–m makes and name a word that starts with it.', 'Give the sound for every letter a–m and spell simple words like cat and map.', [
      'a|the letter a says short a, /a/|apple starts with a|bat starts with b, not a',
      'b|the letter b says /b/|bat starts with b|cat starts with c, not b',
      'c|the letter c says /k/|cat starts with c|dog starts with d, not c',
      'd|the letter d says /d/|dog starts with d|egg starts with e, not d',
      'e|the letter e says short e, /e/|egg starts with e|fish starts with f, not e',
      'f|the letter f says /f/|fish starts with f|goat starts with g, not f',
      'g|the letter g says /g/|goat starts with g|hat starts with h, not g',
      'h|the letter h says /h/|hat starts with h|igloo starts with i, not h',
      'i|the letter i says short i, /i/|igloo starts with i|jam starts with j, not i',
      'j|the letter j says /j/|jam starts with j|kite starts with k, not j',
      'k|the letter k says /k/|kite starts with k|lion starts with l, not k',
      'l|the letter l says /l/|lion starts with l|map starts with m, not l',
      'm|the letter m says /m/|map starts with m|apple starts with a, not m',
    ], 'cat map bat hat jam cab'],
    [0, 'Letters & Sounds', 'Letter sounds n–z', 'Say the sound each letter n–z makes and name a word that starts with it.', 'Give the sound for every letter n–z and spell simple words like pig and sun.', [
      'n|the letter n says /n/|nest starts with n|otter starts with o, not n',
      'o|the letter o says short o, /o/|otter starts with o|pig starts with p, not o',
      'p|the letter p says /p/|pig starts with p|queen starts with q, not p',
      'q|the letter q says /kw/ with u|queen starts with q|red starts with r, not q',
      'r|the letter r says /r/|red starts with r|sun starts with s, not r',
      's|the letter s says /s/|sun starts with s|top starts with t, not s',
      't|the letter t says /t/|top starts with t|umbrella starts with u, not t',
      'u|the letter u says short u, /u/|umbrella starts with u|van starts with v, not u',
      'v|the letter v says /v/|van starts with v|water starts with w, not v',
      'w|the letter w says /w/|water starts with w|box starts with x, not w',
      'x|the letter x says /ks/ at the end of a word|box ends with the letter x|yellow starts with y, not x',
      'y|the letter y says /y/|yellow starts with y|zip starts with z, not y',
      'z|the letter z says /z/|zip starts with z|nest starts with n, not z',
    ], 'pig sun top red zip van'],
    [0, 'CVC Words', 'Short a words', 'Read and spell CVC words with short a, like cat and map.', 'Spell 8 short-a words correctly from dictation.', [
      'short a|the /a/ sound in cat and apple|cat, map, jam|cape with long a',
      'CVC word|consonant-vowel-consonant word|cat and map|cat is CVC, cake is not',
      'word family|words that share the same ending|cat, bat, hat are the -at family|cat, cup, cow',
      'rhyme|words that end with the same sound|cat and hat rhyme|cat and cup',
    ], 'cat bat hat map jam bag'],
    [0, 'CVC Words', 'Short i and short o words', 'Read and spell CVC words with short i and short o.', 'Spell 8 short-i and short-o words correctly from dictation.', [
      'short i|the /i/ sound in pig and igloo|pig, sit, fish|pine with long i',
      'short o|the /o/ sound in top and otter|top, dog, mop|hope with long o',
      'dictation|writing words that someone says out loud|hearing "pig" and writing pig|copying from the board',
      'check your work|read what you wrote to see if it matches|reading p-i-g back as pig|handing it in without looking',
    ], 'pig sit fish top dog mop'],
    [0, 'CVC Words', 'Short u and short e words', 'Read and spell CVC words with short u and short e.', 'Spell 8 short-u and short-e words correctly from dictation.', [
      'short u|the /u/ sound in sun and umbrella|sun, cup, bus|tube with long u',
      'short e|the /e/ sound in red and egg|red, ten, bed|tree with long e',
      'stretch a word|say a word very slowly to hear every sound|sss-uuu-nnn for sun|saying it fast once',
      'tap the sounds|touch a finger for each sound you hear|3 taps for c-u-p|tapping once for the whole word',
    ], 'sun cup bus red ten bed'],
    [0, 'Sight Words', 'Sight words set 1', 'Read and spell the sight words the, and, I, you, my, we.', 'Spell the, and, I, you, my, we from memory.', [
      'sight word|a word you know by heart without sounding out|the and and|a brand-new long word',
      'by heart|remembered so well you do not have to think|spelling "the" instantly|looking it up every time',
      'capital I|the word I is always a capital letter|I can run.|i can run.',
      'word wall|a display of words to use when writing|checking "you" on the word wall|guessing and hoping',
    ], 'the and you my we is'],
    [0, 'Sight Words', 'Sight words set 2', 'Read and spell the sight words see, go, me, do, no, so.', 'Spell see, go, me, do, no, so from memory.', [
      'double vowel|two vowels together, like ee in see|see and bee|sit with one vowel',
      'long o|the o sound that says its name, like in go|go, no, so|top with short o',
      'tricky word|a word that does not follow the usual rules|do sounds like "doo"|cat follows the rules',
      'practice makes permanent|repeating a word helps your brain keep it|writing "see" three times|seeing it once',
    ], 'see go me do no so'],
    [0, 'Word Building', 'Build and change words', 'Change one letter to make a new word, like cat → bat → bag.', 'Build 6 new words by changing one letter at a time.', [
      'change one letter|swap a single letter to make a new word|cat → bat|cat → dog changes everything',
      'beginning letter|the first letter of a word|c in cat|t in cat',
      'ending letter|the last letter of a word|t in cat|c in cat',
      'letter tiles|letter cards you move to build words|building map with tiles|writing with no letters',
    ], 'cat bat bag big pig pin'],
    // Grade 1
    [1, 'Digraphs', 'Digraphs sh and ch', 'Read and spell words with sh and ch, like fish and chip.', 'Spell 8 sh/ch words correctly from dictation.', [
      'digraph|two letters that make one sound|sh in fish|the s and h in "mishap" said separately',
      'sh sound|the /sh/ sound, like asking for quiet|fish, ship, shop|chip with ch',
      'ch sound|the /ch/ sound, like a train|chip, chin, much|ship with sh',
      'one sound, two letters|a digraph is spelled with 2 letters but heard as 1|sh = 1 sound|cat has 3 separate sounds',
    ], 'fish ship shop chip chin much'],
    [1, 'Digraphs', 'Digraphs th and wh', 'Read and spell words with th and wh, like this and when.', 'Spell 8 th/wh words correctly from dictation.', [
      'th sound|the sound in this and thumb, tongue between teeth|this, thumb, bath|top with plain t',
      'wh sound|the /w/ sound spelled wh in question words|when, what, why|went spelled with w',
      'question word|a word that starts a question|what, when, why|cat',
      'tongue position|where your tongue goes to make a sound|tongue out for th|tongue down for t',
    ], 'this thumb bath when what why'],
    [1, 'Blends', 'Beginning blends', 'Read and spell words with blends like bl, cr, and st.', 'Spell 8 blend words correctly from dictation.', [
      'blend|two consonants together where you hear both sounds|bl in blue|sh in ship is a digraph',
      'l-blend|a blend ending in l: bl, cl, fl, gl, pl, sl|blue, clap, flag|brown with r',
      'r-blend|a blend ending in r: br, cr, dr, fr, gr, tr|brown, crab, tree|blue with l',
      's-blend|a blend starting with s: sc, sk, sm, sn, sp, st|stop, swim, star|flag with l',
    ], 'blue clap flag brown crab stop'],
    [1, 'Blends', 'Ending blends', 'Read and spell words ending in nd, nk, st, mp, and lt.', 'Spell 8 ending-blend words correctly from dictation.', [
      'ending blend|two consonants at the end where you hear both|nd in hand|sh at the end of fish',
      'nk ending|the /nk/ sound at the end of pink and think|pink, think, bank|hand with nd',
      'mp ending|the /mp/ sound at the end of jump and camp|jump, camp, lamp|fast with st',
      'hear both sounds|in a blend, neither letter hides|h-a-n-d has 4 sounds|fish has 3 sounds',
    ], 'hand pink think jump fast belt'],
    [1, 'Long Vowels', 'Silent e words (a_e, i_e)', 'Read and spell silent-e words like cake and bike.', 'Spell 8 silent-e words and explain the magic e rule.', [
      'silent e|an e at the end that makes the vowel say its name|cake, bike|cat with short a',
      'long a|a says its name, like in cake|cake, game, rain|cat with short a',
      'long i|i says its name, like in bike|bike, five, time|pig with short i',
      'magic e rule|consonant + e at the end makes the vowel long|cap → cape|cap stays short without e',
    ], 'cake game name bike five time'],
    [1, 'Long Vowels', 'Silent e words (o_e, u_e)', 'Read and spell silent-e words like home and cube.', 'Spell 8 o_e/u_e words correctly from dictation.', [
      'long o|o says its name, like in home|home, nose, rope|top with short o',
      'long u|u says "yoo", like in cube|cube, cute, mule|cup with short u',
      'vowel team|two vowels working together for one sound|oa in boat|o_e is silent e, not a team',
      'compare pairs|cap/cape shows what silent e does|not → note|cat and dog are not a pair',
    ], 'home nose rope cube cute mule'],
    [1, 'Sight Words', 'Sight words grade 1', 'Read and spell said, was, are, have, they, with.', 'Spell said, was, are, have, they, with from memory.', [
      'heart word|a sight word with a tricky part to learn by heart|said — the ai says /e/|cake follows the rules',
      'tricky part|the letters that do not sound as expected|ai in said|sh in fish sounds as expected',
      'sentence spelling|using sight words correctly in sentences|They said yes.|They sed yes.',
      'flash card|a card with a word for quick practice|flipping cards for "was"|a story book',
    ], 'said was are have they with'],
    [1, 'Endings', 'Plural -s and -es', 'Add -s or -es to make words mean more than one.', 'Spell 8 plurals correctly and state the -es rule.', [
      'plural|more than one|dogs, boxes|dog is singular',
      'singular|just one|one cat|two cats',
      '-es rule|add -es after s, x, ch, sh endings|boxes, wishes, buses|dogs just adds -s',
      'hissing ending|endings that hiss: s, x, ch, sh|wish ends with a hiss|dog does not hiss',
    ], 'dogs cats boxes wishes buses foxes'],
    // Grade 2
    [2, 'Vowel Teams', 'Vowel teams ai and ay', 'Spell long-a words with ai in the middle and ay at the end.', 'Spell 8 ai/ay words and state where each goes.', [
      'ai team|ai spells long a in the middle of a word|rain, train, wait|day at the end uses ay',
      'ay team|ay spells long a at the end of a word|day, play, say|rain in the middle uses ai',
      'position rule|where a spelling goes in a word|ay goes last|ai rarely ends a word',
      'long a spellings|a_e, ai, and ay all spell long a|cake, rain, day|cat is short a',
    ], 'rain train wait day play say'],
    [2, 'Vowel Teams', 'Vowel teams ee and ea', 'Spell long-e words with ee and ea.', 'Spell 8 ee/ea words correctly from dictation.', [
      'ee team|ee spells long e|see, tree, feet|bed is short e',
      'ea team|ea often spells long e|eat, read, team|head has short e — a tricky ea',
      'when two vowels go walking|the first vowel talks, the second is silent|ea in eat says e|oi in coin does not follow it',
      'homophone|words that sound alike but spell differently|see and sea|cat and bat',
    ], 'tree feet green eat read team'],
    [2, 'Vowel Teams', 'Vowel teams oa and ow', 'Spell long-o words with oa and ow.', 'Spell 8 oa/ow words and state where each goes.', [
      'oa team|oa spells long o in the middle|boat, road, soap|snow at the end uses ow',
      'ow team|ow can spell long o at the end|snow, grow, low|cow has the ow diphthong sound',
      'diphthong|a vowel sound that glides, like ow in cow|cow, town|boat has a steady long o',
      'same letters, two sounds|ow says /o/ in snow and /ow/ in cow|snow vs cow|ee always says long e',
    ], 'boat road soap snow grow low'],
    [2, 'R-Controlled', 'Bossy r: ar and or', 'Spell words where r changes the vowel: ar and or.', 'Spell 8 ar/or words correctly from dictation.', [
      'r-controlled vowel|a vowel followed by r that changes its sound|car, fork|cat has a plain vowel',
      'bossy r|r is bossy because it bosses the vowel sound|ar in car does not say short a|a in cat is not bossed',
      'ar sound|the /ar/ sound in car and farm|car, farm, star|fork with or',
      'or sound|the /or/ sound in fork and corn|fork, corn, short|car with ar',
    ], 'car farm star fork corn short'],
    [2, 'R-Controlled', 'Bossy r: er, ir, ur', 'Spell words with er, ir, and ur — they often sound the same.', 'Spell 8 er/ir/ur words correctly from dictation.', [
      'er spelling|er spells the /er/ sound|her, fern, sister|bird uses ir',
      'ir spelling|ir spells the /er/ sound|bird, girl, first|her uses er',
      'ur spelling|ur spells the /er/ sound|fur, hurt, turn|fern uses er',
      'same sound, three spellings|er, ir, ur can all say /er/|her, bird, fur|ar and or sound different',
    ], 'her fern sister bird girl fur'],
    [2, 'Endings', 'Adding -ed and -ing', 'Add -ed and -ing to base words, doubling the last letter when needed.', 'Spell 8 -ed/-ing words and state the doubling rule.', [
      'base word|the word before endings are added|jump in jumped|jumped is not the base',
      'suffix|letters added to the end of a word|-ed and -ing|un- goes at the front',
      'doubling rule|short vowel + one consonant: double it before -ed/-ing|hop → hopped|jump → jumped, no doubling',
      'drop the e|words ending in silent e drop it before -ing|make → making|hop has no e to drop',
    ], 'jumped jumping hopped hopping making baking'],
    [2, 'Compound Words', 'Compound words', 'Spell compound words made of two smaller words.', 'Spell 8 compound words and name the two parts.', [
      'compound word|two words joined to make one word|sun + shine = sunshine|cat is one word alone',
      'join without changing|both parts keep their spelling|rain + bow = rainbow|making drops the e',
      'meaning clue|the parts hint at the whole meaning|a rainbow is a bow of rain colors|butterfly is not made of butter',
      'closed compound|written as one word with no space|football|ice cream is open',
    ], 'sunshine rainbow football bedroom cupcake pancake'],
    [2, 'Sight Words', 'Sight words grade 2', 'Spell because, friend, school, people, their, there.', 'Spell because, friend, school, people, their, there from memory.', [
      'their|belongs to them|their house|there is a place',
      'there|in that place|over there|their shows owning',
      'friend|the ie in friend is tricky — "fri-end"|my friend|freind is a common mistake',
      'because|remember: Big Elephants Can Always Understand Small Elephants|because I said so|becuse is missing the a',
    ], 'because friend school people their there'],
    // Grade 3
    [3, 'Prefixes', 'Prefixes un-, re-, dis-', 'Spell words with prefixes un-, re-, and dis- and tell what each means.', 'Spell 8 prefix words and define each prefix.', [
      'prefix|letters added to the front of a word that change its meaning|un- in unhappy|-ing goes at the end',
      'un-|means not or opposite|unhappy, unlock|redo uses re-',
      're-|means again|redo, reread|unhappy uses un-',
      'dis-|means not or apart|dislike, disappear|redo uses re-',
    ], 'unhappy unlock redo reread dislike disappear'],
    [3, 'Suffixes', 'Suffixes -ful, -less, -ly', 'Spell words with -ful, -less, and -ly.', 'Spell 8 suffix words and define each suffix.', [
      '-ful|full of|careful, hopeful|careless means without care',
      '-less|without|careless, fearless|careful means full of care',
      '-ly|in a certain way — makes adverbs|quickly, slowly|quick is an adjective',
      'one l in -ful|the suffix -ful has only one l|careful|carefull is wrong',
    ], 'careful hopeful careless fearless quickly slowly'],
    [3, 'Syllables', 'Closed and open syllables', 'Divide words into syllables and tell closed from open.', 'Divide 8 words into syllables correctly.', [
      'syllable|a beat in a word with one vowel sound|rab-bit has 2|cat has 1',
      'closed syllable|ends in a consonant, vowel is short|rab- in rabbit|ti- in tiger is open',
      'open syllable|ends in a vowel, vowel is long|ti- in tiger|rab- in rabbit is closed',
      'clap the beats|clap once per syllable to count them|2 claps for rabbit|1 clap for cat',
    ], 'rabbit tiger picnic music napkin robot'],
    [3, 'Plurals', 'Plurals: y to i, f to v', 'Spell plurals that change y to i or f to v.', 'Spell 8 changed plurals and state both rules.', [
      'y to i rule|consonant + y: change y to i and add -es|baby → babies|day → days keeps the y',
      'f to v rule|some f words change to v and add -es|leaf → leaves|roof → roofs keeps the f',
      'irregular plural|a plural that breaks the rules|child → children|dogs follows the rule',
      'same singular and plural|some words do not change|one deer, two deer|one dog, two dogs',
    ], 'babies cities parties leaves wolves lives'],
    [3, 'Homophones', 'Homophones to/too/two, your/you’re', 'Choose and spell the right homophone in sentences.', 'Use to, too, two, your, you’re correctly in 8 sentences.', [
      'to|toward or before a verb|go to school|too means also',
      'too|also, or more than enough|me too, too hot|two is the number',
      'two|the number 2|two dogs|to school is direction',
      'you’re|short for you are|you’re right|your shows owning',
    ], 'to too two your there their'],
    [3, 'Vowel Patterns', 'Long i: igh, y, ie', 'Spell long-i words with igh, y, and ie.', 'Spell 8 long-i words correctly from dictation.', [
      'igh team|igh spells long i|night, light, high|bike uses silent e',
      'y as long i|y at the end can say long i|my, fly, try|happy y says long e',
      'ie team|ie can spell long i|pie, tie, lie|field ie says long e',
      'silent letters|letters you see but do not hear|gh in night|every letter in cat is heard',
    ], 'night light high fly try pie'],
    [3, 'Contractions', 'Contractions', 'Spell contractions and tell which two words they join.', 'Spell 8 contractions with apostrophes in the right place.', [
      'contraction|two words squeezed into one with an apostrophe|do not → don’t|cannot stays one word',
      'apostrophe|the mark showing letters are missing|don’t is missing the o|dogs plural has no apostrophe',
      'n’t|short for not|can’t, won’t, isn’t|o’clock is not n’t',
      'won’t|will not squeezed — the spelling changes|won’t|willn’t is wrong',
    ], 'don’t can’t won’t isn’t I’m we’re'],
    [3, 'Sight Words', 'Sight words grade 3', 'Spell through, enough, thought, answer, island, Wednesday.', 'Spell through, enough, thought, answer, island, Wednesday from memory.', [
      'silent w|the w in answer is not heard|answer|winter w is heard',
      'silent s|the s in island is not heard|island|inside s is heard',
      'ough pattern|ough has many sounds|through, thought, enough|ough never sounds the same twice here',
      'Wednesday|say "Wed-nes-day" to remember the spelling|Wednesday|Wensday is wrong',
    ], 'through enough thought answer island Wednesday'],
    // Grade 4
    [4, 'Prefixes', 'Prefixes pre-, mis-, mid-', 'Spell words with pre-, mis-, and mid- and define each.', 'Spell 8 prefix words and define each prefix.', [
      'pre-|means before|preview, preheat|misspell uses mis-',
      'mis-|means wrong or badly|misspell, mistake|preview uses pre-',
      'mid-|means middle|midnight, midday|misplace uses mis-',
      'double letter at the join|mis + spell = misspell keeps both s letters|misspell|mispell drops one s',
    ], 'preview preheat misspell mistake midnight midday'],
    [4, 'Suffixes', 'Suffixes -er, -est, -ness, -ment', 'Spell comparison and noun suffixes.', 'Spell 8 suffix words correctly from dictation.', [
      '-er|more, for comparing two|taller, faster|tallest compares three or more',
      '-est|most, for comparing three or more|tallest|taller compares two',
      '-ness|turns an adjective into a noun|kindness, darkness|kind is the adjective',
      '-ment|turns a verb into a noun|enjoyment, payment|enjoy is the verb',
    ], 'taller tallest kindness darkness enjoyment payment'],
    [4, 'Syllables', 'Vowel-consonant-e and r-controlled syllables', 'Divide and spell multisyllable words by syllable type.', 'Divide and spell 8 multisyllable words.', [
      'VCe syllable|vowel-consonant-e with a long vowel|in-vite|pic-nic is closed',
      'r-controlled syllable|a vowel + r syllable|gar-den|ti-ger second syllable is r-controlled too',
      'schwa|the lazy /uh/ vowel sound in unstressed syllables|a in about|a in cat is clear',
      'stressed syllable|the syllable said louder|GAR-den|gar-DEN is wrong stress',
    ], 'invite garden picnic supper complete picture'],
    [4, 'Word Roots', 'Greek and Latin roots 1', 'Spell words built on roots port, dict, scrib, and spect.', 'Spell 8 root words and define each root.', [
      'root|the core part of a word that carries meaning|port in transport|-er is a suffix',
      'port|means carry|transport, portable|dict means say',
      'dict|means say|dictate, predict|scrib means write',
      'scrib/script|means write|describe, inscription|spect means look',
    ], 'transport portable dictate predict describe inspect'],
    [4, 'Homophones', 'Homophones: principal/principle, capital/capitol', 'Choose the right spelling for sound-alike words.', 'Use 8 homophone pairs correctly in sentences.', [
      'principal|the head of a school — your pal|the principal’s office|principle is a rule',
      'principle|a rule or belief|a principle of fairness|principal runs the school',
      'capital|a capital city or capital letter|the capital of Arkansas|capitol is the building',
      'capitol|the building where lawmakers meet|the state capitol|capital is the city',
    ], 'principal principle capital capitol weather whether'],
    [4, 'Spelling Rules', 'i before e rule', 'Apply i before e except after c, and know the exceptions.', 'Spell 8 ie/ei words and state the rule.', [
      'i before e|i usually comes before e|believe, field|receive is after c',
      'except after c|after c, e comes before i|receive, ceiling|believe has no c',
      'sounding like a|when it sounds like a, ei is the way|neighbor, weigh|field sounds like e',
      'exceptions|some words break the rule|weird, seize|science follows after c',
    ], 'believe field receive ceiling neighbor weigh'],
    [4, 'Endings', 'Adding -ous, -ious, -eous', 'Spell adjectives ending in -ous.', 'Spell 8 -ous words correctly from dictation.', [
      '-ous|means full of|famous, dangerous|fame is the base word',
      'drop the e|fame + ous = famous|famous|fameous keeps the e wrongly',
      '-ious|after some bases|curious, serious|dangerous uses -ous',
      'y to i before -ous|fury → furious|furious|furyous is wrong',
    ], 'famous dangerous curious serious furious nervous'],
    [4, 'Sight Words', 'Sight words grade 4', 'Spell rhythm, queue, necessary, embarrass, occasion, definite.', 'Spell rhythm, queue, necessary, embarrass, occasion, definite from memory.', [
      'rhythm|no regular vowel — y does the job|rhythm|rythm is wrong',
      'queue|only the q is really heard|queue|cue is a different word',
      'necessary|one collar (c), two sleeves (s)|necessary|neccessary doubles the c',
      'embarrass|double r and double s|embarrass|embarass misses letters',
    ], 'rhythm queue necessary embarrass occasion definite'],
    // Grade 5
    [5, 'Prefixes', 'Prefixes inter-, trans-, sub-, super-', 'Spell and define words with inter-, trans-, sub-, super-.', 'Spell 8 prefix words and define each prefix.', [
      'inter-|means between or among|international, interact|subway uses sub-',
      'trans-|means across|transport, translate|interact uses inter-',
      'sub-|means under or below|subway, submarine|supervise uses super-',
      'super-|means above or beyond|supervise, superstar|submarine uses sub-',
    ], 'international interact transport translate subway supervise'],
    [5, 'Suffixes', 'Suffixes -able and -ible', 'Choose -able or -ible endings.', 'Spell 8 -able/-ible words and state the guideline.', [
      '-able|usually after a complete base word|comfortable, readable|visible uses -ible',
      '-ible|usually after an incomplete root|visible, possible|readable uses -able',
      'drop e before -able|love → lovable|lovable|loveable is also seen but lovable is standard',
      'keep e to protect sound|notice → noticeable keeps the e|noticeable|noticable changes the c sound',
    ], 'comfortable readable visible possible lovable noticeable'],
    [5, 'Word Roots', 'Greek and Latin roots 2', 'Spell words built on geo, bio, therm, and chron.', 'Spell 8 root words and define each root.', [
      'geo|means earth|geography, geology|bio means life',
      'bio|means life|biology, biography|therm means heat',
      'therm|means heat|thermometer, thermal|chron means time',
      'chron|means time|chronology, chronic|geo means earth',
    ], 'geography geology biology biography thermometer chronology'],
    [5, 'Spelling Rules', 'Doubling in multisyllable words', 'Double the final consonant when the last syllable is stressed.', 'Spell 8 doubled words and state the stress rule.', [
      'stressed last syllable|double when the stress is on the final syllable|begin → beginning|visit → visiting, stress is first',
      'beginning|double n because be-GIN is stressed|beginning|begining drops an n',
      'preferred|double r because pre-FER is stressed|preferred|prefered drops an r',
      'traveling|no double in American spelling — TRA-vel stress first|traveling|travelling is British',
    ], 'beginning preferred occurring visiting traveling admitted'],
    [5, 'Homophones', 'Homophones: affect/effect, farther/further', 'Choose affect/effect and other tricky pairs.', 'Use 8 tricky pairs correctly in sentences.', [
      'affect|usually a verb — to influence|the rain affected the game|effect is the result',
      'effect|usually a noun — the result|the effect was a delay|affect is the action',
      'farther|physical distance|farther down the road|further is figurative',
      'further|more, in a figurative sense|further discussion|farther measures miles',
    ], 'affect effect farther further advice advise'],
    [5, 'Endings', 'Suffixes -tion, -sion, -cian', 'Spell nouns ending in -tion, -sion, and -cian.', 'Spell 8 -tion/-sion/-cian words correctly.', [
      '-tion|the most common /shun/ ending|nation, action|musician uses -cian',
      '-sion|/shun/ or /zhun/ after some roots|decision, extension|nation uses -tion',
      '-cian|a person with a skill|musician, electrician|action is not a person',
      'verb to noun|act → action, decide → decision|decision|decition is wrong',
    ], 'nation action decision extension musician electrician'],
    [5, 'Silent Letters', 'Silent letters kn, wr, gn, mb', 'Spell words with silent letter pairs.', 'Spell 8 silent-letter words correctly from dictation.', [
      'kn|the k is silent|knee, knock, know|king k is heard',
      'wr|the w is silent|write, wrong, wrist|water w is heard',
      'gn|the g is silent|gnome, sign, design|garden g is heard',
      'mb|the b is silent at the end|lamb, thumb, climb|number b is heard',
    ], 'knee knock write wrong sign lamb'],
    [5, 'Sight Words', 'Sight words grade 5', 'Spell conscience, foreign, guarantee, hygiene, millennium, questionnaire.', 'Spell conscience, foreign, guarantee, hygiene, millennium, questionnaire from memory.', [
      'conscience|con + science — science inside|conscience|concience drops the s',
      'foreign|ei after r, no c needed — an exception|foreign|foriegn swaps the vowels',
      'millennium|double l and double n|millennium|milennium drops letters',
      'questionnaire|double n in the middle|questionnaire|questionaire drops an n',
    ], 'conscience foreign guarantee hygiene millennium questionnaire'],
    // Grade 6
    [6, 'Word Roots', 'Greek and Latin roots 3', 'Spell words built on aud, vid/vis, mort, and struct.', 'Spell 8 root words and define each root.', [
      'aud|means hear|audience, audible|visible uses vis',
      'vid/vis|means see|video, visible|audible uses aud',
      'mort|means death|mortal, immortal|structure uses struct',
      'struct|means build|structure, construct|mortal uses mort',
    ], 'audience audible video visible mortal structure'],
    [6, 'Prefixes', 'Prefixes anti-, auto-, micro-, multi-', 'Spell and define words with anti-, auto-, micro-, multi-.', 'Spell 8 prefix words and define each prefix.', [
      'anti-|means against|antibiotic, antifreeze|autograph uses auto-',
      'auto-|means self|autograph, automatic|microscope uses micro-',
      'micro-|means small|microscope, microphone|multipurpose uses multi-',
      'multi-|means many|multipurpose, multiply|automatic uses auto-',
    ], 'antibiotic antifreeze autograph automatic microscope multipurpose'],
    [6, 'Suffixes', 'Suffixes -ology, -phobia, -graph', 'Spell words with Greek suffixes.', 'Spell 8 Greek-suffix words and define each suffix.', [
      '-ology|the study of|biology, geology|photograph uses -graph',
      '-phobia|fear of|arachnophobia, claustrophobia|biology uses -ology',
      '-graph|writing or recording|photograph, autograph|geology uses -ology',
      'ph says f|ph spells the /f/ sound in Greek words|photograph|farm uses f',
    ], 'biology geology arachnophobia claustrophobia photograph autograph'],
    [6, 'Spelling Rules', 'ei/ie and ce/ci patterns', 'Master advanced vowel and c patterns.', 'Spell 8 advanced-pattern words correctly.', [
      'ce/ci says s|c before e or i says /s/|cent, city|cat c says /k/',
      'ge/gi says j|g before e or i often says /j/|gentle, giant|gate g says /g/',
      'ei after c|receive, deceive|receive|believe is ie',
      'weird exceptions|weird and seize break i-before-e|weird|field follows the rule',
    ], 'cent city gentle giant receive deceive'],
    [6, 'Homophones', 'Homophones: compliment/complement, discreet/discrete', 'Choose advanced homophone spellings.', 'Use 8 advanced pairs correctly in sentences.', [
      'compliment|praise — I like compliments|a kind compliment|complement completes',
      'complement|something that completes|the sauce complements the dish|compliment is praise',
      'discreet|careful and quiet about it|be discreet|discrete means separate',
      'discrete|separate and distinct|discrete units|discreet means careful',
    ], 'compliment complement discreet discrete stationary stationery'],
    [6, 'Endings', 'Suffixes -ant/-ent, -ance/-ence', 'Choose -ant/-ent and -ance/-ence endings.', 'Spell 8 -ant/-ent/-ance/-ence words correctly.', [
      '-ant|often after hard c/g sounds or -ate verbs|important, assistant|different uses -ent',
      '-ent|often after soft c/g or Latin roots|different, president|important uses -ant',
      '-ance|noun form of -ant words|importance, assistance|difference uses -ence',
      '-ence|noun form of -ent words|difference, independence|importance uses -ance',
    ], 'important assistant different president importance difference'],
    [6, 'Word Study', 'Etymology and word origins', 'Use word origins to spell and understand words.', 'Explain the origin of 6 words and spell them correctly.', [
      'etymology|the study of where words come from|etymology of "school"|a dictionary definition',
      'borrowed word|a word taken from another language|pizza from Italian|cat is native English',
      'Old English|the earliest form of English|house, water, earth|television is modern Greek/Latin mix',
      'coined word|a newly invented word|robot, from a Czech play|tree is ancient',
    ], 'etymology pizza robot school telephone dinosaur'],
    [6, 'Sight Words', 'Sight words grade 6', 'Spell bureaucracy, conscientious, idiosyncrasy, manoeuvre, onomatopoeia, silhouette, rendezvous.', 'Spell bureaucracy, conscientious, idiosyncrasy, onomatopoeia, silhouette, rendezvous from memory.', [
      'onomatopoeia|a word that imitates a sound|buzz, hiss, onomatopoeia|table does not imitate a sound',
      'silhouette|double t, French origin|silhouette|silouette drops the h',
      'bureaucracy|eau spells /oo/ — French spelling|bureaucracy|burocracy drops the e',
      'rendezvous|French word, silent z and s sounds|rendezvous|rendevous drops the z',
    ], 'bureaucracy conscientious idiosyncrasy onomatopoeia silhouette rendezvous'],
  ],
};

/* ===========================================================================
   GRADES 6–9 COURSES (12 skills each, 3 per grade)
=========================================================================== */

const COMPUTER: CourseDef = {
  subject: 'Computer Science',
  prefix: 'CS',
  sortBase: 2000,
  skills: [
    [6, 'Computer Basics', 'Hardware and software', 'Tell hardware from software and name the main parts of a computer.', 'Sort 10 items into hardware/software and name CPU, RAM, and storage.', [
      'hardware|the physical parts of a computer you can touch|keyboard, screen, mouse|a game app is software',
      'software|the programs and apps that run on hardware|a web browser, a game|a keyboard is hardware',
      'CPU|the processor — the brain that does the thinking|a faster CPU opens apps quicker|RAM is memory, not the brain',
      'RAM|short-term memory for work in progress|RAM holds open apps|storage keeps files when power is off',
    ]],
    [6, 'Computer Basics', 'Files, folders, and storage', 'Organize files into folders and understand file types.', 'Create a folder system and identify common file extensions.', [
      'file|a single saved item, like a document or photo|essay.docx|a folder holds files',
      'folder|a container that organizes files|a School folder with subject folders inside|a single photo is a file',
      'file extension|the letters after the dot showing the type|.jpg photo, .mp3 song|.docx is not a photo',
      'cloud storage|files saved on internet servers, reachable anywhere|Google Drive|a USB stick is local storage',
    ]],
    [6, 'Typing & Tools', 'Keyboarding and shortcuts', 'Type with home-row fingers and use common shortcuts.', 'Type a paragraph and use copy, paste, undo, and save shortcuts.', [
      'home row|where fingers rest: ASDF and JKL;|fingers return to home row|hunting and pecking with two fingers',
      'Ctrl+C / Ctrl+V|copy and paste|copy a sentence, paste it twice|Ctrl+Z is undo',
      'Ctrl+Z|undo the last action|undo a deleted word|Ctrl+S saves',
      'Ctrl+S|save your work|save before closing|closing without saving loses work',
    ]],
    [7, 'Internet', 'How the internet works', 'Explain networks, servers, and what happens when you load a website.', 'Trace a web request from browser to server and back.', [
      'network|computers connected to share information|home Wi-Fi network|one unplugged laptop alone',
      'server|a computer that provides services or files to others|a website lives on a server|your phone asking for a page is a client',
      'browser|software for viewing websites|Chrome, Edge, Firefox|the internet itself is not a browser',
      'URL|the address of a web page|https://example.com/page|a search engine is not a URL',
    ]],
    [7, 'Coding Basics', 'Algorithms and sequences', 'Write step-by-step instructions (algorithms) a computer can follow.', 'Write and debug a 10-step algorithm for a real task.', [
      'algorithm|a precise list of steps to finish a task|a recipe is an algorithm|guessing is not an algorithm',
      'sequence|steps done in order|first socks, then shoes|random order steps',
      'bug|a mistake in instructions or code|a step that says "add salt" twice|a feature working as planned',
      'debug|find and fix bugs|trace steps to find the wrong one|deleting everything and quitting',
    ]],
    [7, 'Coding Basics', 'Loops and conditionals', 'Use loops to repeat and if-statements to decide.', 'Write pseudocode with a loop and a conditional.', [
      'loop|instructions that repeat|repeat 10 times: jump|doing it once is not a loop',
      'conditional|an if-then decision in code|if score > 90, show "Great!"|a loop repeats, a conditional decides',
      'variable|a named box that stores a value|score = 0, then score grows|a fixed printed word is not a variable',
      'pseudocode|plain-language plan of code before real code|IF raining THEN take umbrella|finished runnable code',
    ]],
    [8, 'Coding', 'Variables, data types, and input', 'Use variables, numbers, text, and user input in programs.', 'Write a program that takes input, stores it, and responds.', [
      'data type|the kind of value: number, text, or true/false|"hello" is text, 42 is a number|a variable name is not a type',
      'string|text data, usually in quotes|"Rhea" is a string|42 without quotes is a number',
      'input|information a program receives|typing your name into a game|printing a message is output',
      'output|information a program shows|a score on screen|a key press is input',
    ]],
    [8, 'Coding', 'Functions and events', 'Break programs into functions and respond to events like clicks.', 'Write a program with two functions and a click event.', [
      'function|a named block of code you can reuse|drawStar() called five times|copy-pasting code five times',
      'event|something that happens, like a click or key press|clicking a button starts the game|a loop is not an event',
      'parameter|information passed into a function|drawStar(size)|the function name itself',
      'return value|the answer a function gives back|add(2,3) returns 5|printing is output, not return',
    ]],
    [8, 'Digital Media', 'Images, audio, and file sizes', 'Understand pixels, resolution, and why files have sizes.', 'Compare image resolutions and estimate file sizes.', [
      'pixel|one tiny dot of color in a digital image|a photo is millions of pixels|a printed photo has ink dots, not pixels',
      'resolution|how many pixels wide and tall an image is|1920×1080 is Full HD|a blurry thumbnail is low resolution',
      'megabyte (MB)|about a million bytes — a unit of file size|a photo might be 3 MB|a text file is usually kilobytes',
      'compression|shrinking a file by storing it smarter|JPG compresses photos|an uncompressed BMP is huge',
    ]],
    [9, 'Coding', 'Lists, logic, and problem solving', 'Use lists (arrays) and logical operators to solve problems.', 'Write a program that stores a list and searches it.', [
      'list/array|an ordered collection of values|scores = [90, 85, 100]|a single variable holding one number',
      'index|the position of an item in a list, starting at 0|scores[0] is 90|the last item is not index 0',
      'AND / OR|logic operators combining conditions|if age >= 13 AND hasTicket|a single condition needs no operator',
      'decomposition|breaking a big problem into smaller parts|plan a game as movement + scoring + timer|trying to code everything at once',
    ]],
    [9, 'Systems', 'Operating systems and apps', 'Explain what an operating system does and how apps run on it.', 'Compare two operating systems and explain app permissions.', [
      'operating system|software that runs the whole device|Windows, macOS, Android|a single game is an app, not an OS',
      'app permission|approval for an app to use camera, location, etc.|a map app asking for location|an app with no permissions asked',
      'update|newer software fixing bugs and security holes|installing a security update|ignoring updates for a year',
      'malware|harmful software like viruses|a fake "free game" stealing data|a normal app from the official store',
    ]],
    [9, 'Careers & Creation', 'Build and present a digital project', 'Plan, build, test, and present a small program or website.', 'Ship a working project with a written explanation.', [
      'prototype|a first working version to test ideas|a rough game with one level|the final polished release',
      'user testing|watching real people try your project|a friend plays and gets stuck|only testing it yourself',
      'iteration|improving in rounds based on feedback|fix, test, fix again|building once and never touching it',
      'documentation|notes explaining how your project works|a README file|secret code nobody can follow',
    ]],
  ],
};

const ART: CourseDef = {
  subject: 'Art',
  prefix: 'ART',
  sortBase: 2100,
  skills: [
    [6, 'Elements of Art', 'Line, shape, and form', 'Use line, shape, and form in drawings.', 'Create a drawing using 4 line types and show form with shading.', [
      'line|a moving point — straight, curved, zigzag, or dotted|the outline of a house|a filled circle is a shape',
      'shape|a flat area enclosed by lines|a triangle, a circle|a sphere has form, not just shape',
      'form|a shape that looks 3D|a shaded sphere looks round|a flat circle is a shape',
      'shading|adding dark and light to show form|shading one side of a ball|flat color with no shadows',
    ]],
    [6, 'Elements of Art', 'Color theory basics', 'Mix primary colors and use the color wheel.', 'Mix secondary colors and create a warm/cool artwork.', [
      'primary colors|red, blue, yellow — cannot be mixed from others|red + blue = purple|green is secondary',
      'secondary colors|made by mixing two primaries|orange, green, purple|red is primary',
      'warm colors|reds, oranges, yellows — feel like heat|a sunset palette|blue and green are cool',
      'cool colors|blues, greens, purples — feel calm and cold|an ocean palette|red and orange are warm',
    ]],
    [6, 'Drawing', 'Sketching and observation', 'Sketch from observation using light construction lines.', 'Complete 3 observational sketches with construction lines.', [
      'sketch|a quick, light drawing to plan or observe|a pencil sketch of a shoe|a finished framed painting',
      'observation|drawing what you actually see, not what you assume|noticing a cup is wider at the top|drawing a symbol cup from memory',
      'construction lines|light guide lines drawn first|a circle guide for a head|dark final outlines',
      'proportion|how sizes compare in a drawing|head compared to body size|color choice is not proportion',
    ]],
    [7, 'Elements of Art', 'Texture, space, and value', 'Show texture and value, and create space with overlap.', 'Create a value scale and a textured artwork.', [
      'texture|how a surface feels or looks like it feels|rough bark, smooth glass|a flat red square has little texture',
      'value|how light or dark a color is|a value scale from white to black|hue is the color name, not value',
      'positive space|the main subject area of artwork|the apple in a still life|the background is negative space',
      'negative space|the empty area around the subject|sky around a tree|the tree itself is positive space',
    ]],
    [7, 'Painting', 'Painting techniques', 'Use watercolor or acrylic techniques: wash, layering, dry brush.', 'Produce a painting using wash and layering.', [
      'wash|a thin, watery layer of paint|a sky wash in watercolor|thick paint straight from the tube',
      'layering|building color in coats, letting each dry|dark over light layers|one single coat',
      'dry brush|painting with very little water for texture|dry brush grass strokes|a wet wash',
      'palette|the surface for mixing paint, or the colors chosen|mixing greens on a palette|the canvas you paint on',
    ]],
    [7, 'Design', 'Principles: balance and contrast', 'Use balance and contrast to organize a composition.', 'Create a balanced composition with strong contrast.', [
      'composition|how elements are arranged in artwork|placing the subject off-center|randomly scattering shapes',
      'balance|visual weight spread evenly|big dark shape balanced by small bright ones|everything crammed in one corner',
      'contrast|big differences, like light vs dark|white text on black|gray on gray has low contrast',
      'focal point|the spot the eye goes to first|a bright red apple in a gray scene|a scene with nothing standing out',
    ]],
    [8, 'Drawing', 'Perspective drawing', 'Draw with one-point perspective and a horizon line.', 'Draw a room or road in one-point perspective.', [
      'horizon line|the line at eye level where sky meets ground|the horizon in a landscape|the bottom edge of the paper',
      'vanishing point|where parallel lines appear to meet|road edges meeting in the distance|lines that stay parallel on paper',
      'one-point perspective|drawing depth with one vanishing point|a hallway drawing|a flat front view of a house',
      'foreshortening|making nearer parts look bigger|a hand reaching toward you drawn large|everything the same size',
    ]],
    [8, 'Sculpture & Craft', 'Sculpture and 3D media', 'Build sculpture using additive and subtractive methods.', 'Build a small sculpture and explain the method used.', [
      'sculpture|artwork you can walk around, with height, width, depth|a clay animal|a flat painting',
      'additive method|building up by adding material|adding clay coils|carving away is subtractive',
      'subtractive method|carving away material|carving soap or wood|adding clay is additive',
      'armature|a frame inside a sculpture for support|wire frame inside a clay figure|the paint on the surface',
    ]],
    [8, 'Art History', 'Art movements overview', 'Identify major movements: Renaissance, Impressionism, Modern art.', 'Match 6 artworks to movements with reasons.', [
      'Renaissance|1400s–1600s art: realistic people, perspective|Mona Lisa|abstract splatter painting',
      'Impressionism|1800s art capturing light with visible brushstrokes|Monet water lilies|a photograph-like portrait',
      'abstract art|art not trying to look like real objects|color shapes and lines|a realistic landscape',
      'movement|a style shared by many artists in a time period|Impressionism|one single painting',
    ]],
    [9, 'Design', 'Typography and graphic design', 'Design with type: hierarchy, alignment, and readability.', 'Design a poster with clear type hierarchy.', [
      'typography|the art of arranging text|choosing fonts for a poster|the picture on the poster',
      'hierarchy|making important things stand out first|big headline, small details|everything the same size',
      'alignment|lining elements up on invisible edges|left-aligned text block|text scattered at random angles',
      'white space|empty space that helps design breathe|margins around a poster|filling every inch with stuff',
    ]],
    [9, 'Digital Art', 'Digital art tools', 'Create art with layers, brushes, and undo in a digital app.', 'Produce a digital artwork using at least 3 layers.', [
      'layer|a transparent sheet stacked in digital art|sketch layer under color layer|painting everything on one layer',
      'opacity|how see-through a layer or brush is|50% opacity shadow|fully solid paint',
      'undo|reversing the last action|undo a stray line|erasing on paper leaves marks',
      'resolution|pixels in a digital image — more means sharper prints|300 dpi for printing|a tiny 100-pixel image printed huge',
    ]],
    [9, 'Portfolio', 'Critique and portfolio', 'Critique artwork constructively and assemble a portfolio.', 'Write 2 critiques and present a 5-piece portfolio.', [
      'critique|thoughtful feedback: describe, analyze, interpret, judge|"the contrast makes the subject pop"|"it is ugly" with no reasons',
      'portfolio|a collection of your best work|5 best pieces in a folder|every doodle ever made',
      'artist statement|a short writing about your art and ideas|"I paint Ozark landscapes because…"|a price list',
      'constructive feedback|specific, kind, and useful comments|"try darker shadows for depth"|"this is bad"',
    ]],
  ],
};

const ONLINE_SAFETY: CourseDef = {
  subject: 'Online Safety',
  prefix: 'SAFE',
  sortBase: 2200,
  skills: [
    [6, 'Personal Information', 'Private vs public information', 'Tell private information from safe-to-share information.', 'Sort 12 items into private/public and explain why.', [
      'private information|details strangers should never get|home address, passwords, school name|favorite color is safe to share',
      'public information|safe general facts|favorite hobby, first name only|your exact address is private',
      'digital footprint|the trail of information you leave online|posts, photos, comments|a deleted post may still exist in screenshots',
      'oversharing|posting too much private detail|posting your school and schedule|posting a drawing you made',
    ]],
    [6, 'Passwords', 'Strong passwords and passphrases', 'Create strong unique passwords and keep them secret.', 'Create 3 strong passphrases and explain password rules.', [
      'strong password|long, unique, hard to guess|correct-horse-battery-staple style phrase|"password123" is weak',
      'passphrase|a password made of several words|purple-tiger-jumps-high|a single dictionary word',
      'unique password|a different password for every account|one password per site|using the same password everywhere',
      'two-factor authentication|a second proof besides password, like a code|code texted to a phone|password alone is one factor',
    ]],
    [6, 'Kindness Online', 'Cyberbullying and kindness', 'Recognize cyberbullying and respond safely.', 'Describe 4 responses to online meanness.', [
      'cyberbullying|repeated mean behavior online meant to hurt|spreading rumors in a group chat|one accidental typo',
      'bystander|someone who sees bullying happen|watching a mean thread|the person being targeted',
      'upstander|someone who helps or reports|telling a trusted adult|laughing along with the bully',
      'block and report|tools to stop and flag harmful accounts|blocking a harasser|replying to argue for hours',
    ]],
    [7, 'Scams', 'Phishing and scams', 'Spot phishing messages and too-good-to-be-true offers.', 'Identify 5 phishing signs in sample messages.', [
      'phishing|fake messages tricking you into giving information|"Your account is locked, click here!"|a real receipt from a store you used',
      'red flag|a warning sign something is wrong|urgent threats, misspellings, strange links|a calm message from a known sender',
      'too good to be true|offers promising huge rewards for nothing|"Free phone, just pay shipping!"|a normal sale price',
      'verify|check through a trusted path before acting|open the real app instead of clicking the link|clicking the link to check',
    ]],
    [7, 'Social Media', 'Privacy settings and sharing photos', 'Use privacy settings and think before posting photos.', 'Audit a sample profile and fix 5 privacy issues.', [
      'privacy settings|controls for who sees your posts|friends-only posts|public posts everyone can see',
      'geotag|location data attached to a photo|a photo tagged at your house|a photo with no location',
      'screenshot rule|anything posted can be saved and shared|screenshots of "private" chats|assuming deleted means gone forever',
      'consent|permission before posting others|asking before posting a friend’s photo|posting someone’s photo without asking',
    ]],
    [7, 'Strangers Online', 'Online friends and strangers', 'Handle contact from strangers safely.', 'Explain the rules for talking to people met online.', [
      'online stranger|someone you only know through a screen|a gamer who asks personal questions|a cousin you know in real life',
      'grooming|an adult building trust to exploit a kid|gifts and secrets from an online "friend"|a teacher messaging about homework openly',
      'trusted adult|a parent, guardian, or teacher you can tell anything|telling mom about a weird message|keeping secrets for online friends',
      'never meet alone|never meet online people without a parent|telling a parent about a meetup request|sneaking out to meet someone',
    ]],
    [8, 'Digital Citizenship', 'Copyright and plagiarism', 'Use others’ work legally and give credit.', 'Correctly credit 4 sources and explain fair use.', [
      'copyright|the creator’s legal right to their work|songs, photos, books are copyrighted|facts themselves are not copyrighted',
      'plagiarism|passing off someone else’s work as yours|copying an essay|quoting with credit',
      'fair use|limited use for school, commentary, or parody|a short quote in a report|uploading a whole movie',
      'citation|giving credit to a source|listing the author and website|using a photo with no credit',
    ]],
    [8, 'Misinformation', 'Fake news and checking sources', 'Evaluate claims and check sources before sharing.', 'Fact-check 3 claims using lateral reading.', [
      'misinformation|false information spread, by mistake or on purpose|a fake celebrity death post|a verified news report',
      'clickbait|headlines designed to make you click, often misleading|"You won’t believe what happened!"|a plain factual headline',
      'lateral reading|checking what other sources say about a claim|searching the claim elsewhere|only reading the original post',
      'bias|a slant favoring one side|an ad pretending to be news|reporting both sides fairly',
    ]],
    [8, 'Gaming Safety', 'Gaming chats and purchases', 'Stay safe in game chats and avoid spending traps.', 'List 6 gaming safety rules including spending limits.', [
      'in-game purchase|buying items with real money|buying skins with a card|earning coins by playing',
      'loot box|paid random rewards — a gambling-like mechanic|buying a mystery pack|choosing exactly what you buy',
      'voice chat risk|strangers hearing your voice and details|muting strangers in game chat|chatting with real-life friends',
      'account sharing|giving your login to others|"free coins" sites asking for your password|keeping your password to yourself',
    ]],
    [9, 'Digital Footprint', 'Reputation and future impact', 'Understand how posts affect school, jobs, and reputation.', 'Audit a fictional profile for reputation risks.', [
      'digital reputation|what people conclude about you online|colleges checking social media|a private journal at home',
      'permanent record|online content can last and resurface|screenshots years later|a spoken conversation',
      'context collapse|posts seen by audiences they were not meant for|a joke seen by an employer|a message to one friend staying private',
      'positive footprint|posting work you are proud of|a portfolio of your projects|complaining posts about everyone',
    ]],
    [9, 'Security', 'Malware, downloads, and updates', 'Avoid malware and keep devices updated.', 'Explain 5 ways malware spreads and defenses.', [
      'malware|software designed to harm or spy|a virus from a sketchy download|a normal app update',
      'ransomware|malware locking files until you pay|files encrypted with a ransom note|a slow computer from age',
      'official store|the trusted place to get apps|App Store, Google Play|random download sites',
      'security update|a patch fixing known holes|updating your phone monthly|ignoring updates forever',
    ]],
    [9, 'Rights & Law', 'Online laws and responsibilities', 'Know basic laws: harassment, threats, and age rules.', 'Explain 4 online actions that can break the law.', [
      'harassment|repeated unwanted contact meant to distress|flooding someone with threats|one polite disagreement',
      'threat|a statement of intent to harm — always serious|threatening a school online|joking with a friend in person',
      'COPPA|US law protecting kids under 13 online|why apps ask your age|a law about driving',
      'terms of service|the rules you agree to when using a service|age limits in app rules|a law passed by Congress',
    ]],
  ],
};

const HOME_EC: CourseDef = {
  subject: 'Home Economics',
  prefix: 'HEC',
  sortBase: 2300,
  skills: [
    [6, 'Kitchen Safety', 'Kitchen safety and sanitation', 'Work safely: handwashing, knives, heat, and clean surfaces.', 'Demonstrate handwashing and safe knife grip; pass a safety check.', [
      'cross-contamination|germs spreading from raw food to other food|raw chicken juice on salad|washing hands prevents it',
      'danger zone|40–140°F where bacteria grow fast|food left out all afternoon|food kept hot above 140°F',
      'claw grip|fingertips curled in while cutting|claw grip on an onion|fingers flat near the blade',
      'sanitize|cleaning to kill germs|washing counters after raw meat|wiping crumbs only',
    ]],
    [6, 'Cooking Basics', 'Measuring and reading recipes', 'Measure ingredients and follow a recipe in order.', 'Bake or cook a recipe measuring accurately.', [
      'recipe|instructions and ingredients for a dish|a pancake recipe|guessing amounts',
      'tablespoon (Tbsp)|a measuring spoon, 3 teaspoons|1 Tbsp of sugar|a soup spoon from the drawer',
      'level measure|scraping a dry measure flat|level cup of flour|a heaping cup',
      'mise en place|everything measured and ready before cooking|ingredients in bowls first|hunting for eggs mid-recipe',
    ]],
    [6, 'Home Skills', 'Laundry basics', 'Sort, wash, dry, and fold laundry.', 'Complete a load of laundry correctly.', [
      'sort laundry|separate whites, colors, and delicates|whites away from reds|everything in one hot load',
      'detergent|soap made for washing clothes|measuring detergent|dish soap in the washer',
      'care label|tag with washing instructions|cold wash symbol|the price tag',
      'lint trap|screen catching fibers in the dryer|cleaning it every load|letting lint build up — fire risk',
    ]],
    [7, 'Cooking', 'Stovetop cooking skills', 'Boil, simmer, sauté, and fry safely.', 'Cook a stovetop meal using two techniques.', [
      'boil|water bubbling hard at 212°F|boiling pasta water|a gentle simmer',
      'simmer|small bubbles, just below boiling|simmering soup|a rolling boil',
      'sauté|cook quickly in a little fat over heat|sautéed onions|boiling in water',
      'al dente|pasta tender but firm to the bite|pasta with slight chew|mushy overcooked pasta',
    ]],
    [7, 'Nutrition & Meals', 'Meal planning on a budget', 'Plan a week of meals within a budget.', 'Write a 5-day meal plan with a grocery list under budget.', [
      'meal plan|deciding meals ahead of time|a week of dinners listed|deciding at 6pm hungry',
      'unit price|cost per ounce or pound for comparing|comparing cereal boxes|the sticker price alone',
      'pantry staples|basics kept on hand: rice, beans, flour|rice and beans in the pantry|fancy one-time ingredients',
      'food waste|edible food thrown away|planning leftovers into lunches|buying more than you can eat',
    ]],
    [7, 'Sewing', 'Hand sewing basics', 'Thread a needle, sew a button, and mend a seam.', 'Sew on a button and mend a small tear.', [
      'thread a needle|pass thread through the needle’s eye|wetting thread to thread it|knotting before threading',
      'running stitch|simple in-and-out stitch|mending a seam with running stitch|a sewing machine stitch',
      'seam|where two fabrics are joined|the seam of a shirt|the hem at the bottom',
      'hem|the finished bottom edge of fabric|pants hem|a buttonhole',
    ]],
    [8, 'Cooking', 'Baking science', 'Bake using leavening, creaming, and proper oven use.', 'Bake muffins or bread and explain leavening.', [
      'leavening|what makes baked goods rise|baking powder in muffins|salt does not leaven',
      'baking soda|leavener needing acid to work|baking soda + buttermilk|baking powder works alone',
      'preheat|heat the oven before baking|preheat to 350°F|putting batter in a cold oven',
      'creaming|beating butter and sugar until fluffy|creaming for cookies|melting butter instead',
    ]],
    [8, 'Money at Home', 'Household budgeting', 'Build a household budget: income, needs, wants, savings.', 'Create a monthly budget that balances.', [
      'budget|a plan for money in and out|a monthly family budget|spending without a plan',
      'needs vs wants|needs are required, wants are extras|rent is a need, streaming is a want|a new game is not a need',
      'emergency fund|savings for surprises|three months of expenses saved|spending every dollar',
      'fixed expense|same amount every month|rent, insurance|groceries vary month to month',
    ]],
    [8, 'Home Care', 'Cleaning systems and home maintenance', 'Clean by zones and handle basic home fixes.', 'Clean a room by zones and identify shut-off valves.', [
      'zone cleaning|cleaning one area fully before moving on|kitchen zone, then bathroom|wandering with a spray bottle',
      'top to bottom|clean high surfaces before low ones|dust shelves before floors|mopping before dusting',
      'shut-off valve|stops water to a fixture or house|under-sink valve|a light switch',
      'breaker box|panel that cuts power to circuits|flipping a tripped breaker|the water heater',
    ]],
    [9, 'Cooking', 'Knife skills and full meal', 'Use chef knife skills and cook a complete meal.', 'Cook a full meal with protein, vegetable, and starch.', [
      'chef’s knife|the main all-purpose kitchen knife|chopping vegetables|a butter knife for chopping',
      'dice|cut into small even cubes|diced onion|slicing into rounds',
      'mince|cut very fine|minced garlic|large chunks',
      'resting meat|letting cooked meat sit before cutting|resting steak 5 minutes|cutting immediately loses juices',
    ]],
    [9, 'Consumer Skills', 'Smart shopping and contracts', 'Compare prices, read labels, and understand contracts.', 'Compare 3 products and explain a contract’s fine print.', [
      'comparison shopping|checking prices and quality before buying|comparing two phones|buying the first thing seen',
      'warranty|a promise to repair or replace|a 1-year warranty|an advertisement',
      'contract|a binding agreement|a phone plan contract|a handshake with no terms',
      'interest|extra money paid for borrowing|credit card interest|the price tag',
    ]],
    [9, 'Child & Family', 'Child development basics', 'Know milestones and safe caregiving basics.', 'Describe milestones for ages 0–5 and safe sleep rules.', [
      'milestone|a skill most children reach by an age|walking around 12 months|reading at age 2',
      'safe sleep|baby on back, empty crib|back to sleep, no blankets|pillows in a crib',
      'tummy time|supervised play on the stomach|building neck strength|leaving baby alone on tummy',
      'developmental domain|area of growth: physical, language, social|language milestones|a baby’s hair color',
    ]],
  ],
};

const HEALTH: CourseDef = {
  subject: 'Health',
  prefix: 'HLT',
  sortBase: 2400,
  skills: [
    [6, 'Body Systems', 'Major body systems', 'Name the major body systems and what each does.', 'Match 8 systems to their jobs.', [
      'circulatory system|heart and blood vessels moving blood|heart pumping blood|lungs breathing is respiratory',
      'respiratory system|lungs and airways for breathing|taking in oxygen|digesting food is digestive',
      'digestive system|breaks food into nutrients|stomach and intestines|bones are skeletal',
      'skeletal system|bones supporting and protecting the body|skull protects the brain|muscles move bones',
    ]],
    [6, 'Nutrition', 'Nutrients and food groups', 'Identify nutrients and build a balanced plate.', 'Build a balanced day of meals naming nutrients.', [
      'nutrient|a substance the body needs from food|protein, vitamins, minerals|candy has few nutrients',
      'protein|builds and repairs body tissues|eggs, beans, chicken|oil is mostly fat',
      'carbohydrate|the body’s main energy fuel|bread, rice, fruit|water has no calories',
      'balanced plate|half vegetables/fruit, quarter protein, quarter grains|a plate with salad, chicken, rice|all fries and soda',
    ]],
    [6, 'Hygiene', 'Hygiene and germ prevention', 'Practice handwashing, dental care, and illness prevention.', 'Demonstrate 20-second handwashing and explain germ spread.', [
      'germ|tiny organism that can cause illness|viruses and bacteria|dust is not a germ',
      'handwashing|20 seconds with soap, scrubbing all surfaces|singing Happy Birthday twice|a quick rinse',
      'plaque|sticky film of bacteria on teeth|brushing removes plaque|tartar is hardened plaque',
      'vaccine|trains the immune system to fight a disease|a flu shot|an antibiotic treats bacteria, not viruses',
    ]],
    [7, 'Fitness', 'Exercise and heart health', 'Understand aerobic exercise, strength, and flexibility.', 'Design a week of exercise meeting guidelines.', [
      'aerobic exercise|activity raising heart rate for a while|running, swimming, biking|stretching is flexibility',
      'strength training|building muscle with resistance|push-ups, weights|walking is aerobic',
      'flexibility|how far joints and muscles stretch|touching toes|running speed is not flexibility',
      'resting heart rate|heartbeats per minute at rest|about 60–100 for teens|heart rate during a sprint',
    ]],
    [7, 'Mental Health', 'Stress and coping', 'Recognize stress and use healthy coping strategies.', 'List 5 healthy coping strategies and make a plan.', [
      'stress|the body’s response to pressure or change|butterflies before a test|sleeping peacefully',
      'coping strategy|a healthy way to handle stress|deep breathing, exercise, talking|bottling everything up',
      'mindfulness|paying attention to the present moment|focusing on your breathing|scrolling for hours',
      'trusted person|someone safe to talk to|parent, counselor, coach|a stranger online',
    ]],
    [7, 'Safety', 'First aid basics', 'Handle cuts, burns, choking, and when to call 911.', 'Demonstrate first aid for bleeding and choking response steps.', [
      '911|emergency number in the US|calling for a serious injury|calling for homework help',
      'direct pressure|pressing a cloth on bleeding to stop it|pressing a cut with gauze|removing embedded objects',
      'Heimlich maneuver|abdominal thrusts for choking|thrusts under the ribs|slapping the back of a coughing person who can breathe',
      'cool running water|first step for minor burns|10 minutes under cool water|putting butter on a burn',
    ]],
    [8, 'Nutrition', 'Labels, sugar, and healthy choices', 'Read nutrition labels and spot hidden sugar and sodium.', 'Compare 3 labels and choose the healthier option with reasons.', [
      'nutrition label|panel listing serving size and nutrients|checking sugar grams|the front-of-box claims',
      'serving size|the amount the label numbers are based on|1 cup serving|eating 3 servings unknowingly',
      'added sugar|sugar put in during processing|soda, candy, sweetened cereal|natural sugar in an apple',
      'sodium|salt content — too much raises blood pressure|checking mg of sodium|sugar content is separate',
    ]],
    [8, 'Substances', 'Tobacco, vaping, and alcohol risks', 'Understand risks of tobacco, vaping, alcohol, and drugs.', 'Explain 6 health risks and refusal strategies.', [
      'nicotine|the addictive drug in tobacco and vapes|vapes contain nicotine|caffeine is a different drug',
      'addiction|compulsive use despite harm|craving nicotine daily|liking a hobby',
      'blood alcohol|alcohol level in the blood affecting judgment|impaired driving|being tired',
      'refusal skill|a way to say no under pressure|"No thanks, I’m good" and walk away|giving in to fit in',
    ]],
    [8, 'Sleep & Screens', 'Sleep and screen health', 'Understand sleep needs and healthy screen habits.', 'Make a sleep and screen plan meeting guidelines.', [
      'sleep need|teens need 8–10 hours of sleep|9 hours for a 14-year-old|5 hours is not enough',
      'circadian rhythm|the body’s internal day-night clock|feeling sleepy at night|a wall clock',
      'blue light|screen light that can delay sleepiness|phones before bed|sunlight in the morning helps rhythm',
      'sleep hygiene|habits for good sleep|same bedtime, dark room|energy drinks at night',
    ]],
    [9, 'Body Systems', 'Immune system and disease', 'Explain immunity, infection, and prevention.', 'Trace how the immune system fights a virus.', [
      'immune system|the body’s defense against germs|white blood cells attacking viruses|bones supporting the body',
      'antibody|a protein that tags germs for destruction|antibodies after vaccination|a vitamin',
      'pathogen|an organism that causes disease|flu virus, strep bacteria|helpful gut bacteria',
      'herd immunity|protection when most people are immune|measles outbreaks drop with vaccination|one person immune alone',
    ]],
    [9, 'Mental Health', 'Mental health awareness', 'Recognize anxiety/depression signs and how to get help.', 'List warning signs and 3 help resources.', [
      'anxiety|excessive worry that interferes with life|constant dread about school|normal nerves before a game',
      'depression|persistent sadness and loss of interest|weeks of low mood|one bad day',
      'stigma|shame attached to a condition|avoiding help from embarrassment|asking for help proudly',
      '988|US Suicide and Crisis Lifeline|calling or texting 988|911 is for immediate emergencies',
    ]],
    [9, 'Healthy Relationships', 'Boundaries and consent', 'Understand boundaries, respect, and consent in relationships.', 'Describe healthy vs unhealthy relationship signs.', [
      'boundary|a limit you set for yourself|“I don’t share my password”|letting someone decide everything',
      'consent|clear, freely given permission|asking and hearing yes|assuming silence means yes',
      'red flag|a warning sign in a relationship|controlling who you talk to|respecting your time with friends',
      'communication|sharing thoughts and listening|talking through a disagreement|silent treatment for days',
    ]],
  ],
};

/* ===========================================================================
   GRADES 10–12 COURSES (12 skills each, 4 per grade)
=========================================================================== */

const CYBER: CourseDef = {
  subject: 'Cybersecurity',
  prefix: 'CYB',
  sortBase: 3000,
  skills: [
    [10, 'Foundations', 'CIA triad and security mindset', 'Explain confidentiality, integrity, availability and think like a defender.', 'Apply the CIA triad to 4 real scenarios.', [
      'confidentiality|keeping information secret from unauthorized people|encrypted messages|a public website is meant to be seen',
      'integrity|information is accurate and unchanged|grades not altered by hackers|a deleted file is an availability issue',
      'availability|systems work when authorized users need them|a site staying up during attacks|a stolen password is confidentiality',
      'threat actor|a person or group behind attacks|a ransomware gang|a firewall is a defense',
    ]],
    [10, 'Foundations', 'Passwords, MFA, and authentication', 'Use strong authentication: passphrases, MFA, password managers.', 'Set up a password manager plan and explain MFA types.', [
      'MFA|multi-factor authentication: password plus another proof|password + phone code|two passwords is not MFA',
      'password manager|app storing unique passwords in an encrypted vault|Bitwarden, 1Password|a sticky note on the monitor',
      'credential stuffing|trying leaked passwords on other sites|reused passwords get stuffed|unique passwords block it',
      'biometric|body-based login like fingerprint or face|fingerprint unlock|a PIN is knowledge, not biometric',
    ]],
    [10, 'Threats', 'Social engineering', 'Recognize phishing, pretexting, and manipulation tactics.', 'Analyze 5 messages and label the tactics.', [
      'social engineering|manipulating people instead of hacking computers|a fake IT call asking for a password|exploiting software bugs',
      'pretexting|inventing a story to gain trust|"I’m from the bank’s fraud team"|a random password guess',
      'urgency tactic|pressure to act fast without thinking|"Account closes in 1 hour!"|a calm monthly statement',
      'spear phishing|phishing targeted at a specific person|email naming your boss and project|mass spam to millions',
    ]],
    [10, 'Networks', 'Network basics for security', 'Understand IP addresses, ports, and how traffic flows.', 'Explain IP, DNS, and ports with a diagram.', [
      'IP address|a device’s number on a network|192.168.1.10 at home|a website name is a domain',
      'DNS|the system translating names to IP addresses|example.com → an IP address|a firewall filters traffic',
      'port|a numbered door for a type of traffic|443 for HTTPS websites|an IP address is the building, port is the door',
      'router|directs traffic between networks|home router to the internet|a monitor displays, not routes',
    ]],
    [11, 'Networks', 'Encryption and HTTPS', 'Explain encryption, keys, and why HTTPS matters.', 'Explain public/private keys and spot certificate warnings.', [
      'encryption|scrambling data so only key-holders can read it|HTTPS encrypts web traffic|a password on a sticky note',
      'public key|a key you share to receive encrypted messages|anyone can encrypt to you|your private key stays secret',
      'private key|the secret key that decrypts|kept only on your device|sharing it breaks security',
      'certificate|digital ID proving a website is genuine|the padlock in the browser|an expired certificate warning means caution',
    ]],
    [11, 'Threats', 'Malware types and defenses', 'Classify viruses, worms, trojans, ransomware and defenses.', 'Match 8 malware examples to types and defenses.', [
      'virus|malware that attaches to files and spreads when run|infected document macro|a worm spreads alone',
      'worm|self-spreading malware across networks|worm scanning for open ports|a trojan hides as a gift',
      'trojan|malware disguised as something useful|fake free game installer|ransomware locks files',
      'ransomware|encrypts files and demands payment|hospital files locked for ransom|backups defeat ransomware',
    ]],
    [11, 'Defense', 'Firewalls, updates, and backups', 'Layer defenses: firewall, patching, antivirus, backups.', 'Write a home defense plan with 3-2-1 backups.', [
      'firewall|filters network traffic by rules|blocking unknown incoming connections|antivirus scans files',
      'patch|an update fixing a security hole|patching a browser flaw|a new feature is not a patch',
      '3-2-1 backup|3 copies, 2 media types, 1 offsite|cloud + external drive copies|one copy on the same laptop',
      'least privilege|only the access needed, nothing more|a guest account for visitors|admin rights for everyone',
    ]],
    [11, 'Web Security', 'Web attacks: XSS and SQL injection', 'Understand common web attacks conceptually and defenses.', 'Explain XSS/SQLi and how input validation helps.', [
      'XSS|cross-site scripting: injecting scripts into pages|a comment that runs code in browsers|SQL injection targets databases',
      'SQL injection|tricking a database through input fields|" OR 1=1 in a login box|XSS targets other users’ browsers',
      'input validation|checking data before using it|rejecting script tags in names|trusting all user input',
      'vulnerability|a weakness that can be exploited|an unpatched bug|a strong password is not a vulnerability',
    ]],
    [12, 'Careers & Ethics', 'Ethical hacking and careers', 'Explore security careers and legal/ethical boundaries.', 'Compare 3 security careers and rules of engagement.', [
      'penetration tester|authorized hacker hired to test defenses|testing with written permission|hacking strangers is illegal',
      'SOC analyst|monitors alerts and responds to incidents|watching security dashboards|designing logos',
      'rules of engagement|agreed scope and limits for testing|only test these systems, weekdays|testing anything you want',
      'CFAA|US law against unauthorized computer access|hacking a school system violates it|using your own computer is fine',
    ]],
    [12, 'Defense', 'Incident response basics', 'Follow incident response: prepare, detect, contain, recover.', 'Write an incident plan for a small business.', [
      'incident|a security event needing response|ransomware on office PCs|a forgotten password',
      'containment|stopping spread before fixing|unplugging infected machines|reinstalling everything first',
      'eradication|removing the threat completely|deleting malware and closing the hole|only hiding symptoms',
      'lessons learned|reviewing after to improve|updating the plan post-incident|blaming and moving on',
    ]],
    [12, 'Privacy', 'Privacy, data, and rights', 'Understand data collection, breaches, and privacy rights.', 'Audit your digital data and explain breach steps.', [
      'data breach|unauthorized exposure of personal data|leaked emails and passwords|a website going offline',
      'personal data|information identifying a person|name, location, health records|anonymous statistics',
      'encryption at rest|protecting stored data|encrypted phone storage|data moving over network is in transit',
      'right to deletion|asking companies to delete your data|GDPR/CCPA deletion requests|companies keeping data forever',
    ]],
    [12, 'Capstone', 'Security capstone project', 'Audit a home/small network and present findings.', 'Deliver a security audit with prioritized fixes.', [
      'risk assessment|identifying threats, likelihood, and impact|ranking fixes by risk|fixing random things first',
      'attack surface|all the ways an attacker could get in|open ports, weak passwords, old software|a patched, minimal setup has small surface',
      'hardening|reducing weaknesses in a system|disabling unused services|installing extra unneeded apps',
      'defense in depth|multiple layers so one failure is not fatal|MFA + updates + backups|relying on one password',
    ]],
  ],
};

const BUSINESS: CourseDef = {
  subject: 'Business',
  prefix: 'BUS',
  sortBase: 3100,
  skills: [
    [10, 'Foundations', 'What is business: goods, services, profit', 'Define business basics and how profit works.', 'Classify 10 businesses and compute simple profit.', [
      'goods|physical products businesses sell|shoes, phones, bread|a haircut is a service',
      'services|work done for customers|tutoring, repairs|a chair is a good',
      'revenue|money coming in from sales|$1,000 in sales this week|profit is what remains',
      'profit|revenue minus costs|$1,000 revenue − $700 costs = $300 profit|revenue alone is not profit',
    ]],
    [10, 'Money', 'Personal finance: budgeting and banking', 'Budget income, use bank accounts, and avoid fees.', 'Build a monthly budget and compare bank accounts.', [
      'checking account|for everyday spending and bills|debit card purchases|savings earns more interest',
      'savings account|for storing money and earning interest|emergency fund in savings|paying rent from savings monthly',
      'overdraft|spending more than the account holds|a $35 overdraft fee|a planned withdrawal',
      'compound interest|interest earning interest over time|savings growing faster each year|simple interest on principal only',
    ]],
    [10, 'Money', 'Credit, loans, and interest', 'Understand credit scores, APR, and borrowing costs.', 'Compare two loans by total cost.', [
      'credit score|a number rating how reliably you repay|750 is strong|income is not a credit score',
      'APR|annual percentage rate — yearly borrowing cost|24% APR credit card|the monthly payment alone',
      'principal|the amount borrowed|borrowing $1,000 principal|interest is the extra cost',
      'minimum payment|smallest amount due on a card|paying only minimum keeps debt growing|paying in full avoids interest',
    ]],
    [10, 'Entrepreneurship', 'Business ideas and market research', 'Find problems worth solving and research customers.', 'Pitch an idea backed by customer research.', [
      'entrepreneur|someone who starts and runs a business|a teen lawn-care founder|an employee is not the owner',
      'target market|the specific customers you serve|busy parents near school|“everyone” is not a target',
      'market research|learning what customers want|surveying 20 potential buyers|guessing without asking',
      'competitor|another business serving the same customers|two coffee shops on one street|your suppliers are not competitors',
    ]],
    [11, 'Marketing', 'Marketing and branding', 'Use the 4 Ps and build a recognizable brand.', 'Create a marketing plan for a product.', [
      '4 Ps|product, price, place, promotion|pricing a lemonade stand|profit is the result, not a P',
      'brand|the identity and reputation of a business|a logo people trust|a single advertisement',
      'advertising|paid promotion to reach customers|a social media ad|word of mouth is unpaid',
      'social proof|evidence others like it — reviews, testimonials|4.9 stars from 500 buyers|the owner saying “trust me”',
    ]],
    [11, 'Operations', 'Costs, pricing, and break-even', 'Compute fixed/variable costs and break-even points.', 'Price a product and find break-even units.', [
      'fixed cost|same regardless of units sold|monthly rent|materials per item vary',
      'variable cost|changes with each unit made|flour per loaf|rent is fixed',
      'break-even point|sales level covering all costs|sell 100 loaves to break even|profit starts after break-even',
      'margin|profit as a share of price|sell $10, cost $6, margin 40%|revenue is total sales',
    ]],
    [11, 'Management', 'Leadership and teamwork', 'Lead teams: communication, delegation, feedback.', 'Plan a team project with roles and deadlines.', [
      'delegation|assigning tasks to others|giving design to a teammate|doing everything yourself',
      'feedback|information to improve performance|specific praise plus one fix|silent resentment',
      'deadline|the date work must be done|poster due Friday|“sometime soon” is not a deadline',
      'accountability|owning your commitments|reporting progress honestly|blaming teammates',
    ]],
    [11, 'Law & Ethics', 'Business law and ethics basics', 'Know business structures, contracts, and ethical duties.', 'Compare sole proprietorship, LLC, and corporation.', [
      'sole proprietorship|one owner, simplest structure|a solo lawn business|an LLC separates liability',
      'LLC|limited liability company protecting personal assets|owner not personally liable for most debts|a sole proprietor is fully liable',
      'contract|binding agreement with offer, acceptance, consideration|a signed service agreement|a casual promise may not bind',
      'business ethics|doing right beyond what law requires|honest advertising|legal but deceptive pricing',
    ]],
    [12, 'Finance', 'Investing basics: stocks and bonds', 'Understand stocks, bonds, risk, and diversification.', 'Build a sample diversified portfolio and explain risk.', [
      'stock|partial ownership in a company|owning shares of a retailer|a bond is a loan',
      'bond|lending money for interest payments|a government bond|stock ownership',
      'diversification|spreading investments to reduce risk|stocks + bonds + savings|all money in one stock',
      'risk and return|higher potential return means higher risk|stocks swing more than savings|guaranteed high returns are scams',
    ]],
    [12, 'Finance', 'Taxes and paychecks', 'Read a paycheck and understand income tax basics.', 'Explain gross vs net pay and file a sample return.', [
      'gross pay|pay before deductions|$600 gross for the week|net is take-home',
      'net pay|take-home pay after deductions|$470 deposited|gross is before taxes',
      'withholding|tax taken out of each paycheck|federal withholding|a bonus is extra pay',
      'W-2|yearly form of wages and taxes withheld|using W-2 to file taxes|a pay stub is per-period',
    ]],
    [12, 'Entrepreneurship', 'Business plan and pitch', 'Write a business plan and pitch it.', 'Present a plan with market, costs, and projections.', [
      'business plan|document describing goals and how to reach them|market, costs, marketing sections|a single slogan',
      'startup costs|money needed before opening|equipment and first inventory|monthly rent is operating cost',
      'cash flow|money moving in and out over time|profitable but cash-poor months|profit on paper only',
      'pitch|a short persuasive presentation|2-minute investor pitch|a 40-page report',
    ]],
    [12, 'Careers', 'Careers, resumes, and interviews', 'Build a resume and practice interviewing.', 'Produce a resume and complete a mock interview.', [
      'resume|one-page summary of experience and skills|jobs, skills, education|a full life story',
      'cover letter|letter explaining fit for a job|tailored to the posting|copying your resume word for word',
      'networking|building professional relationships|asking a mentor for advice|only applying online silently',
      'reference|someone who can vouch for your work|a former manager|your best friend with no work link',
    ]],
  ],
};

const BIOLOGY: CourseDef = {
  subject: 'Biology',
  prefix: 'BIO',
  sortBase: 3200,
  skills: [
    [10, 'Cells', 'Cell structure and organelles', 'Identify organelles and their jobs in plant and animal cells.', 'Label a cell diagram and explain 6 organelles.', [
      'cell|the smallest unit of life|a skin cell|a rock is not made of cells',
      'nucleus|control center holding DNA|nucleus directs cell activities|mitochondria make energy',
      'mitochondria|organelles producing most cell energy (ATP)|muscle cells have many|chloroplasts do photosynthesis',
      'chloroplast|plant organelle capturing sunlight for photosynthesis|leaf cells are green with chloroplasts|animal cells lack chloroplasts',
    ]],
    [10, 'Cells', 'Membranes, diffusion, and osmosis', 'Explain how materials move across cell membranes.', 'Predict osmosis outcomes in 4 scenarios.', [
      'cell membrane|the boundary controlling what enters/leaves|selective barrier around the cell|cell wall is rigid support in plants',
      'diffusion|movement from high to low concentration|perfume spreading in a room|active transport needs energy',
      'osmosis|diffusion of water across a membrane|raisins swelling in water|sugar diffusing is not osmosis',
      'active transport|moving materials against the gradient using energy|pumping ions into a cell|diffusion is passive',
    ]],
    [10, 'Energy', 'Photosynthesis and cellular respiration', 'Compare photosynthesis and respiration equations.', 'Balance both equations and explain the cycle.', [
      'photosynthesis|plants convert sunlight, water, CO2 into glucose and oxygen|leaves making sugar|animals cannot photosynthesize',
      'cellular respiration|cells break glucose with oxygen to release ATP|muscles respiring during exercise|breathing is gas exchange, not cellular respiration',
      'ATP|the cell’s energy currency|ATP powers muscle contraction|glucose is stored energy',
      'chlorophyll|green pigment absorbing light|chlorophyll makes leaves green|hemoglobin carries oxygen in blood',
    ]],
    [10, 'Genetics', 'DNA, genes, and proteins', 'Explain how DNA codes for proteins.', 'Trace DNA → RNA → protein for a gene.', [
      'DNA|the molecule storing genetic instructions|double helix in the nucleus|RNA is single-stranded messenger',
      'gene|a DNA segment coding for a trait/protein|gene for eye color|a chromosome holds many genes',
      'chromosome|a packaged strand of DNA|humans have 46 chromosomes|one gene is a small part',
      'protein|molecule built from amino acids doing cell jobs|enzymes are proteins|DNA itself is not a protein',
    ]],
    [11, 'Genetics', 'Mendel, Punnett squares, inheritance', 'Predict offspring traits with Punnett squares.', 'Solve monohybrid and dihybrid crosses.', [
      'allele|a version of a gene|B for brown eyes, b for blue|a gene is the location, allele the version',
      'dominant|allele shown when present|Bb shows brown|recessive needs two copies',
      'recessive|allele shown only with two copies|bb shows blue|Bb hides recessive',
      'genotype vs phenotype|genotype is genes, phenotype is appearance|Bb genotype, brown phenotype|phenotype is not the DNA code',
    ]],
    [11, 'Genetics', 'Mutations and genetic variation', 'Explain mutations and sources of variation.', 'Classify mutations and their effects.', [
      'mutation|a change in DNA sequence|a swapped base in a gene|a haircut is not a mutation',
      'point mutation|one base changed|sickle cell from one base change|deleting many bases is larger',
      'variation|differences among individuals|varied beak sizes in finches|clones have little variation',
      'sexual reproduction|mixing genes from two parents creates variation|offspring differ from parents|bacteria dividing make clones',
    ]],
    [11, 'Evolution', 'Natural selection and evidence', 'Explain natural selection and lines of evidence.', 'Apply selection to a population scenario.', [
      'natural selection|traits helping survival become more common|dark moths surviving on sooty trees|individuals evolving on purpose',
      'adaptation|an inherited trait aiding survival|cactus spines conserving water|a learned trick is not adaptation',
      'fossil record|preserved remains showing change over time|transitional fossils|a single modern bone',
      'common ancestor|shared ancestor of species|humans and chimps share one|unrelated species converging',
    ]],
    [11, 'Ecology', 'Ecosystems, food webs, cycles', 'Model food webs and matter cycles.', 'Build a food web and trace carbon flow.', [
      'producer|organism making its own food|grass, algae|a deer eating grass is a consumer',
      'consumer|organism eating others|herbivores, carnivores|plants are producers',
      'decomposer|breaks down dead matter|fungi and bacteria|a lion is a consumer',
      'carbon cycle|carbon moving through air, life, earth|photosynthesis pulls CO2 in|water cycle is H2O movement',
    ]],
    [12, 'Human Body', 'Human body systems in depth', 'Integrate nervous, endocrine, and immune systems.', 'Explain feedback loops in two systems.', [
      'neuron|nerve cell carrying signals|neurons firing to muscles|hormones travel in blood',
      'hormone|chemical messenger in the blood|insulin regulating sugar|nerve signals are electrical',
      'homeostasis|keeping internal conditions stable|body temperature near 98.6°F|fever is a raised set point',
      'feedback loop|output adjusting the process|insulin lowering blood sugar|one-way signaling with no adjustment',
    ]],
    [12, 'Microbiology', 'Bacteria, viruses, and disease', 'Compare bacteria and viruses and disease spread.', 'Explain why antibiotics do not treat viruses.', [
      'bacterium|single-celled living organism|E. coli in the gut|a virus is not a cell',
      'virus|nonliving particle needing a host cell|flu virus infecting cells|bacteria reproduce alone',
      'antibiotic|medicine killing bacteria|penicillin for strep|antibiotics do not kill viruses',
      'vaccine|prepares immunity before infection|MMR vaccine|antibiotics treat, vaccines prevent',
    ]],
    [12, 'Biotech', 'Biotechnology and ethics', 'Explain genetic engineering, CRISPR, and ethical debates.', 'Argue both sides of a biotech issue.', [
      'genetic engineering|directly modifying DNA|insulin made by engineered bacteria|selective breeding is slower, indirect',
      'CRISPR|a tool to edit genes precisely|cutting DNA at a chosen spot|a microscope only observes',
      'GMO|organism with engineered genes|Bt corn resisting pests|a hybrid bred traditionally',
      'bioethics|moral questions in biology and medicine|editing human embryos debate|lab safety rules alone',
    ]],
    [12, 'Ecology', 'Biodiversity and conservation', 'Assess biodiversity loss and conservation strategies.', 'Propose a conservation plan for a local species.', [
      'biodiversity|variety of life in an area|rainforest species richness|a single-species lawn',
      'keystone species|species with outsized ecosystem impact|sea otters controlling urchins|a common grass',
      'invasive species|non-native species causing harm|kudzu smothering trees|native wildflowers',
      'habitat fragmentation|breaking habitats into isolated pieces|a highway splitting a forest|one large connected reserve',
    ]],
  ],
};

const TRADES: CourseDef = {
  subject: 'Trade Skills',
  prefix: 'TRD',
  sortBase: 3300,
  skills: [
    [10, 'Safety', 'Shop safety and PPE', 'Use PPE and follow shop safety rules.', 'Pass a safety check and identify PPE for 5 tasks.', [
      'PPE|personal protective equipment|safety glasses, gloves, ear protection|a hoodie is not PPE',
      'lockout/tagout|locking machines off during repair|lock on a saw switch|just turning it off',
      'eye protection|glasses or goggles against flying debris|wearing glasses when grinding|sunglasses are not rated protection',
      'hazard|anything that can cause harm|a frayed cord|a tidy, guarded tool',
    ]],
    [10, 'Tools', 'Hand tools and measurement', 'Use tape measures, levels, squares, and hand tools.', 'Measure and mark lumber accurately to 1/16 inch.', [
      'tape measure|flexible ruler for lengths|measuring a board|a level checks flatness',
      'level|tool showing if something is horizontal|leveling a shelf|a square checks corners',
      'speed square|triangular tool for angles and marking|marking a 90° cut|a tape measure for length',
      'stud|vertical framing lumber in walls|finding a stud to hang a shelf|drywall alone holds little weight',
    ]],
    [10, 'Carpentry', 'Carpentry basics: cutting and fastening', 'Cut lumber safely and join with nails and screws.', 'Build a small box or frame square and sturdy.', [
      'crosscut|cutting across the wood grain|cutting a board to length|ripping along the grain',
      'pilot hole|small hole drilled before a screw|preventing wood splitting|screwing without one in hardwood',
      'countersink|sinking a screw head flush|flush screw heads|a screw sticking out',
      'square|corners at exactly 90 degrees|checking diagonals match|a crooked frame',
    ]],
    [10, 'Careers', 'Trade careers overview', 'Compare trades: electrical, plumbing, HVAC, welding, carpentry.', 'Research 3 trades: pay, training, outlook.', [
      'apprenticeship|paid training working under experts|electrician apprenticeship|unpaid classroom only',
      'journeyman|fully qualified tradesperson|journeyman plumber|an apprentice is still learning',
      'license|official permission to do regulated work|electrical license|a hobbyist doing unlicensed panel work',
      'certification|proof of skill from an organization|EPA 608 for HVAC refrigerants|a diploma alone',
    ]],
    [11, 'Electrical', 'Electrical basics and safety', 'Understand circuits, voltage, current, and safe practices.', 'Wire a simple circuit and test with a multimeter.', [
      'voltage|electrical pressure, measured in volts|120V household outlet|current is flow',
      'current|flow of electricity, measured in amps|15-amp breaker|voltage is pressure',
      'circuit|a complete loop for current|battery to bulb and back|a broken wire stops flow',
      'breaker|switch that trips to stop overloads|breaker tripping on a short|a fuse melts instead',
    ]],
    [11, 'Plumbing', 'Plumbing basics', 'Identify pipes, valves, traps, and fix simple leaks.', 'Replace a faucet washer and explain traps.', [
      'P-trap|U-shaped pipe holding water to block sewer gas|under every sink|a straight pipe lets gas in',
      'shut-off valve|stops water to a fixture|valve under the sink|the main line to the street',
      'PVC|plastic pipe for drains and some supply|white drain pipe|copper is metal supply pipe',
      'water pressure|force pushing water through pipes|low pressure from a clog|water volume is amount',
    ]],
    [11, 'Welding', 'Welding and metalwork basics', 'Understand MIG, stick, and TIG welding and safety.', 'Compare welding types and PPE needs.', [
      'MIG welding|wire-fed welding, beginner friendly|MIG for auto body|TIG is slower and precise',
      'stick welding|rod welding, good outdoors|stick on farm equipment|MIG wire in wind blows gas away',
      'welding helmet|auto-darkening eye and face protection|shade for arc brightness|sunglasses never protect from arc',
      'bead|the line of melted metal joining parts|a smooth even bead|a weld with holes is weak',
    ]],
    [11, 'HVAC & Auto', 'HVAC and automotive basics', 'Explain heating/cooling cycles and car maintenance.', 'Perform basic car checks and explain HVAC cycle.', [
      'refrigerant|chemical absorbing and releasing heat|AC refrigerant cycle|water in a radiator is coolant',
      'thermostat|controls temperature by switching systems|setting 72°F|a thermometer only measures',
      'oil change|replacing engine oil and filter|every 5,000–7,500 miles|topping coolant is different',
      'tire pressure|air pressure measured in PSI|checking with a gauge|eyeballing tires is unreliable',
    ]],
    [12, 'Construction', 'Blueprints and estimating', 'Read blueprints and estimate materials and cost.', 'Estimate materials for a small deck or shed.', [
      'blueprint|scaled drawing of a building|floor plan with dimensions|a photo of a house',
      'scale|drawing size compared to real size|1/4 inch = 1 foot|full-size drawings',
      'estimate|calculated guess of materials and cost|boards, screws, concrete list|a final invoice',
      'joist|horizontal framing supporting a floor|deck joists|studs are vertical',
    ]],
    [12, 'Business of Trades', 'Estimates, invoices, and customers', 'Price jobs, write invoices, and communicate professionally.', 'Write an estimate and invoice for a sample job.', [
      'estimate|price given before work begins|written estimate for a deck|an invoice bills after',
      'invoice|bill requesting payment|invoice due in 30 days|a quote is before work',
      'labor vs materials|work time cost vs parts cost|4 hours labor + $200 parts|total price alone hides the split',
      'change order|agreed change to the original job|adding a window mid-build|doing extra work free silently',
    ]],
    [12, 'Certifications', 'Certifications and licensing paths', 'Map paths: OSHA, EPA, CDL, welding certs, apprenticeships.', 'Build a personal certification roadmap.', [
      'OSHA|workplace safety administration and training|OSHA 10 card|a driver’s license',
      'CDL|commercial driver’s license for trucks|CDL for semi driving|a regular license for cars',
      'trade school|school teaching hands-on trade skills|welding program|a four-year university',
      'union apprenticeship|training through a trade union|IBEW electrical apprenticeship|learning alone with no mentor',
    ]],
    [12, 'Capstone', 'Trade capstone project', 'Plan and complete a real project with budget and timeline.', 'Deliver a finished project with cost/time records.', [
      'scope|what the project includes and excludes|build shed, not fence|unlimited additions',
      'timeline|schedule of project steps|framing week 1, roof week 2|working with no plan',
      'quality check|inspecting work against standards|checking square and level|hiding mistakes under paint',
      'punch list|final list of fixes before done|touch-ups and adjustments|the original estimate',
    ]],
  ],
};

/* ===========================================================================
   ELECTIVES (Shanna: drama/theater + "whatever else you think will help")
=========================================================================== */

const DRAMA: CourseDef = {
  subject: 'Drama & Theater',
  prefix: 'DRM',
  sortBase: 4000,
  skills: [
    [9, 'Acting Basics', 'Expressing feelings with face and body', 'Show emotions without words using face and body.', 'Act out 6 emotions silently so others can guess them.', [
      'expression|showing feelings with your face and body|a surprised face with wide eyes|standing still with no expression',
      'pantomime|acting without speaking|pretending to pull a heavy rope|talking through a scene',
      'character|the person an actor pretends to be|playing a brave knight|being yourself on stage',
      'audience|the people watching a performance|families watching a play|the actors on stage',
    ]],
    [9, 'Voice', 'Using your stage voice', 'Speak clearly and loudly enough for the back row.', 'Deliver 5 lines with clear stage voice.', [
      'projection|speaking so the whole room hears without shouting|voice reaching the back row|yelling until your throat hurts',
      'diction|pronouncing words clearly|saying every ending sound|mumbling words together',
      'pace|how fast or slow you speak|slowing down for important lines|rushing through lines',
      'warm-up|exercises preparing voice and body|tongue twisters before a show|jumping straight on stage cold',
    ]],
    [9, 'Improv', 'Improvisation games', 'Make up scenes on the spot and say "yes, and…"', 'Play 3 improv games building on partners’ ideas.', [
      'improvisation|making up a scene without a script|inventing a scene from a suggestion|reading memorized lines',
      'yes, and|accepting and building on a partner’s idea|"Yes, and the dragon is friendly!"|saying "no, that’s wrong"',
      'offer|an idea a partner gives in improv|pretending to hold a puppy|ignoring your partner',
      'blocking|rejecting a partner’s idea and stopping the scene|saying "that’s not real"|building on the idea',
    ]],
    [10, 'Script Reading', 'Reading a script', 'Read dialogue, stage directions, and character names in a script.', 'Read a scene aloud following stage directions.', [
      'script|the written words and directions for a play|a printed play script|a novel with chapters',
      'dialogue|the words characters say|lines after a character’s name|stage directions are not spoken',
      'stage direction|instructions for movement or feeling, usually in parentheses|(whispering) or (exits left)|the spoken lines',
      'scene|one part of a play in one place and time|Act 1, Scene 2 in the kitchen|the whole play',
    ]],
    [10, 'Acting Basics', 'Memorizing lines and rehearsal', 'Memorize lines using repetition and cue words.', 'Memorize and perform a 10-line scene.', [
      'memorize|learn lines so you know them by heart|reciting without the script|reading off the page',
      'cue|the line or signal telling you it is your turn|your cue is "the door is open"|your own line is not your cue',
      'rehearsal|practicing a play before performing|running the scene three times|opening night performance',
      'blocking (stage)|where actors move and stand on stage|moving downstage on your line|rejecting improv offers',
    ]],
    [10, 'Stagecraft', 'Costumes, props, and sets', 'Use costumes, props, and simple sets to tell a story.', 'Design costume/prop list for a scene and perform it.', [
      'prop|an object actors use on stage|a pretend sword|the painted backdrop is set',
      'costume|clothing that shows character|a crown for the queen|everyday clothes with no thought',
      'set|the scenery showing where the scene happens|painted trees for a forest|an actor’s hat is a costume',
      'backstage|the hidden area where actors prepare|waiting backstage for your cue|the audience seats',
    ]],
    [10, 'Acting', 'Character development', 'Build a character: wants, obstacles, and physicality.', 'Perform a character with a clear want and obstacle.', [
      'objective|what a character wants in a scene|wanting to win the contest|the actor’s personal goal',
      'obstacle|what stands in the character’s way|a locked door, a rival|an easy path with no conflict',
      'physicality|how a character moves and holds their body|a proud king standing tall|only the words spoken',
      'backstory|the character’s imagined history|she grew up by the sea|the script’s stage directions',
    ]],
    [11, 'Improv', 'Long-form improv and storytelling', 'Build longer improvised stories with beginning, middle, end.', 'Perform a 3-minute improvised story.', [
      'story arc|beginning, middle, and end of a story|problem, struggle, resolution|random events with no ending',
      'status|relative power between characters|a boss and an employee|two equals chatting',
      'callback|bringing back an earlier joke or idea|repeating the funny line at the end|a brand-new idea',
      'ensemble|the whole acting team working together|listening and supporting partners|one star hogging scenes',
    ]],
    [11, 'Script Work', 'Analyzing a play', 'Analyze theme, conflict, and character arcs in a play.', 'Write an analysis of a play’s conflict and theme.', [
      'theme|the big idea a play explores|greed destroys families|the list of characters',
      'conflict|the central struggle driving the story|character vs society|a peaceful scene with no tension',
      'character arc|how a character changes over the play|selfish to generous|a character who never changes',
      'subtext|meaning under the words|saying "fine" while furious|the literal dictionary meaning',
    ]],
    [11, 'Stagecraft', 'Stage directions and theater spaces', 'Use stage areas (upstage/downstage, stage left/right) and theater types.', 'Block a scene using correct stage terminology.', [
      'upstage|the back of the stage, away from audience|moving upstage to the door|downstage is toward audience',
      'downstage|the front of the stage, closest to audience|delivering a line downstage|the back wall',
      'stage left|the actor’s left when facing the audience|exiting stage left|the audience’s left',
      'proscenium|a theater with a picture-frame stage|a school auditorium stage|theater in the round surrounds actors',
    ]],
    [12, 'Acting', 'Monologues and audition technique', 'Choose, prepare, and perform a monologue; slate for auditions.', 'Perform a 1–2 minute monologue with a slate.', [
      'monologue|a long speech by one character|a solo speech to the audience|dialogue between two people',
      'slate|introducing yourself before an audition piece|"Hi, I’m Rhea, reading for Jo"|the monologue itself',
      'cold reading|performing a script you just received|audition sides handed out at the door|a memorized piece',
      'typecasting|casting based on fitting a type|playing similar roles repeatedly|playing against type',
    ]],
    [12, 'Directing', 'Directing basics', 'Direct a scene: vision, casting, blocking, notes.', 'Direct peers in a short scene with a concept.', [
      'director|the person guiding the artistic vision|giving notes after rehearsal|the playwright writes the script',
      'concept|the director’s unifying idea for a production|setting the play in the 1950s|random choices with no idea',
      'casting|choosing actors for roles|casting the lead|building the set',
      'note|feedback given to improve performance|"take a beat before answering"|a musical note',
    ]],
    [12, 'Theater History', 'Theater history and styles', 'Survey Greek, Shakespeare, realism, and musical theater.', 'Compare 3 theater styles with examples.', [
      'Greek theater|ancient plays with chorus and masks|tragedies in amphitheaters|modern musicals',
      'chorus|a group commenting on the action|Greek chorus narrating|a solo monologue',
      'realism|theater imitating real life|everyday dialogue and rooms|fantasy with talking trees',
      'musical theater|plays told with songs and dance|a show with big dance numbers|a silent mime show',
    ]],
    [12, 'Production', 'Producing a performance', 'Plan a full small production: budget, schedule, publicity.', 'Produce a performance with budget and program.', [
      'producer|person organizing money and logistics|booking the venue|acting the lead role',
      'budget|planned income and expenses|ticket sales vs costume costs|spending without tracking',
      'call time|when actors must arrive|call time 6pm, show 7pm|the audience arrival time',
      'program|printed guide listing cast and scenes|cast list in the program|the script actors memorize',
    ]],
  ],
};

const MUSIC: CourseDef = {
  subject: 'Music',
  prefix: 'MUS',
  sortBase: 4100,
  skills: [
    [0, 'Rhythm', 'Steady beat and clapping rhythms', 'Keep a steady beat and echo clapping patterns.', 'Clap the beat through a song and echo 4 patterns.', [
      'beat|the steady pulse of music, like a heartbeat|clapping along evenly|random clapping',
      'rhythm|patterns of long and short sounds over the beat|clap-clap-rest-clap|the steady beat itself',
      'tempo|how fast or slow the beat goes|a fast marching tempo|how loud music is',
      'rest|a silence in music|pausing for one beat|a held long note',
    ]],
    [0, 'Listening', 'High/low, loud/soft sounds', 'Tell high from low and loud from soft sounds.', 'Sort 10 sounds by pitch and volume.', [
      'pitch|how high or low a sound is|a bird chirp is high|a drum thump is low',
      'dynamics|how loud or soft music is|whisper-soft singing|fast versus slow is tempo',
      'melody|the main tune you can hum|singing the tune|the beat underneath',
      'instrument|something that makes musical sounds|piano, drum, flute|a chair',
    ]],
    [1, 'Rhythm', 'Quarter and half notes', 'Read and clap quarter notes, half notes, and rests.', 'Clap 8 rhythm patterns from notation.', [
      'quarter note|a note worth one beat|ta — one clap|a half note lasts two',
      'half note|a note worth two beats|ta-a held two beats|a quarter note is one',
      'measure|a group of beats between bar lines|4 beats in a measure|a single note',
      'bar line|the line dividing measures|lines across the staff|a note head',
    ]],
    [2, 'Notes', 'Staff, treble clef, and note names', 'Name notes on the treble staff lines and spaces.', 'Name 10 treble notes correctly.', [
      'staff|five lines where music is written|notes sit on lines and spaces|a single line',
      'treble clef|the symbol for higher notes, also called G clef|the curly symbol at the start|bass clef is for low notes',
      'lines EGBDF|treble line notes bottom to top: Every Good Boy Does Fine|E-G-B-D-F|spaces spell FACE',
      'spaces FACE|treble space notes spell FACE|F-A-C-E|lines are EGBDF',
    ]],
    [3, 'Notes', 'Scales and the C major scale', 'Sing/play the C major scale and understand whole/half steps.', 'Play or sing C major scale up and down.', [
      'scale|notes in order from low to high|C D E F G A B C|random notes',
      'whole step|distance of two piano keys|C to D|E to F is a half step',
      'half step|distance of one piano key|E to F, B to C|C to D is whole',
      'octave|from one note to the next same-named note|C to the next C|C to G is a fifth',
    ]],
    [4, 'Instruments', 'Instrument families', 'Identify strings, woodwinds, brass, and percussion.', 'Classify 12 instruments by family.', [
      'string family|instruments with vibrating strings|violin, guitar, harp|trumpet is brass',
      'woodwind family|instruments using air and reeds or edge|flute, clarinet, saxophone|drums are percussion',
      'brass family|metal instruments buzzed with lips|trumpet, trombone|violin is strings',
      'percussion family|instruments you hit, shake, or scrape|drums, xylophone|flute is woodwind',
    ]],
    [5, 'Theory', 'Key signatures and time signatures', 'Read key and time signatures in simple pieces.', 'Identify key/time signatures in 6 excerpts.', [
      'key signature|sharps/flats at the start showing the key|one sharp = G major|the time signature numbers',
      'time signature|numbers showing beats per measure|4/4 means four quarter beats|key signature shows sharps',
      'sharp|raises a note by a half step|F#|flat lowers a note',
      'flat|lowers a note by a half step|Bb|sharp raises a note',
    ]],
    [6, 'Theory', 'Intervals and chords', 'Build major/minor triads and name simple intervals.', 'Build 6 triads and name intervals to an octave.', [
      'interval|distance between two notes|C to G is a fifth|a chord has 3+ notes',
      'triad|a three-note chord|C-E-G is C major|two notes is an interval',
      'major chord|bright-sounding triad|C major sounds happy|minor sounds sadder',
      'minor chord|darker-sounding triad|A minor|major is brighter',
    ]],
    [7, 'Listening', 'Music history listening', 'Recognize Baroque, Classical, Romantic, and modern styles.', 'Match 6 excerpts to eras with reasons.', [
      'Baroque|1600s–1750 ornate music, Bach and Handel|harpsichord and counterpoint|jazz improvisation',
      'Classical era|1750–1820 balanced, clear music, Mozart and Haydn|symphonies with clear themes|Romantic emotional extremes',
      'Romantic era|1800s expressive, emotional music, Chopin|big orchestras, personal feeling|Baroque ornamentation',
      'composer|person who writes music|Beethoven composed symphonies|a performer plays music',
    ]],
    [8, 'Creation', 'Composing a melody', 'Compose an 8-measure melody with form.', 'Compose and perform an 8-measure melody.', [
      'phrase|a musical sentence|a 4-measure phrase|a single note',
      'form|the structure of a piece, like AABA|verse-chorus form|random sections',
      'repetition|repeating patterns to make music memorable|a repeated chorus|never repeating anything',
      'cadence|the ending of a phrase, like punctuation|a final-sounding ending|the opening notes',
    ]],
    [9, 'Ensemble & Theory', 'Reading music and ensemble skills', 'Read rhythms and melodies in treble and bass clef and hold an independent part in an ensemble.', 'Sight-read a short melody and perform an independent ensemble part.', [
      'sight-reading|performing written music at first sight|reading a new melody without rehearsing it first|memorizing a song by ear',
      'bass clef|the symbol for lower notes, also called F clef|left-hand piano notes|treble clef is for higher notes',
      'ensemble|a group performing music together|a band or choir holding separate parts|a solo performer alone',
      'key signature|sharps or flats at the start showing the key|one sharp means G major or E minor|a time signature shows beats per measure',
    ]],
    [10, 'Theory', 'Harmony and chord progressions', 'Use I–IV–V–vi progressions and voice leading basics.', 'Harmonize a melody with a 4-chord progression.', [
      'chord progression|a series of chords in order|I–V–vi–IV pop progression|a single chord',
      'tonic|the home chord, I|C major in key of C|the dominant is V',
      'dominant|the V chord pulling home|G major in key of C|tonic is home',
      'voice leading|moving chord notes smoothly|keeping common tones|jumping every note wildly',
    ]],
    [11, 'Production', 'Music production basics', 'Record and mix with DAW basics: tracks, levels, effects.', 'Produce a 1-minute track with 3 layers.', [
      'DAW|digital audio workstation software|GarageBand, FL Studio|a piano is an instrument',
      'track|one recorded layer in a DAW|drum track, vocal track|the whole song mix',
      'mixing|balancing levels of tracks|turning vocals up over drums|recording the parts',
      'sample|a short recorded sound reused in music|a drum loop sample|a live guitar take',
    ]],
    [12, 'Careers', 'Music careers and portfolio', 'Explore music careers and assemble a portfolio/demo.', 'Present a demo and career research.', [
      'demo|a recording showing your music|a 3-song demo|a concert ticket',
      'royalty|payment when music is used or sold|streaming royalties|a one-time concert fee',
      'copyright (music)|rights over compositions and recordings|registering a song|playing in your bedroom',
      'session musician|hired player for recordings|studio guitarist|the featured artist',
    ]],
  ],
};

const SPANISH: CourseDef = {
  subject: 'Spanish',
  prefix: 'SPA',
  sortBase: 4200,
  skills: [
    [3, 'Greetings', 'Greetings and introductions', 'Say hello, goodbye, please, thank you, and introduce yourself.', 'Hold a greeting exchange and introduce yourself.', [
      'hola|hello — say OH-lah|¡Hola! (hello!)|adiós means goodbye',
      'buenos días|good morning — say BWEH-nohs DEE-ahs|¡Buenos días! (good morning!)|buenas noches means good night',
      '¿cómo estás?|how are you? — say KOH-moh ehs-TAHS|¿Cómo estás? (how are you?)|estoy bien means I am well',
      'estoy bien|I am well — say ehs-TOY bee-EHN|Estoy bien, gracias (I am well, thank you)|¿cómo estás? asks how you are',
      'me llamo|my name is — say meh YAH-moh|Me llamo Rhea (my name is Rhea)|¿cómo te llamas? asks the name',
      '¿cómo te llamas?|what is your name? — say KOH-moh teh YAH-mahs|¿Cómo te llamas? (what is your name?)|me llamo gives your name',
      'por favor|please — say por fah-VOR|Agua, por favor (water, please)|gracias means thank you',
      'gracias|thank you — say GRAH-see-ahs|Muchas gracias (thank you very much)|por favor means please',
      'adiós|goodbye — say ah-dee-OHS|¡Adiós! (goodbye!)|hola means hello',
    ]],
    [3, 'Vocabulary', 'Colors and numbers 1–20', 'Name 8 colors and count from 1 to 20 in Spanish.', 'Name 8 colors and count to 20.', [
      'rojo|red — say ROH-hoh|🍎 la manzana roja — the red apple|azul means blue, not red',
      'azul|blue — say ah-SOOL|☁️ el cielo azul — the blue sky|verde means green, not blue',
      'verde|green — say VEHR-deh|🌿 la hoja verde — the green leaf|amarillo means yellow, not green',
      'amarillo|yellow — say ah-mah-REE-yoh|☀️ el sol amarillo — the yellow sun|naranja means orange, not yellow',
      'naranja|orange — say nah-RAHN-hah|🍊 la naranja naranja — the orange orange (fruit)|morado means purple, not orange',
      'morado|purple — say moh-RAH-doh|🍇 las uvas moradas — the purple grapes|rosa means pink, not purple',
      'rosa|pink — say ROH-sah|🌸 la flor rosa — the pink flower|negro means black, not pink',
      'negro|black — say NEH-groh|🐈‍⬛ el gato negro — the black cat|rojo means red, not black',
      'uno|one (1) — say OO-noh|1 = uno: ●|dos means two (2), not one',
      'dos|two (2) — say DOHS|2 = dos: ●●|tres means three (3), not two',
      'tres|three (3) — say TREHS|3 = tres: ●●●|cuatro means four (4), not three',
      'cuatro|four (4) — say KWAH-troh|4 = cuatro: ●●●●|cinco means five (5), not four',
      'cinco|five (5) — say SEEN-koh|5 = cinco: ●●●●●|seis means six (6), not five',
      'seis|six (6) — say SAYS|6 = seis: ●●●●●●|siete means seven (7), not six',
      'siete|seven (7) — say see-EH-teh|7 = siete: ●●●●●●●|ocho means eight (8), not seven',
      'ocho|eight (8) — say OH-choh|8 = ocho: ●●●●●●●●|nueve means nine (9), not eight',
      'nueve|nine (9) — say NWEH-veh|9 = nueve: ●●●●●●●●●|diez means ten (10), not nine',
      'diez|ten (10) — say dee-EHS|10 = diez: ●●●●●●●●●●|once means eleven (11), not ten',
      'once|eleven (11) — say OHN-seh|11 = once: ●●●●●●●●●●●|doce means twelve (12), not eleven',
      'doce|twelve (12) — say DOH-seh|12 = doce: ●●●●●●●●●●●●|trece means thirteen (13), not twelve',
      'trece|thirteen (13) — say TREH-seh|13 = trece: ●●●●●●●●●●●●●|catorce means fourteen (14), not thirteen',
      'catorce|fourteen (14) — say kah-TOR-seh|14 = catorce: ●●●●●●●●●●●●●●|quince means fifteen (15), not fourteen',
      'quince|fifteen (15) — say KEEN-seh|15 = quince: ●●●●●●●●●●●●●●●|dieciséis means sixteen (16), not fifteen',
      'dieciséis|sixteen (16) — say dee-eh-see-SAYS|16 = dieciséis: ●●●●●●●●●●●●●●●●|diecisiete means seventeen (17), not sixteen',
      'diecisiete|seventeen (17) — say dee-eh-see-see-EH-teh|17 = diecisiete: ●●●●●●●●●●●●●●●●●|dieciocho means eighteen (18), not seventeen',
      'dieciocho|eighteen (18) — say dee-eh-see-OH-choh|18 = dieciocho: ●●●●●●●●●●●●●●●●●●|diecinueve means nineteen (19), not eighteen',
      'diecinueve|nineteen (19) — say dee-eh-see-NWEH-veh|19 = diecinueve: ●●●●●●●●●●●●●●●●●●●|veinte means twenty (20), not nineteen',
      'veinte|twenty (20) — say VAYN-teh|20 = veinte: ●●●●●●●●●●●●●●●●●●●●|uno means one (1), not twenty',
    ]],
    [4, 'Vocabulary', 'Family and home words', 'Name family members and 8 rooms and objects at home.', 'Label a family tree and 8 home objects.', [
      'la familia|the family — say lah fah-MEE-lee-ah|mi familia (my family)|la casa means the house',
      'la madre / la mamá|the mother / the mom — say MAH-dreh / mah-MAH|mi mamá (my mom)|el padre means the father',
      'el padre / el papá|the father / the dad — say PAH-dreh / pah-PAH|mi papá (my dad)|la madre means the mother',
      'el hermano|the brother — say ehr-MAH-noh|mi hermano (my brother)|la hermana means the sister',
      'la hermana|the sister — say ehr-MAH-nah|mi hermana (my sister)|el hermano means the brother',
      'la abuela|the grandmother — say ah-BWEH-lah|mi abuela (my grandmother)|el abuelo means the grandfather',
      'el abuelo|the grandfather — say ah-BWEH-loh|mi abuelo (my grandfather)|la abuela means the grandmother',
      'el bebé|the baby — say beh-BEH|el bebé (the baby)|el abuelo means the grandfather',
      'la casa|the house / home — say KAH-sah|mi casa (my house)|la escuela means the school',
      'la cocina|the kitchen — say koh-SEE-nah|la cocina (the kitchen)|el baño means the bathroom',
      'el baño|the bathroom — say BAH-nyoh|el baño (the bathroom)|la cocina means the kitchen',
      'el dormitorio|the bedroom — say dor-mee-TOR-ee-oh|el dormitorio (the bedroom)|la sala means the living room',
      'la sala|the living room — say SAH-lah|la sala (the living room)|el dormitorio means the bedroom',
      'la puerta|the door — say PWEHR-tah|la puerta (the door)|la ventana means the window',
      'la ventana|the window — say vehn-TAH-nah|la ventana (the window)|la puerta means the door',
      'la mesa|the table — say MEH-sah|la mesa (the table)|la silla means the chair',
      'la silla|the chair — say SEE-yah|la silla (the chair)|la mesa means the table',
    ]],
    [4, 'Phrases', 'Classroom and polite phrases', 'Use 8 classroom phrases: I don’t understand, repeat, slower, help, and more.', 'Use 8 classroom phrases in role-play.', [
      'no entiendo|I don’t understand — say noh ehn-tee-EHN-doh|No entiendo (I don’t understand)|entiendo means I understand',
      '¿puede repetir?|can you repeat? — say PWEH-deh reh-peh-TEER|¿Puede repetir, por favor? (can you repeat, please?)|más despacio means more slowly',
      'más despacio|more slowly — say mahs dehs-PAH-see-oh|Más despacio, por favor (more slowly, please)|rápido means fast',
      'necesito ayuda|I need help — say neh-seh-SEE-toh ah-YOO-dah|Necesito ayuda (I need help)|estoy bien means I am well',
      '¿cómo se dice…?|how do you say…? — say KOH-moh seh DEE-seh|¿Cómo se dice “book”? (how do you say “book”?)|no sé means I don’t know',
      'no sé|I don’t know — say noh SEH|No sé (I don’t know)|sé means I know',
      'con permiso|excuse me, to pass — say kohn pehr-MEE-soh|Con permiso (excuse me)|perdón means sorry / excuse me',
      'perdón|sorry / excuse me — say pehr-DOHN|Perdón (sorry)|gracias means thank you',
    ]],
    [5, 'Grammar', 'Ser vs estar (to be)', 'Choose ser for identity/traits and estar for states/location.', 'Use ser/estar correctly in 10 sentences.', [
      'ser|to be — identity and traits|Soy estudiante (I am a student)|Estoy cansado uses estar',
      'estar|to be — feelings and location|Estoy en casa (I am at home)|Soy de Arkansas uses ser',
      'soy|I am (ser)|Soy Rhea|estoy is I am (estar)',
      'estoy|I am (estar)|Estoy feliz hoy|soy is identity',
    ]],
    [5, 'Vocabulary', 'Food and restaurant phrases', 'Order food and name common foods.', 'Role-play ordering a meal.', [
      'quiero|I want|Quiero tacos, por favor|tengo means I have',
      'la cuenta|the check/bill|La cuenta, por favor|el menú is the menu',
      'agua|water|Un vaso de agua|leche is milk',
      'pollo|chicken|pollo con arroz|carne is meat/beef',
    ]],
    [6, 'Grammar', 'Present tense regular verbs', 'Conjugate regular -ar, -er, -ir verbs in present tense.', 'Conjugate 6 verbs for yo/tú/él/nosotros.', [
      '-ar verbs|verbs ending in -ar, like hablar (to speak)|yo hablo, tú hablas|comer is -er',
      '-er verbs|verbs ending in -er, like comer (to eat)|yo como|vivir is -ir',
      'yo / tú|I / you (informal)|yo hablo, tú hablas|él means he',
      'nosotros|we|nosotros hablamos|ellos means they',
    ]],
    [7, 'Conversation', 'Asking questions', 'Ask and answer questions with qué, dónde, cuándo, por qué.', 'Hold a 2-minute question-and-answer conversation.', [
      'qué|what|¿Qué es esto?|dónde is where',
      'dónde|where|¿Dónde está el baño?|cuándo is when',
      'cuándo|when|¿Cuándo es la fiesta?|por qué is why',
      'por qué|why|¿Por qué estudias español?|porque answers: because',
    ]],
    [8, 'Grammar', 'Past tense basics (preterite)', 'Talk about completed past actions.', 'Narrate yesterday in 6 past-tense sentences.', [
      'preterite|past tense for completed actions|ayer hablé (yesterday I spoke)|hablo is present',
      'ayer|yesterday|Ayer comí pizza|mañana is tomorrow',
      'fui|I went / I was|Fui a la escuela|voy is I go',
      'tuve|I had|Tuve un examen|tengo is I have',
    ]],
    [9, 'Culture', 'Spanish-speaking cultures', 'Explore countries, holidays, and traditions of the Spanish-speaking world.', 'Present on one country’s culture and holiday.', [
      'Día de los Muertos|Day of the Dead, honoring loved ones in Mexico|ofrendas with photos and marigolds|Halloween trick-or-treating',
      'ofrenda|an altar honoring the dead|photos, candles, favorite foods|a birthday cake',
      'tú vs usted|informal vs formal you|usted for elders and strangers|tú for friends and family',
      'sobremesa|time spent talking at the table after eating|long family sobremesa|rushing away from dinner',
    ]],
    [10, 'Grammar', 'Future and conditional', 'Talk about future plans and hypotheticals.', 'Describe future plans and wishes in 8 sentences.', [
      'ir a + infinitive|going to do something|Voy a estudiar (I’m going to study)|estudié is past',
      'mañana|tomorrow|Mañana voy a viajar|ayer is yesterday',
      'me gustaría|I would like|Me gustaría viajar|quiero is I want (direct)',
      'quisiera|I would like (polite)|Quisiera un café|tengo is I have',
    ]],
    [11, 'Conversation', 'Opinions and discussion', 'Give opinions, agree/disagree, and discuss topics.', 'Debate a topic for 3 minutes in Spanish.', [
      'creo que|I think that|Creo que es importante|no sé is I don’t know',
      'en mi opinión|in my opinion|En mi opinión, sí|según el libro is according to the book',
      'estoy de acuerdo|I agree|Estoy de acuerdo contigo|no estoy de acuerdo is disagree',
      'sin embargo|however|Sin embargo, hay problemas|también means also',
    ]],
    [12, 'Fluency', 'Real-world Spanish capstone', 'Handle real scenarios: travel, work, emergencies.', 'Complete 3 scenario role-plays fluently.', [
      'necesito ayuda|I need help|Necesito ayuda, por favor|estoy bien is I’m fine',
      '¿cuánto cuesta?|how much does it cost?|¿Cuánto cuesta esto?|es gratis means it’s free',
      'a la izquierda / derecha|to the left / right|Gire a la izquierda|derecho is straight ahead',
      'tengo una cita|I have an appointment|Tengo una cita mañana|estoy libre is I’m free',
    ]],
  ],
};

const PE: CourseDef = {
  subject: 'Physical Education',
  prefix: 'PE',
  sortBase: 4300,
  // Shanna, Dec 16: young kids' PE is EXERCISE, not big words. K-5 below is
  // movement-first with simple words; health/fitness concepts start grade 6.
  skills: [
    [0, 'Move', 'Warm up and stretch', 'Wake your body up with easy moves and gentle stretches.', 'Do a warm-up and 4 stretches with a parent nearby.', [
      'warm up|easy moves first, so your body is ready|march in place and swing your arms|run as fast as you can right away',
      'reach up tall|stretch both arms up high like you are picking apples|reach up and hold for 5 counts|bend over fast and bounce',
      'touch your toes|bend slowly and reach toward your toes|go slow and hold for 5 counts|bounce up and down hard',
      'arm circles|make big slow circles with your arms|5 circles one way, then 5 the other way|swing so fast you get dizzy',
    ]],
    [0, 'Move', 'Hop, skip, and jump', 'Hop on one foot, skip, and jump with two feet.', 'Hop, skip, and jump across the room and back.', [
      'hop|jump and land on one foot|hop 5 times on each foot|land on two feet every time',
      'jump|push off and land on two feet|jump up and land soft like a cat|land with stiff, straight legs',
      'skip|step, hop, step, hop, switching feet|skip across the room|run instead of skipping',
      'land soft|bend your knees a little when you land|quiet feet, like a cat|loud stompy landings',
    ]],
    [0, 'Move', 'Balance on one foot', 'Stand steady on one foot and walk on a line.', 'Balance on each foot for 10 counts.', [
      'balance|stand steady and do not fall|stand on one foot, arms out like wings|hold your breath and wobble',
      'arms out wide|hold your arms out to help you stay steady|arms out like an airplane|arms tight at your sides',
      'look at one spot|pick a spot and keep your eyes on it|stare at a dot on the wall|look all around the room',
      'walk the line|walk slowly with one foot in front of the other|walk on a tape line on the floor|run on the line',
    ]],
    [1, 'Move', 'Jumping jacks and marching', 'Do jumping jacks and march with high knees.', 'Do 10 jumping jacks and march for 1 minute.', [
      'jumping jack|jump with arms up and feet out, then jump back in|10 slow jumping jacks|only move your arms',
      'march in place|lift your knees up high, one then the other|march and swing your arms for 1 minute|shuffle your feet on the floor',
      'high knees|lift each knee up toward your tummy|march with high knees|keep your feet low',
      'rest and breathe|stop, breathe slow, drink some water|rest for 30 counts, then go again|keep going when you feel dizzy',
    ]],
    [1, 'Ball Play', 'Throw and catch a ball', 'Throw a soft ball and catch it with two hands.', 'Catch a soft ball 5 times.', [
      'throw|toss the ball to a person or a target|throw gently to your parent|throw as hard as you can at a face',
      'catch|watch the ball and grab it with two hands|hands up, eyes on the ball|close your eyes and hope',
      'eyes on the ball|watch the ball all the way into your hands|watch it come to you|look away while it flies',
      'soft ball|a ball that does not hurt if it bumps you|use a soft or foam ball inside|use a hard ball inside the house',
    ]],
    [1, 'Move', 'Dance and move to music', 'Dance, freeze, and move fast and slow with music.', 'Dance for one whole song.', [
      'dance|move your body with the music|spin, step, and clap with the song|stand still the whole song',
      'freeze|stop and hold very still when the music stops|freeze like a statue|keep dancing after the music stops',
      'move fast and slow|match your moves to the music|fast steps for fast music, slow steps for slow music|always move the same speed',
      'take up space safely|dance where you will not bump things|clear a space first|dance next to a table corner',
    ]],
    [2, 'Ball Play', 'Kick a ball', 'Kick a ball to a target and stop it with your foot.', 'Kick a ball to a target 5 times.', [
      'kick|swing your leg and tap the ball with your foot|kick gently to a target|kick with your toes pointed down hard',
      'stop the ball|put your foot on top of the ball to stop it|trap the ball under your foot|chase it forever',
      'aim|look at where you want the ball to go|look at the target, then kick|kick without looking',
      'inside of your foot|the flat side of your foot, best for aiming|tap with the inside of your foot|kick with the tip of your toes',
    ]],
    [2, 'Move', 'Run, walk, and gallop', 'Run, walk, and gallop like a horse, then rest.', 'Run, walk, and gallop across the yard or room.', [
      'gallop|step together, step together, same foot first, like a horse|gallop across the room|switch feet like skipping',
      'run|move fast with big steps|run to the fence and back|run where you might trip',
      'walk to rest|slow down and walk so your body can rest|walk and breathe after running|sit down right away every time',
      'drink water|take sips of water when you exercise|drink water before and after|drink only soda',
    ]],
    [2, 'Move', 'Cool down and breathe', 'Slow down, stretch, and breathe after exercise.', 'Do a cool-down after playing hard.', [
      'cool down|easy moves at the end, so your body slows down|walk slow and stretch at the end|stop all at once and flop down',
      'breathe slow|breathe in slow, breathe out slow|smell the flower, blow out the candle|breathe fast and shallow',
      'stretch slow|reach and hold, no bouncing|hold each stretch for 10 counts|bounce while you stretch',
      'heart beat|the thump you feel in your chest after moving|feel your heart thump, then feel it slow down|your heart stops when you rest',
    ]],
    [3, 'Exercise', 'Exercise time: move your whole body', 'Do a fun exercise set: jumping jacks, hops, marching, and stretches.', 'Finish the whole exercise set with a parent nearby.', [
      'warm up first|march and stretch easy before you exercise hard|march in place for 1 minute first|start with the hardest move',
      'jumping jacks|jump with arms up and feet out, then back in|do 10 jumping jacks, rest, do 10 more|hold your breath the whole time',
      'squats|bend your knees like you are sitting in a chair, then stand up|do 8 slow squats|let your knees fall in together',
      'cool down last|walk slow, stretch, and breathe at the end|stretch and breathe slow to finish|end by running as fast as you can',
    ]],
    [3, 'Exercise', 'Balance and stretch like yoga', 'Hold balance poses and stretch slow like yoga.', 'Hold 4 poses for 10 counts each.', [
      'tree pose|stand on one foot, other foot on your leg, arms up|hold tree pose for 10 counts|stand on a chair to do it',
      'star pose|feet wide, arms out wide like a star|make a big star with your body|curl up small',
      'reach and hold|stretch slow and hold still|reach to your toes and hold for 10 counts|bounce to reach farther',
      'breathe slow|breathe in and out slow while you hold a pose|slow breaths help you balance|hold your breath',
    ]],
    [3, 'Ball Play', 'Throw, catch, and kick', 'Throw, catch, and kick a ball to a target.', 'Throw, catch, and kick to a target 5 times each.', [
      'throw to a target|aim and toss the ball where you want it to go|throw at a laundry basket|throw without looking',
      'catch with two hands|watch the ball and catch with both hands|catch 5 in a row|catch with one hand behind your back',
      'kick to a target|tap the ball with the inside of your foot|kick between two shoes for a goal|kick as hard as you can every time',
      'take turns|share the ball and wait for your turn|take turns with your parent or a friend|grab the ball every time',
    ]],
    [4, 'Exercise', 'Run and walk laps', 'Run and walk laps and count how many you do.', 'Do laps for 10 minutes, running and walking.', [
      'lap|one trip around a track, yard, or room|count each lap out loud|one step is a lap',
      'pace yourself|start slow so you can keep going|run a little, walk a little|run your fastest first and quit',
      'run tall|head up, arms swinging, light feet|look where you are going|look down at your feet the whole time',
      'walk break|walk for a bit to rest, then run again|walk one lap, run one lap|never take a break',
    ]],
    [4, 'Exercise', 'Strong arms and legs', 'Make arms and legs strong with push-ups and squats.', 'Do wall push-ups, squats, and a plank hold.', [
      'wall push-up|hands on a wall, bend arms, push back|do 10 slow wall push-ups|let your tummy sag down',
      'squat|sit back like a chair, then stand up tall|do 10 squats, knees over feet|knees fall in together',
      'plank|hold your body straight like a board on your arms|hold a plank for 15 counts|hold your breath and shake',
      'rest between sets|rest and breathe, then do it again|rest 30 counts between sets|do it all with no rest',
    ]],
    [4, 'Games', 'Team games and fair play', 'Play games with others and play fair.', 'Play a game and show fair play.', [
      'team|people playing together on the same side|pass the ball to your team|never pass to anyone',
      'play fair|follow the rules and be kind|say good game at the end|argue about every call',
      'pass|throw or kick the ball to a teammate|pass so everyone gets a turn|keep the ball the whole game',
      'goal|the place you try to get the ball to score|kick the ball into the goal|kick the ball away from the goal',
    ]],
    [5, 'Exercise', 'Move every day', 'Make a simple plan to move and exercise every day.', 'Follow your move-every-day plan for one week.', [
      'move every day|exercise or play hard most days|ride a bike, dance, or run each day|sit all day, every day',
      'warm up and cool down|easy moves at the start and end|march first, stretch last|skip both and go hard',
      'drink water and rest|water and sleep help your body get strong|drink water and sleep well|stay up all night',
      'write it down|mark each day you exercised|put a star on the calendar|try to remember it all',
    ]],
    [5, 'Ball Play', 'Ball games practice', 'Practice throwing, catching, kicking, and dribbling.', 'Practice 4 ball skills for 15 minutes.', [
      'dribble|bounce or tap the ball again and again as you move|tap a soccer ball with small touches|carry the ball in soccer',
      'throw far|step with the other foot and throw over your shoulder|step, turn, throw|throw with both feet stuck still',
      'catch and throw back|catch, then throw it right back|play catch for 5 minutes|hold the ball and stop the game',
      'practice makes better|doing it again and again helps you learn|practice a little each day|try once and give up',
    ]],
    [5, 'Exercise', 'Stretch, breathe, and rest', 'Stretch your whole body, breathe slow, and rest well.', 'Do a full stretch set and a rest plan.', [
      'stretch every part|stretch arms, legs, back, and neck slow|hold each stretch for 15 counts|only stretch one arm',
      'breathe slow and deep|fill your lungs, then let the air out slow|breathe in for 4, out for 4|breathe fast and shallow',
      'sleep helps you grow|rest and sleep make your body strong|get a good night of sleep|stay up all night before a game',
      'stop if it hurts|pain means stop and tell a grown-up|tell your parent if something hurts|keep going when it really hurts',
    ]],
    // Grades 6-12: still a real WORKOUT first (Shanna, Dec 16) — routines
    // with sets/reps/rest and simple form cues; concepts only as support.
    [6, 'Workout', 'Bodyweight workout circuit', 'Do a full bodyweight circuit: squats, push-ups, lunges, plank.', 'Finish 2 rounds of the circuit with good form.', [
      'squats|sit back like a chair, chest up, knees track over toes|12 squats, rest 30 seconds|knees cave in, heels lift',
      'push-ups|straight line head to heels, lower with control|8-12 push-ups (knees down is fine)|sagging hips, half reps',
      'lunges|big step, both knees bend, front knee over ankle|8 lunges each leg|front knee caves inward',
      'plank|forearms down, body straight like a board, breathe|hold 30 seconds|hips sag or stick way up',
    ]],
    [6, 'Workout', 'Run and walk cardio', 'Build running stamina with run/walk intervals.', 'Complete 20 minutes of run/walk intervals.', [
      'warm up|5 minutes easy walk and leg swings first|walk, then jog easy|sprinting cold',
      'intervals|run a bit, walk a bit, repeat|run 2 minutes, walk 1 minute, repeat 6 times|run until you drop',
      'pace|speed you can hold while breathing hard but steady|you can say a few words, not chat|all-out sprint every interval',
      'cool down|walk easy and stretch at the end|5 minute walk, calf and quad stretches|stop dead and sit',
    ]],
    [7, 'Workout', 'Strength circuit: arms, legs, core', 'Train arms, legs, and core in one circuit.', 'Finish 3 rounds with 1 minute rest between rounds.', [
      'push-ups|straight body, chest to near floor, press up|10 push-ups per round|worming up with hips first',
      'squats and lunges|legs strong, knees track over toes|12 squats + 8 lunges each leg|knees cave in',
      'core work|dead bugs or sit-ups with slow control|12 slow reps, breathe out as you curl|yanking your neck with your hands',
      'rest between rounds|walk, breathe, sip water, then go again|rest 1 minute between rounds|no rest until you feel sick',
    ]],
    [7, 'Workout', 'Stretch and mobility', 'Stretch hips, hamstrings, shoulders, and back.', 'Hold 6 stretches 30 seconds each, both sides.', [
      'hamstring stretch|heel out front, hinge from hips, flat back|30 seconds each leg|rounding your back and bouncing',
      'hip stretch|half-kneeling lunge, tuck hips, feel front of hip|30 seconds each side|arching your low back hard',
      'shoulder stretch|arm across chest, gentle pull|30 seconds each arm|yanking hard until it hurts',
      'cat-cow|on hands and knees, round then arch your back slow|8 slow rounds with breathing|moving fast and jerky',
    ]],
    [8, 'Workout', 'Cardio intervals workout', 'Raise your heart rate with timed cardio intervals.', 'Complete 8 rounds of 40 seconds work, 20 seconds rest.', [
      'jumping jacks|full range, land soft on the balls of your feet|40 seconds, steady rhythm|landing stiff and loud',
      'high knees|drive knees up, pump arms, stay tall|40 seconds fast|leaning back, feet barely lift',
      'mountain climbers|plank position, drive knees to chest in turn|40 seconds, hips level|hips bouncing high',
      'rest 20 seconds|walk in place, breathe, shake it out|ready for the next round|sit down between every round',
    ]],
    [8, 'Workout', 'Agility and sports workout', 'Footwork, jumps, and change of direction like an athlete.', 'Finish the agility set with quick, controlled feet.', [
      'lateral shuffle|stay low, shuffle sideways, do not cross feet|20 seconds each direction|crossing feet and tripping',
      'jump and stick|jump, land soft, hold balance 2 seconds|8 jumps, quiet landings|landing stiff, knees caving',
      'sprint starts|lean forward, drive arms, explode out|6 short sprints with full rest|starting upright and jogging out',
      'change direction|plant outside foot, push off, stay low|zigzag cones or shoes|rounding turns tall and slow',
    ]],
    [9, 'Workout', 'Full-body strength workout', 'Train the whole body: squat, push, hinge, core.', 'Finish 3 sets of each move with good form.', [
      'squat|sit back and down, chest up, drive through heels|3 sets of 12|knees cave, heels lift',
      'push-up|straight line, full range, control down|3 sets of 10-15|half reps, sagging hips',
      'hip hinge|push hips back, flat back, stand tall squeezing glutes|3 sets of 12, backpack for weight if ready|rounding your back',
      'dead bug core|low back pressed down, opposite arm and leg reach|3 sets of 8 each side|back arches off floor',
    ]],
    [9, 'Workout', 'Run training workout', 'Train for a longer run with steady miles and strides.', 'Run 20-30 minutes steady plus 4 fast strides.', [
      'easy run|conversational pace, relaxed shoulders|20-30 minutes steady|racing every run',
      'strides|short fast-but-smooth pickups, full rest between|4 x 20 seconds fast, walk back|all-out sprints with no rest',
      'running form|tall, slight lean, quick light steps|land under your body|overstriding with heel slams',
      'weekly build|add a little time each week, not a lot at once|add 5 minutes per week|double your run in one week',
    ]],
    [10, 'Workout', 'Strength training workout', 'Train strength with sets, reps, rest, and safe form.', 'Complete a full strength session and log sets/reps.', [
      'sets and reps|a rep is one lift, a set is a group of reps|3 sets of 8-12 reps, rest 1-2 minutes|one giant set to failure every time',
      'progressive overload|add a little weight or reps over time|add reps first, then weight|same easy workout forever, or huge jumps',
      'form first|technique before heavier weight, always|flat back, controlled reps|rounding back under load to lift more',
      'spotter and safety|a person ready to help on heavy lifts|spot heavy bench/squat, use collars|lifting max alone with no spotter',
    ]],
    [10, 'Workout', 'Cardio and core workout', 'Combine cardio intervals with core strength.', 'Finish 4 rounds cardio + core.', [
      'burpees or step-back burpees|chest down, stand tall, jump or step up|8 per round, steady|sloppy landings, holding breath',
      'bicycle crunches|elbow to opposite knee, slow twist|16 total per round|yanking neck, racing reps',
      'side plank|elbow under shoulder, body in one line|30 seconds each side|hips sagging to floor',
      'breathing|breathe out on effort, in on return|steady breathing all workout|holding breath through sets',
    ]],
    [11, 'Workout', 'Train hard, stay injury-free', 'Work out hard with warm-up, form, and recovery built in.', 'Complete a hard session with full warm-up and cool-down.', [
      'dynamic warm-up|moving stretches that prep the workout|leg swings, lunges, easy jog 5 minutes|static stretching cold, then max effort',
      'listen to pain|sharp pain means stop and get checked|stop, rest, ice a sprain, tell an adult|play through a sprain or head hit',
      'recovery|sleep, food, and rest days build you back stronger|sleep 8+ hours, protein at meals, rest days|hard training every day, no sleep',
      'concussion rule|head hit plus headache/confusion means out and checked|stop play, tell an adult right away|shake it off and keep playing',
    ]],
    [11, 'Workout', 'Mobility and recovery workout', 'Restore hips, back, shoulders with mobility work.', 'Complete a 20-minute mobility session.', [
      '90/90 hip switches|seated, knees bent, rotate both legs side to side|8 slow switches|forcing range with pain',
      'thoracic opener|side-lying, open top arm across, follow with eyes|6 each side, breathe out|twisting low back instead',
      'deep squat hold|sit into a squat, heels down or supported, chest up|hold 1 minute total|bouncing at the bottom',
      'easy cardio flush|walk or bike easy to move blood and loosen up|10 minutes easy|turning recovery day into a race',
    ]],
    [12, 'Workout', 'Your weekly workout routine', 'Build a weekly routine: strength, cardio, mobility, rest.', 'Follow your weekly routine for 2 weeks and log it.', [
      'weekly split|plan strength, cardio, and rest across the week|3 strength, 2 cardio, 1 mobility, 1 rest|random hard workouts daily',
      '150 minutes|adults aim for about 150 minutes moderate cardio weekly|30 minutes, 5 days a week|10 minutes a week total',
      'track it|log workouts, weights, runs, how you felt|notebook or app log after each session|relying on memory',
      'habit stacking|attach workouts to a daily anchor|workout right after school/work|waiting to feel motivated',
    ]],
    [12, 'Workout', 'Lifelong fitness workout', 'A workout you can keep doing for life, at any age.', 'Complete the lifelong circuit and set a 4-week goal.', [
      'strength for life|muscle protects joints, bones, and independence|2-3 strength sessions weekly|only cardio, never strength',
      'cardio for life|heart and lungs stay strong with regular cardio|walk, run, swim, or cycle weekly|sedentary all week',
      'balance and mobility|balance work prevents falls as you age|single-leg balance, mobility weekly|never training balance',
      'restart plan|after a sick or busy week, restart small|half workout first day back|quit after one missed week',
    ]],
  ],
};

const TYPING: CourseDef = {
  subject: 'Typing & Keyboarding',
  prefix: 'TYP',
  sortBase: 4400,
  skills: [
    [3, 'Home Row', 'Home row keys ASDF JKL;', 'Place fingers on home row and type home-row words.', 'Type home-row words without looking.', [
      'home row|ASDF for left hand, JKL; for right|fingers resting on ASDF JKL;|hands floating randomly',
      'touch typing|typing without looking at keys|eyes on screen|hunt-and-peck looking down',
      'posture|sit tall, feet flat, wrists floating|straight back at keyboard|slouching with wrists bent',
      'bump keys|raised bumps on F and J to find home row|feeling F and J bumps|looking for home row',
    ]],
    [3, 'Home Row', 'Top row keys QWERTY', 'Reach top-row letters and return to home row.', 'Type top-row words accurately.', [
      'top row|QWERTYUIOP row above home|reaching up for E and R|staying on home row only',
      'reach and return|stretch to a key then back home|index reaches R, returns to F|hands drifting away',
      'index fingers|strongest reachers: F and J fingers|index types R, T, U, Y|pinky typing middle keys',
      'accuracy first|correct keys before speed|slow and correct|fast with many errors',
    ]],
    [4, 'Bottom Row', 'Bottom row keys ZXCVBNM', 'Reach bottom-row letters and return home.', 'Type bottom-row words accurately.', [
      'bottom row|ZXCVBNM row below home|reaching down for C and V|top row QWERTY',
      'thumb|presses the space bar|thumb taps space between words|index finger on space',
      'shift key|makes capitals with opposite hand|left shift for right-hand letters|Caps Lock for one letter',
      'space bar|long key adding spaces|thumb on space bar|enter key for new line',
    ]],
    [4, 'Accuracy', 'Accuracy drills: common words', 'Type all 50 most common words accurately, in five groups of ten.', 'Type the full 50-word common-word list at 95% accuracy.', [
      'common words 1–10|the of and a to in is you that it|type them in order: the of and a to in is you that it|words outside the 50-word list',
      'common words 11–20|he was for on are as with his they I|type them in order: he was for on are as with his they I|words outside the 50-word list',
      'common words 21–30|at be this have from or one had by words|type them in order: at be this have from or one had by words|words outside the 50-word list',
      'common words 31–40|but not what all were we when your can said|type them in order: but not what all were we when your can said|words outside the 50-word list',
      'common words 41–50|there use an each which she do how their if|type them in order: there use an each which she do how their if|words outside the 50-word list',
    ]],
    [5, 'Speed', 'Building speed with sentences', 'Type full sentences with punctuation and capitals.', 'Type sentences at target WPM with 95% accuracy.', [
      'capitalization|shift for sentence starts and names|typing "Rhea" with shift|all lowercase sentences',
      'punctuation keys|period, comma, question mark placement|period with right ring finger|hunting for punctuation',
      'rhythm|steady even keystrokes|even pace like a metronome|bursting and stopping',
      'error correction|backspace and fix without panic|fixing a typo and continuing|restarting whole sentence',
    ]],
    [6, 'Numbers & Symbols', 'Number row and symbols', 'Type numbers and common symbols.', 'Type dates, prices, and symbols accurately.', [
      'number row|1234567890 above top row|reaching up for numbers|numpad on full keyboards',
      'shift symbols|shift + number makes symbols|shift+2 = @|symbols without shift',
      'email typing|typing addresses with @ and dots|name@example.com|spaces in an email address',
      'tab key|jumps between fields or indents|tabbing through a form|pressing space many times',
    ]],
    [7, 'Speed', 'Timed typing tests', 'Take timed tests and track WPM/accuracy growth.', 'Complete 3 timed tests showing growth.', [
      'timed test|typing for a set time, measured|1-minute typing test|untimed practice',
      'gross vs net WPM|net subtracts errors|net WPM after error penalty|raw speed ignoring errors',
      'personal best|your highest accurate score|beating last week’s WPM|comparing only to others',
      'plateau|period where speed stops improving|stuck at 35 WPM for weeks|steady weekly gains',
    ]],
    [8, 'Documents', 'Typing documents and formatting', 'Type and format documents: headings, lists, spacing.', 'Produce a formatted one-page document.', [
      'heading|larger title text organizing a document|bold heading for a section|body text size for titles',
      'bulleted list|list with dots for items|supply list with bullets|numbered steps',
      'line spacing|space between lines of text|double-spaced essay|single spacing everywhere',
      'proofread|reading to catch errors before finishing|checking spelling and grammar|sending first draft blindly',
    ]],
    [9, 'Fluency', 'Typing fluency capstone', 'Type extended text fluently for school/work.', 'Type a 300-word passage at 40+ WPM, 95% accuracy.', [
      'fluency|smooth, automatic typing while thinking|composing while typing|stopping to find every key',
      'ergonomics|setup preventing strain|monitor at eye level, wrists neutral|typing in bed hunched',
      'RSI|repetitive strain injury from overuse|wrist pain from poor posture|a single typo',
      'breaks|short rests during long typing|20-8-2 sit/stand/move rhythm|typing 4 hours straight',
    ]],
  ],
};

const PERSONAL_FINANCE: CourseDef = {
  subject: 'Personal Finance',
  prefix: 'FIN',
  sortBase: 4500,
  skills: [
    [6, 'Saving', 'Saving goals and paying yourself first', 'Set savings goals and save before spending.', 'Make a savings plan for a goal purchase.', [
      'pay yourself first|save before spending on wants|moving $10 to savings on payday|spending then saving leftovers',
      'savings goal|a target amount for a purpose|save $120 for a bike|vague "save more"',
      'needs vs wants|needs required, wants optional|food is a need, games a want|new shoes every week as a need',
      'opportunity cost|what you give up choosing one thing|buying a game means no bike fund|free choices with no trade-off',
    ]],
    [7, 'Budgeting', 'Making a budget', 'Track income/expenses and build a simple budget.', 'Build and follow a 2-week budget.', [
      'income|money coming in|allowance, job pay|expenses are money out',
      'expense|money going out|snacks, games, gifts|income is money in',
      '50/30/20 rule|needs/wants/savings split guideline|50% needs, 30% wants, 20% savings|spending 100% on wants',
      'tracking|recording every expense|writing down purchases|guessing where money went',
    ]],
    [8, 'Banking', 'Bank accounts and debit cards', 'Use checking/savings and debit safely.', 'Compare accounts and explain debit vs credit.', [
      'debit card|spends money directly from checking|buying with your balance|credit borrows money',
      'credit card|borrows money to repay later|paying the bill monthly|debit uses your own money',
      'PIN|secret number for card use|covering PIN entry|sharing PIN with friends',
      'FDIC insurance|government protection of bank deposits|deposits insured to $250,000|cash under a mattress',
    ]],
    [9, 'Credit', 'Credit scores and borrowing', 'Understand credit reports, scores, and interest cost.', 'Explain score factors and loan cost.', [
      'credit report|record of borrowing and repayment|late payments listed|your bank balance',
      'credit utilization|share of credit limit used|using $300 of $1,000 limit = 30%|your income',
      'interest rate|cost of borrowing as percent|19% APR card|the loan amount',
      'co-signer|person guaranteeing a loan|parent co-signing|a borrower alone',
    ]],
    [10, 'Taxes', 'Paychecks and taxes basics', 'Read pay stubs and understand tax types.', 'Explain deductions on a sample pay stub.', [
      'income tax|tax on money earned|federal income tax|sales tax on purchases',
      'sales tax|tax added to purchases|8% at the register|income tax from paycheck',
      'FICA|Social Security and Medicare taxes|FICA on pay stub|state income tax',
      'tax refund|money returned when over-withheld|spring refund check|owing extra tax',
    ]],
    [10, 'Insurance', 'Insurance basics', 'Understand premiums, deductibles, and risk pooling.', 'Compare two insurance plans.', [
      'premium|regular payment for insurance|monthly car insurance premium|deductible paid at claim',
      'deductible|amount you pay before insurance helps|$500 deductible|premium is monthly cost',
      'risk pooling|many people sharing risk costs|thousands paying premiums|one person bearing all risk',
      'claim|request for insurance payment|filing after an accident|paying the premium',
    ]],
    [11, 'Investing', 'Investing and retirement accounts', 'Understand index funds, 401(k), IRA, and compound growth.', 'Project compound growth and compare accounts.', [
      'index fund|fund tracking a market index, low fees|S&P 500 index fund|picking one hot stock',
      '401(k)|employer retirement account|contributing from paycheck|a checking account',
      'IRA|individual retirement account|Roth IRA contributions|a savings account at a bank',
      'employer match|company adds money to your 401(k)|free money matching 3%|your own contribution',
    ]],
    [11, 'Big Purchases', 'Cars, housing, and loans', 'Evaluate car/housing costs beyond sticker price.', 'Compute true monthly cost of a car.', [
      'total cost of ownership|price plus fuel, insurance, repairs|car costs beyond payment|sticker price only',
      'mortgage|loan to buy a home|30-year mortgage|renting an apartment',
      'down payment|upfront cash toward a purchase|20% down on a house|financing 100%',
      'depreciation|loss of value over time|new car losing value fast|a house often appreciates',
    ]],
    [12, 'Planning', 'Financial plan capstone', 'Build a first-year-after-school financial plan.', 'Present budget, savings, credit, and investing plan.', [
      'emergency fund|3–6 months expenses saved|fund for job loss|vacation savings',
      'net worth|assets minus debts|saving raises net worth|income alone',
      'asset|something valuable you own|savings, a car|a loan is a liability',
      'liability|money you owe|credit card balance|savings account is an asset',
    ]],
    [12, 'Consumer Protection', 'Scams, contracts, and rights', 'Spot financial scams and understand consumer rights.', 'Analyze 4 offers for traps and fine print.', [
      'predatory loan|loan designed to trap borrowers|payday loan at 400% APR|a credit union loan',
      'fine print|small text with important terms|fees hidden in fine print|the big headline offer',
      'identity theft|stealing personal info for fraud|opening cards in your name|losing a wallet',
      'credit freeze|locking your credit report|freezing after a breach|closing a bank account',
    ]],
  ],
};


/* =========================================================================== */

export const COURSE_SKILLS: CourseSkill[] = [
  ...buildCourse(SPELLING),
  ...buildCourse(COMPUTER),
  ...buildCourse(ART),
  ...buildCourse(ONLINE_SAFETY),
  ...buildCourse(HOME_EC),
  ...buildCourse(HEALTH),
  ...buildCourse(CYBER),
  ...buildCourse(BUSINESS),
  ...buildCourse(BIOLOGY),
  ...buildCourse(TRADES),
  ...buildCourse(DRAMA),
  ...buildCourse(MUSIC),
  ...buildCourse(SPANISH),
  ...buildCourse(PE),
  ...buildCourse(TYPING),
  ...buildCourse(PERSONAL_FINANCE),
];

const BY_CODE = new Map(COURSE_SKILLS.map((s) => [s.code, s]));

export function courseSkillByCode(code: string | null | undefined): CourseSkill | undefined {
  return code ? BY_CODE.get(code) : undefined;
}
