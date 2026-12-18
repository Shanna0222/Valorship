/* ---------------------------------------------------------------------------
   Reward Garage redesign — SAMPLE showroom scene (approval preview).
   One polished muscle car in a modern garage: polished concrete with a
   soft reflection, display platform, tool cabinets, customization station,
   ceiling light cones. Layered inline SVG, no images, no flashing effects.
   Motion is gentle (slow idle sheen / drifting dust motes) and fully off
   when `motion` is false (Calm & Clear / reduced motion / pause button).
--------------------------------------------------------------------------- */

export interface GarageConfig {
  paint: string;        // main body color
  paint2: string;       // secondary / fade color
  wheels: string;       // chrome | gold | spokes | slicks | neon | steel
  stripes: string;      // none | dual | single | side
  stripeColor: string;
  decal: string;        // none | star | number | flames | checker
  spoiler: string;      // none | lip | wing | tall
  headlights: string;   // classic | led | halo
  lightColor: string;
  engine: string;       // none | scoop | blower | pipes | flames
  background: string;   // valor | showroom | sunset | night
  decor: string;        // sign | tools | posters | trophies
  effect: string;       // none | underglow | sparkles | notes
  effectColor: string;
}

export const DEFAULT_GARAGE: GarageConfig = {
  paint: '#183154', paint2: '#2c4f8f', wheels: 'chrome', stripes: 'dual',
  stripeColor: '#d3a13d', decal: 'star', spoiler: 'lip', headlights: 'led',
  lightColor: '#bfefff', engine: 'scoop', background: 'valor', decor: 'sign',
  effect: 'underglow', effectColor: '#27c4e8',
};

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
const dk = (h: string, p = 0.28) => shade(h, -p);
const lt = (h: string, p = 0.32) => shade(h, p);

/* ---------------- wheel ---------------- */
function Wheel({ cx, cy, kind }: { cx: number; cy: number; kind: string }) {
  const R = kind === 'slicks' ? 66 : 60;
  const rim = kind === 'slicks' ? 34 : 36;
  const rimColor = kind === 'gold' || kind === 'spokes' ? '#d3a13d'
    : kind === 'neon' ? '#27c4e8' : kind === 'steel' ? '#3a4150' : '#d7dde6';
  return (
    <g>
      <circle cx={cx} cy={cy} r={R + 4} fill="#07090e" />
      <circle cx={cx} cy={cy} r={R} fill="url(#gs-tire)" />
      {Array.from({ length: 30 }, (_, i) => {
        const a = (i / 30) * Math.PI * 2;
        return <line key={i}
          x1={cx + Math.cos(a) * (R - 2)} y1={cy + Math.sin(a) * (R - 2)}
          x2={cx + Math.cos(a + 0.08) * (R - 10)} y2={cy + Math.sin(a + 0.08) * (R - 10)}
          stroke="#39424f" strokeWidth="3.6" strokeLinecap="round" opacity="0.8" />;
      })}
      <circle cx={cx} cy={cy} r={R - 13} fill="none" stroke="#232a35" strokeWidth="3" />
      {kind === 'slicks' && (<>
        <circle cx={cx} cy={cy} r={R - 8} fill="none" stroke="#f2f5fb" strokeWidth="2.4" strokeDasharray="12 9" opacity="0.9" />
        <text x={cx} y={cy - R + 19} textAnchor="middle" fontSize="11" fontWeight="800" letterSpacing="3" fill="#f2f5fb" fontFamily="Arial, sans-serif">VALOR</text>
        <text x={cx} y={cy + R - 11} textAnchor="middle" fontSize="11" fontWeight="800" letterSpacing="3" fill="#f2f5fb" fontFamily="Arial, sans-serif">RACING</text>
      </>)}
      {/* brake disc + caliper */}
      <circle cx={cx} cy={cy} r={rim - 2} fill="#a7b4c4" />
      <circle cx={cx} cy={cy} r={rim - 2} fill="none" stroke="#75859a" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={cx + Math.cos(a) * (rim - 11)} cy={cy + Math.sin(a) * (rim - 11)} r="2.2" fill="#5c6879" />;
      })}
      <rect x={cx + rim - 16} y={cy - 14} width="12" height="28" rx="4" fill="#c0392b"
        transform={`rotate(18 ${cx + rim - 10} ${cy})`} />
      {/* rim face */}
      {kind === 'spokes' ? (
        <g stroke={rimColor} strokeWidth="2.6">
          {Array.from({ length: 28 }, (_, i) => {
            const a = (i / 28) * Math.PI * 2;
            return <line key={i} x1={cx + Math.cos(a) * 8} y1={cy + Math.sin(a) * 8}
              x2={cx + Math.cos(a + 0.3) * (rim - 2)} y2={cy + Math.sin(a + 0.3) * (rim - 2)} />;
          })}
        </g>
      ) : kind === 'steel' ? (
        <g>
          <circle cx={cx} cy={cy} r={rim} fill="#2e3542" stroke="#171c25" strokeWidth="2" />
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <circle key={a} cx={cx + (rim - 13) * Math.cos((a * Math.PI) / 180)}
              cy={cy + (rim - 13) * Math.sin((a * Math.PI) / 180)} r="7.5" fill="#141922" />
          ))}
        </g>
      ) : (
        [0, 72, 144, 216, 288].map((a) => (
          <g key={a} transform={`rotate(${a} ${cx} ${cy})`}>
            <path fill={rimColor} stroke={dk(rimColor, 0.35)} strokeWidth="1.4"
              d={`M${cx - 7.5} ${cy - 4} L${cx - 5} ${cy - rim + 3} Q${cx} ${cy - rim - 1} ${cx + 5} ${cy - rim + 3} L${cx + 7.5} ${cy - 4} Z`} />
            <path fill="#ffffff" opacity="0.5"
              d={`M${cx - 4} ${cy - 8} L${cx - 2.6} ${cy - rim + 7} L${cx + 0.8} ${cy - rim + 7} L${cx - 0.8} ${cy - 8} Z`} />
          </g>
        ))
      )}
      <circle cx={cx} cy={cy} r="12.5" fill={rimColor} stroke={dk(rimColor, 0.4)} strokeWidth="2" />
      {[0, 72, 144, 216, 288].map((a) => (
        <circle key={a} cx={cx + 7.5 * Math.cos((a * Math.PI) / 180)}
          cy={cy + 7.5 * Math.sin((a * Math.PI) / 180)} r="2" fill={dk(rimColor, 0.45)} />
      ))}
      <circle cx={cx} cy={cy} r="4.2" fill="#14171e" />
      <circle cx={cx} cy={cy} r={rim + 1.5} fill="none"
        stroke={kind === 'neon' ? '#27c4e8' : lt(rimColor, 0.25)}
        strokeWidth={kind === 'neon' ? 5 : 3} opacity="0.95" />
      {kind === 'neon' && <circle cx={cx} cy={cy} r={rim + 9} fill="none" stroke="#27c4e8" strokeWidth="10" opacity="0.22" />}
      <path d={`M${cx - R + 9} ${cy - R * 0.55} a${R} ${R} 0 0 1 ${R * 0.9} ${-R * 0.62}`}
        fill="none" stroke="#55637a" strokeWidth="5" strokeLinecap="round" opacity="0.65" />
    </g>
  );
}

