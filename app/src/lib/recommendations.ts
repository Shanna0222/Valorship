import { supabase } from './supabaseClient';
import { awardCoins, COIN_AWARDS } from './rewards';
import type { MasteryRecommendation, Subject } from './types';

/* ---------------------------------------------------------------------------
   Parent approval workflow (P4): student completes work → system evaluates
   → recommendation lands in the queue → parent approves or denies.
   Advancement NEVER happens automatically. Every function degrades
   gracefully before supabase/schema-v2.sql has been run (missing table
   returns empty / no-op with `unavailable: true`).
--------------------------------------------------------------------------- */

export interface CreateRecommendationInput {
  parentId: string;
  studentId: string;
  skillId: string | null;
  subject: Subject | string | null;
  kind?: 'mastery' | 'advancement';
  reason: string;
  scorePct?: number | null;
}

function isMissingTable(message: string | undefined): boolean {
  if (!message) return false;
  return /recommendations|schema cache|does not exist|relation/i.test(message);
}

/** Create a pending recommendation (deduped per student+skill). Never throws. */
export async function createRecommendation(
  input: CreateRecommendationInput,
): Promise<{ created: boolean; unavailable: boolean }> {
  if (!supabase) return { created: false, unavailable: true };
  try {
    if (input.skillId) {
      const { data: existing, error: readErr } = await supabase
        .from('recommendations')
        .select('id')
        .eq('student_id', input.studentId)
        .eq('skill_id', input.skillId)
        .eq('status', 'pending')
        .maybeSingle();
      if (readErr) return { created: false, unavailable: isMissingTable(readErr.message) };
      if (existing) return { created: false, unavailable: false };
    }
    const { error } = await supabase.from('recommendations').insert({
      parent_id: input.parentId,
      student_id: input.studentId,
      skill_id: input.skillId,
      subject: input.subject,
      kind: input.kind ?? 'mastery',
      reason: input.reason,
      score_pct: input.scorePct ?? null,
      status: 'pending',
    });
    if (error) return { created: false, unavailable: isMissingTable(error.message) };
    return { created: true, unavailable: false };
  } catch {
    return { created: false, unavailable: true };
  }
}

export async function fetchRecommendations(
  studentId: string,
): Promise<{ rows: MasteryRecommendation[]; unavailable: boolean }> {
  if (!supabase) return { rows: [], unavailable: true };
  const { data, error } = await supabase
    .from('recommendations')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) return { rows: [], unavailable: isMissingTable(error.message) };
  return { rows: (data ?? []) as MasteryRecommendation[], unavailable: false };
}

export async function fetchPendingCount(studentId: string): Promise<number> {
  const { rows } = await fetchRecommendations(studentId);
  return rows.filter((r) => r.status === 'pending').length;
}

/**
 * Parent decision. Approve = mark the skill Mastered (parent_approved),
 * write skill history, award mastery coins. Deny = record the decision.
 * Returns an error message or null.
 */
export async function decideRecommendation(
  rec: MasteryRecommendation,
  decision: 'approved' | 'denied',
  parentNote: string,
): Promise<string | null> {
  if (!supabase) return 'Not connected.';
  const now = new Date().toISOString();

  if (decision === 'approved' && rec.skill_id) {
    const { data: current } = await supabase
      .from('student_skills')
      .select('level')
      .eq('student_id', rec.student_id)
      .eq('skill_id', rec.skill_id)
      .maybeSingle();
    const previousLevel = current?.level ?? null;
    if (previousLevel !== 'Mastered') {
      const { error: upsertErr } = await supabase.from('student_skills').upsert(
        {
          parent_id: rec.parent_id,
          student_id: rec.student_id,
          skill_id: rec.skill_id,
          level: 'Mastered',
          parent_approved: true,
          updated_at: now,
        },
        { onConflict: 'student_id,skill_id' },
      );
      if (upsertErr) return upsertErr.message;
      await supabase.from('skill_history').insert({
        parent_id: rec.parent_id,
        student_id: rec.student_id,
        skill_id: rec.skill_id,
        previous_level: previousLevel,
        new_level: 'Mastered',
        note: parentNote || 'Parent approved advancement recommendation.',
      });
      await awardCoins(
        rec.parent_id,
        rec.student_id,
        COIN_AWARDS.mastery,
        'Skill mastered (parent approved)',
      );
    }
  }

  const { error } = await supabase
    .from('recommendations')
    .update({
      status: decision,
      parent_note: parentNote || null,
      decided_at: now,
    })
    .eq('id', rec.id);
  return error ? error.message : null;
}
