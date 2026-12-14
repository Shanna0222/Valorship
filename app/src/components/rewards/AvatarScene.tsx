import type { RewardItem } from '../../lib/types';

/* ---------------------------------------------------------------------------
   Avatar Studio scene: a cute stylized girl on a vanity stage, drawn
   entirely in inline SVG. Hair, makeup, outfit, jewelry, and shoes all
   follow the student's equipped items; the Dance button sets her moving.
--------------------------------------------------------------------------- */

export type EquippedMap = Partial<Record<string, RewardItem>>;

const SKIN = '#f6c9a0';
const SKIN_SHADE = '#e8ab7d';

function Sparkle({ x, y, s = 1, delay = '0s', fill = '#ecd39c' }: { x: number; y: number; s?: number; delay?: string; fill?: string }) {
  return (
    <path
      className="animate-sparkle"
      style={{ animationDelay: delay }}
      transform={`translate(${x} ${y}) scale(${s})`}
      fill={fill}
      d="M0 -9 C1.2 -3 3 -1.2 9 0 C3 1.2 1.2 3 0 9 C-1.2 3 -3 1.2 -9 0 C-3 -1.2 -1.2 -3 0 -9 Z"
    />
  );
}

function HairBack({ variant, primary, secondary }: { variant: string; primary: string; secondary: string }) {
  if (variant === 'ponytail') {
    return (
      <g>
        <path fill={primary} d="M238 78 C286 92 296 170 282 252 C276 286 262 306 250 300 C238 294 246 250 240 200 C236 160 232 110 238 78 Z" />
        <path fill={secondary} opacity="0.55" d="M256 108 C276 140 278 210 266 272 C274 204 268 146 256 108 Z" />
      </g>
    );
  }
  if (variant === 'braids') {
    return (
      <g fill={primary}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i}>
            <ellipse cx={140 - (i % 2) * 7} cy={150 + i * 34} rx="17" ry="21" transform={`rotate(${i % 2 ? 18 : -18} ${140 - (i % 2) * 7} ${150 + i * 34})`} />
            <ellipse cx={260 + (i % 2) * 7} cy={150 + i * 34} rx="17" ry="21" transform={`rotate(${i % 2 ? -18 : 18} ${260 + (i % 2) * 7} ${150 + i * 34})`} />
          </g>
        ))}
        <path fill={secondary} d="M132 340 l10 26 8 -24 Z M268 340 l-10 26 -8 -24 Z" />
        <circle cx="141" cy="342" r="6" fill="#ecd39c" />
        <circle cx="259" cy="342" r="6" fill="#ecd39c" />
      </g>
    );
  }
  if (variant === 'curls') {
    const curls: [number, number, number][] = [
      [146, 120, 30], [138, 168, 32], [142, 218, 30], [150, 266, 27],
      [254, 120, 30], [262, 168, 32], [258, 218, 30], [250, 266, 27],
      [168, 88, 30], [200, 78, 32], [232, 88, 30],
    ];
    return (
      <g>
        {curls.map(([cx, cy, r], i) => (
          <circle key={i} cx={cx} cy={cy} r={r} fill={i % 2 ? secondary : primary} />
        ))}
        {curls.map(([cx, cy], i) => (
          <path key={`s${i}`} d={`M${cx - 12} ${cy} a12 12 0 1 1 12 12`} fill="none" stroke={primary} strokeWidth="3.5" strokeLinecap="round" opacity="0.65" />
        ))}
      </g>
    );
  }
  // waves (default)
  return (
    <g>
      <path
        fill={primary}
        d="M200 52 C138 52 122 116 128 178 C132 224 122 268 134 312 C140 334 160 336 166 316 C172 296 164 260 168 226 L232 226 C236 260 228 296 234 316 C240 336 260 334 266 312 C278 268 268 224 272 178 C278 116 262 52 200 52 Z"
      />
      <path fill={secondary} opacity="0.5" d="M150 96 C140 150 146 220 140 286 C152 220 148 150 160 104 Z M250 96 C260 150 254 220 260 286 C248 220 252 150 240 104 Z" />
    </g>
  );
}

