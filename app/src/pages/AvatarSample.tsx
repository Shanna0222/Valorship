import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import { useCalmClear } from '../lib/calmClear';
import { PageHeader, ValorCoin } from '../components/ui';
import AvatarCharacter, { DEFAULT_LOOK, type AvatarLook } from '../components/rewards/AvatarCharacter';
import type { RewardItem, StudentLoadout, StudentUnlock } from '../lib/types';

/* ---------------------------------------------------------------------------
   Avatar Studio redesign — SAMPLE for parent approval (route /avatar-sample).
   Read-only against existing data: reads reward_items (avatar world),
   student_unlocks, student_loadout and the student's coin balance exactly
   as Rewards.tsx does. It never spends coins, writes unlocks/loadout, or
   touches accounts/profiles — previewing an item only changes local state.
   The current Avatar Studio at /rewards is untouched until approved.
--------------------------------------------------------------------------- */

const SKIN_TONES = ['#ffe0bd', '#f3c39b', '#e0ac7e', '#c68642', '#9c6644', '#6f4a2f'];
const HAIR_STYLES: [string, string][] = [
  ['waves', 'Long waves'], ['ponytail', 'Ponytail'], ['curls', 'Curls'],
  ['braids', 'Braids'], ['bun', 'Bun'], ['crop', 'Short crop'], ['buzz', 'Buzz cut'],
];
const HAIR_COLORS: [string, string][] = [
  ['#2a1c14', 'Black'], ['#5b3a24', 'Chocolate'], ['#d9a441', 'Honey blonde'],
  ['#b5522d', 'Auburn'], ['#f26ba7', 'Bubblegum'], ['#1f8a9e', 'Teal'], ['#7b5ea7', 'Violet'],
];
const EYE_COLORS: [string, string][] = [
  ['#4a2f1d', 'Brown'], ['#2e5e8c', 'Blue'], ['#2e7d52', 'Green'], ['#6b6f76', 'Gray'], ['#8a5a1e', 'Amber'],
];
const OUTFITS: [string, string, string, string, string][] = [
  // id, label, primary, secondary, accent
  ['hoodie', 'Valor hoodie + jeans', '#26337f', '#f2f5fb', '#d3a13d'],
  ['denim', 'Denim + skirt', '#3d5a99', '#f2f5fb', '#e05a7a'],
  ['dress', 'Sunshine dress', '#f5b921', '#fde9b8', '#f2764f'],
  ['varsity', 'Varsity jacket (older)', '#7e2440', '#f2f5fb', '#d3a13d'],
  ['gown', 'Starlight gown', '#26337f', '#7f8fd0', '#ecd39c'],
  ['rainbow', 'Rainbow runway', '#e05a7a', '#f5b921', '#2ea6a0'],
];
const SHOES: [string, string, string][] = [
  ['sneakers', 'Sneakers', '#e05a7a'], ['flats', 'Sparkle flats', '#e0b968'],
  ['heels', 'Party heels', '#c0392b'], ['glass', 'Glass slippers', '#bfe3f2'], ['boots', 'Boots', '#5b3a24'],
];
const HATS: [string, string, string][] = [
  ['none', 'No hat', '#26337f'], ['cap', 'Cap', '#26337f'], ['beanie', 'Beanie', '#2ea6a0'],
  ['tiara', 'Tiara', '#d3a13d'], ['crown', 'Valor crown', '#d3a13d'],
];
const BACKPACKS: [string, string][] = [
  ['none', 'None'], ['#2ea6a0', 'Teal'], ['#e05a7a', 'Pink'], ['#26337f', 'Navy'], ['#f5b921', 'Gold'],
];
const POSES: [string, string][] = [['stand', 'Stand'], ['wave', 'Wave'], ['peace', 'Peace sign'], ['dance', 'Dance']];
const BACKGROUNDS: [string, string][] = [
  ['studio', 'Valor studio'], ['sky', 'Sunny sky'], ['garden', 'Garden'], ['stage', 'Stage'], ['library', 'Library'],
];
const CATEGORIES = ['Makeup', 'Hair', 'Outfits', 'Jewelry', 'Shoes', 'Dance Moves'];

