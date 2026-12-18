/* ---------------------------------------------------------------------------
   Teacher voice: free, built-in browser read-aloud (speechSynthesis).
   No API key, no cost, works offline once voices are installed. Every
   function degrades gracefully on browsers without speech support.

   Voice choice: the parent/student can pick a teacher voice *style*
   (warm female, calm male, deeper male, gentle, clear and steady) or a
   specific voice installed on the device. Styles pick the best matching
   device voice automatically — a male style uses a real male voice when
   the device has one, and otherwise lowers the available voice so a male
   option still exists on devices that ship only female voices.
   See docs/teacher-voice.md for the teacher tone standard.
--------------------------------------------------------------------------- */

import { getSpokenNameFixes } from './namePronunciation';

export const AUTO_READ_KEY = 'valorship.autoReadTeacher';
export const VOICE_URI_KEY = 'valorship.teacherVoiceURI';

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

/** All English voices the browser offers (may be empty until they load). */
export function getEnglishVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((voice) => voice.lang.toLowerCase().startsWith('en'))
    .sort((a, b) => qualityScore(b) - qualityScore(a) || a.name.localeCompare(b.name));
}

/** Subscribe to voice-list changes (voices often load asynchronously). */
export function onVoicesChanged(callback: () => void): () => void {
  if (!isSpeechSupported()) return () => undefined;
  window.speechSynthesis.addEventListener('voiceschanged', callback);
  return () => window.speechSynthesis.removeEventListener('voiceschanged', callback);
}

const FEMALE_NAMES = [
  'samantha',
  'karen',
  'moira',
  'tessa',
  'fiona',
  'serena',
  'allison',
  'ava',
  'susan',
  'zira',
  'aria',
  'jenny',
  'joanna',
  'salli',
  'kendra',
  'kimberly',
  'amy',
  'emma',
  'nicole',
  'catherine',
  'veena',
  'lekha',
  'heera',
  'hazel',
  'helen',
  'linda',
  'heather',
  'julie',
  'sarah',
  'laura',
  'michelle',
  'emily',
  'anna',
  'kate',
  'stephanie',
  'victoria',
  'joana',
  'luciana',
  'google us english',
  'microsoft aria',
  'microsoft jenny',
  'microsoft zira',
];

const MALE_NAMES = [
  'david',
  'daniel',
  'alex',
  'fred',
  'guy',
  'christopher',
  'eric',
  'brian',
  'matthew',
  'justin',
  'joey',
  'russell',
  'arthur',
  'george',
  'ryan',
  'thomas',
  'oliver',
  'james',
  'john',
  'mark',
  'paul',
  'steve',
  'bruce',
  'albert',
  'ralph',
  'aaron',
  'gordon',
  'rishi',
  'tom',
  'andrew',
  'roger',
  'steffan',
  'davis',
  'tony',
  'jason',
  'narrator',
  'google uk english male',
  'microsoft david',
  'microsoft guy',
  'microsoft christopher',
  'microsoft eric',
  'microsoft brian',
  'microsoft ryan',
  'microsoft andrew',
];

export type VoiceGender = 'female' | 'male' | 'unknown';

/* Chrome OS / Android Google voices hide gender in speaker codes:
   en-us-x-tpd, en-us-x-iol and en-us-x-iom are male; en-us-x-tpc,
   en-us-x-tpf, en-us-x-sfg, en-us-x-iob and en-us-x-iog are female.
   en-gb-x-rjs is male, en-gb-x-fis is female. Without these, a male
   style on a Chromebook falls back to pitch-lowering a female voice,
   which sounds staticky. */
const MALE_VOICE_CODES = ['x-tpd', 'x-iol', 'x-iom', 'x-rjs', '#male'];
const FEMALE_VOICE_CODES = ['x-tpc', 'x-tpf', 'x-sfg', 'x-iob', 'x-iog', 'x-fis', '#female'];

