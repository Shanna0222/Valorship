import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  decideRecommendation,
  fetchRecommendations,
} from '../lib/recommendations';
import {
  SUBJECT_META,
  type MasteryRecommendation,
  type Skill,
  type Student,
  type Subject,
} from '../lib/types';
import { IconCheck, IconSparkle } from './ui';

/* ---------------------------------------------------------------------------
   P4 — Parent approval queue.

   The system may *recommend* mastery/advancement, but nothing changes until
   the parent approves here. Approving marks the skill Mastered (with history
   + Valor Coins) via decideRecommendation; denying simply records the call.
   You decide — nothing advances automatically.
--------------------------------------------------------------------------- */

function formatDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function subjectPillClass(subject: string | null): string {
  if (subject && subject in SUBJECT_META) {
    return SUBJECT_META[subject as Subject].pill;
  }
  return 'bg-navy-50 text-navy-600 ring-navy-200';
}

export function RecommendationsQueue({
  student,
  skills,
  compact = false,
  onDecided,
}: {
  student: Student;
  skills: Skill[];
  compact?: boolean;
  onDecided?: () => void;
}) {
  const [rows, setRows] = useState<MasteryRecommendation[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const result = await fetchRecommendations(student.id);
    setRows(result.rows);
    setUnavailable(result.unavailable);
    setLoading(false);
  }, [student.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const result = await fetchRecommendations(student.id);
      if (cancelled) return;
      setRows(result.rows);
      setUnavailable(result.unavailable);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [student.id]);

  const skillById = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);

  // Pending first (longest-waiting at the top), then decided history, newest first.
  const pending = useMemo(
    () =>
      rows
        .filter((r) => r.status === 'pending')
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [rows],
  );
  const history = useMemo(
    () =>
      rows
        .filter((r) => r.status !== 'pending')
        .sort((a, b) =>
          (b.decided_at ?? b.created_at).localeCompare(a.decided_at ?? a.created_at),
        ),
    [rows],
  );

  async function decide(rec: MasteryRecommendation, decision: 'approved' | 'denied') {
    if (busyId) return;
    setBusyId(rec.id);
    setError(null);
    const err = await decideRecommendation(rec, decision, (notes[rec.id] ?? '').trim());
    setBusyId(null);
    if (err) {
      setError(err);
      return;
    }
    setConfirmingId(null);
    setNotes((prev) => {
      const next = { ...prev };
      delete next[rec.id];
      return next;
    });
    await load();
    onDecided?.();
  }

  function skillName(rec: MasteryRecommendation): string {
    const skill = rec.skill_id ? skillById.get(rec.skill_id) : undefined;
    if (skill) return skill.name;
    if (rec.kind === 'advancement') {
      return rec.subject ? `Advancement in ${rec.subject}` : 'Recommended advancement';
    }
    return 'Skill mastery recommendation';
  }

  function renderPending(rec: MasteryRecommendation) {
    const skill = rec.skill_id ? skillById.get(rec.skill_id) : undefined;
    const subject = rec.subject ?? skill?.subject ?? null;
    const busy = busyId === rec.id;
    const confirming = confirmingId === rec.id;
    return (
      <li
        key={rec.id}
        className="rounded-2xl border border-gold-200 bg-gold-50/60 px-4 py-4 sm:px-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-navy-900">{skillName(rec)}</span>
          {skill?.skill_code && (
            <span className="rounded-md bg-navy-900 px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-wide text-gold-300">
              {skill.skill_code}
            </span>
          )}
          {subject && (
            <span className={`pill ${subjectPillClass(subject)}`}>{subject}</span>
          )}
          <span className="pill bg-white text-gold-700 ring-gold-300">
            {rec.kind === 'advancement' ? 'Advancement' : 'Mastery'}
          </span>
          {rec.score_pct !== null && rec.score_pct !== undefined && (
            <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">
              {Math.round(rec.score_pct)}%
            </span>
          )}
          <span className="ml-auto text-xs font-medium text-navy-400">
            {formatDate(rec.created_at)}
          </span>
        </div>

        {rec.reason && (
          <p className="mt-1.5 text-sm leading-relaxed text-navy-600">{rec.reason}</p>
        )}

        {confirming ? (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-white px-4 py-3">
            <p className="text-sm font-semibold text-navy-900">
              Mark mastered?
              <span className="mt-0.5 block text-[13px] font-normal leading-relaxed text-navy-600">
                This marks “{skillName(rec)}” as Mastered for {student.first_name},
                saves it to their history, and awards Valor Coins. You decide —
                nothing advances automatically.
              </span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => decide(rec, 'approved')}
                className="btn btn-primary btn-sm"
              >
                <IconCheck className="h-4 w-4" />
                {busy ? 'Saving…' : 'Yes, mark mastered'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmingId(null)}
                className="btn btn-ghost btn-sm"
              >
                Not yet
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              type="text"
              value={notes[rec.id] ?? ''}
              onChange={(e) =>
                setNotes((prev) => ({ ...prev, [rec.id]: e.target.value }))
              }
              placeholder="Optional note (e.g. “Nailed it on the whiteboard”)"
              aria-label={`Parent note for ${skillName(rec)}`}
              disabled={busy}
              className="input mt-0 flex-1 rounded-full py-2 text-sm"
            />
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmingId(rec.id)}
                className="btn btn-primary btn-sm"
              >
                <IconCheck className="h-4 w-4" />
                Approve
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => decide(rec, 'denied')}
                className="btn btn-danger-ghost btn-sm"
              >
                {busy ? 'Saving…' : 'Deny'}
              </button>
            </div>
          </div>
        )}
      </li>
    );
  }

  // Compact (dashboard-style) mode stays invisible until there is a real
  // decision waiting — no schema nagging, no empty box.
  if (compact) {
    if (loading || unavailable || pending.length === 0) return null;
    const shown = pending.slice(0, 3);
    const extra = pending.length - shown.length;
    return (
      <section
        aria-label={`Advancement approvals waiting for ${student.first_name}`}
        className="card animate-fade-up p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="section-title flex items-center gap-2">
            <IconSparkle className="h-5 w-5 text-gold-600" />
            Waiting for your approval
            <span className="rounded-full bg-gold-500 px-2 py-0.5 text-xs font-extrabold text-navy-950">
              {pending.length}
            </span>
          </h2>
          <p className="text-[13px] font-medium text-navy-500">
            You decide — nothing advances automatically.
          </p>
        </div>
        {error && <div className="alert-error mt-4">{error}</div>}
        <ul className="mt-4 space-y-3">{shown.map(renderPending)}</ul>
        {extra > 0 && (
          <p className="mt-3 text-sm font-medium text-navy-500">
            + {extra} more waiting in the full approval queue.
          </p>
        )}
      </section>
    );
  }

  if (unavailable) {
    return (
      <section
        aria-label="Parent approval queue"
        className="card animate-fade-up p-5 sm:p-6"
      >
        <h2 className="section-title flex items-center gap-2">
          <IconSparkle className="h-5 w-5 text-gold-600" />
          Parent approval queue
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-navy-600">
          Run{' '}
          <code className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-[13px] text-navy-800">
            supabase/schema-v2.sql
          </code>{' '}
          to enable the approval queue. Until then, you can still set every mastery
          level yourself below — you decide, and nothing advances automatically.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label={`Parent approval queue for ${student.first_name}`}
      className="card animate-fade-up p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="section-title flex items-center gap-2">
          <IconSparkle className="h-5 w-5 text-gold-600" />
          Parent approval queue
          {pending.length > 0 && (
            <span className="rounded-full bg-gold-500 px-2 py-0.5 text-xs font-extrabold text-navy-950">
              {pending.length} waiting
            </span>
          )}
        </h2>
        <p className="text-[13px] font-medium text-navy-500">
          You decide — nothing advances automatically.
        </p>
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-navy-600">
        When {student.first_name}&rsquo;s work suggests a skill is mastered, the
        recommendation lands here first. Approve it to mark the skill Mastered, or
        deny it and keep practicing — your call either way.
      </p>

      {error && <div className="alert-error mt-4">{error}</div>}

      {loading ? (
        <p className="mt-4 text-sm text-navy-500" role="status">
          Checking for recommendations…
        </p>
      ) : pending.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3.5 text-sm font-medium text-emerald-800">
          All caught up — no recommendations waiting. When {student.first_name} shows
          mastery in their work, it will appear here for your decision.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">{pending.map(renderPending)}</ul>
      )}

      {history.length > 0 && (
        <div className="mt-5 border-t border-navy-50 pt-4">
          <button
            type="button"
            aria-expanded={historyOpen}
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex items-center gap-1.5 text-sm font-bold text-gold-700 transition-colors hover:text-gold-600"
          >
            Decision history ({history.length})
            <span
              aria-hidden="true"
              className={`inline-block transition-transform ${historyOpen ? 'rotate-90' : ''}`}
            >
              ›
            </span>
          </button>
          {historyOpen && (
            <ul className="mt-3 divide-y divide-navy-50">
              {history.map((rec) => {
                const subject =
                  rec.subject ??
                  (rec.skill_id ? skillById.get(rec.skill_id)?.subject : null) ??
                  null;
                const approved = rec.status === 'approved';
                return (
                  <li key={rec.id} className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`pill ${
                          approved
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                            : 'bg-navy-50 text-navy-500 ring-navy-200'
                        }`}
                      >
                        {approved && <IconCheck className="h-3 w-3" />}
                        {approved ? 'Approved' : 'Denied'}
                      </span>
                      <span className="font-semibold text-navy-900">{skillName(rec)}</span>
                      {subject && (
                        <span className={`pill ${subjectPillClass(subject)}`}>{subject}</span>
                      )}
                      {rec.score_pct !== null && rec.score_pct !== undefined && (
                        <span className="text-xs font-bold text-navy-500">
                          {Math.round(rec.score_pct)}%
                        </span>
                      )}
                      <span className="ml-auto text-xs font-medium text-navy-400">
                        {formatDate(rec.decided_at ?? rec.created_at)}
                      </span>
                    </div>
                    {rec.reason && (
                      <p className="mt-1 text-[13px] leading-relaxed text-navy-500">
                        {rec.reason}
                      </p>
                    )}
                    {rec.parent_note && (
                      <p className="mt-1 text-[13px] leading-relaxed text-navy-600">
                        <span className="font-bold text-navy-800">Your note: </span>
                        {rec.parent_note}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
