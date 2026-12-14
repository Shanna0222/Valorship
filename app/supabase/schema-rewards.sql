-- Valorship — Reward Worlds (Phase 2 gamification)
-- Run AFTER supabase/schema.sql in the Supabase SQL editor.
-- Safe to re-run: columns/tables use "if not exists", seed rows use
-- "on conflict do update" so catalog tweaks apply cleanly.
--
-- Students earn Valor Coins (25 Mastered skill / 5 Present day / 10 for a
-- 90%+ grade) and spend them unlocking items in their chosen world:
-- Avatar Studio (makeup, fashion, jewelry, shoes, dance) or the Garage
-- (muscle cars and music). Either world is open to any student.

-- Per-student world choice + coin balance -----------------------------------
alter table public.students
  add column if not exists reward_world text not null default 'avatar'
    check (reward_world in ('avatar', 'garage'));
alter table public.students
  add column if not exists coins int not null default 0;
alter table public.students
  add column if not exists lifetime_coins int not null default 0;

-- Item catalog (shared, seeded below) ---------------------------------------
create table if not exists public.reward_items (
  id uuid primary key default gen_random_uuid(),
  world text not null check (world in ('avatar', 'garage')),
  category text not null,
  name text not null,
  description text,
  cost int not null check (cost >= 0),
  rarity text not null default 'common'
    check (rarity in ('common', 'rare', 'epic', 'legendary')),
  -- Visual recipe for the SVG scenes: colors + shape variant.
  style jsonb,
  sort_order int not null default 0
);

