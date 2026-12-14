import type { EquippedMap } from './AvatarScene';

/* ---------------------------------------------------------------------------
   Garage scene: a muscle car in its home garage, drawn entirely in inline
   SVG. Car model, paint, wheels, engine upgrades, and decor all follow
   the student's equipped items; Rev makes her shake, spin, and roar.
--------------------------------------------------------------------------- */

function Wheel({ cx, cy, variant, primary, secondary, revving }: {
  cx: number; cy: number; variant: string; primary: string; secondary: string; revving: boolean;
}) {
  const wide = variant === 'slicks' ? 52 : 46;
  return (
    <g>
      <circle cx={cx} cy={cy} r={wide} fill="#17191f" />
      <circle cx={cx} cy={cy} r={wide} fill="none" stroke="#2c3038" strokeWidth="5" />
      {variant === 'slicks' && (
        <circle cx={cx} cy={cy} r={wide - 9} fill="none" stroke={secondary} strokeWidth="3" strokeDasharray="7 6" opacity="0.9" />
      )}
      <g className={revving ? 'animate-wheel-spin' : undefined}>
        <circle cx={cx} cy={cy} r="27" fill={variant === 'neon' ? '#101c26' : '#262a33'} />
        {[0, 72, 144, 216, 288].map((a) => (
          <g key={a} transform={`rotate(${a} ${cx} ${cy})`}>
            {variant === 'spokes' ? (
              <>
                <path stroke={primary} strokeWidth="3" d={`M${cx} ${cy} L${cx - 6} ${cy - 25} M${cx} ${cy} L${cx + 6} ${cy - 25}`} />
              </>
            ) : (
              <rect x={cx - 5.5} y={cy - 26} width="11" height="24" rx="4" fill={primary} />
            )}
          </g>
        ))}
        <circle cx={cx} cy={cy} r="10" fill={primary} stroke={secondary} strokeWidth="2.5" />
        <circle cx={cx} cy={cy} r="3.6" fill="#17191f" />
      </g>
      {variant === 'neon' && (
        <>
          <circle cx={cx} cy={cy} r="30" fill="none" stroke={primary} strokeWidth="4" opacity="0.95" />
          <circle cx={cx} cy={cy} r="34" fill="none" stroke={primary} strokeWidth="7" opacity="0.28" />
        </>
      )}
      {variant === 'chrome' && <circle cx={cx} cy={cy} r="30" fill="none" stroke={secondary} strokeWidth="2.5" opacity="0.8" />}
    </g>
  );
}

