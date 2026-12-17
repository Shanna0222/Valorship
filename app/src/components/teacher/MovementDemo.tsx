import { useEffect, useMemo, useState } from 'react';
import {
  inferMovementKind,
  movementCount,
  movementCues,
  type MovementKind,
  type MovementStep,
} from '../../lib/movement';

/* Animated PE teacher: an inline SVG figure demonstrates each move on a
   loop (Shanna, Dec 16 — "have the P.E teach show examples or video").
   No external video. Only the selected move animates; the rest hold a
   static pose. prefers-reduced-motion gets static poses + step cues. */

const SKIN = '#f2c29b';
const HAIR = '#5b3a29';
const SHIRT = '#2ea6a0';
const PANTS = '#183154';
const SHOE = '#e05a7a';
const GOLD = '#d3a13d';

const FLOOR_KINDS: MovementKind[] = ['pushUp', 'plank', 'mountainClimber', 'crunch', 'mobility'];

function Head({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={17} fill={SKIN} />
      <path d={`M ${cx - 17} ${cy - 2} A 17 17 0 0 1 ${cx + 17} ${cy - 2} L ${cx + 17} ${cy - 9} A 17 13 0 0 0 ${cx - 17} ${cy - 9} Z`} fill={HAIR} />
      <circle cx={cx - 6} cy={cy + 2} r={2.2} fill="#183154" />
      <circle cx={cx + 6} cy={cy + 2} r={2.2} fill="#183154" />
      <path d={`M ${cx - 6} ${cy + 8} Q ${cx} ${cy + 13} ${cx + 6} ${cy + 8}`} fill="none" stroke="#183154" strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

function StandingFigure({ kind }: { kind: MovementKind }) {
  const ball = kind === 'throwCatch' || kind === 'kick' || kind === 'dribble';
  return (
    <g className={`pe-figure pe-kind-${kind}`}>
      {(kind === 'run' || kind === 'shuffle') && (
        <g className="pe-ground-lines" stroke="#b9c6dd" strokeWidth={5} strokeLinecap="round">
          <line x1={18} y1={182} x2={52} y2={182} />
          <line x1={86} y1={188} x2={128} y2={188} />
          <line x1={158} y1={182} x2={198} y2={182} />
        </g>
      )}
      {kind === 'breathing' && (
        <g fill="none" stroke={GOLD} strokeWidth={3}>
          <circle className="pe-breath-ring" cx={110} cy={82} r={34} opacity={0.55} />
          <circle className="pe-breath-ring pe-breath-ring-2" cx={110} cy={82} r={34} opacity={0.35} />
        </g>
      )}
      <g className="pe-legs">
        <g className="pe-leg-l">
          <polyline points="110,108 96,138 88,170" fill="none" stroke={PANTS} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx={86} cy={175} rx={12} ry={6} fill={SHOE} />
        </g>
        <g className="pe-leg-r">
          <polyline points="110,108 124,138 132,170" fill="none" stroke={PANTS} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx={134} cy={175} rx={12} ry={6} fill={SHOE} />
        </g>
      </g>
      <g className="pe-upper">
        <line x1={110} y1={52} x2={110} y2={110} stroke={SHIRT} strokeWidth={19} strokeLinecap="round" />
        {kind === 'breathing' && <circle className="pe-chest" cx={110} cy={80} r={13} fill="#57c4bd" opacity={0.8} />}
        <g className="pe-arm-l">
          <polyline points="110,66 88,84 78,104" fill="none" stroke={SKIN} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={110} cy={66} r={9} fill={SHIRT} />
          <circle cx={78} cy={104} r={7} fill={SKIN} />
        </g>
        <g className="pe-arm-r">
          <polyline points="110,66 132,84 142,104" fill="none" stroke={SKIN} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={110} cy={66} r={9} fill={SHIRT} />
          <circle cx={142} cy={104} r={7} fill={SKIN} />
        </g>
        <Head cx={110} cy={36} />
      </g>
      {ball && (
        <g className="pe-ball">
          <circle cx={kind === 'kick' || kind === 'dribble' ? 158 : 154} cy={kind === 'throwCatch' ? 88 : 160} r={15} fill="#fff" stroke={SHOE} strokeWidth={3} />
          <path d={kind === 'throwCatch' ? 'M142 80 Q154 92 166 80 M142 96 Q154 84 166 96' : 'M146 152 Q158 164 170 152 M146 168 Q158 156 170 168'} fill="none" stroke={SHOE} strokeWidth={2.5} />
        </g>
      )}
      {kind === 'rest' && (
        <g className="pe-bottle">
          <rect x={160} y={126} width={17} height={42} rx={7} fill="#7fc8e8" stroke="#3d7ea6" strokeWidth={2.5} />
          <rect x={164} y={116} width={9} height={12} rx={3} fill={GOLD} />
          <path d="M168 140 q6 8 0 14 q-6-6 0-14" fill="#fff" opacity={0.85} />
        </g>
      )}
      {kind === 'balance' && <line x1={38} y1={178} x2={182} y2={178} stroke={GOLD} strokeWidth={5} strokeLinecap="round" strokeDasharray="2 10" />}
    </g>
  );
}

function FloorFigure({ kind }: { kind: MovementKind }) {
  if (kind === 'crunch') {
    return (
      <g className={`pe-figure pe-kind-${kind}`}>
        <polyline points="118,150 150,118 158,166" fill="none" stroke={PANTS} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="118,158 146,130 150,168" fill="none" stroke={PANTS} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} />
        <ellipse cx={162} cy={172} rx={12} ry={6} fill={SHOE} />
        <g className="pe-crunch-upper">
          <line x1={118} y1={152} x2={70} y2={128} stroke={SHIRT} strokeWidth={19} strokeLinecap="round" />
          <polyline points="82,132 62,112 48,124" fill="none" stroke={SKIN} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
          <Head cx={52} cy={116} />
        </g>
      </g>
    );
  }
  if (kind === 'mobility') {
    return (
      <g className={`pe-figure pe-kind-${kind}`}>
        <g className="pe-catcow">
          <path d="M64 112 Q112 88 158 112" fill="none" stroke={SHIRT} strokeWidth={19} strokeLinecap="round" />
          <Head cx={48} cy={112} />
        </g>
        <line x1={70} y1={114} x2={70} y2={166} stroke={SKIN} strokeWidth={11} strokeLinecap="round" />
        <polyline points="154,112 154,150 184,166" fill="none" stroke={PANTS} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx={188} cy={170} rx={11} ry={6} fill={SHOE} />
      </g>
    );
  }
  const plank = kind === 'plank';
  return (
    <g className={`pe-figure pe-kind-${kind}`}>
      {plank && <circle className="pe-breath-ring" cx={112} cy={112} r={62} fill="none" stroke={GOLD} strokeWidth={3} opacity={0.4} />}
      <g className="pe-floor-legs">
        <g className="pe-floor-leg-l">
          <polyline points="146,126 174,148 198,164" fill="none" stroke={PANTS} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
          <ellipse cx={201} cy={168} rx={11} ry={6} fill={SHOE} />
        </g>
        <g className="pe-floor-leg-r">
          <polyline points="146,134 170,154 192,168" fill="none" stroke={PANTS} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" opacity={0.72} />
          <ellipse cx={195} cy={172} rx={11} ry={6} fill={SHOE} opacity={0.85} />
        </g>
      </g>
      <g className="pe-floor-body">
        <line x1={78} y1={102} x2={148} y2={128} stroke={SHIRT} strokeWidth={19} strokeLinecap="round" />
        <Head cx={60} cy={96} />
      </g>
      {plank ? (
        <g stroke={SKIN} strokeWidth={11} strokeLinecap="round" fill="none">
          <polyline points="84,108 76,158 108,164" />
        </g>
      ) : (
        <g className="pe-push-arms" stroke={SKIN} strokeWidth={11} strokeLinecap="round" fill="none">
          <line x1={84} y1={106} x2={84} y2={166} />
          <line x1={96} y1={110} x2={96} y2={166} opacity={0.65} />
        </g>
      )}
    </g>
  );
}

export function MovementFigure({ kind, label, animated, paused }: {
  kind: MovementKind;
  label: string;
  animated: boolean;
  paused?: boolean;
}) {
  const cls = animated ? (paused ? 'pe-animated pe-paused' : 'pe-animated') : 'pe-animated pe-static';
  return (
    <svg viewBox="0 0 220 200" className={`pe-demo h-full w-full ${cls}`} role="img"
      aria-label={`Animated example: ${label}. ${movementCues(kind).join('. ')}.`}>
      <ellipse cx={110} cy={182} rx={82} ry={10} fill="#e8dfc8" />
      <line x1={18} y1={178} x2={202} y2={178} stroke="#cbbd96" strokeWidth={4} strokeLinecap="round" />
      {FLOOR_KINDS.includes(kind) ? <FloorFigure kind={kind} /> : <StandingFigure kind={kind} />}
    </svg>
  );
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

export default function MovementDemo({ steps }: { steps: MovementStep[] }) {
  const reduced = usePrefersReducedMotion();
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(true);
  const safeSelected = Math.min(selected, steps.length - 1);
  const step = steps[safeSelected];
  const kind = useMemo(() => step.move ?? inferMovementKind(step.label, step.note), [step]);
  const cues = step.cues ?? movementCues(kind);
  const count = step.count ?? movementCount(kind, step.note);
  const isPlaying = playing && !reduced;

  const tapCard = (i: number) => {
    if (i === safeSelected) {
      setPlaying((p) => !p);
    } else {
      setSelected(i);
      setPlaying(true);
    }
  };

  return (
    <div className="w-full max-w-2xl">
      <p className="mb-1 text-center font-display text-xl font-bold text-navy-900">🏃 Watch the example, then do each move</p>
      <p className="mb-3 text-center text-[14px] font-medium text-navy-600">
        Tap a move card and the teacher shows you how. Copy the picture!
      </p>

      {/* Big demo stage */}
      <div className="overflow-hidden rounded-3xl bg-white ring-2 ring-teal-300">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-teal-50 px-4 py-2.5">
          <p className="text-[17px] font-extrabold capitalize text-navy-900">
            {safeSelected + 1}. {step.label}
          </p>
          <span className="pill bg-gold-100 text-gold-800 ring-gold-300">🔢 {count}</span>
        </div>
        <div className="mx-auto h-[260px] max-w-[340px] px-4 pt-2 sm:h-[300px]">
          <MovementFigure kind={kind} label={step.label} animated={!reduced} paused={!isPlaying} />
        </div>
        <ol className="flex flex-wrap justify-center gap-2 px-4 pb-2">
          {cues.map((cue, i) => (
            <li key={cue} className="rounded-full bg-cream-100 px-3 py-1.5 text-[14px] font-bold text-navy-800 ring-1 ring-gold-200">
              {i + 1}. {cue}
            </li>
          ))}
        </ol>
        <div className="flex justify-center px-4 pb-4 pt-1">
          {reduced ? (
            <p className="text-center text-[14px] font-semibold text-navy-600">
              🖼️ Still pictures are on (reduced motion). Follow the numbered steps above.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              aria-pressed={isPlaying}
              className="btn-primary min-h-[52px] px-7 py-3 text-base"
            >
              {isPlaying ? '⏸ Pause the example' : '▶ Watch the example'}
            </button>
          )}
        </div>
      </div>

      {/* Move cards — tap to play that move's demo (hidden for single-move practice) */}
      {steps.length > 1 && (
      <div className="mt-3 flex flex-wrap items-stretch justify-center gap-2">
        {steps.map((s, i) => {
          const k = s.move ?? inferMovementKind(s.label, s.note);
          const active = i === safeSelected;
          return (
            <button
              key={`${s.label}-${i}`}
              type="button"
              onClick={() => tapCard(i)}
              aria-pressed={active}
              aria-label={`${active && isPlaying ? 'Pause' : 'Watch'} example: ${s.label}`}
              className={`w-[132px] rounded-2xl px-2 py-2 text-center transition ${
                active
                  ? 'bg-teal-50 ring-[3px] ring-teal-500'
                  : 'bg-white ring-2 ring-teal-200 hover:ring-teal-400'
              }`}
            >
              <span className="block h-[92px]">
                <MovementFigure kind={k} label={s.label} animated={active && !reduced} paused={!isPlaying} />
              </span>
              <span className="mt-1 block text-[15px] font-extrabold capitalize leading-tight text-navy-900">
                {active && isPlaying ? '⏸ ' : '▶ '}{i + 1}. {s.label}
              </span>
              <span className="block text-[13px] leading-snug text-navy-600">{s.note}</span>
            </button>
          );
        })}
      </div>
      )}
    </div>
  );
}
