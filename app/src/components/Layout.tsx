import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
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

const NAV = [
  { to: '/', label: 'Dashboard', end: true, Icon: IconHome },
  { to: '/students', label: 'Students', end: false, Icon: IconStudents },
  { to: '/attendance', label: 'Attendance', end: false, Icon: IconCalendar },
  { to: '/gradebook', label: 'Gradebook', end: false, Icon: IconGradebook },
  { to: '/teacher', label: 'AI Teacher', end: false, Icon: IconTeacher },
  { to: '/skills', label: 'Skill Mastery', end: false, Icon: IconSkills },
  { to: '/reports', label: 'Reports', end: false, Icon: IconReports },
  { to: '/rewards', label: 'Reward Worlds', end: false, Icon: IconRewards },
];

export default function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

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
                Parent-led, always
              </span>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-navy-100">
              Parents always approve advancement. Valorship assists — it never replaces
              parental judgment.
            </p>
          </div>
        </div>
      </aside>

      {/* Main column -------------------------------------------------------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-20 border-b border-navy-100/70 bg-cream-50/85 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
            <span className="hidden items-center gap-2 text-sm text-navy-500 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-500" />
              {user ? 'Your family command center' : 'Welcome to Valorship'}
            </span>
            <span className="text-sm font-semibold text-navy-700 sm:hidden">
              {user ? 'Welcome back' : 'Welcome to Valorship'}
            </span>
            {user && (
              <div className="flex items-center gap-3">
                <span className="hidden items-center gap-2.5 md:flex">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-royal-600 to-navy-900 font-display text-sm font-bold text-gold-200 ring-2 ring-gold-200">
                    {initial}
                  </span>
                  <span className="max-w-[220px] truncate text-sm font-medium text-navy-700">
                    {user.email}
                  </span>
                </span>
                <button onClick={handleSignOut} className="btn-ghost btn-sm">
                  Sign out
                </button>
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
        </footer>
      </div>
    </div>
  );
}
