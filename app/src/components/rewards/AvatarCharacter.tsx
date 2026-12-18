/* ---------------------------------------------------------------------------
   Avatar Studio SAMPLE character — polished layered-SVG full-body avatar.
   3D-inspired stylized proportions (not stick/emoji): shaded skin, strand
   hair, expressive face, sleeved arms with hands, outfits, shoes, hats,
   backpack, poses, environments. Pure presentation: no data access, so
   coins / unlocks / loadout in Supabase are untouched by this sample.
--------------------------------------------------------------------------- */

export interface AvatarLook {
  skin: string;          // base skin tone hex
  hairStyle: string;     // waves | ponytail | curls | braids | bun | crop | buzz
  hairColor: string;
  hairColor2?: string;   // highlight / second tone
  eyeColor: string;
  lipColor: string;
  blush: boolean;
  freckles: boolean;
  glasses: boolean;
  outfit: string;        // hoodie | dress | gown | denim | varsity | rainbow
  outfitPrimary: string;
  outfitSecondary: string;
  outfitAccent: string;
  shoes: string;         // sneakers | flats | heels | glass | boots
  shoeColor: string;
  hat: string;           // none | cap | beanie | tiara | crown
  hatColor: string;
  backpack: string;      // none | color hex
  pose: string;          // stand | wave | peace | dance
  background: string;    // studio | sky | garden | stage | library
  teen: boolean;         // older-student proportions / styling
  motion: boolean;       // gentle idle sway (off = Calm & Clear / reduced)
}

