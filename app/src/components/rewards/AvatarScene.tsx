import type { RewardItem } from '../../lib/types';

/* ---------------------------------------------------------------------------
   Avatar Studio — richly illustrated inline-SVG scene.
   Layered gradients, strand-level hair, shaded skin/fabric, vanity stage
   with chasing bulbs, curtains, spotlights, and a reflective floor.
   Every equipped item visibly changes the character.
--------------------------------------------------------------------------- */

export type EquippedMap = Partial<Record<string, RewardItem>>;

/* ---------- color helpers ---------- */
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

const SKIN = '#f3c39b';
const SKIN_L = '#ffd9b8';
const SKIN_D = '#dd9c6e';
const SKIN_DD = '#c47f52';

function Sparkle({ x, y, s = 1, delay = '0s', fill = '#ffe9a8' }: { x: number; y: number; s?: number; delay?: string; fill?: string }) {
  return (
    <path
      className="animate-sparkle"
      style={{ animationDelay: delay }}
      transform={`translate(${x} ${y}) scale(${s})`}
      fill={fill}
      d="M0 -10 C1.4 -3.4 3.4 -1.4 10 0 C3.4 1.4 1.4 3.4 0 10 C-1.4 3.4 -3.4 1.4 -10 0 C-3.4 -1.4 -1.4 -3.4 0 -10 Z"
    />
  );
}

/* ---------- hair ---------- */
function Strand({ d, stroke, w = 2.2, o = 0.5 }: { d: string; stroke: string; w?: number; o?: number }) {
  return <path d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" opacity={o} />;
}

function HairBack({ variant, p, s }: { variant: string; p: string; s: string }) {
  if (variant === 'ponytail') {
    return (
      <g>
        <path fill={dk(p, 0.12)} d="M258 84 C312 96 330 176 318 268 C312 316 296 348 282 340 C268 332 278 282 270 224 C263 172 254 120 258 84 Z" />
        <path fill={p} d="M254 88 C300 102 316 178 306 262 C301 304 290 332 280 326 C270 320 276 276 268 220 C261 170 251 122 254 88 Z" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Strand key={i} stroke={i % 2 ? s : lt(p, 0.35)} d={`M${264 + i * 7} ${112 + i * 6} C${292 + i * 4} ${160 + i * 8} ${294 + i * 3} ${240 + i * 6} ${284 + i * 2} ${312 - i * 4}`} />
        ))}
        <path fill={dk(p, 0.3)} opacity="0.5" d="M270 224 C278 282 268 332 282 340 C274 300 274 260 270 224 Z" />
      </g>
    );
  }
  if (variant === 'braids') {
    const seg = (side: 1 | -1) =>
      [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const cx = 220 + side * (66 + (i % 2) * 9);
        const cy = 168 + i * 33;
        return (
          <g key={`${side}-${i}`}>
            <ellipse cx={cx} cy={cy} rx="19" ry="23" fill={i % 2 ? s : p} transform={`rotate(${side * (i % 2 ? -20 : 20)} ${cx} ${cy})`} />
            <ellipse cx={cx - side * 5} cy={cy - 7} rx="8" ry="12" fill={lt(i % 2 ? s : p, 0.4)} opacity="0.55" transform={`rotate(${side * (i % 2 ? -20 : 20)} ${cx} ${cy})`} />
            <path d={`M${cx - 13} ${cy + 12} Q${cx} ${cy + 20} ${cx + 13} ${cy + 12}`} fill="none" stroke={dk(p, 0.35)} strokeWidth="2.4" opacity="0.55" />
          </g>
        );
      });
    return (
      <g>
        {seg(-1)}
        {seg(1)}
        <path fill={dk(s, 0.15)} d="M146 392 l12 34 10 -32 Z M294 392 l-12 34 -10 -32 Z" />
        <circle cx="157" cy="394" r="7" fill="#d3a13d" />
        <circle cx="283" cy="394" r="7" fill="#d3a13d" />
        <circle cx="155" cy="392" r="2.4" fill="#fff3cf" />
        <circle cx="281" cy="392" r="2.4" fill="#fff3cf" />
      </g>
    );
  }
  if (variant === 'curls') {
    const curls: [number, number, number][] = [
      [158, 128, 34], [148, 182, 36], [152, 240, 34], [162, 296, 30], [176, 344, 25],
      [282, 128, 34], [292, 182, 36], [288, 240, 34], [278, 296, 30], [264, 344, 25],
      [182, 92, 34], [220, 80, 37], [258, 92, 34],
    ];
    return (
      <g>
        {curls.map(([cx, cy, r], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={r} fill={dk(i % 2 ? s : p, 0.12)} />
            <circle cx={cx - r * 0.22} cy={cy - r * 0.24} r={r * 0.78} fill={i % 2 ? s : p} />
            <path d={`M${cx - r * 0.45} ${cy + 2} a${r * 0.45} ${r * 0.45} 0 1 1 ${r * 0.45} ${r * 0.45}`} fill="none" stroke={dk(p, 0.3)} strokeWidth="3.4" strokeLinecap="round" opacity="0.6" />
            <path d={`M${cx - r * 0.55} ${cy - r * 0.4} a${r * 0.6} ${r * 0.6} 0 0 1 ${r * 0.7} ${-r * 0.25}`} fill="none" stroke={lt(s, 0.45)} strokeWidth="3" strokeLinecap="round" opacity="0.8" />
          </g>
        ))}
      </g>
    );
  }
  // waves
  return (
    <g>
      <path fill={dk(p, 0.18)} d="M220 56 C150 56 132 128 140 198 C145 248 134 300 148 350 C155 376 178 378 185 354 C191 332 182 292 186 252 L254 252 C258 292 249 332 255 354 C262 378 285 376 292 350 C306 300 295 248 300 198 C308 128 290 56 220 56 Z" />
      <path fill={p} d="M220 60 C158 60 142 128 149 194 C154 242 144 292 156 338 C161 358 176 359 181 340 C187 318 179 282 183 246 L257 246 C261 282 253 318 259 340 C264 359 279 358 284 338 C296 292 286 242 291 194 C298 128 282 60 220 60 Z" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <Strand stroke={i % 2 ? s : lt(p, 0.4)} d={`M${162 + i * 8} ${104 + i * 10} C${152 + i * 6} ${180 + i * 8} ${158 + i * 5} ${268 + i * 6} ${166 + i * 4} ${336 - i * 8}`} />
          <Strand stroke={i % 2 ? lt(p, 0.4) : s} d={`M${278 - i * 8} ${104 + i * 10} C${288 - i * 6} ${180 + i * 8} ${282 - i * 5} ${268 + i * 6} ${274 - i * 4} ${336 - i * 8}`} />
        </g>
      ))}
      <path fill={dk(p, 0.32)} opacity="0.45" d="M149 194 C154 242 144 292 156 338 C150 290 152 240 149 194 Z M291 194 C286 242 296 292 284 338 C290 290 288 240 291 194 Z" />
    </g>
  );
}

