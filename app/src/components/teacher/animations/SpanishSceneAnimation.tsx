import AnimationShell, {
  phase, stageAt, stageFraction, useTimeline, type AnimStage,
} from './AnimationShell';

/* Spanish vocabulary scene: each labeled picture lights up in turn and its
   Spanish word appears — point, look, and say it out loud. Items come from
   the lesson's taught facts; the default set is the classic scene labels. */

export interface SpanishSceneItem {
  es: string;
  en: string;
  icon: string;
}

export const DEFAULT_SPANISH_SCENE: SpanishSceneItem[] = [
  { icon: '🏠', es: 'la casa', en: 'the house' },
  { icon: '🐶', es: 'el perro', en: 'the dog' },
  { icon: '🌳', es: 'el árbol', en: 'the tree' },
  { icon: '☀️', es: 'el sol', en: 'the sun' },
  { icon: '📚', es: 'el libro', en: 'the book' },
  { icon: '🍎', es: 'la manzana', en: 'the apple' },
];

export default function SpanishSceneAnimation({ items, studentId }: {
  items?: SpanishSceneItem[];
  studentId?: string | null;
}) {
  const list = items && items.length > 0 ? items.slice(0, 9) : DEFAULT_SPANISH_SCENE;
  const tl = useTimeline(Math.max(9000, list.length * 2200), studentId);
  const p = tl.progress;
  const stageIndex = stageAt(p, list.length);
  const stages: AnimStage[] = list.map((it) => ({
    label: it.es,
    note: `${it.icon} ${it.es} — ${it.en}. Say it out loud!`,
  }));

  return (
    <AnimationShell title="🇪🇸 Mira la foto — look at the picture!" theme="rose" stages={stages}
      stageIndex={stageIndex} timeline={tl}
      onJump={(i) => tl.jumpTo(stageFraction(i, list.length))}>
      <div role="img"
        aria-label={`Spanish picture labels: ${list.map((it) => `${it.es}, ${it.en}`).join('; ')}. Now showing: ${list[stageIndex].es}.`}>
        {/* little scene strip: house, tree, sun, path */}
        <svg viewBox="0 0 640 120" className="block h-auto w-full" aria-hidden="true">
          <rect width="640" height="120" fill="#dff2fb" />
          <circle cx="576" cy="34" r="24" fill="#f6c453" stroke="#f2b83b" strokeWidth={4} />
          <ellipse cx="120" cy="30" rx="46" ry="15" fill="#ffffff" opacity={0.9} />
          <path d="M0 120 V92 Q320 70 640 92 V120 Z" fill="#bfe3b4" />
          {/* house */}
          <g>
            <rect x="86" y="52" width="74" height="52" rx="4" fill="#fff7e6" stroke="#8a5a33" strokeWidth={3} />
            <polygon points="76,54 123,20 170,54" fill="#e05a7a" stroke="#c94f7c" strokeWidth={3} strokeLinejoin="round" />
            <rect x="112" y="72" width="22" height="32" rx="3" fill="#8a5a33" />
            <rect x="92" y="62" width="16" height="16" rx="2" fill="#7fc2f2" stroke="#2f7fd0" strokeWidth={2} />
            <rect x="138" y="62" width="16" height="16" rx="2" fill="#7fc2f2" stroke="#2f7fd0" strokeWidth={2} />
          </g>
          {/* tree */}
          <g>
            <rect x="452" y="66" width="11" height="38" rx="4" fill="#8a5a33" />
            <circle cx="457" cy="48" r="34" fill="#57b368" />
            <circle cx="430" cy="62" r="22" fill="#3e9e57" />
            <circle cx="484" cy="62" r="22" fill="#3e9e57" />
            <circle cx="444" cy="42" r="5" fill="#e05a7a" />
            <circle cx="472" cy="56" r="5" fill="#e05a7a" />
          </g>
          {/* path + flowers */}
          <path d="M123 104 Q300 88 452 104 L470 120 H110 Z" fill="#f0dfba" />
          <g fontSize={17}>
            <text x="238" y="106">🌸</text>
            <text x="330" y="100">🌼</text>
            <text x="540" y="106">🌸</text>
          </g>
        </svg>

        {/* labeled items: word appears when its turn comes */}
        <div className="grid grid-cols-3 gap-2.5 px-3 py-3 sm:gap-3 sm:px-4">
          {list.map((it, i) => {
            const appear = phase(p, i / list.length, i / list.length + 0.45 / list.length);
            const active = i === stageIndex;
            return (
              <div key={`${it.es}-${i}`}
                className={`rounded-2xl px-2 py-3 text-center transition-all duration-300 ${
                  active
                    ? 'scale-[1.04] bg-gold-50 ring-[3px] ring-gold-400'
                    : 'bg-white ring-2 ring-gold-200'
                }`}
                style={{ opacity: 0.45 + appear * 0.55 }}>
                <div className="text-4xl leading-none sm:text-5xl" aria-hidden="true">{it.icon}</div>
                <div className="relative mt-1.5">
                  <p className="min-h-[28px] font-display text-[17px] font-bold leading-tight text-navy-900 sm:text-xl"
                    style={{
                      opacity: appear,
                      transform: `translateY(${(1 - appear) * 8}px) scale(${0.85 + appear * 0.15})`,
                    }}>
                    {it.es}
                  </p>
                  <p className="text-[13px] leading-tight text-navy-600 sm:text-[14px]"
                    style={{ opacity: appear }}>
                    {it.en}
                  </p>
                  {appear < 0.5 && (
                    <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold tracking-widest text-navy-300" aria-hidden="true">•••</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AnimationShell>
  );
}
