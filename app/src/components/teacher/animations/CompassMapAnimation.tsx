import AnimationShell, {
  lerp, phase, stageAt, stageFraction, useTimeline, type AnimStage,
} from './AnimationShell';

/* Compass + map: the needle swings to N, E, S, W in turn (the place in that
   direction is ringed), then a route is drawn across the Valor Valley map
   from Bridge Town northeast to the capital, Valor City. Same places and
   labels as the static example map, so picture questions still match. */

const STAGES: AnimStage[] = [
  { label: 'North', note: 'North (N) is up on the compass rose. Valor City is in the north-east.' },
  { label: 'East', note: 'East (E) is right. Sunny Village is on the east side of the valley.' },
  { label: 'South', note: 'South (S) is down, opposite north. Bridge Town and Lake Hope are south.' },
  { label: 'West', note: 'West (W) is left, opposite east. Pine Town is west of the Blue River.' },
  { label: 'Route north-east', note: 'Follow the route: from Bridge Town, travel north-east to Valor City, the capital.' },
];

const NAVY = '#183154';
const GOLD = '#d3a13d';
const ROSE = '#e05a7a';
/** Needle angle per stage (degrees clockwise from north; last wraps to NE). */
const ANGLES = [0, 90, 180, 270, 405];
/** Place ringed at each direction stage. */
const RINGS = [
  { x: 455, y: 158, r: 50 },
  { x: 545, y: 300, r: 25 },
  { x: 330, y: 355, r: 25 },
  { x: 95, y: 205, r: 25 },
];
const ROUTE = [
  { x: 330, y: 355 }, { x: 372, y: 300 }, { x: 404, y: 252 }, { x: 432, y: 206 }, { x: 455, y: 172 },
];

function routePoint(t: number) {
  const segs = ROUTE.length - 1;
  const scaled = Math.min(0.9999, Math.max(0, t)) * segs;
  const i = Math.floor(scaled);
  const f = scaled - i;
  return { x: lerp(ROUTE[i].x, ROUTE[i + 1].x, f), y: lerp(ROUTE[i].y, ROUTE[i + 1].y, f) };
}