/** Best-effort gender of a device voice, from its name and voice URI. */
export function voiceGender(voice: SpeechSynthesisVoice): VoiceGender {
  const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
  if (name.includes('#female') || name.includes('female') || name.includes('woman')) return 'female';
  if (name.includes('#male') || name.includes('male') || name.includes(' man')) return 'male';
  if (MALE_VOICE_CODES.some((code) => name.includes(code))) return 'male';
  if (FEMALE_VOICE_CODES.some((code) => name.includes(code))) return 'female';
  if (FEMALE_NAMES.some((female) => name.includes(female))) return 'female';
  if (MALE_NAMES.some((male) => name.includes(male))) return 'male';
  return 'unknown';
}

/** Picker label that says plainly whether a device voice is female or male. */
export function voiceLabel(voice: SpeechSynthesisVoice): string {
  const gender = voiceGender(voice);
  const prefix = gender === 'female' ? 'Female — ' : gender === 'male' ? 'Male — ' : '';
  return `${prefix}${voice.name} (${voice.lang})`;
}

export function deviceHasMaleVoice(voices: SpeechSynthesisVoice[]): boolean {
  return voices.some((voice) => voiceGender(voice) === 'male');
}

/** How good a voice sounds, regardless of gender. */
function qualityScore(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  let score = 0;
  if (voice.lang.toLowerCase() === 'en-us') score += 12;
  else if (voice.lang.toLowerCase().startsWith('en')) score += 6;
  if (name.includes('natural') || name.includes('neural') || name.includes('premium')) score += 10;
  // LOCAL voices only, strongly: network voices stream over Wi-Fi and on
  // Chromebooks they crackle, buffer and sound like interference/static
  // (Shanna reported this twice, Dec 16). A local voice never buffers.
  if (voice.localService) score += 30;
  if (name.includes('-network') || voice.localService === false) score -= 25;
  // Google's newer TP speaker family sounds cleaner than the older IO/SFG voices.
  if (name.includes('x-tp')) score += 6;
  // eSpeak voices are very low quality and sound staticky; use only as a last resort.
  if (name.includes('espeak')) score -= 50;
  if (voice.default) score += 4;
  return score;
}

/** Auto choice score: quality, preferring a warm female teacher voice. */
function voiceScore(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  let score = qualityScore(voice);
  if (FEMALE_NAMES.some((warm) => name.includes(warm))) score += 40;
  if (voiceGender(voice) === 'female') score += 25;
  if (voiceGender(voice) === 'male') score -= 20;
  return score;
}

export interface TeacherVoiceProfile {
  /** Stored selection value, e.g. "profile:male-calm". */
  id: string;
  label: string;
  gender: 'female' | 'male' | 'auto';
  pitch: number;
  rate: number;
  /** Pitch used when no voice of the wanted gender exists on the device. */
  fallbackPitch?: number;
}

export const TEACHER_VOICE_PROFILES: TeacherVoiceProfile[] = [
  {
    id: 'profile:female-warm',
    label: 'Female teacher — warm and calm',
    gender: 'female',
    pitch: 1,
    rate: 0.92,
  },
  {
    id: 'profile:female-gentle',
    label: 'Female teacher — gentle and slower',
    gender: 'female',
    pitch: 1,
    rate: 0.92,
  },
  {
    id: 'profile:male-calm',
    label: 'Male teacher — calm and steady',
    gender: 'male',
    pitch: 1,
    rate: 0.92,
  },
  {
    id: 'profile:male-deep',
    label: 'Male teacher — deeper voice',
    gender: 'male',
    pitch: 1,
    rate: 0.92,
  },
  {
    id: 'profile:clear-steady',
    label: 'Clear and steady — easy to follow',
    gender: 'auto',
    pitch: 1,
    rate: 0.9,
  },
];

export interface ResolvedVoice {
  voice: SpeechSynthesisVoice | null;
  pitch: number;
  rate: number;
}

/**
 * Resolve a stored selection (empty = auto, "profile:..." = a voice style,
 * anything else = a specific device voice URI) to a voice plus pitch/rate.
 */