function HairFront({ variant, primary, secondary }: { variant: string; primary: string; secondary: string }) {
  if (variant === 'curls') {
    return (
      <g fill={primary}>
        <circle cx="162" cy="96" r="24" />
        <circle cx="200" cy="84" r="26" />
        <circle cx="238" cy="96" r="24" />
        <circle cx="180" cy="102" r="18" fill={secondary} />
        <circle cx="222" cy="102" r="18" fill={secondary} />
      </g>
    );
  }
  if (variant === 'ponytail') {
    return (
      <g>
        <path fill={primary} d="M146 128 C142 74 170 50 200 50 C232 50 258 76 254 128 C240 96 224 84 200 84 C176 84 158 98 146 128 Z" />
        <circle cx="242" cy="72" r="11" fill="#d3a13d" />
        <circle cx="242" cy="72" r="5" fill="#ecd39c" />
      </g>
    );
  }
  // waves + braids share a swept fringe
  return (
    <g>
      <path fill={primary} d="M144 140 C138 78 166 48 200 48 C234 48 262 78 256 140 C248 104 232 88 214 84 C226 96 230 106 231 118 C218 96 196 86 176 94 C158 101 148 118 144 140 Z" />
      <path fill={secondary} opacity="0.55" d="M162 76 C182 60 220 60 240 78 C218 66 184 66 162 76 Z" />
    </g>
  );
}

function Outfit({ variant, primary, secondary, accent }: { variant: string; primary: string; secondary: string; accent: string }) {
  if (variant === 'gown') {
    return (
      <g>
        <path fill={primary} d="M168 222 C158 300 140 368 124 430 L276 430 C260 368 242 300 232 222 C218 234 182 234 168 222 Z" />
        <path fill={secondary} opacity="0.45" d="M186 240 C180 310 172 372 166 430 L196 430 C194 366 192 300 194 242 Z" />
        <path fill={primary} d="M166 196 C178 186 222 186 234 196 L232 226 C218 236 182 236 168 226 Z" />
        <path fill={accent} d="M166 218 C184 228 216 228 234 218 L233 230 C216 240 184 240 167 230 Z" />
        {[[168, 300], [214, 338], [186, 386], [238, 292], [150, 368], [228, 402]].map(([x, y], i) => (
          <Sparkle key={i} x={x} y={y} s={0.75} delay={`${i * 0.3}s`} />
        ))}
      </g>
    );
  }
  if (variant === 'rainbow') {
    const bands = ['#e05a7a', '#f2764f', '#f5b921', '#57b25e', '#2ea6a0', '#3d5a99', '#7b5ea7'];
    return (
      <g>
        <path fill={primary} d="M166 196 C178 186 222 186 234 196 L230 244 L170 244 Z" />
        <path fill="#ffffff" opacity="0.85" d="M182 192 C192 200 208 200 218 192 L216 206 C206 212 194 212 184 206 Z" />
        {bands.map((color, i) => (
          <path
            key={color}
            fill={color}
            d={`M${170 - i * 5} ${244 + i * 17} L${230 + i * 5} ${244 + i * 17} L${234 + i * 5} ${261 + i * 17} L${166 - i * 5} ${261 + i * 17} Z`}
          />
        ))}
        <circle cx="200" cy="222" r="10" fill={accent} />
        <Sparkle x={200} y={222} s={0.8} fill="#ffffff" />
      </g>
    );
  }
  if (variant === 'dress') {
    return (
      <g>
        <path fill={primary} d="M168 196 C180 186 220 186 232 196 L226 248 C248 292 262 330 268 362 C230 378 170 378 132 362 C138 330 152 292 174 248 Z" />
        <path fill={secondary} d="M174 248 L226 248 L232 264 L168 264 Z" />
        <path fill={accent} d="M168 240 C186 248 214 248 232 240 L230 254 C214 261 186 261 170 254 Z" />
        {[[172, 300], [216, 318], [192, 344], [238, 296]].map(([x, y], i) => (
          <g key={i} transform={`translate(${x} ${y})`}>
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-7" rx="4.5" ry="7" fill="#ffffff" opacity="0.9" transform={`rotate(${a})`} />
            ))}
            <circle r="3.6" fill={accent} />
          </g>
        ))}
      </g>
    );
  }
  // skirt + jacket (default)
  return (
    <g>
      <path fill={accent} d="M170 252 L230 252 C246 292 256 322 260 348 C224 362 176 362 140 348 C144 322 154 292 170 252 Z" />
      <path fill="#ffffff" opacity="0.35" d="M186 256 C182 292 180 322 182 352 L196 354 C194 320 194 288 196 256 Z" />
      <path fill={secondary} d="M172 196 L228 196 L226 256 L174 256 Z" />
      {[210, 224, 238].map((y) => (
        <rect key={y} x="174" y={y} width="52" height="6" fill={accent} opacity="0.75" />
      ))}
      <path fill={primary} d="M166 194 C158 216 156 238 160 258 L182 258 C180 234 182 212 188 198 C180 192 172 191 166 194 Z" />
      <path fill={primary} d="M234 194 C242 216 244 238 240 258 L218 258 C220 234 218 212 212 198 C220 192 228 191 234 194 Z" />
      <circle cx="170" cy="216" r="3" fill="#ecd39c" />
      <circle cx="230" cy="216" r="3" fill="#ecd39c" />
    </g>
  );
}

