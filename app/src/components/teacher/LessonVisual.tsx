import type { LessonVisualSpec } from '../../lib/lessons';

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

export default function LessonVisual({ visual }: { visual: LessonVisualSpec }) {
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
