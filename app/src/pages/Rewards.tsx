import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import { usePortal } from '../context/PortalContext';
import { COIN_AWARDS, spendCoins } from '../lib/rewards';
import SetupNotice from '../components/SetupNotice';
import AvatarScene, { type EquippedMap } from '../components/rewards/AvatarScene';
import GarageScene from '../components/rewards/GarageScene';
import { BeatPlayer, coinChime, revEngine, type BeatKind } from '../components/rewards/audio';
import {
  Avatar,
  EmptyState,
  IconCheck,
  IconRewards,
  IconSparkle,
  IconStudents,
  LoadingState,
  PageHeader,
  ValorCoin,
} from '../components/ui';
import type {
  CoinLedgerEntry,
  RewardItem,
  RewardRarity,
  RewardWorld,
  StudentLoadout,
  StudentUnlock,
} from '../lib/types';

const AVATAR_CATEGORIES = ['Makeup', 'Hair', 'Outfits', 'Jewelry', 'Shoes', 'Dance Moves'];
const GARAGE_CATEGORIES = ['Cars', 'Paint', 'Wheels', 'Engine', 'Garage Decor', 'Music'];

const RARITY_STYLES: Record<RewardRarity, { pill: string; ring: string; label: string }> = {
  common: { pill: 'bg-navy-50 text-navy-600 ring-navy-200', ring: 'ring-navy-100', label: 'Common' },
  rare: { pill: 'bg-sky-50 text-sky-700 ring-sky-200', ring: 'ring-sky-200', label: 'Rare' },
  epic: { pill: 'bg-purple-50 text-purple-700 ring-purple-200', ring: 'ring-purple-200', label: 'Epic' },
  legendary: { pill: 'bg-gold-50 text-gold-700 ring-gold-300', ring: 'ring-gold-300', label: 'Legendary' },
};

const MUSIC_BEATS: Record<string, BeatKind> = {
  rock: 'rock',
  cruise: 'cruise',
  turbo: 'turbo',
  anthem: 'anthem',
};

/** Little category glyph drawn over the item's color swatch. */
function CategoryGlyph({ category, className = 'h-7 w-7' }: { category: string; className?: string }) {
  const paths: Record<string, React.ReactNode> = {
    Makeup: <path d="M9 21v-8h6v8M10 13V6.5C10 4 12 3 14.5 3.5L14 13" />,
    Hair: <path d="M6 21c-1-6 0-12 6-15 6 3 7 9 6 15M9 21c-.5-4 0-8 3-10 3 2 3.5 6 3 10" />,
    Outfits: <path d="M9 4 4 8l3 3v9h10v-9l3-3-5-4a3 3 0 0 1-6 0Z" />,
    Jewelry: <><circle cx="12" cy="15" r="5.5" /><path d="m9 5 3 4.5L15 5M9 5h6" /></>,
    Shoes: <path d="M3 17c4 0 7-1 9-4l2-3 2 4c2 .5 5 1 5 3v2H3Z" />,
    'Dance Moves': <path d="M9 18V6l10-2v11M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm10-3a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />,
    Cars: <path d="M4 16l2-6c4-1 8-1 12 0l2 6M4 16h16M4 16v3h3v-2h10v2h3v-3M7.5 13.5h.01M16.5 13.5h.01" />,
    Paint: <path d="M12 3c3 4.5 6 8 6 11a6 6 0 1 1-12 0c0-3 3-6.5 6-11Z" />,
    Wheels: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.5" /><path d="M12 3.5v6M12 14.5v6M3.5 12h6M14.5 12h6" /></>,
    Engine: <path d="M7 10V7h4V5h4v3h4v4h2v6h-3v3H8v-3H5v-6h2Zm4 3v4h4v-4" />,
    'Garage Decor': <path d="M12 4l2.2 4.8L19.5 10l-3.8 3.6 1 5.2L12 16.3l-4.7 2.5 1-5.2L4.5 10l5.3-1.2Z" />,
    Music: <path d="M9 18V6l10-2v11M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm10-3a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />,
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {paths[category] ?? paths['Garage Decor']}
    </svg>
  );
}

