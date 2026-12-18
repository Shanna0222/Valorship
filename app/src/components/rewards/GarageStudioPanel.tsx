import { useState } from 'react';
import GarageShowroom, { type GarageConfig } from './GarageShowroom';
import { Chip, MotionToggle, PreviewBanner, Section, Swatch, type PreviewState } from './studioShared';
import type { RewardItem } from '../../lib/types';

/* ---------------------------------------------------------------------------
   Reward Garage customization panel — the approved GarageSample design,
   wired into the real Reward Worlds. Pure presentation + callbacks:
   Rewards.tsx owns coins/unlocks/loadout and all persistence. Choosing a
   free customization option never spends coins; shop items preview on the
   car first and only the explicit Unlock button spends. Every student may
   choose the Garage, the Avatar Studio, or both.
--------------------------------------------------------------------------- */

const PAINTS: [string, string, string][] = [
  ['#183154', '#2c4f8f', 'Valor navy'], ['#c0392b', '#e5735f', 'Cherry red'],
  ['#d42b2b', '#ff8a7a', 'Candy apple'], ['#12707e', '#3fc1c9', 'Ocean teal'],
  ['#5b2a86', '#9b6dd6', 'Royal purple'], ['#f2764f', '#e05a7a', 'Sunset fade'],
  ['#d3a13d', '#f6ead0', 'Golden Valor'], ['#14142b', '#7f8fd0', 'Galaxy black'],
  ['#1e7a46', '#4fc98a', 'Racing green'], ['#e8ecf3', '#aeb9ca', 'Pearl white'],
];
const WHEELS: [string, string][] = [
  ['chrome', 'Chrome rims'], ['gold', 'Gold 5-spoke'], ['spokes', 'Gold spokes'],
  ['slicks', 'Racing slicks'], ['neon', 'Neon glow'], ['steel', 'Steel rally'],
];
const STRIPES: [string, string][] = [
  ['none', 'No stripes'], ['dual', 'Dual racing'], ['single', 'Single center'], ['side', 'Side stripe'],
];
const STRIPE_COLORS: [string, string][] = [
  ['#d3a13d', 'Gold'], ['#f7f9fd', 'White'], ['#10141d', 'Black'],
  ['#e05a4f', 'Red'], ['#27c4e8', 'Electric blue'],
];
const DECALS: [string, string][] = [
  ['none', 'None'], ['star', 'Valor star'], ['number', 'Number 7'],
  ['flames', 'Flames'], ['checker', 'Checker band'],
];
const SPOILERS: [string, string][] = [
  ['none', 'None'], ['lip', 'Lip spoiler'], ['wing', 'GT wing'], ['tall', 'Tall race wing'],
];
const HEADLIGHTS: [string, string][] = [
  ['classic', 'Classic round'], ['led', 'LED bar'], ['halo', 'Halo rings'],
];
const LIGHT_COLORS: [string, string][] = [
  ['#bfefff', 'Ice blue'], ['#fff3c4', 'Warm gold'], ['#f26ba7', 'Pink'], ['#7dffcb', 'Mint'],
];
const ENGINES: [string, string][] = [
  ['none', 'Stock hood'], ['scoop', 'Hood scoop'], ['blower', 'Chrome blower'],
  ['pipes', 'Side pipes'], ['flames', 'Flame thrower'],
];
const BACKGROUNDS: [string, string][] = [
  ['valor', 'Valor garage'], ['showroom', 'Bright showroom'],
  ['sunset', 'Sunset bay'], ['night', 'Night city'],
];
const DECORS: [string, string][] = [
  ['sign', 'VALOR sign'], ['tools', 'Tool wall'], ['posters', 'Racing posters'], ['trophies', 'Trophy shelf'],
];
const EFFECTS: [string, string][] = [
  ['none', 'None'], ['underglow', 'Underglow'], ['sparkles', 'Sparkles'], ['notes', 'Music notes'],
];
const EFFECT_COLORS: [string, string][] = [
  ['#27c4e8', 'Electric blue'], ['#d3a13d', 'Gold'], ['#f26ba7', 'Pink'], ['#2ea6a0', 'Teal'],
];
const VIEWS: [number, string][] = [[-1, '↩ Rotate'], [0, 'Side view'], [1, 'Rotate ↪']];

