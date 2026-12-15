import { supabase } from './supabaseClient';
import { awardCoins, spendCoins } from './rewards';
import { isMissingBadgeSchema } from './badges';
import type { CustomReward, RewardRedemption, Student } from './types';

/* ---------------------------------------------------------------------------
   Parent-created custom rewards (P8, supabase/schema-v2.sql).

   A parent creates rewards ("Pick Friday's movie — 50 coins") for one
   student or for all students (student_id = null). The student redeems with
   Valor Coins; the redemption sits `pending` until the parent fulfills it
   or cancels it (cancelling refunds the coins via awardCoins).

   Graceful pre-schema: fetches report `unavailable`, mutations return a
   friendly error. Nothing here throws.
--------------------------------------------------------------------------- */

export interface CustomRewardsResult {
  rewards: CustomReward[];
  unavailable: boolean;
  error: string | null;
}

export interface RedemptionsResult {
  redemptions: RewardRedemption[];
  unavailable: boolean;
  error: string | null;
}

const SETUP_HINT =
  'Custom rewards need supabase/schema-v2.sql — run it in the Supabase SQL editor, then reload.';

function friendlyError(error: { message: string; code?: string }): string {
  return isMissingBadgeSchema(error) ? SETUP_HINT : error.message;
}

/** All of the parent's custom rewards (active and paused), newest first. */
export async function fetchCustomRewards(parentId: string): Promise<CustomRewardsResult> {
  if (!supabase || !parentId) return { rewards: [], unavailable: true, error: null };
  try {
    const { data, error } = await supabase
      .from('custom_rewards')
      .select('*')
      .eq('parent_id', parentId)
      .order('created_at', { ascending: false });
    if (error) {
      return { rewards: [], unavailable: isMissingBadgeSchema(error), error: friendlyError(error) };
    }
    return { rewards: (data as CustomReward[]) ?? [], unavailable: false, error: null };
  } catch (err) {
    return {
      rewards: [],
      unavailable: true,
      error: err instanceof Error ? err.message : 'Could not load custom rewards.',
    };
  }
}

/**
 * Redemptions for the parent (all students, newest first), or just one
 * student's when studentId is given.
 */
export async function fetchRedemptions(
  parentId: string,
  studentId?: string,
): Promise<RedemptionsResult> {
  if (!supabase || !parentId) return { redemptions: [], unavailable: true, error: null };
  try {
    let query = supabase
      .from('reward_redemptions')
      .select('*')
      .eq('parent_id', parentId)
      .order('created_at', { ascending: false });
    if (studentId) query = query.eq('student_id', studentId);
    const { data, error } = await query;
    if (error) {
      return {
        redemptions: [],
        unavailable: isMissingBadgeSchema(error),
        error: friendlyError(error),
      };
    }
    return { redemptions: (data as RewardRedemption[]) ?? [], unavailable: false, error: null };
  } catch (err) {
    return {
      redemptions: [],
      unavailable: true,
      error: err instanceof Error ? err.message : 'Could not load redemptions.',
    };
  }
}

export interface CustomRewardInput {
  /** null = available to every student in the family. */
  studentId: string | null;
  name: string;
  description: string | null;
  cost: number;
}

function validateInput(input: CustomRewardInput): string | null {
  if (!input.name.trim()) return 'Give the reward a name.';
  if (!Number.isInteger(input.cost) || input.cost < 0) {
    return 'Coin cost must be a whole number, 0 or more.';
  }
  if (input.cost > 100_000) return 'That coin cost looks too big — check the number.';
  return null;
}