function HairFront({ variant, p, s }: { variant: string; p: string; s: string }) {
  if (variant === 'curls') {
    const front: [number, number, number][] = [[176, 104, 27], [220, 90, 30], [264, 104, 27], [196, 112, 21], [244, 112, 21]];
    return (
      <g>
        {front.map(([cx, cy, r], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={r} fill={i % 2 ? s : p} />
            <path d={`M${cx - r * 0.5} ${cy} a${r * 0.5} ${r * 0.5} 0 1 1 ${r * 0.5} ${r * 0.5}`} fill="none" stroke={dk(p, 0.3)} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
            <path d={`M${cx - r * 0.55} ${cy - r * 0.42} a${r * 0.62} ${r * 0.62} 0 0 1 ${r * 0.72} ${-r * 0.22}`} fill="none" stroke={lt(s, 0.5)} strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
          </g>
        ))}
      </g>
    );
  }
  if (variant === 'ponytail') {
    return (
      <g>
        <path fill={p} d="M164 142 C158 82 186 54 220 54 C256 54 282 84 276 142 C262 104 244 90 220 90 C194 90 176 106 164 142 Z" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Strand key={i} stroke={i % 2 ? s : lt(p, 0.4)} d={`M${182 + i * 16} ${74 + Math.abs(i - 2) * 5} C${196 + i * 12} ${62 + Math.abs(i - 2) * 4} ${228 + i * 8} ${66 + Math.abs(i - 2) * 5} ${252 + i * 2} ${92 + i * 4}`} />
        ))}
        <circle cx="266" cy="76" r="13" fill="#d3a13d" />
        <circle cx="266" cy="76" r="13" fill="none" stroke="#a8741a" strokeWidth="2.5" />
        <circle cx="262" cy="72" r="4" fill="#fff3cf" />
        <Sparkle x={266} y={62} s={0.55} fill="#ffffff" />
      </g>
    );
  }
  return (
    <g>
      <path fill={p} d="M162 152 C154 84 184 50 220 50 C256 50 286 84 278 152 C269 112 252 94 232 89 C246 102 251 114 252 128 C237 102 212 90 190 99 C172 106 166 126 162 152 Z" />
      <path fill={lt(p, 0.28)} opacity="0.75" d="M178 82 C200 62 242 62 264 84 C238 68 204 68 178 82 Z" />
      {[0, 1, 2].map((i) => (
        <Strand key={i} stroke={s} o={0.65} d={`M${176 + i * 10} ${96 + i * 8} C${196 + i * 12} ${78 + i * 4} ${230 + i * 8} ${80 + i * 5} ${254 - i * 4} ${104 + i * 8}`} />
      ))}
      {variant === 'braids' && (
        <g fill={s}>
          <circle cx="168" cy="118" r="6" /><circle cx="272" cy="118" r="6" />
          <circle cx="166" cy="116" r="2" fill="#ffffff" opacity="0.8" />
          <circle cx="270" cy="116" r="2" fill="#ffffff" opacity="0.8" />
        </g>
      )}
    </g>
  );
}

/* ---------- outfit ---------- */
function Fold({ d, c, o = 0.35 }: { d: string; c: string; o?: number }) {
  return <path d={d} fill="none" stroke={c} strokeWidth="2.6" strokeLinecap="round" opacity={o} />;
}