export function resolveVoice(
  voices: SpeechSynthesisVoice[],
  selection?: string | null,
): ResolvedVoice {
  const fallback: ResolvedVoice = { voice: null, pitch: 1, rate: 0.92 };
  if (voices.length === 0) return fallback;

  const profile = TEACHER_VOICE_PROFILES.find((p) => p.id === selection);
  if (profile) {
    if (profile.gender === 'auto') {
      const voice = [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0] ?? null;
      return { voice, pitch: 1, rate: profile.rate };
    }
    const matching = voices
      .filter((voice) => voiceGender(voice) === profile.gender)
      .sort((a, b) => qualityScore(b) - qualityScore(a));
    if (matching.length > 0) {
      return { voice: matching[0], pitch: 1, rate: profile.rate };
    }
    // No voice of that gender on this device: use the best available voice
    // at NATURAL pitch. Pitch-shifting a voice sounds staticky/interference
    // on ChromeOS, so we never do it.
    const voice = [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0] ?? null;
    return { voice, pitch: 1, rate: profile.rate };
  }

  if (selection) {
    const chosen = voices.find((voice) => voice.voiceURI === selection);
    if (chosen) {
      // Respect a manually picked voice EXACTLY. Substituting a "similar"
      // local voice (previous fix) could silently land on a bad/glitchy
      // voice the parent never chose, and made Test results meaningless.
      return { voice: chosen, pitch: 1, rate: 0.92 };
    }
  }

  const voice = [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0] ?? null;
  return { voice, pitch: 1, rate: 0.92 };
}

/** The chosen voice, or the warmest English voice available. */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  preferredURI?: string | null,
): SpeechSynthesisVoice | null {
  return resolveVoice(voices, preferredURI).voice;
}

/* Names the browser voice mispronounces, respelled the way they should
   sound. Applied ONLY to spoken text (cleanForSpeech is the single choke
   point every speak() call passes through) — the name on screen, in
   grades, and everywhere else stays spelled correctly.
   Rhea is pronounced "Rayuh" — RAY-uh, one smooth word with no
   hyphen pause (Shanna, Dec 17); voices tend to say "ree-uh", and the
   earlier "Ray-ah" respelling came out separated, like "ray a". Parents can set any student's pronunciation on the Students
   page. Whole-name match, so names merely containing it (Rheanna) are
   untouched; possessives keep their 's ("Rayuh's"). */
/* Every student's parent-set pronunciation (Students page -> "How the
   teacher pronounces the name"), plus presets like Rhea -> Rayuh, from
   namePronunciation.ts. Read fresh on each speak() so switching students
   or editing a pronunciation takes effect immediately. */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function fixSpokenNames(text: string): string {
  let result = text;
  for (const { written, spoken } of getSpokenNameFixes()) {
    // Whole-name match only: names merely containing it (Rheanna) and
    // spelled-out letters (R-H-E-A) are untouched; possessives keep 's.
    const pattern = new RegExp(`(?<![A-Za-z])${escapeRegExp(written)}(?![A-Za-z])`, 'gi');
    result = result.replace(pattern, (match) =>
      match === match.toUpperCase() && match !== match.toLowerCase()
        ? spoken.toUpperCase()
        : match[0] === match[0].toLowerCase()
          ? spoken.toLowerCase()
          : spoken,
    );
  }
  return result;
}

/** Turn written math/symbols into words a voice can say naturally. */
export function cleanForSpeech(text: string): string {
  return fixSpokenNames(text)
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*#`>|~^\\]/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/(\d)\s*×\s*(\d)/g, '$1 times $2')
    .replace(/×/g, ' times ')
    .replace(/(\d)\s*÷\s*(\d)/g, '$1 divided by $2')
    .replace(/÷/g, ' divided by ')
    .replace(/(\d)\s*⁄\s*(\d)/g, '$1 over $2')
    .replace(/(\d)\s*\/\s*(\d)/g, '$1 over $2')
    .replace(/=/g, ' equals ')
    .replace(/\+/g, ' plus ')
    .replace(/(\d)\s*-\s*(\d)/g, '$1 minus $2')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, ', ')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let speechGeneration = 0;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let lastSpokenText = '';