function Shoes({ variant, primary, secondary }: { variant: string; primary: string; secondary: string }) {
  const shoe = (cx: number, flip: boolean) => {
    const dir = flip ? -1 : 1;
    if (variant === 'heels' || variant === 'glass') {
      return (
        <g key={cx}>
          <path fill={primary} opacity={variant === 'glass' ? 0.75 : 1} d={`M${cx - 13} 428 C${cx - 4} 416 ${cx + 10 * dir} 414 ${cx + 17 * dir} 424 L${cx + 17 * dir} 432 L${cx - 8} 432 L${cx - 10} 444 L${cx - 15} 444 Z`} />
          <path fill={secondary} d={`M${cx + 2} 418 l3.5 6 6.5.8 -4.8 4.4 1.4 6.4 -5.8 -3.3 -5.7 3.3 1.4 -6.4 -4.8 -4.4 6.5 -.8 Z`} />
        </g>
      );
    }
    if (variant === 'flats') {
      return (
        <g key={cx}>
          <path fill={primary} d={`M${cx - 14} 434 C${cx - 12} 420 ${cx + 8 * dir} 416 ${cx + 17 * dir} 426 C${cx + 19 * dir} 432 ${cx + 14 * dir} 436 ${cx + 6 * dir} 436 L${cx - 8} 436 C${cx - 12} 436 ${cx - 14} 436 ${cx - 14} 434 Z`} />
          <circle cx={cx + 8 * dir} cy="421" r="4.5" fill={secondary} />
          <circle cx={cx + 8 * dir} cy="421" r="2" fill="#fff" />
        </g>
      );
    }
    // sneakers (default)
    return (
      <g key={cx}>
        <path fill={primary} d={`M${cx - 14} 436 L${cx - 12} 418 C${cx - 4} 412 ${cx + 8 * dir} 414 ${cx + 16 * dir} 424 C${cx + 20 * dir} 430 ${cx + 18 * dir} 436 ${cx + 12 * dir} 436 Z`} />
        <rect x={cx - 15} y="434" width="36" height="7" rx="3.5" fill="#ffffff" transform={flip ? `translate(${-6} 0)` : undefined} />
        {[0, 1, 2].map((i) => (
          <path key={i} stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" d={`M${cx - 6 + i * 6 * dir} ${420 + i * 3} l${7 * dir} 3`} />
        ))}
      </g>
    );
  };
  return (
    <g>
      {shoe(176, false)}
      {shoe(224, true)}
    </g>
  );
}

