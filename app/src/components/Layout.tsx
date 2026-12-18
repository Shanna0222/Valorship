import { useEffect, useState, type FormEvent } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import StudentSwitcher from './StudentSwitcher';
import AskTeacher from './teacher/AskTeacher';
import { loadVoiceURI } from '../lib/speech';
import { isCurrentUserAdmin } from '../lib/adminStats';
import { VALORSHIP_CONTACT_EMAIL, VALORSHIP_CONTACT_MAILTO } from '../lib/contact';
import { usePortal } from '../context/PortalContext';
import { useStudentContext } from '../context/StudentContext';
import {
  IconCalendar,
  IconGradebook,
  IconHeart,
  IconHome,
  IconReports,
  IconRewards,
  IconSkills,
  IconStudents,
  IconTeacher,
  ShieldMark,
  Wordmark,
} from './ui';

const PARENT_NAV = [
  { to: '/', label: 'Dashboard', end: true, Icon: IconHome },
  { to: '/students', label: 'Students', end: false, Icon: IconStudents },
  { to: '/attendance', label: 'Attendance', end: false, Icon: IconCalendar },
  { to: '/gradebook', label: 'Gradebook', end: false, Icon: IconGradebook },
  { to: '/teacher', label: 'AI Teacher', end: false, Icon: IconTeacher },
  { to: '/skills', label: 'Skill Mastery', end: false, Icon: IconSkills },
  { to: '/reports', label: 'Reports', end: false, Icon: IconReports },
  { to: '/rewards', label: 'Reward Worlds', end: false, Icon: IconRewards },
];

const STUDENT_NAV = [
  { to: '/student', label: 'My Home', end: true, Icon: IconHome },
  { to: '/teacher', label: 'My Lessons', end: false, Icon: IconTeacher },
  { to: '/rewards', label: 'Reward World', end: false, Icon: IconRewards },
];

