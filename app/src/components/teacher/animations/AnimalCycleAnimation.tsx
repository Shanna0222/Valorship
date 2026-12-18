import AnimationShell, {
  bell, lerp, phase, stageAt, stageFraction, useTimeline, type AnimStage,
} from './AnimationShell';

/* Butterfly life cycle: egg → caterpillar → chrysalis → butterfly → new eggs.
   One timeline drives every stage with crossfades, so the caterpillar grows,
   the chrysalis sways, and the butterfly unfolds, flies, and lays eggs. */

const STAGES: AnimStage[] = [
  { label: 'Egg', note: 'A butterfly lays tiny eggs on a leaf.' },
  { label: 'Caterpillar', note: 'The caterpillar hatches and eats leaves to grow.' },
  { label: 'Chrysalis', note: 'Inside the chrysalis, its body changes. This big change is metamorphosis.' },
  { label: 'Butterfly', note: 'A butterfly comes out, dries its wings, and flies.' },
  { label: 'New eggs', note: 'The adult butterfly lays new eggs. The cycle begins again.' },
];

function Caterpillar({ x, y, scale, munch }: { x: number; y: number; scale: number; munch: number }) {
  const segs = 7;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {/* tiny legs */}
      {Array.from({ length: 5 }, (_, i) => (
        <line key={i} x1={-44 + i * 20} y1={16} x2={-48 + i * 20} y2={28}
          stroke="#2e7d46" strokeWidth={5} strokeLinecap="round" />
      ))}
      {Array.from({ length: segs }, (_, i) => {
        const sx = -52 + i * 17;
        const sy = Math.sin(i * 1.1 + munch * 6) * 4 - (i === segs - 1 ? 6 : 0);
        return (
          <g key={i}>
            <circle cx={sx} cy={sy} r={15 - Math.abs(i - 3)} fill={i % 2 ? '#57b368' : '#7cc47f'}
              stroke="#2e7d46" strokeWidth={2.5} />
            <circle cx={sx - 4} cy={sy - 5} r={3} fill="#f6c453" />
          </g>
        );
      })}
      {/* head */}
      <g transform={`translate(58 ${-8 + Math.sin(munch * 12) * 3})`}>
        <path d="M-2 -14 q-6 -14 -16 -18 M6 -14 q2 -15 12 -20" fill="none" stroke="#2e7d46"
          strokeWidth={3.5} strokeLinecap="round" />
        <circle cx={-18} cy={-32} r={4.5} fill="#f6c453" />
        <circle cx={18} cy={-34} r={4.5} fill="#f6c453" />
        <circle r={16} fill="#3e9e57" stroke="#2e7d46" strokeWidth={2.5} />
        <circle cx={5} cy={-3} r={3} fill="#183154" />
        <circle cx={6} cy={-4} r={1.1} fill="#fff" />
        <path d="M4 6 q6 4 11 0" fill="none" stroke="#183154" strokeWidth={2.5} strokeLinecap="round" />
        <circle cx={11} cy={3} r={3.4} fill="#f4a9bc" opacity={0.8} />
      </g>
    </g>
  );
}

function Butterfly({ x, y, scale, flap, tilt }: {
  x: number; y: number; scale: number; flap: number; tilt: number;
}) {
  const wing = 0.35 + Math.abs(Math.sin(flap)) * 0.65; // wings open and close
  const side = (s: 1 | -1) => (
    <g transform={`scale(${s * wing} 1)`}>
      <ellipse cx={38} cy={-24} rx={40} ry={26} fill="#f28bb4" stroke="#c94f7c" strokeWidth={3}
        transform="rotate(-28 38 -24)" />
      <ellipse cx={34} cy={20} rx={32} ry={21} fill="#f6c453" stroke="#d99a26" strokeWidth={3}
        transform="rotate(24 34 20)" />
      <circle cx={46} cy={-30} r={8} fill="#7f8fd0" />
      <circle cx={26} cy={-14} r={5.5} fill="#fff" opacity={0.9} />
      <circle cx={38} cy={22} r={6.5} fill="#c94f7c" />
    </g>
  );
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}>
      {side(-1)}{side(1)}
      <ellipse cx={0} cy={2} rx={9} ry={30} fill="#4a3060" />
      <circle cx={0} cy={-30} r={11} fill="#4a3060" />
      <path d="M-3 -39 q-12 -16 -24 -18 M3 -39 q12 -16 24 -18" fill="none" stroke="#4a3060"
        strokeWidth={3} strokeLinecap="round" />
      <circle cx={-27} cy={-57} r={4.5} fill="#f6c453" />
      <circle cx={27} cy={-57} r={4.5} fill="#f6c453" />
      <circle cx={-4} cy={-32} r={2.4} fill="#fff" />
      <circle cx={4} cy={-32} r={2.4} fill="#fff" />
    </g>
  );
}