let lastSpokenAt = 0;
let endCallbacks: Array<() => void> = [];
let currentVoiceName: string | null = null;
const currentVoiceListeners = new Set<(name: string | null) => void>();
function setCurrentVoiceName(name: string | null): void {
  if (currentVoiceName === name) return;
  currentVoiceName = name;
  currentVoiceListeners.forEach((cb) => { try { cb(name); } catch { /* ignore */ } });
}
/** Name of the voice actually speaking right now (for the voice card). */
export function getCurrentVoiceName(): string | null { return currentVoiceName; }
export function onCurrentVoiceChanged(cb: (name: string | null) => void): () => void {
  currentVoiceListeners.add(cb);
  return () => { currentVoiceListeners.delete(cb); };
}

export interface SpeakOptions {
  voiceURI?: string | null;
  rate?: number;
  pitch?: number;
  onEnd?: () => void;
}

function fireEndCallbacks(): void {
  const callbacks = endCallbacks;
  endCallbacks = [];
  callbacks.forEach((cb) => {
    try { cb(); } catch { /* listener error must not break speech */ }
  });
}

/** Clause-level chunks of ~70-90 chars. Long utterances glitch/cut out on
 *  ChromeOS Google voices; short clauses with a breath between them are
 *  the cleanest narration we have found (Dec 16, third attempt). */
function chunkText(cleaned: string): string[] {
  const MAX = 90;
  const pieces: string[] = [];
  for (const sentence of cleaned.split(/(?<=[.!?])\s+/).map((c) => c.trim()).filter(Boolean)) {
    // Split long sentences at clause boundaries, keeping the punctuation.
    const clauses = sentence.split(/(?<=[,;:])\s+/).map((c) => c.trim()).filter(Boolean);
    for (const clause of clauses) {
      let rest = clause;
      while (rest.length > MAX) {
        const cut = rest.lastIndexOf(' ', MAX);
        const at = cut > 40 ? cut : MAX;
        pieces.push(rest.slice(0, at).trim());
        rest = rest.slice(at).trim();
      }
      if (rest) pieces.push(rest);
    }
  }
  // Merge tiny neighbours up to ~90 chars so it does not sound choppy.
  const chunks: string[] = [];
  for (const piece of pieces) {
    const last = chunks[chunks.length - 1];
    if (last && last.length + piece.length + 1 <= MAX) {
      chunks[chunks.length - 1] = `${last} ${piece}`;
    } else {
      chunks.push(piece);
    }
  }
  return chunks;
}

/**
 * Read text aloud, replacing anything currently speaking.
 *
 * Anti-interference rules (Shanna: "sounding like interference", Dec 16):
 * - cancel() then WAIT for the old voice to drain before speaking. Speaking
 *   in the same tick as cancel makes ChromeOS overlap old + new audio.
 * - Identical text requested again within 1.2s (auto-read + Listen tap, or
 *   an effect re-firing) is ignored instead of double-playing.
 * - Pitch is always natural (1). Pitch-shifted voices sound staticky.
 * - Local voices are preferred in resolveVoice; network voices crackle.
 */