export default function CompassMapAnimation({ studentId }: { studentId?: string | null }) {
  const tl = useTimeline(16000, studentId);
  const p = tl.progress;
  const stageIndex = stageAt(p, STAGES.length);

  // Needle eases from the previous direction to this stage's direction.
  const seg = Math.min(4, Math.floor(p * 5));
  const segT = phase(p, seg / 5, seg / 5 + 0.09);
  const angle = seg === 0 ? 0 : lerp(ANGLES[seg - 1], ANGLES[seg], segT);
  const routeT = phase(p, 0.82, 0.98);
  const traveler = routePoint(routeT);
  const ring = stageIndex < 4 ? RINGS[stageIndex] : null;
  const ringPulse = tl.reduced ? 1 : 1 + Math.sin(p * Math.PI * 16) * 0.06;

  return (
    <AnimationShell title="🧭 Compass & Map of Valor Valley" theme="teal" stages={STAGES}
      stageIndex={stageIndex} timeline={tl}
      onJump={(i) => tl.jumpTo(stageFraction(i, STAGES.length))}>
      <svg viewBox="0 0 640 460" className="block h-auto w-full" role="img"
        aria-label={`Animated compass and map of Valor Valley. Current stage: ${STAGES[stageIndex].label}. ${STAGES[stageIndex].note} The Blue River winds to Lake Hope in the southwest, the gold star Valor City is the capital in the northeast, Pine Town is west, Sunny Village is southeast, Bridge Town is south of the capital.`}>
        <rect x={4} y={4} width={632} height={452} rx={18} fill="#eef6e4" stroke={NAVY} strokeWidth={3} />
        <ellipse cx={150} cy={110} rx={150} ry={95} fill="#dceec8" />
        <ellipse cx={520} cy={360} rx={140} ry={85} fill="#f7ecc8" />
        <text x={300} y={34} textAnchor="middle" fontSize={22} fontWeight={800} fill={NAVY} fontFamily="Georgia, serif">
          Map of Valor Valley
        </text>

        {/* mountains NW + NE */}
        {[[70, 120], [115, 95], [160, 125], [520, 105], [565, 85]].map(([x, y], i) => (
          <g key={i}>
            <polygon points={`${x},${y - 38} ${x + 34},${y + 22} ${x - 34},${y + 22}`}
              fill="#9aa7bd" stroke={NAVY} strokeWidth={2} strokeLinejoin="round" />
            <polygon points={`${x},${y - 38} ${x + 12},${y - 16} ${x - 12},${y - 16}`} fill="white" />
          </g>
        ))}
        <text x={115} y={165} textAnchor="middle" fontSize={14} fontWeight={700} fill={NAVY}>Mountains</text>
        {/* forest */}
        {[[250, 90], [285, 115], [225, 125], [470, 300], [505, 325]].map(([x, y], i) => (
          <g key={'t' + i}>
            <polygon points={`${x},${y - 26} ${x + 16},${y + 10} ${x - 16},${y + 10}`} fill="#3e8e5a" />
            <rect x={x - 3} y={y + 10} width={6} height={10} fill="#8a5a33" />
          </g>
        ))}
        <text x={255} y={155} textAnchor="middle" fontSize={13} fontWeight={700} fill="#2f6b43">Pine Forest</text>

        {/* river + lake */}
        <path d="M 185 70 C 240 130, 170 175, 215 235 C 255 290, 180 320, 150 375"
          fill="none" stroke="#2f7fd0" strokeWidth={15} strokeLinecap="round" opacity={0.85} />
        <path d="M 185 70 C 240 130, 170 175, 215 235 C 255 290, 180 320, 150 375"
          fill="none" stroke="#7fc2f2" strokeWidth={5} strokeLinecap="round"
          strokeDasharray="14 18" strokeDashoffset={tl.reduced ? 0 : -p * 260} />
        <text x={128} y={255} fontSize={16} fontWeight={800} fill="#1d5fa8" transform="rotate(-72 128 255)">Blue River</text>
        <ellipse cx={135} cy={398} rx={72} ry={34} fill="#7fc2f2" stroke="#2f7fd0" strokeWidth={3} />
        <text x={135} y={404} textAnchor="middle" fontSize={15} fontWeight={800} fill="#144a7d">Lake Hope</text>

        {/* route (stage 5): drawn progressively, traveler rides it */}
        <path d={`M ${ROUTE.map((pt) => `${pt.x} ${pt.y}`).join(' L ')}`}
          fill="none" stroke={ROSE} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"
          strokeDasharray="2 13" opacity={0.35} />
        <path d={`M ${ROUTE.map((pt) => `${pt.x} ${pt.y}`).join(' L ')}`}
          fill="none" stroke={ROSE} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"
          pathLength={100} strokeDasharray={`${routeT * 100} 100`} />
        {routeT > 0 && (
          <g transform={`translate(${traveler.x} ${traveler.y})`}>
            <circle r={13} fill="#ffffff" stroke={ROSE} strokeWidth={3.5} />
            <text y={6} textAnchor="middle" fontSize={15}>🧭</text>
          </g>
        )}

        {/* capital */}
        <polygon points="455,118 466,148 498,148 472,167 482,198 455,179 428,198 438,167 412,148 444,148"
          fill={GOLD} stroke={NAVY} strokeWidth={3} strokeLinejoin="round" />
        <text x={455} y={222} textAnchor="middle" fontSize={18} fontWeight={800} fill={NAVY}>★ Valor City</text>
        <text x={455} y={242} textAnchor="middle" fontSize={13} fontWeight={700} fill="#8a6a1f">CAPITAL</text>

        {/* towns */}
        {[
          { x: 95, y: 205, label: 'Pine Town' },
          { x: 545, y: 300, label: 'Sunny Village' },
          { x: 330, y: 355, label: 'Bridge Town' },
        ].map((town) => (
          <g key={town.label}>
            <circle cx={town.x} cy={town.y} r={10} fill={ROSE} stroke="white" strokeWidth={3} />
            <text x={town.x} y={town.y + 27} textAnchor="middle" fontSize={15} fontWeight={700} fill={NAVY}>
              {town.label}
            </text>
          </g>
        ))}

        {/* highlight ring on the place in the current direction */}
        {ring && (
          <circle cx={ring.x} cy={ring.y} r={ring.r * ringPulse} fill="none"
            stroke={ROSE} strokeWidth={4} strokeDasharray="9 7" opacity={0.9} />
        )}

        {/* compass rose with swinging needle */}
        <g transform="translate(570 78)">
          <circle r={44} fill="white" stroke={NAVY} strokeWidth={2.5} opacity={0.97} />
          <g transform={`rotate(${angle})`}>
            <polygon points="0,-40 10,0 0,12 -10,0" fill={ROSE} />
            <polygon points="0,40 10,0 0,-12 -10,0" fill={NAVY} />
          </g>
          <polygon points="40,0 0,10 -12,0 0,-10" fill={GOLD} opacity={0.85} />
          <polygon points="-40,0 0,10 12,0 0,-10" fill={NAVY} opacity={0.85} />
          <circle r={6} fill={NAVY} stroke="white" strokeWidth={2} />
          {[
            { t: 'N', x: 0, y: -52, i: 0 }, { t: 'E', x: 54, y: 6, i: 1 },
            { t: 'S', x: 0, y: 64, i: 2 }, { t: 'W', x: -54, y: 6, i: 3 },
          ].map((d) => (
            <g key={d.t}>
              {stageIndex === d.i && <circle cx={d.x} cy={d.y - 6} r={15} fill={GOLD} />}
              <text x={d.x} y={d.y} textAnchor="middle" fontSize={17} fontWeight={800}
                fill={d.t === 'N' ? ROSE : NAVY}>{d.t}</text>
            </g>
          ))}
        </g>

        {/* legend / key */}
        <g>
          <rect x={438} y={348} width={188} height={98} rx={10} fill="white" stroke={NAVY} strokeWidth={2} opacity={0.97} />
          <text x={452} y={370} fontSize={15} fontWeight={800} fill={NAVY}>Map Key</text>
          <polygon points="462,380 466,390 477,390 468,397 471,407 462,400 453,407 456,397 447,390 458,390" fill={GOLD} stroke={NAVY} />
          <text x={484} y={398} fontSize={13} fill={NAVY}>= capital city</text>
          <circle cx={462} cy={418} r={6} fill={ROSE} />
          <text x={484} y={423} fontSize={13} fill={NAVY}>= town</text>
          <path d="M 448 436 C 458 430, 466 442, 476 436" fill="none" stroke="#2f7fd0" strokeWidth={5} strokeLinecap="round" />
          <text x={484} y={441} fontSize={13} fill={NAVY}>= river</text>
        </g>
        {/* scale bar */}
        <g>
          <rect x={235} y={424} width={60} height={10} fill={NAVY} />
          <rect x={295} y={424} width={60} height={10} fill="white" stroke={NAVY} strokeWidth={1.5} />
          <text x={235} y={418} fontSize={12} fontWeight={700} fill={NAVY}>0</text>
          <text x={288} y={418} fontSize={12} fontWeight={700} fill={NAVY}>5</text>
          <text x={348} y={418} fontSize={12} fontWeight={700} fill={NAVY}>10 miles</text>
        </g>
      </svg>
    </AnimationShell>
  );
}