function Outfit({ variant, p, s, a }: { variant: string; p: string; s: string; a: string }) {
  if (variant === 'gown') {
    return (
      <g>
        <path fill={dk(p, 0.22)} d="M190 238 C176 326 156 404 138 478 L302 478 C284 404 264 326 250 238 C234 252 206 252 190 238 Z" />
        <path fill="url(#gown-grad)" d="M192 240 C180 324 162 400 148 474 L292 474 C278 400 260 324 248 240 C233 253 207 253 192 240 Z" />
        <path fill={lt(s, 0.25)} opacity="0.35" d="M206 256 C198 332 190 404 184 474 L214 474 C212 400 210 324 212 258 Z" />
        {[0, 1, 2, 3, 4].map((i) => (
          <Fold key={i} c={dk(p, 0.45)} o={0.5} d={`M${196 + i * 13} 262 C${188 + i * 15} 340 ${182 + i * 17} 410 ${178 + i * 19} 470`} />
        ))}
        <path fill={s} opacity="0.28" d="M160 430 C200 414 244 414 282 430 L292 474 L148 474 Z" />
        <path fill="url(#gown-grad)" d="M186 212 C200 200 240 200 254 212 L250 244 C234 256 206 256 190 244 Z" />
        <path fill={a} d="M188 234 C208 246 232 246 252 234 L250 248 C232 259 208 259 190 248 Z" />
        <circle cx="220" cy="244" r="7" fill={a} stroke={dk(a, 0.3)} strokeWidth="1.6" />
        <Sparkle x={220} y={244} s={0.6} fill="#ffffff" />
        {[[186, 316], [240, 356], [204, 410], [258, 306], [168, 392], [248, 434], [220, 300], [196, 452]].map(([x, y], i) => (
          <Sparkle key={i} x={x} y={y} s={0.7} delay={`${i * 0.28}s`} fill="#ffffff" />
        ))}
      </g>
    );
  }
  if (variant === 'rainbow') {
    const bands = ['#e05a7a', '#f2764f', '#f5b921', '#57b25e', '#2ea6a0', '#3d5a99', '#7b5ea7'];
    return (
      <g>
        <path fill="url(#outfit-grad)" d="M186 212 C200 200 240 200 254 212 L250 262 L190 262 Z" />
        <path fill="#ffffff" opacity="0.92" d="M200 208 C210 217 230 217 240 208 L237 224 C228 231 212 231 203 224 Z" />
        {bands.map((c, i) => {
          const y = 262 + i * 19;
          const spread = i * 7;
          return (
            <g key={c}>
              <path fill={c} d={`M${190 - spread} ${y} L${250 + spread} ${y} L${255 + spread} ${y + 21} L${185 - spread} ${y + 21} Z`} />
              <path fill={lt(c, 0.35)} opacity="0.55" d={`M${206 - spread * 0.4} ${y} L${224 - spread * 0.4} ${y} L${226 - spread * 0.4} ${y + 21} L${204 - spread * 0.4} ${y + 21} Z`} />
              <path d={`M${185 - spread} ${y + 21} q9 8 18 0 q9 8 18 0 q9 8 18 0 q9 8 18 0 q9 8 18 0 q9 8 18 0 q9 8 18 0`} fill="none" stroke={dk(c, 0.28)} strokeWidth="2.6" />
            </g>
          );
        })}
        <circle cx="220" cy="240" r="12" fill={a} stroke={dk(a, 0.3)} strokeWidth="2" />
        <Sparkle x={220} y={240} s={0.85} fill="#ffffff" />
      </g>
    );
  }
  if (variant === 'dress') {
    return (
      <g>
        <path fill={dk(p, 0.18)} d="M188 212 C202 200 238 200 252 212 L246 268 C272 316 288 358 294 396 C252 414 188 414 146 396 C152 358 168 316 194 268 Z" />
        <path fill="url(#outfit-grad)" d="M190 214 C203 203 237 203 250 214 L244 266 C268 312 282 352 288 388 C250 404 190 404 152 388 C158 352 172 312 196 266 Z" />
        <path fill={lt(s, 0.2)} opacity="0.5" d="M206 272 C196 318 190 356 188 396 L212 400 C212 356 214 314 218 272 Z" />
        {[0, 1, 2, 3].map((i) => (
          <Fold key={i} c={dk(p, 0.38)} d={`M${200 + i * 14} 276 C${192 + i * 17} 322 ${188 + i * 19} 360 ${186 + i * 21} 392`} />
        ))}
        <path fill={s} d="M194 266 L246 266 L252 284 L188 284 Z" />
        <path fill={a} d="M188 258 C208 267 232 267 252 258 L250 274 C232 282 208 282 190 274 Z" />
        <g transform="translate(220 268)">
          <path fill={a} d="M0 0 L-20 -11 C-27 -4 -27 6 -20 12 Z M0 0 L20 -11 C27 -4 27 6 20 12 Z" />
          <circle r="5.5" fill={dk(a, 0.22)} />
        </g>
        {[[190, 322], [240, 342], [212, 372], [262, 318], [172, 360]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            {[0, 72, 144, 216, 288].map((ang) => (
              <ellipse key={ang} cx="0" cy="-8" rx="5" ry="8" fill="#ffffff" opacity="0.95" transform={`rotate(${ang})`} />
            ))}
            <circle r="4" fill={a} />
            <circle cx="-1.2" cy="-1.2" r="1.4" fill="#ffffff" opacity="0.8" />
          </g>
        ))}
      </g>
    );
  }
  // denim jacket + striped tee + twirly skirt
  return (
    <g>
      <path fill={dk(a, 0.16)} d="M190 272 L250 272 C268 316 280 350 284 380 C244 396 196 396 156 380 C160 350 172 316 190 272 Z" />
      <path fill={a} d="M192 274 L248 274 C264 314 274 346 278 374 C242 388 198 388 162 374 C166 346 176 314 192 274 Z" />
      <path fill={lt(a, 0.4)} opacity="0.5" d="M206 278 C200 314 198 346 200 382 L216 384 C214 348 214 312 216 278 Z" />
      {[0, 1, 2, 3].map((i) => (
        <Fold key={i} c={dk(a, 0.4)} d={`M${200 + i * 14} 280 C${194 + i * 16} 318 ${192 + i * 18} 350 ${190 + i * 20} 378`} />
      ))}
      <path fill={s} d="M192 212 L248 212 L246 278 L194 278 Z" />
      {[228, 244, 260].map((y) => (
        <g key={y}>
          <rect x="194" y={y} width="52" height="7" fill={a} opacity="0.85" />
          <rect x="194" y={y} width="52" height="2.4" fill={lt(a, 0.45)} opacity="0.8" />
        </g>
      ))}
      <path fill="url(#denim-grad)" d="M184 210 C174 236 172 260 176 282 L202 282 C200 254 202 230 208 214 C200 207 190 206 184 210 Z" />
      <path fill="url(#denim-grad)" d="M256 210 C266 236 268 260 264 282 L238 282 C240 254 238 230 232 214 C240 207 250 206 256 210 Z" />
      <path d="M188 216 C182 238 181 258 183 276 M252 216 C258 238 259 258 257 276" fill="none" stroke="#f0d79a" strokeWidth="2" strokeDasharray="5 4" opacity="0.9" />
      <path fill={dk(p, 0.2)} d="M184 210 L208 214 L198 234 L182 226 Z M256 210 L232 214 L242 234 L258 226 Z" />
      {[232, 252, 270].map((y) => (
        <g key={y}>
          <circle cx="190" cy={y} r="3.4" fill="#d7dde6" stroke="#8fa1b5" strokeWidth="1.2" />
          <circle cx="250" cy={y} r="3.4" fill="#d7dde6" stroke="#8fa1b5" strokeWidth="1.2" />
        </g>
      ))}
      <rect x="180" y="248" width="18" height="15" rx="3" fill={dk(p, 0.12)} stroke="#f0d79a" strokeWidth="1.6" strokeDasharray="4 3" />
      <rect x="242" y="248" width="18" height="15" rx="3" fill={dk(p, 0.12)} stroke="#f0d79a" strokeWidth="1.6" strokeDasharray="4 3" />
    </g>
  );
}

