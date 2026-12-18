import { useEffect, useMemo, useState } from 'react';
import {
  inferMovementKind,
  movementCount,
  movementCues,
  type MovementKind,
  type MovementStep,
} from '../../lib/movement';
import { useCalmClear } from '../../lib/calmClear';

/* Animated PE teacher: an inline SVG figure demonstrates each move on a
   loop (Shanna, Dec 16 — "have the P.E teach show examples or video").
   No external video. Only the selected move animates; the rest hold a
   static pose. Calm & Clear reduce-animations or OS reduced-motion gets
   static poses + step cues. Figure upgraded Dec 18: jointed limbs with
   bent elbows/knees, shirt + shorts, hands, socks, and shoes — same
   skeleton, class names, and transform origins the CSS poses rotate. */

const SKIN = '#f2c29b';
const SKIN_SHADE = '#e0a878';
const HAIR = '#5b3a29';
const SHIRT = '#2ea6a0';
const SHIRT_SHADE = '#1f7a75';
const SHORTS = '#183154';
const SHOE = '#e05a7a';
const GOLD = '#d3a13d';
const NAVY = '#183154';

const FLOOR_KINDS: MovementKind[] = ['pushUp', 'plank', 'mountainClimber', 'crunch', 'mobility'];

function Head({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g>
      {/* neck + ears */}
      <rect x={cx - 6} y={cy + 12} width={12} height={13} rx={5} fill={SKIN_SHADE} />
      <circle cx={cx - 17} cy={cy + 2} r={5} fill={SKIN} />
      <circle cx={cx + 17} cy={cy + 2} r={5} fill={SKIN} />
      <circle cx={cx} cy={cy} r={17.5} fill={SKIN} />
      {/* hair: cap, bun, gold headband */}
      <circle cx={cx + 14} cy={cy - 16} r={8} fill={HAIR} />
      <path d={`M ${cx - 17.5} ${cy - 1} A 17.5 17.5 0 0 1 ${cx + 17.5} ${cy - 1} L ${cx + 17.5} ${cy - 8} A 17.5 13 0 0 0 ${cx - 17.5} ${cy - 8} Z`} fill={HAIR} />
      <path d={`M ${cx - 17} ${cy - 6} A 17.5 15 0 0 1 ${cx + 17} ${cy - 6}`} fill="none" stroke={GOLD} strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx + 14} cy={cy - 16} r={3.4} fill={GOLD} />
      {/* face */}
      <path d={`M ${cx - 9} ${cy - 2} q3 -2.4 6 0 M ${cx + 3} ${cy - 2} q3 -2.4 6 0`} fill="none" stroke={HAIR} strokeWidth={1.9} strokeLinecap="round" />
      <circle cx={cx - 6} cy={cy + 2.5} r={2.3} fill={NAVY} />
      <circle cx={cx + 6} cy={cy + 2.5} r={2.3} fill={NAVY} />
      <circle cx={cx - 5.2} cy={cy + 1.7} r={0.8} fill="#fff" />
      <circle cx={cx + 6.8} cy={cy + 1.7} r={0.8} fill="#fff" />
      <path d={`M ${cx} ${cy + 4} q1.6 2.4 0 4`} fill="none" stroke={SKIN_SHADE} strokeWidth={1.8} strokeLinecap="round" />
      <path d={`M ${cx - 6} ${cy + 9} Q ${cx} ${cy + 14.5} ${cx + 6} ${cy + 9}`} fill="none" stroke={NAVY} strokeWidth={2.4} strokeLinecap="round" />
      <circle cx={cx - 11} cy={cy + 7} r={3.6} fill="#f4a9bc" opacity={0.75} />
      <circle cx={cx + 11} cy={cy + 7} r={3.6} fill="#f4a9bc" opacity={0.75} />
    </g>
  );
}

