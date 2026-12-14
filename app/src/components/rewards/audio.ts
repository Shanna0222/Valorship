/* ---------------------------------------------------------------------------
   Reward Worlds sound — everything is generated live with WebAudio
   oscillators and noise buffers. No audio files, no copyrighted music:
   an original pop beat for the Avatar Studio dance floor, garage rock /
   cruise / turbo / anthem loops for the Garage, and a muscle-car engine
   rev. All loops stop cleanly and respect a single shared AudioContext.
--------------------------------------------------------------------------- */

let sharedCtx: AudioContext | null = null;

function ctx(): AudioContext {
  if (!sharedCtx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedCtx = new AC();
  }
  if (sharedCtx.state === 'suspended') void sharedCtx.resume();
  return sharedCtx;
}

function noiseBuffer(ac: AudioContext): AudioBuffer {
  const len = ac.sampleRate * 0.5;
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function kick(ac: AudioContext, out: GainNode, t: number, vol = 0.9) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + 0.18);
}

function snare(ac: AudioContext, out: GainNode, t: number, vol = 0.5) {
  const noise = ac.createBufferSource();
  noise.buffer = noiseBuffer(ac);
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  noise.connect(filter).connect(gain).connect(out);
  noise.start(t);
  noise.stop(t + 0.14);
}

function hat(ac: AudioContext, out: GainNode, t: number, open = false, vol = 0.22) {
  const noise = ac.createBufferSource();
  noise.buffer = noiseBuffer(ac);
  const filter = ac.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 7500;
  const gain = ac.createGain();
  const dur = open ? 0.22 : 0.05;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  noise.connect(filter).connect(gain).connect(out);
  noise.start(t);
  noise.stop(t + dur + 0.02);
}

function tone(
  ac: AudioContext,
  out: GainNode,
  t: number,
  freq: number,
  dur: number,
  type: OscillatorType,
  vol: number,
) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** Distorted power-chord-ish guitar stab for the garage. */
function guitarStab(ac: AudioContext, out: GainNode, t: number, root: number, dur = 0.28) {
  const shaper = ac.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = (i / 128) - 1;
    curve[i] = Math.tanh(2.6 * x);
  }
  shaper.curve = curve;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.16, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  shaper.connect(gain).connect(out);
  [root, root * 1.5, root * 2].forEach((freq) => {
    const osc = ac.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    osc.connect(shaper);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  });
}

export type BeatKind = 'pop' | 'rock' | 'cruise' | 'turbo' | 'anthem';

interface Pattern {
  bpm: number;
  /** 16 steps per bar, 2 bars = 32 steps. */
  kick: number[];
  snare: number[];
  hatEvery: number;
  bass: (number | null)[];
  lead: (number | null)[];
  guitar: (number | null)[];
}

// Original little loops in C major / A minor — cheerful, kid-safe, ours.
const POP_BASS = [130.81, null, null, null, 98, null, null, null, 110, null, null, null, 98, null, null, null];
const POP_LEAD = [523.25, null, 659.25, null, 783.99, null, 659.25, null, 587.33, null, 659.25, null, 523.25, null, null, null];
const ROCK_ROOTS = [110, null, 110, null, 130.81, null, 110, null, 98, null, 98, null, 146.83, null, 164.81, null];

const PATTERNS: Record<BeatKind, Pattern> = {
  pop: {
    bpm: 116,
    kick: [0, 4, 8, 12],
    snare: [4, 12],
    hatEvery: 2,
    bass: POP_BASS,
    lead: POP_LEAD,
    guitar: Array(16).fill(null),
  },
  rock: {
    bpm: 132,
    kick: [0, 8, 10],
    snare: [4, 12],
    hatEvery: 2,
    bass: ROCK_ROOTS.map((r) => (r ? r / 2 : null)),
    lead: Array(16).fill(null),
    guitar: ROCK_ROOTS,
  },
  cruise: {
    bpm: 92,
    kick: [0, 8],
    snare: [4, 12],
    hatEvery: 4,
    bass: [98, null, null, null, 110, null, null, null, 130.81, null, null, null, 110, null, null, null],
    lead: [392, null, null, 440, null, null, 523.25, null, 440, null, null, null, 392, null, null, null],
    guitar: Array(16).fill(null),
  },
  turbo: {
    bpm: 148,
    kick: [0, 4, 8, 12, 14],
    snare: [4, 12],
    hatEvery: 1,
    bass: [110, 110, null, 110, 110, null, 130.81, null, 110, 110, null, 110, 164.81, null, 146.83, null],
    lead: [880, null, 783.99, null, 659.25, null, 783.99, null, 880, null, 1046.5, null, 783.99, null, null, null],
    guitar: Array(16).fill(null),
  },
  anthem: {
    bpm: 104,
    kick: [0, 6, 8],
    snare: [4, 12, 15],
    hatEvery: 2,
    bass: [87.31, null, null, null, 87.31, null, null, null, 98, null, null, null, 130.81, null, null, null],
    lead: [523.25, null, null, null, 659.25, null, null, null, 783.99, null, 659.25, null, 587.33, null, null, null],
    guitar: [174.61, null, null, null, 174.61, null, null, null, 196, null, null, null, 261.63, null, null, null],
  },
};

