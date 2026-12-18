import type { ReactNode } from 'react';
import { ValorCoin } from '../ui';
import type { RewardItem } from '../../lib/types';

/* Shared bits for the Avatar Studio / Garage customization panels.
   Extracted from the approved AvatarSample / GarageSample designs. */

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-navy-500">{title}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-[40px] rounded-full px-3 py-1.5 text-sm font-semibold ring-1 transition ${
        active
          ? 'bg-navy-800 text-white ring-navy-800'
          : 'bg-white text-navy-700 ring-navy-200 hover:ring-gold-400'
      }`}
    >
      {children}
    </button>
  );
}

export function Swatch({
  color,
  label,
  active,
  onClick,
}: {
  color: string;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`h-10 w-10 rounded-full ring-2 ring-offset-2 transition ${
        active ? 'ring-gold-500' : 'ring-navy-100 hover:ring-gold-300'
      }`}
      style={{ background: color }}
    />
  );
}

export interface PreviewState {
  item: RewardItem;
  owned: boolean;
  equipped: boolean;
  coins: number;
  busy: boolean;
  onUnlock: (item: RewardItem) => void;
  onEquip: (item: RewardItem) => void;
  onStop: () => void;
}

/**
 * Preview-before-buy banner. Previewing never spends coins — only the
 * explicit Unlock button does (via Rewards' handleUnlock/spendCoins),
 * and owned items equip via saveLoadout.
 */
export function PreviewBanner({ preview, sceneLabel }: { preview: PreviewState; sceneLabel: string }) {
  const { item, owned, equipped, coins, busy, onUnlock, onEquip, onStop } = preview;
  const affordable = coins >= item.cost;
  return (
    <div className="mt-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-gold-300" role="status">
      <p className="font-bold text-navy-900">
        Previewing on {sceneLabel}: {item.name}
      </p>
      {item.description && <p className="text-sm text-navy-600">{item.description}</p>}
      <p className="mt-1 text-sm font-semibold text-navy-800">
        {equipped
          ? '✓ This is already equipped.'
          : owned
            ? '✓ Already owned — equip it to keep this look. Owned items stay unlocked forever.'
            : affordable
              ? `Costs ${item.cost} Valor Coins. Previewing is free — tap Unlock to buy it and keep it forever.`
              : `Costs ${item.cost} Valor Coins — ${item.cost - coins} more to earn. Previewing is free.`}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {!owned && (
          <button
            type="button"
            disabled={!affordable || busy}
            onClick={() => onUnlock(item)}
            className="btn-primary btn-sm"
            title={affordable ? `Unlock ${item.name}` : `Needs ${item.cost - coins} more Valor Coins`}
          >
            <ValorCoin className="h-5 w-5" />
            {busy ? 'Unlocking…' : affordable ? `Unlock · ${item.cost}` : `${item.cost} · need ${item.cost - coins} more`}
          </button>
        )}
        {owned && !equipped && (
          <button type="button" disabled={busy} onClick={() => onEquip(item)} className="btn-navy btn-sm">
            Equip {item.name}
          </button>
        )}
        <button
          type="button"
          onClick={onStop}
          className="min-h-[40px] rounded-full bg-navy-800 px-4 py-1.5 text-sm font-bold text-white"
        >
          Stop previewing
        </button>
      </div>
    </div>
  );
}

export function MotionToggle({
  motion,
  calmPaused,
  onToggle,
}: {
  motion: boolean;
  calmPaused: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <Chip active={motion} onClick={onToggle}>
        {motion ? '⏸ Pause movement' : '▶ Gentle movement'}
      </Chip>
      {calmPaused && (
        <span className="self-center text-sm text-navy-600">
          🌿 Calm &amp; Clear is on — movement starts paused.
        </span>
      )}
    </>
  );
}
