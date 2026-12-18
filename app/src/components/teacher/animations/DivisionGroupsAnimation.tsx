import AnimationShell, {
  lerp, phase, useTimeline, type AnimStage,
} from './AnimationShell';

/* Division as equal groups: dots are dealt one at a time, round by round,
   from the pile into each group — exactly the "deal like cards" strategy
   the lesson teaches. Ends with every group equal and the check sentence. */

const GROUP_COLORS = ['#2ea6a0', '#e05a7a', '#d3a13d', '#7f8fd0', '#57b368', '#c94f7c'];
const DEAL_FROM = 0.14;
const DEAL_TO = 0.84;
const STAGE_JUMPS = [0.04, 0.3, 0.58, 0.93];

export default function DivisionGroupsAnimation({ total, groups, studentId }: {
  total: number;
  groups: number;
  studentId?: string | null;
}) {
  const tl = useTimeline(14000, studentId);
  const p = tl.progress;
  const each = Math.max(1, Math.floor(total / groups));
  const dealt = Math.round(Math.min(1, Math.max(0, (p - DEAL_FROM) / (DEAL_TO - DEAL_FROM))) * total);
  const stageIndex = p < DEAL_FROM ? 0 : p < 0.46 ? 1 : p < DEAL_TO ? 2 : 3;

  const stages: AnimStage[] = [
    { label: 'See the total', note: `${total} ÷ ${groups} asks: share ${total} equally into ${groups} groups. How many in each?` },
    { label: 'Deal 1 to each', note: 'Deal one dot to every group, like dealing cards. Nobody gets extra.' },
    { label: 'Keep dealing', note: 'Round and round until the pile is gone. Every group grows the same.' },
    { label: 'Equal groups', note: `Each group has ${each}. So ${total} ÷ ${groups} = ${each}. Check: ${each} × ${groups} = ${total}.` },
  ];

  // Layout: pile tray on top, group circles in a row below.
  const trayCols = Math.min(total, 16);
  const trayRows = Math.ceil(total / trayCols);
  const trayW = trayCols * 27 + 24;
  const trayX = 320 - trayW / 2;
  const trayY = 66;
  const trayH = trayRows * 27 + 20;
  const spacing = 640 / groups;
  const radius = Math.min(50, spacing / 2 - 10);
  const groupCY = 272;
  const slotCols = Math.ceil(Math.sqrt(each));
  const slotRows = Math.ceil(each / slotCols);
  const slotGap = Math.min(30, (radius * 1.55) / Math.max(slotCols, slotRows));

  const groupCenter = (g: number) => ({ x: spacing * g + spacing / 2, y: groupCY });
  const slotPos = (g: number, slot: number) => {
    const c = groupCenter(g);
    const col = slot % slotCols;
    const row = Math.floor(slot / slotCols);
    return {
      x: c.x + (col - (slotCols - 1) / 2) * slotGap,
      y: c.y + (row - (slotRows - 1) / 2) * slotGap - 6,
    };
  };
  const pilePos = (k: number) => ({
    x: trayX + 24 + (k % trayCols) * 27,
    y: trayY + 22 + Math.floor(k / trayCols) * 27,
  });

  // Count already landed in each group (for the badges).
  const counts = Array.from({ length: groups }, (_, g) =>
    Math.min(each, Math.max(0, Math.ceil((dealt - g) / groups))));

  return (
    <AnimationShell title={`➗ ${total} ÷ ${groups} — share into equal groups`} theme="gold"
      stages={stages} stageIndex={stageIndex} timeline={tl}
      onJump={(i) => tl.jumpTo(STAGE_JUMPS[i])}>
      <svg viewBox="0 0 640 400" className="block h-auto w-full" role="img"
        aria-label={`Animated division: ${total} dots dealt one at a time into ${groups} equal groups. Each group ends with ${each}, so ${total} divided by ${groups} equals ${each}.`}>
        <rect width="640" height="400" fill="#fdfbf6" />
        {/* equation */}
        <text x="320" y="42" textAnchor="middle" fontSize={30} fontWeight={800} fill="#183154"
          fontFamily="Georgia, serif">
          {total} ÷ {groups} ={' '}
          <tspan fill={stageIndex === 3 ? '#2e7d46' : '#b3c5e0'}>{stageIndex === 3 ? each : '?'}</tspan>
        </text>

        {/* pile tray */}
        <rect x={trayX} y={trayY} width={trayW} height={trayH} rx={16}
          fill="#f6ead0" stroke="#d3a13d" strokeWidth={2.5} strokeDasharray="7 6" />
        <text x={trayX + trayW + 14} y={trayY + trayH / 2 + 6} fontSize={16} fontWeight={800} fill="#855a17">
          {total - dealt} left
        </text>

        {/* group circles + labels */}
        {Array.from({ length: groups }, (_, g) => {
          const c = groupCenter(g);
          const done = stageIndex === 3;
          return (
            <g key={g}>
              <circle cx={c.x} cy={c.y} r={radius} fill="#ffffff"
                stroke={GROUP_COLORS[g % GROUP_COLORS.length]} strokeWidth={done ? 5 : 3.5} />
              <text x={c.x} y={c.y + radius + 26} textAnchor="middle" fontSize={15.5}
                fontWeight={800} fill="#183154">Group {g + 1}</text>
              <g>
                <circle cx={c.x + radius - 4} cy={c.y - radius + 4} r={16}
                  fill={done ? '#2e7d46' : '#183154'} stroke="#ffffff" strokeWidth={3} />
                <text x={c.x + radius - 4} y={c.y - radius + 10} textAnchor="middle"
                  fontSize={16} fontWeight={800} fill="#ffffff">{counts[g]}</text>
              </g>
            </g>
          );
        })}

        {/* the dots: pile → arc through the air → group slot */}
        {Array.from({ length: total }, (_, k) => {
          const g = k % groups;
          const slot = Math.floor(k / groups);
          const from = pilePos(k);
          const to = slotPos(g, slot);
          const start = DEAL_FROM + (k / total) * (DEAL_TO - DEAL_FROM);
          const flyT = phase(p, start, start + Math.min(0.07, (DEAL_TO - DEAL_FROM) / total + 0.03));
          const x = lerp(from.x, to.x, flyT);
          const y = lerp(from.y, to.y, flyT) - Math.sin(flyT * Math.PI) * 46;
          return (
            <circle key={k} cx={x} cy={y} r={flyT > 0 && flyT < 1 ? 12 : 10.5}
              fill={GROUP_COLORS[g % GROUP_COLORS.length]} stroke="#ffffff" strokeWidth={2.5} />
          );
        })}

        {/* check sentence at the end */}
        <g opacity={phase(p, DEAL_TO, 0.92)}>
          <rect x="196" y="358" width="248" height="34" rx="18" fill="#e7f4ea" stroke="#2e7d46" strokeWidth={2} />
          <text x="320" y="381" textAnchor="middle" fontSize={17} fontWeight={800} fill="#2e7d46">
            ✓ Check: {each} × {groups} = {total}
          </text>
        </g>
      </svg>
    </AnimationShell>
  );
}
