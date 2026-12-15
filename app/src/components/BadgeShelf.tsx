import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { BADGE_DEFS, checkAndAwardBadges, fetchBadges, type BadgeDef } from '../lib/badges';
import { IconCheck, IconSparkle } from './ui';
import type { Student, StudentBadge } from '../lib/types';

/* ---------------------------------------------------------------------------
   Badge shelf (P8). On mount it checks for newly-earned badges (awarding
   any the student now qualifies for), then shows the shelf: earned badges
   in color, locked ones grayed with how to earn them. Newly earned badges
   get a celebration banner with CSS confetti.

   compact = just a row of earned badges (for dashboards / student home);
   renders nothing when badges are off, unavailable, or none are earned.
   Keyframes live in an inline <style> tag so index.css stays untouched.
--------------------------------------------------------------------------- */

const CONFETTI_COLORS = ['#d3a13d', '#e0b968', '#2f3f9e', '#0d9488', '#e11d48', '#f59e0b'];
const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 13) % 20) / 20,
  duration: 1.6 + ((i * 7) % 10) / 8,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  round: i % 3 === 0,
  size: 6 + (i % 4) * 2,
}));

function BadgeStyles() {
  return (
    <style>{`
      @keyframes valorship-confetti-fall {
        0% { transform: translateY(-12px) rotate(0deg); opacity: 1; }
        85% { opacity: 1; }
        100% { transform: translateY(150px) rotate(560deg); opacity: 0; }
      }
      @keyframes valorship-badge-pop {
        0% { transform: scale(0.4); opacity: 0; }
        55% { transform: scale(1.18); opacity: 1; }
        100% { transform: scale(1); opacity: 1; }
      }
      .valorship-confetti-piece {
        position: absolute; top: 0; pointer-events: none;
        animation: valorship-confetti-fall linear both;
      }
      .valorship-badge-pop { animation: valorship-badge-pop 0.55s cubic-bezier(0.22, 1, 0.36, 1) both; }
      @media (prefers-reduced-motion: reduce) {
        .valorship-confetti-piece, .valorship-badge-pop { animation: none; }
      }
    `}</style>
  );
}