export class BeatPlayer {
  private timer: number | null = null;
  private master: GainNode | null = null;
  private step = 0;
  private nextTime = 0;
  kind: BeatKind | null = null;

  get playing() {
    return this.timer !== null;
  }

  start(kind: BeatKind) {
    this.stop();
    const ac = ctx();
    this.master = ac.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(ac.destination);
    const pattern = PATTERNS[kind];
    const stepDur = 60 / pattern.bpm / 4;
    this.kind = kind;
    this.step = 0;
    this.nextTime = ac.currentTime + 0.06;

    const schedule = () => {
      if (!this.master) return;
      while (this.nextTime < ac.currentTime + 0.18) {
        const s = this.step % 16;
        const bar = Math.floor(this.step / 16) % 2;
        const t = this.nextTime;
        if (pattern.kick.includes(s)) kick(ac, this.master, t);
        if (pattern.snare.includes(s)) snare(ac, this.master, t);
        if (s % pattern.hatEvery === 0) hat(ac, this.master, t, s === 14);
        const bass = pattern.bass[s];
        if (bass) tone(ac, this.master, t, bass, stepDur * 1.8, 'triangle', 0.42);
        // Lead plays bar 1, answers a third higher in bar 2.
        const lead = pattern.lead[s];
        if (lead) tone(ac, this.master, t, bar === 1 ? lead * 1.1892 : lead, stepDur * 1.6, 'sine', 0.2);
        const guitar = pattern.guitar[s];
        if (guitar) guitarStab(ac, this.master, t, guitar, stepDur * 2.4);
        this.step += 1;
        this.nextTime += stepDur;
      }
    };
    schedule();
    this.timer = window.setInterval(schedule, 60);
  }

  stop() {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.kind = null;
    if (this.master) {
      const master = this.master;
      this.master = null;
      try {
        master.gain.setTargetAtTime(0, ctx().currentTime, 0.03);
        window.setTimeout(() => master.disconnect(), 160);
      } catch {
        master.disconnect();
      }
    }
  }
}

/** Muscle-car engine rev: low saw growl sweeping up and settling. */
export function revEngine(flames = false) {
  const ac = ctx();
  const master = ac.createGain();
  master.gain.value = 0.5;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  filter.Q.value = 4;
  master.connect(filter).connect(ac.destination);

  const t = ac.currentTime;
  const dur = flames ? 2.2 : 1.6;
  [55, 55.7, 110].forEach((base, i) => {
    const osc = ac.createOscillator();
    osc.type = i === 2 ? 'square' : 'sawtooth';
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 3.4, t + 0.45);
    osc.frequency.exponentialRampToValueAtTime(base * 1.7, t + 0.85);
    osc.frequency.exponentialRampToValueAtTime(base * 3.9, t + 1.15);
    osc.frequency.exponentialRampToValueAtTime(base * 1.15, t + dur);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(i === 2 ? 0.1 : 0.24, t + 0.08);
    gain.gain.setValueAtTime(i === 2 ? 0.1 : 0.24, t + dur - 0.35);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  });

  // Exhaust crackle.
  for (let i = 0; i < 7; i++) {
    const at = t + 0.5 + i * 0.16 + Math.random() * 0.05;
    const noise = ac.createBufferSource();
    noise.buffer = noiseBuffer(ac);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500 + Math.random() * 500;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.16, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
    noise.connect(bp).connect(gain).connect(ac.destination);
    noise.start(at);
    noise.stop(at + 0.09);
  }
}

/** Happy little coin chime for unlocks. */
export function coinChime() {
  const ac = ctx();
  const out = ac.createGain();
  out.gain.value = 0.5;
  out.connect(ac.destination);
  const t = ac.currentTime;
  [1318.5, 1760, 2637].forEach((freq, i) => {
    tone(ac, out, t + i * 0.09, freq, 0.5, 'sine', 0.22);
  });
}
