import type { LessonVisualSpec } from '../../lib/lessons';
import MovementDemo from './MovementDemo';
import PlantGrowthAnimation from './PlantGrowthAnimation';
import { movementStep, type MovementStep } from '../../lib/movement';

/* Inline SVG visual models for AI Teacher lessons. No external images. */

const NAVY = '#183154';
const GOLD = '#d3a13d';
const GOLD_LIGHT = '#f6ead0';
const CREAM = '#faf6ec';
const TEAL = '#2ea6a0';
const ROSE = '#e05a7a';
const SKY = '#7f8fd0';

function Frame({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="overflow-hidden rounded-3xl border border-gold-200 bg-cream-50">
      <div className="flex items-center justify-center px-4 py-5">{children}</div>
      <figcaption className="border-t border-gold-100 bg-white/70 px-5 py-3 text-center text-[15px] font-medium leading-relaxed text-navy-700">
        {caption}
      </figcaption>
    </figure>
  );
}

function ArrayVisual({ rows, cols }: { rows: number; cols: number }) {
  const r = Math.min(rows, 12);
  const c = Math.min(cols, 12);
  const gap = 34;
  const w = c * gap + 20;
  const h = r * gap + 20;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="max-h-64 w-full max-w-md" role="img" aria-label={`${r} rows of ${c}`}>
      {Array.from({ length: r }, (_, row) =>
        Array.from({ length: c }, (_, col) => (
          <circle
            key={`${row}-${col}`}
            cx={10 + gap / 2 + col * gap}
            cy={10 + gap / 2 + row * gap}
            r={11}
            fill={row % 2 === 0 ? GOLD : NAVY}
            opacity={0.92}
          />
        )),
      )}
    </svg>
  );
}

