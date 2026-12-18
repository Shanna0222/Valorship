import { Navigate, Route, Routes } from 'react-router-dom';
import { lazy, Suspense, type ReactNode } from 'react';
import Layout from './components/Layout';
import { LoadingState } from './components/ui';
import { useAuth } from './context/AuthContext';
import { StudentProvider } from './context/StudentContext';
import { PortalProvider, usePortal } from './context/PortalContext';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Students from './pages/Students';
import Attendance from './pages/Attendance';
import Gradebook from './pages/Gradebook';
import Skills from './pages/Skills';
import Reports from './pages/Reports';
import Rewards from './pages/Rewards';
import AvatarSample from './pages/AvatarSample';
import GarageSample from './pages/GarageSample';
import Teacher from './pages/Teacher';
import StudentHome from './pages/StudentHome';
import TesterStats from './pages/TesterStats';
const Avatar3DDemo = lazy(() => import('./pages/Avatar3DDemo'));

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

/** Parent-only pages bounce to the Student Portal home in student mode. */
function ParentOnly({ children }: { children: ReactNode }) {
  const { isStudentPortal } = usePortal();
  if (isStudentPortal) return <Navigate to="/student" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <PortalProvider>
              <StudentProvider>
                <Layout />
              </StudentProvider>
            </PortalProvider>
          </RequireAuth>
        }
      >
        <Route index element={<ParentOnly><Dashboard /></ParentOnly>} />
        <Route path="student" element={<StudentHome />} />
        <Route path="students" element={<ParentOnly><Students /></ParentOnly>} />
        <Route path="attendance" element={<ParentOnly><Attendance /></ParentOnly>} />
        <Route path="gradebook" element={<ParentOnly><Gradebook /></ParentOnly>} />
        <Route path="skills" element={<ParentOnly><Skills /></ParentOnly>} />
        <Route path="reports" element={<ParentOnly><Reports /></ParentOnly>} />
        <Route path="tester-stats" element={<ParentOnly><TesterStats /></ParentOnly>} />
        <Route path="teacher" element={<Teacher />} />
        <Route path="rewards" element={<Rewards />} />
        <Route path="avatar-sample" element={<AvatarSample />} />
        <Route path="garage-sample" element={<GarageSample />} />
        <Route path="avatar-3d-demo" element={<Suspense fallback={<LoadingState label="Loading 3D demo…" />}><Avatar3DDemo /></Suspense>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