function Decor({ variant }: { variant?: string }) {
  if (variant === 'tools') {
    return (
      <g>
        <rect x="36" y="86" width="128" height="104" rx="8" fill="#7a4a28" />
        <rect x="44" y="94" width="112" height="88" rx="5" fill="#96603a" />
        {[58, 82, 106, 130].map((x) => (
          <g key={x}>
            <rect x={x} y="106" width="7" height="40" rx="3" fill="#c8d2de" />
            <circle cx={x + 3.5} cy="104" r="7" fill="none" stroke="#c8d2de" strokeWidth="4.5" />
          </g>
        ))}
        <path d="M54 168 h92" stroke="#5b3a24" strokeWidth="5" strokeLinecap="round" />
        {[64, 92, 120].map((x) => (
          <g key={x}>
            <rect x={x} y="152" width="6" height="24" rx="3" fill="#e05a4f" />
            <rect x={x + 1} y="144" width="4" height="10" fill="#c8d2de" />
          </g>
        ))}
      </g>
    );
  }
  if (variant === 'posters') {
    return (
      <g>
        <g transform="rotate(-3 90 130)">
          <rect x="40" y="82" width="100" height="96" rx="4" fill="#f6ead0" stroke="#a8741a" strokeWidth="3" />
          <rect x="48" y="90" width="84" height="52" fill="#26337f" />
          <path fill="#e05a4f" d="M54 132 L72 116 L104 112 L122 126 L126 134 L56 136 Z" />
          <circle cx="70" cy="136" r="7" fill="#17191f" />
          <circle cx="112" cy="136" r="7" fill="#17191f" />
          <text x="90" y="164" textAnchor="middle" fontSize="13" fontWeight="800" fill="#855a17" fontFamily="Georgia, serif">GRAND PRIX</text>
        </g>
        <g transform="rotate(2.5 520 118)">
          <rect x="472" y="74" width="96" height="88" rx="4" fill="#fdf6e9" stroke="#855a17" strokeWidth="3" />
          <circle cx="520" cy="106" r="21" fill="#d3a13d" />
          <path fill="#855a17" d="M510 96h5l3 9 3-9h5l-5 14h-5Z" transform="translate(-1 0)" />
          <text x="520" y="146" textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#855a17" fontFamily="Georgia, serif">VALOR 500</text>
        </g>
      </g>
    );
  }
  if (variant === 'neon') {
    return (
      <g className="animate-neon">
        <rect x="222" y="52" width="196" height="62" rx="14" fill="#0a1830" opacity="0.88" />
        <rect x="222" y="52" width="196" height="62" rx="14" fill="none" stroke="#f0d79a" strokeWidth="3" opacity="0.9" />
        <text x="320" y="96" textAnchor="middle" fontSize="38" fontWeight="800" letterSpacing="7" fill="#ffe9a8" fontFamily="Georgia, serif" style={{ textShadow: '0 0 12px #d3a13d' }}>
          VALOR
        </text>
      </g>
    );
  }
  if (variant === 'trophies') {
    return (
      <g>
        <rect x="452" y="150" width="152" height="10" rx="4" fill="#7a4a28" />
        {[478, 528, 578].map((x, i) => (
          <g key={x} transform={`translate(${x} ${150 - (i === 1 ? 14 : 0)})`}>
            <path fill="#d3a13d" d="M-16 -44 h32 c0 16 -6 26 -16 26 c-10 0 -16 -10 -16 -26 Z" />
            <path fill="none" stroke="#d3a13d" strokeWidth="4.5" d="M-16 -40 C-28 -40 -28 -24 -14 -22 M16 -40 C28 -40 28 -24 14 -22" />
            <rect x="-4" y="-18" width="8" height="10" fill="#a8741a" />
            <rect x="-13" y="-8" width="26" height="8" rx="2" fill="#855a17" />
            <path fill="#f6ead0" d="M-4 -40 h3.4 l2 6.4 2-6.4 h3.4 l-4 10.6 h-3 Z" transform="translate(-1.5 0)" />
          </g>
        ))}
      </g>
    );
  }
  return null;
}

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
  const stripe = paint ? (car?.secondary ?? '#f6ead0') : (car?.secondary ?? '#f6ead0');
  const carVariant = car?.variant ?? 'classic';
  const engineVariant = engine?.variant;

  return (
    <div className="relative">
      <svg viewBox="0 0 640 430" className="h-auto w-full" role="img" aria-label={`${studentName}'s muscle car in the Garage`}>
        <defs>
          <linearGradient id="garage-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a3550" />
            <stop offset="0.7" stopColor="#1b2438" />
            <stop offset="1" stopColor="#141b2c" />
          </linearGradient>
          <linearGradient id="garage-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3d465e" />
            <stop offset="1" stopColor="#232b3f" />
          </linearGradient>
          <linearGradient id="car-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={bodyLight} />
            <stop offset="0.38" stopColor={body} />
            <stop offset="1" stopColor={body} />
          </linearGradient>
          <linearGradient id="car-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#bfe3f2" />
            <stop offset="1" stopColor="#5b84a8" />
          </linearGradient>
          <linearGradient id="flame-grad" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#fff3b0" />
            <stop offset="0.4" stopColor="#f5a623" />
            <stop offset="1" stopColor="#e0452a" stopOpacity="0.15" />
          </linearGradient>
          <radialGradient id="garage-light" cx="0.5" cy="0" r="0.9">
            <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.34" />
            <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="640" height="430" fill="url(#garage-wall)" />
        {/* Brick hints + roll door */}
        {[70, 118, 166, 214].map((y) => (
          <line key={y} x1="0" y1={y} x2="640" y2={y} stroke="#ffffff" strokeOpacity="0.045" strokeWidth="7" />
        ))}
        <g opacity="0.5">
          <rect x="486" y="36" width="128" height="300" rx="6" fill="#232d45" stroke="#39466a" strokeWidth="3" />
          {[84, 132, 180, 228, 276].map((y) => (
            <line key={y} x1="486" y1={y} x2="614" y2={y} stroke="#39466a" strokeWidth="3" />
          ))}
          {[512, 550, 588].map((x) => (
            <rect key={x} x={x - 13} y="48" width="26" height="24" rx="4" fill="#8fb6d9" opacity="0.55" />
          ))}
        </g>
        {/* Window with moonlight */}
        <g>
          <rect x="38" y="40" width="96" height="76" rx="7" fill="#101c33" stroke="#39466a" strokeWidth="4" />
          <circle cx="104" cy="64" r="13" fill="#f6ead0" />
          <circle cx="99" cy="60" r="11" fill="#101c33" opacity="0.35" />
          {[[58, 58], [76, 84], [52, 96], [116, 96]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="2.2" fill="#ffffff" opacity="0.85" />
          ))}
          <line x1="86" y1="40" x2="86" y2="116" stroke="#39466a" strokeWidth="4" />
          <line x1="38" y1="78" x2="134" y2="78" stroke="#39466a" strokeWidth="4" />
        </g>
        {/* Hanging shop light */}
        <line x1="320" y1="0" x2="320" y2="34" stroke="#0d1322" strokeWidth="5" />
        <path fill="#d3a13d" d="M292 52 L306 30 L334 30 L348 52 Z" />
        <ellipse cx="320" cy="54" rx="26" ry="6" fill="#ffe9a8" />
        <rect width="640" height="360" fill="url(#garage-light)" pointerEvents="none" />

        <Decor variant={decor?.variant} />

        {/* Floor */}
        <rect x="0" y="336" width="640" height="94" fill="url(#garage-floor)" />
        <line x1="0" y1="336" x2="640" y2="336" stroke="#d3a13d" strokeWidth="3" opacity="0.55" />
        {[368, 398].map((y) => (
          <line key={y} x1="0" y1={y} x2="640" y2={y} stroke="#ffffff" strokeOpacity="0.06" strokeWidth="4" />
        ))}
        <ellipse cx="322" cy="392" rx="272" ry="22" fill="#0a0f1c" opacity="0.55" />

        {/* Exhaust puffs / flames behind car */}
        {revving && engineVariant !== 'flames' && (
          <g fill="#c8d2de">
            {[0, 1, 2].map((i) => (
              <circle key={i} className="animate-puff" style={{ animationDelay: `${i * 0.36}s` }} cx="66" cy="356" r={9 + i * 3} />
            ))}
          </g>
        )}

        {/* Car */}
        <g className={revving ? 'animate-car-rev' : undefined} style={{ transformOrigin: '50% 88%' }}>
          {/* Spoiler */}
          {(carVariant === 'charger' || carVariant === 'gt') && (
            <g>
              <path fill="#17191f" d="M84 252 L74 196 L92 192 L100 248 Z" />
              <path fill={body} d="M38 196 C70 184 112 182 140 190 L136 206 C104 198 68 200 42 210 Z" />
              <path fill={stripe} d="M42 202 C72 192 108 190 136 197 L135 203 C106 196 70 198 44 208 Z" />
            </g>
          )}
          {carVariant === 'muscle' && (
            <path fill={body} d="M62 258 C84 246 112 242 134 246 L130 260 C104 256 80 258 64 266 Z" />
          )}
          {/* Body */}
          <path
            fill="url(#car-body)"
            d="M58 344
               C50 318 52 292 66 274
               C78 258 104 250 140 246
               C168 206 206 182 258 176
               C318 169 372 184 414 216
               C470 224 536 236 566 256
               C592 272 598 300 592 326
               C588 340 576 346 556 346
               L536 346
               A56 56 0 0 0 424 346
               L232 346
               A56 56 0 0 0 120 346
               L84 346
               C70 346 61 346 58 344 Z"
          />
          {/* Racing stripes over hood + roof */}
          <path fill={stripe} opacity="0.92" d="M286 174 C340 172 386 190 420 218 L446 222 C408 188 356 168 300 170 Z" />
          <path fill={stripe} opacity="0.92" d="M452 226 C500 234 540 246 562 260 L552 274 C524 258 488 246 446 238 Z" />
          <path fill={stripe} opacity="0.55" d="M150 244 C176 208 212 188 254 181 L262 193 C224 200 192 218 168 248 Z" />
          {/* Glasshouse */}
          <path fill="url(#car-glass)" d="M196 238 C220 204 250 190 288 188 L292 238 Z" />
          <path fill="url(#car-glass)" d="M304 188 C346 190 382 206 406 234 L308 238 Z" />
          <path fill="#ffffff" opacity="0.5" d="M222 232 C240 208 258 198 278 194 L262 232 Z" />
          <rect x="292" y="186" width="13" height="54" fill={body} />
          {/* Side sculpting + chrome trim */}
          <path d="M96 300 C220 284 440 284 566 302" fill="none" stroke="#ffffff" strokeOpacity="0.38" strokeWidth="4" />
          <path d="M92 322 C230 310 430 310 560 324" fill="none" stroke="#000000" strokeOpacity="0.22" strokeWidth="5" />
          <rect x="318" y="252" width="34" height="8" rx="4" fill="#e8edf4" />
          <path d="M300 244 L296 338" stroke="#000000" strokeOpacity="0.18" strokeWidth="3.5" />
          {/* Wheel arch lips */}
          <path d="M118 346 A58 58 0 0 1 234 346" fill="none" stroke="#000000" strokeOpacity="0.3" strokeWidth="6" />
          <path d="M422 346 A58 58 0 0 1 538 346" fill="none" stroke="#000000" strokeOpacity="0.3" strokeWidth="6" />
          {/* Headlight / taillight / bumpers */}
          <ellipse cx="578" cy="286" rx="15" ry="11" fill="#ffe9a8" stroke="#d3a13d" strokeWidth="2.5" transform="rotate(14 578 286)" />
          {revving && <path fill="#ffe9a8" opacity="0.28" d="M590 278 L640 262 L640 316 L590 296 Z" />}
          <rect x="56" y="282" width="17" height="13" rx="5" fill="#e0452a" stroke="#8e2318" strokeWidth="2" />
          <path fill="#d7dde6" d="M44 330 C44 322 52 318 62 318 L86 318 L86 338 L58 338 C49 338 44 336 44 330 Z" />
          <path fill="#d7dde6" d="M556 318 L588 318 C598 318 604 324 603 332 C602 339 596 342 586 342 L556 342 Z" />
          {carVariant === 'classic' && (
            <g fill="#e8edf4">
              <rect x="120" y="262" width="400" height="7" rx="3.5" opacity="0.85" />
              <path d="M66 274 C58 258 62 244 78 238 L96 246 C84 254 78 264 78 276 Z" />
            </g>
          )}
          {carVariant === 'gt' && (
            <g>
              <circle cx="368" cy="292" r="17" fill="#0a1830" stroke="#ecd39c" strokeWidth="3" />
              <path fill="#ecd39c" d="M359 282h5.4l3.3 10.6 3.3-10.6h5.4l-6.2 16.4h-5Z" />
            </g>
          )}
          {/* Engine upgrades */}
          {engineVariant === 'scoop' && (
            <g>
              <path fill="#17191f" d="M428 230 L446 202 L512 210 L522 238 C492 230 458 228 428 230 Z" />
              <path fill="#2c3038" d="M446 202 L512 210 L516 222 L450 215 Z" />
              <rect x="452" y="205" width="54" height="7" rx="3.5" fill="#05070c" transform="rotate(6 479 208)" />
            </g>
          )}
          {engineVariant === 'blower' && (
            <g>
              <rect x="448" y="196" width="58" height="34" rx="7" fill="#c8d2de" />
              <rect x="448" y="196" width="58" height="10" rx="5" fill="#e8edf4" />
              {[458, 476, 494].map((x) => (
                <circle key={x} cx={x} cy="188" r="11" fill="#8fa1b5" stroke="#e8edf4" strokeWidth="3" />
              ))}
              <rect x="462" y="226" width="30" height="12" fill="#8fa1b5" />
            </g>
          )}
          {engineVariant === 'pipes' && (
            <g>
              <path d="M150 356 L470 356" stroke="#c8d2de" strokeWidth="11" strokeLinecap="round" />
              <path d="M150 352 L470 352" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" opacity="0.8" />
              {[210, 300, 390].map((x) => (
                <rect key={x} x={x} y="348" width="9" height="16" rx="3" fill="#8fa1b5" />
              ))}
            </g>
          )}
          {/* Exhaust tip + flames */}
          <rect x="52" y="348" width="26" height="11" rx="5" fill="#8fa1b5" />
          {revving && engineVariant === 'flames' && (
            <g className="animate-flame">
              <path fill="url(#flame-grad)" d="M54 353 C24 342 -6 344 -34 353 C-6 363 24 365 54 353 Z" />
              <path fill="#fff3b0" opacity="0.9" d="M54 353 C36 347 16 348 2 353 C16 358 36 359 54 353 Z" />
            </g>
          )}
          <Wheel cx={176} cy={346} variant={wheels?.variant ?? 'chrome'} primary={wheels?.primary ?? '#d7dde6'} secondary={wheels?.secondary ?? '#8fa1b5'} revving={revving} />
          <Wheel cx={480} cy={346} variant={wheels?.variant ?? 'chrome'} primary={wheels?.primary ?? '#d7dde6'} secondary={wheels?.secondary ?? '#8fa1b5'} revving={revving} />
        </g>
      </svg>
    </div>
  );
}