export const DEFAULT_LOOK: AvatarLook = {
  skin: '#c68642', hairStyle: 'waves', hairColor: '#3a2417', hairColor2: '#6b4429',
  eyeColor: '#4a2f1d', lipColor: '#c65b74', blush: true, freckles: false, glasses: false,
  outfit: 'hoodie', outfitPrimary: '#26337f', outfitSecondary: '#f2f5fb', outfitAccent: '#d3a13d',
  shoes: 'sneakers', shoeColor: '#e05a7a', hat: 'none', hatColor: '#26337f',
  backpack: '#2ea6a0', pose: 'wave', background: 'studio', teen: false, motion: true,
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
const dk = (h: string, p = 0.22) => shade(h, -p);
const lt = (h: string, p = 0.3) => shade(h, p);

/* ------------------------------- background ------------------------------ */
function Background({ kind }: { kind: string }) {
  if (kind === 'sky') return (<g>
    <rect width="400" height="560" fill="url(#avSky)" />
    <circle cx="330" cy="78" r="34" fill="#ffd968" /><circle cx="330" cy="78" r="46" fill="#ffd968" opacity=".25" />
    {[[70, 90], [150, 60], [255, 120]].map(([x, y], i) => (
      <g key={i} fill="#ffffff" opacity=".92"><ellipse cx={x} cy={y} rx="42" ry="17" /><ellipse cx={x + 26} cy={y - 10} rx="30" ry="15" /><ellipse cx={x - 28} cy={y - 6} rx="26" ry="13" /></g>))}
    <path d="M0 470 Q110 420 220 462 T400 452 V560 H0 Z" fill="#7fc46a" />
    <path d="M0 505 Q140 468 400 500 V560 H0 Z" fill="#5da84e" />
  </g>);
  if (kind === 'garden') return (<g>
    <rect width="400" height="560" fill="url(#avGarden)" />
    <path d="M0 478 Q200 440 400 478 V560 H0 Z" fill="#69b457" />
    {[[36, 470, '#e05a7a'], [78, 500, '#f5b921'], [330, 486, '#8b4fa8'], [364, 516, '#e05a7a'], [52, 528, '#ffffff'], [306, 528, '#f2764f']].map(([x, y, c], i) => (
      <g key={i}><path d={`M${x} ${y} v26`} stroke="#3e7d33" strokeWidth="4" strokeLinecap="round" />
        {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Number(x) + 9 * Math.cos(a * Math.PI / 180)} cy={Number(y) + 9 * Math.sin(a * Math.PI / 180)} r="7" fill={String(c)} />)}
        <circle cx={x} cy={y} r="5" fill="#ffd968" /></g>))}
    <path d="M44 150 q14 -16 28 0 q-14 8 -28 0Z M330 118 q14 -16 28 0 q-14 8 -28 0Z" fill="#7b5ea7" opacity=".8" />
  </g>);
  if (kind === 'stage') return (<g>
    <rect width="400" height="560" fill="#1b1e3d" />
    <path d="M0 0 h64 q14 210 0 430 h-64Z M400 0 h-64 q-14 210 0 430 h64Z" fill="#7e2440" />
    <path d="M18 0 q10 210 0 420 M382 0 q-10 210 0 420" stroke="#5d1830" strokeWidth="10" fill="none" />
    <path d="M200 0 L96 470 h208Z" fill="#fff3cf" opacity=".16" />
    <ellipse cx="200" cy="492" rx="132" ry="30" fill="#ffe9a8" opacity=".28" />
    <rect y="486" width="400" height="74" fill="#3a2a4d" />
    {[[110, 90], [290, 70], [200, 48], [150, 150], [262, 140]].map(([x, y], i) => (
      <path key={i} transform={`translate(${x} ${y})`} fill="#ffe9a8" d="M0 -9 C1.3 -3 3 -1.3 9 0 C3 1.3 1.3 3 0 9 C-1.3 3 -3 1.3 -9 0 C-3 -1.3 -1.3 -3 0 -9Z" />))}
  </g>);
  if (kind === 'library') return (<g>
    <rect width="400" height="560" fill="#4a3428" />
    {[64, 168, 272].map((y) => (<g key={y}><rect x="18" y={y + 74} width="364" height="12" rx="3" fill="#6b4a34" />
      {Array.from({ length: 12 }).map((_, i) => (
        <rect key={i} x={30 + i * 30} y={y + (i % 3) * 4} width="22" height={74 - (i % 3) * 4} rx="3"
          fill={['#8b3a3a', '#26337f', '#2e6b4f', '#c58d22', '#5b3a6e', '#12707e'][(i + y) % 6]} />))}
    </g>))}
    <rect y="486" width="400" height="74" fill="#3a281e" />
    <ellipse cx="200" cy="498" rx="140" ry="26" fill="#c58d22" opacity=".22" />
  </g>);
  return (<g>{/* studio — navy/gold Valorship backdrop */}
    <rect width="400" height="560" fill="url(#avStudio)" />
    <circle cx="200" cy="252" r="168" fill="#ffffff" opacity=".07" />
    <circle cx="200" cy="252" r="128" fill="#ffffff" opacity=".06" />
    <path d="M200 92 l14 30 33 4 -24 23 6 33 -29 -16 -29 16 6 -33 -24 -23 33 -4Z" fill="#d3a13d" opacity=".18" />
    <ellipse cx="200" cy="500" rx="138" ry="28" fill="#000000" opacity=".22" />
    <ellipse cx="200" cy="494" rx="118" ry="22" fill="#d3a13d" opacity=".2" />
  </g>);
}

