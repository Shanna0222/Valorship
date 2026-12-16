import { useCallback, useEffect, useState } from 'react';
import {
  EmptyState,
  IconCalendar,
  IconCheck,
  IconGradebook,
  IconReports,
  IconSkills,
  IconStudents,
  IconTeacher,
  LoadingState,
  PageHeader,
} from '../components/ui';
import {
  fetchTesterStats,
  isCurrentUserAdmin,
  type FamilyStatus,
  type TesterFamily,
  type TesterStats as TesterStatsData,
} from '../lib/adminStats';

/* ---------------------------------------------------------------------------
   Admin-only Tester Statistics: how tester families are progressing, who
   is active, and who needs a nudge. Usage statistics only — this page
   never shows birthdates, notes, last names, or question text.
   Access is enforced by RLS (supabase/schema-admin.sql); the admin check
   here only decides what to render.
--------------------------------------------------------------------------- */

type PageState = 'loading' | 'not-admin' | 'error' | 'loaded';

const STATUS_PILL: Record<FamilyStatus, string> = {
  owner: 'bg-navy-900 text-gold-200 ring-navy-900',
  'not-started': 'bg-rose-50 text-rose-700 ring-rose-200',
  'set-up': 'bg-amber-50 text-amber-700 ring-amber-200',
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  quiet: 'bg-orange-50 text-orange-700 ring-orange-200',
};

