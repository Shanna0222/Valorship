import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { useStudents } from '../lib/useStudents';
import { usePortal } from '../context/PortalContext';
import { COIN_AWARDS, spendCoins } from '../lib/rewards';
import SetupNotice from '../components/SetupNotice';
import { BadgeShelf } from '../components/BadgeShelf';
import {
  cancelRedemption,
  createCustomReward,
  deleteCustomReward,
  fetchCustomRewards,
  fetchRedemptions,
  fulfillRedemption,
  redeemCustomReward,
  setBadgesEnabled,
  updateCustomReward,
} from '../lib/customRewards';
import AvatarStudioPanel, {
  AVATAR_LOOK_CATEGORIES,
  previewLook,
} from '../components/rewards/AvatarStudioPanel';
import GarageStudioPanel, {
  GARAGE_CONFIG_CATEGORIES,
  previewConfig,
} from '../components/rewards/GarageStudioPanel';
import { DEFAULT_LOOK, type AvatarLook } from '../components/rewards/AvatarCharacter';
import { DEFAULT_GARAGE, type GarageConfig } from '../components/rewards/GarageShowroom';
import type { PreviewState } from '../components/rewards/studioShared';
import {
  AVATAR_LOOK_KEY,
  GARAGE_CONFIG_KEY,
  equippedSnapshot,
  loadLocalStudio,
  makeStudioSave,
  parseStudioSave,
  pickNewer,
  saveLocalStudio,
  serializeStudioSave,
} from '../components/rewards/studioPersistence';
import { useCalmClear } from '../lib/calmClear';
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
  CustomReward,
  RewardItem,
  RewardRarity,
  RewardRedemption,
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
  // Avatar Studio / Garage customization (approved sample designs, now real).
  // Look/config persist in student_loadout extra keys (__avatarLook /
  // __garageConfig JSON strings) plus a per-student localStorage fallback.
  // Previewing a shop item only changes local state — coins move solely in
  // handleUnlock, and student_unlocks rows are never deleted.
  const [avatarLook, setAvatarLook] = useState<AvatarLook>(DEFAULT_LOOK);
  const [garageConfig, setGarageConfig] = useState<GarageConfig>(DEFAULT_GARAGE);
  const [previewItem, setPreviewItem] = useState<RewardItem | null>(null);
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const [loadoutLoadedFor, setLoadoutLoadedFor] = useState<string | null>(null);
  const [studioReadyFor, setStudioReadyFor] = useState<string | null>(null);
  const [studioSaveNotice, setStudioSaveNotice] = useState<string | null>(null);
  const loadoutRef = useRef<StudentLoadout>({});
  const avatarLookRef = useRef<AvatarLook>(DEFAULT_LOOK);
  const garageConfigRef = useRef<GarageConfig>(DEFAULT_GARAGE);
  const studioInitFor = useRef<string | null>(null);
  const studioSaveTimer = useRef<number | null>(null);
  const studioSaveVersion = useRef(0);
  // Local loadout changes not yet confirmed in Supabase; while set, a
  // reload must not clobber them with the older cloud copy.
  const loadoutDirtyFor = useRef<string | null>(null);
  const sceneRef = useRef<HTMLElement | null>(null);
  const calm = useCalmClear(selectedStudent);
  const calmPaused = calm.enabled && calm.reduceAnimations;
  const motion = motionOverride ?? !calmPaused;
  // Badges + parent custom rewards (P8). Kept separate from the shop error
  // state so a missing schema-v2 never blocks the Reward Worlds.
  const [customRewards, setCustomRewards] = useState<CustomReward[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([]);
  const [customUnavailable, setCustomUnavailable] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customNotice, setCustomNotice] = useState<string | null>(null);
  const [busyReward, setBusyReward] = useState<string | null>(null);
  const [busyRedemption, setBusyRedemption] = useState<string | null>(null);
  const [badgesBusy, setBadgesBusy] = useState(false);
  const [badgesError, setBadgesError] = useState<string | null>(null);
  const [badgesNotice, setBadgesNotice] = useState<string | null>(null);
  const [rewardForm, setRewardForm] = useState({
    name: '',
    description: '',
    cost: '50',
    scope: 'all', // 'all' or a student id
  });
  const [editingRewardId, setEditingRewardId] = useState<string | null>(null);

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
    if (!supabase || !user || !selectedStudent) {
      if (selectedStudent) setLoadoutLoadedFor(selectedStudent);
      return;
    }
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
    if (loadoutDirtyFor.current !== selectedStudent) {
      const cloudLoadout = (loadoutRes.data?.equipped as StudentLoadout) ?? {};
      loadoutRef.current = cloudLoadout;
      setLoadout(cloudLoadout);
    }
    setLedger((ledgerRes.data as CoinLedgerEntry[]) ?? []);
    setLoadoutLoadedFor(selectedStudent);
  }, [user, selectedStudent]);

  useEffect(() => {
    reloadStudentRewards();
  }, [reloadStudentRewards]);

  const reloadCustomRewards = useCallback(async () => {
    if (!user) return;
    const [rewardsRes, redemptionsRes] = await Promise.all([
      fetchCustomRewards(user.id),
      fetchRedemptions(user.id),
    ]);
    setCustomRewards(rewardsRes.rewards);
    setRedemptions(redemptionsRes.redemptions);
    setCustomUnavailable(rewardsRes.unavailable || redemptionsRes.unavailable);
    // Only surface load errors that are not the friendly pre-schema state;
    // the section itself explains the schema-v2 setup step.
    const loadError = rewardsRes.error ?? redemptionsRes.error;
    if (loadError && !rewardsRes.unavailable && !redemptionsRes.unavailable) {
      setCustomError(loadError);
    }
  }, [user]);

  useEffect(() => {
    reloadCustomRewards();
  }, [reloadCustomRewards]);

  const stopAllSound = useCallback(() => {
    playerRef.current?.stop();
    setDancing(false);
    setMusicOn(false);
  }, []);

  // Stop music/dance when switching student or world, and on unmount.
  useEffect(() => {
    stopAllSound();
    setPreviewItem(null);
    setMotionOverride(null);
  }, [selectedStudent, world, stopAllSound]);
  useEffect(
    () => () => {
      playerRef.current?.stop();
      if (revTimer.current) window.clearTimeout(revTimer.current);
      // Any pending studio save already wrote its localStorage fallback,
      // so dropping the debounce timer here loses nothing on this device.
      if (studioSaveTimer.current) window.clearTimeout(studioSaveTimer.current);
    },
    [],
  );

  const itemById = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const unlockedIds = useMemo(() => new Set(unlocks.map((u) => u.item_id)), [unlocks]);
  const equipped = useMemo<Record<string, RewardItem>>(() => {
    const map: Record<string, RewardItem> = {};
    Object.entries(loadout).forEach(([category, itemId]) => {
      const item = itemById.get(itemId);
      if (item) map[category] = item;
    });
    return map;
  }, [loadout, itemById]);

  // What the scene shows: saved look/config, with a tapped shop item
  // previewed on top (free, local only), dance pose, and music effect.
  const shownAvatarLook = useMemo<AvatarLook>(() => {
    let look = avatarLook;
    if (previewItem?.world === 'avatar') look = previewLook(look, previewItem);
    if (dancing) look = { ...look, pose: 'dance' };
    return { ...look, motion };
  }, [avatarLook, previewItem, dancing, motion]);
  const shownGarageConfig = useMemo<GarageConfig>(() => {
    let cfg = garageConfig;
    if (previewItem?.world === 'garage') cfg = previewConfig(cfg, previewItem);
    if (musicOn) cfg = { ...cfg, effect: 'notes' };
    return cfg;
  }, [garageConfig, previewItem, musicOn]);

  const categories = world === 'avatar' ? AVATAR_CATEGORIES : GARAGE_CATEGORIES;
  const worldItems = items.filter((i) => i.world === world);


  /* Avatar Studio / Garage persistence ------------------------------------
     Look/config save into student_loadout extra keys (__avatarLook /
     __garageConfig JSON strings; equipped is Record<string,string>) AND a
     per-student localStorage fallback written first, so a failed cloud
     save never loses the student's choices on this device. Every save
     merges over the latest loadout ref — category keys and extra keys
     are never dropped, and student_unlocks is never touched here. */

  function buildStudioLoadout(
    baseLoadout: StudentLoadout,
    look: AvatarLook,
    cfg: GarageConfig,
    savedAt: number,
  ): StudentLoadout {
    return {
      ...baseLoadout,
      [AVATAR_LOOK_KEY]: serializeStudioSave(
        makeStudioSave(look, equippedSnapshot(baseLoadout, AVATAR_LOOK_CATEGORIES), savedAt),
      ),
      [GARAGE_CONFIG_KEY]: serializeStudioSave(
        makeStudioSave(cfg, equippedSnapshot(baseLoadout, GARAGE_CONFIG_CATEGORIES), savedAt),
      ),
    };
  }

  async function upsertLoadout(
    studentId: string,
    nextLoadout: StudentLoadout,
    version: number,
  ): Promise<boolean> {
    if (!supabase || !user) {
      loadoutDirtyFor.current = studentId;
      setStudioSaveNotice('Saved on this device. It will sync to the cloud when you are signed in.');
      return false;
    }
    const { error: err } = await supabase.from('student_loadout').upsert(
      {
        student_id: studentId,
        parent_id: user.id,
        equipped: nextLoadout,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'student_id' },
    );
    if (err) {
      // Graceful failure: choices already live in state + localStorage.
      loadoutDirtyFor.current = studentId;
      setStudioSaveNotice(
        'Saved on this device — the cloud save did not go through, so this look will sync next time it can. Nothing you unlocked is affected.',
      );
      return false;
    }
    if (version === studioSaveVersion.current) {
      if (loadoutDirtyFor.current === studentId) loadoutDirtyFor.current = null;
      setStudioSaveNotice(null);
    }
    return true;
  }

  /** Save look/config (+ any equipped-category change in baseLoadout). */
  function persistStudio(
    studentId: string,
    nextLook: AvatarLook,
    nextCfg: GarageConfig,
    baseLoadout: StudentLoadout = loadoutRef.current,
    immediate = false,
  ): Promise<boolean> {
    const savedAt = Date.now();
    const nextLoadout = buildStudioLoadout(baseLoadout, nextLook, nextCfg, savedAt);
    loadoutRef.current = nextLoadout;
    setLoadout(nextLoadout);
    loadoutDirtyFor.current = studentId;
    saveLocalStudio(studentId, {
      savedAt,
      avatar: makeStudioSave(nextLook, equippedSnapshot(baseLoadout, AVATAR_LOOK_CATEGORIES), savedAt),
      garage: makeStudioSave(nextCfg, equippedSnapshot(baseLoadout, GARAGE_CONFIG_CATEGORIES), savedAt),
      loadout: equippedSnapshot(baseLoadout, [...AVATAR_CATEGORIES, ...GARAGE_CATEGORIES]),
    });
    const version = ++studioSaveVersion.current;
    if (studioSaveTimer.current) window.clearTimeout(studioSaveTimer.current);
    if (immediate) return upsertLoadout(studentId, nextLoadout, version);
    // Debounce rapid customization taps into one cloud upsert. A newer
    // save (higher version) supersedes this snapshot, so a stale debounce
    // can never overwrite a just-equipped item.
    studioSaveTimer.current = window.setTimeout(() => {
      if (version === studioSaveVersion.current) {
        void upsertLoadout(studentId, nextLoadout, version);
      }
    }, 700);
    return Promise.resolve(true);
  }

  function updateAvatarLook(patch: Partial<AvatarLook>) {
    if (!student || studioReadyFor !== student.id) return;
    setPreviewItem(null);
    const next = { ...avatarLookRef.current, ...patch };
    avatarLookRef.current = next;
    setAvatarLook(next);
    void persistStudio(student.id, next, garageConfigRef.current);
  }

  function updateGarageConfig(patch: Partial<GarageConfig>) {
    if (!student || studioReadyFor !== student.id) return;
    setPreviewItem(null);
    const next = { ...garageConfigRef.current, ...patch };
    garageConfigRef.current = next;
    setGarageConfig(next);
    void persistStudio(student.id, avatarLookRef.current, next);
  }

  /** Reflect a bought/equipped catalog item on the character/car and save
      it together with the equipped-category change in one upsert. Dance
      Moves / Music are actions, so they don't rewrite the saved look. */
  function applyItemToStudio(item: RewardItem, baseLoadout: StudentLoadout): Promise<boolean> {
    if (!student) return Promise.resolve(false);
    let nextLook = avatarLookRef.current;
    let nextCfg = garageConfigRef.current;
    if (item.world === 'avatar' && AVATAR_LOOK_CATEGORIES.includes(item.category)) {
      nextLook = previewLook(nextLook, item);
      avatarLookRef.current = nextLook;
      setAvatarLook(nextLook);
    }
    if (item.world === 'garage' && GARAGE_CONFIG_CATEGORIES.includes(item.category)) {
      nextCfg = previewConfig(nextCfg, item);
      garageConfigRef.current = nextCfg;
      setGarageConfig(nextCfg);
    }
    return persistStudio(student.id, nextLook, nextCfg, baseLoadout, true);
  }

  async function equipItem(item: RewardItem) {
    // Safeguard: only owned items can equip; equipping never spends coins
    // and never removes any unlock.
    if (!student || studioReadyFor !== student.id || !unlockedIds.has(item.id)) return;
    setPreviewItem(null);
    setNotice(null);
    await applyItemToStudio(item, { ...loadoutRef.current, [item.category]: item.id });
    setNotice(`${item.name} equipped!`);
  }

  function previewShopItem(item: RewardItem) {
    setPreviewItem((current) => (current?.id === item.id ? null : item));
    sceneRef.current?.scrollIntoView({
      behavior: calmPaused ? 'auto' : 'smooth',
      block: 'start',
    });
  }

  // Initialize look/config once per student, after catalog + loadout load:
  // newer of cloud extra keys vs this device's fallback wins, then any
  // equipped catalog item not yet reflected in the saved look (equipped
  // before this feature, or on another device) is applied on top.
  useEffect(() => {
    if (!selectedStudent || loading || loadoutLoadedFor !== selectedStudent) return;
    if (studioInitFor.current === selectedStudent) return;
    studioInitFor.current = selectedStudent;
    const cloudLoadout = loadoutRef.current;
    const local = loadLocalStudio(selectedStudent);
    const cloudAvatar = parseStudioSave(cloudLoadout[AVATAR_LOOK_KEY], DEFAULT_LOOK);
    const cloudGarage = parseStudioSave(cloudLoadout[GARAGE_CONFIG_KEY], DEFAULT_GARAGE);
    const avatarSave = pickNewer(cloudAvatar, local?.avatar);
    const garageSave = pickNewer(cloudGarage, local?.garage);
    const localNewer =
      !!local &&
      local.savedAt > Math.max(cloudAvatar?.savedAt ?? 0, cloudGarage?.savedAt ?? 0);
    // A newer device copy also restores equipped categories whose cloud
    // save failed. Merge-only: categories are never removed.
    const baseLoadout =
      localNewer && local?.loadout ? { ...cloudLoadout, ...local.loadout } : cloudLoadout;
    let look = avatarSave?.value ?? DEFAULT_LOOK;
    let cfg = garageSave?.value ?? DEFAULT_GARAGE;
    let reapplied = false;
    for (const category of AVATAR_LOOK_CATEGORIES) {
      const item = itemById.get(baseLoadout[category] ?? '');
      if (item && avatarSave?.equipped[category] !== item.id) {
        look = previewLook(look, item);
        reapplied = true;
      }
    }
    for (const category of GARAGE_CONFIG_CATEGORIES) {
      const item = itemById.get(baseLoadout[category] ?? '');
      if (item && garageSave?.equipped[category] !== item.id) {
        cfg = previewConfig(cfg, item);
        reapplied = true;
      }
    }
    avatarLookRef.current = look;
    setAvatarLook(look);
    garageConfigRef.current = cfg;
    setGarageConfig(cfg);
    loadoutRef.current = baseLoadout;
    setLoadout(baseLoadout);
    setStudioReadyFor(selectedStudent);
    if (localNewer || reapplied) {
      // Heal the cloud copy and record which equipped items are reflected.
      void persistStudio(selectedStudent, look, cfg, baseLoadout);
    }
    // persistStudio is stable enough for this once-per-student init.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudent, loading, loadoutLoadedFor, itemById]);

  const previewState: PreviewState | null =
    previewItem && previewItem.world === world
      ? {
          item: previewItem,
          owned: unlockedIds.has(previewItem.id),
          equipped: loadout[previewItem.category] === previewItem.id,
          coins,
          busy: busyItem === previewItem.id,
          onUnlock: (item) => void handleUnlock(item),
          onEquip: (item) => void equipItem(item),
          onStop: () => setPreviewItem(null),
        }
      : null;

  // Custom rewards this student can redeem right now.
  const redeemableRewards = customRewards.filter(
    (reward) => reward.active && (!reward.student_id || reward.student_id === student?.id),
  );
  const pendingRedemptions = redemptions.filter((r) => r.status === 'pending');
  const studentRedemptions = redemptions.filter((r) => r.student_id === student?.id);
  const studentName = (studentId: string) => {
    const match = students.find((s) => s.id === studentId);
    return match ? `${match.first_name} ${match.last_name}` : 'Student';
  };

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

  async function handleUnlock(item: RewardItem) {
    if (!supabase || !user || !student || busyItem || studioReadyFor !== student.id) return;
    // Safeguard: never spend twice on an item that is already owned —
    // purchased items stay unlocked forever, so just equip it instead.
    if (unlockedIds.has(item.id)) {
      await equipItem(item);
      return;
    }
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
    setUnlocks((current) =>
      current.some((u) => u.item_id === item.id)
        ? current
        : [
            ...current,
            {
              id: `local-${item.id}`,
              parent_id: user.id,
              student_id: student.id,
              item_id: item.id,
              unlocked_at: new Date().toISOString(),
            },
          ],
    );
    setPreviewItem(null);
    setNotice(`${item.name} unlocked and equipped! ${spend.balance} Valor Coins left.`);
    await applyItemToStudio(item, { ...loadoutRef.current, [item.category]: item.id });
    await Promise.all([reloadStudentRewards(), reloadStudents()]);
    setBusyItem(null);
  }

  /* Badges toggle + custom rewards (P8) ---------------------------------- */

  async function handleToggleBadges() {
    if (!student || badgesBusy) return;
    const next = student.badges_enabled === false;
    setBadgesBusy(true);
    setBadgesError(null);
    setBadgesNotice(null);
    const { error: err } = await setBadgesEnabled(student.id, next);
    setBadgesBusy(false);
    if (err) {
      setBadgesError(err);
      return;
    }
    setBadgesNotice(
      next
        ? `Badges are back on for ${student.first_name}.`
        : `Badges are off for ${student.first_name}. Earned badges are kept safe.`,
    );
    await reloadStudents();
  }

  function resetRewardForm() {
    setRewardForm({ name: '', description: '', cost: '50', scope: 'all' });
    setEditingRewardId(null);
  }

  async function handleSaveCustomReward() {
    if (!user || busyReward) return;
    if (!rewardForm.cost.trim()) {
      setCustomError('Enter a coin cost (0 makes it free).');
      return;
    }
    const input = {
      studentId: rewardForm.scope === 'all' ? null : rewardForm.scope,
      name: rewardForm.name,
      description: rewardForm.description || null,
      cost: Number(rewardForm.cost),
    };
    setBusyReward(editingRewardId ?? 'new');
    setCustomError(null);
    setCustomNotice(null);
    const result = editingRewardId
      ? await updateCustomReward(editingRewardId, input)
      : await createCustomReward(user.id, input);
    setBusyReward(null);
    if (result.error || !result.reward) {
      setCustomError(result.error ?? 'Could not save that reward.');
      return;
    }
    setCustomNotice(
      editingRewardId
        ? `“${result.reward.name}” updated.`
        : `“${result.reward.name}” is ready to redeem for ${result.reward.cost} Valor Coins.`,
    );
    resetRewardForm();
    await reloadCustomRewards();
  }

  function startEditCustomReward(reward: CustomReward) {
    setEditingRewardId(reward.id);
    setRewardForm({
      name: reward.name,
      description: reward.description ?? '',
      cost: String(reward.cost),
      scope: reward.student_id ?? 'all',
    });
    setCustomError(null);
    setCustomNotice(null);
  }

  async function handleToggleCustomRewardActive(reward: CustomReward) {
    if (busyReward) return;
    setBusyReward(reward.id);
    setCustomError(null);
    setCustomNotice(null);
    const { error: err } = await updateCustomReward(reward.id, { active: !reward.active });
    setBusyReward(null);
    if (err) {
      setCustomError(err);
      return;
    }
    setCustomNotice(
      reward.active ? `“${reward.name}” paused.` : `“${reward.name}” is available again.`,
    );
    await reloadCustomRewards();
  }

  async function handleDeleteCustomReward(reward: CustomReward) {
    if (busyReward) return;
    if (pendingRedemptions.some((r) => r.custom_reward_id === reward.id)) {
      setCustomError(
        `“${reward.name}” has a redemption waiting — fulfill or cancel it before deleting.`,
      );
      return;
    }
    const ok = window.confirm(
      `Delete “${reward.name}” for good? Its redemption history will be deleted too. ` +
        'Pausing keeps the history and can be undone.',
    );
    if (!ok) return;
    setBusyReward(reward.id);
    setCustomError(null);
    setCustomNotice(null);
    const { error: err } = await deleteCustomReward(reward.id);
    setBusyReward(null);
    if (err) {
      setCustomError(err);
      return;
    }
    if (editingRewardId === reward.id) resetRewardForm();
    setCustomNotice(`“${reward.name}” deleted.`);
    await reloadCustomRewards();
  }

  async function handleRedeemCustomReward(reward: CustomReward) {
    if (!user || !student || busyReward) return;
    setBusyReward(reward.id);
    setCustomError(null);
    setCustomNotice(null);
    const result = await redeemCustomReward(user.id, student, reward);
    setBusyReward(null);
    if (result.error || !result.redemption) {
      setCustomError(result.error ?? 'Could not redeem that reward.');
      await reloadStudents();
      return;
    }
    setCustomNotice(
      `🎉 ${student.first_name} redeemed “${reward.name}” for ${reward.cost} Valor Coins! ` +
        'A parent just needs to make it happen.',
    );
    await Promise.all([reloadCustomRewards(), reloadStudents(), reloadStudentRewards()]);
  }

  async function handleFulfillRedemption(redemption: RewardRedemption) {
    if (busyRedemption) return;
    setBusyRedemption(redemption.id);
    setCustomError(null);
    setCustomNotice(null);
    const { error: err } = await fulfillRedemption(redemption.id);
    setBusyRedemption(null);
    if (err) {
      setCustomError(err);
      return;
    }
    setCustomNotice(
      `“${redemption.reward_name}” marked done for ${studentName(redemption.student_id)}.`,
    );
    await reloadCustomRewards();
  }

  async function handleCancelRedemption(redemption: RewardRedemption) {
    if (!user || busyRedemption) return;
    const ok = window.confirm(
      `Cancel “${redemption.reward_name}” and refund ${redemption.cost} Valor Coins ` +
        `to ${studentName(redemption.student_id)}?`,
    );
    if (!ok) return;
    setBusyRedemption(redemption.id);
    setCustomError(null);
    setCustomNotice(null);
    const result = await cancelRedemption(user.id, redemption);
    setBusyRedemption(null);
    if (result.error) {
      setCustomError(result.error);
    } else {
      setCustomNotice(
        `“${redemption.reward_name}” cancelled — ${redemption.cost} Valor Coins refunded.`,
      );
    }
    await Promise.all([reloadCustomRewards(), reloadStudents(), reloadStudentRewards()]);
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
        subtitle="Earn Valor Coins for mastered skills, present days, and great grades. Every student can choose the Avatar Studio, the Garage, or switch between both anytime — customize for free, preview shop items before you buy, and keep everything you unlock forever."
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
                Both worlds are open to {student?.first_name} — switch anytime. Parents approve every mastery.
              </span>
            </div>
          </div>

          {/* Scene + customization studio --------------------------------- */}
          <section
            ref={sceneRef}
            className="card animate-fade-up mx-auto mt-6 w-full max-w-[980px] scroll-mt-4 overflow-hidden"
            style={{ animationDelay: '140ms' }}
          >
            {studioReadyFor !== student?.id ? (
              <div className="px-5 py-14 text-center text-sm font-medium text-navy-500" aria-busy="true">
                Loading {student?.first_name ?? 'your'} saved look…
              </div>
            ) : world === 'avatar' ? (
              <AvatarStudioPanel
                look={avatarLook}
                shownLook={shownAvatarLook}
                onChange={updateAvatarLook}
                motion={motion}
                calmPaused={calmPaused}
                onToggleMotion={() => setMotionOverride(!motion)}
                preview={previewState}
              />
            ) : (
              <GarageStudioPanel
                cfg={garageConfig}
                shownCfg={shownGarageConfig}
                onChange={updateGarageConfig}
                motion={motion}
                calmPaused={calmPaused}
                onToggleMotion={() => setMotionOverride(!motion)}
                preview={previewState}
                revving={revving}
                studentName={student?.first_name ?? 'Student'}
              />
            )}
            {studioSaveNotice && (
              <p className="mx-5 mb-2 rounded-2xl bg-gold-50 px-4 py-2.5 text-sm text-navy-800 ring-1 ring-gold-200" role="status">
                {studioSaveNotice}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3 px-5 pb-6 pt-2">
              {world === 'avatar' ? (
                <>
                  <button type="button" onClick={toggleDance} className="btn-primary px-7 py-3 text-base" aria-pressed={dancing}>
                    {dancing ? 'Stop the music' : 'Dance!'}
                  </button>
                  <span className="text-sm font-medium text-navy-500">
                    {equipped['Dance Moves']
                      ? `Now showing: ${equipped['Dance Moves'].name}`
                      : 'Unlock dance moves below to change the routine.'}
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

          {/* Badges --------------------------------------------------------- */}
          {student && (
            <>
              {!isStudentPortal && badgesError && (
                <div className="alert-error mt-10">{badgesError}</div>
              )}
              {!isStudentPortal && badgesNotice && (
                <div className="alert-success animate-toast-rise mt-10" role="status">
                  <IconSparkle className="h-5 w-5 shrink-0" />
                  {badgesNotice}
                </div>
              )}
              {!isStudentPortal && (
                <div className={`${badgesError || badgesNotice ? 'mt-4' : 'mt-10'} flex flex-wrap items-center justify-between gap-3`}>
                  <p className="text-sm font-medium text-navy-500">
                    Parent control: badges are{' '}
                    <strong className="text-navy-800">
                      {student.badges_enabled === false ? 'off' : 'on'}
                    </strong>{' '}
                    for {student.first_name}.
                  </p>
                  <button
                    type="button"
                    onClick={handleToggleBadges}
                    disabled={badgesBusy}
                    aria-pressed={student.badges_enabled !== false}
                    className="btn-ghost btn-sm"
                  >
                    {badgesBusy
                      ? 'Saving…'
                      : student.badges_enabled === false
                        ? 'Turn badges on'
                        : 'Turn badges off'}
                  </button>
                </div>
              )}
              <div className={!isStudentPortal ? '[&>section]:mt-4' : undefined}>
                <BadgeShelf
                  key={`${student.id}:${student.badges_enabled === false ? 'off' : 'on'}`}
                  student={student}
                />
              </div>
            </>
          )}

          {/* Shop ----------------------------------------------------------- */}
          {items.length === 0 && (
            <div className="card animate-fade-up mt-10">
              <EmptyState icon={<IconRewards className="h-8 w-8" />} title="Reward catalog not loaded yet">
                Run{' '}
                <code className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-[13px] text-navy-800">
                  supabase/schema-rewards.sql
                </code>{' '}
                in your Supabase SQL editor — it adds coin balances and seeds the Avatar
                Studio and Garage shops. Badges and custom rewards below still work.
              </EmptyState>
            </div>
          )}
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
                    const isPreviewing = previewItem?.id === item.id;
                    const affordable = coins >= item.cost;
                    const rarity = RARITY_STYLES[item.rarity];
                    const swatchA = item.style?.primary ?? '#d3a13d';
                    const swatchB = item.style?.secondary ?? '#f6ead0';
                    return (
                      <li
                        key={item.id}
                        onClick={() => previewShopItem(item)}
                        title={`Tap to preview ${item.name} on ${world === 'avatar' ? 'your avatar' : 'your car'} — previewing is free`}
                        className={`card card-hover flex cursor-pointer flex-col p-5 ring-1 ${isPreviewing ? 'ring-2 ring-gold-500' : isEquipped ? 'ring-2 ring-gold-400' : rarity.ring}`}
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
                          <button
                            type="button"
                            aria-pressed={isPreviewing}
                            onClick={(e) => {
                              e.stopPropagation();
                              previewShopItem(item);
                            }}
                            className="btn-ghost btn-sm mb-2 w-full"
                          >
                            {isPreviewing
                              ? '👀 Previewing — tap to stop'
                              : `👀 Preview on ${world === 'avatar' ? 'avatar' : 'car'} (free)`}
                          </button>
                          {unlocked ? (
                            isEquipped ? (
                              <span className="pill w-full justify-center bg-gold-100 py-2 text-[13px] text-gold-800 ring-gold-300">
                                <IconCheck className="h-4 w-4" /> Equipped
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void equipItem(item);
                                }}
                                className="btn-navy btn-sm w-full"
                              >
                                Equip
                              </button>
                            )
                          ) : (
                            <button
                              type="button"
                              disabled={!affordable || busyItem === item.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleUnlock(item);
                              }}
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

          {/* Custom rewards ------------------------------------------------- */}
          <section className="animate-fade-up mt-10" aria-label="Custom rewards">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="section-title">🎁 Custom rewards</h2>
              <span className="text-sm font-medium text-navy-500">
                {isStudentPortal
                  ? 'Spend Valor Coins on rewards your parent made for you.'
                  : 'Rewards you create — students redeem them with Valor Coins.'}
              </span>
            </div>

            {customError && <div className="alert-error mt-4">{customError}</div>}
            {customNotice && (
              <div className="alert-success animate-toast-rise mt-4" role="status">
                <IconSparkle className="h-5 w-5 shrink-0" />
                {customNotice}
              </div>
            )}

            {customUnavailable ? (
              <p className="card mt-4 px-5 py-4 text-sm leading-relaxed text-navy-600">
                Custom rewards are almost ready — run{' '}
                <code className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-[13px] text-navy-800">
                  supabase/schema-v2.sql
                </code>{' '}
                in the Supabase SQL editor, then reload this page.
              </p>
            ) : (
              <>
                {/* Redeem (parent + student portal) */}
                {redeemableRewards.length === 0 ? (
                  <p className="card mt-4 px-5 py-4 text-sm leading-relaxed text-navy-600">
                    {isStudentPortal
                      ? 'No custom rewards yet — ask a parent to create one for you!'
                      : 'No custom rewards for this student yet. Create one below — a movie pick, ' +
                        'a park trip, choosing dinner — and set its coin cost.'}
                  </p>
                ) : (
                  <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {redeemableRewards.map((reward) => {
                      const affordable = coins >= reward.cost;
                      return (
                        <li key={reward.id} className="card card-hover flex flex-col p-5 ring-1 ring-gold-200">
                          <div className="flex items-start justify-between gap-2">
                            <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-gold-100 to-gold-300 text-2xl shadow-soft">
                              🎁
                            </span>
                            <span className="pill bg-gold-50 text-gold-700 ring-gold-200">
                              {reward.student_id ? `For ${studentName(reward.student_id)}` : 'For everyone'}
                            </span>
                          </div>
                          <h3 className="mt-3 font-display text-lg font-semibold leading-snug tracking-tight text-navy-900">
                            {reward.name}
                          </h3>
                          {reward.description && (
                            <p className="mt-1 flex-1 text-[13px] leading-relaxed text-navy-600">
                              {reward.description}
                            </p>
                          )}
                          <button
                            type="button"
                            disabled={!affordable || busyReward === reward.id}
                            onClick={() => handleRedeemCustomReward(reward)}
                            className="btn-primary btn-sm mt-4 w-full"
                            title={affordable ? `Redeem ${reward.name}` : `Needs ${reward.cost - coins} more Valor Coins`}
                          >
                            <ValorCoin className="h-5 w-5" />
                            {busyReward === reward.id
                              ? 'Redeeming…'
                              : affordable
                                ? `Redeem · ${reward.cost}`
                                : `${reward.cost} · need ${reward.cost - coins} more`}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* This student's redemptions */}
                {studentRedemptions.length > 0 && (
                  <div className="card mt-5 p-5 sm:p-6">
                    <h3 className="font-display text-lg font-semibold text-navy-900">
                      {student?.first_name}&rsquo;s redemptions
                    </h3>
                    <ul className="mt-3 divide-y divide-navy-50">
                      {studentRedemptions.slice(0, 6).map((redemption) => (
                        <li key={redemption.id} className="flex flex-wrap items-center gap-2.5 py-2.5 text-sm">
                          <span aria-hidden="true">🎁</span>
                          <span className="min-w-0 flex-1 font-medium text-navy-700">
                            {redemption.reward_name}
                            <span className="ml-2 text-xs font-normal text-navy-400">
                              {new Date(redemption.created_at).toLocaleDateString()} · {redemption.cost} coins
                            </span>
                          </span>
                          {redemption.status === 'pending' && (
                            <span className="pill bg-amber-50 text-amber-700 ring-amber-200">
                              ⏳ Waiting for parent
                            </span>
                          )}
                          {redemption.status === 'fulfilled' && (
                            <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">
                              <IconCheck className="h-3.5 w-3.5" /> Done
                            </span>
                          )}
                          {redemption.status === 'cancelled' && (
                            <span className="pill bg-navy-50 text-navy-500 ring-navy-200">
                              Cancelled · refunded
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Parent controls: pending queue + create/manage */}
                {!isStudentPortal && (
                  <>
                    {pendingRedemptions.length > 0 && (
                      <div className="card mt-5 border-gold-300 p-5 ring-1 ring-gold-200 sm:p-6">
                        <h3 className="font-display text-lg font-semibold text-navy-900">
                          ⏳ Waiting on you ({pendingRedemptions.length})
                        </h3>
                        <ul className="mt-3 divide-y divide-navy-50">
                          {pendingRedemptions.map((redemption) => (
                            <li key={redemption.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                              <span className="min-w-0 flex-1">
                                <span className="block font-semibold text-navy-800">
                                  {redemption.reward_name}
                                </span>
                                <span className="text-xs text-navy-500">
                                  {studentName(redemption.student_id)} ·{' '}
                                  {new Date(redemption.created_at).toLocaleDateString()} ·{' '}
                                  {redemption.cost} Valor Coins
                                </span>
                              </span>
                              <button
                                type="button"
                                disabled={busyRedemption === redemption.id}
                                onClick={() => handleFulfillRedemption(redemption)}
                                className="btn-primary btn-sm"
                              >
                                <IconCheck className="h-4 w-4" />
                                {busyRedemption === redemption.id ? 'Saving…' : 'Mark done'}
                              </button>
                              <button
                                type="button"
                                disabled={busyRedemption === redemption.id}
                                onClick={() => handleCancelRedemption(redemption)}
                                className="btn-danger-ghost btn-sm"
                              >
                                Cancel &amp; refund
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="card mt-5 p-5 sm:p-6">
                      <h3 className="font-display text-lg font-semibold text-navy-900">
                        {editingRewardId ? 'Edit custom reward' : 'Create a custom reward'}
                      </h3>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <label className="label">
                          Reward name
                          <input
                            value={rewardForm.name}
                            onChange={(e) => setRewardForm({ ...rewardForm, name: e.target.value })}
                            placeholder="Pick Friday's movie"
                            className="input"
                            maxLength={120}
                          />
                        </label>
                        <label className="label">
                          Coin cost
                          <input
                            value={rewardForm.cost}
                            onChange={(e) => setRewardForm({ ...rewardForm, cost: e.target.value })}
                            type="number"
                            min={0}
                            step={1}
                            inputMode="numeric"
                            className="input"
                          />
                        </label>
                        <label className="label sm:col-span-2">
                          Description <span className="label-hint">(optional)</span>
                          <input
                            value={rewardForm.description}
                            onChange={(e) => setRewardForm({ ...rewardForm, description: e.target.value })}
                            placeholder="You choose the movie and the snack!"
                            className="input"
                            maxLength={240}
                          />
                        </label>
                        <label className="label">
                          Who can redeem it?
                          <select
                            value={rewardForm.scope}
                            onChange={(e) => setRewardForm({ ...rewardForm, scope: e.target.value })}
                            className="input"
                          >
                            <option value="all">All students</option>
                            {students.map((s) => (
                              <option key={s.id} value={s.id}>
                                Only {s.first_name} {s.last_name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="flex items-end gap-2.5">
                          <button
                            type="button"
                            onClick={handleSaveCustomReward}
                            disabled={busyReward !== null || !rewardForm.name.trim()}
                            className="btn-navy"
                          >
                            {busyReward === 'new' || (editingRewardId && busyReward === editingRewardId)
                              ? 'Saving…'
                              : editingRewardId
                                ? 'Save changes'
                                : 'Create reward'}
                          </button>
                          {editingRewardId && (
                            <button type="button" onClick={resetRewardForm} className="btn-ghost">
                              Cancel edit
                            </button>
                          )}
                        </div>
                      </div>

                      {customRewards.length > 0 && (
                        <>
                          <h4 className="mt-7 text-[11px] font-bold uppercase tracking-[0.16em] text-navy-400">
                            Manage rewards
                          </h4>
                          <ul className="mt-2 divide-y divide-navy-50">
                            {customRewards.map((reward) => (
                              <li key={reward.id} className="flex flex-wrap items-center gap-2.5 py-3 text-sm">
                                <span className="min-w-0 flex-1">
                                  <span className={`block font-semibold ${reward.active ? 'text-navy-800' : 'text-navy-400 line-through'}`}>
                                    {reward.name}
                                  </span>
                                  <span className="text-xs text-navy-500">
                                    {reward.cost} Valor Coins ·{' '}
                                    {reward.student_id ? `only ${studentName(reward.student_id)}` : 'all students'}
                                    {!reward.active && ' · paused'}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => startEditCustomReward(reward)}
                                  className="btn-ghost btn-sm"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  disabled={busyReward === reward.id}
                                  onClick={() => handleToggleCustomRewardActive(reward)}
                                  className="btn-ghost btn-sm"
                                >
                                  {reward.active ? 'Pause' : 'Resume'}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyReward === reward.id}
                                  onClick={() => handleDeleteCustomReward(reward)}
                                  className="btn-danger-ghost btn-sm"
                                >
                                  Delete
                                </button>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
          </section>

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
