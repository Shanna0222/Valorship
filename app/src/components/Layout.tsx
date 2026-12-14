import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/students', label: 'Students', end: false },
  { to: '/attendance', label: 'Attendance', end: false },
  { to: '/gradebook', label: 'Gradebook', end: false },
  { to: '/skills', label: 'Skill Mastery', end: false },
  { to: '/reports', label: 'Reports', end: false },
];

export default function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate('/login');
  }

  return (
    <div className="min-h-screen lg:flex">
      <aside className="no-print bg-navy-900 text-white lg:min-h-screen lg:w-64 lg:shrink-0">
        <div className="px-6 py-6">
          <div className="font-serif text-3xl font-bold tracking-wide">
            Valor<span className="text-gold-400">ship</span>
          </div>
          <p className="mt-1 text-sm text-navy-200">Learning With Purpose</p>
          <div className="mt-4 h-0.5 w-16 rounded bg-gold-500" />
        </div>
        <nav className="flex flex-wrap gap-1 px-4 pb-4 lg:flex-col lg:gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-gold-500 text-navy-900'
                    : 'text-navy-100 hover:bg-navy-700 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden px-6 py-4 text-xs text-navy-300 lg:block">
          Parents always approve advancement. Valorship assists — it never replaces
          parental judgment.
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex items-center justify-between border-b border-navy-100 bg-white px-6 py-3">
          <span className="text-sm text-navy-600">
            {user ? `Signed in as ${user.email}` : 'Welcome to Valorship'}
          </span>
          {user && (
            <button
              onClick={handleSignOut}
              className="rounded-lg border border-navy-200 px-3 py-1.5 text-sm font-medium text-navy-700 hover:bg-navy-50"
            >
              Sign out
            </button>
          )}
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
          <Outlet />
        </main>
        <footer className="no-print px-6 py-4 text-center text-xs text-navy-400">
          Valorship — Learning With Purpose
        </footer>
      </div>
    </div>
  );
}