export default function AnimalCycleAnimation({ studentId }: { studentId?: string | null }) {
  const tl = useTimeline(16000, studentId);
  const p = tl.progress;
  const stageIndex = stageAt(p, STAGES.length);

  // Stage windows (each stage is 0.2 of the timeline).
  const eggIn = phase(p, 0.0, 0.04);
  const hatch = phase(p, 0.17, 0.23);
  const caterpillarOut = phase(p, 0.38, 0.44);
  const chrysalisIn = phase(p, 0.4, 0.46);
  const emerge = phase(p, 0.59, 0.66);
  const layEggs = phase(p, 0.84, 0.94);

  const wiggle = tl.reduced ? 0 : Math.sin(p * Math.PI * 40) * bell(p, 0.1, 0.14, 0.18, 0.22) * 2;
  const caterpillarScale = lerp(0.45, 1.05, phase(p, 0.22, 0.38));
  const caterpillarX = lerp(238, 330, phase(p, 0.22, 0.38));
  const sway = tl.reduced ? 0 : Math.sin(p * Math.PI * 10) * 4 * bell(p, 0.44, 0.48, 0.58, 0.64);
  const wingInside = phase(p, 0.52, 0.6);

  // Butterfly flight: unfolds by the chrysalis, loops to the flower, returns to the leaf.
  const fly = phase(p, 0.66, 0.8);
  const settle = phase(p, 0.8, 0.9);
  const flightX = lerp(lerp(320, 492, fly), 252, settle);
  const flightY = lerp(lerp(190, 150, fly) - Math.sin(fly * Math.PI) * 55, 196, settle);
  const flap = tl.reduced ? 0.9 : p * Math.PI * 36;
  const butterflyScale = lerp(0.55, 1, phase(p, 0.6, 0.7));

  const eggs = [
    { dx: 0, dy: 0 }, { dx: 17, dy: 5 }, { dx: -16, dy: 6 }, { dx: 8, dy: 13 }, { dx: -8, dy: 14 },
  ];

  return (
    <AnimationShell title="🦋 Butterfly Life Cycle" theme="rose" stages={STAGES}
      stageIndex={stageIndex} timeline={tl}
      onJump={(i) => tl.jumpTo(stageFraction(i, STAGES.length))}>
      <svg viewBox="0 0 640 400" className="block h-auto w-full" role="img"
        aria-label={`Animated butterfly life cycle. Current stage: ${STAGES[stageIndex].label}. ${STAGES[stageIndex].note} Stages: egg, caterpillar, chrysalis, butterfly, new eggs.`}>
        <defs>
          <linearGradient id="ac-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fdeef4" />
            <stop offset="100%" stopColor="#fff8e6" />
          </linearGradient>
          <linearGradient id="ac-leaf" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6fbf73" />
            <stop offset="100%" stopColor="#2e7d46" />
          </linearGradient>
        </defs>
        <rect width="640" height="400" fill="url(#ac-sky)" />
        <circle cx="74" cy="62" r="30" fill="#f6c453" />
        <g fill="#ffffff" opacity="0.9">
          <ellipse cx="520" cy="56" rx="48" ry="17" />
          <ellipse cx="552" cy="45" rx="32" ry="15" />
        </g>
        {/* ground + grass */}
        <path d="M0 338 Q320 312 640 338 V400 H0 Z" fill="#bfe3b4" />
        <g stroke="#57b368" strokeWidth="4" strokeLinecap="round">
          {[40, 110, 190, 470, 545, 605].map((x) => (
            <path key={x} d={`M${x} 356 q-4 -22 -12 -30 M${x + 8} 356 q0 -24 6 -34 M${x + 16} 356 q5 -20 14 -27`} fill="none" />
          ))}
        </g>
        {/* branch */}
        <path d="M-10 128 Q220 96 430 118 T650 92" fill="none" stroke="#8a5a33" strokeWidth="15" strokeLinecap="round" />
        <path d="M150 112 q30 -34 74 -40" fill="none" stroke="#8a5a33" strokeWidth="9" strokeLinecap="round" />
        {/* big leaf the eggs and caterpillar live on */}
        <g transform="rotate(-7 300 240)">
          <path d="M118 262 Q300 168 492 238 Q330 322 118 262 Z" fill="url(#ac-leaf)" stroke="#256b3a" strokeWidth="3" />
          <path d="M126 260 Q310 232 484 240" fill="none" stroke="#256b3a" strokeWidth="3" opacity="0.65" />
          {/* bite marks appear as the caterpillar eats */}
          <g fill="#fdeef4" opacity={phase(p, 0.26, 0.38)}>
            <circle cx="452" cy="226" r="15" /><circle cx="478" cy="242" r="12" /><circle cx="430" cy="214" r="10" />
          </g>
        </g>
        {/* small leaf, top right */}
        <path d="M470 104 Q540 58 606 92 Q545 138 470 104 Z" fill="#57b368" stroke="#256b3a" strokeWidth="2.5" />
        {/* flower the butterfly visits */}
        <g transform="translate(508 268)">
          <path d="M0 78 Q-6 34 0 6" fill="none" stroke="#2e7d46" strokeWidth="7" strokeLinecap="round" />
          <path d="M-2 52 Q-34 40 -40 16 Q-12 20 -2 52 Z" fill="#57b368" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return <ellipse key={i} cx={Math.cos(a) * 27} cy={Math.sin(a) * 27 - 6} rx="19" ry="12"
              fill="#e05a7a" transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * 27} ${Math.sin(a) * 27 - 6})`} />;
          })}
          <circle cy="-6" r="17" fill="#f6c453" stroke="#d99a26" strokeWidth="3" />
        </g>

        {/* eggs on the leaf (stage 1, and again as new eggs are laid) */}
        <g opacity={Math.max(eggIn * (1 - hatch), layEggs)} transform={`translate(${218 + wiggle} 228)`}>
          {eggs.map((e, i) => (
            <g key={i}>
              <ellipse cx={e.dx} cy={e.dy} rx="9" ry="12" fill="#fdf6d8" stroke="#d9b84a" strokeWidth="2.5" />
              <path d={`M${e.dx - 5} ${e.dy - 4} q5 4 10 0`} fill="none" stroke="#d9b84a" strokeWidth="2" />
            </g>
          ))}
        </g>

        {/* caterpillar */}
        {hatch > 0 && caterpillarOut < 1 && (
          <g opacity={hatch * (1 - caterpillarOut)}>
            <Caterpillar x={caterpillarX} y={222} scale={caterpillarScale} munch={tl.reduced ? 0 : p} />
          </g>
        )}

        {/* chrysalis hanging from the branch */}
        {chrysalisIn > 0 && emerge < 1 && (
          <g opacity={chrysalisIn * (1 - emerge)} transform={`translate(320 118) rotate(${sway})`}>
            <line x1="0" y1="0" x2="0" y2="26" stroke="#d9c9a8" strokeWidth="4" />
            <path d="M0 24 Q30 44 24 92 Q18 132 0 142 Q-18 132 -24 92 Q-30 44 0 24 Z"
              fill="#7fae5a" stroke="#4e7a35" strokeWidth="3" />
            <path d="M-22 62 Q0 74 22 62 M-24 88 Q0 100 24 88" fill="none" stroke="#4e7a35" strokeWidth="2.5" opacity="0.7" />
            {/* wing colors showing through as the change finishes */}
            <g opacity={wingInside}>
              <ellipse cx="-11" cy="92" rx="9" ry="24" fill="#f28bb4" transform="rotate(10 -11 92)" />
              <ellipse cx="11" cy="92" rx="9" ry="24" fill="#f6c453" transform="rotate(-10 11 92)" />
            </g>
            <circle cx="0" cy="30" r="5" fill="#f6c453" />
          </g>
        )}

        {/* butterfly */}
        {emerge > 0 && (
          <g opacity={emerge}>
            <Butterfly x={flightX} y={flightY} scale={butterflyScale} flap={flap}
              tilt={lerp(0, -10, fly) + lerp(0, 8, settle)} />
          </g>
        )}
      </svg>
    </AnimationShell>
  );
}
