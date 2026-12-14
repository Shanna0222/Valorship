import { useEffect, useState } from 'react';
import {
  breakForStudent,
  fetchBreaks,
  formatResumeDate,
  upcomingBreak,
  type SchoolBreak,
} from '../lib/breaks';

/**
 * Friendly school-break banner. Shows while a break is active for the
 * student (or whole family), clears automatically after it ends, and
 * gives a gentle heads-up before an upcoming break. Practice and rewards
 * stay available for fun — no pressure messaging during break.
 */
export default function BreakBanner({
  studentId,
  studentName,
  showUpcoming = false,
}: {
  studentId?: string | null;
  studentName?: string;
  showUpcoming?: boolean;
}) {
  const [breaks, setBreaks] = useState<SchoolBreak[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchBreaks().then(({ breaks: loaded }) => {
      if (!cancelled) setBreaks(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const active = breakForStudent(breaks, studentId ?? null);
  if (active) {
    return (
      <div
        className="animate-fade-up mt-6 overflow-hidden rounded-4xl border border-gold-300 bg-gradient-to-r from-gold-50 via-cream-50 to-gold-50 px-6 py-5 shadow-soft"
        role="status"
      >
        <p className="font-display text-2xl font-semibold text-navy-900">
          On {active.name} — enjoy! 🎄
        </p>
        <p className="mt-1.5 text-[16px] leading-relaxed text-navy-700">
          {studentName ? `${studentName} is` : 'Your family is'} on {active.name} through{' '}
          {new Date(`${active.end_date}T12:00:00`).toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
          })}
          . School resumes <strong>{formatResumeDate(active)}</strong>. No lessons due, no Friday
          Test pressure — practice and rewards are here for fun only if{' '}
          {studentName ?? 'your student'} wants them.
        </p>
      </div>
    );
  }

  if (showUpcoming) {
    const upcoming = upcomingBreak(breaks, studentId ?? null);
    if (upcoming) {
      return (
        <div className="animate-fade-up mt-6 rounded-4xl border border-navy-100 bg-cream-50 px-6 py-4" role="status">
          <p className="text-[16px] leading-relaxed text-navy-700">
            <strong className="text-navy-900">{upcoming.name}</strong> is coming up:{' '}
            {new Date(`${upcoming.start_date}T12:00:00`).toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}{' '}
            through{' '}
            {new Date(`${upcoming.end_date}T12:00:00`).toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })}
            . School resumes {formatResumeDate(upcoming)}.
          </p>
        </div>
      );
    }
  }

  return null;
}