export default function Layout() {
  const { user, signOut } = useAuth();
  const { isStudentPortal, setPortal, hasPin, verifyPin } = usePortal();
  const { selectedStudent } = useStudentContext();
  const navigate = useNavigate();
  const location = useLocation();

  // Floating "Ask the Teacher" safety net — /student only. On /teacher the
  // sticky tool bar (and each tab: lesson, practice, multiplication,
  // Friday) already carries a context-rich Ask button, so a second
  // floating pill there only duplicated it and crowded the bar.
  const showAskTeacher = location.pathname === '/student';
  const askMode =
    new URLSearchParams(location.search).get('tab') === 'friday'
      ? ('friday-test' as const)
      : ('lesson' as const);
  // Tester Statistics is admin-only: the nav item appears only when the
  // signed-in user is in app_admins, and never in the Student Portal.
  // Any failure (including the table not existing yet) hides it silently.
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setIsAdmin(false);
      return;
    }
    isCurrentUserAdmin().then((admin) => {
      if (!cancelled) setIsAdmin(admin);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const [pinOpen, setPinOpen] = useState(false);
  const [pin, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const NAV = isStudentPortal
    ? STUDENT_NAV
    : isAdmin
      ? [
          ...PARENT_NAV,
          { to: '/tester-stats', label: 'Tester Statistics', end: false, Icon: IconReports },
        ]
      : PARENT_NAV;

  function goStudentPortal() {
    setPortal('student');
    navigate('/student');
  }

  function requestParentPortal() {
    if (hasPin) {
      setPinInput('');
      setPinError(null);
      setPinOpen(true);
    } else {
      setPortal('parent');
      navigate('/');
    }
  }

  function submitPin(e: FormEvent) {
    e.preventDefault();
    if (verifyPin(pin)) {
      setPinOpen(false);
      setPinInput('');
      setPortal('parent');
      navigate('/');
    } else {
      setPinError('That PIN is not right. Ask a parent for help.');
      setPinInput('');
    }
  }

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  const initial = user?.email ? user.email[0].toUpperCase() : 'V';

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar / top bar -------------------------------------------------- */}
      <aside className="navy-panel no-print overflow-hidden text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-72 lg:shrink-0 lg:flex-col">
        <div className="relative px-6 pb-2 pt-7 lg:pb-0">
          <div className="flex items-center gap-3.5">
            <ShieldMark className="h-12 w-12 shrink-0 drop-shadow-[0_6px_16px_rgba(211,161,61,0.45)]" />
            <div>
              <Wordmark tone="light" />
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.3em] text-gold-200/90">
                Learning With Purpose
              </p>
            </div>
          </div>
          <div className="gold-rule mt-6 w-24" />
        </div>

        <nav
          aria-label="Valorship"
          className="relative flex gap-1.5 overflow-x-auto px-4 pb-5 pt-4 [-ms-overflow-style:none] [scrollbar-width:none] lg:flex-col lg:overflow-visible lg:px-4 lg:pb-4 [&::-webkit-scrollbar]:hidden"
        >
          {NAV.map(({ to, label, end, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group relative flex shrink-0 items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-semibold transition duration-200 lg:py-3 ${
                  isActive
                    ? 'bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 text-navy-950 shadow-gold'
                    : 'text-navy-100 hover:translate-x-0.5 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-5 w-5 shrink-0 transition duration-200 ${
                      isActive ? 'text-navy-900' : 'text-gold-300 group-hover:text-gold-200'
                    }`}
                  />
                  {label}
                  {isActive && (
                    <span className="ml-auto hidden h-1.5 w-1.5 rounded-full bg-navy-900/70 lg:block" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="relative mt-auto hidden px-5 pb-7 lg:block">
          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-gold-300">
              <IconHeart className="h-4 w-4" />
              <span className="text-[10px] font-bold uppercase tracking-[0.24em]">
                {isStudentPortal ? 'Student Portal' : 'Parent-led, always'}
              </span>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-navy-100">
              {isStudentPortal
                ? 'Your lessons, your coins, your world. A parent marks skills Mastered when you are ready.'
                : 'Parents always approve advancement. Valorship assists — it never replaces parental judgment.'}
            </p>
            {!isStudentPortal && (
              <a href={VALORSHIP_CONTACT_MAILTO} className="mt-4 block rounded-2xl bg-gold-400 px-4 py-3 text-center text-sm font-bold text-navy-950 transition hover:bg-gold-300">
                ✉️ Contact us
                <span className="mt-0.5 block break-all text-[11px] font-semibold">{VALORSHIP_CONTACT_EMAIL}</span>
              </a>
            )}
          </div>
        </div>
      </aside>

      {/* Main column -------------------------------------------------------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 border-b border-navy-100/70 bg-cream-50/85 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
            <span className="hidden items-center gap-2 text-sm text-navy-500 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
              {!user ? 'Welcome to Valorship' : isStudentPortal ? `Student Portal${selectedStudent ? ` — ${selectedStudent.first_name}` : ''}` : 'Parent Portal — your family command center'}
            </span>
            <span className="text-sm font-semibold text-navy-700 sm:hidden">
              {!user ? 'Welcome to Valorship' : isStudentPortal ? 'Student Portal' : 'Parent Portal'}
            </span>
            {user && (
              <div className="flex items-center gap-2.5 sm:gap-3">
                {!isStudentPortal && <StudentSwitcher />}
                {isStudentPortal ? (
                  <button type="button" onClick={requestParentPortal} className="btn-navy btn-sm shrink-0">
                    🔒 Parent Portal
                  </button>
                ) : (
                  <button type="button" onClick={goStudentPortal} className="btn-primary btn-sm shrink-0">
                    🎒 Student Portal
                  </button>
                )}
                <span className="hidden items-center gap-2.5 xl:flex">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-royal-600 to-navy-900 font-display text-sm font-bold text-gold-200 ring-2 ring-gold-200">
                    {initial}
                  </span>
                  <span className="max-w-[220px] truncate text-sm font-medium text-navy-700">
                    {user.email}
                  </span>
                </span>
                {!isStudentPortal && (
                  <button onClick={handleSignOut} className="btn-ghost btn-sm">
                    Sign out
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
          <Outlet />
        </main>

        <footer className="no-print px-6 pb-8 pt-2 text-center">
          <div className="gold-rule mx-auto mb-4 w-16 opacity-70" />
          <p className="text-xs font-medium tracking-wide text-navy-400">
            Valorship — <span className="font-display italic text-navy-500">Learning With Purpose</span>
          </p>
          {!isStudentPortal && (
            <p className="mt-2 text-xs text-navy-500">
              Questions or feedback?{' '}
              <a href={VALORSHIP_CONTACT_MAILTO} className="font-bold text-navy-700 underline decoration-gold-400 decoration-2 underline-offset-2">
                Contact us: {VALORSHIP_CONTACT_EMAIL}
              </a>
            </p>
          )}
        </footer>
      </div>

      {/* Always-visible Ask the Teacher (see showAskTeacher above) ------- */}
      {showAskTeacher && (
        <AskTeacher
          variant="floating"
          voiceURI={loadVoiceURI()}
          context={{
            parentId: user?.id ?? '',
            studentId: selectedStudent?.id ?? '',
            studentName: selectedStudent?.first_name ?? 'friend',
            skill: null,
            lesson: null,
            question: null,
            mode: askMode,
            attempts: 0,
            completed: false,
          }}
        />
      )}

      {/* Parent PIN gate (kid-lock) --------------------------------------- */}
      {pinOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Enter parent PIN"
        >
          <form onSubmit={submitPin} className="card w-full max-w-sm p-7 text-center">
            <p className="text-4xl" aria-hidden="true">🔒</p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-navy-900">
              Parent Portal
            </h2>
            <p className="mt-1.5 text-sm text-navy-500">
              Enter the 4-digit parent PIN to switch portals.
            </p>
            <input
              autoFocus
              inputMode="numeric"
              autoComplete="off"
              pattern="[0-9]*"
              maxLength={4}
              value={pin}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="input mt-5 text-center font-display text-3xl font-bold tracking-[0.5em]"
              aria-label="4-digit parent PIN"
              placeholder="••••"
            />
            {pinError && <p className="alert-error mt-4 text-left">{pinError}</p>}
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setPinOpen(false)}
                className="btn-ghost flex-1 py-3"
              >
                Stay here
              </button>
              <button type="submit" disabled={pin.length !== 4} className="btn-primary flex-1 py-3">
                Unlock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