/* ---------------- the car ---------------- */
const BODY = 'M88,392 C84,352 108,332 172,320 L298,302 C338,252 398,218 500,214 C602,212 662,246 712,292 L846,308 C906,316 936,340 933,378 C931,406 910,419 874,421 L814,423 A74,74 0 0 0 666,423 L334,423 A74,74 0 0 0 186,423 L128,421 C104,419 90,410 88,392 Z';

function Car({ cfg, motion }: { cfg: GarageConfig; motion: boolean }) {
  const p = cfg.paint, p2 = cfg.paint2;
  return (
    <g>
      {/* ground shadow + underglow */}
      <ellipse cx="512" cy="492" rx="432" ry="26" fill="#000000" opacity="0.42" />
      {cfg.effect === 'underglow' && (
        <ellipse cx="512" cy="486" rx="400" ry="22" fill={cfg.effectColor} opacity="0.30" />
      )}

      {/* exhaust flames / pipes behind body */}
      {cfg.engine === 'flames' && (
        <g className={motion ? 'gs-flame' : undefined}>
          <path d="M92,428 C58,420 34,428 8,442 C38,446 62,448 94,442 Z" fill="#f2764f" opacity="0.9" />
          <path d="M92,432 C68,428 50,432 32,441 C54,444 74,444 94,440 Z" fill="#f5b921" />
          <path d="M92,435 C78,433 66,436 56,441 C70,443 84,442 94,439 Z" fill="#fff3c4" />
        </g>
      )}

      {/* spoiler (behind body) */}
      {cfg.spoiler === 'wing' && (
        <g>
          <path d="M150,322 L138,268 L156,264 L172,316 Z" fill={dk(p, 0.35)} />
          <path d="M64,262 L214,246 L222,264 L76,282 Z" fill={dk(p, 0.18)} stroke={dk(p, 0.45)} strokeWidth="2" />
          <path d="M64,262 L214,246 L216,254 L70,270 Z" fill={lt(p, 0.25)} opacity="0.8" />
        </g>
      )}
      {cfg.spoiler === 'tall' && (
        <g>
          <path d="M168,320 L150,232 L170,228 L192,312 Z" fill="#1c2230" />
          <path d="M52,224 L238,202 L248,224 L66,248 Z" fill="#232b3d" stroke="#0e1320" strokeWidth="2" />
          <path d="M52,224 L238,202 L241,211 L60,233 Z" fill={cfg.stripeColor} opacity="0.9" />
          <path d="M52,224 L66,248 L48,250 L40,228 Z" fill="#161c29" />
        </g>
      )}

      {/* body */}
      <path d={BODY} fill="url(#gs-paint)" stroke={dk(p, 0.5)} strokeWidth="2.5" />
      <clipPath id="gs-body-clip"><path d={BODY} /></clipPath>
      <g clipPath="url(#gs-body-clip)">
        {/* clearcoat sheen + lower shading */}
        <path d="M60,330 C320,286 700,282 960,330 L960,368 C680,330 320,332 60,372 Z" fill="#ffffff" opacity="0.16" />
        <rect x="60" y="396" width="900" height="40" fill={dk(p, 0.45)} opacity="0.55" />
        <path d="M60,318 C360,272 680,272 960,322 L960,334 C660,292 340,292 60,334 Z" fill="#ffffff" opacity="0.22" />
        {motion && <rect className="gs-sheen" x="-260" y="190" width="150" height="260" fill="#ffffff" opacity="0.10" transform="skewX(-18)" />}
        {/* stripes */}
        {cfg.stripes === 'dual' && (<g fill={cfg.stripeColor} opacity="0.95">
          <path d="M120,330 L330,300 C380,238 440,216 505,214 L512,214 C450,222 398,252 360,306 L150,340 Z" transform="translate(-26,0)" />
          <path d="M120,330 L330,300 C380,238 440,216 505,214 L512,214 C450,222 398,252 360,306 L150,340 Z" transform="translate(30,0)" />
          <path d="M540,214 C620,220 676,252 716,296 L900,314 L902,332 L730,318 C690,268 624,232 540,226 Z" transform="translate(-26,0)" />
          <path d="M540,214 C620,220 676,252 716,296 L900,314 L902,332 L730,318 C690,268 624,232 540,226 Z" transform="translate(30,0)" />
        </g>)}
        {cfg.stripes === 'single' && (<g fill={cfg.stripeColor} opacity="0.95">
          <path d="M110,336 L340,302 C388,240 446,216 512,214 C600,214 664,248 712,294 L910,314 L912,336 L724,320 C676,266 606,232 512,232 C430,232 378,262 342,314 L120,350 Z" />
        </g>)}
        {cfg.stripes === 'side' && (<g fill={cfg.stripeColor}>
          <path d="M92,382 C340,362 680,362 930,384 L930,398 C680,378 340,378 92,396 Z" opacity="0.95" />
          <path d="M92,368 C340,350 680,350 930,370 L930,376 C680,358 340,358 92,374 Z" opacity="0.55" />
        </g>)}
        {/* decals */}
        {cfg.decal === 'star' && (
          <g transform="translate(520,352)">
            <circle r="34" fill="#f7f9fd" opacity="0.94" />
            <circle r="34" fill="none" stroke={cfg.stripeColor} strokeWidth="3" />
            <path d="M0,-24 L7,-8 L24,-7 L11,4 L15,21 L0,12 L-15,21 L-11,4 L-24,-7 L-7,-8 Z" fill={cfg.stripeColor} />
          </g>
        )}
        {cfg.decal === 'number' && (
          <g transform="translate(520,352)">
            <circle r="36" fill="#10182b" opacity="0.92" />
            <circle r="36" fill="none" stroke="#f7f9fd" strokeWidth="3" />
            <text y="14" textAnchor="middle" fontSize="40" fontWeight="900" fill="#f7f9fd" fontFamily="Arial, sans-serif">7</text>
          </g>
        )}
        {cfg.decal === 'flames' && (
          <g fill="#f2764f" opacity="0.92">
            <path d="M300,420 C340,382 330,360 372,330 C366,362 396,356 404,322 C430,356 470,344 486,310 C500,352 548,352 566,330 C560,374 600,384 612,420 Z" />
            <path d="M340,420 C366,392 362,374 392,352 C392,378 420,372 432,348 C452,376 486,368 500,344 C512,378 546,380 560,420 Z" fill="#f5b921" />
          </g>
        )}
        {cfg.decal === 'checker' && (
          <g opacity="0.9">
            {Array.from({ length: 16 }, (_, i) => (
              <g key={i}>
                <rect x={250 + i * 32} y="398" width="32" height="13" fill={i % 2 ? '#10141d' : '#f7f9fd'} />
                <rect x={250 + i * 32} y="411" width="32" height="13" fill={i % 2 ? '#f7f9fd' : '#10141d'} />
              </g>
            ))}
          </g>
        )}
        {/* door + panel lines */}
        <path d="M398,300 L392,418 M648,300 L656,418" stroke={dk(p, 0.45)} strokeWidth="2.4" fill="none" opacity="0.65" />
        <path d="M398,300 C470,288 580,288 648,300" stroke={dk(p, 0.4)} strokeWidth="2" fill="none" opacity="0.5" />
        {/* side vent + rocker */}
        <path d="M668,352 l44,4 -6,26 -40,-3 Z" fill={dk(p, 0.5)} opacity="0.85" />
        {[0, 1, 2].map((i) => <line key={i} x1={674} y1={359 + i * 7} x2={706} y2={362 + i * 7} stroke={lt(p, 0.35)} strokeWidth="2.4" opacity="0.7" />)}
        <rect x="330" y="414" width="340" height="10" fill="#141922" opacity="0.85" />
      </g>

      {/* wheel arches */}
      <path d="M186,423 A74,74 0 0 1 334,423" fill="none" stroke={dk(p, 0.5)} strokeWidth="7" />
      <path d="M666,423 A74,74 0 0 1 814,423" fill="none" stroke={dk(p, 0.5)} strokeWidth="7" />
      <path d="M192,423 A68,68 0 0 1 328,423 L328,430 L192,430 Z" fill="#0a0d13" />
      <path d="M672,423 A68,68 0 0 1 808,423 L808,430 L672,430 Z" fill="#0a0d13" />

      {/* glasshouse */}
      <path d="M352,296 C388,250 436,230 502,229 C568,230 618,253 658,296 Z" fill="url(#gs-glass)" stroke={dk(p, 0.55)} strokeWidth="3" />
      <path d="M505,230 L505,296" stroke={dk(p, 0.55)} strokeWidth="9" />
      <path d="M382,282 C408,252 442,240 478,238 L452,282 Z" fill="#ffffff" opacity="0.28" />
      <path d="M540,240 C580,246 612,264 634,288 L596,288 C580,266 562,250 540,240 Z" fill="#ffffff" opacity="0.16" />
      {/* chrome window trim */}
      <path d="M348,298 C386,248 436,226 502,225 C570,226 622,251 662,298" fill="none" stroke="#cfd9e6" strokeWidth="3" opacity="0.85" />

      {/* mirror, handle, badge */}
      <path d="M664,288 l34,-8 4,16 -32,10 Z" fill={dk(p, 0.2)} stroke={dk(p, 0.5)} strokeWidth="2" />
      <rect x="596" y="316" width="42" height="9" rx="4.5" fill="#cfd9e6" stroke={dk(p, 0.45)} strokeWidth="1.4" />
      <path d="M742,330 l26,3 -3,14 -24,-2 Z" fill={cfg.stripeColor} opacity="0.95" />

      {/* front grille + bumper + headlights (car faces right) */}
      <path d="M876,344 L928,356 L926,392 L880,398 C868,380 868,360 876,344 Z" fill="#141a26" />
      {[0, 1, 2].map((i) => <line key={i} x1={884} y1={358 + i * 11} x2={922} y2={364 + i * 10} stroke="#3d4a61" strokeWidth="3.4" />)}
      <path d="M862,404 L932,398 L930,420 L866,424 Z" fill="url(#gs-chrome)" stroke="#7d8ca3" strokeWidth="1.6" />
      {cfg.headlights === 'classic' && (<g>
        <circle cx="884" cy="340" r="17" fill="#20293a" stroke="#cfd9e6" strokeWidth="3.4" />
        <circle cx="884" cy="340" r="11" fill={cfg.lightColor} />
        <circle cx="880" cy="336" r="4" fill="#ffffff" />
      </g>)}
      {cfg.headlights === 'led' && (<g>
        <path d="M852,330 L922,342 L920,358 L856,350 Z" fill="#141c2c" stroke="#39465e" strokeWidth="2" />
        <path d="M858,338 L916,348" stroke={cfg.lightColor} strokeWidth="6" strokeLinecap="round" />
        <path d="M858,338 L916,348" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
      </g>)}
      {cfg.headlights === 'halo' && (<g>
        <circle cx="884" cy="342" r="19" fill="#141c2c" stroke="#39465e" strokeWidth="2.4" />
        <circle cx="884" cy="342" r="13.5" fill="none" stroke={cfg.lightColor} strokeWidth="4.6" />
        <circle cx="884" cy="342" r="5.5" fill="#ffffff" />
      </g>)}
      {/* taillight + rear bumper + exhaust */}
      <path d="M92,344 L128,338 L130,360 L94,364 Z" fill="#8f1d22" />
      <path d="M96,349 L126,344" stroke="#ff6b5e" strokeWidth="5" strokeLinecap="round" />
      <path d="M88,400 L150,404 L148,424 L92,422 Z" fill="url(#gs-chrome)" stroke="#7d8ca3" strokeWidth="1.6" />
      <rect x="70" y="428" width="34" height="11" rx="5" fill="url(#gs-chrome)" stroke="#7d8ca3" strokeWidth="1.4" />
      <ellipse cx="72" cy="433.5" rx="4" ry="5" fill="#141922" />

      {/* spoiler lip */}
      {cfg.spoiler === 'lip' && (
        <path d="M96,330 C140,318 196,310 252,306 L254,320 C198,326 146,334 104,344 Z" fill={dk(p, 0.3)} stroke={dk(p, 0.5)} strokeWidth="1.6" />
      )}

      {/* engine extras */}
      {cfg.engine === 'scoop' && (<g>
        <path d="M726,302 L736,272 L806,278 L818,306 Z" fill={dk(p, 0.22)} stroke={dk(p, 0.5)} strokeWidth="2" />
        <path d="M740,278 L800,282 L804,294 L744,292 Z" fill="#10151f" />
        {[0, 1, 2].map((i) => <line key={i} x1={748 + i * 18} y1={280} x2={750 + i * 18} y2={292} stroke="#39465e" strokeWidth="3" />)}
      </g>)}
      {cfg.engine === 'blower' && (<g>
        <rect x="748" y="282" width="52" height="26" rx="5" fill="url(#gs-chrome)" stroke="#7d8ca3" strokeWidth="1.8" />
        <path d="M738,282 L744,252 L806,252 L812,282 Z" fill="url(#gs-chrome)" stroke="#7d8ca3" strokeWidth="1.8" />
        <ellipse cx="758" cy="256" rx="10" ry="5" fill="#141922" />
        <ellipse cx="776" cy="256" rx="10" ry="5" fill="#141922" />
        <ellipse cx="794" cy="256" rx="10" ry="5" fill="#141922" />
        <path d="M748,292 h52" stroke="#8fa1b5" strokeWidth="3" />
      </g>)}
      {cfg.engine === 'pipes' && (<g stroke="url(#gs-chrome)" strokeWidth="9" fill="none" strokeLinecap="round">
        <path d="M700,398 C620,428 460,434 340,430" />
        <path d="M700,414 C620,440 470,446 356,442" opacity="0.85" />
      </g>)}

      <Wheel cx={260} cy={430} kind={cfg.wheels} />
      <Wheel cx={740} cy={430} kind={cfg.wheels} />

      {/* gentle effects */}
      {cfg.effect === 'sparkles' && (
        <g fill="#f6d98a" className={motion ? 'gs-sparkle' : undefined}>
          {[[300, 250], [520, 196], [720, 262], [430, 300], [840, 320]].map(([x, y], i) => (
            <path key={i} transform={`translate(${x},${y}) scale(${i % 2 ? 0.8 : 1.1})`}
              d="M0,-13 L3,-3 L13,0 L3,3 L0,13 L-3,3 L-13,0 L-3,-3 Z" opacity="0.9" />
          ))}
        </g>
      )}
      {cfg.effect === 'notes' && (
        <g fill={cfg.stripeColor} fontFamily="Arial, sans-serif" fontWeight="800"
          className={motion ? 'gs-notes' : undefined}>
          <text x="300" y="238" fontSize="34">♪</text>
          <text x="560" y="196" fontSize="26">♫</text>
          <text x="770" y="240" fontSize="30">♪</text>
        </g>
      )}
      {/* headlight beam, soft and steady (never flashing) */}
      <path d="M918,340 L1000,322 L1000,392 L922,366 Z" fill={cfg.lightColor} opacity="0.10" />
      <defs>
        <linearGradient id="gs-paint" x1="0" y1="0" x2="0.65" y2="1">
          <stop offset="0%" stopColor={lt(p, 0.38)} />
          <stop offset="38%" stopColor={p} />
          <stop offset="72%" stopColor={p2} />
          <stop offset="100%" stopColor={dk(p, 0.42)} />
        </linearGradient>
      </defs>
    </g>
  );
}