/** Categories whose equipped item is reflected in the saved config.
    Music is an action (Garage music button), not part of the static config.
    Order matters on load: Cars first, then Paint/Wheels/etc. override. */
export const GARAGE_CONFIG_CATEGORIES = ['Cars', 'Paint', 'Wheels', 'Engine', 'Garage Decor'];

/** Map a catalog item onto the car — preview-before-buy, and also used to
    reflect already-equipped items and newly bought/equipped ones. */
export function previewConfig(base: GarageConfig, item: RewardItem): GarageConfig {
  const st = item.style ?? {};
  const next = { ...base };
  if (item.category === 'Cars') {
    if (st.primary) next.paint = st.primary;
    if (st.secondary) next.paint2 = st.secondary;
    if (st.variant === 'muscle') { next.stripes = 'dual'; next.stripeColor = '#d3a13d'; next.spoiler = 'lip'; }
    if (st.variant === 'classic') { next.wheels = 'chrome'; next.headlights = 'classic'; next.stripes = 'none'; }
    if (st.variant === 'charger') { next.spoiler = 'wing'; next.decal = 'flames'; }
    if (st.variant === 'gt') { next.spoiler = 'wing'; next.wheels = 'gold'; next.effect = 'sparkles'; }
  } else if (item.category === 'Paint') {
    if (st.primary) next.paint = st.primary;
    if (st.secondary) next.paint2 = st.secondary;
    if (st.accent) next.effect = 'sparkles';
  } else if (item.category === 'Wheels') {
    next.wheels = st.variant === 'chrome' ? 'chrome' : st.variant ?? 'chrome';
  } else if (item.category === 'Engine') {
    next.engine = st.variant ?? 'scoop';
  } else if (item.category === 'Garage Decor') {
    next.decor = st.variant === 'neon' ? 'sign' : st.variant ?? 'sign';
    if (st.variant === 'neon') next.background = 'night';
  } else if (item.category === 'Music') {
    next.effect = 'notes';
  }
  return next;
}