function SharingVisual({ total, groups }: { total: number; groups: number }) {
  const per = Math.floor(total / groups);
  const cols = Math.min(groups, 3);
  const rows = Math.ceil(groups / cols);
  const cellW = 150;
  const cellH = 120;
  return (
    <svg
      viewBox={`0 0 ${cols * cellW} ${rows * cellH}`}
      className="max-h-72 w-full max-w-lg"
      role="img"
      aria-label={`${total} shared into ${groups} groups of ${per}`}
    >
      {Array.from({ length: groups }, (_, g) => {
        const x = (g % cols) * cellW + cellW / 2;
        const y = Math.floor(g / cols) * cellH + cellH / 2;
        return (
          <g key={g}>
            <circle cx={x} cy={y} r={52} fill="white" stroke={GOLD} strokeWidth={3} />
            {Array.from({ length: Math.min(per, 12) }, (_, i) => {
              const angle = (i / Math.max(per, 1)) * Math.PI * 2;
              const rad = per <= 4 ? 20 : 30;
              return (
                <circle
                  key={i}
                  cx={x + Math.cos(angle) * rad}
                  cy={y + Math.sin(angle) * rad}
                  r={8}
                  fill={TEAL}
                />
              );
            })}
            <text x={x} y={y + 5} textAnchor="middle" fontSize={17} fontWeight={700} fill={NAVY}>
              {per}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function NumberLineVisual({
  min,
  max,
  marks,
  jumps,
}: {
  min: number;
  max: number;
  marks: number[];
  jumps?: { from: number; to: number; label: string }[];
}) {
  const w = 560;
  const pad = 36;
  const span = Math.max(max - min, 1);
  const x = (n: number) => pad + ((n - min) / span) * (w - pad * 2);
  const ticks = Array.from({ length: span + 1 }, (_, i) => min + i).filter(
    (n) => span <= 24 || n % 5 === 0,
  );
  return (
    <svg viewBox={`0 0 ${w} 130`} className="w-full max-w-xl" role="img" aria-label="Number line">
      {(jumps ?? []).map((jump, i) => {
        const x1 = x(jump.from);
        const x2 = x(jump.to);
        const mid = (x1 + x2) / 2;
        return (
          <g key={i}>
            <path d={`M ${x1} 72 Q ${mid} 8 ${x2} 72`} fill="none" stroke={ROSE} strokeWidth={3} />
            <text x={mid} y={26} textAnchor="middle" fontSize={16} fontWeight={700} fill={ROSE}>
              {jump.label}
            </text>
          </g>
        );
      })}
      <line x1={pad - 14} y1={78} x2={w - pad + 14} y2={78} stroke={NAVY} strokeWidth={3} strokeLinecap="round" />
      {ticks.map((n) => (
        <g key={n}>
          <line x1={x(n)} y1={70} x2={x(n)} y2={86} stroke={NAVY} strokeWidth={2} />
          <text x={x(n)} y={108} textAnchor="middle" fontSize={14} fill={NAVY}>
            {n}
          </text>
        </g>
      ))}
      {marks.map((n) => (
        <circle key={n} cx={x(n)} cy={78} r={8} fill={GOLD} stroke={NAVY} strokeWidth={2} />
      ))}
    </svg>
  );
}

function PlaceValueVisual({ value }: { value: number }) {
  const hundreds = Math.floor(value / 100);
  const tens = Math.floor((value % 100) / 10);
  const ones = value % 10;
  const groups: { label: string; count: number; color: string }[] = [
    ...(hundreds > 0 ? [{ label: 'Hundreds', count: hundreds, color: NAVY }] : []),
    { label: 'Tens', count: tens, color: TEAL },
    { label: 'Ones', count: ones, color: GOLD },
  ];
  return (
    <div className="flex flex-wrap items-end justify-center gap-8" role="img" aria-label={`Place value blocks for ${value}`}>
      {groups.map((group) => (
        <div key={group.label} className="text-center">
          <div className="flex max-w-[180px] flex-wrap items-end justify-center gap-1.5">
            {Array.from({ length: group.count }, (_, i) =>
              group.label === 'Hundreds' ? (
                <svg key={i} viewBox="0 0 44 44" className="h-11 w-11">
                  <rect x={2} y={2} width={40} height={40} rx={4} fill={group.color} opacity={0.9} />
                  {Array.from({ length: 9 }, (_, k) => (
                    <line key={k} x1={6 + k * 4} y1={2} x2={6 + k * 4} y2={42} stroke="white" strokeWidth={1} opacity={0.5} />
                  ))}
                </svg>
              ) : group.label === 'Tens' ? (
                <svg key={i} viewBox="0 0 14 54" className="h-14 w-4">
                  <rect x={2} y={2} width={10} height={50} rx={3} fill={group.color} />
                  {Array.from({ length: 9 }, (_, k) => (
                    <line key={k} x1={2} y1={7 + k * 5} x2={12} y2={7 + k * 5} stroke="white" strokeWidth={1} opacity={0.6} />
                  ))}
                </svg>
              ) : (
                <span key={i} className="inline-block h-4 w-4 rounded" style={{ background: group.color }} />
              ),
            )}
            {group.count === 0 && <span className="text-2xl font-bold text-navy-300">0</span>}
          </div>
          <p className="mt-2 text-sm font-bold uppercase tracking-wide text-navy-600">
            {group.count} {group.label}
          </p>
        </div>
      ))}
    </div>
  );
}

function FractionBarVisual({
  numerator,
  denominator,
  secondNumerator,
}: {
  numerator: number;
  denominator: number;
  secondNumerator?: number;
}) {
  const bar = (num: number, y: number, color: string) => (
    <g>
      {Array.from({ length: denominator }, (_, i) => (
        <rect
          key={i}
          x={30 + i * (500 / denominator)}
          y={y}
          width={500 / denominator - 4}
          height={44}
          rx={7}
          fill={i < num ? color : 'white'}
          stroke={NAVY}
          strokeWidth={2}
        />
      ))}
      <text x={30} y={y - 10} fontSize={17} fontWeight={700} fill={NAVY}>
        {num}⁄{denominator}
      </text>
    </g>
  );
  return (
    <svg viewBox={`0 0 560 ${secondNumerator !== undefined ? 180 : 110}`} className="w-full max-w-xl" role="img" aria-label={`Fraction bar ${numerator} of ${denominator}`}>
      {bar(numerator, 34, GOLD)}
      {secondNumerator !== undefined && bar(secondNumerator, 112, TEAL)}
    </svg>
  );
}

function BarModelVisual({
  parts,
  partLabel,
  totalLabel,
}: {
  parts: number;
  partLabel: string;
  totalLabel: string;
}) {
  const n = Math.min(Math.max(parts, 1), 8);
  return (
    <svg viewBox="0 0 560 150" className="w-full max-w-xl" role="img" aria-label={`Bar model: ${n} parts of ${partLabel}`}>
      <path d="M 30 34 L 530 34" stroke={NAVY} strokeWidth={2} />
      <path d="M 30 26 L 30 42 M 530 26 L 530 42" stroke={NAVY} strokeWidth={2} />
      <text x={280} y={22} textAnchor="middle" fontSize={17} fontWeight={700} fill={NAVY}>
        {totalLabel}
      </text>
      {Array.from({ length: n }, (_, i) => (
        <g key={i}>
          <rect
            x={30 + i * (500 / n)}
            y={52}
            width={500 / n - 5}
            height={58}
            rx={9}
            fill={i % 2 === 0 ? GOLD_LIGHT : '#e3ecfa'}
            stroke={GOLD}
            strokeWidth={2.5}
          />
          <text
            x={30 + i * (500 / n) + 500 / n / 2}
            y={88}
            textAnchor="middle"
            fontSize={19}
            fontWeight={700}
            fill={NAVY}
          >
            {partLabel}
          </text>
        </g>
      ))}
    </svg>
  );
}

function ShapesVisual() {
  return (
    <svg viewBox="0 0 560 170" className="w-full max-w-xl" role="img" aria-label="Common shapes">
      <g fontSize={15} fontWeight={700} fill={NAVY} textAnchor="middle">
        <rect x={25} y={30} width={78} height={78} rx={6} fill={GOLD_LIGHT} stroke={GOLD} strokeWidth={3} />
        <text x={64} y={135}>Square</text>
        <rect x={135} y={45} width={105} height={63} rx={6} fill="#e3ecfa" stroke={SKY} strokeWidth={3} />
        <text x={187} y={135}>Rectangle</text>
        <polygon points="300,28 345,108 255,108" fill="#fde3ec" stroke={ROSE} strokeWidth={3} strokeLinejoin="round" />
        <text x={300} y={135}>Triangle</text>
        <circle cx={420} cy={68} r={42} fill="#dcf3f1" stroke={TEAL} strokeWidth={3} />
        <text x={420} y={135}>Circle</text>
        <polygon points="505,28 540,62 527,108 483,108 470,62" fill={CREAM} stroke={NAVY} strokeWidth={3} strokeLinejoin="round" />
        <text x={505} y={135}>Pentagon</text>
      </g>
    </svg>
  );
}

function ClockVisual({ hour, minute }: { hour: number; minute: number }) {
  const minuteAngle = (minute / 60) * 360;
  const hourAngle = ((hour % 12) / 12) * 360 + (minute / 60) * 30;
  const hand = (angle: number, len: number) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return { x: 100 + Math.cos(rad) * len, y: 100 + Math.sin(rad) * len };
  };
  const mh = hand(minuteAngle, 68);
  const hh = hand(hourAngle, 46);
  return (
    <svg viewBox="0 0 200 200" className="h-52 w-52" role="img" aria-label={`Clock showing ${hour}:${String(minute).padStart(2, '0')}`}>
      <circle cx={100} cy={100} r={92} fill="white" stroke={NAVY} strokeWidth={5} />
      {Array.from({ length: 12 }, (_, i) => {
        const angle = ((i * 30 - 90) * Math.PI) / 180;
        const label = i === 0 ? 12 : i;
        return (
          <text
            key={i}
            x={100 + Math.cos(angle) * 74}
            y={100 + Math.sin(angle) * 74 + 6}
            textAnchor="middle"
            fontSize={17}
            fontWeight={700}
            fill={NAVY}
          >
            {label}
          </text>
        );
      })}
      <line x1={100} y1={100} x2={hh.x} y2={hh.y} stroke={NAVY} strokeWidth={8} strokeLinecap="round" />
      <line x1={100} y1={100} x2={mh.x} y2={mh.y} stroke={GOLD} strokeWidth={5} strokeLinecap="round" />
      <circle cx={100} cy={100} r={7} fill={ROSE} />
    </svg>
  );
}

function MoneyVisual({ coins }: { coins: { label: string; cents: number }[] }) {
  return (
    <div className="flex max-w-lg flex-wrap items-center justify-center gap-3" role="img" aria-label="Coins to count">
      {coins.map((coin, i) => {
        const size = coin.cents >= 25 ? 'h-16 w-16 text-base' : coin.cents >= 10 ? 'h-12 w-12 text-sm' : 'h-10 w-10 text-xs';
        const bg = coin.cents === 1 ? '#d98a5f' : coin.cents === 25 ? '#cfd8e3' : '#e8edf3';
        return (
          <span
            key={i}
            className={`flex ${size} items-center justify-center rounded-full border-2 font-bold text-navy-800 shadow-sm`}
            style={{ background: bg, borderColor: GOLD }}
          >
            {coin.label}
          </span>
        );
      })}
    </div>
  );
}

function PhonicsVisual({ word, highlight }: { word: string; highlight: string }) {
  const lower = word.toLowerCase();
  const idx = lower.indexOf(highlight.toLowerCase());
  const parts =
    idx >= 0
      ? [word.slice(0, idx), word.slice(idx, idx + highlight.length), word.slice(idx + highlight.length)]
      : [word, '', ''];
  return (
    <div className="flex items-center gap-2" role="img" aria-label={`Word ${word} with ${highlight} highlighted`}>
      {parts.map((part, i) =>
        part ? (
          <span
            key={i}
            className={`rounded-2xl px-5 py-4 font-display text-4xl font-bold tracking-wide ${
              i === 1 ? 'bg-gold-400 text-navy-950 shadow-gold' : 'bg-white text-navy-900 ring-2 ring-navy-100'
            }`}
          >
            {part}
          </span>
        ) : null,
      )}
    </div>
  );
}

function SentenceVisual({ words }: { words: { text: string; label: string }[] }) {
  return (
    <div className="flex flex-wrap items-start justify-center gap-3" role="img" aria-label="Sentence parts">
      {words.map((word, i) => (
        <span key={i} className="text-center">
          <span className="block rounded-2xl bg-white px-4 py-3 font-display text-2xl font-semibold text-navy-900 ring-2 ring-gold-300">
            {word.text}
          </span>
          <span className="mt-1.5 block text-xs font-bold uppercase tracking-wider text-gold-700">
            {word.label}
          </span>
        </span>
      ))}
    </div>
  );
}

/* ---- Picture-example visuals (Dec 16): real illustrated examples ---- */

function MapVisual() {
  return (
    <svg viewBox="0 0 640 460" className="w-full max-w-2xl" role="img"
      aria-label="Example map of Valor Valley: the Blue River winds from the northwest mountains down to a lake in the southwest. The capital city, Valor City, marked with a gold star, is northeast of the river. Pine Town is northwest, Sunny Village is southeast, and mountains are in the northwest and northeast. A compass rose shows north up, east right, south down, west left.">
      <rect x={4} y={4} width={632} height={452} rx={18} fill="#eef6e4" stroke={NAVY} strokeWidth={3} />
      {/* land shading */}
      <ellipse cx={150} cy={110} rx={150} ry={95} fill="#dceec8" />
      <ellipse cx={520} cy={360} rx={140} ry={85} fill="#f7ecc8" />
      <text x={320} y={34} textAnchor="middle" fontSize={22} fontWeight={800} fill={NAVY} fontFamily="Georgia, serif">Map of Valor Valley</text>
      {/* mountains NW + NE */}
      {[[70,120],[115,95],[160,125],[520,105],[565,85]].map(([x,y],i)=>(
        <g key={i}>
          <polygon points={`${x},${y-38} ${x+34},${y+22} ${x-34},${y+22}`} fill="#9aa7bd" stroke={NAVY} strokeWidth={2} strokeLinejoin="round" />
          <polygon points={`${x},${y-38} ${x+12},${y-16} ${x-12},${y-16}`} fill="white" />
        </g>
      ))}
      <text x={115} y={165} textAnchor="middle" fontSize={14} fontWeight={700} fill={NAVY}>Mountains</text>
      {/* forest */}
      {[[250,90],[285,115],[225,125],[470,300],[505,325]].map(([x,y],i)=>(
        <g key={'t'+i}><polygon points={`${x},${y-26} ${x+16},${y+10} ${x-16},${y+10}`} fill="#3e8e5a" /><rect x={x-3} y={y+10} width={6} height={10} fill="#8a5a33" /></g>
      ))}
      <text x={255} y={155} textAnchor="middle" fontSize={13} fontWeight={700} fill="#2f6b43">Pine Forest</text>
      {/* river winding NW -> lake SW */}
      <path d="M 185 70 C 240 130, 170 175, 215 235 C 255 290, 180 320, 150 375" fill="none" stroke="#2f7fd0" strokeWidth={15} strokeLinecap="round" opacity={0.85} />
      <path d="M 185 70 C 240 130, 170 175, 215 235 C 255 290, 180 320, 150 375" fill="none" stroke="#7fc2f2" strokeWidth={5} strokeLinecap="round" />
      <text x={128} y={255} fontSize={16} fontWeight={800} fill="#1d5fa8" transform="rotate(-72 128 255)">Blue River</text>
      {/* lake */}
      <ellipse cx={135} cy={398} rx={72} ry={34} fill="#7fc2f2" stroke="#2f7fd0" strokeWidth={3} />
      <text x={135} y={404} textAnchor="middle" fontSize={15} fontWeight={800} fill="#144a7d">Lake Hope</text>
      {/* road river -> capital */}
      <path d="M 230 240 C 320 220, 380 190, 432 168" fill="none" stroke="#c9a86a" strokeWidth={6} strokeDasharray="12 8" strokeLinecap="round" />
      {/* capital star NE of river */}
      <g>
        <polygon points="455,118 466,148 498,148 472,167 482,198 455,179 428,198 438,167 412,148 444,148"
          fill={GOLD} stroke={NAVY} strokeWidth={3} strokeLinejoin="round" />
        <text x={455} y={222} textAnchor="middle" fontSize={18} fontWeight={800} fill={NAVY}>★ Valor City</text>
        <text x={455} y={242} textAnchor="middle" fontSize={13} fontWeight={700} fill="#8a6a1f">CAPITAL</text>
      </g>
      {/* towns */}
      <circle cx={95} cy={205} r={10} fill={ROSE} stroke="white" strokeWidth={3} />
      <text x={95} y={232} textAnchor="middle" fontSize={15} fontWeight={700} fill={NAVY}>Pine Town</text>
      <circle cx={545} cy={300} r={10} fill={ROSE} stroke="white" strokeWidth={3} />
      <text x={545} y={327} textAnchor="middle" fontSize={15} fontWeight={700} fill={NAVY}>Sunny Village</text>
      <circle cx={330} cy={355} r={10} fill={ROSE} stroke="white" strokeWidth={3} />
      <text x={330} y={382} textAnchor="middle" fontSize={15} fontWeight={700} fill={NAVY}>Bridge Town</text>
      {/* compass rose */}
      <g transform="translate(578,72)">
        <circle r={42} fill="white" stroke={NAVY} strokeWidth={2.5} opacity={0.95} />
        <polygon points="0,-38 9,0 0,10 -9,0" fill={ROSE} />
        <polygon points="0,38 9,0 0,-10 -9,0" fill={NAVY} />
        <polygon points="38,0 0,9 -10,0 0,-9" fill={GOLD} />
        <polygon points="-38,0 0,9 10,0 0,-9" fill={NAVY} />
        <text y={-46} textAnchor="middle" fontSize={17} fontWeight={800} fill={ROSE}>N</text>
        <text y={58} textAnchor="middle" fontSize={14} fontWeight={800} fill={NAVY}>S</text>
        <text x={50} y={5} textAnchor="middle" fontSize={14} fontWeight={800} fill={NAVY}>E</text>
        <text x={-50} y={5} textAnchor="middle" fontSize={14} fontWeight={800} fill={NAVY}>W</text>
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
  );
}

function CycleVisual({ title, stages }: { title: string; stages: { label: string; icon: string }[] }) {
  const n = stages.length;
  const cx = 280, cy = 190, R = 128;
  return (
    <svg viewBox="0 0 560 380" className="w-full max-w-xl" role="img" aria-label={`${title}: ${stages.map(s=>s.label).join(', then ')}, and the cycle repeats`}>
      <text x={cx} y={30} textAnchor="middle" fontSize={21} fontWeight={800} fill={NAVY} fontFamily="Georgia, serif">{title}</text>
      <circle cx={cx} cy={cy} r={R} fill="none" stroke={GOLD} strokeWidth={4} strokeDasharray="10 8" />
      {stages.map((s, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
        const a2 = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2;
        const ax = cx + Math.cos(a2) * R, ay = cy + Math.sin(a2) * R;
        return (
          <g key={s.label}>
            <text x={ax} y={ay + 8} textAnchor="middle" fontSize={24} fill={ROSE} fontWeight={800}>➜</text>
            <circle cx={x} cy={y} r={46} fill="white" stroke={TEAL} strokeWidth={3.5} />
            <text x={x} y={y - 2} textAnchor="middle" fontSize={30}>{s.icon}</text>
            <text x={x} y={y + 24} textAnchor="middle" fontSize={13.5} fontWeight={800} fill={NAVY}>{s.label}</text>
            <circle cx={x - 38} cy={y - 38} r={13} fill={GOLD} stroke={NAVY} strokeWidth={2} />
            <text x={x - 38} y={y - 33} textAnchor="middle" fontSize={13} fontWeight={800} fill={NAVY}>{i + 1}</text>
          </g>
        );
      })}
      <text x={cx} y={cy + 6} textAnchor="middle" fontSize={16} fontWeight={700} fill={NAVY}>…and it</text>
      <text x={cx} y={cy + 28} textAnchor="middle" fontSize={16} fontWeight={700} fill={NAVY}>repeats!</text>
    </svg>
  );
}

function FoodChainVisual() {
  const items = [
    { icon: '☀️', label: 'Sun', note: 'gives energy' },
    { icon: '🌱', label: 'Grass', note: 'producer' },
    { icon: '🐰', label: 'Rabbit', note: 'eats plants' },
    { icon: '🦊', label: 'Fox', note: 'eats rabbit' },
  ];
  return (
    <svg viewBox="0 0 640 230" className="w-full max-w-2xl" role="img" aria-label="Food chain: sun gives energy to grass, a rabbit eats the grass, a fox eats the rabbit. Arrows point the way energy moves, from food to eater.">
      <text x={320} y={32} textAnchor="middle" fontSize={20} fontWeight={800} fill={NAVY} fontFamily="Georgia, serif">Energy moves this way ➜</text>
      {items.map((it, i) => {
        const x = 85 + i * 155;
        return (
          <g key={it.label}>
            {i > 0 && <text x={x - 78} y={125} textAnchor="middle" fontSize={34} fontWeight={800} fill={ROSE}>➜</text>}
            <circle cx={x} cy={115} r={58} fill="white" stroke={i === 0 ? GOLD : TEAL} strokeWidth={4} />
            <text x={x} y={128} textAnchor="middle" fontSize={52}>{it.icon}</text>
            <text x={x} y={198} textAnchor="middle" fontSize={18} fontWeight={800} fill={NAVY}>{it.label}</text>
            <text x={x} y={218} textAnchor="middle" fontSize={13} fill="#5a6b8a">{it.note}</text>
          </g>
        );
      })}
    </svg>
  );
}

function StoryMapVisual() {
  const boxes = [
    { icon: '🐢', title: 'Characters', text: 'Who? Turtle & Rabbit' },
    { icon: '🌳', title: 'Setting', text: 'Where? The forest path' },
    { icon: '🏁', title: 'Beginning', text: 'They start a race' },
    { icon: '😴', title: 'Middle', text: 'Rabbit naps; Turtle keeps going' },
    { icon: '🏆', title: 'End', text: 'Turtle wins — slow & steady!' },
  ];
  return (
    <div className="w-full max-w-2xl" role="img" aria-label="Story map example, The Tortoise and the Hare: characters Turtle and Rabbit, setting forest path, beginning they start a race, middle Rabbit naps while Turtle keeps going, end Turtle wins.">
      <p className="mb-3 text-center font-display text-xl font-bold text-navy-900">🗺️ Story Map — The Tortoise and the Hare</p>
      <div className="flex flex-wrap items-stretch justify-center gap-2">
        {boxes.map((b, i) => (
          <div key={b.title} className="flex items-center gap-2">
            <div className="w-[118px] rounded-2xl bg-white px-2 py-3 text-center ring-2 ring-gold-300">
              <div className="text-3xl">{b.icon}</div>
              <p className="mt-1 text-[13px] font-extrabold uppercase tracking-wide text-gold-700">{b.title}</p>
              <p className="mt-0.5 text-[13px] leading-snug text-navy-800">{b.text}</p>
            </div>
            {i < boxes.length - 1 && <span className="text-xl font-extrabold text-rose-500">➜</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function KeyboardVisual() {
  const rows = ['QWERTYUIOP', 'ASDFGHJKL;', 'ZXCVBNM'];
  return (
    <div className="w-full max-w-2xl" role="img" aria-label="Keyboard picture: home row keys A S D F for the left hand and J K L semicolon for the right hand are highlighted gold. F and J have little bumps to feel.">
      <p className="mb-3 text-center font-display text-xl font-bold text-navy-900">⌨️ Home row — fingers rest here</p>
      {rows.map((row, r) => (
        <div key={row} className="mb-1.5 flex justify-center gap-1.5" style={{ paddingLeft: r * 22 }}>
          {row.split('').map((k) => {
            const home = 'ASDFJKL;'.includes(k);
            return (
              <span key={k} className={`flex h-12 w-11 items-center justify-center rounded-lg font-display text-lg font-bold ${home ? 'bg-gold-400 text-navy-950 ring-2 ring-navy-800' : 'bg-white text-navy-700 ring-1 ring-navy-200'}`}>
                {k}{(k === 'F' || k === 'J') && <span className="absolute mt-8 h-1 w-4 rounded bg-navy-800" />}
              </span>
            );
          })}
        </div>
      ))}
      <p className="mt-2 text-center text-[15px] font-semibold text-navy-700">Left hand: <b>A S D F</b> · Right hand: <b>J K L ;</b> — feel the bumps on <b>F</b> and <b>J</b>!</p>
    </div>
  );
}

function MusicStaffVisual() {
  const notes = [
    { x: 110, y: 128, label: 'C' }, { x: 190, y: 116, label: 'D' }, { x: 270, y: 104, label: 'E' },
    { x: 350, y: 92, label: 'F' }, { x: 430, y: 80, label: 'G' },
  ];
  return (
    <svg viewBox="0 0 560 220" className="w-full max-w-xl" role="img" aria-label="Music staff picture: five lines with a treble clef and notes climbing C D E F G. Higher on the staff means higher sound.">
      {[0,1,2,3,4].map(i => <line key={i} x1={30} y1={56 + i * 24} x2={530} y2={56 + i * 24} stroke={NAVY} strokeWidth={2.5} />)}
      <text x={38} y={140} fontSize={92} fill={NAVY}>𝄞</text>
      {notes.map(n => (
        <g key={n.label}>
          <ellipse cx={n.x} cy={n.y} rx={15} ry={11} fill={NAVY} transform={`rotate(-18 ${n.x} ${n.y})`} />
          <line x1={n.x + 14} y1={n.y} x2={n.x + 14} y2={n.y - 52} stroke={NAVY} strokeWidth={3} />
          <text x={n.x} y={190} textAnchor="middle" fontSize={19} fontWeight={800} fill="#8a6a1f">{n.label}</text>
        </g>
      ))}
      <text x={500} y={40} textAnchor="middle" fontSize={15} fontWeight={700} fill={ROSE}>higher = higher sound ↑</text>
    </svg>
  );
}

function SceneLabelsVisual() {
  const items = [
    { icon: '🏠', es: 'la casa', en: 'the house' }, { icon: '🐶', es: 'el perro', en: 'the dog' },
    { icon: '🌳', es: 'el árbol', en: 'the tree' }, { icon: '☀️', es: 'el sol', en: 'the sun' },
    { icon: '📚', es: 'el libro', en: 'the book' }, { icon: '🍎', es: 'la manzana', en: 'the apple' },
  ];
  return (
    <div className="w-full max-w-2xl" role="img" aria-label="Spanish picture labels: la casa the house, el perro the dog, el arbol the tree, el sol the sun, el libro the book, la manzana the apple.">
      <p className="mb-3 text-center font-display text-xl font-bold text-navy-900">🇪🇸 Mira la foto — look at the picture!</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {items.map(it => (
          <div key={it.es} className="rounded-2xl bg-white px-3 py-3 text-center ring-2 ring-gold-200">
            <div className="text-5xl">{it.icon}</div>
            <p className="mt-1 font-display text-xl font-bold text-navy-900">{it.es}</p>
            <p className="text-[14px] text-navy-600">{it.en}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function MovementVisual({ customSteps }: { customSteps?: MovementStep[] }) {
  const steps = customSteps && customSteps.length > 0 ? customSteps : [
    movementStep('🧍', 'Stand tall and warm up', 'march in place for 1 minute'),
    movementStep('🤸', 'Jumping jacks', '10 slow jumping jacks'),
    movementStep('🦵', 'Land soft', 'bend your knees, quiet feet'),
    movementStep('🧘', 'Cool down and breathe', 'stretch and breathe slow'),
  ];
  return <MovementDemo steps={steps} />;
}

function WordTilesVisual({ words }: { words: string[] }) {
  return (
    <div className="w-full max-w-2xl" role="img" aria-label={`Word tiles: ${words.join(', ')}`}>
      <p className="mb-3 text-center font-display text-xl font-bold text-navy-900">🔤 Build each word with tiles</p>
      <div className="flex flex-wrap justify-center gap-x-6 gap-y-3">
        {words.map(w => (
          <span key={w} className="flex gap-1">
            {w.split('').map((ch, i) => (
              <span key={i} className="flex h-11 w-10 items-center justify-center rounded-lg bg-gold-100 font-display text-xl font-bold lowercase text-navy-900 ring-2 ring-gold-400">{ch}</span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}


function FullSetVisual({ title, groups }: { title: string; groups: { title: string; items: { label: string; note: string; swatch?: string; icon?: string }[] }[] }) {
  return (
    <div className="w-full max-w-2xl">
      <p className="mb-4 text-center font-display text-xl font-semibold text-navy-900">{title}</p>
      {groups.map((group) => (
        <div key={group.title} className="mb-5">
          <p className="mb-2 text-center text-[15px] font-extrabold uppercase tracking-wide text-gold-700">{group.title}</p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {group.items.map((item) => (
              <div key={item.label} className="rounded-2xl bg-white px-3 py-3 text-center ring-1 ring-gold-200">
                {item.swatch ? (
                  <span
                    className="mx-auto mb-1.5 block h-10 w-10 rounded-full ring-2 ring-navy-100"
                    style={{ backgroundColor: item.swatch }}
                    aria-hidden="true"
                  />
                ) : item.icon ? (
                  <span className="mb-1 block text-2xl leading-none" aria-hidden="true">{item.icon}</span>
                ) : null}
                <span className="block text-[16px] font-bold leading-snug text-navy-900">{item.label}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-navy-600">{item.note}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function DiagramVisual({ title, items }: { title: string; items: { label: string; note: string }[] }) {
  return (
    <div className="w-full max-w-2xl">
      <p className="mb-4 text-center font-display text-xl font-semibold text-navy-900">{title}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item, i) => (
          <div
            key={item.label}
            className="flex items-start gap-3 rounded-2xl bg-white px-4 py-3.5 ring-1 ring-gold-200"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 font-display text-sm font-bold text-navy-950">
              {i + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-[16px] font-bold capitalize leading-snug text-navy-900">
                {item.label}
              </span>
              <span className="mt-0.5 block text-[14px] leading-snug text-navy-600">{item.note}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function LessonVisual({ visual, studentId }: { visual: LessonVisualSpec; studentId?: string | null }) {
  switch (visual.kind) {
    case 'array':
      return (
        <Frame caption={visual.caption}>
          <ArrayVisual rows={visual.rows} cols={visual.cols} />
        </Frame>
      );
    case 'sharing':
      return (
        <Frame caption={visual.caption}>
          <SharingVisual total={visual.total} groups={visual.groups} />
        </Frame>
      );
    case 'numberLine':
      return (
        <Frame caption={visual.caption}>
          <NumberLineVisual min={visual.min} max={visual.max} marks={visual.marks} jumps={visual.jumps} />
        </Frame>
      );
    case 'placeValue':
      return (
        <Frame caption={visual.caption}>
          <PlaceValueVisual value={visual.value} />
        </Frame>
      );
    case 'fractionBar':
      return (
        <Frame caption={visual.caption}>
          <FractionBarVisual
            numerator={visual.numerator}
            denominator={visual.denominator}
            secondNumerator={visual.secondNumerator}
          />
        </Frame>
      );
    case 'barModel':
      return (
        <Frame caption={visual.caption}>
          <BarModelVisual parts={visual.parts} partLabel={visual.partLabel} totalLabel={visual.totalLabel} />
        </Frame>
      );
    case 'shapes':
      return (
        <Frame caption={visual.caption}>
          <ShapesVisual />
        </Frame>
      );
    case 'clock':
      return (
        <Frame caption={visual.caption}>
          <ClockVisual hour={visual.hour} minute={visual.minute} />
        </Frame>
      );
    case 'money':
      return (
        <Frame caption={visual.caption}>
          <MoneyVisual coins={visual.coins} />
        </Frame>
      );
    case 'phonics':
      return (
        <Frame caption={visual.caption}>
          <PhonicsVisual word={visual.word} highlight={visual.highlight} />
        </Frame>
      );
    case 'sentence':
      return (
        <Frame caption={visual.caption}>
          <SentenceVisual words={visual.words} />
        </Frame>
      );
    case 'map':
      return (<Frame caption={visual.caption}><MapVisual /></Frame>);
    case 'cycle':
      return (<Frame caption={visual.caption}><CycleVisual title={visual.title} stages={visual.stages} /></Frame>);
    case 'plantGrowth':
      return (<Frame caption={visual.caption}><PlantGrowthAnimation studentId={studentId} /></Frame>);
    case 'foodChain':
      return (<Frame caption={visual.caption}><FoodChainVisual /></Frame>);
    case 'storyMap':
      return (<Frame caption={visual.caption}><StoryMapVisual /></Frame>);
    case 'keyboard':
      return (<Frame caption={visual.caption}><KeyboardVisual /></Frame>);
    case 'musicStaff':
      return (<Frame caption={visual.caption}><MusicStaffVisual /></Frame>);
    case 'sceneLabels':
      return (<Frame caption={visual.caption}><SceneLabelsVisual /></Frame>);
    case 'movement':
      return (<Frame caption={visual.caption}><MovementVisual customSteps={visual.steps} /></Frame>);
    case 'wordTiles':
      return (<Frame caption={visual.caption}><WordTilesVisual words={visual.words} /></Frame>);
    case 'fullSet':
      return (
        <Frame caption={visual.caption}>
          <FullSetVisual title={visual.title} groups={visual.groups} />
        </Frame>
      );
    case 'diagram':
      return (
        <Frame caption={visual.caption}>
          <DiagramVisual title={visual.title} items={visual.items} />
        </Frame>
      );
    default:
      return null;
  }
}