-- What each student has unlocked --------------------------------------------
create table if not exists public.student_unlocks (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  item_id uuid not null references public.reward_items (id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  unique (student_id, item_id)
);

-- What the student currently has equipped (category -> item id) -------------
create table if not exists public.student_loadout (
  student_id uuid primary key references public.students (id) on delete cascade,
  parent_id uuid not null references auth.users (id) on delete cascade,
  equipped jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Every coin earned or spent -------------------------------------------------
create table if not exists public.coin_ledger (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  amount int not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_student_unlocks_student on public.student_unlocks (student_id);
create index if not exists idx_coin_ledger_student on public.coin_ledger (student_id, created_at);
create index if not exists idx_reward_items_world on public.reward_items (world, sort_order);

-- Row Level Security: parents only ever touch their own family's rows. ------
alter table public.reward_items enable row level security;
alter table public.student_unlocks enable row level security;
alter table public.student_loadout enable row level security;
alter table public.coin_ledger enable row level security;

drop policy if exists "Signed-in users read reward catalog" on public.reward_items;
create policy "Signed-in users read reward catalog" on public.reward_items
  for select using (auth.role() = 'authenticated');

drop policy if exists "Parents manage own unlocks" on public.student_unlocks;
create policy "Parents manage own unlocks" on public.student_unlocks
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

drop policy if exists "Parents manage own loadout" on public.student_loadout;
create policy "Parents manage own loadout" on public.student_loadout
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

drop policy if exists "Parents manage own coin ledger" on public.coin_ledger;
create policy "Parents manage own coin ledger" on public.coin_ledger
  for all using (auth.uid() = parent_id) with check (auth.uid() = parent_id);

-- Seed catalog: 24 Avatar Studio items + 24 Garage items --------------------
insert into public.reward_items (id, world, category, name, description, cost, rarity, style, sort_order) values
  ('a0000000-0000-4000-8000-000000000001', 'avatar', 'Makeup', 'Berry Lipstick', 'A sweet berry-pink lip color for everyday glam.', 25, 'common', '{"primary": "#d64570", "secondary": "#f7c8d3", "accent": "#e88ca0"}'::jsonb, 1),
  ('a0000000-0000-4000-8000-000000000002', 'avatar', 'Makeup', 'Coral Glow', 'Sunny coral lips with a soft peach blush.', 50, 'common', '{"primary": "#f2764f", "secondary": "#ffd9c4", "accent": "#f6a17c"}'::jsonb, 2),
  ('a0000000-0000-4000-8000-000000000003', 'avatar', 'Makeup', 'Violet Dream', 'Shimmery violet eyeshadow and plum lips.', 100, 'rare', '{"primary": "#8b4fa8", "secondary": "#e3c8f2", "accent": "#c77fb8"}'::jsonb, 3),
  ('a0000000-0000-4000-8000-000000000004', 'avatar', 'Makeup', 'Golden Hour Glam', 'Warm gold shimmer, bronze blush, nude-gold lips.', 200, 'epic', '{"primary": "#c58d22", "secondary": "#f6ead0", "accent": "#e0a458"}'::jsonb, 4),
  ('a0000000-0000-4000-8000-000000000005', 'avatar', 'Hair', 'Honey Waves', 'Long honey-blonde waves with soft curls.', 25, 'common', '{"primary": "#d9a441", "secondary": "#f0d79a", "variant": "waves"}'::jsonb, 5),
  ('a0000000-0000-4000-8000-000000000006', 'avatar', 'Hair', 'Chocolate Ponytail', 'High, bouncy ponytail with a gold tie.', 50, 'common', '{"primary": "#5b3a24", "secondary": "#8a5a36", "variant": "ponytail"}'::jsonb, 6),
  ('a0000000-0000-4000-8000-000000000007', 'avatar', 'Hair', 'Bubblegum Pink', 'Candy-pink curls full of bounce.', 125, 'rare', '{"primary": "#f26ba7", "secondary": "#f9b8d4", "variant": "curls"}'::jsonb, 7),
  ('a0000000-0000-4000-8000-000000000008', 'avatar', 'Hair', 'Mermaid Braids', 'Teal-to-violet braids, straight from the sea.', 250, 'epic', '{"primary": "#1f8a9e", "secondary": "#7b5ea7", "variant": "braids"}'::jsonb, 8),
  ('a0000000-0000-4000-8000-000000000009', 'avatar', 'Outfits', 'Denim Daydream', 'Denim jacket, striped tee, and a twirly skirt.', 25, 'common', '{"primary": "#3d5a99", "secondary": "#f2f5fb", "accent": "#e05a7a", "variant": "skirt"}'::jsonb, 9),
  ('a0000000-0000-4000-8000-000000000010', 'avatar', 'Outfits', 'Sunshine Sundress', 'A sunny yellow sundress made for spinning.', 75, 'common', '{"primary": "#f5b921", "secondary": "#fde9b8", "accent": "#f2764f", "variant": "dress"}'::jsonb, 10),
  ('a0000000-0000-4000-8000-000000000011', 'avatar', 'Outfits', 'Starlight Gown', 'A flowing navy gown sprinkled with stars.', 200, 'epic', '{"primary": "#26337f", "secondary": "#7f8fd0", "accent": "#ecd39c", "variant": "gown"}'::jsonb, 11),
  ('a0000000-0000-4000-8000-000000000012', 'avatar', 'Outfits', 'Rainbow Runway', 'Every color of the rainbow, head to hem.', 400, 'legendary', '{"primary": "#e05a7a", "secondary": "#f5b921", "accent": "#2ea6a0", "variant": "rainbow"}'::jsonb, 12),
  ('a0000000-0000-4000-8000-000000000013', 'avatar', 'Jewelry', 'Pearl Studs', 'Classic pearl earrings for any day.', 25, 'common', '{"primary": "#f4ead8", "secondary": "#d9c9a8", "variant": "studs"}'::jsonb, 13),
  ('a0000000-0000-4000-8000-000000000014', 'avatar', 'Jewelry', 'Gold Heart Necklace', 'A shining gold heart on a delicate chain.', 75, 'rare', '{"primary": "#d3a13d", "secondary": "#ecd39c", "variant": "heart"}'::jsonb, 14),
  ('a0000000-0000-4000-8000-000000000015', 'avatar', 'Jewelry', 'Crystal Tiara', 'A sparkling tiara fit for a princess.', 175, 'epic', '{"primary": "#bfe3f2", "secondary": "#ffffff", "accent": "#d3a13d", "variant": "tiara"}'::jsonb, 15),
  ('a0000000-0000-4000-8000-000000000016', 'avatar', 'Jewelry', 'Valor Crown', 'The golden Valor crown — for true champions.', 500, 'legendary', '{"primary": "#d3a13d", "secondary": "#f6ead0", "accent": "#c0392b", "variant": "crown"}'::jsonb, 16),
  ('a0000000-0000-4000-8000-000000000017', 'avatar', 'Shoes', 'Pink Sneakers', 'Comfy pink sneakers with white laces.', 25, 'common', '{"primary": "#f26ba7", "secondary": "#ffffff", "variant": "sneakers"}'::jsonb, 17),
  ('a0000000-0000-4000-8000-000000000018', 'avatar', 'Shoes', 'Sparkle Flats', 'Glittery gold ballet flats.', 60, 'common', '{"primary": "#e0b968", "secondary": "#f6ead0", "variant": "flats"}'::jsonb, 18),
  ('a0000000-0000-4000-8000-000000000019', 'avatar', 'Shoes', 'Ruby Heels', 'Shining ruby-red party heels.', 150, 'rare', '{"primary": "#c0392b", "secondary": "#e5735f", "variant": "heels"}'::jsonb, 19),
  ('a0000000-0000-4000-8000-000000000020', 'avatar', 'Shoes', 'Glass Slippers', 'Magical glass slippers that catch every light.', 350, 'legendary', '{"primary": "#bfe3f2", "secondary": "#ffffff", "accent": "#ecd39c", "variant": "glass"}'::jsonb, 20),
  ('a0000000-0000-4000-8000-000000000021', 'avatar', 'Dance Moves', 'Bounce & Clap', 'The classic happy bounce with a clap.', 25, 'common', '{"variant": "bounce"}'::jsonb, 21),
  ('a0000000-0000-4000-8000-000000000022', 'avatar', 'Dance Moves', 'Twirl Time', 'Graceful twirls like a music-box dancer.', 75, 'rare', '{"variant": "twirl"}'::jsonb, 22),
  ('a0000000-0000-4000-8000-000000000023', 'avatar', 'Dance Moves', 'Wave Rider', 'Smooth arm waves, side to side.', 125, 'rare', '{"variant": "wave"}'::jsonb, 23),
  ('a0000000-0000-4000-8000-000000000024', 'avatar', 'Dance Moves', 'Superstar Spin', 'A full superstar spin with jazz hands.', 250, 'epic', '{"variant": "spin"}'::jsonb, 24),
  ('b0000000-0000-4000-8000-000000000001', 'garage', 'Cars', 'Classic Cruiser', 'A cherry-red classic with chrome shine.', 50, 'common', '{"primary": "#c0392b", "secondary": "#e5735f", "variant": "classic"}'::jsonb, 25),
  ('b0000000-0000-4000-8000-000000000002', 'garage', 'Cars', 'Midnight Muscle', 'Deep navy muscle with gold stripes.', 150, 'rare', '{"primary": "#183154", "secondary": "#d3a13d", "variant": "muscle"}'::jsonb, 26),
  ('b0000000-0000-4000-8000-000000000003', 'garage', 'Cars', 'Sunset Charger', 'Orange-to-pink sunset fade, pure attitude.', 300, 'epic', '{"primary": "#f2764f", "secondary": "#e05a7a", "variant": "charger"}'::jsonb, 27),
  ('b0000000-0000-4000-8000-000000000004', 'garage', 'Cars', 'Golden Valor GT', 'The legendary gold Valor GT. One of one.', 500, 'legendary', '{"primary": "#d3a13d", "secondary": "#f6ead0", "variant": "gt"}'::jsonb, 28),
  ('b0000000-0000-4000-8000-000000000005', 'garage', 'Paint', 'Candy Apple', 'Glossy candy-apple red paint.', 25, 'common', '{"primary": "#d42b2b", "secondary": "#ff8a7a"}'::jsonb, 29),
  ('b0000000-0000-4000-8000-000000000006', 'garage', 'Paint', 'Ocean Teal', 'Deep ocean teal with a metallic sparkle.', 60, 'common', '{"primary": "#12707e", "secondary": "#3fc1c9"}'::jsonb, 30),
  ('b0000000-0000-4000-8000-000000000007', 'garage', 'Paint', 'Royal Purple', 'Rich royal purple, fit for a king of the road.', 125, 'rare', '{"primary": "#5b2a86", "secondary": "#9b6dd6"}'::jsonb, 31),
  ('b0000000-0000-4000-8000-000000000008', 'garage', 'Paint', 'Galaxy Flake', 'Black paint full of glittering galaxy flakes.', 275, 'epic', '{"primary": "#14142b", "secondary": "#7f8fd0", "accent": "#ecd39c"}'::jsonb, 32),
  ('b0000000-0000-4000-8000-000000000009', 'garage', 'Wheels', 'Chrome Rims', 'Shining chrome rims that catch the sun.', 50, 'common', '{"primary": "#d7dde6", "secondary": "#8fa1b5", "variant": "chrome"}'::jsonb, 33),
  ('b0000000-0000-4000-8000-000000000010', 'garage', 'Wheels', 'Gold Spokes', 'Golden spoke wheels, lowrider style.', 125, 'rare', '{"primary": "#d3a13d", "secondary": "#ecd39c", "variant": "spokes"}'::jsonb, 34),
  ('b0000000-0000-4000-8000-000000000011', 'garage', 'Wheels', 'Racing Slicks', 'Wide racing slicks with white lettering.', 200, 'epic', '{"primary": "#22252b", "secondary": "#f2f5fb", "variant": "slicks"}'::jsonb, 35),
  ('b0000000-0000-4000-8000-000000000012', 'garage', 'Wheels', 'Neon Glow Rims', 'Rims that glow electric blue at night.', 325, 'legendary', '{"primary": "#27c4e8", "secondary": "#bfefff", "variant": "neon"}'::jsonb, 36),
  ('b0000000-0000-4000-8000-000000000013', 'garage', 'Engine', 'Hood Scoop', 'A bold hood scoop that means business.', 75, 'common', '{"variant": "scoop"}'::jsonb, 37),
  ('b0000000-0000-4000-8000-000000000014', 'garage', 'Engine', 'Chrome Blower', 'A towering chrome supercharger.', 175, 'rare', '{"variant": "blower"}'::jsonb, 38),
  ('b0000000-0000-4000-8000-000000000015', 'garage', 'Engine', 'Side Pipes', 'Chrome side pipes with a deep rumble.', 225, 'epic', '{"variant": "pipes"}'::jsonb, 39),
  ('b0000000-0000-4000-8000-000000000016', 'garage', 'Engine', 'Flame Thrower', 'Exhaust flames on every rev. Legendary.', 450, 'legendary', '{"variant": "flames"}'::jsonb, 40),
  ('b0000000-0000-4000-8000-000000000017', 'garage', 'Garage Decor', 'Tool Wall', 'A tidy wall of shiny tools.', 25, 'common', '{"variant": "tools"}'::jsonb, 41),
  ('b0000000-0000-4000-8000-000000000018', 'garage', 'Garage Decor', 'Racing Posters', 'Posters of legendary races.', 50, 'common', '{"variant": "posters"}'::jsonb, 42),
  ('b0000000-0000-4000-8000-000000000019', 'garage', 'Garage Decor', 'Neon Valor Sign', 'A buzzing gold neon VALOR sign.', 150, 'rare', '{"variant": "neon"}'::jsonb, 43),
  ('b0000000-0000-4000-8000-000000000020', 'garage', 'Garage Decor', 'Trophy Shelf', 'A shelf of golden trophies you earned.', 300, 'epic', '{"variant": "trophies"}'::jsonb, 44),
  ('b0000000-0000-4000-8000-000000000021', 'garage', 'Music', 'Garage Rock', 'Crunchy guitar riffs for wrenching.', 25, 'common', '{"variant": "rock"}'::jsonb, 45),
  ('b0000000-0000-4000-8000-000000000022', 'garage', 'Music', 'Cruisin Classics', 'Old-school cruising tunes.', 75, 'common', '{"variant": "cruise"}'::jsonb, 46),
  ('b0000000-0000-4000-8000-000000000023', 'garage', 'Music', 'Turbo Beats', 'Fast electronic beats for race day.', 150, 'rare', '{"variant": "turbo"}'::jsonb, 47),
  ('b0000000-0000-4000-8000-000000000024', 'garage', 'Music', 'Stadium Anthem', 'Big drums and a crowd-sized chorus.', 300, 'epic', '{"variant": "anthem"}'::jsonb, 48)
on conflict (id) do update set
  world = excluded.world,
  category = excluded.category,
  name = excluded.name,
  description = excluded.description,
  cost = excluded.cost,
  rarity = excluded.rarity,
  style = excluded.style,
  sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- Data API grants (IMPORTANT).
-- New Supabase projects do NOT automatically grant table access to the
-- `authenticated` role for tables created in the SQL editor. Without these
-- grants the app gets "permission denied for table ..." even with correct
-- RLS policies. Family data is full CRUD (still fenced by RLS above);
-- the reward catalog is read-only for signed-in users.
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.student_unlocks,
  public.student_loadout,
  public.coin_ledger
to authenticated;

grant select on public.reward_items to authenticated;

-- Future tables created by this role inherit access automatically.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
