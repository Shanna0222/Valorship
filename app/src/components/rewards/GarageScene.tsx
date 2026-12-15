import type { EquippedMap } from './AvatarScene';

/* ---------------------------------------------------------------------------
   Garage — richly illustrated inline-SVG scene.
   Gradient paint with clearcoat highlights, chrome, detailed wheels with
   brake discs, garage interior depth, decor, smoke/flame particles.
   Every equipped item visibly changes the car or the room.
--------------------------------------------------------------------------- */

function shade(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  const r = Math.round(((n >> 16) & 255) * (1 - p) + t * p);
  const g = Math.round(((n >> 8) & 255) * (1 - p) + t * p);
  const b = Math.round((n & 255) * (1 - p) + t * p);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
const dk = (h: string, p = 0.25) => shade(h, -p);
const lt = (h: string, p = 0.3) => shade(h, p);

/* ---------- wheel ---------- */
function Wheel({ cx, cy, variant, p, s, revving }: {
  cx: number; cy: number; variant: string; p: string; s: string; revving: boolean;
}) {
  const R = variant === 'slicks' ? 56 : 50;
  const rimR = variant === 'slicks' ? 30 : 31;
  return (
    <g>
      <circle cx={cx} cy={cy} r={R + 3} fill="#0b0d12" />
      <circle cx={cx} cy={cy} r={R} fill="url(#tire-grad)" />
      {/* tread blocks */}
      {Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        const x1 = cx + Math.cos(a) * (R - 2);
        const y1 = cy + Math.sin(a) * (R - 2);
        const x2 = cx + Math.cos(a + 0.09) * (R - 9);
        const y2 = cy + Math.sin(a + 0.09) * (R - 9);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#333945" strokeWidth="3.4" strokeLinecap="round" opacity="0.85" />;
      })}
      <circle cx={cx} cy={cy} r={R - 12} fill="none" stroke="#262c38" strokeWidth="3" />
      {variant === 'slicks' && (
        <>
          <circle cx={cx} cy={cy} r={R - 7} fill="none" stroke={s} strokeWidth="2.6" strokeDasharray="10 8" opacity="0.95" />
          <text x={cx} y={cy - R + 17} textAnchor="middle" fontSize="10.5" fontWeight="800" letterSpacing="2.5" fill={s} fontFamily="Arial, sans-serif">VALOR</text>
          <text x={cx} y={cy + R - 10} textAnchor="middle" fontSize="10.5" fontWeight="800" letterSpacing="2.5" fill={s} fontFamily="Arial, sans-serif">RACING</text>
        </>
      )}
      {/* brake disc + caliper (behind rim) */}
      <circle cx={cx} cy={cy} r={rimR - 3} fill="#9aa7b8" />
      <circle cx={cx} cy={cy} r={rimR - 3} fill="none" stroke="#6e7c8f" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={cx + Math.cos(a) * (rimR - 10)} cy={cy + Math.sin(a) * (rimR - 10)} r="2.1" fill="#5c6879" />;
      })}
      <rect x={cx + rimR - 15} y={cy - 13} width="11" height="26" rx="4" fill="#c0392b" transform={`rotate(18 ${cx + rimR - 10} ${cy})`} />
      {/* spinning rim */}
      <g className={revving ? 'animate-wheel-spin' : undefined} opacity={revving ? 0.82 : 1}>
        <circle cx={cx} cy={cy} r={rimR} fill={variant === 'neon' ? '#0a1622' : 'none'} />
        {variant === 'spokes' ? (
          <g stroke={p} strokeWidth="2.4">
            {Array.from({ length: 24 }, (_, i) => {
              const a = (i / 24) * Math.PI * 2;
              const twist = 0.32;
              return (
                <line key={i} x1={cx + Math.cos(a) * 7} y1={cy + Math.sin(a) * 7}
                  x2={cx + Math.cos(a + twist) * (rimR - 2)} y2={cy + Math.sin(a + twist) * (rimR - 2)} />
              );
            })}
          </g>
        ) : (
          [0, 72, 144, 216, 288].map((a) => (
            <g key={a} transform={`rotate(${a} ${cx} ${cy})`}>
              <path fill={variant === 'slicks' ? '#2b2f38' : p} stroke={dk(variant === 'slicks' ? '#2b2f38' : p, 0.35)} strokeWidth="1.4"
                d={`M${cx - 6.5} ${cy - 4} L${cx - 4.5} ${cy - rimR + 3} Q${cx} ${cy - rimR - 1} ${cx + 4.5} ${cy - rimR + 3} L${cx + 6.5} ${cy - 4} Z`} />
              <path fill="#ffffff" opacity={variant === 'slicks' ? 0.18 : 0.55} d={`M${cx - 3.6} ${cy - 8} L${cx - 2.4} ${cy - rimR + 6} L${cx + 0.6} ${cy - rimR + 6} L${cx - 0.6} ${cy - 8} Z`} />
            </g>
          ))
        )}
        <circle cx={cx} cy={cy} r="11.5" fill={variant === 'slicks' ? '#3a3f4a' : p} stroke={dk(variant === 'slicks' ? '#3a3f4a' : p, 0.4)} strokeWidth="2" />
        {[0, 72, 144, 216, 288].map((a) => (
          <circle key={a} cx={cx + 7 * Math.cos((a * Math.PI) / 180)} cy={cy + 7 * Math.sin((a * Math.PI) / 180)} r="1.9" fill={dk(s, 0.2)} />
        ))}
        <circle cx={cx} cy={cy} r="4" fill="#17191f" />
        <circle cx={cx - 3.4} cy={cy - 4} r="2.6" fill="#ffffff" opacity="0.65" />
      </g>
      {revving && <circle cx={cx} cy={cy} r={rimR - 2} fill="none" stroke="#ffffff" strokeWidth="7" opacity="0.14" />}
      <circle cx={cx} cy={cy} r={rimR + 1.5} fill="none" stroke={variant === 'neon' ? p : variant === 'spokes' ? lt(p, 0.3) : s} strokeWidth={variant === 'neon' ? 4.5 : 3} opacity="0.95" />
      {variant === 'neon' && (
        <>
          <circle cx={cx} cy={cy} r={rimR + 7} fill="none" stroke={p} strokeWidth="9" opacity="0.3" className="animate-neon" />
          <ellipse cx={cx} cy={cy + R + 6} rx={R + 8} ry="7" fill={p} opacity="0.28" />
        </>
      )}
      {variant === 'chrome' && <path d={`M${cx - rimR} ${cy - 12} a${rimR} ${rimR} 0 0 1 ${rimR * 1.1} ${-rimR * 0.72}`} fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.85" />}
      {/* tire sheen */}
      <path d={`M${cx - R + 8} ${cy - R * 0.55} a${R} ${R} 0 0 1 ${R * 0.9} ${-R * 0.62}`} fill="none" stroke="#4a5468" strokeWidth="5" strokeLinecap="round" opacity="0.7" />
    </g>
  );
}

