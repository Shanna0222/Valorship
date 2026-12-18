import AvatarCharacter, { type AvatarLook } from './AvatarCharacter';
import { Chip, MotionToggle, PreviewBanner, Section, Swatch, type PreviewState } from './studioShared';
import type { RewardItem } from '../../lib/types';

/* ---------------------------------------------------------------------------
   Avatar Studio customization panel — the approved AvatarSample design,
   wired into the real Reward Worlds. Pure presentation + callbacks:
   Rewards.tsx owns coins/unlocks/loadout and all persistence. Choosing a
   free customization option never spends coins; shop items preview on the
   character first and only the explicit Unlock button spends.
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

/** Categories whose equipped item is reflected in the saved look.
    Dance Moves is an action (Dance button), not part of the static look. */
export const AVATAR_LOOK_CATEGORIES = ['Makeup', 'Hair', 'Outfits', 'Jewelry', 'Shoes'];

/** Map a catalog item onto the character — preview-before-buy, and also
    used to reflect already-equipped items and newly bought/equipped ones. */
export function previewLook(base: AvatarLook, item: RewardItem): AvatarLook {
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

export default function AvatarStudioPanel({
  look,
  shownLook,
  onChange,
  motion,
  calmPaused,
  onToggleMotion,
  preview,
}: {
  /** The student's saved look (chip active states). */
  look: AvatarLook;
  /** What the character shows: saved look + any shop preview / dance pose. */
  shownLook: AvatarLook;
  onChange: (patch: Partial<AvatarLook>) => void;
  motion: boolean;
  calmPaused: boolean;
  onToggleMotion: () => void;
  preview: PreviewState | null;
}) {
  return (
    <div className="grid gap-5 p-3 sm:p-4 lg:grid-cols-[minmax(300px,430px)_1fr]">
      {/* -------- large full-body preview -------- */}
      <div className="lg:sticky lg:top-4 lg:self-start">
        <div className="overflow-hidden rounded-3xl shadow-lg ring-1 ring-navy-100">
          <div className="aspect-[5/7]">
            <AvatarCharacter look={shownLook} />
          </div>
        </div>
        {preview && <PreviewBanner preview={preview} sceneLabel="your avatar" />}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Chip active={!look.teen} onClick={() => onChange({ teen: false })}>Younger style</Chip>
          <Chip active={look.teen} onClick={() => onChange({ teen: true, outfit: 'varsity' })}>
            Older / teen style
          </Chip>
          <MotionToggle motion={motion} calmPaused={calmPaused} onToggle={onToggleMotion} />
        </div>
      </div>

      {/* -------- customization -------- */}
      <section className="space-y-4 rounded-3xl bg-white p-5 ring-1 ring-navy-100" aria-label="Avatar customization">
        <h2 className="text-lg font-extrabold text-navy-900">Make it yours</h2>
        <Section title="Skin tone">
          {SKIN_TONES.map((c) => (
            <Swatch key={c} color={c} label={`Skin tone ${c}`} active={look.skin === c}
              onClick={() => onChange({ skin: c })} />
          ))}
        </Section>
        <Section title="Hairstyle">
          {HAIR_STYLES.map(([id, label]) => (
            <Chip key={id} active={look.hairStyle === id} onClick={() => onChange({ hairStyle: id })}>
              {label}
            </Chip>
          ))}
        </Section>
        <Section title="Hair color">
          {HAIR_COLORS.map(([c, label]) => (
            <Swatch key={c} color={c} label={label} active={look.hairColor === c}
              onClick={() => onChange({ hairColor: c, hairColor2: undefined })} />
          ))}
        </Section>
        <Section title="Eye color">
          {EYE_COLORS.map(([c, label]) => (
            <Swatch key={c} color={c} label={label} active={look.eyeColor === c}
              onClick={() => onChange({ eyeColor: c })} />
          ))}
        </Section>
        <Section title="Face">
          <Chip active={look.blush} onClick={() => onChange({ blush: !look.blush })}>Blush</Chip>
          <Chip active={look.freckles} onClick={() => onChange({ freckles: !look.freckles })}>Freckles</Chip>
          <Chip active={look.glasses} onClick={() => onChange({ glasses: !look.glasses })}>Glasses</Chip>
          {['#c65b74', '#d64570', '#f2764f', '#8b4fa8'].map((c) => (
            <Swatch key={c} color={c} label={`Lip color ${c}`} active={look.lipColor === c}
              onClick={() => onChange({ lipColor: c })} />
          ))}
        </Section>
        <Section title="Outfit">
          {OUTFITS.map(([id, label, p, s, a]) => (
            <Chip key={id} active={look.outfit === id}
              onClick={() => onChange({ outfit: id, outfitPrimary: p, outfitSecondary: s, outfitAccent: a })}>
              {label}
            </Chip>
          ))}
        </Section>
        <Section title="Shoes">
          {SHOES.map(([id, label, c]) => (
            <Chip key={id} active={look.shoes === id} onClick={() => onChange({ shoes: id, shoeColor: c })}>
              {label}
            </Chip>
          ))}
        </Section>
        <Section title="Hats & accessories">
          {HATS.map(([id, label, c]) => (
            <Chip key={id} active={look.hat === id} onClick={() => onChange({ hat: id, hatColor: c })}>
              {label}
            </Chip>
          ))}
        </Section>
        <Section title="Backpack">
          {BACKPACKS.map(([id, label]) =>
            id === 'none' ? (
              <Chip key={id} active={look.backpack === 'none'} onClick={() => onChange({ backpack: 'none' })}>
                None
              </Chip>
            ) : (
              <Swatch key={id} color={id} label={`${label} backpack`} active={look.backpack === id}
                onClick={() => onChange({ backpack: id })} />
            ),
          )}
        </Section>
        <Section title="Pose">
          {POSES.map(([id, label]) => (
            <Chip key={id} active={look.pose === id} onClick={() => onChange({ pose: id })}>
              {label}
            </Chip>
          ))}
        </Section>
        <Section title="Background">
          {BACKGROUNDS.map(([id, label]) => (
            <Chip key={id} active={look.background === id} onClick={() => onChange({ background: id })}>
              {label}
            </Chip>
          ))}
        </Section>
        <p className="text-sm text-navy-600">
          These choices are free and save automatically. Tap any shop item below to preview it on
          your avatar before you spend coins — purchased items stay unlocked forever.
        </p>
      </section>
    </div>
  );
}