export default function GarageStudioPanel({
  cfg,
  shownCfg,
  onChange,
  motion,
  calmPaused,
  onToggleMotion,
  preview,
  revving,
  studentName,
}: {
  /** The student's saved config (chip active states). */
  cfg: GarageConfig;
  /** What the car shows: saved config + any shop preview / music effect. */
  shownCfg: GarageConfig;
  onChange: (patch: Partial<GarageConfig>) => void;
  motion: boolean;
  calmPaused: boolean;
  onToggleMotion: () => void;
  preview: PreviewState | null;
  revving: boolean;
  studentName: string;
}) {
  const [view, setView] = useState(0);
  const [zoom, setZoom] = useState(1);

  return (
    <div className="p-3 sm:p-4">
      {/* -------- showroom -------- */}
      <div className="overflow-hidden rounded-3xl shadow-lg ring-1 ring-navy-100">
        <div
          className={`aspect-[1000/560] ${revving && motion ? 'garage-rev-shake' : ''}`}
        >
          <GarageShowroom cfg={shownCfg} motion={motion} view={view} zoom={zoom}
            studentName={studentName} />
        </div>
      </div>
      <style>{`
        @keyframes garage-rev-shake {
          0%, 100% { transform: translateY(0); }
          25% { transform: translateY(-2px); }
          75% { transform: translateY(1px); }
        }
        .garage-rev-shake { animation: garage-rev-shake 0.12s ease-in-out 12; }
        @media (prefers-reduced-motion: reduce) { .garage-rev-shake { animation: none; } }
      `}</style>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {revving && (
          <span className="pill bg-gold-100 text-gold-800 ring-gold-300" role="status">🏁 Vroom!</span>
        )}
        <span className="ml-auto flex flex-wrap gap-1.5" role="group" aria-label="Rotate vehicle">
          {VIEWS.map(([v, label]) => (
            <Chip key={v} active={view === v} onClick={() => setView(v)}>{label}</Chip>
          ))}
        </span>
        <span className="flex items-center gap-1.5" role="group" aria-label="Zoom vehicle">
          <Chip active={false} onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.12).toFixed(2)))}>
            − Zoom out
          </Chip>
          <Chip active={zoom === 1} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</Chip>
          <Chip active={false} onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.12).toFixed(2)))}>
            + Zoom in
          </Chip>
        </span>
        <MotionToggle motion={motion} calmPaused={calmPaused} onToggle={onToggleMotion} />
      </div>
      {preview && <PreviewBanner preview={preview} sceneLabel="your car" />}

      {/* -------- customization station -------- */}
      <section
        className="mt-5 space-y-4 rounded-3xl bg-white p-5 ring-1 ring-navy-100"
        aria-label="Garage customization"
      >
        <h2 className="text-lg font-extrabold text-navy-900">🔧 Customization station</h2>
        <Section title="Paint">
          {PAINTS.map(([p, p2, label]) => (
            <Swatch key={label} color={`linear-gradient(135deg, ${p}, ${p2})`} label={label}
              active={cfg.paint === p} onClick={() => onChange({ paint: p, paint2: p2 })} />
          ))}
        </Section>
        <Section title="Wheels & tires">
          {WHEELS.map(([id, label]) => (
            <Chip key={id} active={cfg.wheels === id} onClick={() => onChange({ wheels: id })}>{label}</Chip>
          ))}
        </Section>
        <Section title="Racing stripes">
          {STRIPES.map(([id, label]) => (
            <Chip key={id} active={cfg.stripes === id} onClick={() => onChange({ stripes: id })}>{label}</Chip>
          ))}
          {STRIPE_COLORS.map(([c, label]) => (
            <Swatch key={c} color={c} label={`${label} stripes`} active={cfg.stripeColor === c}
              onClick={() => onChange({ stripeColor: c, stripes: cfg.stripes === 'none' ? 'dual' : cfg.stripes })} />
          ))}
        </Section>
        <Section title="Decals">
          {DECALS.map(([id, label]) => (
            <Chip key={id} active={cfg.decal === id} onClick={() => onChange({ decal: id })}>{label}</Chip>
          ))}
        </Section>
        <Section title="Spoiler">
          {SPOILERS.map(([id, label]) => (
            <Chip key={id} active={cfg.spoiler === id} onClick={() => onChange({ spoiler: id })}>{label}</Chip>
          ))}
        </Section>
        <Section title="Headlights">
          {HEADLIGHTS.map(([id, label]) => (
            <Chip key={id} active={cfg.headlights === id} onClick={() => onChange({ headlights: id })}>{label}</Chip>
          ))}
          {LIGHT_COLORS.map(([c, label]) => (
            <Swatch key={c} color={c} label={`${label} headlights`} active={cfg.lightColor === c}
              onClick={() => onChange({ lightColor: c })} />
          ))}
        </Section>
        <Section title="Engine & exhaust">
          {ENGINES.map(([id, label]) => (
            <Chip key={id} active={cfg.engine === id} onClick={() => onChange({ engine: id })}>{label}</Chip>
          ))}
        </Section>
        <Section title="Garage background">
          {BACKGROUNDS.map(([id, label]) => (
            <Chip key={id} active={cfg.background === id} onClick={() => onChange({ background: id })}>{label}</Chip>
          ))}
        </Section>
        <Section title="Garage decor">
          {DECORS.map(([id, label]) => (
            <Chip key={id} active={cfg.decor === id} onClick={() => onChange({ decor: id })}>{label}</Chip>
          ))}
        </Section>
        <Section title="Special effects">
          {EFFECTS.map(([id, label]) => (
            <Chip key={id} active={cfg.effect === id} onClick={() => onChange({ effect: id })}>{label}</Chip>
          ))}
          {EFFECT_COLORS.map(([c, label]) => (
            <Swatch key={c} color={c} label={`${label} effect`} active={cfg.effectColor === c}
              onClick={() => onChange({ effectColor: c, effect: cfg.effect === 'none' ? 'underglow' : cfg.effect })} />
          ))}
        </Section>
        <p className="text-sm text-navy-600">
          These choices are free and save automatically. Tap any shop item below to preview it on
          your car before you spend coins — upgrades bought with earned coins stay unlocked forever.
        </p>
      </section>
    </div>
  );
}