function formatDate(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function relativeDays(value: string | null): string {
  if (!value) return 'never';
  const days = Math.floor((Date.now() - new Date(value).getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

function formatScore(value: number | null): string {
  return value === null ? '—' : `${Math.round(value)}%`;
}

function StatusPill({ family }: { family: TesterFamily }) {
  return <span className={`pill ${STATUS_PILL[family.status]}`}>{family.statusLabel}</span>;
}

function FamilyName({ family }: { family: TesterFamily }) {
  return (
    <div className="min-w-0">
      <div className="truncate font-semibold text-navy-900">
        {family.displayName?.trim() || family.email}
      </div>
      {family.displayName?.trim() && (
        <div className="truncate text-[13px] text-navy-500">{family.email}</div>
      )}
    </div>
  );
}

function studentSummary(family: TesterFamily): string {
  if (family.students.length === 0) return 'No students yet';
  return family.students
    .map((s) => (s.gradeLevel ? `${s.firstName} (${s.gradeLevel})` : s.firstName))
    .join(', ');
}

export default function TesterStats() {
  const [state, setState] = useState<PageState>('loading');
  const [stats, setStats] = useState<TesterStatsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh: boolean) => {
    if (isRefresh) setRefreshing(true);
    try {
      const admin = await isCurrentUserAdmin();
      if (!admin) {
        setState('not-admin');
        return;
      }
      const data = await fetchTesterStats();
      setStats(data);
      setError(null);
      setState('loaded');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load tester statistics.');
      setState('error');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load(false);
  }, [load]);

  const header = (
    <PageHeader
      eyebrow="Valorship admin"
      title="Tester Statistics"
      subtitle="How tester families are progressing — who is active, who is stuck, and who needs a nudge."
      action={
        state === 'loaded' || state === 'error' ? (
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            className="btn-primary"
          >
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </button>
        ) : undefined
      }
    />
  );

  if (state === 'loading') {
    return (
      <div>
        {header}
        <div className="card mt-8">
          <LoadingState label="Loading tester statistics…" />
        </div>
      </div>
    );
  }

  if (state === 'not-admin') {
    return (
      <div>
        {header}
        <div className="card mt-8">
          <EmptyState icon={<IconReports className="h-8 w-8" />} title="Admin only">
            This page is for the Valorship admin. If you are testing Valorship with your
            family, everything you need is in your Parent Portal — thank you for testing!
          </EmptyState>
        </div>
      </div>
    );
  }

  if (state === 'error' || !stats) {
    return (
      <div>
        {header}
        <div className="alert-error mt-8" role="alert">
          <span>
            {error ?? 'Could not load tester statistics.'} If the admin setup has not been
            run yet, run supabase/schema-admin.sql in the Supabase SQL editor, then refresh.
          </span>
        </div>
      </div>
    );
  }

  const { totals, funnel, activity, subjects, families } = stats;
  const needsAttention = families
    .filter((f) => f.status === 'not-started' || f.status === 'set-up' || f.status === 'quiet')
    .sort((a, b) => {
      const at = new Date(a.lastActiveAt ?? a.joinedAt).getTime();
      const bt = new Date(b.lastActiveAt ?? b.joinedAt).getTime();
      return at - bt;
    });
  const maxSubjectSessions = Math.max(1, ...subjects.map((s) => s.sessions));

  const cards = [
    {
      label: 'Families testing',
      value: totals.families,
      hint: `${activity.activeLast7Days} active this week`,
      Icon: IconStudents,
      tint: 'bg-gold-50 text-gold-700 ring-gold-200',
    },
    {
      label: 'Students',
      value: totals.students,
      hint: 'across tester families',
      Icon: IconStudents,
      tint: 'bg-navy-50 text-navy-700 ring-navy-200',
    },
    {
      label: 'Practice sessions',
      value: totals.practiceSessions,
      hint: `${totals.questionsAnswered} questions answered`,
      Icon: IconTeacher,
      tint: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    },
    {
      label: 'Avg practice score',
      value: formatScore(totals.avgPracticeScore),
      hint: `${totals.questionsCorrect} answered correctly`,
      Icon: IconCheck,
      tint: 'bg-teal-50 text-teal-700 ring-teal-200',
    },
    {
      label: 'Mastered skills',
      value: totals.masteredSkills,
      hint: 'parent-approved',
      Icon: IconSkills,
      tint: 'bg-purple-50 text-purple-700 ring-purple-200',
    },
    {
      label: 'Teacher questions',
      value: totals.teacherQuestions,
      hint: 'times students asked for help',
      Icon: IconTeacher,
      tint: 'bg-sky-50 text-sky-700 ring-sky-200',
    },
    {
      label: 'Attendance days',
      value: totals.attendanceDays,
      hint: `${totals.gradebookEntries} gradebook entries`,
      Icon: IconCalendar,
      tint: 'bg-amber-50 text-amber-700 ring-amber-200',
    },
    {
      label: 'Quiet 7+ days',
      value: activity.quiet7PlusDays,
      hint: `${activity.notStarted} not started · ${activity.setUpNoPractice} no practice yet`,
      Icon: IconGradebook,
      tint: 'bg-orange-50 text-orange-700 ring-orange-200',
    },
  ];

  return (
    <div>
      {header}

      <p className="mt-5 rounded-2xl border border-navy-100 bg-white/70 px-4 py-3 text-sm leading-relaxed text-navy-600">
        Usage statistics only — no birthdates, notes, last names, or question text.
        Totals below count tester families; your own accounts are marked{' '}
        <span className="font-semibold text-navy-800">Owner</span> in the family list and
        excluded from the totals. Updated{' '}
        {new Date(stats.generatedAt).toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        })}
        .
      </p>

      {totals.families === 0 && (
        <div className="card mt-6">
          <EmptyState icon={<IconStudents className="h-8 w-8" />} title="No tester families yet">
            When a tester parent creates an account, their family will appear here with
            their progress — setup, practice, mastery, and last activity.
          </EmptyState>
        </div>
      )}

      {/* Summary cards -------------------------------------------------- */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, i) => (
          <div
            key={card.label}
            className="card animate-fade-up p-6"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 ring-inset ${card.tint}`}
            >
              <card.Icon className="h-6 w-6" />
            </span>
            <div className="mt-4 font-display text-4xl font-semibold tracking-tight text-navy-900">
              {card.value}
            </div>
            <div className="mt-1 font-semibold text-navy-800">{card.label}</div>
            <div className="mt-0.5 text-sm text-navy-500">{card.hint}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Activation funnel -------------------------------------------- */}
        <section className="card animate-fade-up p-6" style={{ animationDelay: '120ms' }}>
          <h2 className="section-title">Activation funnel</h2>
          <p className="mt-1 text-sm text-navy-500">
            Where tester families are on the path from signup to mastery.
          </p>
          <div className="mt-5 space-y-4">
            {funnel.map((step) => (
              <div key={step.key}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-semibold text-navy-800">{step.label}</span>
                  <span className="shrink-0 font-bold text-navy-900">
                    {step.count}{' '}
                    <span className="font-medium text-navy-400">({step.pct}%)</span>
                  </span>
                </div>
                <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-navy-50 ring-1 ring-inset ring-navy-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 transition-all duration-500"
                    style={{ width: `${step.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <span className="pill bg-emerald-50 text-emerald-700 ring-emerald-200">
              {activity.activeLast7Days} active last 7 days
            </span>
            <span className="pill bg-sky-50 text-sky-700 ring-sky-200">
              {activity.activeLast30Days} active last 30 days
            </span>
            <span className="pill bg-orange-50 text-orange-700 ring-orange-200">
              {activity.quiet7PlusDays} quiet 7+ days
            </span>
          </div>
        </section>

        {/* Subject breakdown -------------------------------------------- */}
        <section className="card animate-fade-up p-6" style={{ animationDelay: '160ms' }}>
          <h2 className="section-title">Practice by subject</h2>
          <p className="mt-1 text-sm text-navy-500">
            Sessions and average score across tester families.
          </p>
          {subjects.length === 0 ? (
            <p className="mt-6 text-sm leading-relaxed text-navy-500">
              No practice sessions yet. Once testers start lessons, subject activity will
              show here.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {subjects.map((subject) => (
                <div key={subject.subject}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold text-navy-800">{subject.subject}</span>
                    <span className="shrink-0 text-navy-500">
                      {subject.sessions} session{subject.sessions === 1 ? '' : 's'} · avg{' '}
                      <span className="font-bold text-navy-900">
                        {formatScore(subject.avgScore)}
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-navy-50 ring-1 ring-inset ring-navy-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-royal-500 to-navy-800 transition-all duration-500"
                      style={{
                        width: `${Math.round((subject.sessions / maxSubjectSessions) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Needs attention ------------------------------------------------ */}
      <section className="card animate-fade-up mt-6 p-6" style={{ animationDelay: '200ms' }}>
        <h2 className="section-title">Needs attention</h2>
        <p className="mt-1 text-sm text-navy-500">
          Tester families who have not started, have not practiced yet, or have been
          quiet for a week or more — longest waiting first.
        </p>
        {needsAttention.length === 0 ? (
          <p className="mt-5 rounded-2xl bg-emerald-50 px-4 py-3.5 text-sm font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
            Everyone is active this week. Nothing needs a nudge right now.
          </p>
        ) : (
          <ul className="mt-5 divide-y divide-navy-50">
            {needsAttention.map((family) => (
              <li
                key={family.parentId}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0">
                  <FamilyName family={family} />
                  <div className="mt-0.5 text-[13px] text-navy-500">
                    Joined {formatDate(family.joinedAt)} · Last active{' '}
                    {family.lastActiveAt
                      ? `${formatDate(family.lastActiveAt)} (${relativeDays(family.lastActiveAt)})`
                      : 'never'}
                    {' · '}
                    {studentSummary(family)}
                  </div>
                </div>
                <StatusPill family={family} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* All families --------------------------------------------------- */}
      <section className="card animate-fade-up mt-6 p-6" style={{ animationDelay: '240ms' }}>
        <h2 className="section-title">All families</h2>
        <p className="mt-1 text-sm text-navy-500">
          Most recently active first. Owner accounts are yours; everyone else is a tester.
        </p>

        {/* Table on medium screens and up */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="data-table">
            <thead>
              <tr>
                <th>Family</th>
                <th>Joined</th>
                <th>Students</th>
                <th>Sessions</th>
                <th>Avg score</th>
                <th>Mastered</th>
                <th>Asked teacher</th>
                <th>Last active</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {families.map((family) => (
                <tr key={family.parentId}>
                  <td className="max-w-[220px]">
                    <FamilyName family={family} />
                  </td>
                  <td className="whitespace-nowrap text-navy-600">
                    {formatDate(family.joinedAt)}
                  </td>
                  <td className="text-navy-700">{studentSummary(family)}</td>
                  <td className="font-semibold text-navy-900">{family.practiceSessions}</td>
                  <td className="text-navy-700">{formatScore(family.avgPracticeScore)}</td>
                  <td className="text-navy-700">{family.masteredSkills}</td>
                  <td className="text-navy-700">{family.teacherQuestions}</td>
                  <td className="whitespace-nowrap text-navy-600">
                    {family.lastActiveAt ? (
                      <>
                        {formatDate(family.lastActiveAt)}
                        <span className="block text-[12px] text-navy-400">
                          {relativeDays(family.lastActiveAt)}
                        </span>
                      </>
                    ) : (
                      'Never'
                    )}
                  </td>
                  <td>
                    <StatusPill family={family} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Cards on small screens */}
        <div className="mt-4 space-y-3 md:hidden">
          {families.map((family) => (
            <div
              key={family.parentId}
              className="rounded-2xl border border-navy-100 bg-cream-50/60 px-4 py-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <FamilyName family={family} />
                <StatusPill family={family} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
                <div>
                  <dt className="font-semibold text-navy-400">Joined</dt>
                  <dd className="text-navy-700">{formatDate(family.joinedAt)}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-navy-400">Last active</dt>
                  <dd className="text-navy-700">
                    {family.lastActiveAt
                      ? `${formatDate(family.lastActiveAt)} (${relativeDays(family.lastActiveAt)})`
                      : 'Never'}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="font-semibold text-navy-400">Students</dt>
                  <dd className="text-navy-700">{studentSummary(family)}</dd>
                </div>
                <div>
                  <dt className="font-semibold text-navy-400">Sessions</dt>
                  <dd className="text-navy-700">
                    {family.practiceSessions} · avg {formatScore(family.avgPracticeScore)}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-navy-400">Mastered / asked</dt>
                  <dd className="text-navy-700">
                    {family.masteredSkills} mastered · {family.teacherQuestions} questions
                  </dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
