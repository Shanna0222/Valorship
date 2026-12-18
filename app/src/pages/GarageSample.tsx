import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import { useCalmClear } from '../lib/calmClear';
import { PageHeader, ValorCoin } from '../components/ui';
import GarageShowroom, { DEFAULT_GARAGE, type GarageConfig } from '../components/rewards/GarageShowroom';
import type { RewardItem, StudentLoadout, StudentUnlock } from '../lib/types';

/* ---------------------------------------------------------------------------
   Reward Garage redesign — SAMPLE for parent approval (route /garage-sample).
   Read-only against existing data: reads reward_items (garage world),
   student_unlocks, student_loadout and the student's coin balance exactly
   as Rewards.tsx does. It never spends coins, writes unlocks/loadout, or
   touches accounts/profiles — customizing/previewing only changes local
   state. The current Garage at /rewards is untouched until approved.
   Every student may choose the Garage, Avatar Studio, or both — nothing
   here is restricted by gender or by their current reward_world.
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
const CATEGORIES = ['Cars', 'Paint', 'Wheels', 'Engine', 'Garage Decor', 'Music'];
const VIEWS: [number, string][] = [[-1, '↩ Rotate'], [0, 'Side view'], [1, 'Rotate ↪']];

/** Map a catalog item onto the sample car for preview-before-buy. */
function previewConfig(base: GarageConfig, item: RewardItem): GarageConfig {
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-navy-500">{title}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`min-h-[40px] rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition ${active
        ? 'bg-navy-800 text-white ring-navy-800'
        : 'bg-white text-navy-700 ring-navy-200 hover:ring-gold-400'}`}>
      {children}
    </button>
  );
}
function Swatch({ color, label, active, onClick }: { color: string; label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} onClick={onClick}
      className={`h-10 w-10 rounded-full ring-2 ring-offset-2 transition ${active ? 'ring-gold-500' : 'ring-navy-100 hover:ring-gold-300'}`}
      style={{ background: color }} />
  );
}

export default function GarageSample() {
  const { user } = useAuth();
  const { students, selectedStudent } = useStudents();
  const student = students.find((s) => s.id === selectedStudent);
  const calm = useCalmClear(selectedStudent);
  const [cfg, setCfg] = useState<GarageConfig>(DEFAULT_GARAGE);
  const [items, setItems] = useState<RewardItem[]>([]);
  const [unlocks, setUnlocks] = useState<StudentUnlock[]>([]);
  const [loadout, setLoadout] = useState<StudentLoadout>({});
  const [preview, setPreview] = useState<RewardItem | null>(null);
  const [category, setCategory] = useState('Cars');
  const [view, setView] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);

  const motion = motionOverride ?? !(calm.enabled && calm.reduceAnimations);
  const coins = student?.coins ?? 0;

  // Read-only: same tables Rewards.tsx reads. No writes anywhere on this page.
  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from('reward_items').select('*')
        .eq('world', 'garage').order('sort_order');
      if (!cancelled) setItems((data as RewardItem[]) ?? []);
    })();
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (!supabase || !user || !selectedStudent) return;
    let cancelled = false;
    (async () => {
      const [u, l] = await Promise.all([
        supabase.from('student_unlocks').select('*').eq('student_id', selectedStudent),
        supabase.from('student_loadout').select('*').eq('student_id', selectedStudent).maybeSingle(),
      ]);
      if (cancelled) return;
      setUnlocks((u.data as StudentUnlock[]) ?? []);
      setLoadout((l.data?.equipped as StudentLoadout) ?? {});
    })();
    return () => { cancelled = true; };
  }, [user, selectedStudent]);

  const ownedIds = useMemo(() => new Set(unlocks.map((u) => u.item_id)), [unlocks]);
  const equippedIds = useMemo(() => new Set(Object.values(loadout)), [loadout]);
  const shownCfg = useMemo(
    () => (preview ? previewConfig(cfg, preview) : cfg),
    [cfg, preview],
  );
  const set = (patch: Partial<GarageConfig>) => { setPreview(null); setCfg((c) => ({ ...c, ...patch })); };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader eyebrow="Reward Worlds" title="🏎️ Reward Garage — new design sample"
        subtitle="Preview only. Nothing here spends coins or changes the current Garage." />
      <div className="mb-4 rounded-2xl bg-gold-50 px-4 py-3 text-sm text-navy-800 ring-1 ring-gold-200">
        <strong>Sample for approval:</strong> customize the car, rotate and zoom it, and tap shop
        items to preview them on the car before buying. Coins, owned items, and equipped items
        below are {student ? <>{student.first_name}'s real ones, shown read-only</> : 'shown read-only'} —
        buying still happens in the current <Link className="font-bold underline" to="/rewards">Reward Worlds</Link> until
        this design is approved. Every student may choose the Garage, the{' '}
        <Link className="font-bold underline" to="/avatar-sample">Avatar Studio</Link>, or both.
      </div>

      {/* -------- showroom -------- */}
      <div className="overflow-hidden rounded-3xl shadow-lg ring-1 ring-navy-100">
        <div className="aspect-[1000/560]">
          <GarageShowroom cfg={shownCfg} motion={motion} view={view} zoom={zoom}
            studentName={student?.first_name ?? 'Student'} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-2 rounded-2xl bg-navy-900 px-4 py-2.5 font-bold text-white">
          <ValorCoin className="h-7 w-7" /> {coins} Valor Coins
          <span className="text-sm font-semibold text-navy-100">
            {student ? `${student.first_name}'s balance` : 'Balance'}
          </span>
        </span>
        <span className="ml-auto flex flex-wrap gap-1.5" role="group" aria-label="Rotate vehicle">
          {VIEWS.map(([v, label]) => (
            <Chip key={v} active={view === v} onClick={() => setView(v)}>{label}</Chip>
          ))}
        </span>
        <span className="flex items-center gap-1.5" role="group" aria-label="Zoom vehicle">
          <Chip active={false} onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.12).toFixed(2)))}>− Zoom out</Chip>
          <Chip active={zoom === 1} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</Chip>
          <Chip active={false} onClick={() => setZoom((z) => Math.min(1.45, +(z + 0.12).toFixed(2)))}>+ Zoom in</Chip>
        </span>
        <Chip active={motion} onClick={() => setMotionOverride(!motion)}>
          {motion ? '⏸ Pause movement' : '▶ Gentle movement'}
        </Chip>
      </div>
      {calm.enabled && calm.reduceAnimations && (
        <p className="mt-2 text-sm text-navy-600">🌿 Calm &amp; Clear is on — movement starts paused, no flashing effects.</p>
      )}
      {preview && (
        <div className="mt-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-gold-300">
          <p className="font-bold text-navy-900">Previewing: {preview.name}</p>
          <p className="text-sm text-navy-600">{preview.description}</p>
          <p className="mt-1 text-sm font-semibold text-navy-800">
            {ownedIds.has(preview.id)
              ? '✓ Already owned — equip it in Reward Worlds.'
              : coins >= preview.cost
                ? `Costs ${preview.cost} coins. You have enough — buy it in Reward Worlds to keep it forever.`
                : `Costs ${preview.cost} coins — ${preview.cost - coins} more to earn.`}
          </p>
          <button type="button" onClick={() => setPreview(null)}
            className="mt-2 min-h-[40px] rounded-full bg-navy-800 px-4 py-1.5 text-sm font-bold text-white">
            Stop previewing
          </button>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* -------- customization station -------- */}
        <section className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-navy-100">
          <h2 className="text-lg font-extrabold text-navy-900">🔧 Customization station</h2>
          <Section title="Paint">
            {PAINTS.map(([p, p2, label]) => (
              <Swatch key={label} color={`linear-gradient(135deg, ${p}, ${p2})`} label={label}
                active={cfg.paint === p} onClick={() => set({ paint: p, paint2: p2 })} />
            ))}
          </Section>
          <Section title="Wheels & tires">
            {WHEELS.map(([id, label]) => (
              <Chip key={id} active={cfg.wheels === id} onClick={() => set({ wheels: id })}>{label}</Chip>
            ))}
          </Section>
          <Section title="Racing stripes">
            {STRIPES.map(([id, label]) => (
              <Chip key={id} active={cfg.stripes === id} onClick={() => set({ stripes: id })}>{label}</Chip>
            ))}
            {STRIPE_COLORS.map(([c, label]) => (
              <Swatch key={c} color={c} label={`${label} stripes`} active={cfg.stripeColor === c}
                onClick={() => set({ stripeColor: c, stripes: cfg.stripes === 'none' ? 'dual' : cfg.stripes })} />
            ))}
          </Section>
          <Section title="Decals">
            {DECALS.map(([id, label]) => (
              <Chip key={id} active={cfg.decal === id} onClick={() => set({ decal: id })}>{label}</Chip>
            ))}
          </Section>
          <Section title="Spoiler">
            {SPOILERS.map(([id, label]) => (
              <Chip key={id} active={cfg.spoiler === id} onClick={() => set({ spoiler: id })}>{label}</Chip>
            ))}
          </Section>
          <Section title="Headlights">
            {HEADLIGHTS.map(([id, label]) => (
              <Chip key={id} active={cfg.headlights === id} onClick={() => set({ headlights: id })}>{label}</Chip>
            ))}
            {LIGHT_COLORS.map(([c, label]) => (
              <Swatch key={c} color={c} label={`${label} headlights`} active={cfg.lightColor === c}
                onClick={() => set({ lightColor: c })} />
            ))}
          </Section>
          <Section title="Engine & exhaust">
            {ENGINES.map(([id, label]) => (
              <Chip key={id} active={cfg.engine === id} onClick={() => set({ engine: id })}>{label}</Chip>
            ))}
          </Section>
          <Section title="Garage background">
            {BACKGROUNDS.map(([id, label]) => (
              <Chip key={id} active={cfg.background === id} onClick={() => set({ background: id })}>{label}</Chip>
            ))}
          </Section>
          <Section title="Garage decor">
            {DECORS.map(([id, label]) => (
              <Chip key={id} active={cfg.decor === id} onClick={() => set({ decor: id })}>{label}</Chip>
            ))}
          </Section>
          <Section title="Special effects">
            {EFFECTS.map(([id, label]) => (
              <Chip key={id} active={cfg.effect === id} onClick={() => set({ effect: id })}>{label}</Chip>
            ))}
            {EFFECT_COLORS.map(([c, label]) => (
              <Swatch key={c} color={c} label={`${label} effect`} active={cfg.effectColor === c}
                onClick={() => set({ effectColor: c, effect: cfg.effect === 'none' ? 'underglow' : cfg.effect })} />
            ))}
          </Section>
          <p className="text-sm text-navy-600">
            Changes show on the car right away. In the finished Garage, upgrades bought with
            earned coins save permanently — nothing already owned is ever removed.
          </p>
        </section>

        {/* -------- rewards shop preview -------- */}
        <section className="rounded-3xl bg-white p-5 ring-1 ring-navy-100">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-navy-900">Rewards shop preview</h2>
            <span className="flex items-center gap-1.5 font-bold text-navy-800">
              <ValorCoin className="h-6 w-6" /> {coins}
            </span>
          </div>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <Chip key={c} active={category === c} onClick={() => setCategory(c)}>{c}</Chip>
            ))}
          </div>
          {items.length === 0 ? (
            <p className="text-sm text-navy-600">Shop items load from the existing catalog when signed in.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {items.filter((i) => i.category === category).map((item) => {
                const owned = ownedIds.has(item.id);
                const equipped = equippedIds.has(item.id);
                const afford = coins >= item.cost;
                const isPreview = preview?.id === item.id;
                return (
                  <button key={item.id} type="button" onClick={() => setPreview(isPreview ? null : item)}
                    aria-pressed={isPreview}
                    className={`rounded-2xl p-3 text-left ring-2 transition ${isPreview
                      ? 'bg-gold-50 ring-gold-400' : 'bg-navy-50/60 ring-transparent hover:ring-gold-300'}`}>
                    <span className="mb-2 block h-14 rounded-xl"
                      style={{ background: `linear-gradient(135deg, ${item.style?.primary ?? '#183154'}, ${item.style?.secondary ?? '#d3a13d'})` }} />
                    <span className="block font-bold leading-tight text-navy-900">{item.name}</span>
                    <span className="mt-0.5 block text-xs capitalize text-navy-500">{item.rarity}</span>
                    <span className="mt-2 flex items-center gap-1 text-sm font-bold text-navy-800">
                      <ValorCoin className="h-5 w-5" /> {item.cost}
                    </span>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${equipped
                      ? 'bg-emerald-100 text-emerald-800' : owned
                        ? 'bg-sky-100 text-sky-800' : afford
                          ? 'bg-gold-100 text-gold-800' : 'bg-navy-100 text-navy-500'}`}>
                      {equipped ? '✓ Equipped' : owned ? '✓ Owned' : afford ? 'Tap to preview' : `🔒 ${item.cost - coins} more coins`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <p className="mt-4 text-sm text-navy-600">
            Earned coins come from approved learning — mastery, attendance, and strong grades.
            Purchased items stay unlocked forever; this sample never spends or removes anything,
            and coin balances are never reset.
          </p>
        </section>
      </div>
    </div>
  );
}
