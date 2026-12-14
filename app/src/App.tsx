import { Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import Layout from './components/Layout';
import { LoadingState } from './components/ui';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Students from './pages/Students';
import Attendance from './pages/Attendance';
import Gradebook from './pages/Gradebook';
import Skills from './pages/Skills';
import Reports from './pages/Reports';
import Rewards from './pages/Rewards';
import Teacher from './pages/Teacher';

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, configured } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoadingState label="Loading Valorship…" />
      </div>
    );
  }
  // When Supabase is not configured yet, let pages render so they can show
  // the friendly setup notice instead of a dead end.
  if (configured && !user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="students" element={<Students />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="gradebook" element={<Gradebook />} />
        <Route path="skills" element={<Skills />} />
        <Route path="reports" element={<Reports />} />
        <Route path="teacher" element={<Teacher />} />
        <Route path="rewards" element={<Rewards />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
