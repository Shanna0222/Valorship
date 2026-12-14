import { supabase } from './supabaseClient';

/* ---------------------------------------------------------------------------
   Valor Coins economy.
   Earn:  25 for a parent-approved Mastered skill
           5 for a Present attendance day
          10 for a gradebook entry scoring 90% or higher
   Spend: unlocking Reward Worlds items (Avatar Studio / Garage).
   Every earn and spend is written to coin_ledger.
--------------------------------------------------------------------------- */

export const COIN_AWARDS = {
  mastery: 25,
  attendancePresent: 5,
  grade90: 10,
} as const;

export interface CoinResult {
  /** New balance after the change, or null if it could not be applied. */
  balance: number | null;
  error: string | null;
}

/**
 * Award Valor Coins to a student: bumps balance + lifetime total and logs
 * the earn in coin_ledger. Never throws — coin hiccups must not block the
 * parent's actual record-keeping.
 */
export async function awardCoins(
  parentId: string,
  studentId: string,
  amount: number,
  reason: string,
): Promise<CoinResult> {
  if (!supabase || amount <= 0) return { balance: null, error: null };
  try {
    const { data: student, error: readErr } = await supabase
      .from('students')
      .select('coins, lifetime_coins')
      .eq('id', studentId)
      .single();
    if (readErr || !student) return { balance: null, error: readErr?.message ?? 'Student not found' };

    const balance = (student.coins ?? 0) + amount;
    const { error: updateErr } = await supabase
      .from('students')
      .update({ coins: balance, lifetime_coins: (student.lifetime_coins ?? 0) + amount })
      .eq('id', studentId);
    if (updateErr) return { balance: null, error: updateErr.message };

    await supabase.from('coin_ledger').insert({
      parent_id: parentId,
      student_id: studentId,
      amount,
      reason,
    });
    return { balance, error: null };
  } catch (err) {
    return { balance: null, error: err instanceof Error ? err.message : 'Coin award failed' };
  }
}

/**
 * Spend Valor Coins on an unlock. Fails cleanly (no charge) when the
 * balance is too low. Logs the spend as a negative ledger entry.
 */
export async function spendCoins(
  parentId: string,
  studentId: string,
  amount: number,
  reason: string,
): Promise<CoinResult> {
  if (!supabase || amount < 0) return { balance: null, error: 'Not connected' };
  try {
    const { data: student, error: readErr } = await supabase
      .from('students')
      .select('coins')
      .eq('id', studentId)
      .single();
    if (readErr || !student) return { balance: null, error: readErr?.message ?? 'Student not found' };

    const current = student.coins ?? 0;
    if (current < amount) {
      return { balance: current, error: `Not enough Valor Coins — ${amount - current} more needed.` };
    }
    const balance = current - amount;
    const { error: updateErr } = await supabase
      .from('students')
      .update({ coins: balance })
      .eq('id', studentId)
      .gte('coins', amount); // guard against double-spend races
    if (updateErr) return { balance: null, error: updateErr.message };

    await supabase.from('coin_ledger').insert({
      parent_id: parentId,
      student_id: studentId,
      amount: -amount,
      reason,
    });
    return { balance, error: null };
  } catch (err) {
    return { balance: null, error: err instanceof Error ? err.message : 'Coin spend failed' };
  }
}
