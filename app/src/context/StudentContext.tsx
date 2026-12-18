import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './AuthContext';
import type { Student } from '../lib/types';
import { syncNamePronunciations } from '../lib/namePronunciation';

interface StudentContextValue {
  students: Student[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  /** Currently selected student id ('' when none). Shared app-wide. */
  selectedStudentId: string;
  selectedStudent: Student | undefined;
  selectStudent: (id: string) => void;
}

const StudentContext = createContext<StudentContextValue | undefined>(undefined);

const STORAGE_KEY = 'valorship:selected-student';

function storageKey(userId: string | undefined): string {
  return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY;
}

export function StudentProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const reload = useCallback(async () => {
    if (!supabase || !user) {
      setStudents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: err } = await supabase
      .from('students')
      .select('*')
      .order('created_at');
    if (err) setError(err.message);
    else setError(null);
    const rows = (data as Student[]) ?? [];
    // Teacher says each student's name their way, on every device.
    syncNamePronunciations(rows);
    setStudents(rows);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  const selectStudent = useCallback(
    (id: string) => {
      setSelectedStudentId(id);
      try {
        if (id) localStorage.setItem(storageKey(user?.id), id);
        else localStorage.removeItem(storageKey(user?.id));
      } catch {
        /* storage unavailable — selection still works for this session */
      }
    },
    [user?.id],
  );

  // Keep selection valid: restore from localStorage, default to first
  // student, and fall back gracefully if the selected student was deleted.
  useEffect(() => {
    if (loading) return;
    if (students.length === 0) {
      if (selectedStudentId) setSelectedStudentId('');
      return;
    }
    if (selectedStudentId && students.some((s) => s.id === selectedStudentId)) return;
    let stored = '';
    try {
      stored = localStorage.getItem(storageKey(user?.id)) ?? '';
    } catch {
      stored = '';
    }
    const next = students.some((s) => s.id === stored) ? stored : students[0].id;
    setSelectedStudentId(next);
    try {
      localStorage.setItem(storageKey(user?.id), next);
    } catch {
      /* ignore */
    }
  }, [students, loading, selectedStudentId, user?.id]);

  const value = useMemo<StudentContextValue>(
    () => ({
      students,
      loading,
      error,
      reload,
      selectedStudentId,
      selectedStudent: students.find((s) => s.id === selectedStudentId),
      selectStudent,
    }),
    [students, loading, error, reload, selectedStudentId, selectStudent],
  );

  return <StudentContext.Provider value={value}>{children}</StudentContext.Provider>;
}

export function useStudentContext(): StudentContextValue {
  const ctx = useContext(StudentContext);
  if (!ctx) throw new Error('useStudentContext must be used within StudentProvider');
  return ctx;
}
