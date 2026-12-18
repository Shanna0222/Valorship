import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useCalmClear } from '../../../lib/calmClear';

/* Shared shell for timeline lesson animations (Dec 18 expansion).
   One timeline value (0..1, looping) drives each scene, so motion is
   continuous rather than disconnected CSS loops — the PlantGrowthAnimation
   sample pattern, factored out for every animated visual.
   Pause/play, restart, and stage buttons always work. Calm & Clear
   reduce-animations or OS reduced-motion: starts paused and the stage
   buttons step through still frames. */

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
export const smooth = (n: number) => { const x = clamp01(n); return x * x * (3 - 2 * x); };
/** Eased 0..1 for the slice of the timeline between `from` and `to`. */
export const phase = (p: number, from: number, to: number) => smooth((p - from) / (to - from));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 bell peaking inside [from,to] — for effects that fade in and back out. */
export const bell = (p: number, from: number, peakFrom: number, peakTo: number, to: number) =>
  Math.min(phase(p, from, peakFrom), 1 - phase(p, peakTo, to));

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export interface Timeline {
  progress: number;
  playing: boolean;
  /** Calm & Clear reduce-animations or OS reduced-motion is on. */
  reduced: boolean;
  toggle: () => void;
  restart: () => void;
  /** Pause on a still frame at this timeline fraction (stage step-through). */
  jumpTo: (fraction: number) => void;
}

export function useTimeline(durationMs: number, studentId?: string | null): Timeline {
  const calm = useCalmClear(studentId);
  const osReduced = usePrefersReducedMotion();
  const reduced = osReduced || (calm.enabled && calm.reduceAnimations);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(false);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);

  // Start playing only when motion is welcome; reduced-motion starts paused.
  useEffect(() => { setPlaying(!reduced); }, [reduced]);

  useEffect(() => {
    if (!playing) { lastRef.current = null; return; }
    const tick = (now: number) => {
      if (lastRef.current == null) lastRef.current = now;
      const dt = now - lastRef.current;
      lastRef.current = now;
      setProgress((p) => {
        const next = p + dt / durationMs;
        return next >= 1 ? 0 : next; // gentle loop back to the beginning
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [playing, durationMs]);

  return {
    progress,
    playing,
    reduced,
    toggle: () => setPlaying((p) => !p),
    restart: () => { setProgress(0); setPlaying(!reduced); },
    jumpTo: (fraction: number) => { setPlaying(false); setProgress(clamp01(fraction)); },
  };
}

/** Stage index for equal-length stages. */
export const stageAt = (progress: number, count: number) =>
  Math.min(count - 1, Math.floor(progress * count));
/** Still-frame fraction that shows stage `i` of `count` fully formed. */
export const stageFraction = (i: number, count: number) => (i + 0.55) / count;

export interface AnimStage {
  label: string;
  note: string;
}

type Theme = 'emerald' | 'sky' | 'gold' | 'teal' | 'rose';

const THEMES: Record<Theme, { ring: string; header: string; active: string; idle: string; bar: string }> = {
  emerald: {
    ring: 'ring-emerald-200', header: 'bg-emerald-50', bar: 'bg-emerald-500',
    active: 'bg-emerald-600 text-white ring-2 ring-emerald-700',
    idle: 'bg-emerald-50 text-navy-800 ring-1 ring-emerald-200 hover:ring-emerald-400',
  },
  sky: {
    ring: 'ring-sky-200', header: 'bg-sky-50', bar: 'bg-sky-500',
    active: 'bg-sky-600 text-white ring-2 ring-sky-700',
    idle: 'bg-sky-50 text-navy-800 ring-1 ring-sky-200 hover:ring-sky-400',
  },
  gold: {
    ring: 'ring-gold-300', header: 'bg-gold-50', bar: 'bg-gold-500',
    active: 'bg-navy-700 text-white ring-2 ring-gold-400',
    idle: 'bg-cream-50 text-navy-800 ring-1 ring-gold-200 hover:ring-gold-400',
  },
  teal: {
    ring: 'ring-teal-200', header: 'bg-teal-50', bar: 'bg-teal-500',
    active: 'bg-teal-600 text-white ring-2 ring-teal-700',
    idle: 'bg-teal-50 text-navy-800 ring-1 ring-teal-200 hover:ring-teal-400',
  },
  rose: {
    ring: 'ring-rose-200', header: 'bg-rose-50', bar: 'bg-rose-500',
    active: 'bg-rose-600 text-white ring-2 ring-rose-700',
    idle: 'bg-rose-50 text-navy-800 ring-1 ring-rose-200 hover:ring-rose-400',
  },
};

export default function AnimationShell({
  title, theme = 'emerald', stages, stageIndex, timeline, onJump, children,
}: {
  title: string;
  theme?: Theme;
  stages: AnimStage[];
  stageIndex: number;
  timeline: Timeline;
  onJump: (stageIndex: number) => void;
  children: ReactNode;
}) {
  const t = THEMES[theme];
  const stage = stages[Math.min(stageIndex, stages.length - 1)];
  return (
    <div className="w-full max-w-2xl">
      <div className={`overflow-hidden rounded-3xl bg-white ring-2 ${t.ring}`}>
        <div className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 ${t.header}`}>
          <p className="font-display text-lg font-bold text-navy-900">{title}</p>
          <span className="pill bg-gold-100 text-gold-800 ring-gold-300">
            {timeline.playing ? '▶ Playing' : '⏸ Paused'}
          </span>
        </div>

        {children}

        {/* progress track */}
        <div className="mx-4 h-2 overflow-hidden rounded-full bg-navy-100" aria-hidden="true">
          <div className={`h-full rounded-full ${t.bar}`} style={{ width: `${timeline.progress * 100}%` }} />
        </div>

        <div className="px-4 pb-2 pt-2 text-center" aria-live="polite">
          <p className="text-[17px] font-extrabold text-navy-900">{stageIndex + 1}. {stage.label}</p>
          <p className="text-[15px] font-medium text-navy-600">{stage.note}</p>
          {timeline.reduced && (
            <p className="mt-1 text-[13px] font-semibold text-teal-700">
              Calm motion is on — tap a stage below to step through the pictures.
            </p>
          )}
        </div>

        <ol className="flex flex-wrap justify-center gap-1.5 px-3 pb-3">
          {stages.map((s, i) => (
            <li key={`${s.label}-${i}`}>
              <button type="button" onClick={() => onJump(i)} aria-pressed={i === stageIndex}
                className={`min-h-[44px] rounded-full px-3.5 py-2 text-[14px] font-bold transition ${i === stageIndex ? t.active : t.idle}`}>
                {i + 1}. {s.label}
              </button>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap justify-center gap-2 px-4 pb-4">
          <button type="button" onClick={timeline.toggle} aria-pressed={timeline.playing}
            className="btn-primary min-h-[52px] px-7 py-3 text-base">
            {timeline.playing ? '⏸ Pause animation' : '▶ Play animation'}
          </button>
          <button type="button" onClick={timeline.restart}
            className="btn-ghost min-h-[52px] px-6 py-3 text-base">
            ↺ Start over
          </button>
        </div>
      </div>
    </div>
  );
}
