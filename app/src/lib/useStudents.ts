import { useStudentContext } from '../context/StudentContext';

/**
 * Shared student list + selection. Backed by StudentProvider so every page
 * (and the top-bar switcher) sees the same students and the same selected
 * student. `selectedStudent` is the selected student's id.
 */
export function useStudents() {
  const ctx = useStudentContext();
  return {
    students: ctx.students,
    loading: ctx.loading,
    error: ctx.error,
    reload: ctx.reload,
    selectedStudent: ctx.selectedStudentId,
    selectStudent: ctx.selectStudent,
    currentStudent: ctx.selectedStudent,
  };
}