/* --------------------------------- hair ---------------------------------- */
function HairBack({ look }: { look: AvatarLook }) {
  const p = look.hairColor; const s = look.hairColor2 ?? lt(p, 0.35);
  switch (look.hairStyle) {
    case 'ponytail': return (<g>
      <path d="M248 78 C306 92 326 178 312 272 C306 318 288 346 276 336 C264 326 274 276 266 220 C259 170 244 116 248 78Z" fill={dk(p, .12)} />
      <path d="M244 82 C294 98 312 180 300 264 C295 302 284 328 275 320 C266 312 272 268 264 216 C257 168 240 120 244 82Z" fill={p} />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${256 + i * 8} ${112 + i * 8} C${288 + i * 3} ${170 + i * 6} ${288 + i * 2} ${244 + i * 4} ${278 + i * 2} ${308 - i * 5}`} fill="none" stroke={s} strokeWidth="3" strokeLinecap="round" opacity=".55" />)}
    </g>);
    case 'braids': return (<g>{[1, -1].map((side) => (
      <g key={side}>{[0, 1, 2, 3, 4, 5].map((i) => {
        const cx = 200 + side * (58 + (i % 2) * 8); const cy = 168 + i * 34;
        return (<g key={i}><ellipse cx={cx} cy={cy} rx="17" ry="21" fill={i % 2 ? s : p} transform={`rotate(${side * (i % 2 ? -18 : 18)} ${cx} ${cy})`} />
          <ellipse cx={cx - side * 4} cy={cy - 6} rx="7" ry="11" fill={lt(i % 2 ? s : p, .4)} opacity=".5" /></g>);
      })}<circle cx={200 + side * 58} cy={378} r="7" fill="#d3a13d" /></g>))}
    </g>);
    case 'curls': return (<g>
      {([[146, 130, 32], [138, 188, 34], [142, 248, 32], [152, 304, 28], [254, 130, 32], [262, 188, 34], [258, 248, 32], [248, 304, 28]] as const).map(([x, y, r], i) => (
        <g key={i}><circle cx={x} cy={y} r={r} fill={i % 2 ? dk(p, .08) : p} />
          <path d={`M${x - r * .55} ${y - r * .2} a${r * .55} ${r * .55} 0 0 1 ${r * .8} -${r * .45}`} fill="none" stroke={s} strokeWidth="4" strokeLinecap="round" opacity=".65" /></g>))}
    </g>);
    case 'waves': return (<g>
      <path d="M200 52 C138 52 118 112 126 186 C131 238 122 300 134 348 C140 372 162 368 166 344 C170 316 162 280 166 240 L234 240 C238 280 230 316 234 344 C238 368 260 372 266 348 C278 300 269 238 274 186 C282 112 262 52 200 52Z" fill={dk(p, .1)} />
      <path d="M200 58 C146 58 128 114 135 184 C140 232 132 292 142 338 C146 356 160 352 163 332 C167 304 160 272 164 236 L236 236 C240 272 233 304 237 332 C240 352 254 356 258 338 C268 292 260 232 265 184 C272 114 254 58 200 58Z" fill={p} />
      {[0, 1, 2].map((i) => (<g key={i} fill="none" stroke={s} strokeWidth="3.4" strokeLinecap="round" opacity=".5">
        <path d={`M${150 + i * 10} 120 C${142 + i * 8} 190 ${150 + i * 7} 262 ${146 + i * 8} 326`} />
        <path d={`M${250 - i * 10} 120 C${258 - i * 8} 190 ${250 - i * 7} 262 ${254 - i * 8} 326`} /></g>))}
    </g>);
    default: return null; // bun / crop / buzz drawn in front layer only
  }
}

function HairFront({ look }: { look: AvatarLook }) {
  const p = look.hairColor; const s = look.hairColor2 ?? lt(p, 0.35);
  const cap = <path d="M200 50 C156 50 138 84 140 122 C152 96 172 84 200 84 C228 84 248 96 260 122 C262 84 244 50 200 50Z" fill={p} />;
  switch (look.hairStyle) {
    case 'bun': return (<g><circle cx="200" cy="46" r="27" fill={p} />
      <path d="M182 38 a20 20 0 0 1 26 -12" fill="none" stroke={s} strokeWidth="4" strokeLinecap="round" opacity=".7" />{cap}
      <path d="M146 116 C142 150 146 176 154 192 L166 186 C160 162 160 138 164 118Z M254 116 C258 150 254 176 246 192 L234 186 C240 162 240 138 236 118Z" fill={dk(p, .08)} /></g>);
    case 'crop': return (<g>{cap}
      <path d="M140 118 C138 146 142 168 150 182 L162 176 C156 154 156 134 160 116Z M260 118 C262 146 258 168 250 182 L238 176 C244 154 244 134 240 116Z" fill={p} />
      <path d="M158 76 C178 62 222 62 242 76" fill="none" stroke={s} strokeWidth="5" strokeLinecap="round" opacity=".6" /></g>);
    case 'buzz': return <path d="M200 52 C160 52 142 82 143 116 C156 92 176 80 200 80 C224 80 244 92 257 116 C258 82 240 52 200 52Z" fill={p} opacity=".92" />;
    case 'ponytail': return (<g>{cap}<circle cx="246" cy="80" r="11" fill="#d3a13d" /><circle cx="242" cy="76" r="3.4" fill="#fff3cf" /></g>);
    case 'curls': return (<g>{([[162, 84, 27], [200, 70, 30], [238, 84, 27], [140, 116, 24], [260, 116, 24]] as const).map(([x, y, r], i) => (
      <g key={i}><circle cx={x} cy={y} r={r} fill={i % 2 ? dk(p, .06) : p} />
        <path d={`M${x - 13} ${y - 4} a14 14 0 0 1 20 -10`} fill="none" stroke={s} strokeWidth="4" strokeLinecap="round" opacity=".65" /></g>))}</g>);
    default: return (<g>{cap}
      <path d="M156 72 C176 58 224 58 244 72" fill="none" stroke={s} strokeWidth="5" strokeLinecap="round" opacity=".55" /></g>);
  }
}

/* ---------------------------------- hat ---------------------------------- */
function Hat({ look }: { look: AvatarLook }) {
  const c = look.hatColor;
  switch (look.hat) {
    case 'cap': return (<g><path d="M146 96 C150 58 250 58 254 96Z" fill={c} />
      <path d="M146 96 h108 q34 2 40 16 q-74 12 -148 0 q-6 -14 0 -16Z" fill={dk(c, .18)} />
      <path d="M200 62 v32 M168 68 q6 14 4 28 M232 68 q-6 14 -4 28" stroke={dk(c, .25)} strokeWidth="3" fill="none" opacity=".6" />
      <circle cx="200" cy="60" r="6" fill={dk(c, .2)} /></g>);
    case 'beanie': return (<g><path d="M144 100 C146 54 254 54 256 100Z" fill={c} />
      <rect x="140" y="92" width="120" height="22" rx="10" fill={dk(c, .16)} />
      {[158, 178, 198, 218, 238].map((x) => <path key={x} d={`M${x} 96 v14`} stroke={lt(c, .3)} strokeWidth="3.4" strokeLinecap="round" opacity=".7" />)}
      <circle cx="200" cy="50" r="13" fill={lt(c, .45)} /></g>);
    case 'tiara': return (<g><path d="M158 92 Q200 58 242 92 L234 76 L218 92 L200 64 L182 92 L166 76Z" fill="#d3a13d" />
      <circle cx="200" cy="80" r="6" fill="#bfe3f2" /><circle cx="176" cy="86" r="4" fill="#f6c8d8" /><circle cx="224" cy="86" r="4" fill="#f6c8d8" /></g>);
    case 'crown': return (<g><path d="M152 96 L146 48 L178 74 L200 38 L222 74 L254 48 L248 96Z" fill="#d3a13d" />
      <rect x="152" y="88" width="96" height="13" rx="5" fill={dk('#d3a13d', .15)} />
      <circle cx="200" cy="80" r="7" fill="#c0392b" /><circle cx="172" cy="84" r="5" fill="#26337f" /><circle cx="228" cy="84" r="5" fill="#2ea6a0" /></g>);
    default: return null;
  }
}

/* --------------------------------- shoes --------------------------------- */
function Shoe({ x, look, flip = false }: { x: number; look: AvatarLook; flip?: boolean }) {
  const c = look.shoeColor;
  const g = (inner: React.ReactNode) => (
    <g transform={`translate(${x} 486) ${flip ? 'scale(-1 1)' : ''}`}>{inner}</g>);
  switch (look.shoes) {
    case 'flats': return g(<g><path d="M-16 8 C-16 -4 -4 -10 8 -8 L30 2 C38 6 38 14 30 15 L-8 15 C-14 15 -16 12 -16 8Z" fill={c} />
      <circle cx="12" cy="-6" r="5" fill={lt(c, .4)} /></g>);
    case 'heels': return g(<g><path d="M-14 -12 C-2 -14 14 -6 30 4 C38 9 36 15 28 15 L2 15 L-2 2 L-8 15 h-7 L-13 -4Z" fill={c} />
      <path d="M-10 -10 C2 -8 16 -2 28 5" stroke={lt(c, .45)} strokeWidth="3" fill="none" opacity=".8" /></g>);
    case 'glass': return g(<g><path d="M-15 6 C-14 -6 -2 -11 10 -8 L30 2 C38 6 37 14 29 15 L-7 15 C-13 15 -15 11 -15 6Z" fill="#bfe3f2" opacity=".85" stroke="#ffffff" strokeWidth="2" />
      <path d="M-4 -4 l4 8 M8 -6 l4 9" stroke="#ffffff" strokeWidth="2.4" opacity=".9" /></g>);
    case 'boots': return g(<g><path d="M-15 -34 h30 v30 l17 8 c7 3 6 11 -2 11 h-45Z" fill={c} />
      <rect x="-15" y="-34" width="30" height="9" fill={dk(c, .2)} /><rect x="-15" y="9" width="47" height="7" fill={dk(c, .3)} /></g>);
    default: return g(<g>{/* sneakers */}
      <path d="M-16 4 C-16 -8 -4 -14 8 -11 L29 0 C38 5 38 14 29 15 L-9 15 C-14 15 -16 10 -16 4Z" fill={c} />
      <path d="M-16 9 h52 v6 h-52Z" fill="#ffffff" />
      <path d="M2 -9 l7 6 M10 -7 l7 6" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" /></g>);
  }
}

/* -------------------------------- character ------------------------------ */
export default function AvatarCharacter({ look }: { look: AvatarLook }) {
  const skin = look.skin; const skinL = lt(skin, .16); const skinD = dk(skin, .16);
  const P = look.outfitPrimary; const S = look.outfitSecondary; const A = look.outfitAccent;
  const dress = look.outfit === 'dress' || look.outfit === 'gown' || look.outfit === 'rainbow';
  const skirt = look.outfit === 'denim';
  const armPose: Record<string, [number, number]> = {
    stand: [10, -10], wave: [12, -148], peace: [12, -128], dance: [-128, -148],
  };
  const [armL, armR] = armPose[look.pose] ?? armPose.stand;
  const headScale = look.teen ? 0.94 : 1.04;

  const arm = (side: 1 | -1, rot: number) => (
    <g transform={`rotate(${rot} ${200 + side * 52} 238)`}>
      {/* sleeve + forearm + hand */}
      <path d={`M${200 + side * 40} 224 q${side * 26} 6 ${side * 30} 34 l${-side * 6} 34 q${-side * 20} 4 ${-side * 26} -8 q${-side * 8} -34 ${side * 2} -60Z`} fill={dress ? skin : P} />
      {!dress && <path d={`M${200 + side * 44} 282 q${side * 12} 6 ${side * 20} 2 l${-side * 2} 16 q${-side * 14} 2 ${-side * 20} -6Z`} fill={dk(P, .18)} />}
      <path d={`M${200 + side * 46} ${dress ? 252 : 296} q${side * 14} 4 ${side * 16} 26 q${side * 2} 30 ${-side * 4} 48 q${-side * 12} 6 ${-side * 18} -4 q${-side * 6} -40 ${side * 6} -70Z`} fill={skin} />
      <ellipse cx={200 + side * 52} cy={dress ? 382 : 374} rx="13" ry="16" fill={skin} />
      <path d={`M${200 + side * 44} ${dress ? 384 : 376} q${side * 8} 8 ${side * 16} 2`} stroke={skinD} strokeWidth="2.4" fill="none" opacity=".7" />
      {look.pose === 'peace' && side === 1 && (
        <path d="M246 356 l-4 -20 M256 356 l6 -19" stroke={skin} strokeWidth="7" strokeLinecap="round" />)}
    </g>
  );

  return (
    <svg viewBox="0 0 400 560" className="h-full w-full" role="img"
      aria-label="Avatar preview" style={look.motion ? undefined : undefined}>
      <defs>
        <linearGradient id="avStudio" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2b3a6e" /><stop offset=".62" stopColor="#1c2750" /><stop offset="1" stopColor="#141c3c" />
        </linearGradient>
        <linearGradient id="avSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd0f2" /><stop offset="1" stopColor="#e8f7ff" />
        </linearGradient>
        <linearGradient id="avGarden" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bfe8c8" /><stop offset="1" stopColor="#eef9e6" />
        </linearGradient>
        <linearGradient id="avSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skinL} /><stop offset="1" stopColor={skin} />
        </linearGradient>
        <linearGradient id="avOutfit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={lt(P, .14)} /><stop offset="1" stopColor={dk(P, .12)} />
        </linearGradient>
        <linearGradient id="avRainbow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e05a7a" /><stop offset=".35" stopColor="#f5b921" />
          <stop offset=".65" stopColor="#2ea6a0" /><stop offset="1" stopColor="#7b5ea7" />
        </linearGradient>
      </defs>

      <Background kind={look.background} />

      <g className={look.motion ? 'avatar-idle' : undefined} style={{ transformOrigin: '200px 500px' }}>
        {/* backpack behind body */}
        {look.backpack !== 'none' && (<g>
          <rect x="118" y="238" width="164" height="150" rx="42" fill={dk(look.backpack, .12)} />
          <rect x="132" y="300" width="136" height="74" rx="30" fill={look.backpack} />
          <path d="M168 238 q32 -26 64 0" fill="none" stroke={dk(look.backpack, .25)} strokeWidth="12" />
        </g>)}

        <HairBack look={look} />

        {/* legs */}
        {dress ? (<g>
          <path d="M176 392 q-4 52 -2 84 h24 q2 -40 4 -78Z M224 392 q4 52 2 84 h-24 q-2 -40 -4 -78Z" fill="url(#avSkin)" />
        </g>) : (<g>
          <path d="M158 348 h40 l-3 128 h-34Z M202 348 h40 l3 128 h-34Z" fill={look.outfit === 'varsity' ? '#2b2f3a' : '#3d5a99'} />
          <path d="M158 348 h40 l-1 20 h-38Z M202 348 h40 l1 20 h-38Z" fill={dk(look.outfit === 'varsity' ? '#2b2f3a' : '#3d5a99', .2)} />
          <path d="M161 462 h34 M205 462 h34" stroke="#ffffff" strokeWidth="3" opacity=".35" />
        </g>)}

        <Shoe x={178} look={look} flip />
        <Shoe x={222} look={look} />

        {/* torso / outfit */}
        {look.outfit === 'gown' && (<g>
          <path d="M162 226 q38 -16 76 0 l14 66 q26 92 34 142 q-86 22 -172 0 q8 -50 34 -142Z" fill="url(#avOutfit)" />
          <path d="M162 226 q38 -16 76 0 l6 30 q-44 14 -88 0Z" fill={dk(P, .15)} />
          {[[176, 330], [214, 368], [188, 404], [232, 322], [200, 292]].map(([x, y], i) => (
            <path key={i} transform={`translate(${x} ${y}) scale(.8)`} fill={A} d="M0 -9 C1.3 -3 3 -1.3 9 0 C3 1.3 1.3 3 0 9 C-1.3 3 -3 1.3 -9 0 C-3 -1.3 -1.3 -3 0 -9Z" />))}
          <path d="M156 292 q44 16 88 0 l4 18 q-48 16 -96 0Z" fill={A} />
        </g>)}
        {(look.outfit === 'dress' || look.outfit === 'rainbow') && (<g>
          <path d="M164 224 q36 -15 72 0 l10 58 q22 62 30 108 q-76 20 -152 0 q8 -46 30 -108Z"
            fill={look.outfit === 'rainbow' ? 'url(#avRainbow)' : 'url(#avOutfit)'} />
          <path d="M154 282 q46 16 92 0 l4 17 q-50 17 -100 0Z" fill={A} />
          <path d="M176 226 q24 18 48 0 l-4 20 q-20 12 -40 0Z" fill={S} />
          <circle cx="200" cy="262" r="8" fill={A} />
        </g>)}
        {skirt && (<g>
          <path d="M160 222 q40 -16 80 0 l8 84 h-96Z" fill={S} />
          <path d="M160 222 q40 -16 80 0 l3 34 q-43 14 -86 0Z" fill="url(#avOutfit)" />
          <path d="M172 268 h56 M176 286 h48" stroke={A} strokeWidth="6" strokeLinecap="round" />
          <path d="M152 306 h96 l14 78 q-62 16 -124 0Z" fill={P} />
          <path d="M152 306 h96 l3 18 h-102Z" fill={dk(P, .2)} />
          <path d="M178 330 l-6 48 M222 330 l6 48" stroke={dk(P, .3)} strokeWidth="3.4" opacity=".7" />
        </g>)}
        {(look.outfit === 'hoodie' || look.outfit === 'varsity') && (<g>
          <path d="M156 224 q44 -18 88 0 l10 128 h-108Z" fill="url(#avOutfit)" />
          {look.outfit === 'hoodie' ? (<g>
            <path d="M172 220 q28 22 56 0 l-6 30 q-22 14 -44 0Z" fill={dk(P, .18)} />
            <path d="M188 252 v26 M212 252 v26" stroke={S} strokeWidth="5" strokeLinecap="round" />
            <circle cx="188" cy="282" r="4.4" fill={A} /><circle cx="212" cy="282" r="4.4" fill={A} />
            <path d="M168 312 h64 l-8 38 h-48Z" fill={dk(P, .14)} />
            <path d="M200 268 l7 15 16 2 -12 11 3 16 -14 -8 -14 8 3 -16 -12 -11 16 -2Z" fill={A} />
          </g>) : (<g>
            <path d="M196 214 h8 v138 h-8Z" fill={S} />
            <path d="M164 226 l30 26 M236 226 l-30 26" stroke={S} strokeWidth="9" />
            <text x="176" y="300" fontSize="44" fontWeight="800" fill={A} fontFamily="Georgia, serif">V</text>
            <path d="M146 332 h108 v20 h-108Z" fill={dk(P, .2)} />
          </g>)}
        </g>)}

        {/* backpack straps */}
        {look.backpack !== 'none' && (<g fill="none" stroke={look.backpack} strokeWidth="13">
          <path d="M166 228 q-8 60 2 118" /><path d="M234 228 q8 60 -2 118" /></g>)}

        {arm(-1, armL)}
        {arm(1, armR)}

        {/* neck + head */}
        <g transform={`translate(200 150) scale(${headScale}) translate(-200 -150)`}>
          <path d="M184 196 h32 v34 q-16 12 -32 0Z" fill={skinD} />
          <ellipse cx="141" cy="142" rx="12" ry="17" fill={skin} />
          <ellipse cx="259" cy="142" rx="12" ry="17" fill={skin} />
          <path d="M200 56 C248 56 262 98 258 140 C254 184 232 214 200 214 C168 214 146 184 142 140 C138 98 152 56 200 56Z" fill="url(#avSkin)" />
          <ellipse cx="172" cy="104" rx="34" ry="42" fill="#ffffff" opacity=".14" />
          {/* brows / eyes */}
          <path d="M158 122 q15 -9 30 -2 M212 120 q15 -7 30 2" stroke={dk(look.hairColor, .1)} strokeWidth="5" fill="none" strokeLinecap="round" />
          {[173, 227].map((cx) => (<g key={cx}>
            <ellipse cx={cx} cy="140" rx="15" ry="16" fill="#ffffff" />
            <circle cx={cx} cy="141" r="9.5" fill={look.eyeColor} />
            <circle cx={cx} cy="141" r="4.6" fill="#1c1410" />
            <circle cx={cx - 3.4} cy="136" r="3" fill="#ffffff" />
            <path d={`M${cx - 15} 138 q15 -15 30 0`} stroke="#2a1c14" strokeWidth="4.4" fill="none" strokeLinecap="round" />
            <path d={`M${cx + (cx < 200 ? -14 : 14)} 134 l${cx < 200 ? -7 : 7} -5`} stroke="#2a1c14" strokeWidth="3.6" strokeLinecap="round" />
          </g>))}
          <path d="M200 146 q5 16 -2 24 q5 5 11 1" stroke={skinD} strokeWidth="3.6" fill="none" strokeLinecap="round" />
          {look.blush && (<g fill="#f29bb4" opacity=".55">
            <ellipse cx="160" cy="170" rx="15" ry="9" /><ellipse cx="240" cy="170" rx="15" ry="9" /></g>)}
          {look.freckles && (<g fill={dk(skin, .38)} opacity=".75">
            {[[168, 164], [180, 170], [192, 166], [208, 166], [220, 170], [232, 164]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="2.3" />)}</g>)}
          <path d="M180 188 q20 15 40 0 q-6 17 -20 17 q-14 0 -20 -17Z" fill={look.lipColor} />
          <path d="M186 191 q14 8 28 0" stroke="#ffffff" strokeWidth="3.4" fill="none" opacity=".85" strokeLinecap="round" />
          {look.glasses && (<g fill="none" stroke="#26337f" strokeWidth="5">
            <rect x="152" y="122" width="42" height="36" rx="13" /><rect x="206" y="122" width="42" height="36" rx="13" />
            <path d="M194 136 h12 M152 132 l-12 -6 M248 132 l12 -6" /></g>)}
          <HairFront look={look} />
          <Hat look={look} />
        </g>
      </g>
      <style>{`.avatar-idle{animation:avatarIdle 3.6s ease-in-out infinite}
        @keyframes avatarIdle{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
        @media (prefers-reduced-motion: reduce){.avatar-idle{animation:none}}`}</style>
    </svg>
  );
}