/** Map a catalog item onto the sample character for preview-before-buy. */
function previewLook(base: AvatarLook, item: RewardItem): AvatarLook {
  const st = item.style ?? {};
  const next = { ...base };
  if (item.category === 'Hair') {
    next.hairStyle = st.variant ?? 'waves';
    if (st.primary) next.hairColor = st.primary;
    next.hairColor2 = st.secondary;
  } else if (item.category === 'Outfits') {
    next.outfit = st.variant === 'skirt' ? 'denim' : st.variant ?? 'dress';
    if (st.primary) next.outfitPrimary = st.primary;
    if (st.secondary) next.outfitSecondary = st.secondary;
    if (st.accent) next.outfitAccent = st.accent;
  } else if (item.category === 'Shoes') {
    next.shoes = st.variant ?? 'sneakers';
    if (st.primary) next.shoeColor = st.primary;
  } else if (item.category === 'Makeup') {
    if (st.primary) next.lipColor = st.primary;
    next.blush = true;
  } else if (item.category === 'Jewelry') {
    if (st.variant === 'tiara' || st.variant === 'crown') next.hat = st.variant;
    if (st.primary) next.hatColor = st.primary;
  } else if (item.category === 'Dance Moves') {
    next.pose = 'dance';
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

export default function AvatarSample() {
  const { user } = useAuth();
  const { students, selectedStudent } = useStudents();
  const student = students.find((s) => s.id === selectedStudent);
  const calm = useCalmClear(selectedStudent);
  const [look, setLook] = useState<AvatarLook>(DEFAULT_LOOK);
  const [items, setItems] = useState<RewardItem[]>([]);
  const [unlocks, setUnlocks] = useState<StudentUnlock[]>([]);
  const [loadout, setLoadout] = useState<StudentLoadout>({});
  const [preview, setPreview] = useState<RewardItem | null>(null);
  const [category, setCategory] = useState('Hair');
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);

  const motion = motionOverride ?? !(calm.enabled && calm.reduceAnimations);
  const coins = student?.coins ?? 0;

  // Read-only: same tables Rewards.tsx reads. No writes anywhere on this page.
  useEffect(() => {
    if (!supabase || !user) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase.from('reward_items').select('*')
        .eq('world', 'avatar').order('sort_order');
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
  const shownLook = useMemo(
    () => ({ ...(preview ? previewLook(look, preview) : look), motion }),
    [look, preview, motion],
  );
  const set = (patch: Partial<AvatarLook>) => { setPreview(null); setLook((l) => ({ ...l, ...patch })); };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <PageHeader eyebrow="Reward Worlds" title="✨ Avatar Studio — new design sample"
        subtitle="Preview only. Nothing here spends coins or changes the current Avatar Studio." />
      <div className="mb-4 rounded-2xl bg-gold-50 px-4 py-3 text-sm text-navy-800 ring-1 ring-gold-200">
        <strong>Sample for approval:</strong> try every option and tap shop items to preview them on the
        avatar before buying. Coins, owned items, and equipped items below are{' '}
        {student ? <>{student.first_name}'s real ones, shown read-only</> : 'shown read-only'} — buying
        still happens in the current <Link className="font-bold underline" to="/rewards">Reward Worlds</Link> until this design is approved.
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(300px,430px)_1fr]">
        {/* -------- large full-body preview -------- */}
        <div className="lg:sticky lg:top-4 lg:self-start">
          <div className="overflow-hidden rounded-3xl shadow-lg ring-1 ring-navy-100">
            <div className="aspect-[5/7]"><AvatarCharacter look={shownLook} /></div>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-navy-900 px-4 py-3 text-white">
            <span className="flex items-center gap-2 font-bold"><ValorCoin className="h-7 w-7" /> {coins} Valor Coins</span>
            <span className="text-sm text-navy-100">{student ? `${student.first_name}'s balance` : 'Balance'}</span>
          </div>
          {preview && (
            <div className="mt-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-gold-300">
              <p className="font-bold text-navy-900">Previewing: {preview.name}</p>
              <p className="text-sm text-navy-600">{preview.description}</p>
              <p className="mt-1 text-sm font-semibold text-navy-800">
                {ownedIds.has(preview.id)
                  ? '✓ Already owned — equip it in Reward Worlds.'
                  : coins >= preview.cost
                    ? `Costs ${preview.cost} coins. You have enough — buy it in Reward Worlds to keep it.`
                    : `Costs ${preview.cost} coins — ${preview.cost - coins} more to earn.`}
              </p>
              <button type="button" onClick={() => setPreview(null)}
                className="mt-2 min-h-[40px] rounded-full bg-navy-800 px-4 py-1.5 text-sm font-bold text-white">
                Stop previewing
              </button>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Chip active={!look.teen} onClick={() => set({ teen: false })}>Younger style</Chip>
            <Chip active={look.teen} onClick={() => set({ teen: true, outfit: 'varsity' })}>Older / teen style</Chip>
            <Chip active={motion} onClick={() => setMotionOverride(!motion)}>
              {motion ? '⏸ Pause movement' : '▶ Gentle movement'}
            </Chip>
          </div>
          {calm.enabled && calm.reduceAnimations && (
            <p className="mt-2 text-sm text-navy-600">🌿 Calm &amp; Clear is on — movement starts paused.</p>
          )}
        </div>

        {/* -------- customization + shop -------- */}
        <div className="space-y-5">
          <section className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-navy-100">
            <h2 className="text-lg font-extrabold text-navy-900">Make it yours</h2>
            <Section title="Skin tone">
              {SKIN_TONES.map((c) => <Swatch key={c} color={c} label={`Skin tone ${c}`}
                active={look.skin === c} onClick={() => set({ skin: c })} />)}
            </Section>
            <Section title="Hairstyle">
              {HAIR_STYLES.map(([id, label]) => <Chip key={id} active={look.hairStyle === id}
                onClick={() => set({ hairStyle: id })}>{label}</Chip>)}
            </Section>
            <Section title="Hair color">
              {HAIR_COLORS.map(([c, label]) => <Swatch key={c} color={c} label={label}
                active={look.hairColor === c} onClick={() => set({ hairColor: c, hairColor2: undefined })} />)}
            </Section>
            <Section title="Eye color">
              {EYE_COLORS.map(([c, label]) => <Swatch key={c} color={c} label={label}
                active={look.eyeColor === c} onClick={() => set({ eyeColor: c })} />)}
            </Section>
            <Section title="Face">
              <Chip active={look.blush} onClick={() => set({ blush: !look.blush })}>Blush</Chip>
              <Chip active={look.freckles} onClick={() => set({ freckles: !look.freckles })}>Freckles</Chip>
              <Chip active={look.glasses} onClick={() => set({ glasses: !look.glasses })}>Glasses</Chip>
              {['#c65b74', '#d64570', '#f2764f', '#8b4fa8'].map((c) => (
                <Swatch key={c} color={c} label={`Lip color ${c}`} active={look.lipColor === c}
                  onClick={() => set({ lipColor: c })} />))}
            </Section>
            <Section title="Outfit">
              {OUTFITS.map(([id, label, p, s, a]) => <Chip key={id} active={look.outfit === id}
                onClick={() => set({ outfit: id, outfitPrimary: p, outfitSecondary: s, outfitAccent: a })}>{label}</Chip>)}
            </Section>
            <Section title="Shoes">
              {SHOES.map(([id, label, c]) => <Chip key={id} active={look.shoes === id}
                onClick={() => set({ shoes: id, shoeColor: c })}>{label}</Chip>)}
            </Section>
            <Section title="Hats & accessories">
              {HATS.map(([id, label, c]) => <Chip key={id} active={look.hat === id}
                onClick={() => set({ hat: id, hatColor: c })}>{label}</Chip>)}
            </Section>
            <Section title="Backpack">
              {BACKPACKS.map(([id, label]) => id === 'none'
                ? <Chip key={id} active={look.backpack === 'none'} onClick={() => set({ backpack: 'none' })}>None</Chip>
                : <Swatch key={id} color={id} label={`${label} backpack`} active={look.backpack === id}
                    onClick={() => set({ backpack: id })} />)}
            </Section>
            <Section title="Pose">
              {POSES.map(([id, label]) => <Chip key={id} active={look.pose === id}
                onClick={() => set({ pose: id })}>{label}</Chip>)}
            </Section>
            <Section title="Background">
              {BACKGROUNDS.map(([id, label]) => <Chip key={id} active={look.background === id}
                onClick={() => set({ background: id })}>{label}</Chip>)}
            </Section>
          </section>

          <section className="rounded-3xl bg-white p-5 ring-1 ring-navy-100">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-navy-900">Rewards shop preview</h2>
              <span className="flex items-center gap-1.5 font-bold text-navy-800">
                <ValorCoin className="h-6 w-6" /> {coins}
              </span>
            </div>
            <div className="mb-4 flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => <Chip key={c} active={category === c}
                onClick={() => setCategory(c)}>{c}</Chip>)}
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
                        style={{ background: `linear-gradient(135deg, ${item.style?.primary ?? '#26337f'}, ${item.style?.secondary ?? '#d3a13d'})` }} />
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
              Purchased items stay unlocked forever; this sample never spends or removes anything.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