export async function createCustomReward(
  parentId: string,
  input: CustomRewardInput,
): Promise<{ reward: CustomReward | null; error: string | null }> {
  const invalid = validateInput(input);
  if (invalid) return { reward: null, error: invalid };
  if (!supabase) return { reward: null, error: SETUP_HINT };
  try {
    const { data, error } = await supabase
      .from('custom_rewards')
      .insert({
        parent_id: parentId,
        student_id: input.studentId,
        name: input.name.trim(),
        description: input.description?.trim() ? input.description.trim() : null,
        cost: input.cost,
        active: true,
      })
      .select('*')
      .single();
    if (error) return { reward: null, error: friendlyError(error) };
    return { reward: data as CustomReward, error: null };
  } catch (err) {
    return { reward: null, error: err instanceof Error ? err.message : 'Could not create reward.' };
  }
}

export async function updateCustomReward(
  rewardId: string,
  patch: Partial<CustomRewardInput> & { active?: boolean },
): Promise<{ reward: CustomReward | null; error: string | null }> {
  if (!supabase) return { reward: null, error: SETUP_HINT };
  const row: Record<string, unknown> = {};
  if (patch.studentId !== undefined) row.student_id = patch.studentId;
  if (patch.name !== undefined) {
    if (!patch.name.trim()) return { reward: null, error: 'Give the reward a name.' };
    row.name = patch.name.trim();
  }
  if (patch.description !== undefined) {
    row.description = patch.description?.trim() ? patch.description.trim() : null;
  }
  if (patch.cost !== undefined) {
    if (!Number.isInteger(patch.cost) || patch.cost < 0 || patch.cost > 100_000) {
      return { reward: null, error: 'Coin cost must be a whole number, 0 or more.' };
    }
    row.cost = patch.cost;
  }
  if (patch.active !== undefined) row.active = patch.active;
  try {
    const { data, error } = await supabase
      .from('custom_rewards')
      .update(row)
      .eq('id', rewardId)
      .select('*')
      .single();
    if (error) return { reward: null, error: friendlyError(error) };
    return { reward: data as CustomReward, error: null };
  } catch (err) {
    return { reward: null, error: err instanceof Error ? err.message : 'Could not update reward.' };
  }
}

/**
 * Permanently delete a custom reward. NOTE: reward_redemptions cascade on
 * delete, so its redemption history goes with it — prefer pausing
 * (updateCustomReward with active: false) to keep history. Callers should
 * block deletion while a redemption is still pending.
 */
export async function deleteCustomReward(
  rewardId: string,
): Promise<{ error: string | null }> {
  if (!supabase) return { error: SETUP_HINT };
  try {
    const { error } = await supabase.from('custom_rewards').delete().eq('id', rewardId);
    return { error: error ? friendlyError(error) : null };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Could not delete reward.' };
  }
}

export interface RedeemResult {
  redemption: RewardRedemption | null;
  /** Coin balance after redeeming, when known. */
  balance: number | null;
  error: string | null;
}

/**
 * Student redeems a custom reward: spend the coins first (spendCoins fails
 * cleanly when the balance is short), then record a pending redemption for
 * the parent to fulfill. If recording fails, the coins are refunded.
 */
export async function redeemCustomReward(
  parentId: string,
  student: Student,
  reward: CustomReward,
): Promise<RedeemResult> {
  if (!supabase) return { redemption: null, balance: null, error: SETUP_HINT };
  if (!reward.active) {
    return { redemption: null, balance: null, error: 'That reward is paused right now.' };
  }
  if (reward.student_id && reward.student_id !== student.id) {
    return { redemption: null, balance: null, error: 'That reward is for a different student.' };
  }

  const spend = await spendCoins(
    parentId,
    student.id,
    reward.cost,
    `Redeemed: ${reward.name}`,
  );
  if (spend.error || spend.balance === null) {
    return {
      redemption: null,
      balance: spend.balance,
      error: spend.error ?? 'Could not spend coins.',
    };
  }

  try {
    const { data, error } = await supabase
      .from('reward_redemptions')
      .insert({
        parent_id: parentId,
        student_id: student.id,
        custom_reward_id: reward.id,
        reward_name: reward.name,
        cost: reward.cost,
        status: 'pending',
      })
      .select('*')
      .single();
    if (error) {
      // Refund so a failed save never eats the student's coins.
      const refund =
        reward.cost > 0
          ? await awardCoins(parentId, student.id, reward.cost, `Refund: ${reward.name}`)
          : null;
      return {
        redemption: null,
        balance: refund?.balance ?? spend.balance,
        error: friendlyError(error),
      };
    }
    return { redemption: data as RewardRedemption, balance: spend.balance, error: null };
  } catch (err) {
    if (reward.cost > 0) {
      await awardCoins(parentId, student.id, reward.cost, `Refund: ${reward.name}`);
    }
    return {
      redemption: null,
      balance: null,
      error: err instanceof Error ? err.message : 'Could not redeem reward.',
    };
  }
}