export default function Rewards() {
  const { user, configured } = useAuth();
  const { isStudentPortal } = usePortal();
  const { students, loading: studentsLoading, reload: reloadStudents, selectedStudent, selectStudent } = useStudents();
  const [items, setItems] = useState<RewardItem[]>([]);
  const [unlocks, setUnlocks] = useState<StudentUnlock[]>([]);
  const [loadout, setLoadout] = useState<StudentLoadout>({});
  const [ledger, setLedger] = useState<CoinLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dancing, setDancing] = useState(false);
  const [revving, setRevving] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const playerRef = useRef<BeatPlayer | null>(null);
  const revTimer = useRef<number | null>(null);

  const student = students.find((s) => s.id === selectedStudent);
  const world: RewardWorld = student?.reward_world ?? 'avatar';
  const coins = student?.coins ?? 0;


  // Catalog once.
  useEffect(() => {
    if (!supabase || !user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error: err } = await supabase
        .from('reward_items')
        .select('*')
        .order('sort_order');
      if (cancelled) return;
      if (err) setError(err.message);
      setItems((data as RewardItem[]) ?? []);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const reloadStudentRewards = useCallback(async () => {
    if (!supabase || !user || !selectedStudent) return;
    const [unlockRes, loadoutRes, ledgerRes] = await Promise.all([
      supabase.from('student_unlocks').select('*').eq('student_id', selectedStudent),
      supabase.from('student_loadout').select('*').eq('student_id', selectedStudent).maybeSingle(),
      supabase
        .from('coin_ledger')
        .select('*')
        .eq('student_id', selectedStudent)
        .order('created_at', { ascending: false })
        .limit(6),
    ]);
    if (unlockRes.error) setError(unlockRes.error.message);
    setUnlocks((unlockRes.data as StudentUnlock[]) ?? []);
    setLoadout((loadoutRes.data?.equipped as StudentLoadout) ?? {});
    setLedger((ledgerRes.data as CoinLedgerEntry[]) ?? []);
  }, [user, selectedStudent]);

  useEffect(() => {
    reloadStudentRewards();
  }, [reloadStudentRewards]);

  const stopAllSound = useCallback(() => {
    playerRef.current?.stop();
    setDancing(false);
    setMusicOn(false);
  }, []);

  // Stop music/dance when switching student or world, and on unmount.
  useEffect(() => {
    stopAllSound();
  }, [selectedStudent, world, stopAllSound]);
  useEffect(
    () => () => {
      playerRef.current?.stop();
      if (revTimer.current) window.clearTimeout(revTimer.current);
    },
    [],
  );

  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const unlockedIds = useMemo(() => new Set(unlocks.map((u) => u.item_id)), [unlocks]);
  const equipped = useMemo<EquippedMap>(() => {
    const map: EquippedMap = {};
    Object.entries(loadout).forEach(([category, itemId]) => {
      const item = itemById.get(itemId);
      if (item) map[category] = item;
    });
    return map;
  }, [loadout, itemById]);

  const categories = world === 'avatar' ? AVATAR_CATEGORIES : GARAGE_CATEGORIES;
  const worldItems = items.filter((i) => i.world === world);

  if (!configured) return <SetupNotice />;

  async function setWorld(next: RewardWorld) {
    if (!supabase || !student || next === world) return;
    const { error: err } = await supabase
      .from('students')
      .update({ reward_world: next })
      .eq('id', student.id);
    if (err) setError(err.message);
    else reloadStudents();
  }

  async function saveLoadout(next: StudentLoadout) {
    if (!supabase || !user || !student) return;
    setLoadout(next);
    const { error: err } = await supabase.from('student_loadout').upsert(
      {
        student_id: student.id,
        parent_id: user.id,
        equipped: next,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id' },
    );
    if (err) setError(err.message);
  }

  async function handleUnlock(item: RewardItem) {
    if (!supabase || !user || !student) return;
    setBusyItem(item.id);
    setError(null);
    setNotice(null);
    const spend = await spendCoins(user.id, student.id, item.cost, `Unlocked ${item.name}`);
    if (spend.error || spend.balance === null) {
      setError(spend.error ?? 'Could not spend coins.');
      setBusyItem(null);
      return;
    }
    const { error: err } = await supabase.from('student_unlocks').insert({
      parent_id: user.id,
      student_id: student.id,
      item_id: item.id,
    });
    if (err) {
      setError(err.message);
      setBusyItem(null);
      reloadStudents();
      return;
    }
    coinChime();
    setNotice(`${item.name} unlocked and equipped! ${spend.balance} Valor Coins left.`);
    await saveLoadout({ ...loadout, [item.category]: item.id });
    await Promise.all([reloadStudentRewards(), reloadStudents()]);
    setBusyItem(null);
  }

  function toggleDance() {
    if (!playerRef.current) playerRef.current = new BeatPlayer();
    if (dancing) {
      playerRef.current.stop();
      setDancing(false);
    } else {
      playerRef.current.start('pop');
      setDancing(true);
    }
  }

  function handleRev() {
    revEngine(equipped['Engine']?.style?.variant === 'flames');
    setRevving(true);
    if (revTimer.current) window.clearTimeout(revTimer.current);
    revTimer.current = window.setTimeout(() => setRevving(false), 2000);
  }

  function toggleMusic() {
    if (!playerRef.current) playerRef.current = new BeatPlayer();
    if (musicOn) {
      playerRef.current.stop();
      setMusicOn(false);
    } else {
      const variant = equipped['Music']?.style?.variant ?? 'rock';
      playerRef.current.start(MUSIC_BEATS[variant] ?? 'rock');
      setMusicOn(true);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Reward Worlds"
        title={world === 'avatar' ? 'Avatar Studio' : 'The Garage'}
        subtitle="Earn Valor Coins for mastered skills, present days, and great grades — then spend them on makeup, fashion, and dance moves, or build the muscle car of your dreams."
      />

      {error && <div className="alert-error mt-6">{error}</div>}
      {notice && (
        <div className="alert-success animate-toast-rise mt-6">
          <IconSparkle className="h-5 w-5 shrink-0" />
          {notice}
        </div>
      )}

      {studentsLoading || loading ? (
        <LoadingState label="Loading reward worlds…" />
      ) : students.length === 0 ? (
        <div className="card animate-fade-up mt-8">
          <EmptyState
            icon={<IconStudents className="h-8 w-8" />}
            title="Add a student first"
            actionTo="/students"
            actionLabel="Go to Students"
          >
            Reward Worlds are per child — add a student profile, pick their world, and
            start earning Valor Coins.
          </EmptyState>
        </div>
      ) : items.length === 0 ? (
        <div className="card animate-fade-up mt-8">
          <EmptyState icon={<IconRewards className="h-8 w-8" />} title="Reward catalog not loaded yet">
            Run{' '}
            <code className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-[13px] text-navy-800">
              supabase/schema-rewards.sql
            </code>{' '}
            in your Supabase SQL editor — it adds coin balances and seeds the Avatar
            Studio and Garage shops.
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Student + coins + world toggle ------------------------------- */}
          <div className="card animate-fade-up mt-8 p-5 sm:p-6" style={{ animationDelay: '60ms' }}>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
              {!isStudentPortal && (
              <label className="label">
                Student
                <select
                  value={selectedStudent}
                  onChange={(e) => selectStudent(e.target.value)}
                  className="input w-auto min-w-[200px] rounded-full font-semibold"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.first_name} {s.last_name}
                    </option>
                  ))}
                </select>
              </label>
              )}

              <div className="flex items-center gap-3">
                <span className="coin-shine relative inline-flex overflow-hidden rounded-full">
                  <ValorCoin className="h-14 w-14 drop-shadow-[0_6px_14px_rgba(197,141,34,0.5)]" />
                </span>
                <span>
                  <span className="block font-display text-3xl font-bold leading-none text-navy-900">
                    {coins}
                    <span className="ml-1.5 text-base font-semibold text-gold-600">Valor Coins</span>
                  </span>
                  <span className="mt-1 block text-xs font-medium text-navy-500">
                    {student?.lifetime_coins ?? 0} earned all-time
                  </span>
                </span>
              </div>

              <div className="ml-auto flex rounded-full border border-navy-200 bg-cream-50 p-1" role="group" aria-label="Choose reward world">
                {(
                  [
                    { value: 'avatar', label: 'Avatar Studio' },
                    { value: 'garage', label: 'Garage' },
                  ] as { value: RewardWorld; label: string }[]
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={world === option.value}
                    onClick={() => setWorld(option.value)}
                    className={`chip-filter ${
                      world === option.value
                        ? 'bg-gradient-to-r from-gold-300 to-gold-500 text-navy-950 shadow-gold'
                        : 'text-navy-600 hover:text-navy-900'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2 border-t border-navy-50 pt-4 text-xs font-semibold text-navy-600">
              <span className="pill bg-gold-50 text-gold-700 ring-gold-200">
                Master a skill · +{COIN_AWARDS.mastery}
              </span>
              <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">
                Present day · +{COIN_AWARDS.attendancePresent}
              </span>
              <span className="pill bg-sky-50 text-sky-700 ring-sky-200">
                Grade of 90%+ · +{COIN_AWARDS.grade90}
              </span>
              <span className="ml-auto hidden items-center gap-2 sm:flex">
                {student && <Avatar firstName={student.first_name} lastName={student.last_name} size="h-7 w-7 text-[11px]" />}
                {student?.first_name}&rsquo;s world, {student?.first_name}&rsquo;s rules — parents approve every mastery.
              </span>
            </div>
          </div>

          {/* Scene ---------------------------------------------------------- */}
          <section
            className={`card animate-fade-up mx-auto mt-6 w-full overflow-hidden ${
              world === 'avatar' ? 'max-w-[600px]' : 'max-w-[980px]'
            }`}
            style={{ animationDelay: '140ms' }}
          >
            <div className="px-3 pt-3 sm:px-4 sm:pt-4">
              {world === 'avatar' ? (
                <AvatarScene equipped={equipped} dancing={dancing} studentName={student?.first_name ?? 'Student'} />
              ) : (
                <GarageScene equipped={equipped} revving={revving} studentName={student?.first_name ?? 'Student'} />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 px-5 pb-6 pt-2">
              {world === 'avatar' ? (
                <>
                  <button type="button" onClick={toggleDance} className="btn-primary px-7 py-3 text-base" aria-pressed={dancing}>
                    {dancing ? 'Stop the music' : 'Dance!'}
                  </button>
                  <span className="text-sm font-medium text-navy-500">
                    {equipped['Dance Moves']
                      ? `Now showing: ${equipped['Dance Moves'].name}`
                      : 'Unlock dance moves below to change her routine.'}
                  </span>
                </>
              ) : (
                <>
                  <button type="button" onClick={handleRev} className="btn-primary px-7 py-3 text-base">
                    Rev the engine
                  </button>
                  <button type="button" onClick={toggleMusic} className="btn-navy px-6 py-3 text-base" aria-pressed={musicOn}>
                    {musicOn ? 'Music off' : 'Garage music'}
                  </button>
                  <span className="text-sm font-medium text-navy-500">
                    {equipped['Music']
                      ? `On the radio: ${equipped['Music'].name}`
                      : 'Unlock music below to change the station.'}
                  </span>
                </>
              )}
            </div>
          </section>

          {/* Shop ----------------------------------------------------------- */}
          {categories.map((category, ci) => {
            const categoryItems = worldItems.filter((i) => i.category === category);
            if (categoryItems.length === 0) return null;
            return (
              <section key={category} className="animate-fade-up mt-10" style={{ animationDelay: `${180 + ci * 60}ms` }}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="section-title">{category}</h2>
                  <span className="text-sm font-medium text-navy-500">
                    {categoryItems.filter((i) => unlockedIds.has(i.id)).length} of {categoryItems.length} unlocked
                  </span>
                </div>
                <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {categoryItems.map((item) => {
                    const unlocked = unlockedIds.has(item.id);
                    const isEquipped = loadout[category] === item.id;
                    const affordable = coins >= item.cost;
                    const rarity = RARITY_STYLES[item.rarity];
                    const swatchA = item.style?.primary ?? '#d3a13d';
                    const swatchB = item.style?.secondary ?? '#f6ead0';
                    return (
                      <li
                        key={item.id}
                        className={`card card-hover flex flex-col p-5 ring-1 ${isEquipped ? 'ring-2 ring-gold-400' : rarity.ring}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className="flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-soft ring-1 ring-black/5"
                            style={{ background: `linear-gradient(135deg, ${swatchB}, ${swatchA})` }}
                          >
                            <CategoryGlyph category={category} />
                          </span>
                          <span className={`pill ${rarity.pill}`}>{rarity.label}</span>
                        </div>
                        <h3 className="mt-3.5 font-display text-lg font-semibold leading-snug tracking-tight text-navy-900">
                          {item.name}
                        </h3>
                        <p className="mt-1 flex-1 text-[13px] leading-relaxed text-navy-600">
                          {item.description}
                        </p>
                        <div className="mt-4">
                          {unlocked ? (
                            isEquipped ? (
                              <span className="pill w-full justify-center bg-gold-100 py-2 text-[13px] text-gold-800 ring-gold-300">
                                <IconCheck className="h-4 w-4" /> Equipped
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => saveLoadout({ ...loadout, [category]: item.id })}
                                className="btn-navy btn-sm w-full"
                              >
                                Equip
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              disabled={!affordable || busyItem === item.id}
                              onClick={() => handleUnlock(item)}
                              className="btn-primary btn-sm w-full"
                              title={affordable ? `Unlock ${item.name}` : `Needs ${item.cost - coins} more Valor Coins`}
                            >
                              <ValorCoin className="h-5 w-5" />
                              {busyItem === item.id
                                ? 'Unlocking…'
                                : affordable
                                  ? `Unlock · ${item.cost}`
                                  : `${item.cost} · need ${item.cost - coins} more`}
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

          {/* Recent coin activity ------------------------------------------- */}
          {ledger.length > 0 && (
            <section className="card animate-fade-up mt-10 p-6" style={{ animationDelay: '220ms' }}>
              <h2 className="section-title">Recent coin activity</h2>
              <ul className="mt-4 divide-y divide-navy-50">
                {ledger.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-3 py-3 text-sm">
                    <ValorCoin className="h-7 w-7 shrink-0" />
                    <span className="min-w-0 flex-1 truncate font-medium text-navy-700">{entry.reason}</span>
                    <span className="hidden text-xs text-navy-400 sm:block">
                      {new Date(entry.created_at).toLocaleDateString()}
                    </span>
                    <span className={`font-display text-base font-bold ${entry.amount >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {entry.amount >= 0 ? `+${entry.amount}` : entry.amount}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