function Jewelry({ variant, primary, secondary, accent }: { variant: string; primary: string; secondary: string; accent?: string }) {
  return (
    <g>
      {(variant === 'studs' || variant === 'heart') && (
        <g>
          <circle cx="143" cy="152" r="5.5" fill={primary} stroke={secondary} strokeWidth="1.4" />
          <circle cx="257" cy="152" r="5.5" fill={primary} stroke={secondary} strokeWidth="1.4" />
        </g>
      )}
      {variant === 'heart' && (
        <g>
          <path d="M172 196 C184 216 216 216 228 196" fill="none" stroke={primary} strokeWidth="2.4" strokeDasharray="1 4" strokeLinecap="round" />
          <path fill={primary} d="M200 232 C192 222 180 226 180 216 C180 208 190 205 200 214 C210 205 220 208 220 216 C220 226 208 222 200 232 Z" transform="translate(0 -6)" />
          <circle cx="193" cy="211" r="2.6" fill="#fff" opacity="0.75" />
        </g>
      )}
      {variant === 'tiara' && (
        <g>
          <path fill={accent ?? '#d3a13d'} d="M158 92 C176 74 224 74 242 92 L238 100 C222 86 178 86 162 100 Z" />
          <path fill={primary} d="M200 52 L212 78 L188 78 Z" />
          <path fill={primary} opacity="0.8" d="M172 64 L182 84 L162 84 Z M228 64 L238 84 L218 84 Z" />
          <circle cx="200" cy="70" r="5" fill="#ffffff" />
          <Sparkle x={200} y={56} s={0.9} fill="#ffffff" />
          <Sparkle x={168} y={72} s={0.6} delay="0.5s" fill="#ffffff" />
          <Sparkle x={234} y={72} s={0.6} delay="1s" fill="#ffffff" />
        </g>
      )}
      {variant === 'crown' && (
        <g>
          <path fill={primary} d="M156 96 L152 56 L180 78 L200 44 L220 78 L248 56 L244 96 C224 86 176 86 156 96 Z" />
          <path fill={secondary} d="M158 88 C180 79 220 79 242 88 L241 96 C220 87 180 87 159 96 Z" />
          <circle cx="200" cy="76" r="6" fill={accent ?? '#c0392b'} />
          <circle cx="172" cy="82" r="4.5" fill="#2ea6a0" />
          <circle cx="228" cy="82" r="4.5" fill="#7b5ea7" />
          <circle cx="152" cy="52" r="5" fill={secondary} />
          <circle cx="200" cy="40" r="6" fill={secondary} />
          <circle cx="248" cy="52" r="5" fill={secondary} />
          <Sparkle x={200} y={34} delay="0.2s" />
        </g>
      )}
    </g>
  );
}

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
  const hairPrimary = hair?.primary ?? '#7a4a28';
  const hairSecondary = hair?.secondary ?? '#a06a3c';
  const hairVariant = hair?.variant ?? 'waves';
  const outfitVariant = outfit?.variant ?? 'skirt';

  const bodyAnim = !dancing
    ? undefined
    : danceVariant === 'twirl'
      ? 'dance-twirl 1.55s ease-in-out infinite'
      : danceVariant === 'spin'
        ? 'dance-spin 1.55s ease-in-out infinite'
        : danceVariant === 'wave'
          ? 'dance-sway 1.03s ease-in-out infinite'
          : 'dance-bounce 1.03s ease-in-out infinite';
  const armL = !dancing
    ? undefined
    : danceVariant === 'wave' || danceVariant === 'spin'
      ? 'arm-wave-l 1.03s ease-in-out infinite'
      : 'arm-clap-l 0.52s ease-in-out infinite';
  const armR = !dancing
    ? undefined
    : danceVariant === 'wave' || danceVariant === 'spin'
      ? 'arm-wave-r 1.03s ease-in-out infinite'
      : 'arm-clap-r 0.52s ease-in-out infinite';

  return (
    <div className="relative">
      <svg viewBox="0 0 400 480" className="h-auto w-full" role="img" aria-label={`${studentName}'s avatar in the Avatar Studio`}>
        <defs>
          <linearGradient id="studio-wall" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fbe3ee" />
            <stop offset="0.55" stopColor="#f3d7ec" />
            <stop offset="1" stopColor="#e2d4f5" />
          </linearGradient>
          <linearGradient id="studio-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#d9b8e6" />
            <stop offset="1" stopColor="#b48fd6" />
          </linearGradient>
          <radialGradient id="mirror-glow" cx="0.5" cy="0.42" r="0.75">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset="0.7" stopColor="#fdeef4" />
            <stop offset="1" stopColor="#f3d7ec" />
          </radialGradient>
          <linearGradient id="curtain" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8e2a52" />
            <stop offset="0.5" stopColor="#c2437c" />
            <stop offset="1" stopColor="#8e2a52" />
          </linearGradient>
        </defs>

        <rect width="400" height="480" fill="url(#studio-wall)" />
        {/* Vanity mirror arch with bulbs */}
        <path d="M70 452 L70 190 C70 96 128 36 200 36 C272 36 330 96 330 190 L330 452 Z" fill="url(#mirror-glow)" stroke="#d3a13d" strokeWidth="5" />
        <path d="M86 452 L86 194 C86 108 136 52 200 52 C264 52 314 108 314 194 L314 452" fill="none" stroke="#ecd39c" strokeWidth="2.5" />
        {Array.from({ length: 13 }, (_, i) => {
          const angle = Math.PI - (i / 12) * Math.PI;
          const x = 200 + Math.cos(angle) * 128;
          const y = 196 - Math.sin(angle) * 150;
          return (
            <g key={i}>
              <circle cx={x} cy={y} r="10" fill="#f6ead0" opacity="0.55" />
              <circle cx={x} cy={y} r="5.5" fill={dancing && i % 2 ? '#f26ba7' : '#ffe9a8'} stroke="#d3a13d" strokeWidth="1.2" />
            </g>
          );
        })}
        {/* Bunting */}
        <path d="M16 34 C120 66 280 66 384 34" fill="none" stroke="#a8741a" strokeWidth="2" />
        {['#e05a7a', '#f5b921', '#2ea6a0', '#7b5ea7', '#f2764f', '#e05a7a', '#f5b921'].map((c, i) => {
          const x = 52 + i * 50;
          const y = 44 + Math.sin((i / 6) * Math.PI) * 14;
          return <path key={i} fill={c} d={`M${x - 13} ${y} L${x + 13} ${y} L${x} ${y + 24} Z`} />;
        })}
        {/* Curtains */}
        <path fill="url(#curtain)" d="M0 0 L52 0 C40 120 44 300 30 452 L0 452 Z" />
        <path fill="url(#curtain)" d="M400 0 L348 0 C360 120 356 300 370 452 L400 452 Z" />
        <rect x="0" y="0" width="400" height="14" fill="#6e1f3f" />
        {/* Floor + rug */}
        <rect x="0" y="438" width="400" height="42" fill="url(#studio-floor)" />
        <ellipse cx="200" cy="452" rx="118" ry="17" fill="#f26ba7" opacity="0.5" />
        <ellipse cx="200" cy="452" rx="88" ry="12" fill="#f9b8d4" opacity="0.65" />
        <Sparkle x={104} y={150} delay="0.4s" />
        <Sparkle x={300} y={120} s={0.8} delay="1.1s" />
        <Sparkle x={316} y={300} s={0.7} delay="0.8s" fill="#f9b8d4" />
        <Sparkle x={88} y={322} s={0.65} delay="1.5s" fill="#f9b8d4" />

        {/* Avatar */}
        <g className="dance-part" style={{ animation: bodyAnim, transformOrigin: '50% 92%' }}>
          <HairBack variant={hairVariant} primary={hairPrimary} secondary={hairSecondary} />
          {/* Legs */}
          <path fill={SKIN} d="M172 340 L168 424 C168 432 184 432 185 424 L190 348 Z" />
          <path fill={SKIN} d="M228 340 L232 424 C232 432 216 432 215 424 L210 348 Z" />
          <path fill={SKIN_SHADE} opacity="0.5" d="M184 356 L182 420 L188 420 L190 356 Z M216 356 L218 420 L212 420 L210 356 Z" />
          {/* Arms (behind outfit sleeves at shoulder) */}
          <g className="dance-part" style={{ animation: armL, transformOrigin: '82% 6%' }}>
            <path fill={SKIN} d="M168 202 C146 224 134 258 132 292 C131 304 146 306 150 294 C156 264 164 238 178 218 Z" />
            <circle cx="141" cy="298" r="10" fill={SKIN} />
          </g>
          <g className="dance-part" style={{ animation: armR, transformOrigin: '18% 6%' }}>
            <path fill={SKIN} d="M232 202 C254 224 266 258 268 292 C269 304 254 306 250 294 C244 264 236 238 222 218 Z" />
            <circle cx="259" cy="298" r="10" fill={SKIN} />
          </g>
          {/* Neck + outfit */}
          <rect x="188" y="168" width="24" height="34" rx="9" fill={SKIN_SHADE} />
          <g className="dance-part" style={{ animation: dancing ? 'skirt-flare 1.03s ease-in-out infinite' : undefined, transformOrigin: '50% 30%' }}>
            <Outfit
              variant={outfitVariant}
              primary={outfit?.primary ?? '#3d5a99'}
              secondary={outfit?.secondary ?? '#f2f5fb'}
              accent={outfit?.accent ?? '#e05a7a'}
            />
          </g>
          {/* Sleeve caps */}
          <circle cx="166" cy="206" r="15" fill={outfit?.primary ?? '#3d5a99'} />
          <circle cx="234" cy="206" r="15" fill={outfit?.primary ?? '#3d5a99'} />
          {/* Ears + face */}
          <circle cx="144" cy="138" r="11" fill={SKIN} />
          <circle cx="256" cy="138" r="11" fill={SKIN} />
          <ellipse cx="200" cy="132" rx="57" ry="62" fill={SKIN} />
          {/* Eyeshadow */}
          <path fill={shadow} opacity="0.9" d="M158 122 C164 108 186 106 192 120 C184 114 166 114 158 122 Z" />
          <path fill={shadow} opacity="0.9" d="M242 122 C236 108 214 106 208 120 C216 114 234 114 242 122 Z" />
          {/* Brows */}
          <path d="M160 112 C168 106 182 106 190 111" fill="none" stroke="#6b4429" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M240 112 C232 106 218 106 210 111" fill="none" stroke="#6b4429" strokeWidth="3.4" strokeLinecap="round" />
          {/* Eyes */}
          {[175, 225].map((cx) => (
            <g key={cx}>
              <ellipse cx={cx} cy="130" rx="12.5" ry="14" fill="#ffffff" />
              <circle cx={cx} cy="132" r="8.6" fill="#5b3a24" />
              <circle cx={cx} cy="132" r="4.6" fill="#241407" />
              <circle cx={cx - 3} cy="128" r="2.8" fill="#ffffff" />
              <circle cx={cx + 3.4} cy="136" r="1.6" fill="#ffffff" opacity="0.9" />
              <path d={`M${cx - 13} 128 C${cx - 8} 116 ${cx + 8} 116 ${cx + 13} 128`} fill="none" stroke="#2b1a0e" strokeWidth="3.6" strokeLinecap="round" />
              <path d={`M${cx + (cx < 200 ? -13 : 13)} 126 l${cx < 200 ? -6 : 6} -5`} stroke="#2b1a0e" strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
          {/* Nose, blush, lips */}
          <path d="M200 140 C197 148 196 152 200 154 C203 155 205 153 205 151" fill="none" stroke={SKIN_SHADE} strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="162" cy="154" rx="13" ry="8" fill={blush} opacity="0.75" />
          <ellipse cx="238" cy="154" rx="13" ry="8" fill={blush} opacity="0.75" />
          <path fill={lip} d="M184 168 C190 160 197 163 200 166 C203 163 210 160 216 168 C211 178 189 178 184 168 Z" />
          <ellipse cx="194" cy="170" rx="5" ry="2.2" fill="#ffffff" opacity="0.55" transform="rotate(-12 194 170)" />
          <HairFront variant={hairVariant} primary={hairPrimary} secondary={hairSecondary} />
          {jewelry && (
            <Jewelry
              variant={jewelry.variant ?? 'studs'}
              primary={jewelry.primary ?? '#f4ead8'}
              secondary={jewelry.secondary ?? '#d9c9a8'}
              accent={jewelry.accent}
            />
          )}
          <Shoes
            variant={shoes?.variant ?? 'sneakers'}
            primary={shoes?.primary ?? '#f26ba7'}
            secondary={shoes?.secondary ?? '#ffffff'}
          />
        </g>
      </svg>

      {dancing && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {[
            { left: '16%', bottom: '34%', delay: '0s', size: 'text-3xl', color: 'text-pink-500' },
            { left: '78%', bottom: '40%', delay: '0.6s', size: 'text-4xl', color: 'text-purple-500' },
            { left: '26%', bottom: '58%', delay: '1.2s', size: 'text-2xl', color: 'text-gold-500' },
            { left: '68%', bottom: '62%', delay: '1.7s', size: 'text-3xl', color: 'text-pink-400' },
            { left: '46%', bottom: '70%', delay: '0.9s', size: 'text-2xl', color: 'text-purple-400' },
          ].map((n, i) => (
            <span
              key={i}
              className={`animate-note-float absolute font-display font-bold ${n.size} ${n.color}`}
              style={{ left: n.left, bottom: n.bottom, animationDelay: n.delay }}
            >
              {i % 2 ? '♫' : '♪'}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
