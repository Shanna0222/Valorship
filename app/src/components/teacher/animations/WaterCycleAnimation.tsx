import AnimationShell, {
  bell, lerp, phase, stageAt, stageFraction, useTimeline, type AnimStage,
} from './AnimationShell';

/* Water cycle: evaporation → condensation → precipitation → collection.
   Vapor rises from the lake, the cloud grows, rain falls on the mountain,
   and the stream carries water back to the lake — then it repeats. */

const STAGES: AnimStage[] = [
  { label: 'Evaporation', note: 'The sun heats the lake. Water rises as invisible vapor.' },
  { label: 'Condensation', note: 'High up, the vapor cools and gathers into a cloud.' },
  { label: 'Precipitation', note: 'The cloud gets heavy. Water falls as rain.' },
  { label: 'Collection', note: 'Rain collects in streams and the lake. The cycle repeats.' },
];

/** Small in-scene label pill; bright when its stage is active, faint otherwise. */
function Label({ x, y, text, active }: { x: number; y: number; text: string; active: boolean }) {
  const w = text.length * 8.4 + 22;
  return (
    <g opacity={active ? 1 : 0.38}>
      <rect x={x - w / 2} y={y - 15} width={w} height={30} rx={15}
        fill={active ? '#183154' : '#ffffff'} stroke="#2f7fd0" strokeWidth={2} />
      <text x={x} y={y + 5} textAnchor="middle" fontSize={14.5} fontWeight={800}
        fill={active ? '#ffffff' : '#183154'}>{text}</text>
    </g>
  );
}

const RAIN = Array.from({ length: 26 }, (_, i) => ({
  x: 392 + ((i * 37) % 190),
  off: (i * 0.173) % 1,
  len: 15 + (i % 4) * 4,
}));
const VAPOR = Array.from({ length: 7 }, (_, i) => ({
  x: 84 + i * 26,
  off: (i * 0.19) % 1,
}));