/* ---------- shoes ---------- */
function Shoes({ variant, p, s, a }: { variant: string; p: string; s: string; a?: string }) {
  const shoe = (cx: number, flip: boolean) => {
    const dir = flip ? -1 : 1;
    if (variant === 'heels' || variant === 'glass') {
      const glass = variant === 'glass';
      return (
        <g key={cx}>
          <ellipse cx={cx + 2 * dir} cy="512" rx="24" ry="4.5" fill="#5b2a52" opacity="0.3" />
          <path fill={glass ? '#cfeefb' : p} opacity={glass ? 0.72 : 1} stroke={glass ? '#9fd4ee' : dk(p, 0.3)} strokeWidth="1.6"
            d={`M${cx - 15} 478 C${cx - 6} 464 ${cx + 10 * dir} 462 ${cx + 20 * dir} 474 L${cx + 21 * dir} 484 L${cx - 8} 484 L${cx - 11} 500 L${cx - 17} 500 Z`} />
          <path fill="#ffffff" opacity={glass ? 0.75 : 0.4} d={`M${cx - 8} 476 C${cx} 468 ${cx + 10 * dir} 467 ${cx + 16 * dir} 473 C${cx + 6 * dir} 471 ${cx - 2} 472 ${cx - 8} 476 Z`} />
          <path fill={glass ? (a ?? '#d3a13d') : s} d={`M${cx + 3} 464 l4 7 7.5 1 -5.5 5 1.6 7.4 -6.6 -3.8 -6.5 3.8 1.6 -7.4 -5.5 -5 7.5 -1 Z`} />
          {glass && <Sparkle x={cx + 14 * dir} y={468} s={0.6} fill="#ffffff" />}
        </g>
      );
    }
    if (variant === 'flats') {
      return (
        <g key={cx}>
          <ellipse cx={cx + 2 * dir} cy="500" rx="25" ry="4.5" fill="#5b2a52" opacity="0.3" />
          <path fill={p} stroke={dk(p, 0.3)} strokeWidth="1.5" d={`M${cx - 16} 488 C${cx - 14} 470 ${cx + 9 * dir} 465 ${cx + 20 * dir} 477 C${cx + 23 * dir} 485 ${cx + 17 * dir} 491 ${cx + 7 * dir} 491 L${cx - 9} 491 C${cx - 14} 491 ${cx - 16} 491 ${cx - 16} 488 Z`} />
          <path fill={lt(p, 0.45)} opacity="0.7" d={`M${cx - 10} 478 C${cx - 2} 470 ${cx + 9 * dir} 469 ${cx + 15 * dir} 475 C${cx + 5 * dir} 473 ${cx - 4} 474 ${cx - 10} 478 Z`} />
          {[[0, 0], [7, -3], [-7, -3]].map(([dx, dy], i) => (
            <circle key={i} cx={cx + 9 * dir + dx} cy={472 + dy} r="3" fill={s} opacity="0.9" />
          ))}
          <g transform={`translate(${cx + 9 * dir} 469)`}>
            <path fill={s} d="M0 0 L-9 -6 C-13 -1 -13 5 -9 8 Z M0 0 L9 -6 C13 -1 13 5 9 8 Z" />
            <circle r="3" fill={dk(s, 0.25)} />
          </g>
        </g>
      );
    }
    return (
      <g key={cx}>
        <ellipse cx={cx + 2 * dir} cy="502" rx="27" ry="4.5" fill="#5b2a52" opacity="0.3" />
        <path fill={p} stroke={dk(p, 0.28)} strokeWidth="1.5" d={`M${cx - 16} 490 L${cx - 14} 468 C${cx - 5} 461 ${cx + 9 * dir} 463 ${cx + 19 * dir} 475 C${cx + 24 * dir} 482 ${cx + 21 * dir} 490 ${cx + 14 * dir} 490 Z`} />
        <path fill={lt(p, 0.4)} opacity="0.65" d={`M${cx - 11} 472 C${cx - 3} 465 ${cx + 8 * dir} 466 ${cx + 15 * dir} 473 C${cx + 5 * dir} 470 ${cx - 5} 470 ${cx - 11} 472 Z`} />
        <path fill="#ffffff" d={`M${cx - 17} 488 L${cx + 21 * dir} 488 C${cx + 24 * dir} 488 ${cx + 24 * dir} 497 ${cx + 18 * dir} 497 L${cx - 12} 497 C${cx - 17} 497 ${cx - 18} 488 ${cx - 17} 488 Z`} />
        <path d={`M${cx - 15} 493 L${cx + 20 * dir} 493`} stroke={dk(p, 0.2)} strokeWidth="2" opacity="0.6" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} stroke="#ffffff" strokeWidth="3" strokeLinecap="round" d={`M${cx - 7 + i * 6 * dir} ${470 + i * 3.4} l${8 * dir} 3.4`} />
        ))}
        <path fill={s} opacity="0.9" d={`M${cx - 14} 484 L${cx - 4} 484 L${cx - 6} 490 L${cx - 14} 490 Z`} />
      </g>
    );
  };
  return <g>{shoe(196, false)}{shoe(244, true)}</g>;
}

