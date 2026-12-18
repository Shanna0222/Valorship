import { useMemo } from 'react';
import AnimationShell, {
  lerp, phase, stageAt, stageFraction, useTimeline, type AnimStage,
} from './animations/AnimationShell';

/* High-quality sample animation (Shanna review, Dec 18): plant life cycle.
   Timeline-driven SVG: one growth value drives roots, stem, leaves, flower,
   and falling seeds with smooth easing, so motion is continuous rather than
   a set of disconnected CSS loops. Pause/play + stage buttons always work.
   Calm & Clear reduce-animations or OS reduced-motion: starts paused and
   stage buttons step through still frames. */

const STAGES: AnimStage[] = [
  { label: 'Seed', note: 'A seed rests in the soil.' },
  { label: 'Sprout', note: 'Roots grow down. A sprout grows up.' },
  { label: 'Young plant', note: 'The stem and leaves grow taller.' },
  { label: 'Flower', note: 'The adult plant makes a flower.' },
  { label: 'New seeds', note: 'Seeds fall. The cycle can begin again.' },
];

export default function PlantGrowthAnimation({ studentId }: { studentId?: string | null }) {
  const tl = useTimeline(14000, studentId);
  const progress = tl.progress;
  const reduced = tl.reduced;
  const stageIndex = stageAt(progress, STAGES.length);
  const stage = STAGES[stageIndex];

  const scene = useMemo(() => {
    const p = progress;
    const root = phase(p, 0.08, 0.34);
    const stem = phase(p, 0.16, 0.62);
    const leaf1 = phase(p, 0.30, 0.52);
    const leaf2 = phase(p, 0.42, 0.64);
    const leaf3 = phase(p, 0.52, 0.72);
    const flower = phase(p, 0.62, 0.82);
    const seeds = phase(p, 0.82, 0.99);
    const soilY = 292;
    const stemTopY = lerp(soilY - 6, 118, stem);
    const sway = reduced ? 0 : Math.sin(p * Math.PI * 6) * 3 * stem;
    const stemX = 320 + sway;
    return { root, stem, leaf1, leaf2, leaf3, flower, seeds, soilY, stemTopY, stemX, sway };
  }, [progress, reduced]);


  const petals = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);
  const seedDrops = [
    { dx: -58, delay: 0 }, { dx: -24, delay: 0.18 }, { dx: 18, delay: 0.36 }, { dx: 54, delay: 0.54 },
  ];

  return (
    <AnimationShell title="🌱 Plant Life Cycle" theme="emerald" stages={STAGES}
      stageIndex={stageIndex} timeline={tl}
      onJump={(i) => tl.jumpTo(stageFraction(i, STAGES.length))}>
      <svg viewBox="0 0 640 400" className="block h-auto w-full" role="img"
          aria-label={`Animated plant life cycle. Current stage: ${stage.label}. ${stage.note} Stages: seed, sprout, young plant, flower, new seeds.`}>
          <defs>
            <linearGradient id="pg-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#dff2fb" />
              <stop offset="70%" stopColor="#f4fbff" />
              <stop offset="100%" stopColor="#fff8e6" />
            </linearGradient>
            <linearGradient id="pg-soil" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8a5a33" />
              <stop offset="100%" stopColor="#5d3a1e" />
            </linearGradient>
            <linearGradient id="pg-leaf" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#57b368" />
              <stop offset="100%" stopColor="#2e7d46" />
            </linearGradient>
            <radialGradient id="pg-sun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffe9a8" />
              <stop offset="100%" stopColor="#f2b83b" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="640" height="400" fill="url(#pg-sky)" />
          <circle cx="548" cy="66" r="34" fill="url(#pg-sun)" />
          <g fill="#ffffff" opacity="0.92" transform={`translate(${reduced ? 0 : Math.sin(progress * Math.PI * 2) * 10} 0)`}>
            <ellipse cx="118" cy="64" rx="52" ry="20" />
            <ellipse cx="154" cy="52" rx="38" ry="18" />
            <ellipse cx="452" cy="92" rx="42" ry="16" opacity="0.75" />
          </g>
          {/* distant hills */}
          <path d="M0 292 Q120 238 250 282 T640 272 V400 H0 Z" fill="#cfe8c8" />
          {/* soil */}
          <path d={`M0 ${scene.soilY} Q320 ${scene.soilY - 14} 640 ${scene.soilY} V400 H0 Z`} fill="url(#pg-soil)" />
          <g fill="#6f4525" opacity="0.8">
            <circle cx="90" cy="330" r="5" /><circle cx="190" cy="356" r="6" /><circle cx="470" cy="338" r="5" />
            <circle cx="560" cy="362" r="6" /><circle cx="250" cy="322" r="4" /><circle cx="410" cy="366" r="4" />
          </g>

          {/* roots */}
          <g fill="none" stroke="#e8dcc3" strokeWidth="5" strokeLinecap="round" opacity={scene.root}>
            <path d={`M320 ${scene.soilY + 4} q-6 ${34 * scene.root} -34 ${58 * scene.root}`} />
            <path d={`M320 ${scene.soilY + 4} q2 ${42 * scene.root} -4 ${74 * scene.root}`} />
            <path d={`M320 ${scene.soilY + 4} q10 ${34 * scene.root} 38 ${56 * scene.root}`} />
          </g>
          {/* seed in soil (fades as sprout takes over) */}
          <g opacity={1 - phase(progress, 0.18, 0.4)}>
            <ellipse cx="320" cy={scene.soilY + 8} rx="17" ry="11" fill="#c98d4b" stroke="#8a5a33" strokeWidth="3" transform="rotate(-18 320 300)" />
            <path d="M308 296 q12 8 24 2" fill="none" stroke="#8a5a33" strokeWidth="3" strokeLinecap="round" />
          </g>

          {/* stem */}
          <path
            d={`M320 ${scene.soilY} Q ${320 + scene.sway * 0.4} ${(scene.soilY + scene.stemTopY) / 2} ${scene.stemX} ${scene.stemTopY}`}
            fill="none" stroke="#2e7d46" strokeWidth={lerp(5, 11, scene.stem)} strokeLinecap="round"
            opacity={scene.stem > 0.01 ? 1 : 0}
          />
          {/* leaves */}
          {[
            { t: scene.leaf1, y: lerp(scene.soilY, scene.stemTopY, 0.42), side: -1, size: 62 },
            { t: scene.leaf2, y: lerp(scene.soilY, scene.stemTopY, 0.62), side: 1, size: 72 },
            { t: scene.leaf3, y: lerp(scene.soilY, scene.stemTopY, 0.8), side: -1, size: 58 },
          ].map((leaf, i) => (
            <g key={i} opacity={leaf.t}
              transform={`translate(${320 + scene.sway * (0.4 + i * 0.2)} ${leaf.y}) rotate(${leaf.side * lerp(38, 12, leaf.t)}) scale(${leaf.side * leaf.t} ${leaf.t})`}>
              <path d={`M0 0 Q ${leaf.size * 0.55} ${-leaf.size * 0.42} ${leaf.size} 0 Q ${leaf.size * 0.55} ${leaf.size * 0.3} 0 0 Z`}
                fill="url(#pg-leaf)" stroke="#256b3a" strokeWidth="2.5" />
              <path d={`M4 0 Q ${leaf.size * 0.5} ${-leaf.size * 0.08} ${leaf.size - 5} 0`} fill="none" stroke="#256b3a" strokeWidth="2" opacity="0.7" />
            </g>
          ))}

          {/* flower */}
          <g transform={`translate(${scene.stemX} ${scene.stemTopY - 8}) scale(${scene.flower})`} opacity={scene.flower}>
            {petals.map((a, i) => (
              <ellipse key={i} cx={Math.cos(a) * 34} cy={Math.sin(a) * 34} rx="24" ry="14"
                fill={i % 2 ? '#f6c453' : '#f2b83b'} stroke="#d99a26" strokeWidth="2"
                transform={`rotate(${(a * 180) / Math.PI} ${Math.cos(a) * 34} ${Math.sin(a) * 34})`} />
            ))}
            <circle r="25" fill="#7a4a21" stroke="#5d3a1e" strokeWidth="3" />
            <g fill="#a06a35">
              <circle cx="-9" cy="-7" r="3.4" /><circle cx="8" cy="-10" r="3.4" /><circle cx="0" cy="2" r="3.4" />
              <circle cx="-11" cy="8" r="3.4" /><circle cx="11" cy="7" r="3.4" />
            </g>
          </g>

          {/* falling new seeds */}
          {seedDrops.map((s, i) => {
            const t = phase(scene.seeds, s.delay, Math.min(1, s.delay + 0.45));
            if (t <= 0) return null;
            const x = scene.stemX + s.dx * t;
            const y = lerp(scene.stemTopY - 8, scene.soilY + 6, t * t);
            return (
              <ellipse key={i} cx={x} cy={y} rx="8" ry="5.5" fill="#c98d4b" stroke="#8a5a33" strokeWidth="2"
                opacity={1 - phase(t, 0.92, 1) * 0.25} transform={`rotate(${-30 + t * 50} ${x} ${y})`} />
            );
          })}
      </svg>
    </AnimationShell>
  );
}
