/* ---------------------------------------------------------------------------
   Teacher voice: free, built-in browser read-aloud (speechSynthesis).
   No API key, no cost, works offline once voices are installed. Every
   function degrades gracefully on browsers without speech support.
--------------------------------------------------------------------------- */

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
    .sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name));
}

/** Subscribe to voice-list changes (voices often load asynchronously). */
export function onVoicesChanged(callback: () => void): () => void {
  if (!isSpeechSupported()) return () => undefined;
  window.speechSynthesis.addEventListener('voiceschanged', callback);
  return () => window.speechSynthesis.removeEventListener('voiceschanged', callback);
}

const WARM_FEMALE_NAMES = [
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
  'google us english',
  'microsoft aria',
  'microsoft jenny',
  'microsoft zira',
];

function voiceScore(voice: SpeechSynthesisVoice): number {
  const name = voice.name.toLowerCase();
  let score = 0;
  if (WARM_FEMALE_NAMES.some((warm) => name.includes(warm))) score += 40;
  if (name.includes('female') || name.includes('woman')) score += 25;
  if (voice.lang.toLowerCase() === 'en-us') score += 12;
  else if (voice.lang.toLowerCase().startsWith('en')) score += 6;
  if (name.includes('natural') || name.includes('neural') || name.includes('premium')) score += 10;
  if (voice.default) score += 4;
  if (name.includes('male') && !name.includes('female')) score -= 20;
  return score;
}

/** The chosen voice, or the warmest English voice available. */
export function pickVoice(
  voices: SpeechSynthesisVoice[],
  preferredURI?: string | null,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  if (preferredURI) {
    const chosen = voices.find((voice) => voice.voiceURI === preferredURI);
    if (chosen) return chosen;
  }
  return [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0] ?? null;
}

/** Turn written math/symbols into words a voice can say naturally. */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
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

export interface SpeakOptions {
  voiceURI?: string | null;
  rate?: number;
  pitch?: number;
  onEnd?: () => void;
}

/**
 * Read text aloud, replacing anything currently speaking. Long text is
 * split into sentence-sized chunks because some browsers cut off very
 * long utterances. Returns false when speech is not supported.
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

  stopSpeaking();
  const generation = ++speechGeneration;
  const voice = pickVoice(getEnglishVoices(), options.voiceURI);

  const chunks = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  let remaining = chunks.length;
  const finishOne = () => {
    if (generation !== speechGeneration) return;
    remaining -= 1;
    if (remaining <= 0) options.onEnd?.();
  };

  chunks.forEach((chunk) => {
    const utterance = new window.SpeechSynthesisUtterance(chunk);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = 'en-US';
    }
    utterance.rate = options.rate ?? 0.95;
    utterance.pitch = options.pitch ?? 1.05;
    utterance.volume = 1;
    utterance.onend = finishOne;
    utterance.onerror = finishOne;
    window.speechSynthesis.speak(utterance);
  });
  return true;
}

export function stopSpeaking(): void {
  speechGeneration += 1;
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