/* ---------- jewelry ---------- */
function Jewelry({ variant, p, s, a }: { variant: string; p: string; s: string; a?: string }) {
  return (
    <g>
      {(variant === 'studs' || variant === 'heart') && (
        <g>
          {[161, 279].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy="168" r="7" fill={p} stroke={dk(s, 0.15)} strokeWidth="1.6" />
              <circle cx={cx - 2.4} cy="165.5" r="2.6" fill="#ffffff" opacity="0.9" />
              <Sparkle x={cx + (cx < 220 ? -7 : 7)} y={160} s={0.5} fill="#ffffff" />
            </g>
          ))}
        </g>
      )}
      {variant === 'heart' && (
        <g>
          <path d="M192 212 C204 236 236 236 248 212" fill="none" stroke={dk(p, 0.2)} strokeWidth="2.6" strokeDasharray="1 5" strokeLinecap="round" />
          <path fill="url(#gold-grad)" stroke={dk(p, 0.35)} strokeWidth="1.6" d="M220 252 C210 240 196 245 196 233 C196 224 208 220 220 231 C232 220 244 224 244 233 C244 245 230 240 220 252 Z" />
          <ellipse cx="211" cy="232" rx="4.5" ry="3" fill="#ffffff" opacity="0.75" transform="rotate(-24 211 232)" />
          <Sparkle x={238} y={226} s={0.65} fill="#ffffff" />
        </g>
      )}
      {variant === 'tiara' && (
        <g>
          <path fill="url(#gold-grad)" stroke="#a8741a" strokeWidth="1.6" d="M176 104 C198 84 242 84 264 104 L259 114 C240 97 200 97 181 114 Z" />
          <path fill={p} stroke={lt(p, 0.4)} strokeWidth="1.4" d="M220 58 L234 90 L206 90 Z" />
          <path fill={p} opacity="0.85" d="M188 72 L200 96 L176 96 Z M252 72 L264 96 L240 96 Z" />
          <path fill="#ffffff" opacity="0.75" d="M220 64 L228 86 L220 90 L214 80 Z" />
          <circle cx="220" cy="84" r="6" fill="#ffffff" stroke="#d9e6ee" strokeWidth="1.4" />
          {[192, 248].map((cx) => <circle key={cx} cx={cx} cy="92" r="4" fill="#ffffff" />)}
          <Sparkle x={220} y={52} fill="#ffffff" />
          <Sparkle x={184} y={80} s={0.65} delay="0.5s" fill="#ffffff" />
          <Sparkle x={258} y={80} s={0.65} delay="1s" fill="#ffffff" />
        </g>
      )}
      {variant === 'crown' && (
        <g>
          <path fill="url(#gold-grad)" stroke="#a8741a" strokeWidth="2" d="M172 110 L166 60 L200 88 L220 46 L240 88 L274 60 L268 110 C244 98 196 98 172 110 Z" />
          <path fill={lt(p, 0.35)} opacity="0.8" d="M186 100 L182 72 L202 90 L214 62 L220 96 Z" />
          <path fill={dk(p, 0.22)} d="M174 100 C198 90 242 90 266 100 L265 110 C242 100 198 100 175 110 Z" />
          <circle cx="220" cy="88" r="7.5" fill={a ?? '#c0392b'} stroke="#ffffff" strokeWidth="1.6" />
          <circle cx="190" cy="94" r="5.5" fill="#2ea6a0" stroke="#ffffff" strokeWidth="1.3" />
          <circle cx="250" cy="94" r="5.5" fill="#7b5ea7" stroke="#ffffff" strokeWidth="1.3" />
          <circle cx="217.5" cy="85.5" r="2.2" fill="#ffffff" opacity="0.9" />
          <circle cx="166" cy="55" r="6" fill="url(#gold-grad)" stroke="#a8741a" strokeWidth="1.6" />
          <circle cx="220" cy="41" r="7" fill="url(#gold-grad)" stroke="#a8741a" strokeWidth="1.6" />
          <circle cx="274" cy="55" r="6" fill="url(#gold-grad)" stroke="#a8741a" strokeWidth="1.6" />
          <Sparkle x={220} y={32} delay="0.2s" />
          <Sparkle x={178} y={70} s={0.6} delay="0.8s" fill="#ffffff" />
        </g>
      )}
    </g>
  );
}