export function BadgeShelf({ student, compact = false }: { student: Student; compact?: boolean }) {
  const { user } = useAuth();
  const [badges, setBadges] = useState<StudentBadge[]>([]);
  const [newlyEarned, setNewlyEarned] = useState<StudentBadge[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);
  const checkedForRef = useRef<string>('');
  const currentStudentRef = useRef(student.id);
  currentStudentRef.current = student.id;

  const badgesOff = student.badges_enabled === false;

  useEffect(() => {
    // Run the award check once per student per mount. (React StrictMode
    // double-invokes effects in dev; the ref keeps the celebration from
    // being awarded by the first pass and then hidden by the second.)
    const checkKey = `${student.id}:${badgesOff ? 'off' : 'on'}`;
    if (checkedForRef.current === checkKey) return;
    checkedForRef.current = checkKey;

    const studentId = student.id;
    setLoading(true);
    setCelebrationDismissed(false);
    (async () => {
      const parentId = user?.id ?? student.parent_id;
      const fresh = badgesOff ? [] : await checkAndAwardBadges(parentId, student);
      const { badges: earned, unavailable: missing } = await fetchBadges(studentId);
      if (currentStudentRef.current !== studentId) return; // student switched mid-load
      setNewlyEarned(fresh);
      setBadges(earned);
      setUnavailable(missing);
      setLoading(false);
    })();
    // student object identity changes on every reload; keying on id + the
    // on/off flag is deliberate so we do not re-check (and re-celebrate).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id, badgesOff]);

  const earnedByKey = useMemo(
    () => new Map(badges.map((badge) => [badge.badge_key, badge])),
    [badges],
  );
  const earnedDefs = BADGE_DEFS.filter((def) => earnedByKey.has(def.key));
  const newDefs = newlyEarned
    .map((badge) => BADGE_DEFS.find((def) => def.key === badge.badge_key))
    .filter((def): def is BadgeDef => Boolean(def));

  /* Compact: earned row only ------------------------------------------- */
  if (compact) {
    if (loading || unavailable || badgesOff || earnedDefs.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center gap-2" aria-label={`${student.first_name}'s badges`}>
        {earnedDefs.map((def) => (
          <span
            key={def.key}
            title={`${def.title} — ${def.description}`}
            className="pill bg-gold-50 text-gold-800 ring-gold-300"
          >
            <span aria-hidden="true">{def.emoji}</span> {def.title}
          </span>
        ))}
      </div>
    );
  }

  /* Full shelf ----------------------------------------------------------- */
  return (
    <section className="card animate-fade-up mt-10 overflow-hidden" aria-label="Badges">
      <BadgeStyles />
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pt-6 sm:px-8">
        <h2 className="section-title">🏅 {student.first_name}&rsquo;s badges</h2>
        {!loading && !unavailable && !badgesOff && (
          <span className="text-sm font-medium text-navy-500">
            {earnedDefs.length} of {BADGE_DEFS.length} earned
          </span>
        )}
      </div>

      <div className="px-6 pb-7 pt-4 sm:px-8">
        {loading ? (
          <p className="text-sm font-medium text-navy-500">Checking for new badges…</p>
        ) : unavailable ? (
          <p className="rounded-2xl border border-gold-200 bg-gold-50 px-4 py-3.5 text-sm leading-relaxed text-navy-700">
            Badges are almost ready — run{' '}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[13px] text-navy-800">
              supabase/schema-v2.sql
            </code>{' '}
            in the Supabase SQL editor and the badge shelf will light up here.
          </p>
        ) : badgesOff ? (
          <p className="rounded-2xl bg-cream-100 px-4 py-3.5 text-sm leading-relaxed text-navy-600 ring-1 ring-inset ring-navy-50">
            Badges are turned off for {student.first_name} right now. Earned badges are kept
            safe — a parent can turn them back on any time.
          </p>
        ) : (
          <>
            {newDefs.length > 0 && !celebrationDismissed && (
              <div
                role="status"
                className="relative mb-6 overflow-hidden rounded-3xl border border-gold-300 bg-gradient-to-br from-gold-50 via-white to-cream-100 px-5 py-5 text-center"
              >
                {CONFETTI.map((piece, i) => (
                  <span
                    key={i}
                    aria-hidden="true"
                    className="valorship-confetti-piece"
                    style={{
                      left: `${piece.left}%`,
                      width: piece.size,
                      height: piece.round ? piece.size : piece.size * 0.45,
                      backgroundColor: piece.color,
                      borderRadius: piece.round ? '50%' : '2px',
                      animationDelay: `${piece.delay}s`,
                      animationDuration: `${piece.duration}s`,
                    }}
                  />
                ))}
                <p className="flex items-center justify-center gap-2 font-display text-xl font-semibold text-navy-900">
                  <IconSparkle className="h-5 w-5 text-gold-600" />
                  {newDefs.length === 1 ? 'New badge earned!' : `${newDefs.length} new badges earned!`}
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  {newDefs.map((def, i) => (
                    <span
                      key={def.key}
                      className="valorship-badge-pop pill bg-gold-100 px-3.5 py-1.5 text-sm text-gold-800 ring-gold-300"
                      style={{ animationDelay: `${i * 0.12}s` }}
                    >
                      <span aria-hidden="true" className="text-base">{def.emoji}</span> {def.title}
                    </span>
                  ))}
                </div>
                <p className="mt-2.5 text-sm text-navy-600">
                  Way to go, {student.first_name} — keep up the great work!
                </p>
                <button
                  type="button"
                  onClick={() => setCelebrationDismissed(true)}
                  className="btn-ghost btn-sm mt-3.5"
                >
                  <IconCheck className="h-4 w-4" /> Hooray!
                </button>
              </div>
            )}

            <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {BADGE_DEFS.map((def) => {
                const earned = earnedByKey.get(def.key);
                const isNew = newlyEarned.some((badge) => badge.badge_key === def.key);
                return (
                  <li
                    key={def.key}
                    className={`flex items-start gap-3.5 rounded-3xl p-4 ring-1 ring-inset ${
                      earned
                        ? 'bg-gradient-to-br from-gold-50 to-cream-100 ring-gold-300'
                        : 'bg-cream-50 ring-navy-50'
                    } ${isNew ? 'valorship-badge-pop' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-[26px] ${
                        earned
                          ? 'bg-gradient-to-br from-gold-200 to-gold-400 shadow-gold ring-2 ring-gold-300'
                          : 'bg-navy-50 opacity-45 grayscale ring-1 ring-navy-100'
                      }`}
                    >
                      {def.emoji}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block font-display text-[17px] font-semibold leading-snug ${
                          earned ? 'text-navy-900' : 'text-navy-400'
                        }`}
                      >
                        {def.title}
                        {isNew && (
                          <span className="pill ml-2 bg-gold-500 align-middle text-[10px] uppercase tracking-wide text-white ring-gold-600">
                            New
                          </span>
                        )}
                      </span>
                      <span className={`mt-0.5 block text-[13px] leading-relaxed ${earned ? 'text-navy-600' : 'text-navy-400'}`}>
                        {def.description}
                      </span>
                      {earned ? (
                        <span className="mt-1 block text-xs font-semibold text-gold-700">
                          Earned {new Date(earned.earned_at).toLocaleDateString()}
                        </span>
                      ) : (
                        <span className="mt-1 block text-xs font-medium text-navy-400">
                          🔒 Not yet — you can do it!
                        </span>
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

export default BadgeShelf;