/* ---------- decor ---------- */
function Decor({ variant }: { variant?: string }) {
  if (variant === 'tools') {
    return (
      <g>
        <rect x="30" y="92" width="150" height="128" rx="9" fill="#5b3a24" />
        <rect x="39" y="101" width="132" height="110" rx="6" fill="#8a5a36" />
        {[0, 1, 2, 3, 4, 5].map((r) =>
          [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (
            <circle key={`${r}-${c}`} cx={52 + c * 16} cy={114 + r * 17} r="1.7" fill="#5b3a24" opacity="0.8" />
          )),
        )}
        {[56, 84, 112, 140].map((x, i) => (
          <g key={x}>
            <rect x={x} y="122" width="8" height="46" rx="3.5" fill="url(#chrome-grad)" />
            <circle cx={x + 4} cy="118" r={8 - (i % 2)} fill="none" stroke="#c8d2de" strokeWidth="5" />
            <circle cx={x + 4} cy="118" r={8 - (i % 2)} fill="none" stroke="#ffffff" strokeWidth="1.6" opacity="0.6" />
          </g>
        ))}
        <path d="M48 192 h114" stroke="#4a2e1a" strokeWidth="6" strokeLinecap="round" />
        {[60, 92, 124].map((x, i) => (
          <g key={x}>
            <rect x={x} y="172" width="8" height="28" rx="3.5" fill={['#e05a4f', '#2ea6a0', '#f5b921'][i]} />
            <rect x={x + 2} y="162" width="4" height="12" fill="#c8d2de" />
            <rect x={x + 1} y="176" width="2.4" height="20" fill="#ffffff" opacity="0.45" />
          </g>
        ))}
        {/* hammer + level */}
        <g transform="rotate(24 158 150)">
          <rect x="154" y="126" width="8" height="52" rx="3.5" fill="#b07a45" />
          <rect x="142" y="114" width="32" height="15" rx="4" fill="url(#chrome-grad)" />
        </g>
      </g>
    );
  }
  if (variant === 'posters') {
    return (
      <g>
        <g transform="rotate(-3 100 142)">
          <rect x="42" y="88" width="116" height="108" rx="5" fill="#f6ead0" stroke="#a8741a" strokeWidth="3.5" />
          <rect x="51" y="97" width="98" height="58" fill="#26337f" />
          <circle cx="128" cy="112" r="10" fill="#f6ead0" />
          <path fill="#e05a4f" d="M57 143 L78 124 L116 120 L138 136 L142 145 L59 147 Z" />
          <path fill="#ffffff" opacity="0.5" d="M84 126 L112 123 L124 132 L92 134 Z" />
          <circle cx="76" cy="147" r="8" fill="#17191f" /><circle cx="76" cy="147" r="3.4" fill="#c8d2de" />
          <circle cx="124" cy="147" r="8" fill="#17191f" /><circle cx="124" cy="147" r="3.4" fill="#c8d2de" />
          <text x="100" y="176" textAnchor="middle" fontSize="15" fontWeight="800" fill="#855a17" fontFamily="Georgia, serif">GRAND PRIX</text>
          <text x="100" y="190" textAnchor="middle" fontSize="8.5" letterSpacing="3" fill="#a8741a" fontFamily="Georgia, serif">EST · 1969</text>
        </g>
        <g transform="rotate(2.5 586 126)">
          <rect x="532" y="80" width="108" height="94" rx="5" fill="#fdf6e9" stroke="#855a17" strokeWidth="3.5" />
          <circle cx="586" cy="114" r="24" fill="url(#gold-grad-g)" />
          <path fill="#855a17" d="M574 102h6l3.6 11 3.6-11h6l-6 17h-6Z" transform="translate(-1 0)" />
          <text x="586" y="156" textAnchor="middle" fontSize="14" fontWeight="800" fill="#855a17" fontFamily="Georgia, serif">VALOR 500</text>
        </g>
      </g>
    );
  }
  if (variant === 'neon') {
    return (
      <g className="animate-neon">
        <rect x="238" y="46" width="244" height="74" rx="16" fill="#0a1830" opacity="0.9" />
        <rect x="238" y="46" width="244" height="74" rx="16" fill="none" stroke="#f0d79a" strokeWidth="3" opacity="0.55" />
        <rect x="246" y="54" width="228" height="58" rx="12" fill="none" stroke="#ffe9a8" strokeWidth="2" opacity="0.8" />
        <text x="360" y="100" textAnchor="middle" fontSize="44" fontWeight="800" letterSpacing="9" fill="#ffe9a8" fontFamily="Georgia, serif">VALOR</text>
        <text x="360" y="100" textAnchor="middle" fontSize="44" fontWeight="800" letterSpacing="9" fill="none" stroke="#d3a13d" strokeWidth="7" opacity="0.35" fontFamily="Georgia, serif">VALOR</text>
        <ellipse cx="360" cy="140" rx="130" ry="16" fill="#ffe9a8" opacity="0.14" />
      </g>
    );
  }
  if (variant === 'trophies') {
    return (
      <g>
        <rect x="512" y="168" width="172" height="11" rx="4" fill="#7a4a28" />
        <rect x="512" y="168" width="172" height="4" rx="2" fill="#a06a3c" />
        {[540, 598, 656].map((x, i) => (
          <g key={x} transform={`translate(${x} ${168 - (i === 1 ? 16 : 0)})`}>
            <path fill="url(#gold-grad-g)" stroke="#a8741a" strokeWidth="1.6" d="M-19 -52 h38 c0 19 -7 31 -19 31 c-12 0 -19 -12 -19 -31 Z" />
            <path fill="#ffffff" opacity="0.5" d="M-14 -50 C-13 -38 -10 -30 -5 -26 C-10 -32 -12 -40 -12 -50 Z" />
            <path fill="none" stroke="#d3a13d" strokeWidth="5" d="M-19 -47 C-33 -47 -33 -28 -16 -26 M19 -47 C33 -47 33 -28 16 -26" />
            <rect x="-5" y="-21" width="10" height="12" fill="#a8741a" />
            <rect x="-15" y="-9" width="30" height="9" rx="2.5" fill="#5b3a24" />
            <rect x="-10" y="-7.5" width="20" height="3.4" rx="1.7" fill="#ecd39c" />
            <path fill="#fff7e0" d="M-5 -47 h4 l2.4 7.6 2.4-7.6 h4 l-4.8 12.6 h-3.6 Z" transform="translate(-1.6 0)" />
          </g>
        ))}
      </g>
    );
  }
  return null;
}