/* ---------- scene ---------- */
export default function AvatarScene({
  equipped,
  dancing,
  studentName,
}: {
  equipped: EquippedMap;
  dancing: boolean;
  studentName: string;
}) {
  const makeup = equipped['Makeup']?.style;
  const hair = equipped['Hair']?.style;
  const outfit = equipped['Outfits']?.style;
  const jewelry = equipped['Jewelry']?.style;
  const shoes = equipped['Shoes']?.style;
  const danceVariant = equipped['Dance Moves']?.style?.variant ?? 'bounce';

  const lip = makeup?.primary ?? '#e88ca0';
  const shadow = makeup?.secondary ?? '#f7d9e2';
  const blush = makeup?.accent ?? '#f2a7b8';
  const hairP = hair?.primary ?? '#7a4a28';
  const hairS = hair?.secondary ?? '#a06a3c';
  const hairVariant = hair?.variant ?? 'waves';
  const outfitVariant = outfit?.variant ?? 'skirt';
  const outfitP = outfit?.primary ?? '#3d5a99';
  const outfitS = outfit?.secondary ?? '#f2f5fb';
  const outfitA = outfit?.accent ?? '#e05a7a';

  const bodyAnim = !dancing ? undefined
    : danceVariant === 'twirl' ? 'dance-twirl 1.55s ease-in-out infinite'
    : danceVariant === 'spin' ? 'dance-spin 1.55s ease-in-out infinite'
    : danceVariant === 'wave' ? 'dance-sway 1.03s ease-in-out infinite'
    : 'dance-bounce 1.03s ease-in-out infinite';
  const armL = !dancing ? undefined
    : danceVariant === 'wave' || danceVariant === 'spin' ? 'arm-wave-l 1.03s ease-in-out infinite'
    : 'arm-clap-l 0.52s ease-in-out infinite';
  const armR = !dancing ? undefined
    : danceVariant === 'wave' || danceVariant === 'spin' ? 'arm-wave-r 1.03s ease-in-out infinite'
    : 'arm-clap-r 0.52s ease-in-out infinite';

  const bulbs = Array.from({ length: 15 }, (_, i) => {
    const angle = Math.PI - (i / 14) * Math.PI;
    return { x: 220 + Math.cos(angle) * 142, y: 218 - Math.sin(angle) * 168, i };
  });

  return (
    <div className="relative">
      <svg viewBox="0 0 440 540" className="h-auto w-full" role="img" aria-label={`${studentName}'s avatar in the Avatar Studio`}>
        <defs>
          <linearGradient id="studio-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f9dcea" /><stop offset="0.55" stopColor="#efc9e4" /><stop offset="1" stopColor="#d9c2f0" />
          </linearGradient>
          <linearGradient id="studio-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c9a3dd" /><stop offset="0.25" stopColor="#b384cc" /><stop offset="1" stopColor="#8d5fb4" />
          </linearGradient>
          <radialGradient id="mirror-glow" cx="0.5" cy="0.4" r="0.78">
            <stop offset="0" stopColor="#fffaf0" /><stop offset="0.65" stopColor="#fdeef4" /><stop offset="1" stopColor="#f0cfe2" />
          </radialGradient>
          <linearGradient id="curtain-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#6e1f3f" /><stop offset="0.28" stopColor="#a83a68" /><stop offset="0.5" stopColor="#7c2749" />
            <stop offset="0.74" stopColor="#c2437c" /><stop offset="1" stopColor="#6e1f3f" />
          </linearGradient>
          <linearGradient id="skin-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={SKIN_L} /><stop offset="0.55" stopColor={SKIN} /><stop offset="1" stopColor={SKIN_D} />
          </linearGradient>
          <radialGradient id="face-grad" cx="0.5" cy="0.38" r="0.75">
            <stop offset="0" stopColor="#ffe3c4" /><stop offset="0.6" stopColor={SKIN} /><stop offset="1" stopColor={SKIN_D} />
          </radialGradient>
          <linearGradient id="outfit-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={lt(outfitP, 0.32)} /><stop offset="0.45" stopColor={outfitP} /><stop offset="1" stopColor={dk(outfitP, 0.22)} />
          </linearGradient>
          <linearGradient id="denim-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={lt(outfitP, 0.22)} /><stop offset="1" stopColor={dk(outfitP, 0.3)} />
          </linearGradient>
          <linearGradient id="gown-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={lt(outfitP, 0.3)} /><stop offset="0.5" stopColor={outfitP} /><stop offset="1" stopColor={dk(outfitP, 0.35)} />
          </linearGradient>
          <linearGradient id="gold-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6e3ac" /><stop offset="0.5" stopColor="#d3a13d" /><stop offset="1" stopColor="#a8741a" />
          </linearGradient>
          <linearGradient id="lip-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={lt(lip, 0.3)} /><stop offset="0.55" stopColor={lip} /><stop offset="1" stopColor={dk(lip, 0.28)} />
          </linearGradient>
          <radialGradient id="spot-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff3cf" stopOpacity="0.85" /><stop offset="1" stopColor="#fff3cf" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff3cf" stopOpacity="0.5" /><stop offset="1" stopColor="#fff3cf" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <rect width="440" height="540" fill="url(#studio-wall)" />
        {/* wall panels */}
        {[58, 112, 328, 382].map((x) => (
          <rect key={x} x={x} y="30" width="44" height="420" rx="8" fill="none" stroke="#ffffff" strokeOpacity="0.35" strokeWidth="2.5" />
        ))}
        {/* vanity mirror */}
        <path d="M76 500 L76 214 C76 108 140 40 220 40 C300 40 364 108 364 214 L364 500 Z" fill="url(#mirror-glow)" stroke="url(#gold-grad)" strokeWidth="7" />
        <path d="M92 500 L92 218 C92 120 148 56 220 56 C292 56 348 120 348 218 L348 500" fill="none" stroke="#ecd39c" strokeWidth="2.5" />
        <path d="M120 470 C140 340 150 200 138 110 C170 210 168 350 150 470 Z" fill="#ffffff" opacity="0.28" />
        <path d="M300 470 C292 360 292 240 304 150 C318 250 320 370 326 470 Z" fill="#ffffff" opacity="0.18" />
        {bulbs.map(({ x, y, i }) => (
          <g key={i}>
            <circle cx={x} cy={y} r="13" fill="#ffe9a8" opacity={dancing ? 0.75 : 0.45} className={dancing ? 'animate-bulb-chase' : undefined} style={{ animationDelay: `${(i % 2) * 0.26}s` }} />
            <circle cx={x} cy={y} r="6.2" fill={dancing && i % 2 ? '#f26ba7' : '#fff0bc'} stroke="#c9973a" strokeWidth="1.4" className={dancing ? 'animate-bulb-chase' : undefined} style={{ animationDelay: `${(i % 2) * 0.26}s` }} />
            <circle cx={x - 2} cy={y - 2.2} r="1.9" fill="#ffffff" />
          </g>
        ))}
        {/* spotlights */}
        <g className={dancing ? 'animate-spot-sway' : undefined} style={{ transformOrigin: '70px 8px' }}>
          <path d="M58 6 L86 6 L196 470 L96 470 Z" fill="url(#beam)" />
        </g>
        <g className={dancing ? 'animate-spot-sway-r' : undefined} style={{ transformOrigin: '370px 8px' }}>
          <path d="M354 6 L382 6 L344 470 L244 470 Z" fill="url(#beam)" />
        </g>
        <ellipse cx="220" cy="486" rx="150" ry="34" fill="url(#spot-glow)" />
        {/* curtains with folds */}
        {[0, 1].map((side) => (
          <g key={side} transform={side ? 'translate(440 0) scale(-1 1)' : undefined}>
            <path fill="url(#curtain-grad)" d="M0 0 L62 0 C48 140 52 330 36 500 L0 500 Z" />
            {[14, 28, 42].map((x) => (
              <path key={x} d={`M${x} 0 C${x - 8} 150 ${x - 4} 340 ${x - 12} 500`} fill="none" stroke="#571733" strokeWidth="5" opacity="0.55" />
            ))}
            <path d="M54 0 C42 140 46 330 32 500" fill="none" stroke="#e88cae" strokeWidth="3" opacity="0.5" />
            <path fill="#d3a13d" d="M8 300 C22 292 36 292 46 300 L44 314 C32 307 20 307 10 314 Z" />
          </g>
        ))}
        <rect x="0" y="0" width="440" height="16" fill="#571733" />
        <rect x="0" y="14" width="440" height="4" fill="#d3a13d" opacity="0.8" />
        {/* bunting */}
        <path d="M30 40 C140 74 300 74 410 40" fill="none" stroke="#a8741a" strokeWidth="2.2" />
        {['#e05a7a', '#f5b921', '#2ea6a0', '#7b5ea7', '#f2764f', '#57b25e', '#e05a7a'].map((c, i) => {
          const x = 66 + i * 51;
          const y = 50 + Math.sin((i / 6) * Math.PI) * 16;
          return (
            <g key={i}>
              <path fill={c} d={`M${x - 14} ${y} L${x + 14} ${y} L${x} ${y + 27} Z`} />
              <path fill={lt(c, 0.4)} opacity="0.6" d={`M${x - 14} ${y} L${x} ${y} L${x} ${y + 27} Z`} />
            </g>
          );
        })}
        {/* floor */}
        <rect x="0" y="492" width="440" height="48" fill="url(#studio-floor)" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <line key={i} x1={30 + i * 76} y1="492" x2={6 + i * 86} y2="540" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="3" />
        ))}
        <line x1="0" y1="492" x2="440" y2="492" stroke="#ecd39c" strokeWidth="3" opacity="0.7" />
        <ellipse cx="220" cy="508" rx="132" ry="19" fill="#f26ba7" opacity="0.45" />
        <ellipse cx="220" cy="508" rx="98" ry="13.5" fill="#f9b8d4" opacity="0.6" />
        <ellipse cx="220" cy="504" rx="74" ry="10" fill="#571733" opacity="0.28" />
        <Sparkle x={112} y={170} delay="0.4s" />
        <Sparkle x={332} y={138} s={0.85} delay="1.1s" />
        <Sparkle x={346} y={330} s={0.75} delay="0.8s" fill="#f9b8d4" />
        <Sparkle x={96} y={356} s={0.7} delay="1.5s" fill="#f9b8d4" />
        <Sparkle x={128} y={452} s={0.6} delay="0.2s" />
        <Sparkle x={318} y={448} s={0.6} delay="1.3s" />

        {/* character — scaled slightly down so she sits naturally in the room */}
        <g transform="translate(220 504) scale(0.9) translate(-220 -504)">
        <g className="dance-part" style={{ animation: bodyAnim, transformOrigin: '50% 94%' }}>
          <g className={dancing ? 'animate-hair-bounce' : undefined}>
            <HairBack variant={hairVariant} p={hairP} s={hairS} />
          </g>
          {/* legs */}
          <g className={dancing ? 'animate-leg-step-l' : undefined} style={{ transformOrigin: '50% 4%' }}>
            <path fill="url(#skin-grad)" d="M192 372 C190 408 190 442 192 474 C193 484 208 484 209 474 C211 442 212 408 214 376 Z" />
            <path fill={SKIN_DD} opacity="0.4" d="M206 380 C205 414 205 446 206 474 L209 474 C211 442 212 408 214 376 Z" />
            <ellipse cx="201" cy="420" rx="8" ry="11" fill={SKIN_L} opacity="0.55" />
          </g>
          <g className={dancing ? 'animate-leg-step-r' : undefined} style={{ transformOrigin: '50% 4%' }}>
            <path fill="url(#skin-grad)" d="M248 372 C250 408 250 442 248 474 C247 484 232 484 231 474 C229 442 228 408 226 376 Z" />
            <path fill={SKIN_DD} opacity="0.4" d="M234 380 C235 414 235 446 234 474 L231 474 C229 442 228 408 226 376 Z" />
            <ellipse cx="239" cy="420" rx="8" ry="11" fill={SKIN_L} opacity="0.55" />
          </g>
          {/* arms */}
          <g className="dance-part" style={{ animation: armL, transformOrigin: '84% 4%' }}>
            <path fill="url(#skin-grad)" d="M188 222 C164 246 150 282 147 320 C146 333 162 336 167 323 C173 290 182 260 198 238 Z" />
            <path fill={SKIN_DD} opacity="0.38" d="M160 262 C153 284 150 304 149 322 C154 300 160 278 168 256 Z" />
            <ellipse cx="157" cy="330" rx="10.5" ry="12.5" fill={SKIN} transform="rotate(-14 157 330)" />
            {[0, 1, 2].map((i) => (
              <path key={i} d={`M${150 + i * 6} 340 q-1 7 2 10`} fill="none" stroke={SKIN_DD} strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
            ))}
          </g>
          <g className="dance-part" style={{ animation: armR, transformOrigin: '16% 4%' }}>
            <path fill="url(#skin-grad)" d="M252 222 C276 246 290 282 293 320 C294 333 278 336 273 323 C267 290 258 260 242 238 Z" />
            <path fill={SKIN_DD} opacity="0.38" d="M280 262 C287 284 290 304 291 322 C286 300 280 278 272 256 Z" />
            <ellipse cx="283" cy="330" rx="10.5" ry="12.5" fill={SKIN} transform="rotate(14 283 330)" />
            {[0, 1, 2].map((i) => (
              <path key={i} d={`M${290 - i * 6} 340 q1 7 -2 10`} fill="none" stroke={SKIN_DD} strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
            ))}
          </g>
          {/* neck + chest */}
          <path fill={SKIN_D} d="M206 182 L234 182 L236 214 C228 222 212 222 204 214 Z" />
          <path fill={SKIN_DD} opacity="0.55" d="M206 182 L234 182 L235 196 C226 203 214 203 205 196 Z" />
          <path fill="url(#skin-grad)" d="M196 208 C208 200 232 200 244 208 L240 228 L200 228 Z" />
          {/* outfit */}
          <g className="dance-part" style={{ animation: dancing ? 'skirt-flare 1.03s ease-in-out infinite' : undefined, transformOrigin: '50% 26%' }}>
            <Outfit variant={outfitVariant} p={outfitP} s={outfitS} a={outfitA} />
          </g>
          {/* sleeve caps */}
          <circle cx="185" cy="224" r="17" fill="url(#outfit-grad)" />
          <circle cx="255" cy="224" r="17" fill="url(#outfit-grad)" />
          <path d="M172 234 a17 17 0 0 0 26 4 M242 238 a17 17 0 0 0 26 -4" fill="none" stroke={dk(outfitP, 0.35)} strokeWidth="3" opacity="0.6" />
          {/* ears + face */}
          <ellipse cx="163" cy="152" rx="11" ry="14" fill={SKIN} />
          <ellipse cx="277" cy="152" rx="11" ry="14" fill={SKIN} />
          <ellipse cx="164" cy="153" rx="5" ry="8" fill={SKIN_D} opacity="0.7" />
          <ellipse cx="276" cy="153" rx="5" ry="8" fill={SKIN_D} opacity="0.7" />
          <path fill="url(#face-grad)" d="M220 82 C186 82 166 108 166 144 C166 178 188 206 220 206 C252 206 274 178 274 144 C274 108 254 82 220 82 Z" />
          <ellipse cx="196" cy="112" rx="26" ry="20" fill="#ffffff" opacity="0.28" transform="rotate(-18 196 112)" />
          {/* makeup: shadow, liner, lashes */}
          <path fill={shadow} opacity="0.95" d="M174 138 C180 120 204 117 212 134 C202 126 184 126 174 138 Z" />
          <path fill={shadow} opacity="0.95" d="M266 138 C260 120 236 117 228 134 C238 126 256 126 266 138 Z" />
          <path fill={dk(shadow, 0.18)} opacity="0.7" d="M178 134 C186 124 202 123 208 132 C198 127 186 127 178 134 Z" />
          <path fill={dk(shadow, 0.18)} opacity="0.7" d="M262 134 C254 124 238 123 232 132 C242 127 254 127 262 134 Z" />
          {makeup && [182, 190, 198, 242, 250, 258].map((x, i) => (
            <circle key={i} cx={x} cy={126 + (i % 3) * 3} r="1.5" fill="#ffffff" opacity="0.95" />
          ))}
          <path d="M176 124 C185 117 201 117 210 123" fill="none" stroke="#5b3a24" strokeWidth="4" strokeLinecap="round" />
          <path d="M264 124 C255 117 239 117 230 123" fill="none" stroke="#5b3a24" strokeWidth="4" strokeLinecap="round" />
          {[193, 247].map((cx) => {
            const outer = cx < 220 ? -1 : 1;
            return (
              <g key={cx}>
                <ellipse cx={cx} cy="144" rx="13.5" ry="15" fill="#ffffff" />
                <circle cx={cx} cy="146" r="9.4" fill="#6b4429" />
                <circle cx={cx} cy="146" r="9.4" fill="none" stroke="#3d2412" strokeWidth="1.6" />
                {[0, 60, 120, 180, 240, 300].map((ang) => (
                  <line key={ang} x1={cx} y1="146" x2={cx + 8.4 * Math.cos((ang * Math.PI) / 180)} y2={146 + 8.4 * Math.sin((ang * Math.PI) / 180)} stroke="#8a5a36" strokeWidth="1.3" opacity="0.75" />
                ))}
                <circle cx={cx} cy="146" r="4.8" fill="#1d0f05" />
                <circle cx={cx - 3.2} cy="141.5" r="3" fill="#ffffff" />
                <circle cx={cx + 3.6} cy="150.5" r="1.7" fill="#ffffff" opacity="0.9" />
                <path d={`M${cx - 14} 142 C${cx - 8} 129 ${cx + 8} 129 ${cx + 14} 142`} fill="none" stroke="#241407" strokeWidth="4" strokeLinecap="round" />
                <path d={`M${cx + outer * 13} 140 l${outer * 8} -6`} stroke="#241407" strokeWidth="3.6" strokeLinecap="round" />
                {[-9, -4, 2, 8].map((dx, i) => (
                  <path key={i} d={`M${cx + dx} ${133 + Math.abs(dx) * 0.32} l${dx * 0.22} -6.5`} stroke="#241407" strokeWidth="2.6" strokeLinecap="round" />
                ))}
                <path d={`M${cx - 10} 154 C${cx - 4} 159 ${cx + 5} 159 ${cx + 10} 154`} fill="none" stroke={SKIN_DD} strokeWidth="1.8" opacity="0.55" />
              </g>
            );
          })}
          {/* nose, blush, lips */}
          <path d="M220 152 C217 161 216 166 220 168 C223.5 169.5 226 167.5 226 165" fill="none" stroke={SKIN_DD} strokeWidth="2.8" strokeLinecap="round" />
          <ellipse cx="218" cy="158" rx="3" ry="6" fill="#ffffff" opacity="0.35" transform="rotate(8 218 158)" />
          <ellipse cx="181" cy="168" rx="14.5" ry="8.5" fill={blush} opacity="0.72" transform="rotate(-8 181 168)" />
          <ellipse cx="259" cy="168" rx="14.5" ry="8.5" fill={blush} opacity="0.72" transform="rotate(8 259 168)" />
          <ellipse cx="184" cy="165" rx="7" ry="3.6" fill="#ffffff" opacity="0.4" transform="rotate(-8 184 165)" />
          <ellipse cx="256" cy="165" rx="7" ry="3.6" fill="#ffffff" opacity="0.4" transform="rotate(8 256 165)" />
          <path fill="url(#lip-grad)" d="M202 184 C209 175 216.5 178.5 220 182 C223.5 178.5 231 175 238 184 C232 196 208 196 202 184 Z" />
          <path d="M205 185 C213 189 227 189 235 185" fill="none" stroke={dk(lip, 0.4)} strokeWidth="1.8" opacity="0.65" />
          <ellipse cx="213" cy="188" rx="5.5" ry="2.4" fill="#ffffff" opacity="0.6" transform="rotate(-12 213 188)" />
          <g className={dancing ? 'animate-hair-bounce' : undefined}>
            <HairFront variant={hairVariant} p={hairP} s={hairS} />
          </g>
          {jewelry && (
            <Jewelry variant={jewelry.variant ?? 'studs'} p={jewelry.primary ?? '#f4ead8'} s={jewelry.secondary ?? '#d9c9a8'} a={jewelry.accent} />
          )}
          <Shoes variant={shoes?.variant ?? 'sneakers'} p={shoes?.primary ?? '#f26ba7'} s={shoes?.secondary ?? '#ffffff'} a={shoes?.accent} />
        </g>
        </g>
      </svg>

      {dancing && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {[
            { left: '14%', bottom: '34%', delay: '0s', size: 'text-3xl', color: 'text-pink-500' },
            { left: '80%', bottom: '40%', delay: '0.6s', size: 'text-4xl', color: 'text-purple-500' },
            { left: '24%', bottom: '58%', delay: '1.2s', size: 'text-2xl', color: 'text-gold-500' },
            { left: '70%', bottom: '62%', delay: '1.7s', size: 'text-3xl', color: 'text-pink-400' },
            { left: '46%', bottom: '72%', delay: '0.9s', size: 'text-2xl', color: 'text-purple-400' },
          ].map((n, i) => (
            <span key={i} className={`animate-note-float absolute font-display font-bold ${n.size} ${n.color}`} style={{ left: n.left, bottom: n.bottom, animationDelay: n.delay }}>
              {i % 2 ? '♫' : '♪'}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