/* ---------------- garage environment ---------------- */
const BG: Record<string, { wall: string; wall2: string; floor: string; floor2: string; glow: string }> = {
  valor: { wall: '#1b2a4a', wall2: '#101a30', floor: '#3a4356', floor2: '#232b3d', glow: '#d3a13d' },
  showroom: { wall: '#e8ecf3', wall2: '#c9d2e0', floor: '#aeb9ca', floor2: '#8795ab', glow: '#26337f' },
  sunset: { wall: '#4a2c50', wall2: '#2c1c38', floor: '#4c3a52', floor2: '#2e2338', glow: '#f2764f' },
  night: { wall: '#0d1526', wall2: '#070d1a', floor: '#26304a', floor2: '#141c30', glow: '#27c4e8' },
};

function Cabinet({ x, flip }: { x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x},0) ${flip ? 'scale(-1,1) translate(-118,0)' : ''}`}>
      <rect x="0" y="252" width="118" height="196" rx="8" fill="#8f1d22" />
      <rect x="0" y="252" width="118" height="196" rx="8" fill="url(#gs-cabinet)" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x="10" y={266 + i * 36} width="98" height="28" rx="4" fill="#a8262e" stroke="#6d141b" strokeWidth="1.6" />
          <rect x="38" y={276 + i * 36} width="42" height="7" rx="3.5" fill="#d7dde6" />
        </g>
      ))}
      <rect x="-4" y="244" width="126" height="12" rx="4" fill="#2b3242" />
      {/* tools on top */}
      <rect x="14" y="224" width="10" height="22" rx="3" fill="#f5b921" />
      <rect x="34" y="216" width="12" height="30" rx="3" fill="#2ea6a0" />
      <circle cx="82" cy="232" r="13" fill="none" stroke="#39465e" strokeWidth="7" />
    </g>
  );
}

export default function GarageShowroom({ cfg, motion, view, zoom, studentName }: {
  cfg: GarageConfig; motion: boolean; view: number; zoom: number; studentName: string;
}) {
  const bg = BG[cfg.background] ?? BG.valor;
  const dark = cfg.background !== 'showroom';
  // view: -1 rear three-quarter, 0 side, 1 other side (mirrored)
  const carTransform = `translate(500,470) scale(${zoom * (view === 1 ? -1 : 1)},${zoom}) translate(-500,-470)`;
  return (
    <svg viewBox="0 0 1000 560" className="h-full w-full" role="img"
      aria-label={`${studentName}'s customized muscle car in the Valorship Reward Garage`}>
      <defs>
        <linearGradient id="gs-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bg.wall} /><stop offset="100%" stopColor={bg.wall2} />
        </linearGradient>
        <linearGradient id="gs-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bg.floor} /><stop offset="100%" stopColor={bg.floor2} />
        </linearGradient>
        <linearGradient id="gs-glass" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#bfe0f2" /><stop offset="55%" stopColor="#4d7396" /><stop offset="100%" stopColor="#22364e" />
        </linearGradient>
        <linearGradient id="gs-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f4f7fb" /><stop offset="45%" stopColor="#b9c6d6" />
          <stop offset="55%" stopColor="#7d8ca3" /><stop offset="100%" stopColor="#d7dde6" />
        </linearGradient>
        <radialGradient id="gs-tire" cx="0.42" cy="0.38" r="0.85">
          <stop offset="62%" stopColor="#1a1f28" /><stop offset="88%" stopColor="#262d39" /><stop offset="100%" stopColor="#11151d" />
        </radialGradient>
        <linearGradient id="gs-cabinet" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.20" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id="gs-cone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff6d8" stopOpacity="0.30" />
          <stop offset="100%" stopColor="#fff6d8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="gs-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <mask id="gs-reflect-mask"><rect x="0" y="488" width="1000" height="72" fill="url(#gs-fade)" /></mask>
      </defs>

      {/* wall + panels + windows */}
      <rect width="1000" height="452" fill="url(#gs-wall)" />
      {[200, 400, 600, 800].map((x) => (
        <line key={x} x1={x} y1="0" x2={x} y2="452" stroke={dark ? '#ffffff' : '#26337f'} strokeWidth="2" opacity="0.07" />
      ))}
      <rect x="0" y="150" width="1000" height="4" fill={bg.glow} opacity="0.55" />
      {[70, 830].map((x) => (
        <g key={x}>
          <rect x={x} y="36" width="100" height="86" rx="8" fill={cfg.background === 'sunset' ? '#f6a55c' : cfg.background === 'night' ? '#16263f' : '#a9cbe4'} opacity="0.9" />
          <line x1={x + 50} y1="36" x2={x + 50} y2="122" stroke={bg.wall2} strokeWidth="5" />
          <line x1={x} y1="79" x2={x + 100} y2="79" stroke={bg.wall2} strokeWidth="5" />
          {cfg.background === 'night' && <circle cx={x + 72} cy="58" r="9" fill="#f6ead0" />}
          {cfg.background === 'sunset' && <circle cx={x + 50} cy="96" r="16" fill="#f2764f" />}
        </g>
      ))}

      {/* decor */}
      {cfg.decor === 'sign' && (
        <g>
          <rect x="368" y="34" width="264" height="72" rx="14" fill="#0d1526" opacity="0.82" />
          <rect x="368" y="34" width="264" height="72" rx="14" fill="none" stroke={bg.glow} strokeWidth="2.6" opacity="0.85" />
          <text x="500" y="84" textAnchor="middle" fontSize="44" fontWeight="900" letterSpacing="7"
            fill={bg.glow} fontFamily="Arial, sans-serif">VALOR</text>
          <text x="500" y="128" textAnchor="middle" fontSize="15" fontWeight="700" letterSpacing="4"
            fill={dark ? '#c9d4ea' : '#26337f'} fontFamily="Arial, sans-serif">REWARD GARAGE</text>
        </g>
      )}
      {cfg.decor === 'posters' && (
        <g>
          {[[330, '#c0392b', 'RACE'], [452, '#26337f', 'VALOR'], [574, '#12707e', 'GT']].map(([x, c, t]) => (
            <g key={t as string}>
              <rect x={x as number} y="30" width="96" height="124" rx="6" fill="#f7f9fd" />
              <rect x={(x as number) + 8} y="38" width="80" height="84" rx="4" fill={c as string} />
              <path d={`M${(x as number) + 16},104 C${(x as number) + 34},84 ${(x as number) + 62},84 ${(x as number) + 82},104 L${(x as number) + 82},112 L${(x as number) + 16},112 Z`} fill="#10182b" opacity="0.85" />
              <text x={(x as number) + 48} y="142" textAnchor="middle" fontSize="17" fontWeight="900" fill="#26337f" fontFamily="Arial, sans-serif">{t as string}</text>
            </g>
          ))}
        </g>
      )}
      {cfg.decor === 'trophies' && (
        <g>
          <rect x="336" y="118" width="328" height="12" rx="4" fill="#5b3a24" />
          {[380, 470, 560].map((x, i) => (
            <g key={x} transform={`translate(${x},${i === 1 ? 34 : 52}) scale(${i === 1 ? 1.25 : 1})`}>
              <path d="M-22,0 h44 c0,26 -10,40 -22,40 c-12,0 -22,-14 -22,-40 Z" fill="#e0b968" stroke="#b98a2e" strokeWidth="2" />
              <path d="M-22,6 C-38,4 -38,26 -18,30 M22,6 C38,4 38,26 18,30" fill="none" stroke="#d3a13d" strokeWidth="5" />
              <rect x="-5" y="40" width="10" height="14" fill="#b98a2e" />
              <rect x="-18" y="54" width="36" height="9" rx="2" fill="#5b3a24" />
              <path d="M0,8 l4,9 10,1 -7,7 2,10 -9,-5 -9,5 2,-10 -7,-7 10,-1 Z" fill="#fff3c4" />
            </g>
          ))}
        </g>
      )}
      {cfg.decor === 'tools' && (
        <g>
          <rect x="372" y="28" width="256" height="118" rx="9" fill="#5b3a24" />
          <rect x="382" y="38" width="236" height="98" rx="6" fill="#8a5a36" />
          {[420, 472, 524, 576].map((x) => (
            <g key={x}>
              <rect x={x} y="66" width="9" height="52" rx="4" fill="url(#gs-chrome)" />
              <circle cx={x + 4.5} cy="60" r="9" fill="none" stroke="#c8d2de" strokeWidth="5.5" />
            </g>
          ))}
          {[404, 452, 500, 548, 596].map((x, i) => (
            <g key={x}>
              <rect x={x} y="104" width="9" height="28" rx="4" fill={['#e05a4f', '#2ea6a0', '#f5b921', '#7b5ea7', '#27c4e8'][i]} />
              <rect x={x + 2.5} y="94" width="4" height="12" fill="#c8d2de" />
            </g>
          ))}
        </g>
      )}

      {/* ceiling lights + cones */}
      {[250, 500, 750].map((x) => (
        <g key={x}>
          <line x1={x} y1="0" x2={x} y2="22" stroke={dark ? '#8fa1b5' : '#5c6879'} strokeWidth="4" />
          <path d={`M${x - 30},44 L${x + 30},44 L${x + 18},22 L${x - 18},22 Z`} fill="#232b3d" />
          <ellipse cx={x} cy="45" rx="27" ry="6" fill="#fff3c4" />
          <path d={`M${x - 26},48 L${x + 26},48 L${x + 150},452 L${x - 150},452 Z`} fill="url(#gs-cone)" />
        </g>
      ))}

      {/* cabinets + customization station */}
      <Cabinet x={18} />
      <Cabinet x={864} flip />
      <g opacity="0.95">
        <rect x="838" y="170" width="128" height="66" rx="8" fill="#141c2c" stroke={bg.glow} strokeWidth="2" />
        <rect x="848" y="180" width="108" height="34" rx="4" fill="#1d3a52" />
        <path d="M856,206 C880,190 916,190 942,206" fill="none" stroke="#27c4e8" strokeWidth="3" />
        <circle cx="868" cy="224" r="5" fill="#e05a4f" /><circle cx="890" cy="224" r="5" fill="#f5b921" />
        <circle cx="912" cy="224" r="5" fill="#2ea6a0" />
      </g>

      {/* polished concrete floor */}
      <rect y="452" width="1000" height="108" fill="url(#gs-floor)" />
      {[470, 492, 518, 548].map((y) => (
        <line key={y} x1="0" y1={y} x2="1000" y2={y} stroke="#ffffff" strokeWidth="1.6" opacity="0.10" />
      ))}
      {[-300, 0, 300, 600, 900, 1200].map((x) => (
        <line key={x} x1={500 + (x - 500) * 0.55} y1="452" x2={x} y2="560" stroke="#ffffff" strokeWidth="1.6" opacity="0.08" />
      ))}
      {/* display platform */}
      <ellipse cx="500" cy="494" rx="452" ry="34" fill="#141c2c" opacity="0.55" />
      <ellipse cx="500" cy="488" rx="452" ry="34" fill={dark ? '#2c3852' : '#dfe6f1'} />
      <ellipse cx="500" cy="488" rx="452" ry="34" fill="none" stroke={bg.glow} strokeWidth="3.4" opacity="0.9" />
      <ellipse cx="500" cy="488" rx="408" ry="27" fill="none" stroke={bg.glow} strokeWidth="1.6" opacity="0.45" />

      {/* reflection (soft, masked) */}
      <g mask="url(#gs-reflect-mask)" opacity="0.16" transform={`translate(0,976) scale(1,-1)`}>
        <g transform={carTransform}><Car cfg={{ ...cfg, effect: 'none' }} motion={false} /></g>
      </g>

      {/* the car */}
      <g style={{ transition: motion ? 'transform 650ms cubic-bezier(0.22,1,0.36,1)' : 'none' }} transform={carTransform}>
        <Car cfg={cfg} motion={motion} />
      </g>

      {/* drifting dust motes in the light (gentle, motion-gated) */}
      {motion && (
        <g fill="#fff6d8" className="gs-motes">
          {[[300, 180], [470, 130], [640, 200], [760, 150], [390, 260]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={2.4 - (i % 3) * 0.5} opacity="0.5" />
          ))}
        </g>
      )}
      <style>{`
        .gs-sheen { animation: gs-sheen-move 7s ease-in-out infinite; }
        @keyframes gs-sheen-move { 0%,55% { transform: translateX(0) skewX(-18deg); } 85%,100% { transform: translateX(1500px) skewX(-18deg); } }
        .gs-flame { transform-box: fill-box; transform-origin: right center; animation: gs-flame-sway 0.9s ease-in-out infinite alternate; }
        @keyframes gs-flame-sway { from { transform: scaleX(0.92); } to { transform: scaleX(1.06); } }
        .gs-sparkle { animation: gs-sparkle-fade 2.6s ease-in-out infinite alternate; }
        @keyframes gs-sparkle-fade { from { opacity: 0.45; } to { opacity: 1; } }
        .gs-notes { animation: gs-notes-float 3.2s ease-in-out infinite alternate; }
        @keyframes gs-notes-float { from { transform: translateY(0); } to { transform: translateY(-12px); } }
        .gs-motes { animation: gs-motes-drift 9s ease-in-out infinite alternate; }
        @keyframes gs-motes-drift { from { transform: translate(0,0); } to { transform: translate(16px,22px); } }
        @media (prefers-reduced-motion: reduce) {
          .gs-sheen, .gs-flame, .gs-sparkle, .gs-notes, .gs-motes { animation: none !important; }
        }
      `}</style>
    </svg>
  );
}