/* ---------- scene ---------- */
export default function GarageScene({
  equipped,
  revving,
  studentName,
}: {
  equipped: EquippedMap;
  revving: boolean;
  studentName: string;
}) {
  const car = equipped['Cars']?.style;
  const paint = equipped['Paint']?.style;
  const wheels = equipped['Wheels']?.style;
  const engine = equipped['Engine']?.style;
  const decor = equipped['Garage Decor']?.style;

  const body = paint?.primary ?? car?.primary ?? '#c0392b';
  const bodyLight = paint?.secondary ?? car?.secondary ?? '#e5735f';
  const stripe = car?.secondary ?? '#f6ead0';
  const carVariant = car?.variant ?? 'classic';
  const engineVariant = engine?.variant;
  const galaxy = Boolean(paint?.accent);
  const sunset = carVariant === 'charger' && !paint;

  return (
    <div className="relative">
      <svg viewBox="0 0 720 460" className="h-auto w-full" role="img" aria-label={`${studentName}'s muscle car in the Garage`}>
        <defs>
          <linearGradient id="garage-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#33405f" /><stop offset="0.65" stopColor="#202a44" /><stop offset="1" stopColor="#161f33" />
          </linearGradient>
          <linearGradient id="garage-side" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#141c2e" /><stop offset="1" stopColor="#232f4c" />
          </linearGradient>
          <linearGradient id="garage-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4a5570" /><stop offset="0.3" stopColor="#39445e" /><stop offset="1" stopColor="#222b40" />
          </linearGradient>
          <linearGradient id="car-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={lt(bodyLight, 0.25)} /><stop offset="0.3" stopColor={bodyLight} />
            <stop offset="0.55" stopColor={body} /><stop offset="0.85" stopColor={dk(body, 0.18)} /><stop offset="1" stopColor={dk(body, 0.34)} />
          </linearGradient>
          <linearGradient id="car-sunset" x1="0" y1="0" x2="1" y2="0.35">
            <stop offset="0" stopColor="#e05a7a" /><stop offset="0.45" stopColor="#f2764f" /><stop offset="0.8" stopColor="#f5a623" /><stop offset="1" stopColor="#f5b921" />
          </linearGradient>
          <linearGradient id="car-glass" x1="0" y1="0" x2="0.7" y2="1">
            <stop offset="0" stopColor="#d8f0fa" /><stop offset="0.45" stopColor="#8fb6d9" /><stop offset="1" stopColor="#3d5a7d" />
          </linearGradient>
          <linearGradient id="chrome-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" /><stop offset="0.4" stopColor="#d7dde6" /><stop offset="0.62" stopColor="#93a3b8" /><stop offset="1" stopColor="#e8edf4" />
          </linearGradient>
          <linearGradient id="gold-grad-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6e3ac" /><stop offset="0.5" stopColor="#d3a13d" /><stop offset="1" stopColor="#a8741a" />
          </linearGradient>
          <radialGradient id="tire-grad" cx="0.42" cy="0.38" r="0.85">
            <stop offset="0" stopColor="#2e3442" /><stop offset="0.7" stopColor="#1a1e27" /><stop offset="1" stopColor="#0e1016" />
          </radialGradient>
          <linearGradient id="flame-grad" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#fff7cf" /><stop offset="0.35" stopColor="#f5a623" /><stop offset="0.75" stopColor="#e0452a" /><stop offset="1" stopColor="#e0452a" stopOpacity="0.1" />
          </linearGradient>
          <radialGradient id="garage-light" cx="0.5" cy="0" r="0.95">
            <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.4" /><stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="beam-g" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#bfe3f2" stopOpacity="0.32" /><stop offset="1" stopColor="#bfe3f2" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="floor-reflect" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={body} stopOpacity="0.34" /><stop offset="1" stopColor={body} stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect width="720" height="460" fill="url(#garage-wall)" />
        {/* ceiling beams + side walls for depth */}
        <path d="M0 0 L720 0 L660 54 L60 54 Z" fill="#101828" />
        {[120, 300, 480].map((x) => (
          <path key={x} d={`M${x} 0 L${x + 26} 0 L${x + 8} 54 L${x - 14} 54 Z`} fill="#1c2740" />
        ))}
        <path d="M0 0 L60 54 L60 368 L0 402 Z" fill="url(#garage-side)" />
        <path d="M720 0 L660 54 L660 368 L720 402 Z" fill="url(#garage-side)" />
        {/* brick courses */}
        {[96, 140, 184, 228, 272, 316].map((y) => (
          <line key={y} x1="60" y1={y} x2="660" y2={y} stroke="#ffffff" strokeOpacity="0.05" strokeWidth="6" />
        ))}
        {[0, 1, 2, 3, 4, 5].map((r) =>
          [0, 1, 2, 3, 4, 5, 6, 7].map((c) => (
            <line key={`${r}-${c}`} x1={96 + c * 76 + (r % 2) * 38} y1={74 + r * 44} x2={96 + c * 76 + (r % 2) * 38} y2={96 + r * 44} stroke="#ffffff" strokeOpacity="0.045" strokeWidth="5" />
          )),
        )}
        {/* roll-up door (right) */}
        <g>
          <rect x="540" y="62" width="112" height="306" rx="7" fill="#27334f" stroke="#43527a" strokeWidth="3.5" />
          {[110, 158, 206, 254, 302].map((y) => (
            <g key={y}>
              <line x1="540" y1={y} x2="652" y2={y} stroke="#43527a" strokeWidth="3.5" />
              <line x1="540" y1={y + 4} x2="652" y2={y + 4} stroke="#ffffff" strokeOpacity="0.07" strokeWidth="3" />
            </g>
          ))}
          {[572, 606].map((x) => (
            <g key={x}>
              <rect x={x - 14} y="74" width="28" height="26" rx="5" fill="#8fb6d9" opacity="0.6" />
              <path d={`M${x - 10} 96 L${x + 4} 78 L${x + 10} 78 L${x - 2} 96 Z`} fill="#ffffff" opacity="0.5" />
            </g>
          ))}
          <rect x="584" y="322" width="24" height="7" rx="3.5" fill="#93a3b8" />
        </g>
        {/* window + moonlight shaft */}
        <g>
          <path d="M64 150 L172 150 L300 368 L150 368 Z" fill="url(#beam-g)" />
          <rect x="64" y="66" width="108" height="86" rx="8" fill="#0e1a30" stroke="#43527a" strokeWidth="4.5" />
          <circle cx="140" cy="92" r="15" fill="#f6ead0" />
          <circle cx="134" cy="87" r="12.5" fill="#0e1a30" opacity="0.32" />
          {[[82, 84], [102, 116], [78, 132], [152, 130], [118, 76]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.3" fill="#ffffff" opacity="0.9" />
          ))}
          <line x1="118" y1="66" x2="118" y2="152" stroke="#43527a" strokeWidth="4.5" />
          <line x1="64" y1="109" x2="172" y2="109" stroke="#43527a" strokeWidth="4.5" />
          <rect x="58" y="150" width="120" height="8" rx="3" fill="#33405f" />
        </g>
        {/* tool cabinet + workbench (left, behind car) */}
        <g>
          <rect x="66" y="238" width="92" height="130" rx="8" fill="#8e2318" />
          <rect x="66" y="238" width="92" height="14" rx="7" fill="#c0392b" />
          {[262, 292, 322].map((y) => (
            <g key={y}>
              <rect x="76" y={y} width="72" height="24" rx="5" fill="#a93226" stroke="#6e1a12" strokeWidth="2" />
              <rect x="98" y={y + 9} width="28" height="6" rx="3" fill="url(#chrome-grad)" />
            </g>
          ))}
          <circle cx="82" cy="374" r="8" fill="#17191f" /><circle cx="142" cy="374" r="8" fill="#17191f" />
        </g>
        {/* stacked spare tires */}
        <g>
          {[0, 1].map((i) => (
            <g key={i}>
              <ellipse cx="676" cy={344 - i * 34} rx="34" ry="19" fill="#171b24" />
              <ellipse cx="676" cy={338 - i * 34} rx="34" ry="19" fill="#262c38" />
              <ellipse cx="676" cy={338 - i * 34} rx="17" ry="9.5" fill="#10141e" />
              <ellipse cx="676" cy={338 - i * 34} rx="17" ry="9.5" fill="none" stroke="#39445e" strokeWidth="3" />
            </g>
          ))}
        </g>
        {/* hanging shop lights */}
        {[220, 500].map((x) => (
          <g key={x}>
            <line x1={x} y1="30" x2={x} y2="62" stroke="#0d1322" strokeWidth="5" />
            <path fill="#2c3a5c" d={`M${x - 34} 84 L${x - 16} 58 L${x + 16} 58 L${x + 34} 84 Z`} />
            <path fill="#d3a13d" d={`M${x - 34} 84 L${x + 34} 84 L${x + 28} 90 L${x - 28} 90 Z`} />
            <ellipse cx={x} cy="90" rx="27" ry="6" fill="#fff0bc" />
            <path d={`M${x - 28} 92 L${x + 28} 92 L${x + 86} 368 L${x - 86} 368 Z`} fill="#ffe9a8" opacity="0.07" />
          </g>
        ))}
        <rect width="720" height="380" fill="url(#garage-light)" pointerEvents="none" />

        <Decor variant={decor?.variant} />

        {/* floor */}
        <path d="M0 402 L60 368 L660 368 L720 402 L720 460 L0 460 Z" fill="url(#garage-floor)" />
        <line x1="60" y1="368" x2="660" y2="368" stroke="#d3a13d" strokeWidth="3" opacity="0.5" />
        {[392, 420].map((y) => (
          <line key={y} x1="0" y1={y} x2="720" y2={y} stroke="#ffffff" strokeOpacity="0.06" strokeWidth="4" />
        ))}
        {[140, 300, 460, 600].map((x) => (
          <line key={x} x1={x} y1="368" x2={x - 34} y2="460" stroke="#ffffff" strokeOpacity="0.05" strokeWidth="4" />
        ))}
        {/* painted parking lines + oil sheen */}
        <path d="M96 452 L150 382 M624 452 L586 382" stroke="#f5b921" strokeWidth="6" opacity="0.4" strokeLinecap="round" />
        <ellipse cx="520" cy="436" rx="66" ry="9" fill="#7f8fd0" opacity="0.13" />
        <ellipse cx="190" cy="446" rx="48" ry="7" fill="#2ea6a0" opacity="0.1" />
        {/* car reflection + shadow */}
        <ellipse cx="362" cy="420" rx="306" ry="24" fill="#070b14" opacity="0.62" />
        <path d="M96 414 C200 398 520 398 626 414 C600 440 480 452 360 452 C240 452 122 440 96 414 Z" fill="url(#floor-reflect)" />

        {/* exhaust smoke (behind car) */}
        {revving && engineVariant !== 'flames' && (
          <g fill="#c8d2de">
            {[0, 1, 2, 3, 4].map((i) => (
              <circle key={i} className="animate-puff" style={{ animationDelay: `${i * 0.27}s` }} cx="82" cy="392" r={8 + i * 3.2} opacity="0.8" />
            ))}
          </g>
        )}

        {/* ---------- car ---------- */}
        <g className={revving ? 'animate-car-rev' : undefined} style={{ transformOrigin: '50% 90%' }}>
          {/* spoiler */}
          {(carVariant === 'charger' || carVariant === 'gt') && (
            <g>
              <path fill="#14161c" d="M104 272 L92 208 L112 203 L122 266 Z" />
              <path fill="#14161c" d="M138 266 L134 214 L150 212 L152 262 Z" />
              <path fill={sunset ? '#e05a7a' : body} d="M48 208 C88 194 140 192 172 201 L167 219 C128 210 84 212 52 224 Z" />
              <path fill={stripe} d="M54 214 C90 203 132 202 166 209 L165 216 C130 209 88 211 56 221 Z" />
              <path fill="#ffffff" opacity="0.35" d="M60 206 C96 196 136 195 164 201 L162 206 C128 200 90 201 62 210 Z" />
            </g>
          )}
          {carVariant === 'muscle' && (
            <g>
              <path fill={body} d="M74 276 C100 262 134 257 160 262 L155 278 C124 272 96 275 76 285 Z" />
              <path fill={stripe} d="M80 272 C104 262 132 259 154 263 L152 269 C126 265 100 267 82 276 Z" />
            </g>
          )}
          {/* main body */}
          <path
            fill={sunset ? 'url(#car-sunset)' : 'url(#car-body)'}
            stroke={dk(body, 0.4)}
            strokeWidth="2"
            d="M70 380
               C60 350 63 320 80 300
               C94 282 126 272 166 268
               C198 222 242 194 302 187
               C370 179 432 197 480 234
               C544 243 610 257 644 279
               C672 297 679 328 672 356
               C667 372 653 379 630 379
               L606 379
               A62 62 0 0 0 482 379
               L262 379
               A62 62 0 0 0 138 379
               L98 379
               C83 379 73 381 70 380 Z"
          />
          {/* galaxy flake sparkles */}
          {galaxy && [[180, 320], [300, 300], [430, 318], [540, 300], [240, 350], [500, 348], [360, 262], [610, 322], [140, 300], [460, 282]].map(([x, y], i) => (
            <g key={i}>
              <circle cx={x} cy={y} r={i % 3 === 0 ? 2.6 : 1.7} fill={i % 2 ? '#ecd39c' : '#ffffff'} opacity="0.95" />
              {i % 3 === 0 && <path d={`M${x} ${y - 7} L${x + 1.8} ${y - 1.8} L${x + 7} ${y} L${x + 1.8} ${y + 1.8} L${x} ${y + 7} L${x - 1.8} ${y + 1.8} L${x - 7} ${y} L${x - 1.8} ${y - 1.8} Z`} fill="#ffffff" opacity="0.85" />}
            </g>
          ))}
          {/* clearcoat highlight sweep */}
          <path fill="#ffffff" opacity="0.34" d="M96 302 C150 282 260 272 380 276 C490 280 590 294 646 312 C560 296 420 288 300 290 C210 292 140 297 96 302 Z" />
          <path fill="#ffffff" opacity="0.2" d="M210 238 C250 206 300 194 352 196 C306 204 262 218 228 246 Z" />
          {/* lower body shading + rocker */}
          <path fill="#000000" opacity="0.24" d="M78 356 C240 344 520 344 666 358 C664 372 652 379 630 379 L606 379 A62 62 0 0 0 482 379 L262 379 A62 62 0 0 0 138 379 L98 379 C84 379 76 370 78 356 Z" />
          <path d="M262 372 L482 372" stroke="url(#chrome-grad)" strokeWidth="6" strokeLinecap="round" opacity="0.9" />
          {/* racing stripes */}
          <path fill={stripe} opacity="0.94" d="M322 186 C384 184 436 203 476 236 L506 241 C462 201 402 178 340 180 Z" />
          <path fill={stripe} opacity="0.94" d="M516 247 C572 255 618 269 642 284 L630 300 C598 282 556 269 508 261 Z" />
          <path fill={stripe} opacity="0.5" d="M178 266 C208 224 250 200 298 192 L307 206 C264 214 228 236 200 270 Z" />
          <path fill="#ffffff" opacity="0.4" d="M340 188 C392 188 436 205 470 234 L452 232 C420 206 382 194 340 194 Z" />
          {/* glasshouse with interior */}
          <path fill="#1c2739" d="M228 262 C256 222 292 206 334 204 L338 262 Z" />
          <path fill="#1c2739" d="M350 204 C398 207 440 226 468 258 L354 262 Z" />
          <path fill="#3a2c22" d="M262 262 C266 240 278 230 292 230 C306 230 314 242 315 262 Z" />
          <path fill="#3a2c22" d="M392 262 C396 242 408 233 420 234 C432 235 440 246 441 262 Z" />
          <circle cx="428" cy="244" r="13" fill="none" stroke="#14161c" strokeWidth="4.5" />
          <path fill="url(#car-glass)" opacity="0.82" d="M228 262 C256 222 292 206 334 204 L338 262 Z" />
          <path fill="url(#car-glass)" opacity="0.82" d="M350 204 C398 207 440 226 468 258 L354 262 Z" />
          <path fill="#ffffff" opacity="0.55" d="M256 256 C276 228 298 215 322 211 L300 256 Z" />
          <path fill="#ffffff" opacity="0.4" d="M382 256 C402 232 424 221 444 219 L422 256 Z" />
          <rect x="337" y="202" width="14" height="62" fill={sunset ? '#f2764f' : body} />
          <path d="M228 262 L468 258" stroke="url(#chrome-grad)" strokeWidth="4.5" />
          {/* door / panel lines */}
          <path d="M342 268 L338 368 M472 262 C486 292 492 330 490 368" fill="none" stroke="#000000" strokeOpacity="0.3" strokeWidth="3.2" />
          <path d="M166 268 C150 300 144 336 146 368" fill="none" stroke="#000000" strokeOpacity="0.22" strokeWidth="3" />
          <rect x="368" y="278" width="38" height="9" rx="4.5" fill="url(#chrome-grad)" stroke="#6e7c8f" strokeWidth="1.2" />
          {/* side mirror */}
          <path d="M470 252 L492 240" stroke={dk(body, 0.3)} strokeWidth="6" strokeLinecap="round" />
          <rect x="486" y="226" width="30" height="19" rx="7" fill={sunset ? '#f5a623' : body} stroke={dk(body, 0.4)} strokeWidth="2" />
          <rect x="490" y="229" width="22" height="13" rx="5" fill="url(#car-glass)" />
          {/* side sculpting */}
          <path d="M112 326 C260 308 500 308 640 328" fill="none" stroke="#ffffff" strokeOpacity="0.36" strokeWidth="4.5" />
          <path d="M108 348 C270 336 490 336 632 350" fill="none" stroke="#000000" strokeOpacity="0.24" strokeWidth="5.5" />
          {/* wheel wells */}
          <path d="M136 379 A64 64 0 0 1 264 379 Z" fill="#0a0d14" />
          <path d="M480 379 A64 64 0 0 1 608 379 Z" fill="#0a0d14" />
          <path d="M134 379 A66 66 0 0 1 266 379" fill="none" stroke={lt(body, 0.35)} strokeWidth="5" opacity="0.85" />
          <path d="M478 379 A66 66 0 0 1 610 379" fill="none" stroke={lt(body, 0.35)} strokeWidth="5" opacity="0.85" />
          {/* front grille + headlights */}
          <path fill="#14161c" d="M640 300 C656 304 666 316 668 332 L636 334 C634 320 635 309 640 300 Z" />
          {[308, 316, 324].map((y) => (
            <path key={y} d={`M638 ${y} L666 ${y + 3}`} stroke="url(#chrome-grad)" strokeWidth="3.4" />
          ))}
          <g>
            <ellipse cx="652" cy="292" rx="17" ry="12.5" fill="#fff3cf" stroke="#c9973a" strokeWidth="3" transform="rotate(16 652 292)" />
            <ellipse cx="652" cy="292" rx="10" ry="7" fill="#ffe9a8" transform="rotate(16 652 292)" />
            <circle cx="648" cy="288" r="3.4" fill="#ffffff" />
            <ellipse cx="626" cy="288" rx="11" ry="9" fill="#fff3cf" stroke="#c9973a" strokeWidth="2.6" transform="rotate(12 626 288)" />
            <circle cx="623" cy="285" r="2.4" fill="#ffffff" />
          </g>
          {revving && (
            <g>
              <path fill="#ffe9a8" opacity="0.3" d="M666 282 L720 262 L720 330 L666 304 Z" />
              <circle cx="652" cy="292" r="24" fill="#ffe9a8" opacity="0.35" />
            </g>
          )}
          {/* taillight bar */}
          <rect x="64" y="306" width="20" height="15" rx="6" fill="#e0452a" stroke="#8e2318" strokeWidth="2.2" />
          <rect x="67" y="309" width="14" height="4" rx="2" fill="#ffb3a0" />
          {revving && <ellipse cx="66" cy="313" rx="18" ry="13" fill="#e0452a" opacity="0.3" />}
          {/* chrome bumpers */}
          <path fill="url(#chrome-grad)" stroke="#6e7c8f" strokeWidth="1.6" d="M52 358 C52 348 62 343 74 343 L102 343 L102 367 L68 367 C58 367 52 365 52 358 Z" />
          <path fill="url(#chrome-grad)" stroke="#6e7c8f" strokeWidth="1.6" d="M624 343 L662 343 C674 343 681 350 680 359 C679 367 672 371 660 371 L624 371 Z" />
          <rect x="58" y="349" width="38" height="4" rx="2" fill="#ffffff" opacity="0.8" />
          <rect x="630" y="349" width="42" height="4" rx="2" fill="#ffffff" opacity="0.8" />
          {carVariant === 'classic' && (
            <g>
              <rect x="140" y="288" width="460" height="8" rx="4" fill="url(#chrome-grad)" opacity="0.92" />
              <path fill={body} stroke={dk(body, 0.35)} strokeWidth="2" d="M80 300 C70 280 76 262 96 254 L118 264 C103 273 96 286 97 302 Z" />
              <path fill="#ffffff" opacity="0.4" d="M88 272 C94 262 104 258 112 261 C102 264 94 268 88 272 Z" />
              <circle cx="330" cy="322" r="13" fill="url(#chrome-grad)" stroke="#6e7c8f" strokeWidth="2" />
              <path fill="#855a17" d="M322 314h4.6l2.8 8.6 2.8-8.6h4.6l-5.2 14h-4.4Z" />
            </g>
          )}
          {carVariant === 'gt' && (
            <g>
              <circle cx="416" cy="320" r="20" fill="#0a1830" stroke="#ecd39c" strokeWidth="3.5" />
              <circle cx="416" cy="320" r="20" fill="none" stroke="#ffffff" strokeWidth="1.4" opacity="0.5" />
              <path fill="#ecd39c" d="M405 308h6.4l3.9 12.6 3.9-12.6h6.4l-7.4 19.6h-6Z" />
            </g>
          )}
          {/* engine upgrades */}
          {engineVariant === 'scoop' && (
            <g>
              <path fill="#14161c" stroke="#333945" strokeWidth="2" d="M486 252 L508 218 L586 228 L598 260 C560 250 520 248 486 252 Z" />
              <path fill="#2c3038" d="M508 218 L586 228 L591 242 L513 233 Z" />
              <rect x="516" y="222" width="64" height="8" rx="4" fill="#05070c" transform="rotate(7 548 226)" />
              {[0, 1, 2].map((i) => (
                <rect key={i} x={524 + i * 18} y="223" width="4" height="8" fill="#4a5468" transform={`rotate(7 ${526 + i * 18} 227)`} />
              ))}
              <path fill="#ffffff" opacity="0.3" d="M500 248 L516 224 L526 226 L512 250 Z" />
            </g>
          )}
          {engineVariant === 'blower' && (
            <g>
              <rect x="512" y="252" width="44" height="16" rx="4" fill="#5c6879" />
              <rect x="500" y="210" width="68" height="44" rx="9" fill="url(#chrome-grad)" stroke="#6e7c8f" strokeWidth="2" />
              {[520, 534, 548].map((x) => (
                <rect key={x} x={x} y="214" width="6" height="36" rx="3" fill="#93a3b8" opacity="0.75" />
              ))}
              <rect x="500" y="210" width="68" height="12" rx="6" fill="#ffffff" opacity="0.75" />
              {[514, 534, 554].map((x) => (
                <g key={x}>
                  <circle cx={x} cy="200" r="13.5" fill="#8fa1b5" stroke="#e8edf4" strokeWidth="3.5" />
                  <circle cx={x} cy="200" r="7" fill="#3d465e" />
                  <circle cx={x - 4} cy="195" r="2.6" fill="#ffffff" opacity="0.85" />
                </g>
              ))}
              <path d="M568 232 C586 240 596 252 600 266" fill="none" stroke="#14161c" strokeWidth="7" strokeLinecap="round" />
              <circle cx="502" cy="244" r="9" fill="#2c3038" stroke="#93a3b8" strokeWidth="2.5" />
            </g>
          )}
          {engineVariant === 'pipes' && (
            <g>
              <path d="M168 390 L540 390" stroke="#6e7c8f" strokeWidth="14" strokeLinecap="round" />
              <path d="M168 390 L540 390" stroke="url(#chrome-grad)" strokeWidth="11" strokeLinecap="round" />
              <path d="M174 386 L534 386" stroke="#ffffff" strokeWidth="3.6" strokeLinecap="round" opacity="0.9" />
              {[240, 340, 440].map((x) => (
                <rect key={x} x={x} y="381" width="10" height="18" rx="3.5" fill="#5c6879" />
              ))}
              <path d="M540 390 C560 390 572 384 580 374" fill="none" stroke="url(#chrome-grad)" strokeWidth="10" strokeLinecap="round" />
            </g>
          )}
          {/* exhaust + flames */}
          <rect x="58" y="380" width="30" height="13" rx="6" fill="url(#chrome-grad)" stroke="#6e7c8f" strokeWidth="1.6" />
          <ellipse cx="60" cy="386.5" rx="4.5" ry="5" fill="#14161c" />
          {revving && engineVariant === 'flames' && (
            <g>
              <g className="animate-flame">
                <path fill="url(#flame-grad)" d="M60 386 C20 370 -22 372 -58 386 C-22 401 20 403 60 386 Z" />
                <path fill="#f5a623" opacity="0.85" d="M60 386 C30 376 -2 377 -28 386 C-2 396 30 397 60 386 Z" />
                <path fill="#fff7cf" d="M60 386 C40 380 16 380 0 386 C16 392 40 392 60 386 Z" />
              </g>
              {[0, 1, 2, 3].map((i) => (
                <circle key={i} className="animate-ember" style={{ animationDelay: `${i * 0.22}s` }} cx={34 - i * 8} cy={378 + (i % 2) * 14} r={3.4 - i * 0.5} fill="#f5a623" />
              ))}
            </g>
          )}
          <Wheel cx={200} cy={379} variant={wheels?.variant ?? 'chrome'} p={wheels?.primary ?? '#d7dde6'} s={wheels?.secondary ?? '#8fa1b5'} revving={revving} />
          <Wheel cx={544} cy={379} variant={wheels?.variant ?? 'chrome'} p={wheels?.primary ?? '#d7dde6'} s={wheels?.secondary ?? '#8fa1b5'} revving={revving} />
        </g>
      </svg>
    </div>
  );
}
