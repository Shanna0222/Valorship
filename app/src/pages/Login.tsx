import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SetupNotice from '../components/SetupNotice';
import { VALORSHIP_CONTACT_EMAIL, VALORSHIP_CONTACT_MAILTO } from '../lib/contact';
import { IconArrowRight, IconBook, IconCalendar, IconCheck, IconSkills, ShieldMark, Wordmark } from '../components/ui';

const FEATURES = [
  {
    Icon: IconCalendar,
    title: 'Attendance without the binder',
    text: 'Log each school day in seconds — dated records that double as your evidence.',
  },
  {
    Icon: IconSkills,
    title: 'Mastery you approve',
    text: 'Skills move from Not Introduced to Mastered only when you say so. Never automatically.',
  },
  {
    Icon: IconBook,
    title: 'Grades & reports, handled',
    text: 'Averages, letter grades, and printable progress reports for every season of learning.',
  },
];

export default function Login() {
  const { signIn, signUp, configured } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const result = mode === 'signin' ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (mode === 'signup') {
      setNotice('Account created. Check your email to confirm, then sign in.');
      setMode('signin');
      return;
    }
    navigate('/');
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel ------------------------------------------------------ */}
      <section className="navy-panel overflow-hidden px-6 pb-10 pt-10 text-white sm:px-12 lg:flex lg:flex-col lg:justify-between lg:py-14">
        <div className="relative flex items-center gap-3.5">
          <ShieldMark className="h-12 w-12 drop-shadow-[0_6px_16px_rgba(211,161,61,0.45)]" />
          <div>
            <Wordmark tone="light" />
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.3em] text-gold-200/90">
              Learning With Purpose
            </p>
          </div>
        </div>

        <div className="relative mt-12 max-w-xl lg:mt-0">
          <h1 className="animate-fade-up font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
            Your homeschool,
            <br />
            <span className="gold-text italic">beautifully</span> in hand.
          </h1>
          <p
            className="animate-fade-up mt-5 max-w-md text-[15px] leading-relaxed text-navy-100"
            style={{ animationDelay: '90ms' }}
          >
            Attendance, grades, and skill mastery for homeschool families — with parents
            always in control of every advancement.
          </p>

          <ul className="mt-10 hidden space-y-5 lg:block">
            {FEATURES.map(({ Icon, title, text }, i) => (
              <li
                key={title}
                className="animate-fade-up flex items-start gap-4"
                style={{ animationDelay: `${160 + i * 90}ms` }}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-gold-300/30 bg-white/[0.07] text-gold-300">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block font-display text-lg font-semibold">{title}</span>
                  <span className="mt-0.5 block max-w-sm text-sm leading-relaxed text-navy-200">
                    {text}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative mt-12 hidden items-center gap-2 text-sm text-navy-200 lg:flex">
          <IconCheck className="h-4 w-4 text-gold-300" />
          Built for the kitchen table, the couch, and everywhere learning happens.
        </p>
      </section>

      {/* Form panel ------------------------------------------------------- */}
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="animate-fade-up w-full max-w-md" style={{ animationDelay: '120ms' }}>
          {!configured && (
            <div className="mb-6">
              <SetupNotice />
            </div>
          )}

          <form onSubmit={handleSubmit} className="card p-7 sm:p-9">
            <p className="page-eyebrow">{mode === 'signin' ? 'Welcome back' : 'Join Valorship'}</p>
            <h2 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-navy-900">
              {mode === 'signin' ? 'Parent sign in' : 'Create parent account'}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-navy-600">
              {mode === 'signin'
                ? 'Pick up right where your school day left off.'
                : 'One account for your whole family — add each child after you sign in.'}
            </p>

            {error && <div className="alert-error mt-5">{error}</div>}
            {notice && <div className="alert-success mt-5">{notice}</div>}

            <label className="label mt-7">
              Email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@example.com"
              />
            </label>
            <label className="label mt-5">
              Password
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••"
              />
            </label>

            <button type="submit" disabled={busy} className="btn-primary mt-7 w-full py-3 text-[15px]">
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
              {!busy && <IconArrowRight className="h-4 w-4" />}
            </button>

            <div className="mt-7 flex items-center gap-4" aria-hidden="true">
              <span className="h-px flex-1 bg-navy-100" />
              <ShieldMark className="h-5 w-5 opacity-70" />
              <span className="h-px flex-1 bg-navy-100" />
            </div>

            <p className="mt-5 text-center text-sm text-navy-600">
              {mode === 'signin' ? (
                <>
                  New to Valorship?{' '}
                  <button type="button" onClick={() => setMode('signup')} className="link-gold">
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button type="button" onClick={() => setMode('signin')} className="link-gold">
                    Sign in
                  </button>
                </>
              )}
            </p>
          </form>

          <p className="mt-6 text-center text-xs leading-relaxed text-navy-400">
            Your family's records stay private to your account.
            <br />
            Valorship assists — parents decide.
            <br />
            Questions?{' '}
            <a href={VALORSHIP_CONTACT_MAILTO} className="font-bold text-navy-700 underline decoration-gold-400 decoration-2 underline-offset-2">
              Contact us: {VALORSHIP_CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </section>
    </div>
  );
}