/** Parent marks a pending redemption done. */
export async function fulfillRedemption(
  redemptionId: string,
): Promise<{ redemption: RewardRedemption | null; error: string | null }> {
  if (!supabase) return { redemption: null, error: SETUP_HINT };
  try {
    const { data, error } = await supabase
      .from('reward_redemptions')
      .update({ status: 'fulfilled', decided_at: new Date().toISOString() })
      .eq('id', redemptionId)
      .eq('status', 'pending') // only a pending redemption can be fulfilled
      .select('*')
      .maybeSingle();
    if (error) return { redemption: null, error: friendlyError(error) };
    if (!data) return { redemption: null, error: 'That redemption was already decided.' };
    return { redemption: data as RewardRedemption, error: null };
  } catch (err) {
    return {
      redemption: null,
      error: err instanceof Error ? err.message : 'Could not fulfill redemption.',
    };
  }
}

/**
 * Parent cancels a pending redemption and refunds the coins. The status
 * flip happens first (guarded on still-pending) so a double-click or a
 * second tab cannot refund twice.
 */
export async function cancelRedemption(
  parentId: string,
  redemption: RewardRedemption,
): Promise<{ redemption: RewardRedemption | null; balance: number | null; error: string | null }> {
  if (!supabase) return { redemption: null, balance: null, error: SETUP_HINT };
  try {
    const { data, error } = await supabase
      .from('reward_redemptions')
      .update({ status: 'cancelled', decided_at: new Date().toISOString() })
      .eq('id', redemption.id)
      .eq('status', 'pending')
      .select('*')
      .maybeSingle();
    if (error) return { redemption: null, balance: null, error: friendlyError(error) };
    if (!data) {
      return { redemption: null, balance: null, error: 'That redemption was already decided.' };
    }

    let balance: number | null = null;
    if (redemption.cost > 0) {
      const refund = await awardCoins(
        parentId,
        redemption.student_id,
        redemption.cost,
        `Refund: ${redemption.reward_name}`,
      );
      balance = refund.balance;
      if (refund.error) {
        return {
          redemption: data as RewardRedemption,
          balance,
          error: `Redemption cancelled, but the coin refund hit a snag: ${refund.error}`,
        };
      }
    }
    return { redemption: data as RewardRedemption, balance, error: null };
  } catch (err) {
    return {
      redemption: null,
      balance: null,
      error: err instanceof Error ? err.message : 'Could not cancel redemption.',
    };
  }
}

/**
 * Turn the badge system on/off for a student (students.badges_enabled).
 * Graceful pre-schema: returns a friendly setup error instead of throwing.
 */
export async function setBadgesEnabled(
  studentId: string,
  enabled: boolean,
): Promise<{ error: string | null; unavailable: boolean }> {
  if (!supabase) return { error: SETUP_HINT, unavailable: true };
  try {
    const { error } = await supabase
      .from('students')
      .update({ badges_enabled: enabled })
      .eq('id', studentId);
    if (error) {
      return { error: friendlyError(error), unavailable: isMissingBadgeSchema(error) };
    }
    return { error: null, unavailable: false };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Could not update badge setting.',
      unavailable: false,
    };
  }
}