export function speak(text: string, options: SpeakOptions = {}): boolean {
  if (!isSpeechSupported()) {
    options.onEnd?.();
    return false;
  }
  const cleaned = cleanForSpeech(text);
  if (!cleaned) {
    options.onEnd?.();
    return false;
  }

  const now = Date.now();
  const alreadyPlaying =
    pendingTimer !== null ||
    window.speechSynthesis.speaking ||
    window.speechSynthesis.pending;
  if (cleaned === lastSpokenText && now - lastSpokenAt < 1200 && alreadyPlaying) {
    if (options.onEnd) endCallbacks.push(options.onEnd);
    return true;
  }

  if (pendingTimer !== null) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  const wasSpeaking = window.speechSynthesis.speaking || window.speechSynthesis.pending;
  window.speechSynthesis.cancel();
  const generation = ++speechGeneration;
  lastSpokenText = cleaned;
  lastSpokenAt = now;
  endCallbacks = options.onEnd ? [options.onEnd] : [];

  const resolved = resolveVoice(getEnglishVoices(), options.voiceURI);
  const voice = resolved.voice;
  const chunks = chunkText(cleaned);
  const rate = Math.min(1, Math.max(0.85, options.rate ?? resolved.rate ?? 0.92));

  // Drain delay: longer when we actually interrupted a voice.
  pendingTimer = setTimeout(() => {
    pendingTimer = null;
    if (generation !== speechGeneration) return;

    // LESSON NARRATION (long text): speak ONE sentence chunk at a time and
    // start the next only from onend. Queueing every chunk at once lets
    // ChromeOS overlap/garble them ("interference") and long queued
    // utterances hit Chrome's ~15-second cutoff bug.
    let index = 0;
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    // NO pause/resume keepalive: resume() pokes glitch ChromeOS audio.

    const finishAll = () => {
      if (watchdog) clearTimeout(watchdog);
      if (generation === speechGeneration) { setCurrentVoiceName(null); fireEndCallbacks(); }
    };

    const speakNext = () => {
      if (generation !== speechGeneration) {
          return;
      }
      if (index >= chunks.length) {
        finishAll();
        return;
      }
      const chunk = chunks[index];
      index += 1;
      let advanced = false;
      const advance = () => {
        if (advanced) return;
        advanced = true;
        if (watchdog) clearTimeout(watchdog);
        // Small breath between sentences; also lets the audio drain so
        // sentences never overlap.
        setTimeout(speakNext, 150);
      };
      const utterance = new window.SpeechSynthesisUtterance(chunk);
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = 'en-US';
      }
      utterance.rate = rate;
      utterance.pitch = 1; // natural pitch only — shifting = static
      utterance.volume = 1;
      utterance.onstart = () => { if (generation === speechGeneration) setCurrentVoiceName(voice ? voice.name : 'Browser default voice'); };
      utterance.onend = advance;
      utterance.onerror = (event) => {
        if (event.error === 'interrupted' || event.error === 'canceled') return;
        advance();
      };
      // Watchdog: if onend never fires (known Chrome bug), move on after
      // roughly the time this chunk should take (~14 chars/sec at rate 1).
      const expectedMs = (chunk.length / (9 * rate)) * 1000 + 6000;
      const watchdogTick = () => {
        // Still talking? It is just slow — re-arm, never queue the next
        // chunk on top of a live utterance (that pile-up glitches).
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          watchdog = setTimeout(watchdogTick, 3000);
          return;
        }
        advance();
      };
      watchdog = setTimeout(watchdogTick, expectedMs);
      window.speechSynthesis.speak(utterance);
    };
    speakNext();
  }, wasSpeaking ? 250 : 60);
  return true;
}

export function stopSpeaking(): void {
  speechGeneration += 1;
  if (pendingTimer !== null) {
    clearTimeout(pendingTimer);
    pendingTimer = null;
  }
  lastSpokenText = '';
  lastSpokenAt = 0;
  endCallbacks = [];
  setCurrentVoiceName(null);
  if (isSpeechSupported()) window.speechSynthesis.cancel();
}

export function isSpeaking(): boolean {
  return isSpeechSupported() && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
}

export function loadAutoRead(): boolean {
  try {
    return window.localStorage.getItem(AUTO_READ_KEY) === 'on';
  } catch {
    return false;
  }
}

export function saveAutoRead(on: boolean): void {
  try {
    window.localStorage.setItem(AUTO_READ_KEY, on ? 'on' : 'off');
  } catch {
    // Preference simply won't persist; audio still works this session.
  }
}

export function loadVoiceURI(): string | null {
  try {
    return window.localStorage.getItem(VOICE_URI_KEY);
  } catch {
    return null;
  }
}

export function saveVoiceURI(uri: string | null): void {
  try {
    if (uri) window.localStorage.setItem(VOICE_URI_KEY, uri);
    else window.localStorage.removeItem(VOICE_URI_KEY);
  } catch {
    // Preference simply won't persist; audio still works this session.
  }
}