/** Shoe at an ankle point; `dir` 1 toes right, -1 toes left. */
function Shoe({ x, y, dir = 1 }: { x: number; y: number; dir?: 1 | -1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${dir} 1)`}>
      <path d="M-7 -5 L3 -5 Q15 -4 17 2 L17 6 L-8 6 Q-9 -1 -7 -5 Z" fill={SHOE} />
      <path d="M-8 6 L17 6 L17 9.5 L-8 9.5 Z" fill="#ffffff" stroke="#d8dee9" strokeWidth={1} />
      <path d="M0 -4 L5 1 M5 -4 L10 1" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" />
      <rect x={-8} y={-8} width={11} height={5} rx={2.5} fill="#ffffff" />
    </g>
  );
}

/** Hand with a thumb, at the end of a forearm. */
function Hand({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={7.5} fill={SKIN} />
      <circle cx={x + 6} cy={y - 3} r={3.4} fill={SKIN} />
      <path d={`M ${x - 4} ${y + 5} q4 3 8 0`} fill="none" stroke={SKIN_SHADE} strokeWidth={1.8} strokeLinecap="round" />
    </g>
  );
}

/** Jointed arm: shirt sleeve, upper arm, bent elbow, forearm, hand. */
function Arm({ shoulder, elbow, hand }: {
  shoulder: [number, number]; elbow: [number, number]; hand: [number, number];
}) {
  const mid: [number, number] = [
    shoulder[0] + (elbow[0] - shoulder[0]) * 0.45,
    shoulder[1] + (elbow[1] - shoulder[1]) * 0.45,
  ];
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <line x1={mid[0]} y1={mid[1]} x2={elbow[0]} y2={elbow[1]} stroke={SKIN} strokeWidth={10.5} />
      <line x1={elbow[0]} y1={elbow[1]} x2={hand[0]} y2={hand[1]} stroke={SKIN} strokeWidth={9.5} />
      <circle cx={elbow[0]} cy={elbow[1]} r={5.5} fill={SKIN} />
      <line x1={shoulder[0]} y1={shoulder[1]} x2={mid[0]} y2={mid[1]} stroke={SHIRT} strokeWidth={15} />
      <circle cx={mid[0]} cy={mid[1]} r={7.5} fill={SHIRT_SHADE} />
      <Hand x={hand[0]} y={hand[1]} />
    </g>
  );
}

/** Jointed leg: shorts, thigh, bent knee, shin, sock, shoe. */
function Leg({ hip, knee, ankle, dir }: {
  hip: [number, number]; knee: [number, number]; ankle: [number, number]; dir: 1 | -1;
}) {
  const midThigh: [number, number] = [
    hip[0] + (knee[0] - hip[0]) * 0.52,
    hip[1] + (knee[1] - hip[1]) * 0.52,
  ];
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <line x1={midThigh[0]} y1={midThigh[1]} x2={knee[0]} y2={knee[1]} stroke={SKIN} strokeWidth={11} />
      <line x1={knee[0]} y1={knee[1]} x2={ankle[0]} y2={ankle[1]} stroke={SKIN} strokeWidth={10} />
      <circle cx={knee[0]} cy={knee[1]} r={6} fill={SKIN} />
      {/* shorts leg + gold cuff */}
      <line x1={hip[0]} y1={hip[1]} x2={midThigh[0]} y2={midThigh[1]} stroke={SHORTS} strokeWidth={17} />
      <circle cx={midThigh[0]} cy={midThigh[1]} r={8.5} fill={SHORTS} />
      <line x1={midThigh[0] - 7} y1={midThigh[1] + 5} x2={midThigh[0] + 7} y2={midThigh[1] + 5}
        stroke={GOLD} strokeWidth={3.5} />
      <Shoe x={ankle[0]} y={ankle[1]} dir={dir} />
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
          <Leg hip={[104, 106]} knee={[96, 138]} ankle={[90, 166]} dir={-1} />
        </g>
        <g className="pe-leg-r">
          <Leg hip={[116, 106]} knee={[124, 138]} ankle={[130, 166]} dir={1} />
        </g>
      </g>
      <g className="pe-upper">
        {/* shirt torso */}
        <path d="M93 57 Q110 50 127 57 L123 112 Q110 118 97 112 Z" fill={SHIRT} />
        <path d="M93 57 Q110 50 127 57 L126 68 Q110 61 94 68 Z" fill={SHIRT_SHADE} opacity={0.55} />
        <path d="M100 54 Q110 62 120 54" fill="none" stroke={GOLD} strokeWidth={4} strokeLinecap="round" />
        {/* gold V shield on the chest */}
        <path d="M101 76 L110 92 L119 76 L114.5 76 L110 84 L105.5 76 Z" fill={GOLD} />
        <rect x={96} y={104} width={28} height={9} rx={4} fill={SHORTS} />
        <rect x={96} y={104} width={28} height={3.5} rx={1.75} fill={GOLD} />
        {kind === 'breathing' && <circle className="pe-chest" cx={110} cy={82} r={13} fill="#57c4bd" opacity={0.8} />}
        <g className="pe-arm-l">
          <Arm shoulder={[110, 66]} elbow={[88, 84]} hand={[78, 105]} />
        </g>
        <g className="pe-arm-r">
          <Arm shoulder={[110, 66]} elbow={[132, 84]} hand={[142, 105]} />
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
        <g opacity={0.78}>
          <Leg hip={[116, 156]} knee={[144, 128]} ankle={[148, 164]} dir={1} />
        </g>
        <Leg hip={[118, 148]} knee={[152, 116]} ankle={[160, 162]} dir={1} />
        <g className="pe-crunch-upper">
          <line x1={118} y1={150} x2={72} y2={126} stroke={SHIRT} strokeWidth={20} strokeLinecap="round" />
          <line x1={104} y1={143} x2={92} y2={137} stroke={GOLD} strokeWidth={5} strokeLinecap="round" />
          <Arm shoulder={[82, 130]} elbow={[62, 110]} hand={[46, 122]} />
          <Head cx={52} cy={114} />
        </g>
      </g>
    );
  }
  if (kind === 'mobility') {
    return (
      <g className={`pe-figure pe-kind-${kind}`}>
        <g className="pe-catcow">
          <path d="M64 112 Q112 86 158 112" fill="none" stroke={SHIRT} strokeWidth={20} strokeLinecap="round" />
          <path d="M96 96 Q112 90 128 96" fill="none" stroke={GOLD} strokeWidth={5} strokeLinecap="round" />
          <Head cx={48} cy={110} />
        </g>
        <Arm shoulder={[72, 112]} elbow={[68, 140]} hand={[70, 166]} />
        <Leg hip={[152, 110]} knee={[154, 148]} ankle={[182, 162]} dir={1} />
      </g>
    );
  }
  const plank = kind === 'plank';
  return (
    <g className={`pe-figure pe-kind-${kind}`}>
      {plank && <circle className="pe-breath-ring" cx={112} cy={112} r={62} fill="none" stroke={GOLD} strokeWidth={3} opacity={0.4} />}
      <g className="pe-floor-legs">
        <g className="pe-floor-leg-l">
          <Leg hip={[144, 124]} knee={[172, 146]} ankle={[196, 160]} dir={1} />
        </g>
        <g className="pe-floor-leg-r" opacity={0.78}>
          <Leg hip={[144, 132]} knee={[168, 152]} ankle={[190, 164]} dir={1} />
        </g>
      </g>
      <g className="pe-floor-body">
        <line x1={78} y1={102} x2={148} y2={128} stroke={SHIRT} strokeWidth={20} strokeLinecap="round" />
        <line x1={104} y1={112} x2={118} y2={117} stroke={GOLD} strokeWidth={5} strokeLinecap="round" />
        <Head cx={60} cy={94} />
      </g>
      {plank ? (
        <g>
          <Arm shoulder={[84, 106]} elbow={[76, 156]} hand={[106, 162]} />
        </g>
      ) : (
        <g className="pe-push-arms">
          <g opacity={0.7}>
            <Arm shoulder={[96, 108]} elbow={[98, 138]} hand={[96, 164]} />
          </g>
          <Arm shoulder={[84, 104]} elbow={[82, 136]} hand={[84, 164]} />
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

export default function MovementDemo({ steps, studentId }: {
  steps: MovementStep[];
  studentId?: string | null;
}) {
  const osReduced = usePrefersReducedMotion();
  const calm = useCalmClear(studentId);
  const reduced = osReduced || (calm.enabled && calm.reduceAnimations);
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [restartKey, setRestartKey] = useState(0);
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
          <MovementFigure key={`${kind}-${restartKey}`} kind={kind} label={step.label} animated={!reduced} paused={!isPlaying} />
        </div>
        <ol className="flex flex-wrap justify-center gap-2 px-4 pb-2">
          {cues.map((cue, i) => (
            <li key={cue} className="rounded-full bg-cream-100 px-3 py-1.5 text-[14px] font-bold text-navy-800 ring-1 ring-gold-200">
              {i + 1}. {cue}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap justify-center gap-2 px-4 pb-4 pt-1">
          {reduced ? (
            <p className="text-center text-[14px] font-semibold text-navy-600">
              🖼️ Still pictures are on (calm motion). Tap a move card below and follow the numbered steps.
            </p>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-pressed={isPlaying}
                className="btn-primary min-h-[52px] px-7 py-3 text-base"
              >
                {isPlaying ? '⏸ Pause the example' : '▶ Watch the example'}
              </button>
              <button
                type="button"
                onClick={() => { setRestartKey((k) => k + 1); setPlaying(true); }}
                className="btn-ghost min-h-[52px] px-6 py-3 text-base"
              >
                ↺ Start over
              </button>
            </>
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