export default function WaterCycleAnimation({ studentId }: { studentId?: string | null }) {
  const tl = useTimeline(15000, studentId);
  const p = tl.progress;
  const stageIndex = stageAt(p, STAGES.length);

  const vaporAmt = bell(p, 0.0, 0.08, 0.3, 0.46);
  const cloudGrow = phase(p, 0.24, 0.5) - phase(p, 0.62, 0.82) * 0.45;
  const rainAmt = bell(p, 0.5, 0.58, 0.7, 0.8);
  const streamAmt = bell(p, 0.72, 0.8, 0.94, 1.0);
  const ripple = phase(p, 0.78, 0.98);
  const sunSpin = tl.reduced ? 0 : p * 90;

  return (
    <AnimationShell title="💧 The Water Cycle" theme="sky" stages={STAGES}
      stageIndex={stageIndex} timeline={tl}
      onJump={(i) => tl.jumpTo(stageFraction(i, STAGES.length))}>
      <svg viewBox="0 0 640 400" className="block h-auto w-full" role="img"
        aria-label={`Animated water cycle. Current stage: ${STAGES[stageIndex].label}. ${STAGES[stageIndex].note} Stages: evaporation, condensation, precipitation, collection, then it repeats.`}>
        <defs>
          <linearGradient id="wc-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#cfeafb" />
            <stop offset="100%" stopColor="#f4fbff" />
          </linearGradient>
          <linearGradient id="wc-lake" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7fc2f2" />
            <stop offset="100%" stopColor="#2f7fd0" />
          </linearGradient>
        </defs>
        <rect width="640" height="400" fill="url(#wc-sky)" />

        {/* sun with slowly turning rays */}
        <g transform={`translate(82 74) rotate(${sunSpin})`} stroke="#f2b83b" strokeWidth={6} strokeLinecap="round">
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return <line key={i} x1={Math.cos(a) * 42} y1={Math.sin(a) * 42}
              x2={Math.cos(a) * 56} y2={Math.sin(a) * 56} />;
          })}
        </g>
        <circle cx="82" cy="74" r="36" fill="#ffe9a8" stroke="#f2b83b" strokeWidth={4} />
        <circle cx="70" cy="68" r="3.5" fill="#8a6a1f" />
        <circle cx="94" cy="68" r="3.5" fill="#8a6a1f" />
        <path d="M70 82 Q82 92 94 82" fill="none" stroke="#8a6a1f" strokeWidth={3.5} strokeLinecap="round" />

        {/* hills + mountain */}
        <path d="M0 400 V322 Q160 282 330 318 T640 306 V400 Z" fill="#cfe8c8" />
        <g>
          <polygon points="486,150 596,322 376,322" fill="#9aa7bd" stroke="#6b7a94" strokeWidth={3} strokeLinejoin="round" />
          <polygon points="486,150 522,206 504,196 486,214 468,196 450,206" fill="#ffffff" />
          <polygon points="486,150 596,322 486,322" fill="#8494ad" opacity={0.55} />
        </g>
        {/* pine trees */}
        {[[330, 322], [362, 334], [606, 330]].map(([x, y], i) => (
          <g key={i}>
            <polygon points={`${x},${y - 42} ${x + 18},${y} ${x - 18},${y}`} fill="#3e8e5a" />
            <rect x={x - 3.5} y={y} width={7} height={11} fill="#8a5a33" />
          </g>
        ))}

        {/* lake */}
        <ellipse cx="152" cy="356" rx="128" ry="34" fill="url(#wc-lake)" stroke="#2f7fd0" strokeWidth={3} />
        <g fill="none" stroke="#ffffff" strokeWidth={2.5} opacity={0.75}>
          <path d="M72 348 q18 -8 36 0 M150 364 q18 -8 36 0 M196 344 q14 -7 28 0" />
        </g>
        {/* collection ripples where the stream meets the lake */}
        <g fill="none" stroke="#ffffff" strokeWidth={3} opacity={ripple * (1 - ripple) * 3.2}>
          <ellipse cx="262" cy="348" rx={10 + ripple * 34} ry={4 + ripple * 11} />
          <ellipse cx="262" cy="348" rx={5 + ripple * 20} ry={2.5 + ripple * 7} />
        </g>

        {/* stream: mountain → lake, dashes flow during collection */}
        <path d="M470 322 C420 306 400 338 352 340 C316 342 292 344 266 348"
          fill="none" stroke="#7fc2f2" strokeWidth={13} strokeLinecap="round" opacity={0.55 + streamAmt * 0.45} />
        <path d="M470 322 C420 306 400 338 352 340 C316 342 292 344 266 348"
          fill="none" stroke="#2f7fd0" strokeWidth={5} strokeLinecap="round"
          strokeDasharray="16 14" strokeDashoffset={tl.reduced ? 0 : -p * 300} opacity={0.35 + streamAmt * 0.65} />

        {/* rising vapor wisps */}
        <g fill="none" stroke="#ffffff" strokeWidth={6} strokeLinecap="round" opacity={vaporAmt}>
          {VAPOR.map((v, i) => {
            const rise = tl.reduced ? 0.55 : (p * 2.4 + v.off) % 1;
            const y = lerp(330, 168, rise);
            return (
              <path key={i} opacity={Math.sin(rise * Math.PI)}
                d={`M${v.x} ${y} q10 -16 0 -32 q-10 -16 0 -30`} />
            );
          })}
        </g>
        {/* up arrow for evaporation */}
        <g opacity={stageIndex === 0 ? 1 : 0.3}>
          <path d="M262 300 V214" stroke="#e05a7a" strokeWidth={7} strokeLinecap="round" />
          <polygon points="262,196 246,222 278,222" fill="#e05a7a" />
        </g>

        {/* cloud: grows with condensation, darkens as rain nears */}
        <g transform={`translate(398 118) scale(${0.72 + cloudGrow * 0.5})`}>
          <g fill={rainAmt > 0.25 ? '#c9d6e8' : '#ffffff'} stroke="#a9c3de" strokeWidth={3}>
            <ellipse cx="-58" cy="16" rx="52" ry="30" />
            <ellipse cx="0" cy="-8" rx="62" ry="40" />
            <ellipse cx="60" cy="16" rx="52" ry="30" />
            <rect x="-96" y="8" width="192" height="34" rx="17" stroke="none" />
          </g>
          {/* droplets gathering inside during condensation */}
          <g fill="#2f7fd0" opacity={bell(p, 0.28, 0.4, 0.52, 0.62)}>
            {[[-52, 18], [-18, 26], [16, 18], [50, 26], [0, 4], [-36, 2], [36, 2]].map(([x, y], i) => (
              <path key={i} d={`M${x} ${y - 8} q7 10 0 15 q-7 -5 0 -15`} />
            ))}
          </g>
        </g>

        {/* rain over the mountain */}
        <g stroke="#2f7fd0" strokeWidth={4.5} strokeLinecap="round" opacity={rainAmt}>
          {RAIN.map((r, i) => {
            const fall = tl.reduced ? 0.5 : (p * 3.2 + r.off) % 1;
            const y = lerp(158, 296, fall);
            return <line key={i} x1={r.x} y1={y} x2={r.x - 6} y2={y + r.len} opacity={Math.sin(fall * Math.PI)} />;
          })}
        </g>

        {/* stage labels — fixed spots, never overlapping */}
        <Label x={150} y={196} text="Evaporation ↑" active={stageIndex === 0} />
        <Label x={398} y={32} text="Condensation" active={stageIndex === 1} />
        <Label x={548} y={196} text="Precipitation ↓" active={stageIndex === 2} />
        <Label x={152} y={356} text="Collection" active={stageIndex === 3} />
      </svg>
    </AnimationShell>
  );
}
