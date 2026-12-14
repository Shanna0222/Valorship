import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import SetupNotice from '../components/SetupNotice';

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
    <div className="flex min-h-screen items-center justify-center bg-navy-900 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center text-white">
          <div className="font-serif text-5xl font-bold tracking-wide">
            Valor<span className="text-gold-400">ship</span>
          </div>
          <p className="mt-2 text-navy-200">Learning With Purpose</p>
          <div className="mx-auto mt-4 h-0.5 w-20 rounded bg-gold-500" />
          <p className="mt-4 text-sm text-navy-200">
            Attendance, grades, and skill mastery for homeschool families —
            with parents always in control.
          </p>
        </div>

        {!configured && (
          <div className="mb-6">
            <SetupNotice />
          </div>
        )}

        <form onSubmit={handleSubmit} className="rounded-2xl bg-white p-8 shadow-xl">
          <h1 className="font-serif text-2xl font-bold text-navy-900">
            {mode === 'signin' ? 'Parent sign in' : 'Create parent account'}
          </h1>

          {error && (
            <div className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
          )}
          {notice && (
            <div className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">
              {notice}
            </div>
          )}

          <label className="mt-6 block text-sm font-medium text-navy-700">
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-navy-200 px-3 py-2 outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200"
              placeholder="you@example.com"
            />
          </label>
          <label className="mt-4 block text-sm font-medium text-navy-700">
            Password
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-navy-200 px-3 py-2 outline-none focus:border-gold-500 focus:ring-2 focus:ring-gold-200"
              placeholder="••••••••"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="mt-6 w-full rounded-lg bg-navy-800 px-4 py-2.5 font-semibold text-white transition-colors hover:bg-navy-700 disabled:opacity-60"
          >
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
          </button>

          <p className="mt-4 text-center text-sm text-navy-600">
            {mode === 'signin' ? (
              <>
                New to Valorship?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="font-semibold text-gold-600 hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setMode('signin')}
                  className="font-semibold text-gold-600 hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
